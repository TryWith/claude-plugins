// Tests for forge-guard.mjs. Run with: node --test plugins/forge/hooks/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
// The CLI entry points are used through this namespace so that a missing export fails the test that
// needs it, not the import of the whole file.
import * as guard from './forge-guard.mjs';
import {
  runKey,
  findActiveRuns,
  readRun,
  compareHead,
  isMergeCommand,
  decideStop,
  decideMerge,
} from './forge-guard.mjs';

const A = 'a'.repeat(40);
const B = 'b'.repeat(40);

function tmpTop() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'forge-guard-'));
}

// Creates <top>/.forge/develop/<owner>/<repo>/<key>/ and writes the files that are given.
// A file left out (undefined) is not created, so a test can model a run that is missing it.
function makeRun(top, { owner = 'o', repo = 'r', key = 'issue-1', active, stage, evidence, approval } = {}) {
  const dir = path.join(top, '.forge', 'develop', owner, repo, key);
  fs.mkdirSync(dir, { recursive: true });
  const put = (rel, text) => {
    if (text === undefined) return;
    const file = path.join(dir, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, typeof text === 'string' ? text : JSON.stringify(text));
  };
  put('active', active);
  put('stage', stage);
  put('evidence/latest', evidence);
  put('approval', approval);
  return dir;
}

// A run as readRun returns it, for the pure decision functions.
function run(fields = {}) {
  return { dir: '/x', active: {}, stage: null, evidenceSha: null, approval: null, ...fields };
}

// ---- runKey ----

test('runKey prefers issue, then pr, then branch', () => {
  assert.equal(runKey({ issue: 490, pr: 1165, branch: 'feat/x' }), 'issue-490');
  assert.equal(runKey({ pr: 1165, branch: 'feat/x' }), 'pr-1165');
  assert.equal(runKey({ branch: 'feat/a/b' }), 'feat-a-b');
});

test('runKey leaves a branch without a slash as it is', () => {
  assert.equal(runKey({ branch: 'main' }), 'main');
});

test('runKey throws when it has nothing to build a key from', () => {
  assert.throws(() => runKey({}));
});

// ---- compareHead ----

test('compareHead', () => {
  assert.equal(compareHead({ evidenceSha: A, prHeadSha: A }), 'match');
  assert.equal(compareHead({ evidenceSha: A, prHeadSha: B }), 'stale');
  assert.equal(compareHead({ evidenceSha: A, prHeadSha: null }), 'unknown');
  assert.equal(compareHead({ evidenceSha: null, prHeadSha: B }), 'none');
});

test('compareHead says none before unknown when both are missing', () => {
  assert.equal(compareHead({ evidenceSha: null, prHeadSha: null }), 'none');
});

test('compareHead ignores case and surrounding whitespace', () => {
  assert.equal(compareHead({ evidenceSha: A.toUpperCase(), prHeadSha: `${A}\n` }), 'match');
});

// ---- isMergeCommand: could this command merge? ----
//
// isMergeCommand does not decide whether a command is allowed; it picks the commands that decideMerge
// must look at. A command is such a candidate when it has a `gh` word and either a `merge` word or a
// PUT method together with /pulls/, read from the raw text and from the text with quotes and
// backslashes removed. It errs on the side of yes: decideMerge then accepts one canonical form only.

test('isMergeCommand', () => {
  for (const c of ['gh pr merge 12 --squash', 'gh  pr   merge', 'cd x && gh pr merge', '(gh pr merge)', 'echo "gh pr merge"'])
    assert.equal(isMergeCommand(c), true, c);
  for (const c of ['gh pr view', 'gh pr merged-list'])
    assert.equal(isMergeCommand(c), false, c);
});

test('isMergeCommand: a merge written with other separators, or ending the command', () => {
  for (const c of ['gh pr merge', 'git push; gh pr merge 1', 'true || gh pr merge 1', 'x | gh pr merge', 'echo hi\ngh pr merge 3', 'gh pr merge "12" --squash', "gh pr merge '12'"])
    assert.equal(isMergeCommand(c), true, c);
});

test('isMergeCommand: a merge inside quotes, a shell -c string, a substitution or a comment', () => {
  for (const c of [
    "echo 'gh pr merge'",
    'git commit -m "docs: explain gh pr merge"',
    'bash -c "gh pr merge 1"',
    "sh -c 'gh pr merge 1 --squash'",
    'eval "gh pr merge 1"',
    'echo "x" && echo "run gh pr merge now"',
    '`gh pr merge 1`',
    'echo $(gh pr merge 1)',
    'echo hi # gh pr merge 1',
  ])
    assert.equal(isMergeCommand(c), true, c);
});

test('isMergeCommand: the bypasses that fooled a tokenizer are candidates', () => {
  for (const c of [
    "# it's a comment\nbash -c 'gh pr merge 99'",
    "# it's a comment\nsh -c 'gh pr merge 99'",
    "# it's a comment\neval 'gh pr merge 99'",
    "# it's a comment\ngh pr merge --body 'x y' 99",
    "cat <<EOF\nit's\nEOF\nbash -c 'gh pr merge 99'",
    "{ echo a; } # it's\nbash -c 'gh pr merge 99'",
    'bash -c "gh pr \\\n merge 99"',
    'echo "$(gh pr merge \\\n 99)"',
    'OUT="$(gh pr merge --body "done now" 99)"',
    'gh pr merge -bwait 99',
    'gh pr merge -bt 99',
    'gh pr merge -tA 99',
    'gh pr merge -dRother/shop 12',
    'gh pr merge -R other/shop 12',
  ])
    assert.equal(isMergeCommand(c), true, c);
});

test('isMergeCommand: a path to gh, an env prefix, gh flags, a line continuation', () => {
  for (const c of [
    'gh -R o/r pr merge 1',
    'gh --repo o/r pr merge 1',
    'gh --repo=o/r pr merge 1',
    'gh pr -R o/r merge 1',
    'gh pr --repo o/r merge 1',
    '/usr/bin/gh pr merge 1',
    '/opt/homebrew/bin/gh -R o/r pr merge',
    'GH_TOKEN=x gh pr merge 1',
    'GH_REPO=o/r gh pr merge 1',
    'sudo gh pr merge 1',
    '\\gh pr merge 1',
    'gh \\\n  pr merge 1',
    'gh \\\r\n pr merge 1',
    'gh pr --merge',
  ])
    assert.equal(isMergeCommand(c), true, c);
});

test('isMergeCommand: quotes and escapes that split a word do not hide it', () => {
  for (const c of ['gh "pr" merge', "g'h' pr merge", 'g"h" pr merge', 'g\\h pr merge', 'g\\\nh pr merge', 'g\\\r\nh pr merge', 'gh p""r merge', "gh pr 'merge'", '"gh" pr merge', 'gh pr m"er"ge', 'gh pr me\\rge'])
    assert.equal(isMergeCommand(c), true, c);
});

test('isMergeCommand: merge ends at the end or at any character outside [A-Za-z0-9_-]', () => {
  for (const c of ['gh pr merge>/dev/null', 'gh pr merge}', 'gh pr merge$X', 'gh pr merge 2>&1', '{ gh pr merge; }', 'gh pr merge<x', 'gh pr merge\\', 'gh pr merge;', 'gh pr merge&&echo ok', 'gh pr merge|cat', 'gh pr merge)', 'gh pr merge`', 'x "gh pr merge"', "x 'gh pr merge'"])
    assert.equal(isMergeCommand(c), true, c);
  for (const c of ['gh pr merged-list', 'gh pr merge-queue', 'gh pr merge_all', 'gh pr merge2', 'gh pr mergex', 'gh pr automerge', 'gh pr unmerge', 'gh pr _merge'])
    assert.equal(isMergeCommand(c), false, c);
});

test('isMergeCommand: a gh api merge, by path or by PUT method', () => {
  for (const c of [
    'gh api -X PUT repos/o/r/pulls/5/merge',
    'gh api --method PUT /repos/o/r/pulls/5/merge -f merge_method=squash',
    'gh api repos/{owner}/{repo}/pulls/5/merge -X PUT',
    'gh api repos/o/r/pulls/5/merge -f commit_title="A & B"',
    'gh api -f commit_title=A & B repos/o/r/pulls/5/merge',
    'gh api repos/o/r/pulls/5/merge?x=1',
    'gh api repos/o/r/pulls/5/merge#frag',
    'gh api repos/o/r/pulls/5/merge/',
    'gh api repos/o/r/issues/5/merge',
    'cd x && gh api -X PUT repos/o/r/pulls/5/merge',
    'sh -c "gh api -X PUT repos/o/r/pulls/5/merge"',
    '/usr/bin/gh api -X PUT repos/o/r/pulls/5/merge',
    'gh api -X PUT repos/o/r/pulls/5/foo',
    'gh api -XPUT repos/o/r/pulls/5/foo',
    'gh api --method PUT repos/o/r/pulls/5/foo',
    'gh api --method=PUT repos/o/r/pulls/5/foo',
    'gh api repos/o/r/pulls/5/foo --method put',
    'gh api repos/o/r/pulls/5/foo -X PUT',
    'gh api -X "PUT" repos/o/r/pulls/5/foo',
    'gh api x-X PUT repos/o/r/pulls/5/foo',
    "gh api -X 'put' repos/o/r/pulls/5/foo",
  ])
    assert.equal(isMergeCommand(c), true, c);
});

test('isMergeCommand: a merge through forge-gh.mjs, and the auto-merge route of the cloud proxy', () => {
  for (const c of [
    'node /p/hooks/forge-gh.mjs pr merge 5 --squash',
    'node "/p/hooks/forge-gh.mjs" pr merge 5',
    'gh api -X PUT repos/o/r/pulls/5/ccr/auto_merge',
    'node /p/hooks/forge-gh.mjs api -X PUT repos/o/r/pulls/5/ccr/auto_merge',
  ])
    assert.equal(isMergeCommand(c), true, c);
  for (const c of ['node /p/hooks/forge-gh.mjs pr view 5', 'node --test hooks/forge-gh.test.mjs']) assert.equal(isMergeCommand(c), false, c);
});

test('isMergeCommand: the read-only gh calls that watch and verify make are not candidates', () => {
  for (const c of [
    'gh pr view 12 --json mergeable,mergeStateStatus',
    'gh pr view 12 --json mergeable,mergeStateStatus,statusCheckRollup,headRefOid',
    'gh pr view 12 --json mergedAt,mergeCommit',
    'gh pr view 12 --jq .merged',
    'gh pr view --json headRefOid -q .headRefOid',
    'gh pr list --search "is:merged"',
    'gh pr checks 12 --watch',
    'gh pr create --title "x" --body-file body.md',
    // an expansion is not a trigger: forge's own skills run these all the time
    'gh pr view "$PR_NUMBER" --json headRefOid -q .headRefOid',
    'gh pr view $(git branch --show-current) --json headRefOid',
    'gh pr view `echo 12` --json headRefOid',
    'gh pr view "${PR}" --json mergeable',
    'PR=$(gh pr view --json number -q .number); gh pr checks "$PR" --watch',
    // sh without -c, and eval, evaluate, alias, extension as parts of other words
    'gh pr view 12; bash script.sh',
    'gh pr view 12 && sh build.sh --check',
    'gh pr view 12 --json evaluate',
    'gh pr view 12; evaluate',
    'gh pr view aliases',
    // words that end with, or start with, eval or sh
    'gh pr view 12; echo retrieval',
    'gh pr view 12; shfmt -c file',
    'gh pr view 12; refresh -c x',
    'gh pr view 12; bash-completion -c x',
    // a -c flag without a shell
    'gh pr view 12 --json number; tar -czf out.tgz dir',
    'gh pr view 12; git commit -c HEAD',
    'gh extract x',
    'gh aliased x',
    'gh pr view 12 --json extension',
    'gh pr view 12; echo bash -x',
    'gh api repos/o/r/pulls/5',
    'gh api repos/o/r/pulls/5/comments',
    'gh api repos/o/r/pulls/5/merge-base',
    'gh api repos/o/r/pulls/5/merge_commit',
    'gh api -X GET repos/o/r/pulls/5/foo',
    'gh api -X PUT repos/o/r/issues/5/labels',
    'gh api -X PUTX repos/o/r/pulls/5/foo',
    'gh api -X POST repos/o/r/pulls/5/comments',
    'gh api repos/o/r/statuses/abc -f state=success -f context=forge/verify',
  ])
    assert.equal(isMergeCommand(c), false, c);
});

test('isMergeCommand: eval, sh -c, gh alias and gh extension next to a gh word are candidates', () => {
  for (const c of [
    'gh pr view 12; eval "$CMD"',
    'eval "gh pr view $X"',
    'eval $(echo gh pr view)',
    'gh pr view 12 && bash -c "$CMD"',
    'gh pr view 12; sh -c "$CMD"',
    'zsh -c "$X"; gh pr view',
    'bash -lc "$CMD"; gh pr view 12',
    'bash -ec "$CMD"; gh pr view 12',
    'gh pr view 12; bash --norc -c "$CMD"',
    'gh pr view 12; bash -o pipefail -c "$CMD"',
    "gh alias set m 'pr view'",
    'gh alias list',
    'gh   alias set x y',
    'gh\talias set x y',
    'gh extension install o/x',
    'gh extensions list',
    'gh ext list',
    '/usr/bin/gh alias list',
    // read through the quote-stripped copy
    "g'h' alias list",
    'gh pr view 12; ev"a"l "$X"',
    'gh pr view 12; ba"sh" -c "$X"',
  ])
    assert.equal(isMergeCommand(c), true, c);
});

test('isMergeCommand: eval, sh -c and gh alias without a gh word are not candidates', () => {
  for (const c of ['eval "$CMD"', 'bash -c "echo hi"', 'sh -c "$X"', 'alias gh=x', 'git alias list', 'echo extension'])
    assert.equal(isMergeCommand(c), false, c);
});

test('isMergeCommand: the sh in a .sh file name is not a shell (the env block of finalize\'s code-review step)', () => {
  // The block sources review-env-$PR_NUMBER.sh, cuts a column with -c4-, and calls gh: three things that
  // each looked like a shell started with -c.
  const envBlock = [
    "PR_NUMBER=${PR_NUMBER:-$(gh pr view --json number --jq '.number')}",
    'REVIEW_ENV_FILE="${FORGE_REVIEW_ENV_FILE:-$(git rev-parse --absolute-git-dir)/forge/review-env-$PR_NUMBER.sh}"',
    '. "$REVIEW_ENV_FILE"',
    "git ls-files -z | tr '\\0' '\\n' | cut -c4-",
  ].join('\n');
  for (const c of [
    envBlock,
    'gh pr view 12; ./deploy.sh -c prod',
    'gh pr view 12 && source x.bash -c',
    'gh pr view 12; run.zsh -c x',
    'gh pr view 12; . "$DIR/review-env-$PR.sh"; cut -c4- f',
  ])
    assert.equal(isMergeCommand(c), false, c);
});

test('isMergeCommand: sh -c is still a candidate when sh is a word of its own or the end of a path', () => {
  for (const c of [
    '/bin/sh -c "gh pr merge 12"',
    'bash -c "gh pr merge 12"',
    'gh pr view 12; /usr/bin/env bash -c "$CMD"',
    '/bin/sh -c "$X"; gh pr view',
    'cd x && /bin/zsh -lc "$X"; gh pr view',
    'gh pr view\nbash -c "$X"',
    'gh pr view 12; ./deploy.sh && sh -c "$X"',
  ])
    assert.equal(isMergeCommand(c), true, c);
});

test('isMergeCommand: no gh word, no candidate', () => {
  for (const c of ['git merge main', 'git pr merge', 'ghpr merge', 'xgh pr merge', '-gh pr merge', 'gh-x pr merge', 'echo gh pr', 'curl -X PUT https://api.github.com/repos/o/r/pulls/5/merge', '$CLI pr merge 12', 'GH_TOKEN=x git merge main', '', undefined, null])
    assert.equal(isMergeCommand(c), false, String(c));
});

test('isMergeCommand: the gh word in any case is a candidate (GH runs gh on a case-insensitive file system)', () => {
  for (const c of ['GH pr merge 12 --squash', 'Gh pr merge 12', 'gH pr merge 12', '$GH pr merge 12', 'cd x && GH pr merge 12'])
    assert.equal(isMergeCommand(c), true, c);
});

test('decideMerge refuses GH pr merge even with a matching approval, since only the lowercase form is accepted', () => {
  for (const c of ['GH pr merge 12 --squash', 'Gh pr merge 12'])
    assert.equal(verdict(c).deny, true, c);
});

test('decideMerge requires --match-head-commit while a run is active, with the approved SHA', () => {
  const runs = [ownRun()];
  // missing: refused, and the reason says the flag is required
  const missing = decideMerge({ runs, command: 'gh pr merge 12 --squash', prHeadSha: A });
  assert.equal(missing.deny, true);
  assert.match(missing.reason, /--match-head-commit is required/);
  // another SHA: refused
  const other = decideMerge({ runs, command: `gh pr merge 12 --squash --match-head-commit ${B}`, prHeadSha: A });
  assert.equal(other.deny, true);
  assert.match(other.reason, /--match-head-commit names/);
  // the approved SHA: allowed
  assert.equal(decideMerge({ runs, command: `gh pr merge 12 --squash --match-head-commit ${A}`, prHeadSha: A }).deny, false);
  // with no run nothing is enforced
  assert.equal(decideMerge({ runs: [], command: 'gh pr merge 12 --squash', prHeadSha: A }).deny, false);
});

test('decideMerge accepts --match-head-commit only with the approved full SHA, unquoted, once', () => {
  assert.equal(verdict(`gh pr merge 12 --squash --match-head-commit ${A}`).deny, false);
  assert.equal(verdict(`gh pr merge 12 --match-head-commit ${A.toUpperCase()} --squash`).deny, false);
  const other = verdict(`gh pr merge 12 --squash --match-head-commit ${B}`);
  assert.equal(other.deny, true);
  assert.match(other.reason, /--match-head-commit names/);
  for (const c of [
    `gh pr merge 12 --squash --match-head-commit ${A.slice(0, 12)}`,
    `gh pr merge 12 --squash --match-head-commit '${A}'`,
    `gh pr merge 12 --squash --match-head-commit`,
    `gh pr merge 12 --squash --match-head-commit=${A}`,
    `gh pr merge 12 --match-head-commit ${A} --match-head-commit ${A}`,
  ])
    assert.equal(verdict(c).deny, true, c);
  // the head still has to be the approved commit
  assert.equal(verdict(`gh pr merge 12 --squash --match-head-commit ${A}`, {}, B).deny, true);
});

test('isMergeCommand: a gh word and a merge word anywhere make a candidate, even when they are unrelated', () => {
  for (const c of ['gh pr view merge', 'gh pr view 5 && git merge main', 'gh pr checks --watch; echo merge', 'gh issue merge', 'gh pr; merge', 'merge gh pr', 'gh pr create --title "merge the thing"'])
    assert.equal(isMergeCommand(c), true, c);
});

// ---- isMergeCommand: input size ----

// Reviewers reproduced seconds (and a minute) of CPU on inputs shaped like these in earlier
// versions of the matcher. Each shape is head + unit repeated + tail, built and timed in a fresh
// node process (so a cold start, not a warm test runner), up to 200 KB.
const SHAPES = {
  'gh with many flags': { unit: 'gh -a ' },
  'gh api repeated': { unit: 'gh api x ' },
  'merges one after another': { unit: 'gh pr merge 12; ' },
  'flags after merge': { head: 'gh pr merge', unit: ' -s' },
  'merge words after gh pr': { head: 'gh pr ', unit: '-b merge ' },
  'quoted gh with many flags': { head: 'bash -c "', unit: 'gh -a ', tail: '"' },
  'nested quotes': { head: 'sh -c "'.repeat(8), unit: 'gh -a ', tail: '"'.repeat(8) },
  'one long quoted word': { head: 'echo "', unit: 'a b c ', tail: '"' },
  'long quoted value': { head: 'gh pr merge --subject "', unit: 'a b ', tail: '"' },
  'valid flags': { head: 'gh pr merge ', unit: '--squash ' },
  'many targets': { head: 'gh pr merge ', unit: '12 ' },
  'quote characters': { head: 'gh pr merge ', unit: `"'` },
  'backslashes': { head: 'gh pr merge ', unit: '\\' },
  'backslash-newlines': { head: 'gh pr merge', unit: ' \\\n' },
  'PUT flags': { head: 'gh api /pulls/ ', unit: '-X ' },
  'spaces after -X': { head: 'gh api /pulls/ -X', unit: ' ' },
  'gh words': { unit: 'gh ' },
  'ghs': { unit: 'g' },
  'eval words': { head: 'gh ', unit: 'eval ' },
  'sh words': { head: 'gh ', unit: 'sh ' },
  'sh then flags': { head: 'gh sh', unit: ' -a' },
  'sh with long flag words': { head: 'gh sh ', unit: '-aaaaaaaa ' },
  'one long dash word': { head: 'gh bash -', unit: 'a' },
  'one long dash word with c': { head: 'gh bash -', unit: 'c' },
  'many dashes': { head: 'gh bash ', unit: '-' },
  'gh with spaces': { unit: 'gh   ' },
  'gh alias spaces': { head: 'gh alias', unit: ' x' },
  'gh then spaces': { head: 'gh', unit: ' ' },
};

const TIMING_SCRIPT = `
const { isMergeCommand, decideMerge } = await import(${JSON.stringify(new URL('./forge-guard.mjs', import.meta.url).href)});
const { head = '', unit, tail = '', bytes } = JSON.parse(process.argv[1]);
const command = head + unit.repeat(Math.ceil((bytes - head.length - tail.length) / unit.length)) + tail;
const sha = 'a'.repeat(40);
const run = { dir: '/x', owner: 'o', repo: 'r', active: { pr: 12 }, approval: { sha, at: 't' } };
const started = performance.now();
isMergeCommand(command);
decideMerge({ runs: [run], command, prHeadSha: sha });
console.log(JSON.stringify({ ms: performance.now() - started, length: command.length }));
`;

for (const [name, shape] of Object.entries(SHAPES)) {
  for (const bytes of [65_536, 200_000]) {
    test(`isMergeCommand and decideMerge take under 100 ms on ${bytes} bytes of "${name}", in a fresh process`, () => {
      const out = spawnSync(process.execPath, ['--input-type=module', '-e', TIMING_SCRIPT, JSON.stringify({ ...shape, bytes })], { encoding: 'utf8' });
      assert.equal(out.status, 0, out.stderr);
      const { ms, length } = JSON.parse(out.stdout);
      assert.ok(length >= bytes, `built ${length} bytes`);
      assert.ok(ms < 100, `${name}, ${length} bytes: ${ms.toFixed(1)} ms`);
    });
  }
}

// ---- findActiveRuns ----

test('findActiveRuns returns [] when .forge/develop does not exist', () => {
  assert.deepEqual(findActiveRuns(tmpTop()), []);
});

test('findActiveRuns returns the directory of a run that has an active file', () => {
  const top = tmpTop();
  const dir = makeRun(top, { key: 'issue-490', active: { skill: 'develop' } });
  assert.deepEqual(findActiveRuns(top), [dir]);
});

test('findActiveRuns skips a run without an active file', () => {
  const top = tmpTop();
  makeRun(top, { key: 'issue-1', stage: 'design' });
  assert.deepEqual(findActiveRuns(top), []);
});

test('findActiveRuns returns every active run, so the caller can see there are two', () => {
  const top = tmpTop();
  const one = makeRun(top, { key: 'issue-1', active: {} });
  const two = makeRun(top, { owner: 'o2', repo: 'r2', key: 'pr-7', active: {} });
  assert.deepEqual(findActiveRuns(top).sort(), [one, two].sort());
});

test('findActiveRuns ignores an active file at the wrong depth', () => {
  const top = tmpTop();
  fs.mkdirSync(path.join(top, '.forge', 'develop', 'o', 'r'), { recursive: true });
  fs.writeFileSync(path.join(top, '.forge', 'develop', 'o', 'r', 'active'), '{}');
  fs.mkdirSync(path.join(top, '.forge', 'develop', 'o', 'r', 'k', 'deeper'), { recursive: true });
  fs.writeFileSync(path.join(top, '.forge', 'develop', 'o', 'r', 'k', 'deeper', 'active'), '{}');
  assert.deepEqual(findActiveRuns(top), []);
});

// ---- readRun ----

test('readRun reads every file of a run', () => {
  const top = tmpTop();
  const dir = makeRun(top, {
    active: { skill: 'develop', started: '2026-12-21T00:00:00Z', branch: 'feat/x', pr: 12 },
    stage: 'gate\n',
    evidence: `${A}\n`,
    approval: { sha: A, at: '2026-12-21T01:00:00Z', text: 'ok', unverifiedAccepted: 0 },
  });
  const r = readRun(dir);
  assert.equal(r.dir, dir);
  assert.deepEqual(r.active, { skill: 'develop', started: '2026-12-21T00:00:00Z', branch: 'feat/x', pr: 12 });
  assert.equal(r.stage, 'gate');
  assert.equal(r.evidenceSha, A);
  assert.equal(r.approval.sha, A);
  assert.equal(r.approval.at, '2026-12-21T01:00:00Z');
});

test('readRun gives the owner and repo that the run directory is under', () => {
  const dir = makeRun(tmpTop(), { owner: 'Acme', repo: 'shop', key: 'issue-7', active: {} });
  const r = readRun(dir);
  assert.equal(r.owner, 'Acme');
  assert.equal(r.repo, 'shop');
});

test('readRun gives null owner and repo for a directory that is not under .forge/develop/<owner>/<repo>/<key>', () => {
  const top = tmpTop();
  const odd = path.join(top, 'somewhere', 'else');
  fs.mkdirSync(odd, { recursive: true });
  assert.equal(readRun(odd).owner, null);
  assert.equal(readRun(odd).repo, null);
  assert.equal(readRun(path.join(top, 'nope')).owner, null);
});

test('readRun gives null fields, and does not throw, for files that are missing', () => {
  const top = tmpTop();
  const dir = makeRun(top, { active: { skill: 'develop' } });
  const r = readRun(dir);
  assert.equal(r.dir, dir);
  assert.deepEqual(r.active, { skill: 'develop' });
  assert.equal(r.stage, null);
  assert.equal(r.evidenceSha, null);
  assert.equal(r.approval, null);
});

test('readRun does not throw when the directory is empty or does not exist', () => {
  const top = tmpTop();
  const empty = path.join(top, 'empty');
  fs.mkdirSync(empty);
  for (const dir of [empty, path.join(top, 'nope')]) {
    const r = readRun(dir);
    assert.equal(r.stage, null);
    assert.equal(r.evidenceSha, null);
    assert.equal(r.approval, null);
    assert.deepEqual(r.active, {});
  }
});

test('readRun treats an empty stage or evidence file as missing', () => {
  const top = tmpTop();
  const dir = makeRun(top, { active: {}, stage: '\n', evidence: '' });
  const r = readRun(dir);
  assert.equal(r.stage, null);
  assert.equal(r.evidenceSha, null);
});

test('readRun takes the first word of the stage file', () => {
  const dir = makeRun(tmpTop(), { active: {}, stage: 'verify  (re-run after push)\n' });
  assert.equal(readRun(dir).stage, 'verify');
});

test('readRun treats an approval that is not valid JSON, or has no sha, as no approval', () => {
  const top = tmpTop();
  ['{not json', '[]', '"x"', '{"at":"now"}', '{"sha":""}'].forEach((approval, i) => {
    const dir = makeRun(top, { key: `k-${i}`, active: {}, approval });
    assert.equal(readRun(dir).approval, null, approval);
  });
});

test('readRun gives an empty object for an active file that is not valid JSON', () => {
  const dir = makeRun(tmpTop(), { active: '{oops' });
  assert.deepEqual(readRun(dir).active, {});
});

// ---- decideStop ----

test('decideStop blocks only a stale run past implement', () => {
  // stage verify|watch|gate + evidence != head + !stopHookActive -> block
  for (const stage of ['verify', 'watch', 'gate']) {
    const d = decideStop({ runs: [run({ stage, evidenceSha: A })], prHeadSha: B, stopHookActive: false });
    assert.equal(d.block, true, stage);
    assert.match(d.reason, new RegExp(A), `${stage}: reason names the verified commit`);
    assert.match(d.reason, new RegExp(B), `${stage}: reason names the PR head`);
  }

  // stage implement -> no block
  assert.equal(decideStop({ runs: [run({ stage: 'implement', evidenceSha: A })], prHeadSha: B, stopHookActive: false }).block, false);

  // stopHookActive -> no block
  assert.equal(decideStop({ runs: [run({ stage: 'gate', evidenceSha: A })], prHeadSha: B, stopHookActive: true }).block, false);

  // prHeadSha null -> no block
  assert.equal(decideStop({ runs: [run({ stage: 'gate', evidenceSha: A })], prHeadSha: null, stopHookActive: false }).block, false);

  // 0 runs -> no block
  assert.equal(decideStop({ runs: [], prHeadSha: B, stopHookActive: false }).block, false);

  // 2+ runs -> no block
  const stale = run({ stage: 'gate', evidenceSha: A });
  assert.equal(decideStop({ runs: [stale, stale], prHeadSha: B, stopHookActive: false }).block, false);
});

test('decideStop does not block when the verified commit is still the PR head', () => {
  assert.equal(decideStop({ runs: [run({ stage: 'gate', evidenceSha: A })], prHeadSha: A, stopHookActive: false }).block, false);
});

test('decideStop does not block a run with no evidence yet', () => {
  for (const stage of ['verify', 'watch', 'gate'])
    assert.equal(decideStop({ runs: [run({ stage, evidenceSha: null })], prHeadSha: B, stopHookActive: false }).block, false, stage);
});

test('decideStop does not block at the stages before verify, or after the gate', () => {
  for (const stage of ['trace', 'design', 'plan', 'implement', 'finalize', 'approved', null, 'nonsense'])
    assert.equal(decideStop({ runs: [run({ stage, evidenceSha: A })], prHeadSha: B, stopHookActive: false }).block, false, String(stage));
});

test('decideStop leaves the reason out when it does not block', () => {
  assert.equal('reason' in decideStop({ runs: [], prHeadSha: B, stopHookActive: false }), false);
});

// ---- decideMerge ----

// The guard requires --match-head-commit <approved sha> on every accepted merge. Most tests below
// are about something else (the form, the target, the approval, the head), so withHead adds the
// flag, with A, to a one-line `gh pr merge` command that does not carry it already; the tests of the
// flag itself (missing, another SHA, the approved one) call decideMerge without it.
const withHead = (command) =>
  typeof command === 'string' && /^\s*gh\s+pr\s+merge(?:\s|$)/.test(command) && !/[\r\n]/.test(command) && !command.includes('--match-head-commit')
    ? `${command} --match-head-commit ${A}`
    : command;
const MERGE = withHead('gh pr merge --squash');
const CANONICAL = 'gh pr merge <PR> --match-head-commit <approved sha> [--squash|--merge|--rebase] [--delete-branch] [--subject "…"] [--body "…"]';

// A run for Acme/Shop, PR 12, whose approval is for A.
const ownRun = (fields = {}) => run({ owner: 'Acme', repo: 'Shop', active: { skill: 'develop', pr: 12 }, approval: { sha: A, at: 't' }, ...fields });
const verdict = (command, fields, prHeadSha = A) => decideMerge({ runs: [ownRun(fields)], command: withHead(command), prHeadSha });

test('decideMerge', () => {
  // no run -> allow
  assert.equal(decideMerge({ runs: [], command: MERGE, prHeadSha: A }).deny, false);

  // run without approval -> deny
  const noApproval = decideMerge({ runs: [run({ stage: 'gate', evidenceSha: A })], command: MERGE, prHeadSha: A });
  assert.equal(noApproval.deny, true);
  assert.match(noApproval.reason, /approv/i);

  // approval.sha != head -> deny
  const moved = decideMerge({ runs: [run({ approval: { sha: A, at: 't' } })], command: MERGE, prHeadSha: B });
  assert.equal(moved.deny, true);
  assert.match(moved.reason, new RegExp(A));
  assert.match(moved.reason, new RegExp(B));

  // prHeadSha null -> deny
  const unknown = decideMerge({ runs: [run({ approval: { sha: A, at: 't' } })], command: MERGE, prHeadSha: null });
  assert.equal(unknown.deny, true);
  assert.match(unknown.reason, /could not be read/);

  // approval.sha == head -> allow
  assert.equal(decideMerge({ runs: [run({ approval: { sha: A, at: 't' } })], command: MERGE, prHeadSha: A }).deny, false);

  // non-merge command -> allow
  assert.equal(decideMerge({ runs: [run()], command: 'gh pr view 12', prHeadSha: A }).deny, false);
});

test('decideMerge denies a merge when two or more runs are active, whatever the approvals say', () => {
  const approved = run({ approval: { sha: A, at: 't' } });
  for (const runs of [[run(), run()], [approved, approved], [approved, approved, approved]]) {
    const d = decideMerge({ runs, command: MERGE, prHeadSha: A });
    assert.equal(d.deny, true);
    assert.match(d.reason, /several forge runs/i);
    assert.match(d.reason, /resolve/i);
  }
});

test('decideMerge with two runs still allows a command that is not a merge', () => {
  assert.equal(decideMerge({ runs: [run(), run()], command: 'gh pr view 12', prHeadSha: A }).deny, false);
});

test('decideMerge allows a merge whose approval matches the head, ignoring case', () => {
  assert.equal(decideMerge({ runs: [run({ approval: { sha: A.toUpperCase(), at: 't' } })], command: MERGE, prHeadSha: A }).deny, false);
});

test('decideMerge leaves the reason out when it allows', () => {
  assert.equal('reason' in decideMerge({ runs: [], command: MERGE, prHeadSha: A }), false);
  assert.equal('reason' in verdict('gh pr merge 12'), false);
});

// ---- decideMerge: the one accepted form ----

test('decideMerge allows the canonical merge command when the approval matches the head', () => {
  for (const command of [
    'gh pr merge 12',
    'gh pr merge 12 --squash',
    'gh pr merge --squash 12',
    'gh pr merge 12 --squash --delete-branch',
    'gh pr merge --delete-branch --squash 12',
    'gh pr merge 12 --merge',
    'gh pr merge 12 --rebase',
    'gh pr merge 12 -s -d',
    'gh pr merge 12 -m',
    'gh pr merge 12 -r',
    'gh pr merge https://github.com/acme/shop/pull/12',
    'gh pr merge https://github.com/Acme/Shop/pull/12/files',
    'gh pr merge https://github.com/acme/shop/pull/12/commits',
    'gh pr merge https://github.com/acme/shop/pull/12/',
    'gh pr merge https://github.com/acme/shop/pull/12?diff=split',
    'gh pr merge https://github.com/acme/shop/pull/12#discussion_r1',
    'gh pr merge 12 --subject "Add the guard"',
    "gh pr merge 12 -t 'Add the guard'",
    'gh pr merge 12 --body "Fix A; B & C (see #3) <x> | y"',
    "gh pr merge 12 -b 'costs $5 and `x` and \\n'",
    'gh pr merge 12 --subject "S" --body "B" --squash --delete-branch',
    'gh pr merge --body "" 12',
    '  gh pr merge 12  ',
    'gh\tpr\tmerge\t12',
    'gh pr merge 12 --body "a"\t--squash',
  ])
    assert.equal(verdict(command).deny, false, JSON.stringify(command));
});

// Every one of these is a candidate, and none is the canonical form.
const BYPASSES = [
  // a tokenizer lost the target or the command in these
  "# it's a comment\nbash -c 'gh pr merge 99'",
  "# it's a comment\nsh -c 'gh pr merge 99'",
  "# it's a comment\neval 'gh pr merge 99'",
  "# it's a comment\ngh pr merge --body 'x y' 99",
  "cat <<EOF\nit's\nEOF\nbash -c 'gh pr merge 99'",
  "{ echo a; } # it's\nbash -c 'gh pr merge 99'",
  'bash -c "gh pr \\\n merge 99"',
  'echo "$(gh pr merge \\\n 99)"',
  'OUT="$(gh pr merge --body "done now" 99)"',
  // bundled flags that hide the target
  'gh pr merge -bwait 99',
  'gh pr merge -bt 99',
  'gh pr merge -tA 99',
  'gh pr merge -sb "x" 99',
  'gh pr merge -sd 12',
  'gh pr merge -dRother/shop 12',
  // a repository, a host
  'gh pr merge 12 -R other/shop',
  'gh pr merge 12 -Rother/shop',
  'gh pr merge 12 --repo other/shop',
  'gh pr merge 12 --repo=other/shop',
  'gh pr merge 12 -R acme/shop',
  'gh -R other/shop pr merge 12',
  'gh pr -R other/shop merge 12',
  'GH_REPO=other/shop gh pr merge 12',
  'GH_HOST=ghe.example.com gh pr merge 12',
  'export GH_REPO=other/shop; gh pr merge 12',
  'gh pr merge 12 --body "GH_REPO"',
  'gh pr merge 12 --body "GH_HOST"',
  // other commands, redirections, substitutions
  'gh pr merge 12; echo hi',
  'gh pr merge 12 && echo hi',
  'gh pr merge 12 || echo hi',
  'gh pr merge 12 | cat',
  'gh pr merge 12 & echo hi',
  'gh pr merge 12 > out.txt',
  'gh pr merge 12 2>&1',
  'gh pr merge 12 < in.txt',
  'gh pr merge 12 # now',
  // an unquoted # starts a shell comment: the shell would merge the current branch's PR
  'gh pr merge #12',
  'gh pr merge #99',
  'gh pr merge --squash #12',
  'gh pr merge 12 #12',
  'gh pr merge #',
  'gh pr merge 12 --body "x" #c',
  'gh pr merge $PR',
  'gh pr merge "$PR"',
  'gh pr merge ${PR}',
  'gh pr merge $(echo 12)',
  'gh pr merge `echo 12`',
  'gh pr merge (12)',
  '(gh pr merge 12)',
  '{ gh pr merge 12; }',
  'gh pr merge 12\ngh pr merge 99',
  'gh pr merge 12\\\n --squash',
  'echo "gh pr merge 12"',
  'echo gh pr merge 12',
  "echo 'gh pr merge 12'",
  'git commit -m "docs: explain gh pr merge"',
  'bash -c "gh pr merge 12"',
  'eval "gh pr merge 12"',
  // not the plain `gh` word first
  'GH_TOKEN=x gh pr merge 12',
  'FOO=bar gh pr merge 12',
  '/usr/bin/gh pr merge 12',
  'sudo gh pr merge 12',
  'time gh pr merge 12',
  'command gh pr merge 12',
  '\\gh pr merge 12',
  '"gh" pr merge 12',
  'gh "pr" merge 12',
  "g'h' pr merge 12",
  'gh pr "merge" 12',
  'gh -R o/r pr merge 12',
  'gh pr  --squash merge 12',
  'gh api -X PUT repos/o/r/pulls/12/merge',
  'gh api repos/o/r/pulls/12/merge -f merge_method=squash',
  'gh api -X PUT repos/o/r/pulls/12/update-branch',
  // a line break anywhere, even inside a quoted value: the accepted command is one line
  'gh pr merge 12\n',
  '\ngh pr merge 12',
  'gh pr merge 12\r',
  'gh pr merge 12\r\n',
  'gh pr merge 12 --body "a\nb"',
  "gh pr merge 12 --body 'a\r\nb'",
  'gh pr merge 12 --subject "s"\n',
  // a way to run a merge that is written somewhere else, next to a gh word
  'gh pr view 12; eval "$CMD"',
  'eval "gh pr view $X"',
  'gh pr view 12 && bash -c "$CMD"',
  'gh pr view 12; sh -c "$CMD"',
  'gh pr view 12; zsh -c "$CMD"',
  'bash -lc "$CMD"; gh pr view 12',
  'gh pr view 12; bash --norc -c "$CMD"',
  'gh pr view 12; bash -o pipefail -c "$CMD"',
  "gh alias set m 'pr view'",
  'gh extension install o/x',
  'gh ext list',
  // flags that are not accepted
  'gh pr merge 12 --auto',
  'gh pr merge --auto 12',
  'gh pr merge 12 --admin',
  'gh pr merge 12 --match-head-commit abc',
  'gh pr merge 12 -A a@b.c',
  'gh pr merge 12 --author-email a@b.c',
  'gh pr merge 12 -F notes.md',
  'gh pr merge 12 --body-file notes.md',
  'gh pr merge 12 --squash=true',
  'gh pr merge 12 --disable-auto',
  'gh pr merge 12 --',
  'gh pr merge 12 -',
];

test('decideMerge denies every bypass, even with a matching approval, and prints the canonical form', () => {
  for (const command of BYPASSES) {
    assert.equal(isMergeCommand(command), true, `candidate: ${JSON.stringify(command)}`);
    const d = verdict(command);
    assert.equal(d.deny, true, JSON.stringify(command));
    assert.ok(d.reason.includes(CANONICAL), `${JSON.stringify(command)}: ${d.reason}`);
  }
});

test('decideMerge denies a candidate that is not a gh pr merge, however short', () => {
  for (const command of ['gh merge', 'merge gh', 'gh issue merge 12', 'gh api merge 12', 'gh pr view 12 --body "merge"', 'gh pr comment 12 --body "please merge"', 'gh pr view merge', 'gh pr create --title "merge fix"', 'gh pr view 5 && git merge main']) {
    assert.equal(isMergeCommand(command), true, command);
    const d = verdict(command);
    assert.equal(d.deny, true, command);
    assert.ok(d.reason.includes(CANONICAL), command);
  }
});

test('decideMerge: the canonical form in the reason names the run\'s PR number', () => {
  const d = verdict('gh pr merge 12; echo hi');
  assert.match(d.reason, /<PR> is 12/);
  assert.match(d.reason, /is required/);
  assert.doesNotMatch(d.reason, /leave it out/);
  const none = verdict('gh pr merge 12; echo hi', { active: { skill: 'develop' } });
  assert.doesNotMatch(none.reason, /<PR> is/);
  assert.match(none.reason, /<PR> left out/);
});

test('decideMerge says how to go on when the command may be no merge at all', () => {
  const hint = /If this command is not a merge/;
  assert.match(verdict('gh repo view o/r --json name\nbash -c "date"').reason, hint);
  assert.match(verdict('gh pr view 12 && echo "no merge yet"').reason, hint);
  assert.doesNotMatch(verdict('gh pr merge 12 -R o/r').reason, hint);
});

test('decideMerge says what is wrong with the command', () => {
  const says = (command, pattern) => {
    const d = verdict(command);
    assert.equal(d.deny, true, command);
    assert.match(d.reason, pattern, command);
  };
  says('gh pr merge 12; echo hi', /";"/);
  says('gh pr merge 12 > out', /">"/);
  says('gh pr merge $PR', /"\$"/);
  says('GH_TOKEN=x gh pr merge 12', /start with exactly: gh pr merge/);
  says('gh pr merge 12 -R o/r', /-R is not accepted/);
  says('gh pr merge 12 --body hello', /--body needs a value in quotes/);
  says('gh pr merge 12 --body', /--body needs a value in quotes/);
  says('gh pr merge 12 --body "a $X"', /\$, a backtick or a backslash/);
  says('gh pr merge 12 --body "a', /unclosed quote/);
  says('gh pr merge 12 13', /more than one target/);
  says('gh pr merge 12 --body "a"b', /right after a closing quote/);
  says('gh pr merge 12 GH_REPO=x', /GH_REPO or GH_HOST/);
  says('gh pr merge', /names no PR/);
  says('gh pr merge --squash', /names no PR/);
  says('gh pr merge 12\n', /line break/);
  says('gh pr merge 12 --body "a\nb"', /line break/);
  says('gh pr merge 12 --body "a\rb"', /line break/);
  says('gh pr merge #12', /starts with "#"/);
  says('gh pr merge 12 #now', /starts with "#"/);
  says('gh pr merge 12"x"', /quote inside a word/);
  says("gh pr merge 1'2'", /quote inside a word/);
  says('gh pr merge 12 --body "x" "y"', /not the value of/);
});

test('decideMerge names the shell character that makes the command more than one simple command', () => {
  for (const ch of [';', '&', '|', '<', '>', '$', '`', '(', ')', '{', '}', '\\']) {
    const d = verdict(`gh pr merge 12 a${ch}b`);
    assert.equal(d.deny, true, JSON.stringify(ch));
    assert.match(d.reason, /outside a quoted value/, JSON.stringify(ch));
    assert.ok(d.reason.includes(`it has ${JSON.stringify(ch)} outside`), `${JSON.stringify(ch)}: ${d.reason}`);
  }
});

// ---- decideMerge: flags and values ----

test('decideMerge accepts only the listed flags, one at a time', () => {
  for (const flag of ['--squash', '--merge', '--rebase', '--delete-branch', '-s', '-m', '-r', '-d'])
    assert.equal(verdict(`gh pr merge 12 ${flag}`).deny, false, flag);
  for (const flag of ['--auto', '-sd', '-ms', '-sr', '-sm', '-ds', '--Squash', '--squash=false', '-x', '--help', '-h', '--admin', '-A', '-F', '-R', '--repo'])
    assert.equal(verdict(`gh pr merge 12 ${flag}`).deny, true, flag);
});

test('decideMerge takes --subject/--body/-t/-b with exactly one quoted value', () => {
  for (const flag of ['--subject', '--body', '-t', '-b']) {
    assert.equal(verdict(`gh pr merge 12 ${flag} "a b"`).deny, false, flag);
    assert.equal(verdict(`gh pr merge 12 ${flag} 'a b'`).deny, false, flag);
    assert.equal(verdict(`gh pr merge 12 ${flag} a`).deny, true, `${flag} unquoted`);
    assert.equal(verdict(`gh pr merge 12 ${flag}`).deny, true, `${flag} alone`);
    assert.equal(verdict(`gh pr merge 12 ${flag} "a" "b"`).deny, true, `${flag} two values`);
    assert.equal(verdict(`gh pr merge 12 ${flag} --squash`).deny, true, `${flag} then a flag`);
    assert.equal(verdict(`gh pr merge 12 ${flag}="a"`).deny, true, `${flag}=`);
  }
});

test('decideMerge: a double-quoted value must not hold $, a backtick, a backslash; a single-quoted value is literal', () => {
  for (const value of ['"a $X"', '"a ${X}"', '"a $(x)"', '"a `x`"', '"a \\n"', '"a \\" b"', '"a\\\\"'])
    assert.equal(verdict(`gh pr merge 12 --body ${value}`).deny, true, value);
  for (const value of ["'a $X'", "'a `x`'", "'a \\n'", "'a \"b\"'", '"it\'s"', "'a; b | c && d > e'", '"a; b | c && d > e"'])
    assert.equal(verdict(`gh pr merge 12 --body ${value}`).deny, false, value);
  for (const value of ["'it's'", '"a"b', "'a''b'", '"a" "b"', '"a', "'a", '""x', '"a"\'b\''])
    assert.equal(verdict(`gh pr merge 12 --body ${value}`).deny, true, value);
});

test('decideMerge: a quoted string is accepted only as a value, never as the target or a flag', () => {
  for (const command of [
    // the second quoted string is not a value, even when the first one reads like a flag
    'gh pr merge 12 --body "--body" "12"',
    'gh pr merge --body "-t" "12"',
    'gh pr merge -t "-b" "12"',
    // a quoted string right after a flag that takes no value
    'gh pr merge --squash "12"',
    'gh pr merge -s "12"',
    'gh pr merge --delete-branch "12"','gh pr merge "12"', "gh pr merge '12'", 'gh pr merge 12 "--squash"', 'gh pr merge 12 --squash "x"', 'gh pr merge "" 12', '"gh pr merge 12"'])
    assert.equal(verdict(command).deny, true, command);
});

// ---- decideMerge: the target ----

test('decideMerge: the target must be the run\'s PR number or that PR\'s URL', () => {
  for (const target of ['12', '012', 'https://github.com/acme/shop/pull/12', 'https://github.com/ACME/SHOP/pull/12', 'https://github.com/acme/shop/pull/12/files', 'https://github.com/acme/shop/pull/12/commits', 'https://github.com/acme/shop/pull/12/', 'https://github.com/acme/shop/pull/12?x=1', 'https://github.com/acme/shop/pull/12#x'])
    assert.equal(verdict(`gh pr merge ${target}`).deny, false, target);
  for (const target of [
    '99',
    '#12',
    '#99',
    '1',
    '120',
    '12abc',
    'abc',
    'feat/x',
    'my-branch',
    '12/files',
    '#12#13',
    '##12',
    'https://github.com/acme/shop/pull/99',
    'https://github.com/other/shop/pull/12',
    'https://github.com/acme/other/pull/12',
    'https://github.com/acme/shop/pull/12/files/extra',
    'xhttps://github.com/acme/shop/pull/12',
    'x/https://github.com/acme/shop/pull/12',
    'https://github.com/acme/shop/pull/12/https://github.com/acme/shop/pull/12',
    'https://github.com/acme/shop/pull/12?x=*',
    'https://github.com/acme/shop/pull/12#a!b',
    'https://github.com/acme/shop/pull/12?a[1]',
    'https://github.com/acme/shop/pull/12?é',
    'https://github.com/acme/shop/pull/12x',
    'https://github.com/acme/shop/issues/12',
    'https://github.com/acme/shop/pull/99/files',
    'https://ghe.example.com/acme/shop/pull/12',
    'http://github.com/acme/shop/pull/12',
    'github.com/acme/shop/pull/12',
    'x/pull/12',
    '-12',
  ])
    assert.equal(verdict(`gh pr merge ${target}`).deny, true, target);
});

test('decideMerge: a target that is another PR is refused with both numbers', () => {
  for (const command of ['gh pr merge 99', 'gh pr merge --squash 99', 'gh pr merge https://github.com/acme/shop/pull/99/files']) {
    const d = verdict(command);
    assert.equal(d.deny, true, command);
    assert.match(d.reason, /#99/, command);
    assert.match(d.reason, /#12/, command);
  }
});

test('decideMerge: a target in another repository is refused with both repositories', () => {
  for (const command of ['gh pr merge https://github.com/other/shop/pull/12', 'gh pr merge https://github.com/acme/other/pull/12']) {
    const d = verdict(command);
    assert.equal(d.deny, true, command);
    assert.match(d.reason, /Acme\/Shop/, command);
    assert.match(d.reason, /other/, command);
  }
});

test('decideMerge: only one target', () => {
  assert.equal(verdict('gh pr merge 12 12').deny, true);
  assert.equal(verdict('gh pr merge 12 #12').deny, true);
  assert.equal(verdict('gh pr merge 12 --squash 12').deny, true);
});

test('decideMerge: when the run records a PR number, the command must name it', () => {
  for (const command of ['gh pr merge', 'gh pr merge --squash', 'gh pr merge --delete-branch --subject "S"']) {
    const d = verdict(command);
    assert.equal(d.deny, true, command);
    assert.match(d.reason, /names no PR/, command);
    assert.match(d.reason, /#12/, command);
  }
  for (const pr of [12, '12']) assert.equal(verdict('gh pr merge 12', { active: { pr } }).deny, false, String(pr));
});

test('decideMerge: with no PR number in the run, a target is refused and no target is checked by the approval alone', () => {
  for (const pr of [undefined, null, 'feat/x', '', 'abc']) {
    const fields = { active: { skill: 'develop', pr } };
    assert.equal(verdict('gh pr merge 12', fields).deny, true, `target, pr=${String(pr)}`);
    assert.equal(verdict('gh pr merge', fields).deny, false, `no target, pr=${String(pr)}`);
    assert.equal(verdict('gh pr merge --squash', fields).deny, false, `no target, pr=${String(pr)}`);
  }
});

test('decideMerge reads a PR number written as a digit string in the active file', () => {
  assert.equal(verdict('gh pr merge 12', { active: { pr: '12' } }).deny, false);
  assert.equal(verdict('gh pr merge 99', { active: { pr: '12' } }).deny, true);
});

test('decideMerge: a PR URL needs the run to record its owner and repo', () => {
  const noRepo = { owner: null, repo: null };
  assert.equal(verdict('gh pr merge https://github.com/acme/shop/pull/12', noRepo).deny, true);
  assert.equal(verdict('gh pr merge 12', noRepo).deny, false);
});

// ---- decideMerge: the approval and the head are still checked ----

test('decideMerge: a canonical command still needs the approval, the head, and a match', () => {
  const command = 'gh pr merge 12 --squash --delete-branch';
  assert.equal(verdict(command, { approval: null }).deny, true);
  assert.match(verdict(command, { approval: null }).reason, /no approval/);
  assert.equal(verdict(command, {}, null).deny, true);
  assert.match(verdict(command, {}, null).reason, /could not be read/);
  assert.equal(verdict(command, {}, B).deny, true);
  assert.match(verdict(command, {}, B).reason, /approved/);
  assert.equal(verdict(command, {}, A).deny, false);
});

test('decideMerge: the form is checked before the approval, so a non-canonical command is refused even without one', () => {
  const d = verdict('gh pr merge 12; echo hi', { approval: null });
  assert.equal(d.deny, true);
  assert.ok(d.reason.includes(CANONICAL));
});

test('decideMerge does not look at a command that is not a candidate', () => {
  for (const command of ['gh pr view 12 --json mergeable,mergeStateStatus', 'git merge main', 'echo hello', 'gh pr checks 12 --watch', '$CLI pr merge 12', 'curl -X PUT https://api.github.com/repos/o/r/pulls/12/merge'])
    assert.equal(verdict(command, { approval: null }).deny, false, command);
});

// ---- end to end over a real run directory ----

test('a run written to disk flows through findActiveRuns, readRun and the decisions', () => {
  const top = tmpTop();
  makeRun(top, { key: 'issue-490', active: { skill: 'develop' }, stage: 'gate', evidence: A });
  const runs = findActiveRuns(top).map(readRun);
  assert.equal(runs.length, 1);
  assert.equal(decideStop({ runs, prHeadSha: B, stopHookActive: false }).block, true);
  assert.equal(decideMerge({ runs, command: MERGE, prHeadSha: A }).deny, true);

  makeRun(top, { key: 'issue-490', active: { skill: 'develop' }, stage: 'approved', evidence: A, approval: { sha: A, at: 't' } });
  const approved = findActiveRuns(top).map(readRun);
  assert.equal(decideMerge({ runs: approved, command: MERGE, prHeadSha: A }).deny, false);
  assert.equal(decideMerge({ runs: approved, command: MERGE, prHeadSha: B }).deny, true);
});

// ---- the command line: stop, pre-tool-use, check-head ----
//
// These start the script as a child process, the way Claude Code does. Each test builds the child's
// environment from scratch (PATH, GIT_CEILING_DIRECTORIES and what the test passes), sets
// CLAUDE_PROJECT_DIR explicitly, and either sets FORGE_GUARD_PR_HEAD or puts a fake `gh` first on
// PATH. Nothing talks to GitHub.

const SCRIPT = fileURLToPath(new URL('./forge-guard.mjs', import.meta.url));
const PLUGIN_DIR = path.resolve(path.dirname(SCRIPT), '..');
// git must not walk up out of the temp directories into whatever repository holds them.
const GIT_CEILING = fs.realpathSync(os.tmpdir());

function cli(args, { input = '', env = {}, cwd } = {}) {
  return spawnSync(process.execPath, [SCRIPT, ...args], {
    input,
    cwd,
    encoding: 'utf8',
    timeout: 30000,
    // FORGE_GUARD_REPO says which repository gh resolves in the shell's directory, so that a merge
    // check does not ask GitHub; a test that wants the real lookup (a fake gh) passes ''.
    env: { PATH: process.env.PATH, GIT_CEILING_DIRECTORIES: GIT_CEILING, FORGE_GUARD_REPO: 'o/r', ...env },
  });
}

const stopInput = (cwd, extra = {}) => JSON.stringify({ hook_event_name: 'Stop', cwd, stop_hook_active: false, ...extra });
const bashInput = (cwd, command) =>
  JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Bash', cwd, tool_input: { command: withHead(command) } });

// A run at the gate stage that verified A, for PR 12. Fields can be replaced or (undefined) dropped.
function gateRun(top, fields = {}) {
  return makeRun(top, { active: { skill: 'develop', pr: 12 }, stage: 'gate', evidence: `${A}\n`, ...fields });
}

// A fake `gh` first on PATH. It appends its arguments and then its working directory to gh.log, and
// then answers `gh repo view` with `repo` and anything else with `sha` -- or, for every call, exits 1
// (`fail`) or sleeps (`hang`; `exec` so that the kill reaches the sleep).
function fakeGh({ sha = A, repo = 'o/r', fail = false, hang = false } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-guard-gh-'));
  const log = path.join(dir, 'gh.log');
  const answer = `if [ "$1" = repo ]; then echo '${repo}'; exit 0; fi\necho ${sha}`;
  const body = hang ? 'exec sleep 5' : fail ? 'echo "gh: not logged in" >&2\nexit 1' : answer;
  const file = path.join(dir, 'gh');
  fs.writeFileSync(file, `#!/bin/sh\necho "$*" >> '${log}'\npwd -P >> '${log}'\n${body}\n`);
  fs.chmodSync(file, 0o755);
  return {
    env: { PATH: `${dir}${path.delimiter}${process.env.PATH}` },
    calls: () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n') : []),
  };
}

const denyOf = (r) => JSON.parse(r.stdout).hookSpecificOutput;

// ---- stop ----

test('stop prints a block decision for a stale gate run', () => {
  const top = tmpTop();
  gateRun(top);
  const r = cli(['stop'], { input: stopInput(top), env: { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_PR_HEAD: B } });
  assert.equal(r.status, 0);
  const out = JSON.parse(r.stdout);
  assert.equal(out.decision, 'block');
  assert.match(out.reason, new RegExp(A));
  assert.match(out.reason, new RegExp(B));
});

test('stop prints nothing when gh is offline', () => {
  const top = tmpTop();
  gateRun(top);
  const r = cli(['stop'], { input: stopInput(top), env: { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_PR_HEAD: 'offline' } });
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
});

test('stop prints nothing when the head still matches, when a stop hook is already active, and when there is no run', () => {
  const top = tmpTop();
  gateRun(top);
  const env = { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_PR_HEAD: A };
  assert.equal(cli(['stop'], { input: stopInput(top), env }).stdout, '');
  const stale = { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_PR_HEAD: B };
  const active = cli(['stop'], { input: stopInput(top, { stop_hook_active: true }), env: stale });
  assert.equal(active.status, 0);
  assert.equal(active.stdout, '');
  const empty = tmpTop();
  const none = cli(['stop'], { input: stopInput(empty), env: { CLAUDE_PROJECT_DIR: empty, FORGE_GUARD_PR_HEAD: B } });
  assert.equal(none.status, 0);
  assert.equal(none.stdout, '');
});

test('stop prints nothing and exits 0 for input that is not JSON', () => {
  const top = tmpTop();
  gateRun(top);
  const r = cli(['stop'], { input: 'not json', env: { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_PR_HEAD: B } });
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
});

test('stop finds the run through CLAUDE_PROJECT_DIR when the shell has moved elsewhere', () => {
  const top = tmpTop();
  gateRun(top);
  const elsewhere = tmpTop();
  const r = cli(['stop'], { input: stopInput(elsewhere), env: { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_PR_HEAD: B } });
  assert.equal(JSON.parse(r.stdout).decision, 'block');
});

test('stop finds the run through the git top level of a subdirectory', () => {
  const top = tmpTop();
  assert.equal(spawnSync('git', ['init', '-q'], { cwd: top }).status, 0);
  gateRun(top);
  const sub = path.join(top, 'src', 'deep');
  fs.mkdirSync(sub, { recursive: true });
  const elsewhere = tmpTop();
  const r = cli(['stop'], { input: stopInput(sub), env: { CLAUDE_PROJECT_DIR: elsewhere, FORGE_GUARD_PR_HEAD: B } });
  assert.equal(JSON.parse(r.stdout).decision, 'block');
});

test('stop counts a run once when cwd and CLAUDE_PROJECT_DIR reach it by different paths', () => {
  const top = tmpTop();
  gateRun(top);
  const link = path.join(tmpTop(), 'link');
  fs.symlinkSync(top, link);
  const r = cli(['stop'], { input: stopInput(top), env: { CLAUDE_PROJECT_DIR: link, FORGE_GUARD_PR_HEAD: B } });
  assert.equal(JSON.parse(r.stdout).decision, 'block');
});

test('stop prints nothing when cwd and CLAUDE_PROJECT_DIR each hold a different active run', () => {
  const one = tmpTop();
  const two = tmpTop();
  gateRun(one);
  gateRun(two);
  const r = cli(['stop'], { input: stopInput(one), env: { CLAUDE_PROJECT_DIR: two, FORGE_GUARD_PR_HEAD: B } });
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
});

test('stop reads the PR head from gh in the run top level, naming the run PR and its repository', () => {
  const top = tmpTop();
  gateRun(top);
  const gh = fakeGh({ sha: B });
  const r = cli(['stop'], { input: stopInput(top), env: { CLAUDE_PROJECT_DIR: top, ...gh.env } });
  assert.equal(JSON.parse(r.stdout).decision, 'block');
  assert.deepEqual(gh.calls(), ['pr view 12 -R o/r --json headRefOid -q .headRefOid', fs.realpathSync(top)]);
});

test('stop does not call gh when the run records no PR number, or a PR number that is not a number', () => {
  for (const pr of [undefined, 'abc', 0.5, null]) {
    const top = tmpTop();
    gateRun(top, { active: { skill: 'develop', pr } });
    const gh = fakeGh({ sha: B });
    const r = cli(['stop'], { input: stopInput(top), env: { CLAUDE_PROJECT_DIR: top, ...gh.env } });
    assert.equal(r.status, 0, String(pr));
    assert.equal(r.stdout, '', String(pr));
    assert.deepEqual(gh.calls(), [], String(pr));
  }
});

test('gh is not called when the run does not record its repository, or records an unsafe one', () => {
  // A run directory that is not under .forge/develop/<owner>/<repo>/<key>: readRun finds no owner or repo.
  const top = tmpTop();
  const odd = path.join(top, 'odd-run');
  fs.mkdirSync(path.join(odd, 'evidence'), { recursive: true });
  fs.writeFileSync(path.join(odd, 'evidence', 'latest'), `${A}\n`);
  fs.writeFileSync(path.join(odd, 'active'), JSON.stringify({ skill: 'develop', pr: 12 }));
  const gh = fakeGh({ sha: B });
  const r = cli(['check-head', '--run', odd], { env: { CLAUDE_PROJECT_DIR: top, ...gh.env }, cwd: top });
  assert.equal(r.status, 2);
  assert.deepEqual(JSON.parse(r.stdout), { evidenceSha: A, prHeadSha: null, localHead: null, status: 'unknown' });
  // An owner that gh would read as an option is not passed on.
  const hostile = tmpTop();
  makeRun(hostile, { owner: '--hostile', active: { skill: 'develop', pr: 12 }, stage: 'gate', evidence: A });
  const again = cli(['stop'], { input: stopInput(hostile), env: { CLAUDE_PROJECT_DIR: hostile, ...gh.env } });
  assert.equal(again.stdout, '');
  assert.deepEqual(gh.calls(), []);
});

test('stop does not call gh when nothing could make it block', () => {
  const gh = fakeGh({ sha: B });
  const base = (top) => ({ CLAUDE_PROJECT_DIR: top, ...gh.env });
  const early = tmpTop();
  gateRun(early, { stage: 'implement' });
  cli(['stop'], { input: stopInput(early), env: base(early) });
  const noEvidence = tmpTop();
  gateRun(noEvidence, { evidence: undefined });
  cli(['stop'], { input: stopInput(noEvidence), env: base(noEvidence) });
  const again = tmpTop();
  gateRun(again);
  cli(['stop'], { input: stopInput(again, { stop_hook_active: true }), env: base(again) });
  const empty = tmpTop();
  cli(['stop'], { input: stopInput(empty), env: base(empty) });
  assert.deepEqual(gh.calls(), []);
});

test('stop prints nothing when gh fails, prints something that is not a SHA, or hangs past the timeout', () => {
  const top = tmpTop();
  gateRun(top);
  for (const [name, gh, extra] of [
    ['failing', fakeGh({ fail: true }), {}],
    ['garbled', fakeGh({ sha: 'not a sha' }), {}],
    ['hanging', fakeGh({ hang: true }), { FORGE_GUARD_GH_TIMEOUT_MS: '300' }],
  ]) {
    const started = Date.now();
    const r = cli(['stop'], { input: stopInput(top), env: { CLAUDE_PROJECT_DIR: top, ...gh.env, ...extra } });
    assert.equal(r.status, 0, name);
    assert.equal(r.stdout, '', name);
    assert.ok(Date.now() - started < 4000, `${name}: took ${Date.now() - started} ms`);
  }
});

// ---- pre-tool-use ----

test('pre-tool-use denies gh pr merge without approval', () => {
  const top = tmpTop();
  gateRun(top);
  const r = cli(['pre-tool-use'], {
    input: bashInput(top, 'gh pr merge 12 --squash'),
    env: { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_PR_HEAD: A },
  });
  assert.equal(r.status, 0);
  const out = denyOf(r);
  assert.equal(out.hookEventName, 'PreToolUse');
  assert.equal(out.permissionDecision, 'deny');
  assert.match(out.permissionDecisionReason, /no approval/);
});

test('pre-tool-use allows other commands', () => {
  const top = tmpTop();
  gateRun(top);
  const gh = fakeGh({ sha: A });
  for (const command of ['npm test', 'git merge main', 'gh pr view 12 --json mergeable']) {
    const r = cli(['pre-tool-use'], { input: bashInput(top, command), env: { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_REPO: '', ...gh.env } });
    assert.equal(r.status, 0, command);
    assert.equal(r.stdout, '', command);
  }
  assert.deepEqual(gh.calls(), [], 'a command that is not a merge candidate costs no gh call');
});

test('pre-tool-use allows an approved merge of the run PR at the approved commit', () => {
  const top = tmpTop();
  gateRun(top, { stage: 'approved', approval: { sha: A, at: 't' } });
  const r = cli(['pre-tool-use'], {
    input: bashInput(top, 'gh pr merge 12 --squash --delete-branch'),
    env: { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_PR_HEAD: A },
  });
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
});

test('pre-tool-use denies a merge when the PR head moved or cannot be read', () => {
  const top = tmpTop();
  gateRun(top, { stage: 'approved', approval: { sha: A, at: 't' } });
  const moved = cli(['pre-tool-use'], {
    input: bashInput(top, 'gh pr merge 12'),
    env: { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_PR_HEAD: B },
  });
  assert.match(denyOf(moved).permissionDecisionReason, /PR head is now/);
  const offline = cli(['pre-tool-use'], {
    input: bashInput(top, 'gh pr merge 12'),
    env: { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_PR_HEAD: 'offline' },
  });
  assert.match(denyOf(offline).permissionDecisionReason, /could not be read/);
});

test('in a cloud session the guard reads the repository and the head over REST', () => {
  const top = tmpTop();
  gateRun(top, { stage: 'approved', approval: { sha: A, at: 't' } });
  for (const args of [['init', '-q'], ['remote', 'add', 'origin', 'http://127.0.0.1:4000/git/o/r']]) assert.equal(spawnSync('git', args, { cwd: top }).status, 0);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-guard-gh-'));
  // Like the proxy, it knows `gh api <route>` only.
  fs.writeFileSync(path.join(dir, 'gh'), `#!/bin/sh
case "$1 $2" in
  'api repos/o/r') echo '{"full_name":"o/r"}' ;;
  'api repos/o/r/pulls/12') echo '{"head":{"sha":"${A}"}}' ;;
  *) exit 1 ;;
esac
`, { mode: 0o755 });
  const env = { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_REPO: '', PATH: `${dir}${path.delimiter}${process.env.PATH}`, FORGE_GUARD_GH_TIMEOUT_MS: '60000' };
  const run = (command, more) => cli(['pre-tool-use'], { input: bashInput(top, command), env: { ...env, ...more } }).stdout;
  assert.equal(run('gh pr merge 12 --squash', { CLAUDE_CODE_REMOTE: 'true' }), '');
  assert.notEqual(run('gh pr merge 12 --squash', {}), '', 'without the cloud the same gh cannot answer');
  assert.notEqual(run('node /p/hooks/forge-gh.mjs pr merge 12 --squash', { CLAUDE_CODE_REMOTE: 'true' }), '');
});

test('pre-tool-use asks gh which repository the shell is in, then reads the head of the run PR in that repository', () => {
  const top = tmpTop();
  gateRun(top, { stage: 'approved', approval: { sha: A, at: 't' } });
  const gh = fakeGh({ sha: A });
  const r = cli(['pre-tool-use'], { input: bashInput(top, 'gh pr merge 12 --squash'), env: { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_REPO: '', ...gh.env } });
  assert.equal(r.stdout, '');
  const here = fs.realpathSync(top);
  assert.deepEqual(gh.calls(), [
    'repo view --json nameWithOwner -q .nameWithOwner',
    here,
    'pr view 12 -R o/r --json headRefOid -q .headRefOid',
    here,
  ]);
});

test('pre-tool-use denies when gh hangs past the timeout', () => {
  const top = tmpTop();
  gateRun(top, { stage: 'approved', approval: { sha: A, at: 't' } });
  const gh = fakeGh({ hang: true });
  const r = cli(['pre-tool-use'], {
    input: bashInput(top, 'gh pr merge 12'),
    env: { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_GH_TIMEOUT_MS: '300', ...gh.env },
  });
  assert.match(denyOf(r).permissionDecisionReason, /could not be read/);
});

// ---- a merge runs in the repository gh resolves in the shell's directory ----
//
// With forks, that repository can differ from the one the run is for, and the head is read from the
// run's. The check asks `gh repo view` in the directory the merge runs in.

test('pre-tool-use denies a merge when gh resolves another repository in the shell directory, naming both', () => {
  const top = tmpTop();
  gateRun(top, { stage: 'approved', approval: { sha: A, at: 't' } });
  const gh = fakeGh({ repo: 'Someone/Fork' });
  const r = cli(['pre-tool-use'], { input: bashInput(top, 'gh pr merge 12 --squash'), env: { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_REPO: '', ...gh.env } });
  assert.equal(r.status, 0);
  assert.equal(denyOf(r).permissionDecision, 'deny');
  assert.match(denyOf(r).permissionDecisionReason, /Someone\/Fork/);
  assert.match(denyOf(r).permissionDecisionReason, /o\/r/);
  assert.deepEqual(gh.calls(), ['repo view --json nameWithOwner -q .nameWithOwner', fs.realpathSync(top)], 'the head is not read for a merge that is refused');
});

test('pre-tool-use compares the repository without regard to case', () => {
  const top = tmpTop();
  gateRun(top, { owner: 'TryWith', repo: 'Repo', stage: 'approved', approval: { sha: A, at: 't' } });
  const gh = fakeGh({ repo: 'trywith/REPO' });
  const r = cli(['pre-tool-use'], { input: bashInput(top, 'gh pr merge 12'), env: { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_REPO: '', ...gh.env } });
  assert.equal(r.stdout, '');
  assert.equal(gh.calls()[2], 'pr view 12 -R TryWith/Repo --json headRefOid -q .headRefOid');
});

test('pre-tool-use takes the repository from FORGE_GUARD_REPO, and refuses on offline', () => {
  const top = tmpTop();
  gateRun(top, { stage: 'approved', approval: { sha: A, at: 't' } });
  const gh = fakeGh();
  const merge = (repo) =>
    cli(['pre-tool-use'], { input: bashInput(top, 'gh pr merge 12'), env: { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_PR_HEAD: A, FORGE_GUARD_REPO: repo, ...gh.env } });
  assert.equal(merge('O/R').stdout, '');
  const other = merge('other/repo');
  assert.match(denyOf(other).permissionDecisionReason, /other\/repo/);
  assert.match(denyOf(other).permissionDecisionReason, /o\/r/);
  assert.match(denyOf(merge('offline')).permissionDecisionReason, /o\/r/);
  assert.deepEqual(gh.calls(), [], 'the override replaces the gh call');
});

test('pre-tool-use denies a merge when gh cannot tell the repository: it fails, prints something else, or hangs', () => {
  const top = tmpTop();
  gateRun(top, { stage: 'approved', approval: { sha: A, at: 't' } });
  for (const [name, gh, extra] of [
    ['failing', fakeGh({ fail: true }), {}],
    ['garbled', fakeGh({ repo: 'not a repository' }), {}],
    ['hanging', fakeGh({ hang: true }), { FORGE_GUARD_GH_TIMEOUT_MS: '300' }],
  ]) {
    const started = Date.now();
    const r = cli(['pre-tool-use'], {
      input: bashInput(top, 'gh pr merge 12'),
      env: { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_PR_HEAD: A, FORGE_GUARD_REPO: '', ...gh.env, ...extra },
    });
    assert.equal(denyOf(r).permissionDecision, 'deny', name);
    assert.match(denyOf(r).permissionDecisionReason, /o\/r/, name);
    assert.ok(Date.now() - started < 4000, `${name}: took ${Date.now() - started} ms`);
  }
});

test('the worst case of a merge check stays under the hook timeout', () => {
  // collectRuns asks git twice and the location check once; then gh is asked twice.
  const worst = 3 * guard.GIT_TIMEOUT_MS + 2 * guard.GH_TIMEOUT_MS;
  const hooks = JSON.parse(fs.readFileSync(new URL('./hooks.json', import.meta.url), 'utf8'));
  assert.equal(guard.GH_TIMEOUT_MS, 8000);
  assert.ok(worst < hooks.hooks.PreToolUse[0].hooks[0].timeout * 1000, `worst case ${worst} ms`);
});

test('pre-tool-use lets a merge through when no forge run exists', () => {
  const top = tmpTop();
  const gh = fakeGh({ sha: A });
  const r = cli(['pre-tool-use'], { input: bashInput(top, 'gh pr merge 12 --squash'), env: { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_REPO: '', ...gh.env } });
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
  assert.deepEqual(gh.calls(), []);
});

// The merge runs in the shell's directory, so the run that is checked must be that directory's own.
// Everything below has an approval that matches the head, so the only thing that can refuse is where
// the command runs.
function approvedRun(top) {
  return gateRun(top, { stage: 'approved', approval: { sha: A, at: 't' } });
}
const gitInit = (dir) => assert.equal(spawnSync('git', ['init', '-q'], { cwd: dir }).status, 0);

test('pre-tool-use denies a merge that runs outside the run repository, after a cd elsewhere', () => {
  const top = tmpTop();
  approvedRun(top);
  const gh = fakeGh({ sha: A });
  const other = tmpTop();
  gitInit(other);
  for (const elsewhere of [tmpTop(), other]) {
    const r = cli(['pre-tool-use'], { input: bashInput(elsewhere, 'gh pr merge 12 --squash'), env: { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_REPO: '', ...gh.env } });
    assert.equal(r.status, 0);
    assert.equal(denyOf(r).permissionDecision, 'deny');
    assert.match(denyOf(r).permissionDecisionReason, /outside the run's repository/);
    // `cd X && gh pr merge 12` is not the accepted form, so Claude is told to cd as a command of its own.
    assert.match(denyOf(r).permissionDecisionReason, /separate command/);
    assert.match(denyOf(r).permissionDecisionReason, /is not the accepted form/);
  }
  assert.deepEqual(gh.calls(), [], 'gh is not asked about a merge that is refused for where it runs');
});

test('pre-tool-use allows the approved merge from a subdirectory of the run repository, or through a link to it', () => {
  const top = tmpTop();
  gitInit(top);
  approvedRun(top);
  const sub = path.join(top, 'src', 'deep');
  fs.mkdirSync(sub, { recursive: true });
  const link = path.join(tmpTop(), 'link');
  fs.symlinkSync(top, link);
  const elsewhere = tmpTop();
  for (const cwd of [top, sub, link]) {
    const r = cli(['pre-tool-use'], {
      input: bashInput(cwd, 'gh pr merge 12 --squash'),
      env: { CLAUDE_PROJECT_DIR: cwd === top ? elsewhere : top, FORGE_GUARD_PR_HEAD: A },
    });
    assert.equal(r.status, 0, cwd);
    assert.equal(r.stdout, '', cwd);
  }
});

test('pre-tool-use denies a merge from a nested repository inside the run repository', () => {
  const top = tmpTop();
  gitInit(top);
  approvedRun(top);
  const nested = path.join(top, 'vendor', 'lib');
  fs.mkdirSync(nested, { recursive: true });
  gitInit(nested);
  const r = cli(['pre-tool-use'], { input: bashInput(nested, 'gh pr merge 12'), env: { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_PR_HEAD: A } });
  assert.match(denyOf(r).permissionDecisionReason, /outside the run's repository/);
});

test('pre-tool-use denies a merge when cwd and CLAUDE_PROJECT_DIR each hold a different active run', () => {
  const one = tmpTop();
  const two = tmpTop();
  gateRun(one, { stage: 'approved', approval: { sha: A, at: 't' } });
  gateRun(two, { stage: 'approved', approval: { sha: A, at: 't' } });
  const gh = fakeGh({ sha: A });
  const r = cli(['pre-tool-use'], { input: bashInput(one, 'gh pr merge 12'), env: { CLAUDE_PROJECT_DIR: two, FORGE_GUARD_REPO: '', ...gh.env } });
  assert.match(denyOf(r).permissionDecisionReason, /several forge runs/);
  assert.deepEqual(gh.calls(), [], 'with several runs the head is not needed, so gh is not asked');
});

test('pre-tool-use counts a run once when cwd and CLAUDE_PROJECT_DIR reach it by different paths', () => {
  const top = tmpTop();
  gateRun(top, { stage: 'approved', approval: { sha: A, at: 't' } });
  const link = path.join(tmpTop(), 'link');
  fs.symlinkSync(top, link);
  const r = cli(['pre-tool-use'], {
    input: bashInput(top, 'gh pr merge 12'),
    env: { CLAUDE_PROJECT_DIR: link, FORGE_GUARD_PR_HEAD: A },
  });
  assert.equal(r.stdout, '');
});

test('pre-tool-use fails closed on input that is not JSON when the text looks like a merge', () => {
  // No run is active anywhere: the refusal comes from the unreadable input, not from a run.
  const env = { CLAUDE_PROJECT_DIR: tmpTop(), FORGE_GUARD_PR_HEAD: A };
  const truncated = cli(['pre-tool-use'], { input: '{"tool_input":{"command":"gh pr merge 12 --squash"', env });
  assert.equal(truncated.status, 0);
  assert.equal(denyOf(truncated).permissionDecision, 'deny');
  assert.match(denyOf(truncated).permissionDecisionReason, /not JSON/);
  const harmless = cli(['pre-tool-use'], { input: '{"tool_input":{"command":"npm test"', env });
  assert.equal(harmless.status, 0);
  assert.equal(harmless.stdout, '');
});

test('pre-tool-use prints nothing for JSON that has no command', () => {
  const r = cli(['pre-tool-use'], { input: JSON.stringify({ tool_name: 'Bash', tool_input: {} }), env: { CLAUDE_PROJECT_DIR: tmpTop() } });
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
});

// ---- the handlers, with their dependencies replaced so that an internal error can be forced ----

test('handlePreToolUse fails closed: an internal error on a merge candidate is a deny', () => {
  const deps = { collectRuns() { throw new Error('boom'); }, fetchPrHead() { return null; } };
  const r = guard.handlePreToolUse(bashInput('/x', 'gh pr merge 12 --squash'), deps);
  assert.equal(r.exitCode, 0);
  const out = JSON.parse(r.stdout).hookSpecificOutput;
  assert.equal(out.permissionDecision, 'deny');
  assert.match(out.permissionDecisionReason, /boom/);
});

test('handlePreToolUse never looks at a command that is not a candidate', () => {
  let called = 0;
  const deps = { collectRuns() { called++; throw new Error('boom'); }, fetchPrHead() { called++; return null; } };
  const r = guard.handlePreToolUse(bashInput('/x', 'npm test'), deps);
  assert.deepEqual(r, { stdout: '', exitCode: 0 });
  assert.equal(called, 0);
});

test('handleStop never traps the session: an internal error prints nothing', () => {
  const lookupFails = { collectRuns() { throw new Error('boom'); }, fetchPrHead() { return B; } };
  const headFails = {
    collectRuns: () => [{ ...readRun(gateRun(tmpTop())), top: '/x' }],
    fetchPrHead() { throw new Error('boom'); },
  };
  for (const deps of [lookupFails, headFails]) {
    const r = guard.handleStop(stopInput('/x'), deps);
    assert.equal(r.stdout, '');
    assert.equal(r.exitCode, 0);
    assert.match(r.stderr, /boom/);
  }
});

// ---- check-head ----

test('check-head exits 1 on stale and 2 when offline', () => {
  const top = tmpTop();
  const dir = gateRun(top);
  const stale = cli(['check-head', '--run', dir], { env: { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_PR_HEAD: B }, cwd: top });
  assert.equal(stale.status, 1);
  assert.deepEqual(JSON.parse(stale.stdout), { evidenceSha: A, prHeadSha: B, localHead: null, status: 'stale' });
  const offline = cli(['check-head', '--run', dir], { env: { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_PR_HEAD: 'offline' }, cwd: top });
  assert.equal(offline.status, 2);
  assert.deepEqual(JSON.parse(offline.stdout), { evidenceSha: A, prHeadSha: null, localHead: null, status: 'unknown' });
});

test('check-head exits 0 on a match and 2 when there is no evidence', () => {
  const top = tmpTop();
  const dir = gateRun(top);
  const match = cli(['check-head', `--run=${dir}`], { env: { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_PR_HEAD: A.toUpperCase() }, cwd: top });
  assert.equal(match.status, 0);
  assert.equal(JSON.parse(match.stdout).status, 'match');
  const bare = tmpTop();
  const bareDir = gateRun(bare, { evidence: undefined });
  const none = cli(['check-head', '--run', bareDir], { env: { CLAUDE_PROJECT_DIR: bare, FORGE_GUARD_PR_HEAD: B }, cwd: bare });
  assert.equal(none.status, 2);
  assert.deepEqual(JSON.parse(none.stdout), { evidenceSha: null, prHeadSha: B, localHead: null, status: 'none' });
});

test('check-head reports the local HEAD of the repository the run is in', () => {
  const top = tmpTop();
  const git = (...args) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd: top, encoding: 'utf8' });
  assert.equal(git('init', '-q').status, 0);
  assert.equal(git('commit', '-q', '--allow-empty', '-m', 'x').status, 0);
  const head = git('rev-parse', 'HEAD').stdout.trim();
  const dir = gateRun(top, { evidence: head });
  const r = cli(['check-head', '--run', dir], { env: { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_PR_HEAD: head }, cwd: tmpTop() });
  assert.equal(r.status, 0);
  assert.deepEqual(JSON.parse(r.stdout), { evidenceSha: head, prHeadSha: head, localHead: head, status: 'match' });
});

test('check-head without --run takes the one active run it can find', () => {
  const top = tmpTop();
  gateRun(top);
  const r = cli(['check-head'], { env: { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_PR_HEAD: B }, cwd: tmpTop() });
  assert.equal(r.status, 1);
  assert.equal(JSON.parse(r.stdout).status, 'stale');
});

test('check-head without --run says none when there is no run and unknown when there are several', () => {
  const empty = tmpTop();
  const none = cli(['check-head'], { env: { CLAUDE_PROJECT_DIR: empty, FORGE_GUARD_PR_HEAD: B }, cwd: empty });
  assert.equal(none.status, 2);
  assert.deepEqual(JSON.parse(none.stdout), { evidenceSha: null, prHeadSha: null, localHead: null, status: 'none' });

  const top = tmpTop();
  gateRun(top, {});
  makeRun(top, { key: 'issue-2', active: { skill: 'develop', pr: 13 }, stage: 'gate', evidence: A });
  const many = cli(['check-head'], { env: { CLAUDE_PROJECT_DIR: top, FORGE_GUARD_PR_HEAD: A }, cwd: top });
  assert.equal(many.status, 2);
  assert.equal(JSON.parse(many.stdout).status, 'unknown');
  assert.match(many.stderr, /--run/);
});

test('check-head reads the PR head from gh in the run top level, naming the run PR and its repository', () => {
  const top = tmpTop();
  const dir = gateRun(top);
  const gh = fakeGh({ sha: A });
  const r = cli(['check-head', '--run', dir], { env: { CLAUDE_PROJECT_DIR: top, ...gh.env }, cwd: tmpTop() });
  assert.equal(r.status, 0);
  assert.deepEqual(gh.calls(), ['pr view 12 -R o/r --json headRefOid -q .headRefOid', fs.realpathSync(top)]);
});

test('check-head with a bad command line exits 64 and says how to call it', () => {
  for (const args of [[], ['nonsense'], ['check-head', '--wat'], ['check-head', '--run']]) {
    const r = cli(args, { env: { CLAUDE_PROJECT_DIR: tmpTop() } });
    assert.equal(r.status, 64, args.join(' '));
    assert.equal(r.stdout, '', args.join(' '));
    assert.match(r.stderr, /usage/i, args.join(' '));
  }
});

// ---- loading the script, and the files that wire it in ----

test('importing the script does not run the command line', () => {
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(new URL('./forge-guard.mjs', import.meta.url).href)})`], {
    encoding: 'utf8',
    input: '',
    timeout: 10000,
  });
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
  assert.equal(r.stderr, '');
});

test('the script runs when it is started through a symbolic link', () => {
  const top = tmpTop();
  gateRun(top);
  const link = path.join(tmpTop(), 'guard.mjs');
  fs.symlinkSync(SCRIPT, link);
  const r = spawnSync(process.execPath, [link, 'stop'], {
    input: stopInput(top),
    encoding: 'utf8',
    env: { PATH: process.env.PATH, GIT_CEILING_DIRECTORIES: GIT_CEILING, CLAUDE_PROJECT_DIR: top, FORGE_GUARD_PR_HEAD: B },
  });
  assert.equal(JSON.parse(r.stdout).decision, 'block');
});

function hookCommand(event) {
  const hooks = JSON.parse(fs.readFileSync(new URL('./hooks.json', import.meta.url), 'utf8'));
  return hooks.hooks[event][0].hooks[0].command;
}

test('hooks.json wires Stop and PreToolUse(Bash) to the script and SessionStart to the gh setup, with the 30 s timeout', () => {
  const hooks = JSON.parse(fs.readFileSync(new URL('./hooks.json', import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(hooks.hooks).sort(), ['PreToolUse', 'SessionStart', 'Stop']);
  assert.equal(hookCommand('SessionStart'), 'node "${CLAUDE_PLUGIN_ROOT}/hooks/forge-gh-setup.mjs"');
  assert.equal(hooks.hooks.SessionStart[0].hooks[0].timeout, 30);
  assert.equal(hooks.hooks.PreToolUse[0].matcher, 'Bash');
  assert.equal(hooks.hooks.Stop[0].matcher, undefined);
  assert.equal(hookCommand('Stop'), 'node "${CLAUDE_PLUGIN_ROOT}/hooks/forge-guard.mjs" stop');
  assert.equal(hookCommand('PreToolUse'), 'node "${CLAUDE_PLUGIN_ROOT}/hooks/forge-guard.mjs" pre-tool-use');
  assert.equal(hooks.hooks.Stop[0].hooks[0].timeout, 30);
  assert.equal(hooks.hooks.PreToolUse[0].hooks[0].timeout, 30);
});

test('hooks.json says that a PreToolUse hook that times out or cannot start lets the command run', () => {
  const hooks = JSON.parse(fs.readFileSync(new URL('./hooks.json', import.meta.url), 'utf8'));
  assert.match(hooks.description, /\.forge\/develop\//);
  assert.match(hooks.description, /times out or fails to start/);
  assert.match(hooks.description, /runs/);
});

test('the commands in hooks.json run the script once ${CLAUDE_PLUGIN_ROOT} is set', () => {
  const top = tmpTop();
  gateRun(top);
  const run = (event, input, extra) =>
    spawnSync('sh', ['-c', hookCommand(event)], {
      input,
      encoding: 'utf8',
      env: { PATH: process.env.PATH, GIT_CEILING_DIRECTORIES: GIT_CEILING, CLAUDE_PLUGIN_ROOT: PLUGIN_DIR, CLAUDE_PROJECT_DIR: top, FORGE_GUARD_REPO: 'o/r', ...extra },
    });
  const stop = run('Stop', stopInput(top), { FORGE_GUARD_PR_HEAD: B });
  assert.equal(JSON.parse(stop.stdout).decision, 'block');
  const merge = run('PreToolUse', bashInput(top, 'gh pr merge 12 --squash'), { FORGE_GUARD_PR_HEAD: A });
  assert.equal(denyOf(merge).permissionDecision, 'deny');
});

test('the Codex manifest has a "hooks" key that is an empty object', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, '.codex-plugin', 'plugin.json'), 'utf8'));
  assert.deepEqual(manifest.hooks, {});
});
