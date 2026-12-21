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
// from the path, and the PreToolUse hook refuses a merge that names another repository.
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

// The merge matcher the PreToolUse hook relies on. It FAILS CLOSED: when it cannot tell, the
// command counts as a merge. The cost is that text which only mentions the command
// (`git commit -m "explain gh pr merge"`) is refused while a forge run is active; reword it.
//
// The command is split into words once (tokenize), then walked once (scanWords), so the time is
// linear in its length. A quoted string is one word with its quote characters removed; a word that
// holds whitespace is a possible command of its own (`bash -c "gh pr merge 1"`, `eval ...`), and
// is split and walked again, up to MAX_NESTING levels deep. Unquoted `;` `&` `|` `(` `)` newline
// and backtick end a command; a backslash-newline is a space.
//
// A command is a merge when, in one command, it has the words
//   gh [flags] pr [flags] merge
// where `gh` is a word of its own or a path ending in `/gh`, a flag is a word that starts with `-`
// plus (if the next word does not start with `-`) a value word, and `merge` ends at the end of the
// word or at a character outside [A-Za-z0-9_-] (so `merge>/dev/null` is a merge and
// `merged-list` and `merge-queue` are not). It is also a merge when, after `gh [flags] api`,
//   - any later word, with no limit on separators, holds /pulls/<x>/merge (followed by the end or
//     a character outside [A-Za-z0-9_-]); or
//   - there is a PUT method (`-X PUT`, `-XPUT`, `--method PUT`, `--method=PUT`) and any word holds
//     /pulls/.
// A command over 64 KB that has a `gh` word is treated as a merge without being read.
//
// Not caught: a command that reaches `gh` through an alias or a variable (`$GH pr merge`), the
// GraphQL `mergePullRequest` mutation, and any other client of the GitHub API (`curl`). Quotes
// inside a word do not hide a merge: `gh "pr" merge` and `g'h' pr merge` are read as `gh pr merge`.
const MAX_COMMAND_LENGTH = 64 * 1024;
const MAX_NESTING = 8;
const GH_WORD = /\bgh\b/;
const MERGE_WORD = /^merge(?![A-Za-z0-9_-])/;
const API_PULLS_MERGE = /\/pulls\/([^/\s]+)\/merge(?![A-Za-z0-9_-])/g;
const API_PULLS = /\/pulls\/([^/\s]+)/;
const PR_URL = /^https?:\/\/.*\/pull\/(\d+)(?:[/?#].*)?$/;
// `gh pr merge` flags that take a value, from `gh pr merge --help`. A bundle of short flags takes
// one when its last letter does (`-sb "msg"`): A (author-email), b (body), F (body-file),
// t (subject), R (repo).
const VALUE_FLAGS = new Set(['--author-email', '--body', '--body-file', '--subject', '--match-head-commit', '--repo']);
const SHORT_VALUE_FLAG = /^-[A-Za-z]*[AbFtR]$/;
const SHORT_REPO_FLAG = /^-[A-Za-z]*R$/;
// A repository named in a command: a PR URL, or the repos/<owner>/<repo>/ part of an API path.
const URL_REPO = /https?:\/\/[^/\s]+\/([^/\s]+)\/([^/\s]+)\/pull\/\d+/g;
const API_REPO = /repos\/([^/\s]+)\/([^/\s]+)\//g;

// What a merge names as its target when that is not a PR number: a branch, a variable, a word
// that cannot be read. decideMerge refuses it when the run has a PR number.
const UNVERIFIABLE = Symbol('unverifiable');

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

// Splits a command into words. A word is { text, multi }; a command separator is null (runs of
// them collapse into one). Quote characters are removed, and a quoted string stays inside its
// word, whitespace included, so `-t "A & B"` is one value; `multi` says the word holds whitespace.
// One pass over the characters.
function tokenize(text) {
  const words = [];
  let buf = '';
  let inWord = false; // a word has started (an empty "" still counts)
  let quoted = false; // the word has a quote or an escape in it, the only way it can hold whitespace
  let quote = null;
  const endWord = () => {
    if (!inWord) return;
    words.push({ text: buf, multi: quoted && /\s/.test(buf) });
    buf = '';
    inWord = false;
    quoted = false;
  };
  const separator = () => {
    endWord();
    if (words.length > 0 && words[words.length - 1] !== null) words.push(null);
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote === "'") {
      if (c === "'") quote = null;
      else buf += c;
    } else if (quote === '"') {
      if (c === '"') quote = null;
      else if (c === '\\' && i + 1 < text.length) buf += text[++i];
      else buf += c;
    } else if (c === '\\') {
      quoted = true;
      const next = text[i + 1];
      if (next === '\n') {
        endWord();
        i += 1;
      } else if (next === '\r' && text[i + 2] === '\n') {
        endWord();
        i += 2;
      } else if (next !== undefined) {
        buf += next;
        inWord = true;
        i += 1;
      } else {
        buf += c;
        inWord = true;
      }
    } else if (c === "'" || c === '"') {
      quote = c;
      inWord = true;
      quoted = true;
    } else if (c === ' ' || c === '\t' || c === '\r') {
      endWord();
    } else if (c === '\n' || c === ';' || c === '&' || c === '|' || c === '(' || c === ')' || c === '`') {
      separator();
    } else {
      buf += c;
      inWord = true;
    }
  }
  endWord();
  return words;
}

// The PR a `gh pr merge` or API path names: a number, `#number`, a PR URL, or UNVERIFIABLE.
function prFrom(text) {
  const number = /^#?(\d+)$/.exec(text) ?? PR_URL.exec(text);
  return number ? Number(number[1]) : UNVERIFIABLE;
}

// What the merge whose `merge` word is words[at] names: the first word after it that is not a
// flag or a flag's value is the target. null when the command names none (it ends first).
function targetAfter(words, at) {
  for (let i = at + 1; i < words.length; i++) {
    if (words[i] === null) return { pr: null };
    const text = words[i].text;
    if (text.startsWith('-')) {
      if ((VALUE_FLAGS.has(text) || SHORT_VALUE_FLAG.test(text)) && words[i + 1] != null) i++;
      continue;
    }
    return { pr: prFrom(text), word: text };
  }
  return { pr: null };
}

// A repository named by a flag value, a GH_REPO assignment, a URL or an API path, as
// { owner, repo }. null for something that is not OWNER/REPO (gh refuses it) and for the
// {owner}/{repo} placeholders, which mean the current repository. { unverifiable } for a value
// that holds a variable or a command substitution.
function repoRefOf(spec) {
  if (spec.includes('$')) return { unverifiable: spec };
  const parts = spec.replace(/^=/, '').split('/').filter(Boolean);
  if (parts.length < 2) return null;
  const [owner, repo] = parts.slice(-2);
  if (/^[{:]/.test(owner) || /^[{:]/.test(repo)) return null;
  return { owner, repo };
}

function addRepoRef(found, spec) {
  const ref = repoRefOf(spec);
  if (ref) found.repos.push(ref);
}

// Records the repositories that words[i] names.
function collectRepos(words, i, found) {
  const text = words[i].text;
  if (text.startsWith('-')) {
    if (text === '--repo' || SHORT_REPO_FLAG.test(text)) {
      if (words[i + 1] != null) addRepoRef(found, words[i + 1].text);
    } else if (text.startsWith('--repo=')) {
      addRepoRef(found, text.slice('--repo='.length));
    } else if (text.startsWith('-R') && text.length > 2) {
      addRepoRef(found, text.slice(2));
    }
  } else if (text.startsWith('GH_REPO=')) {
    addRepoRef(found, text.slice('GH_REPO='.length));
  }
  if (text.includes('://')) for (const m of text.matchAll(URL_REPO)) addRepoRef(found, `${m[1]}/${m[2]}`);
  if (text.includes('repos/')) for (const m of text.matchAll(API_REPO)) addRepoRef(found, `${m[1]}/${m[2]}`);
}

// Walks one command's words once, in order, and records into `found`:
//   found.merges  { pr, word? } for each merge: pr is a number, null (names none) or UNVERIFIABLE
//   found.repos   { owner, repo } or { unverifiable } for each repository the words name
// The `gh [flags] pr [flags] merge` match is a small state machine that keeps every way the words
// so far could be read (a word after a flag may be its value or the next keyword), so each word is
// looked at once. A, Av: after `gh` waiting for `pr` / `api`; Av is right after a flag. P, Pv: the
// same, after `pr`, waiting for `merge`.
function scanWords(words, found) {
  let A = false;
  let Av = false;
  let P = false;
  let Pv = false;
  let apiAt = -1;
  let methodFlag = false;
  let put = false;
  const pullsWords = [];
  for (let i = 0; i < words.length; i++) {
    if (words[i] === null) {
      A = Av = P = Pv = false;
      methodFlag = false;
      continue;
    }
    const text = words[i].text;
    collectRepos(words, i, found);

    if (apiAt >= 0 && i > apiAt) {
      if (text.includes('/pulls/')) {
        pullsWords.push(text);
        for (const m of text.matchAll(API_PULLS_MERGE)) {
          found.merges.push({ pr: /^\d+$/.test(m[1]) ? Number(m[1]) : UNVERIFIABLE, word: text });
        }
      }
      if (methodFlag && text.toUpperCase() === 'PUT') put = true;
      if (text.startsWith('-') && /^(?:-X|--method=)PUT$/i.test(text)) put = true;
      methodFlag = text === '-X' || text === '--method';
    }

    const flag = text.startsWith('-');
    let nextA = false;
    let nextAv = false;
    let nextP = false;
    let nextPv = false;
    if (A || Av) {
      if (text === 'pr') nextP = true;
      else if (text === 'api' && apiAt < 0) apiAt = i;
      if (flag) nextAv = true;
      else if (Av) nextA = true;
    }
    if (P || Pv) {
      if (MERGE_WORD.test(text)) found.merges.push(targetAfter(words, i));
      if (flag) nextPv = true;
      else if (Pv) nextP = true;
    }
    if (text === 'gh' || text.endsWith('/gh')) nextA = true;
    A = nextA;
    Av = nextAv;
    P = nextP;
    Pv = nextPv;
  }
  if (put) {
    for (const word of pullsWords) {
      const n = API_PULLS.exec(word)[1];
      found.merges.push({ pr: /^\d+$/.test(n) ? Number(n) : UNVERIFIABLE, word });
    }
  }
}

// Reads `text` as a command and records its merges and repositories into `found`; then reads each
// word that holds whitespace as a command too.
function inspectText(text, depth, found) {
  const words = tokenize(text);
  scanWords(words, found);
  for (const word of words) {
    if (word === null || !word.multi) continue;
    if (depth < MAX_NESTING) inspectText(word.text, depth + 1, found);
    else if (GH_WORD.test(word.text)) found.merges.push({ pr: UNVERIFIABLE, word: '(nested too deep to read)' });
  }
}

// Every merge the command runs and every repository it names; see the matcher notes above.
function inspect(command) {
  const found = { merges: [], repos: [] };
  if (typeof command !== 'string') return found;
  if (command.length > MAX_COMMAND_LENGTH) {
    if (GH_WORD.test(command)) found.merges.push({ pr: UNVERIFIABLE, word: '(command over 64 KB)' });
    return found;
  }
  inspectText(command, 0, found);
  return found;
}

// True when the Bash command runs `gh pr merge` or merges through `gh api`. See the matcher
// notes above for exactly what counts; it errs on the side of true.
export function isMergeCommand(command) {
  return inspect(command).merges.length > 0;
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
//   - the run records its owner and repo and the command names a different repository (`-R`,
//     `--repo`, `GH_REPO=`, a PR URL, an API path), or one it cannot read;
//   - the run has a PR number and the command does not name exactly that PR or none at all: the
//     target is another number, a branch, a variable, or a word that is not a PR number or URL;
//   - the run has no approval;
//   - the PR head could not be read (prHeadSha null): the hook does not guess;
//   - the approved sha is not the PR head: the PR moved after the user approved.
// A merge that names no PR is checked by the approval and the head only (and, for the repository
// and the PR number, only when the run records them).
export function decideMerge({ runs, command, prHeadSha } = {}) {
  const { merges, repos } = inspect(command);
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

  if (run.owner && run.repo) {
    const here = `${run.owner}/${run.repo}`;
    for (const ref of repos) {
      if (ref.unverifiable !== undefined) {
        return {
          deny: true,
          reason:
            `Merge blocked: this command names a repository it does not spell out (${ref.unverifiable}), ` +
            `and the active forge run is for ${here}. Name the repository literally or leave it out.`,
        };
      }
      if (ref.owner.toLowerCase() !== run.owner.toLowerCase() || ref.repo.toLowerCase() !== run.repo.toLowerCase()) {
        return {
          deny: true,
          reason: `Merge blocked: this command names ${ref.owner}/${ref.repo}, but the active forge run is for ${here}.`,
        };
      }
    }
  }

  const activePr = activePrOf(run);
  if (activePr !== null) {
    const other = merges.find((m) => m.pr !== null && m.pr !== activePr);
    if (other) {
      return {
        deny: true,
        reason:
          other.pr === UNVERIFIABLE
            ? `Merge blocked: the PR this command merges cannot be told from "${other.word}", and the ` +
              `active forge run is for PR #${activePr}. Name the PR by its number: gh pr merge ${activePr}.`
            : `Merge blocked: this command merges PR #${other.pr}, but the active forge run is for ` +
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
