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
//                    PreToolUse hook lets `gh pr merge` through only while it equals the PR head.
//
// A run's `stage`, `evidence/latest` and `approval` may all be missing (readRun returns null for
// each), and every read here fails open: a hook must never crash or trap a session over a file
// it cannot read.
//
// The "PR head" is the PR's latest commit on GitHub (headRefOid), or the pushed remote branch
// while there is no PR. Callers fetch it and pass it in as `prHeadSha`; null means it could not
// be read (no gh, not logged in, offline).
import fs from 'node:fs';
import path from 'node:path';

const GATE_STAGES = new Set(['verify', 'watch', 'gate']);

// The merge matcher the PreToolUse hook relies on. It FAILS CLOSED: a command counts as a merge
// when it contains the words `gh`, `pr`, `merge` in that order wherever they appear, so a merge
// inside quotes, a `bash -c` / `sh -c` / `eval` string, `$( )` or backticks is caught too. The cost
// is that text which only mentions the command (`git commit -m "explain gh pr merge"`) is refused
// while a forge run is active; reword it.
//
//   gh        a word of its own: at the start of the string, or after whitespace, `;` `&` `|`
//             `(`, a backtick, a quote, a backslash, or a `/` (so /usr/bin/gh counts).
//   flags     any gh flags may sit between `gh` and `pr`, and between `pr` and `merge`
//             (`-R o/r`, `--repo o/r`, `--repo=o/r`). A flag is a word that starts with `-`,
//             plus one value word after it.
//   merge     must end the word: followed by whitespace, the end of the string, or one of
//             `)` `;` `&` `|` a backtick `"` `'`. So `gh pr merged-list` is not a merge.
//
// `gh api ... /pulls/<n>/merge` is a merge too, because it does the same thing through the API.
//
// Not caught: a command that builds `gh` from an alias or a variable, quotes inside a single
// word (`gh "pr" merge`), and the GraphQL `mergePullRequest` mutation.
//
// STOP are the characters that end a shell word's flags; \x60 is a backtick.
const STOP = String.raw`;&|()\x60`;
const FLAGS = String.raw`(?:\s+-[^\s${STOP}]*(?:\s+[^\s${STOP}-][^\s${STOP}]*)?)*`;
const BEFORE = String.raw`(?:^|[\s;&|(\x60"'\\/])`;
const AFTER = String.raw`(?=$|[\s)&;|\x60"'])`;
const PR_MERGE = new RegExp(String.raw`${BEFORE}gh${FLAGS}\s+pr${FLAGS}\s+merge${AFTER}`, 'g');
const API_MERGE = new RegExp(String.raw`${BEFORE}gh${FLAGS}\s+api(?=\s)[^;&|\n]*?/pulls/([^/\s]+)/merge${AFTER}`, 'g');

// Splits what follows `gh pr merge` into words, keeping quoted text (`--body "a b"`,
// `--body="a b"`) inside one word and giving each shell separator a word of its own.
const ARG_WORD = /(?:"(?:\\.|[^"\\])*"|'[^']*'|[^\s"';&|()`])+|[;&|()`\n]/g;
const SEPARATOR_WORD = /^[;&|()`\n]$/;
// `gh pr merge` flags that take a value, from `gh pr merge --help`. Their value is not the PR.
const VALUE_FLAGS = new Set(['-A', '--author-email', '-b', '--body', '-F', '--body-file', '-t', '--subject', '--match-head-commit', '-R', '--repo']);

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
// hooks do not act on; /forge:develop reports it before it starts.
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

// Reads a run directory. Never throws. A missing or unreadable `stage`, `evidence/latest` or
// `approval` gives null; so does an `approval` that is not a JSON object with a non-empty string
// `sha` (the merge guard must treat a garbled approval as no approval). `active` gives {} when
// missing or not valid JSON. When present, `approval` is the whole parsed object, so it also
// carries `text` and `unverifiedAccepted`.
export function readRun(dir) {
  const active = readJson(path.join(dir, 'active'));
  const stageText = readText(path.join(dir, 'stage'));
  const evidenceText = readText(path.join(dir, 'evidence', 'latest'));
  const approval = readJson(path.join(dir, 'approval'));

  return {
    dir,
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

// The PR number a `gh pr merge` word list names: a number (`12`, `#12`) or a URL
// (`https://host/o/r/pull/12`) as the first argument that is not a flag or a flag's value.
// null when it names none (no argument, a branch name, or the command ends first: a separator
// word is not a number either).
function prNamedBy(words) {
  for (let i = 0; i < words.length; i++) {
    const word = words[i].replace(/["']/g, '');
    if (word.startsWith('-')) {
      if (VALUE_FLAGS.has(word)) i++;
      continue;
    }
    const number = /^#?(\d+)$/.exec(word) ?? /^https?:\/\/.*\/pull\/(\d+)\/?(?:[?#].*)?$/.exec(word);
    return number ? Number(number[1]) : null;
  }
  return null;
}

// Every merge the command runs, as [{ pr }]: `pr` is the PR number the merge names, or null
// when it names none (`gh pr merge` alone, or with a branch). [] when it merges nothing. A
// backslash-newline is a line continuation, so it counts as a space.
function findMerges(command) {
  if (typeof command !== 'string') return [];
  const text = command.replace(/\\\r?\n/g, ' ');
  const merges = [];
  for (const m of text.matchAll(PR_MERGE)) {
    const rest = text.slice(m.index + m[0].length);
    merges.push({ pr: prNamedBy(rest.match(ARG_WORD) ?? []) });
  }
  for (const m of text.matchAll(API_MERGE)) {
    merges.push({ pr: /^\d+$/.test(m[1]) ? Number(m[1]) : null });
  }
  return merges;
}

// True when the Bash command runs `gh pr merge` or merges through `gh api`. See the matcher
// above for exactly what counts; it errs on the side of true.
export function isMergeCommand(command) {
  return findMerges(command).length > 0;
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
// Only a merge command (see isMergeCommand) is ever refused. With no run there is no forge gate
// to enforce, so it is allowed. With two or more runs it is refused: the hook cannot tell which
// run the merge belongs to, and a merge cannot be undone. (The Stop hook does the opposite and
// lets Claude stop, since refusing to stop is the thing that traps a session.)
//
// With exactly one run, the merge is refused when
//   - it names a PR (`gh pr merge 99`, a /pull/99 URL, an API path) and the run's `active.pr` is a
//     different number: the approval belongs to another PR;
//   - the run has no approval;
//   - the PR head could not be read (prHeadSha null): the hook does not guess;
//   - the approved sha is not the PR head: the PR moved after the user approved.
// A merge that names no PR is checked by the approval and the head only.
export function decideMerge({ runs, command, prHeadSha } = {}) {
  const merges = findMerges(command);
  if (merges.length === 0) return { deny: false };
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
  const activePr = activePrOf(run);
  if (activePr !== null) {
    const other = merges.find((m) => m.pr !== null && m.pr !== activePr);
    if (other) {
      return {
        deny: true,
        reason:
          `Merge blocked: this command merges PR #${other.pr}, but the active forge run is for ` +
          `PR #${activePr}. The approval does not cover another PR.`,
      };
    }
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
