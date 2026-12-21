// Tests for forge-guard.mjs. Run with: node --test plugins/forge/hooks/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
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

// ---- isMergeCommand ----

test('isMergeCommand', () => {
  for (const c of ['gh pr merge 12 --squash', 'gh  pr   merge', 'cd x && gh pr merge', '(gh pr merge)'])
    assert.equal(isMergeCommand(c), true, c);
  for (const c of ['gh pr view', 'echo "gh pr merge"', 'gh pr merged-list'])
    assert.equal(isMergeCommand(c), false, c);
});

test('isMergeCommand catches a merge after other separators, and one that ends the command', () => {
  for (const c of ['gh pr merge', 'git push; gh pr merge 1', 'true || gh pr merge 1', 'x | gh pr merge', 'echo hi\ngh pr merge 3'])
    assert.equal(isMergeCommand(c), true, c);
});

test('isMergeCommand still sees a merge whose argument is quoted', () => {
  assert.equal(isMergeCommand('gh pr merge "12" --squash'), true);
  assert.equal(isMergeCommand("gh pr merge '12'"), true);
});

test('isMergeCommand ignores a merge that only appears inside quotes', () => {
  for (const c of [
    "echo 'gh pr merge'",
    'git commit -m "docs: explain gh pr merge"',
    'echo "a \\" gh pr merge"',
    // In these three, `gh pr merge` has whitespace on both sides, so only removing the quoted
    // text keeps them from looking like a merge.
    'git commit -m "run gh pr merge now"',
    "echo 'then gh pr merge 12 --squash'",
    'echo "x" && echo "run gh pr merge now"',
  ])
    assert.equal(isMergeCommand(c), false, c);
});

test('isMergeCommand ignores other gh commands and text that is not a command', () => {
  for (const c of ['gh pr merge-queue', 'gh pr list', 'ghpr merge', 'xgh pr merge', '', undefined, null])
    assert.equal(isMergeCommand(c), false, String(c));
});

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

const MERGE = 'gh pr merge 12 --squash';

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

test('decideMerge allows a merge when there are two or more runs, since the hook cannot tell which one applies', () => {
  assert.equal(decideMerge({ runs: [run(), run()], command: MERGE, prHeadSha: A }).deny, false);
});

test('decideMerge allows a command that mentions a merge only inside quotes', () => {
  assert.equal(decideMerge({ runs: [run()], command: 'echo "gh pr merge"', prHeadSha: A }).deny, false);
});

test('decideMerge denies a merge written with extra spaces or after another command', () => {
  for (const command of ['gh  pr   merge 12', 'cd x && gh pr merge', '(gh pr merge)'])
    assert.equal(decideMerge({ runs: [run()], command, prHeadSha: A }).deny, true, command);
});

test('decideMerge allows a merge whose approval matches the head, ignoring case', () => {
  assert.equal(decideMerge({ runs: [run({ approval: { sha: A.toUpperCase(), at: 't' } })], command: MERGE, prHeadSha: A }).deny, false);
});

test('decideMerge leaves the reason out when it allows', () => {
  assert.equal('reason' in decideMerge({ runs: [], command: MERGE, prHeadSha: A }), false);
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
