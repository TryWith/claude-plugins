// forge-guard: the decision logic behind the forge plugin's two Claude Code hooks (Stop and
// PreToolUse) and the `check-head` command that the forge skills call.
//
// This file holds only pure functions and small file readers. It has no dependency outside the
// Node standard library.
//
// A "run" is one pass of /forge:develop over one issue or PR. It lives in a directory
//
//   <top>/.forge/develop/<owner>/<repo>/<key>/
//
// where <top> is the worktree's top-level directory and <key> comes from runKey() below. These
// files are READ BY this script's hooks and by the forge skills (develop, verify, finalize, watch,
// retro). The names and formats are an interface between them: change one, change them all.
//
//   active           JSON {"skill","started","branch","pr"}. Its presence marks the run as live;
//                    a skill deletes it when the run ends. findActiveRuns() looks for this file.
//                    `pr` is the run's PR number when it has one; the PreToolUse hook
//                    refuses a merge that names a different PR.
//   stage            One word: trace | design | plan | implement | finalize | verify | watch |
//                    gate | approved. Written by the skill that is working. The Stop hook only
//                    acts on verify, watch and gate.
//   evidence/latest  The 40-hex commit SHA that /forge:verify last verified, plus a newline.
//   approval         JSON {"sha","at","text","unverifiedAccepted"}. Written only after the user
//                    approved the gate in conversation. `sha` is the commit they approved; the
//                    PreToolUse hook lets a merge through only while it equals the PR head.
//
// The directory also says which repository the run is for: readRun() reads <owner> and <repo>
// from the path. The PreToolUse hook accepts a PR URL only for that repository, and refuses a
// merge that names a repository any other way (-R, --repo, GH_REPO, GH_HOST).
//
// A run's `stage`, `evidence/latest` and `approval` may all be missing (readRun returns null for
// each). readRun never throws: a hook must not crash over a file it cannot read.
//
// The "PR head" is the PR's latest commit on GitHub (headRefOid), or the pushed remote branch
// while there is no PR. Callers fetch it and pass it in as `prHeadSha`; null means it could not
// be read (no gh, not logged in, offline).
import fs from 'node:fs';
import path from 'node:path';

const GATE_STAGES = new Set(['verify', 'watch', 'gate']);

// ---- the merge gate ----
//
// The PreToolUse hook refuses `gh pr merge` unless the user approved the commit that is about to
// merge. Reading arbitrary shell to find every way of writing a merge does not work: quotes, here
// documents, comments and substitutions pair up in ways a short parser gets wrong, and each wrong
// pairing hid a merge. So the gate is an allow-list in two steps.
//
//   1. isMergeCommand picks the candidates. A command is a candidate when it has a `gh` word (bare
//      or a path ending in /gh, not part of a longer word) and any of:
//        - a `merge` word (not inside a longer word: no [A-Za-z0-9_] before it, no [A-Za-z0-9_-]
//          after it);
//        - a PUT method (-X PUT, -XPUT, --method PUT, --method=PUT, any case) together with
//          /pulls/;
//        - a way to run a merge that is written somewhere else: an `eval` word, a `sh`/`bash`/`zsh`
//          word together with a -c flag word (`-c`, `-lc`), or `gh alias` / `gh extension`.
//      This is read from the raw text, and again from the text with quotes, backslashes and
//      backslash-newlines removed (so `g'h' pr merge` is seen), by a few regular expressions that
//      each make one pass. Read-only calls such as `gh pr view "$PR" --json mergeable,
//      mergeStateStatus` are not candidates.
//   2. decideMerge allows a candidate only when it is exactly the one command in CANONICAL_FORM
//      (see acceptedFormProblem: one line, one simple command, the run's PR named), and then only
//      on the approval and head checks. Everything else that is a candidate is refused, with the
//      canonical form in the reason.
//
// The cost of reading the text so loosely is that a command which only mentions a merge is
// refused while a forge run is active: `gh pr create --title "merge fix"`, or `git merge main` in
// the same command line as a `gh` call. Put such text in a file (`--body-file`) or in a separate
// command that has no `gh` word.
//
// Not caught, because they are not candidates: `gh` reached through a variable (`$GH pr merge`),
// the GraphQL `mergePullRequest` mutation, any other client of the GitHub API (`curl`), and a
// `$(…)`, `${…}` or backtick expansion that yields the word `merge` (`gh pr "$(echo mer)ge"`). A
// bare expansion is not a trigger on purpose: forge's own skills run `gh pr view "$PR_NUMBER"`
// all the time, and building the word `merge` out of an expansion is deliberate obfuscation. This
// guard is for the accidental merge before the gate, not for a determined one; GitHub branch
// protection (required reviews and checks on the base branch) is the backstop for that.
//
// Every step is a single pass over the text, so the time is linear in its length and there is no
// length cap.
const GH_WORD = /(?<![A-Za-z0-9_-])gh(?![A-Za-z0-9_-])/;
const MERGE_WORD = /(?<![A-Za-z0-9_])merge(?![A-Za-z0-9_-])/;
const PUT_METHOD = /(?:-X|--method)(?:\s+|=)?PUT(?![A-Za-z0-9_-])/i;
const QUOTES_AND_ESCAPES = /\\\r?\n|['"\\]/g;
const EVAL_WORD = /(?<![A-Za-z0-9_-])eval(?![A-Za-z0-9_-])/;
const SHELL_WORD = /(?<![A-Za-z0-9_-])(?:sh|bash|zsh)(?![A-Za-z0-9_-])/;
// A word that is -c or a bundle ending in it or holding it (-lc, -ec). Not `--…` flags.
const SHELL_C_FLAG = /(?<![A-Za-z0-9_-])-[A-Za-z]*c/;
const GH_ALIAS_OR_EXTENSION = /(?<![A-Za-z0-9_-])gh\s+(?:alias|ext|extensions?)(?![A-Za-z0-9_-])/;

// The one command a forge run lets through, as shown to Claude when another one is refused.
const CANONICAL_FORM = 'gh pr merge <PR> [--squash|--merge|--rebase] [--delete-branch] [--subject "…"] [--body "…"]';
// Flags that stand alone, and flags that take one quoted value. No bundles (`-sd`), no `=`.
// `--auto` is not accepted: it merges later, when the checks pass, by which time the head may have
// changed from the commit the user approved.
const PLAIN_FLAGS = new Set(['--squash', '--merge', '--rebase', '--delete-branch', '-s', '-m', '-r', '-d']);
const VALUE_FLAGS = new Set(['--subject', '--body', '-t', '-b']);
// A target is the run's PR as a number or as its URL (owner and repo in the URL are compared with
// the run's, ignoring case). The URL may end in /files, /commits, a slash, a ?query or a #fragment
// made of plain characters. `#12` is not a target: an unquoted word that starts with `#` is a
// shell comment, so the shell would run a merge with no target (the current branch's PR).
const NUMBER_TARGET = /^(\d+)$/;
const URL_TARGET = /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/pull\/(\d+)(?:\/(?:files|commits))?\/?(?:[?#][A-Za-z0-9_.=%+:,@~#?/-]*)?$/;
// Characters that make a second command, a redirection or a substitution when they are not in a
// quoted value. `#` is handled where a word starts (a comment), and inside a word it is only
// accepted in the fragment of a PR URL. A line break is refused before the words are read.
const SHELL_SYNTAX = new Set([';', '&', '|', '<', '>', '$', '`', '(', ')', '{', '}', '\\']);

function present(value) {
  return value !== undefined && value !== null && value !== '';
}

// A SHA as compared by compareHead and decideMerge: git prints lowercase, but a file written by
// hand might not, and stray whitespace or a trailing newline is not a difference.
function normSha(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function readText(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
}

function readJson(file) {
  const text = readText(file);
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function subdirs(dir) {
  let names;
  try {
    names = fs.readdirSync(dir);
  } catch {
    return [];
  }
  return names.sort().filter((name) => {
    try {
      return fs.statSync(path.join(dir, name)).isDirectory();
    } catch {
      return false;
    }
  });
}

// The directory name of a run: issue-<n>, else pr-<n>, else the branch name with "/" as "-".
export function runKey({ issue, pr, branch } = {}) {
  if (present(issue)) return `issue-${issue}`;
  if (present(pr)) return `pr-${pr}`;
  if (present(branch)) return String(branch).replaceAll('/', '-');
  throw new Error('runKey needs an issue, a pr or a branch');
}

// Every run directory under <top>/.forge/develop/<owner>/<repo>/<key>/ that holds an `active`
// file, sorted by path. [] when .forge/develop does not exist. Two or more results is a state the
// two hooks treat differently: the Stop hook lets Claude stop (decideStop), and the merge hook
// refuses the merge (decideMerge). /forge:develop reports it before it starts.
export function findActiveRuns(top) {
  const root = path.join(top, '.forge', 'develop');
  const runs = [];
  for (const owner of subdirs(root)) {
    for (const repo of subdirs(path.join(root, owner))) {
      for (const key of subdirs(path.join(root, owner, repo))) {
        const dir = path.join(root, owner, repo, key);
        try {
          if (fs.statSync(path.join(dir, 'active')).isFile()) runs.push(dir);
        } catch {
          // no active file: not a live run
        }
      }
    }
  }
  return runs;
}

// The owner and repo a run directory is under, from its path
// .../.forge/develop/<owner>/<repo>/<key>; null for a directory that is not laid out like that.
function ownerAndRepo(dir) {
  const parts = path.resolve(dir).split(path.sep);
  const n = parts.length;
  if (n >= 5 && parts[n - 4] === 'develop' && parts[n - 5] === '.forge') return { owner: parts[n - 3], repo: parts[n - 2] };
  return { owner: null, repo: null };
}

// Reads a run directory. Never throws. A missing or unreadable `stage`, `evidence/latest` or
// `approval` gives null; so does an `approval` that is not a JSON object with a non-empty string
// `sha` (the merge guard must treat a garbled approval as no approval). `active` gives {} when
// missing or not valid JSON. When present, `approval` is the whole parsed object, so it also
// carries `text` and `unverifiedAccepted`. `owner` and `repo` come from the directory's path.
export function readRun(dir) {
  const active = readJson(path.join(dir, 'active'));
  const stageText = readText(path.join(dir, 'stage'));
  const evidenceText = readText(path.join(dir, 'evidence', 'latest'));
  const approval = readJson(path.join(dir, 'approval'));

  return {
    dir,
    ...ownerAndRepo(dir),
    active: active !== null && typeof active === 'object' && !Array.isArray(active) ? active : {},
    stage: stageText === null ? null : stageText.trim().split(/\s+/)[0] || null,
    evidenceSha: evidenceText === null ? null : evidenceText.trim() || null,
    approval:
      approval !== null &&
      typeof approval === 'object' &&
      !Array.isArray(approval) &&
      typeof approval.sha === 'string' &&
      approval.sha.trim() !== ''
        ? approval
        : null,
  };
}

// Compares the commit that was verified with the PR head.
//   none     there is no evidence (checked first, so it wins when both are missing)
//   unknown  there is evidence but the PR head could not be read
//   match    they are the same commit
//   stale    they differ: the PR moved after verification
export function compareHead({ evidenceSha, prHeadSha } = {}) {
  if (!normSha(evidenceSha)) return 'none';
  if (!normSha(prHeadSha)) return 'unknown';
  return normSha(evidenceSha) === normSha(prHeadSha) ? 'match' : 'stale';
}

// A candidate in one reading of the text: a gh word, and a merge word, a PUT method with /pulls/,
// or a way to run a merge written somewhere else (eval, sh -c, gh alias, gh extension).
function isCandidate(text) {
  if (!GH_WORD.test(text)) return false;
  return (
    MERGE_WORD.test(text) ||
    (text.includes('/pulls/') && PUT_METHOD.test(text)) ||
    EVAL_WORD.test(text) ||
    (SHELL_WORD.test(text) && SHELL_C_FLAG.test(text)) ||
    GH_ALIAS_OR_EXTENSION.test(text)
  );
}

// True when the command could merge a PR: `gh pr merge`, a gh call to the merge API, or a gh call
// next to something that could run a merge written elsewhere. See the notes on the merge gate
// above. It errs on the side of true; decideMerge decides what passes.
export function isMergeCommand(command) {
  if (typeof command !== 'string') return false;
  return isCandidate(command) || isCandidate(command.replace(QUOTES_AND_ESCAPES, ''));
}

// Splits `text` (one command line) into words on spaces and tabs. A word is { text, quoted }.
// Only a value of --subject, --body, -t or -b may be quoted, and only as a whole word: one '...'
// string (it ends at the next '), or one "..." string (it ends at the next ", and holds no $,
// backtick or backslash, which would make a substitution or an escape). An unquoted word holds no
// shell syntax and no quote, and does not start with `#`. Returns { words } or { problem }. One pass.
function splitWords(text) {
  const words = [];
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (c === ' ' || c === '\t') {
      i++;
    } else if (c === '"' || c === "'") {
      const previous = words[words.length - 1];
      if (!previous || previous.quoted || !VALUE_FLAGS.has(previous.text)) {
        return { problem: 'it has a quoted string that is not the value of --subject, --body, -t or -b' };
      }
      const end = text.indexOf(c, i + 1);
      if (end < 0) return { problem: 'it has an unclosed quote' };
      const value = text.slice(i + 1, end);
      if (c === '"' && /[$`\\]/.test(value)) {
        return { problem: 'a double-quoted value has $, a backtick or a backslash' };
      }
      if (end + 1 < text.length && text[end + 1] !== ' ' && text[end + 1] !== '\t') {
        return { problem: 'it has text right after a closing quote' };
      }
      words.push({ text: value, quoted: true });
      i = end + 1;
    } else {
      if (c === '#') return { problem: 'it has a word that starts with "#", which the shell reads as a comment' };
      let j = i;
      while (j < text.length && text[j] !== ' ' && text[j] !== '\t') {
        const ch = text[j];
        if (ch === '"' || ch === "'") return { problem: 'it has a quote inside a word' };
        if (SHELL_SYNTAX.has(ch)) return { problem: `it has ${JSON.stringify(ch)} outside a quoted value` };
        j++;
      }
      words.push({ text: text.slice(i, j), quoted: false });
      i = j;
    }
  }
  return { words };
}

// Why the target of `gh pr merge <target>` is not the run's PR, or null when it is.
function targetProblem(target, activePr, run) {
  const number = NUMBER_TARGET.exec(target);
  if (number) {
    return Number(number[1]) === activePr
      ? null
      : `it merges PR #${Number(number[1])}, but the active forge run is for PR #${activePr}`;
  }
  const url = URL_TARGET.exec(target);
  if (url) {
    if (!run.owner || !run.repo) return 'the active forge run does not record its repository, so a PR URL cannot be checked';
    if (url[1].toLowerCase() !== run.owner.toLowerCase() || url[2].toLowerCase() !== run.repo.toLowerCase()) {
      return `it names ${url[1]}/${url[2]}, but the active forge run is for ${run.owner}/${run.repo}`;
    }
    return Number(url[3]) === activePr
      ? null
      : `it merges PR #${Number(url[3])}, but the active forge run is for PR #${activePr}`;
  }
  return `the target ${JSON.stringify(target)} is not PR #${activePr} or the URL of that PR`;
}

// Why a candidate is not the one accepted command (CANONICAL_FORM), or null when it is: one line
// (a line break is refused even inside a quoted value), one simple command, the words gh pr merge
// in that order and nothing before them, the run's PR as the one target, only the plain flags and
// the quoted-value flags, and no GH_REPO or GH_HOST anywhere.
//
// The target is required when the run records a PR number, because without one the shell merges the
// PR of the current branch, which need not be the run's. A run can lack a number when its `active`
// file was written before the PR existed, or by a skill that did not record it; then no target is
// accepted and the command merges the current branch's PR, still only on the approval and head
// checks (decideMerge).
function acceptedFormProblem(command, run) {
  if (/[\r\n]/.test(command)) return 'it has a line break, and the accepted command is one line';
  if (command.includes('GH_REPO') || command.includes('GH_HOST')) return 'it mentions GH_REPO or GH_HOST';
  const { words, problem } = splitWords(command.trim());
  if (problem) return problem;
  if (words[0]?.text !== 'gh' || words[1]?.text !== 'pr' || words[2]?.text !== 'merge') {
    return 'it does not start with exactly: gh pr merge';
  }
  let target = null;
  for (let k = 3; k < words.length; k++) {
    const { text } = words[k];
    if (VALUE_FLAGS.has(text)) {
      if (!words[k + 1]?.quoted) return `${text} needs a value in quotes`;
      k++;
    } else if (PLAIN_FLAGS.has(text)) {
      // accepted
    } else if (text.startsWith('-')) {
      return `the flag ${text} is not accepted`;
    } else if (target !== null) {
      return 'it names more than one target';
    } else {
      target = text;
    }
  }
  const activePr = activePrOf(run);
  if (target === null) {
    return activePr === null ? null : `it names no PR, and the active forge run is for PR #${activePr}`;
  }
  if (activePr === null) return 'the active forge run has no PR number, so the command must name no target';
  return targetProblem(target, activePr, run);
}

// The Stop hook: should Claude be stopped from ending its turn?
//
// Blocks only when there is exactly one run, it is at verify, watch or gate, and the commit it
// last verified is no longer the PR head. Everything else lets Claude stop:
//   - stopHookActive: Claude is already continuing because of an earlier block; blocking again
//     would loop.
//   - 0 or 2+ runs: nothing to guard, or the hook cannot tell which run applies.
//   - any other stage: before verify there is no PR yet; after the gate nothing is being reported.
//   - no evidence yet, or prHeadSha null (gh missing, offline): the hook cannot show the
//     evidence is stale, and blocking on a guess would trap the session.
export function decideStop({ runs, prHeadSha, stopHookActive } = {}) {
  if (stopHookActive) return { block: false };
  if (!Array.isArray(runs) || runs.length !== 1) return { block: false };
  const [run] = runs;
  if (!GATE_STAGES.has(run.stage)) return { block: false };
  if (compareHead({ evidenceSha: run.evidenceSha, prHeadSha }) !== 'stale') return { block: false };
  return {
    block: true,
    reason:
      `The PR head moved after the last verification (run stage: ${run.stage}). ` +
      `Last verified commit: ${run.evidenceSha}. PR head now: ${prHeadSha}. ` +
      'Verify the new head with /forge:verify before reporting the gate or finishing the turn.',
  };
}

// The PR number written in the run's `active` file, or null when it has none. JSON from a
// skill should hold a number; a string of digits is read as that number.
function activePrOf(run) {
  const pr = run.active?.pr;
  if (Number.isInteger(pr)) return pr;
  if (typeof pr === 'string' && /^\d+$/.test(pr.trim())) return Number(pr.trim());
  return null;
}

// The PreToolUse hook for Bash: should this command be refused?
//
// Only a candidate (see isMergeCommand) is ever refused. With no run there is no forge gate to
// enforce, so it is allowed. With two or more runs it is refused: the hook cannot tell which run
// the merge belongs to, and a merge cannot be undone. (The Stop hook does the opposite and lets
// Claude stop, since refusing to stop is the thing that traps a session.)
//
// With exactly one run, a candidate is refused unless it is the one accepted command (see
// acceptedFormProblem and CANONICAL_FORM), and then it is refused when
//   - the run has no approval;
//   - the PR head could not be read (prHeadSha null): the hook does not guess;
//   - the approved sha is not the PR head: the PR moved after the user approved.
export function decideMerge({ runs, command, prHeadSha } = {}) {
  if (!isMergeCommand(command)) return { deny: false };
  if (!Array.isArray(runs) || runs.length === 0) return { deny: false };
  if (runs.length > 1) {
    return {
      deny: true,
      reason:
        `Merge blocked: several forge runs are active (${runs.map((r) => r.dir).join(', ')}), so the ` +
        'hook cannot tell which one this merge belongs to. Resolve this first: end the runs that ' +
        'are not in progress (delete their active file), then merge.',
    };
  }
  const [run] = runs;

  const problem = acceptedFormProblem(command, run);
  if (problem) {
    const activePr = activePrOf(run);
    return {
      deny: true,
      reason:
        `Merge blocked: ${problem}. While a forge run is active, the only merge command accepted is ` +
        `one simple command on one line, in this form: ${CANONICAL_FORM}` +
        (activePr === null
          ? ', with <PR> left out (this run records no PR number)'
          : `, where <PR> is ${activePr} and is required`) +
        '. Put no other command, comment, variable or redirection on the line, and name no repository.',
    };
  }

  if (!run.approval) {
    return {
      deny: true,
      reason:
        'Merge blocked: this forge run has no approval. Report the gate to the user and wait ' +
        'for them to approve; do not merge before that.',
    };
  }
  if (!normSha(prHeadSha)) {
    return {
      deny: true,
      reason:
        'Merge blocked: the PR head commit could not be read (is gh installed and logged in?), ' +
        `so the approval of ${run.approval.sha} cannot be matched to it.`,
    };
  }
  if (normSha(run.approval.sha) !== normSha(prHeadSha)) {
    return {
      deny: true,
      reason:
        `Merge blocked: the user approved ${run.approval.sha}, but the PR head is now ${prHeadSha}. ` +
        'Verify the new head with /forge:verify and ask the user to approve again.',
    };
  }
  return { deny: false };
}
