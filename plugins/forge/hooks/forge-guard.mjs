// forge-guard: the forge plugin's two Claude Code hooks (Stop and PreToolUse) and the `check-head`
// command that the forge skills call.
//
// The file has two parts. The first is the decision logic: pure functions and small file readers
// (runKey, findActiveRuns, readRun, compareHead, isMergeCommand, decideStop, decideMerge). The
// second, at the bottom, is the command line: it reads what Claude Code sends, finds the runs, asks
// GitHub for the PR head, calls the decisions and prints the answer. It has no dependency outside
// the Node standard library.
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
//   stage            One word: trace | debug | design | plan | implement | finalize | verify | watch |
//                    gate | approved | retro. Written by the skill that is working (develop
//                    writes `retro` before it runs /forge:retro, which only reads it). The Stop
//                    hook only acts on verify, watch and gate.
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
// The "PR head" is the PR's latest commit on GitHub (headRefOid). Callers fetch it and pass it in
// as `prHeadSha`; null means it could not be read (no gh, not logged in, offline, no PR yet, or a
// run that does not record its PR number or repository).
//
// In a cloud session the GitHub proxy refuses the GraphQL that `gh pr` and `gh repo` use, and a hook
// does not get the PATH that forge-gh-setup.mjs prepares, so both lookups run forge-gh.mjs by its
// path there (see ghCommand).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { overRest } from './forge-gh.mjs';

const GATE_STAGES = new Set(['verify', 'watch', 'gate']);

// ---- the merge gate ----
//
// The PreToolUse hook refuses `gh pr merge` unless the user approved the commit that is about to
// merge. Reading arbitrary shell to find every way of writing a merge does not work: quotes, here
// documents, comments and substitutions pair up in ways a short parser gets wrong, and each wrong
// pairing hid a merge. So the gate is an allow-list in two steps.
//
//   1. isMergeCommand picks the candidates. A command is a candidate when it has a `gh` word (bare
//      or a path ending in /gh, not part of a longer word; or forge-gh.mjs) and any of:
//        - a `merge` word (not inside a longer word: no [A-Za-z0-9_] before it, no [A-Za-z0-9_-]
//          after it);
//        - a PUT method (-X PUT, -XPUT, --method PUT, --method=PUT, any case) together with
//          /pulls/;
//        - a way to run a merge that is written somewhere else: an `eval` word, a `sh`/`bash`/`zsh`
//          word (not the end of a file name: `x.sh` does not count, `/bin/sh` does) together with a
//          -c flag word (`-c`, `-lc`), or `gh alias` / `gh extension`.
//      This is read from the raw text, and again from the text with quotes, backslashes and
//      backslash-newlines removed (so `g'h' pr merge` is seen), by a few regular expressions that
//      each make one pass. Read-only calls such as `gh pr view "$PR" --json mergeable,
//      mergeStateStatus` are not candidates.
//   2. decideMerge allows a candidate only when it is exactly the one command in CANONICAL_FORM
//      (see acceptedForm: one line, one simple command, the run's PR named), and then only
//      on the approval and head checks. Everything else that is a candidate is refused, with the
//      canonical form in the reason.
//
// The cost of reading the text so loosely is that a command which only mentions a merge is
// refused while a forge run is active: `gh pr create --title "merge fix"`, or `git merge main` in
// the same command line as a `gh` call. Put such text in a file (`--body-file`) or in a separate
// command that has no `gh` word.
//
// Not caught, because they are not candidates: `gh` reached through a variable of another name
// (`$CLI pr merge`; `$GH pr merge` is caught, since GH_WORD ignores case),
// the GraphQL `mergePullRequest` mutation, any other client of the GitHub API (`curl`), a push
// straight to the base branch (`git push <remote> HEAD:<default branch>`: it has no `gh` word), and a
// `$(…)`, `${…}` or backtick expansion that yields the word `merge` (`gh pr "$(echo mer)ge"`). A
// bare expansion is not a trigger on purpose: forge's own skills run `gh pr view "$PR_NUMBER"`
// all the time, and building the word `merge` out of an expansion is deliberate obfuscation. This
// guard is for the accidental merge before the gate, not for a determined one; GitHub branch
// protection (required reviews and checks on the base branch) is the backstop for that.
//
// Also not seen: the hook's matcher is Bash only (hooks.json), so a merge made through an MCP GitHub
// tool never reaches it.
//
// Every step is a single pass over the text, so the time is linear in its length and there is no
// length cap.
// Any case: on a case-insensitive file system (macOS by default) `GH` and `Gh` run gh too.
// forge-gh.mjs is forge's own gh for a cloud session; called by its file name it can merge as well.
const GH_WORD = /(?<![A-Za-z0-9_-])(?:gh(?![A-Za-z0-9_-])|forge-gh\.mjs)/i;
const MERGE_WORD = /(?<![A-Za-z0-9_])merge(?![A-Za-z0-9_-])/;
const PUT_METHOD = /(?:-X|--method)(?:\s+|=)?PUT(?![A-Za-z0-9_-])/i;
const QUOTES_AND_ESCAPES = /\\\r?\n|['"\\]/g;
const EVAL_WORD = /(?<![A-Za-z0-9_-])eval(?![A-Za-z0-9_-])/;
// Not after a `.`, so the `sh` of a file name such as review-env-$PR.sh is not a shell.
const SHELL_WORD = /(?<![A-Za-z0-9_.-])(?:sh|bash|zsh)(?![A-Za-z0-9_-])/;
// A word that is -c or a bundle ending in it or holding it (-lc, -ec). Not `--…` flags.
const SHELL_C_FLAG = /(?<![A-Za-z0-9_-])-[A-Za-z]*c/;
const GH_ALIAS_OR_EXTENSION = /(?<![A-Za-z0-9_-])gh\s+(?:alias|ext|extensions?)(?![A-Za-z0-9_-])/;

// The one command a forge run lets through, as shown to Claude when another one is refused.
const CANONICAL_FORM = 'gh pr merge <PR> --match-head-commit <approved sha> [--squash|--merge|--rebase] [--delete-branch] [--subject "…"] [--body "…"]';
// Flags that stand alone, and flags that take one quoted value. No bundles (`-sd`), no `=`.
// `--auto` is not accepted: it merges later, when the checks pass, by which time the head may have
// changed from the commit the user approved.
const PLAIN_FLAGS = new Set(['--squash', '--merge', '--rebase', '--delete-branch', '-s', '-m', '-r', '-d']);
const VALUE_FLAGS = new Set(['--subject', '--body', '-t', '-b']);
// Makes GitHub refuse the merge when the PR head is not that commit, so a push that lands between
// this hook's read of the head and the merge cannot slip in. It is required while a run is active
// (decideMerge refuses a merge without it); its value is an unquoted full SHA, and decideMerge
// requires it to be the approved one.
const MATCH_HEAD_FLAG = '--match-head-commit';
const FULL_SHA = /^[0-9a-fA-F]{40}$/;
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
// the quoted-value flags (and --match-head-commit with a full SHA), and no GH_REPO or GH_HOST anywhere.
//
// The target is required when the run records a PR number, because without one the shell merges the
// PR of the current branch, which need not be the run's. A run can lack a number when its `active`
// file was written before the PR existed, or by a skill that did not record it; then no target is
// accepted and the command merges the current branch's PR, still only on the approval and head
// checks (decideMerge).
//
// Returns { problem, matchHead }: problem is null when the command is accepted; matchHead is the
// value of --match-head-commit, or null when the flag is not there.
function acceptedForm(command, run) {
  const fail = (problem) => ({ problem, matchHead: null });
  if (/[\r\n]/.test(command)) return fail('it has a line break, and the accepted command is one line');
  if (command.includes('GH_REPO') || command.includes('GH_HOST')) return fail('it mentions GH_REPO or GH_HOST');
  const { words, problem } = splitWords(command.trim());
  if (problem) return fail(problem);
  if (words[0]?.text !== 'gh' || words[1]?.text !== 'pr' || words[2]?.text !== 'merge') {
    return fail('it does not start with exactly: gh pr merge');
  }
  let target = null;
  let matchHead = null;
  for (let k = 3; k < words.length; k++) {
    const { text } = words[k];
    if (text === MATCH_HEAD_FLAG) {
      const value = words[k + 1];
      if (matchHead !== null) return fail(`${MATCH_HEAD_FLAG} is given more than once`);
      if (!value || value.quoted || !FULL_SHA.test(value.text)) return fail(`${MATCH_HEAD_FLAG} needs a full 40-character SHA, unquoted`);
      matchHead = value.text;
      k++;
    } else if (VALUE_FLAGS.has(text)) {
      if (!words[k + 1]?.quoted) return fail(`${text} needs a value in quotes`);
      k++;
    } else if (PLAIN_FLAGS.has(text)) {
      // accepted
    } else if (text.startsWith('-')) {
      return fail(`the flag ${text} is not accepted`);
    } else if (target !== null) {
      return fail('it names more than one target');
    } else {
      target = text;
    }
  }
  const activePr = activePrOf(run);
  if (target === null) {
    return { problem: activePr === null ? null : `it names no PR, and the active forge run is for PR #${activePr}`, matchHead };
  }
  if (activePr === null) return fail('the active forge run has no PR number, so the command must name no target');
  return { problem: targetProblem(target, activePr, run), matchHead };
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
// acceptedForm and CANONICAL_FORM), and then it is refused when
//   - the run has no approval;
//   - the PR head could not be read (prHeadSha null): the hook does not guess;
//   - the approved sha is not the PR head: the PR moved after the user approved;
//   - --match-head-commit is missing, or names another commit than the approved one.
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

  const { problem, matchHead } = acceptedForm(command, run);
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
        '. Put no other command, comment, variable or redirection on the line, and name no repository.' +
        (/^\s*gh\s+pr\s+merge(?![A-Za-z0-9_-])/.test(command)
          ? ''
          : ' If this command is not a merge: it was stopped because it has a gh call together with the word merge, eval, ' +
            'sh -c or bash -c, a PUT to a pull request, or a gh alias or extension, even in a comment or a printed text. ' +
            'Run the gh call in a command of its own.'),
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
  if (matchHead === null) {
    return {
      deny: true,
      reason:
        `Merge blocked: ${MATCH_HEAD_FLAG} is required while a forge run is active. Add ` +
        `${MATCH_HEAD_FLAG} ${run.approval.sha} (the approved commit, the full SHA, unquoted), so that ` +
        'GitHub refuses the merge if the PR head moves before it runs.',
    };
  }
  if (normSha(matchHead) !== normSha(run.approval.sha)) {
    return {
      deny: true,
      reason:
        `Merge blocked: ${MATCH_HEAD_FLAG} names ${matchHead}, but the user approved ${run.approval.sha}. ` +
        `Pass the approved SHA to ${MATCH_HEAD_FLAG}.`,
    };
  }
  return { deny: false };
}

// ---- the command line ----
//
//   node forge-guard.mjs stop                    the Stop hook
//   node forge-guard.mjs pre-tool-use            the PreToolUse hook (matcher: Bash)
//   node forge-guard.mjs check-head [--run <dir>]  compare the verified commit with the PR head
//
// The two hooks read the event as JSON on stdin and answer on stdout. The formats are those of
// https://code.claude.com/docs/en/hooks.md (the "Stop decision control" and "PreToolUse decision
// control" sections), as read on 2026-12-21:
//   Stop         {"decision":"block","reason":"…"} on stdout, exit 0, keeps Claude working;
//                printing nothing lets it stop.
//   PreToolUse   {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny",
//                "permissionDecisionReason":"…"}} on stdout, exit 0, refuses the call and shows the
//                reason to Claude; printing nothing leaves the call to the normal permission flow.
// Both exit 0 whenever they get as far as deciding. The docs treat exit 2 as a block too, but a hook
// that blocks by crashing is how a session gets trapped, so a refusal is always printed as JSON.
// An error that escapes the handlers (main's catch) exits 1 with a message on stderr, which the docs
// class as a non-blocking error: the call goes ahead.
//
// When the hook itself fails the two differ on purpose:
//   Stop         prints nothing: Claude may stop. Refusing to stop is the thing that traps a session.
//   PreToolUse   a merge candidate (see isMergeCommand) is refused; any other command is not
//                touched. Input that is not JSON is read as if its text were the command.
// A failure that happens before this script can run (node is missing) or that outlasts the hook's
// timeout is not ours to handle: the docs say a PreToolUse command hook that times out or cannot
// start does not block the tool call. hooks.json says so in its description.
//
// Where the runs are looked for: the Bash tool keeps its working directory between calls, so a `cd`
// to another directory must not hide the active run. The runs of both the git top level of the
// event's `cwd` and the git top level of $CLAUDE_PROJECT_DIR (the directory the session started in)
// are collected, each run once however it was reached.
//
// That is enough for the Stop hook, but a merge runs in the shell's directory, and `gh pr merge 12`
// there merges PR 12 of whatever repository that directory is in. So the merge check goes one step
// further: with one run, the command is refused unless the run's top-level directory is the git top
// level of the event's `cwd` (a subdirectory of the run's repository passes; another repository, a
// nested one, or a directory that is not in a repository does not). Then `gh repo view --json
// nameWithOwner -q .nameWithOwner` is run there, which is the repository `gh pr merge 12` will use
// (with forks it can differ from the repository the run is for), and the merge is refused unless
// it is the run's <owner>/<repo>, compared without regard to case, or when gh cannot say.
//
// The PR head is read with `gh pr view <pr> -R <owner>/<repo> --json headRefOid -q .headRefOid` in
// the run's top-level directory, with a timeout. The PR number is the run's `active.pr`, and owner
// and repo are those readRun reads from the run's path, so the lookup asks about the run's own PR
// wherever the shell is. When the run has no numeric PR, or no usable owner and repo, gh is not
// called and the head is null. Any failure also gives null, which both decisions treat as "cannot
// tell". The environment variable FORGE_GUARD_PR_HEAD replaces the head call (a SHA, or `offline`
// for null), FORGE_GUARD_REPO replaces the repository call (`owner/repo`, or `offline` for null) and
// FORGE_GUARD_GH_TIMEOUT_MS the timeout of both: the tests use them to run without GitHub. They are
// read from this process's environment, which Claude Code sets up; a command that Claude runs in
// its shell cannot change them.
//
// Time: the hook has 30 seconds (hooks.json). A merge check asks git three times (the two top
// levels of the run lookup and the location check), 3 seconds each at most, and gh twice, 8
// seconds each at most: 9 + 16 = 25 seconds in the worst case.
export const GH_TIMEOUT_MS = 8_000;
export const GIT_TIMEOUT_MS = 3_000;
const SHA_40 = /^[0-9a-f]{40}$/i;
// An owner or a repo name as it may be handed to `gh -R`: no leading `-` (gh would read an option),
// and only the characters GitHub allows in a name.
const REPO_PART = /^(?!-)[A-Za-z0-9._-]+$/;
const NOTHING = { stdout: '', exitCode: 0 };
const USAGE = 'usage: node forge-guard.mjs <stop | pre-tool-use | check-head [--run <dir>]>\n';
const STATUS_EXIT = { match: 0, stale: 1, unknown: 2, none: 2 };

function realOrResolved(p) {
  try {
    return fs.realpathSync(p);
  } catch {
    return path.resolve(p);
  }
}

// The trimmed stdout of `git <args>` in `dir`, or null when git is missing, fails or takes too long.
function git(dir, args) {
  try {
    const r = spawnSync('git', args, { cwd: dir, encoding: 'utf8', timeout: GIT_TIMEOUT_MS, stdio: ['ignore', 'pipe', 'ignore'] });
    if (r.status === 0 && typeof r.stdout === 'string') return r.stdout.trim() || null;
  } catch {
    // fall through
  }
  return null;
}

// The git top level of `dir`, or `dir` itself when it is not in a repository.
function topLevelOf(dir) {
  return git(dir, ['rev-parse', '--show-toplevel']) ?? dir;
}

// The top-level directory a run directory belongs to: five levels up from
// <top>/.forge/develop/<owner>/<repo>/<key>. null for a directory that is not laid out like that.
function topOfRun(dir) {
  const full = path.resolve(dir);
  const parts = full.split(path.sep);
  const n = parts.length;
  if (n >= 6 && parts[n - 4] === 'develop' && parts[n - 5] === '.forge') return path.resolve(full, '..', '..', '..', '..', '..');
  return null;
}

// The active runs of the git top levels of `cwd` and of $CLAUDE_PROJECT_DIR, each one once (by real
// path, so a symbolic link does not make a run count twice). Each run is what readRun returns plus
// `top`, the directory that holds its .forge directory.
export function collectRuns(cwd, projectDir = process.env.CLAUDE_PROJECT_DIR) {
  const runs = [];
  const seen = new Set();
  for (const dir of [cwd, projectDir]) {
    if (typeof dir !== 'string' || dir === '') continue;
    const top = topLevelOf(dir);
    for (const runDir of findActiveRuns(top)) {
      const key = realOrResolved(runDir);
      if (seen.has(key)) continue;
      seen.add(key);
      runs.push({ ...readRun(runDir), top });
    }
  }
  return runs;
}

// What answers a `gh` call here: the real gh, or in a cloud session forge's own (see forge-gh.mjs).
const FORGE_GH = path.join(path.dirname(fileURLToPath(import.meta.url)), 'forge-gh.mjs');
const ghCommand = (args) => (overRest() ? [process.execPath, [FORGE_GH, ...args]] : ['gh', args]);

// The PR head of a run, or null when it cannot be read. See the notes above.
export function fetchPrHead(run) {
  const override = process.env.FORGE_GUARD_PR_HEAD?.trim();
  if (override) return override.toLowerCase() === 'offline' ? null : override;
  const pr = activePrOf(run);
  if (pr === null || !REPO_PART.test(run.owner ?? '') || !REPO_PART.test(run.repo ?? '')) return null;
  const args = ['pr', 'view', String(pr), '-R', `${run.owner}/${run.repo}`, '--json', 'headRefOid', '-q', '.headRefOid'];
  const configured = Number(process.env.FORGE_GUARD_GH_TIMEOUT_MS);
  try {
    const r = spawnSync(...ghCommand(args), {
      cwd: run.top ?? undefined,
      encoding: 'utf8',
      timeout: Number.isFinite(configured) && configured > 0 ? configured : GH_TIMEOUT_MS,
      stdio: ['ignore', 'pipe', 'ignore'],
      env: { ...process.env, GH_PROMPT_DISABLED: '1' },
    });
    const out = r.status === 0 && typeof r.stdout === 'string' ? r.stdout.trim() : '';
    return SHA_40.test(out) ? out : null;
  } catch {
    return null;
  }
}

// The `owner/repo` that `gh` resolves in `dir`, which is the repository `gh pr merge` would act on
// there, or null when it cannot be read. See the notes above on FORGE_GUARD_REPO.
export function fetchRepoName(dir) {
  const override = process.env.FORGE_GUARD_REPO?.trim();
  if (override) return override.toLowerCase() === 'offline' ? null : override;
  const configured = Number(process.env.FORGE_GUARD_GH_TIMEOUT_MS);
  try {
    const r = spawnSync(...ghCommand(['repo', 'view', '--json', 'nameWithOwner', '-q', '.nameWithOwner']), {
      cwd: dir,
      encoding: 'utf8',
      timeout: Number.isFinite(configured) && configured > 0 ? configured : GH_TIMEOUT_MS,
      stdio: ['ignore', 'pipe', 'ignore'],
      env: { ...process.env, GH_PROMPT_DISABLED: '1' },
    });
    const out = r.status === 0 && typeof r.stdout === 'string' ? r.stdout.trim() : '';
    return /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(out) ? out : null;
  } catch {
    return null;
  }
}

// The commit this working copy is at, or null.
export function localHead(dir) {
  const out = git(dir, ['rev-parse', 'HEAD']);
  return out !== null && SHA_40.test(out) ? out : null;
}

const defaultDeps = { collectRuns, fetchPrHead, fetchRepoName, localHead };

function parseObject(text) {
  try {
    const value = JSON.parse(text);
    return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

function eventCwd(input) {
  return typeof input?.cwd === 'string' && input.cwd !== '' ? input.cwd : process.cwd();
}

function messageOf(error) {
  return error instanceof Error ? error.message : String(error);
}

// The Stop hook. `raw` is stdin; returns { stdout, exitCode } (and `stderr` after a failure, which
// Claude never sees on exit 0 but the debug log shows).
export function handleStop(raw, deps = defaultDeps) {
  try {
    const input = parseObject(raw);
    if (input === null) return NOTHING;
    const stopHookActive = input.stop_hook_active === true;
    const runs = stopHookActive ? [] : deps.collectRuns(eventCwd(input));
    // Ask GitHub only when the answer can matter: the same conditions under which decideStop blocks.
    const [only] = runs;
    const needsHead = runs.length === 1 && GATE_STAGES.has(only.stage) && Boolean(only.evidenceSha);
    const verdict = decideStop({ runs, prHeadSha: needsHead ? deps.fetchPrHead(only) : null, stopHookActive });
    if (!verdict.block) return NOTHING;
    return { stdout: `${JSON.stringify({ decision: 'block', reason: verdict.reason })}\n`, exitCode: 0 };
  } catch (error) {
    return { stdout: '', exitCode: 0, stderr: `forge-guard stop: ${messageOf(error)}\n` };
  }
}

function denyMerge(reason) {
  const output = { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason };
  return { stdout: `${JSON.stringify({ hookSpecificOutput: output })}\n`, exitCode: 0 };
}

// The PreToolUse hook for Bash. `raw` is stdin. A command that is not a merge candidate costs
// nothing: no run is looked up and gh is not called.
export function handlePreToolUse(raw, deps = defaultDeps) {
  let command = raw;
  try {
    const input = parseObject(raw);
    if (input !== null) command = typeof input.tool_input?.command === 'string' ? input.tool_input.command : null;
    if (command === null || !isMergeCommand(command)) return NOTHING;
    if (input === null) {
      return denyMerge(
        'Merge blocked: the forge-guard hook could not read its input (it is not JSON) and the text looks like a ' +
          'merge, so it is refused. Run the command again; if this keeps happening, tell the user.',
      );
    }
    const cwd = eventCwd(input);
    const runs = deps.collectRuns(cwd);
    if (runs.length === 1) {
      // The gate looked at this run, but the merge runs in `cwd`. See the notes on where runs are looked for.
      const cwdTop = topLevelOf(cwd);
      if (realOrResolved(runs[0].top) !== realOrResolved(cwdTop)) {
        return denyMerge(
          `Merge blocked: this command runs outside the run's repository. The active forge run is in ${runs[0].top}, ` +
            `but the command runs in ${cwdTop}, and a merge there would not be the one the user approved. ` +
            `Run \`cd ${runs[0].top}\` as a separate command first, then the merge as another command: ` +
            `\`cd ${runs[0].top} && gh pr merge <PR>\` on one line is not the accepted form.`,
        );
      }
      // `gh pr merge` acts on the repository gh resolves in that directory; the head is read from the run's.
      const wanted = runs[0].owner && runs[0].repo ? `${runs[0].owner}/${runs[0].repo}` : null;
      const resolved = deps.fetchRepoName(cwdTop);
      if (wanted === null || resolved === null || resolved.toLowerCase() !== wanted.toLowerCase()) {
        return denyMerge(
          `Merge blocked: the repository that gh resolves in ${cwdTop} is ${resolved ?? '(gh could not tell)'}, ` +
            `but the active forge run is for ${wanted ?? '(a repository it does not record)'}. ` +
            'A merge there would not be the PR the user approved. Check that gh is logged in and that the ' +
            "directory's remote and `gh repo set-default` point at the run's repository.",
        );
      }
    }
    const prHeadSha = runs.length === 1 ? deps.fetchPrHead(runs[0]) : null;
    const verdict = decideMerge({ runs, command, prHeadSha });
    return verdict.deny ? denyMerge(verdict.reason) : NOTHING;
  } catch (error) {
    let candidate = false;
    try {
      candidate = typeof command === 'string' && isMergeCommand(command);
    } catch {
      // cannot tell, so not a candidate
    }
    if (!candidate) return { stdout: '', exitCode: 0, stderr: `forge-guard pre-tool-use: ${messageOf(error)}\n` };
    return denyMerge(
      `Merge blocked: the forge-guard hook failed (${messageOf(error)}) and the command could be a merge, so it is ` +
        'refused. Run the command again; if this keeps happening, tell the user.',
    );
  }
}

function checkHeadResult(fields, exitCode, stderr = '') {
  const out = { evidenceSha: null, prHeadSha: null, localHead: null, status: 'unknown', ...fields };
  return { stdout: `${JSON.stringify(out)}\n`, stderr, exitCode: exitCode ?? STATUS_EXIT[out.status] };
}

// check-head: the verified commit of one run against the PR head. The run is the one given by
// --run <dir>, else the one active run that the directories of the hooks' lookup reach. Status and
// exit code: match 0, stale 1, unknown 2 (no PR head, or several runs and no --run), none 2 (no
// evidence, or no run).
export function handleCheckHead(args, deps = defaultDeps) {
  let runDir = null;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--run') runDir = args[++i];
    else if (arg.startsWith('--run=')) runDir = arg.slice('--run='.length);
    else return { stdout: '', stderr: `forge-guard check-head: unknown argument ${JSON.stringify(arg)}\n${USAGE}`, exitCode: 64 };
    if (!runDir) return { stdout: '', stderr: `forge-guard check-head: --run needs a directory\n${USAGE}`, exitCode: 64 };
  }
  try {
    let run = null;
    if (runDir !== null) {
      run = { ...readRun(runDir), top: topOfRun(runDir) ?? process.cwd() };
    } else {
      const runs = deps.collectRuns(process.cwd());
      if (runs.length > 1) {
        return checkHeadResult(
          { localHead: deps.localHead(process.cwd()) },
          undefined,
          `forge-guard check-head: several forge runs are active (${runs.map((r) => r.dir).join(', ')}); pass --run <dir>\n`,
        );
      }
      run = runs[0] ?? null;
    }
    const evidenceSha = run?.evidenceSha ?? null;
    const prHeadSha = run ? deps.fetchPrHead(run) : null;
    return checkHeadResult({
      evidenceSha,
      prHeadSha,
      localHead: deps.localHead(run?.top ?? process.cwd()),
      status: compareHead({ evidenceSha, prHeadSha }),
    });
  } catch (error) {
    return checkHeadResult({}, 2, `forge-guard check-head: ${messageOf(error)}\n`);
  }
}

async function readStdin() {
  if (process.stdin.isTTY) return '';
  const chunks = [];
  try {
    for await (const chunk of process.stdin) chunks.push(chunk);
  } catch {
    // use what arrived
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function main(argv) {
  const [command, ...rest] = argv;
  let result;
  if (command === 'stop') result = handleStop(await readStdin());
  else if (command === 'pre-tool-use') result = handlePreToolUse(await readStdin());
  else if (command === 'check-head') result = handleCheckHead(rest);
  else result = { stdout: '', stderr: USAGE, exitCode: 64 };
  // Set the exit code instead of calling process.exit(), so that a large answer is written out first.
  process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  process.exitCode = result.exitCode;
}

// Runs only when this file is the one that node was started with (also through a symbolic link),
// not when a test or another script imports it.
function startedDirectly() {
  try {
    return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (startedDirectly()) {
  main(process.argv.slice(2)).catch((error) => {
    process.stderr.write(`forge-guard: ${messageOf(error)}\n`);
    process.exitCode = 1;
  });
}
