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

// The "gh pr merge" matcher the PreToolUse hook relies on. Quoted text is removed first, so
// `echo "gh pr merge"` is not a merge; the pattern then needs `gh pr merge` at the start of a
// command, after a separator or an opening parenthesis, and followed by whitespace, the end of the
// string or a closing parenthesis, so `gh pr merged-list` is not a merge either.
const QUOTED = /"(?:\\.|[^"\\])*"|'[^']*'/g;
const MERGE = /(^|[\s;&|(])gh\s+pr\s+merge(\s|$|\))/;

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

// True when the Bash command runs `gh pr merge`. See MERGE above for what counts.
export function isMergeCommand(command) {
  if (typeof command !== 'string') return false;
  return MERGE.test(command.replace(QUOTED, '""'));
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

// The PreToolUse hook for Bash: should this command be refused?
//
// Only `gh pr merge` is ever refused, and only while there is exactly one run (with 0 runs there
// is no forge gate to enforce; with 2+ the hook cannot tell which run applies). The merge is
// refused unless the run has an approval whose sha is the current PR head. An unreadable PR head
// (prHeadSha null) is refused too: unlike the Stop hook, a merge cannot be undone, so the hook
// does not guess.
export function decideMerge({ runs, command, prHeadSha } = {}) {
  if (!isMergeCommand(command)) return { deny: false };
  if (!Array.isArray(runs) || runs.length !== 1) return { deny: false };
  const [run] = runs;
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
