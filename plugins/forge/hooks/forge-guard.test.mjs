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
  for (const c of ['gh pr merge 12 --squash', 'gh  pr   merge', 'cd x && gh pr merge', '(gh pr merge)', 'echo "gh pr merge"'])
    assert.equal(isMergeCommand(c), true, c);
  for (const c of ['gh pr view', 'gh pr merged-list'])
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

test('isMergeCommand fails closed: a merge inside quotes or a shell -c string still counts', () => {
  for (const c of [
    'echo "gh pr merge"',
    "echo 'gh pr merge'",
    'git commit -m "docs: explain gh pr merge"',
    'bash -c "gh pr merge 1"',
    "sh -c 'gh pr merge 1 --squash'",
    'eval "gh pr merge 1"',
    'echo "x" && echo "run gh pr merge now"',
    '`gh pr merge 1`',
    'echo $(gh pr merge 1)',
  ])
    assert.equal(isMergeCommand(c), true, c);
});

test('isMergeCommand sees through quotes and escapes inside a word', () => {
  for (const c of ['gh "pr" merge', "g'h' pr merge", 'gh p""r merge', "gh pr 'merge'", '"gh" pr merge', 'gh\\ pr\\ merge'])
    assert.equal(isMergeCommand(c), true, c);
});

test('isMergeCommand catches a merge that is followed by a separator or a quote', () => {
  for (const c of ['gh pr merge;', 'gh pr merge&&echo ok', 'gh pr merge|cat', 'gh pr merge)', 'gh pr merge`', 'x "gh pr merge"', "x 'gh pr merge'"])
    assert.equal(isMergeCommand(c), true, c);
});

test('isMergeCommand catches gh global flags, a path to gh, and an env prefix', () => {
  for (const c of [
    'gh -R o/r pr merge 1',
    'gh --repo o/r pr merge 1',
    'gh --repo=o/r pr merge 1',
    'gh -R o/r --hostname h pr merge',
    'gh --help pr merge',
    'gh pr -R o/r merge 1',
    'gh pr --repo o/r merge 1',
    '/usr/bin/gh pr merge 1',
    '/opt/homebrew/bin/gh -R o/r pr merge',
    'GH_TOKEN=x gh pr merge 1',
    'sudo gh pr merge 1',
    '\\gh pr merge 1',
    'gh \\\r\n pr merge 1',
    'gh \\\n  pr merge 1',
  ])
    assert.equal(isMergeCommand(c), true, c);
});

test('isMergeCommand catches a merge through the gh api', () => {
  for (const c of [
    'gh api -X PUT repos/o/r/pulls/5/merge',
    'gh api --method PUT /repos/o/r/pulls/5/merge -f merge_method=squash',
    'gh api repos/{owner}/{repo}/pulls/5/merge -X PUT',
    'cd x && gh api -X PUT repos/o/r/pulls/5/merge',
    'sh -c "gh api -X PUT repos/o/r/pulls/5/merge"',
    '/usr/bin/gh api -X PUT repos/o/r/pulls/5/merge',
  ])
    assert.equal(isMergeCommand(c), true, c);
});

test('isMergeCommand: merge ends at any character that cannot continue the word', () => {
  for (const c of ['gh pr merge>/dev/null', 'gh pr merge}', 'gh pr merge$X', 'gh pr merge 2>&1', '{ gh pr merge; }', 'gh pr merge<x', 'gh pr merge\\'])
    assert.equal(isMergeCommand(c), true, c);
  for (const c of ['gh pr merged-list', 'gh pr merge-queue', 'gh pr merge_all', 'gh pr merge2', 'gh pr mergex'])
    assert.equal(isMergeCommand(c), false, c);
});

test('isMergeCommand: a gh api merge is found whatever follows the path, with no limit on separators', () => {
  for (const c of [
    'gh api repos/o/r/pulls/5/merge -f commit_title="A & B"',
    'gh api repos/o/r/pulls/5/merge -f commit_title="fix; thing"',
    'gh api repos/o/r/pulls/5/merge -f commit_title="A | B"',
    'gh api -f commit_title="A & B" repos/o/r/pulls/5/merge',
    'gh api -f commit_title="fix; thing" -X PUT repos/o/r/pulls/5/merge',
    'gh api repos/o/r/pulls/5/merge?x=1',
    'gh api repos/o/r/pulls/5/merge#frag',
    'gh api repos/o/r/pulls/5/merge/',
    'gh api -X PUT "repos/o/r/pulls/5/merge"',
    'gh api -X PUT repos/o/r/pulls/5/merge > out.json',
    'gh api -f commit_title=A & B repos/o/r/pulls/5/merge',
    'gh api -f commit_title=A; B -X PUT repos/o/r/pulls/5/merge',
    'gh api x; echo repos/o/r/pulls/5/merge',
  ])
    assert.equal(isMergeCommand(c), true, c);
});

test('isMergeCommand: gh api with a PUT method and a pulls path counts as a merge', () => {
  for (const c of [
    'gh api -X PUT repos/o/r/pulls/5/foo',
    'gh api -XPUT repos/o/r/pulls/5/foo',
    'gh api --method PUT repos/o/r/pulls/5/foo',
    'gh api --method=PUT repos/o/r/pulls/5/foo',
    'gh api repos/o/r/pulls/5/foo --method put',
    'gh api repos/o/r/pulls/5/foo -X PUT',
  ])
    assert.equal(isMergeCommand(c), true, c);
  for (const c of [
    'gh api -X GET repos/o/r/pulls/5/foo',
    'gh api repos/o/r/pulls/5/merge-base',
    'gh api repos/o/r/pulls/5/merge-base -f a="x & y"',
    'gh api -X PUT repos/o/r/issues/5/labels',
    'gh api -X POST repos/o/r/pulls/5/comments',
    'gh api repos/o/r/pulls/5/merge_commit',
  ])
    assert.equal(isMergeCommand(c), false, c);
});

test('isMergeCommand ignores other gh commands and text that is not a command', () => {
  for (const c of [
    'gh pr merge-queue',
    'gh pr merged-list',
    'gh pr list',
    'gh pr view merge',
    'gh pr view 5 && git merge main',
    'gh pr checks --watch; echo merge',
    'gh pr; merge',
    'gh -R o/r; pr merge',
    'gh pr -R o/r | merge',
    'gh issue merge',
    'gh api repos/o/r/pulls/5',
    'gh api repos/o/r/pulls/5/comments',
    'gh api repos/o/r/pulls/5/merge-base',
    'gh api repos/o/r/issues/5/merge',
    'git merge main',
    'git pr merge',
    'ghpr merge',
    'xgh pr merge',
    '-gh pr merge',
    'echo gh pr',
    'merge gh pr',
    '',
    undefined,
    null,
  ])
    assert.equal(isMergeCommand(c), false, String(c));
});

// ---- isMergeCommand: input size ----

// Reviewers reproduced seconds (and a minute) of CPU on inputs shaped like the first three, and
// each shape below was quadratic in the old matcher. 60 KB is under the 64 KB length cap, so it
// runs the real matcher; 200 KB is over it. A shape is head + unit repeated + tail.
const SHAPES = {
  'gh with many flags': { unit: 'gh -a ' },
  'gh api repeated': { unit: 'gh api x ' },
  'merges one after another': { unit: 'gh pr merge 12; ' },
  'flags after merge': { head: 'gh pr merge', unit: ' -s' },
  'quoted gh with many flags': { head: 'bash -c "', unit: 'gh -a ', tail: '"' },
  'nested quotes': { head: 'sh -c "'.repeat(8), unit: 'gh -a ', tail: '"'.repeat(8) },
  'one long quoted word': { head: 'echo "', unit: 'a b c ', tail: '"' },
};

function shaped({ head = '', unit, tail = '' }, bytes) {
  return head + unit.repeat(Math.ceil((bytes - head.length - tail.length) / unit.length)) + tail;
}

for (const [name, shape] of Object.entries(SHAPES)) {
  for (const bytes of [60_000, 200_000]) {
    test(`isMergeCommand takes under 100 ms on ${bytes / 1000} KB of "${name}"`, () => {
      const command = shaped(shape, bytes);
      assert.ok(command.length >= bytes);
      const started = performance.now();
      isMergeCommand(command);
      decideMerge({ runs: [run({ active: { pr: 12 }, approval: { sha: A, at: 't' } })], command, prHeadSha: A });
      const elapsed = performance.now() - started;
      assert.ok(elapsed < 100, `${name}, ${command.length} bytes: ${elapsed.toFixed(1)} ms`);
    });
  }
}

// `sh -c "<inner>"`, k levels deep, with the quotes escaped the way a shell needs them.
function nested(k, inner) {
  let command = inner;
  for (let i = 0; i < k; i++) command = `sh -c "${command.replace(/[\\"]/g, '\\$&')}"`;
  return command;
}

test('isMergeCommand reads a merge through several levels of sh -c, and fails closed past the depth it reads', () => {
  for (const k of [1, 3, 7]) assert.equal(isMergeCommand(nested(k, 'gh pr merge 5')), true, `${k} levels`);
  for (const k of [1, 3]) assert.equal(isMergeCommand(nested(k, 'gh pr view 5')), false, `${k} levels`);
  assert.equal(isMergeCommand(nested(12, 'gh pr view 5')), true, '12 levels: too deep to read, so a merge');
  assert.equal(isMergeCommand(nested(12, 'echo hello')), false, '12 levels without gh');
});

test('isMergeCommand treats a command over 64 KB that has a gh word as a merge, and one without as not', () => {
  assert.equal(isMergeCommand(`echo ${'x '.repeat(40_000)} gh`), true);
  assert.equal(isMergeCommand(`${'right high light '.repeat(5_000)}`), false);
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

test('decideMerge denies a merge that is only quoted text, since the matcher fails closed', () => {
  const d = decideMerge({ runs: [run()], command: 'echo "gh pr merge"', prHeadSha: A });
  assert.equal(d.deny, true);
});

test('decideMerge denies a merge through the gh api like any other merge', () => {
  const api = 'gh api -X PUT repos/o/r/pulls/12/merge';
  assert.equal(decideMerge({ runs: [run()], command: api, prHeadSha: A }).deny, true);
  assert.equal(decideMerge({ runs: [run({ approval: { sha: A, at: 't' } })], command: api, prHeadSha: A }).deny, false);
});

test('decideMerge denies a merge written with extra spaces or after another command', () => {
  for (const command of ['gh  pr   merge 12', 'cd x && gh pr merge', '(gh pr merge)'])
    assert.equal(decideMerge({ runs: [run()], command, prHeadSha: A }).deny, true, command);
});

test('decideMerge allows a merge whose approval matches the head, ignoring case', () => {
  assert.equal(decideMerge({ runs: [run({ approval: { sha: A.toUpperCase(), at: 't' } })], command: MERGE, prHeadSha: A }).deny, false);
});

// ---- decideMerge: the command names a PR other than the run's ----

const approvedRun = (pr) => run({ active: { skill: 'develop', pr }, approval: { sha: A, at: 't' } });

test('decideMerge denies a merge of a PR other than the run\'s, naming both', () => {
  for (const command of [
    'gh pr merge 99 --squash',
    'gh pr merge --squash 99',
    'gh pr merge #99',
    'gh pr merge https://github.com/o/r/pull/99',
    'gh pr merge "https://github.com/o/r/pull/99/" --squash',
    'gh -R o/r pr merge 99',
    'bash -c "gh pr merge 99"',
    'gh api -X PUT repos/o/r/pulls/99/merge',
  ]) {
    const d = decideMerge({ runs: [approvedRun(12)], command, prHeadSha: A });
    assert.equal(d.deny, true, command);
    assert.match(d.reason, /99/, command);
    assert.match(d.reason, /12/, command);
  }
});

test('decideMerge allows a merge of the run\'s own PR when the approval matches the head', () => {
  for (const command of [
    'gh pr merge 12 --squash',
    'gh pr merge #12',
    'gh pr merge https://github.com/o/r/pull/12',
    'gh pr merge https://github.com/o/r/pull/12/',
    'gh pr merge -R o/r 12',
    'gh api -X PUT repos/o/r/pulls/12/merge',
  ])
    assert.equal(decideMerge({ runs: [approvedRun(12)], command, prHeadSha: A }).deny, false, command);
});

test('decideMerge keeps the approval check for a merge of the run\'s own PR', () => {
  const noApproval = run({ active: { pr: 12 } });
  assert.equal(decideMerge({ runs: [noApproval], command: 'gh pr merge 12', prHeadSha: A }).deny, true);
  assert.equal(decideMerge({ runs: [approvedRun(12)], command: 'gh pr merge 12', prHeadSha: B }).deny, true);
});

test('decideMerge falls back to the SHA check when the command names no PR at all', () => {
  for (const command of [
    'gh pr merge',
    'gh pr merge --squash --delete-branch',
    'gh pr merge --squash; echo 5',
    'gh pr merge --squash && git push origin 99',
    'gh pr merge -sb "a b"',
    '(gh pr merge --auto)',
    'gh pr merge --subject; echo hi',
    'gh pr merge -t && echo hi',
  ])
    assert.equal(decideMerge({ runs: [approvedRun(12)], command, prHeadSha: A }).deny, false, command);
  assert.equal(decideMerge({ runs: [approvedRun(12)], command: 'gh pr merge --squash', prHeadSha: B }).deny, true);
});

test('decideMerge denies a merge whose target is not a PR number or URL, when the run has a PR number', () => {
  for (const command of [
    'gh pr merge feat/x',
    'gh pr merge my-branch --auto',
    'gh pr merge $PR',
    'gh pr merge "$PR"',
    'gh pr merge ${PR}',
    'gh pr merge $(gh pr list -q .[0].number --json number)',
    'gh pr merge 12abc',
    'gh pr merge --squash feat/x',
    'gh pr merge https://github.com/o/r/issues/12',
    'gh pr merge github.com/o/r/pull/12',
    'gh pr merge x/pull/12',
  ]) {
    const d = decideMerge({ runs: [approvedRun(12)], command, prHeadSha: A });
    assert.equal(d.deny, true, command);
    assert.match(d.reason, /12/, command);
  }
});

test('decideMerge: a backslash is literal inside single quotes, so it does not hide the target', () => {
  const d = decideMerge({ runs: [approvedRun(12)], command: String.raw`gh pr merge -b 'a\' 99`, prHeadSha: A });
  assert.equal(d.deny, true);
  assert.match(d.reason, /99/);
});

test('decideMerge reads a PR URL by its /pull/<n>, whatever follows it', () => {
  for (const tail of ['/files', '/commits', '/', '?diff=split', '#discussion_r1', '/files?w=1'])
    assert.equal(decideMerge({ runs: [approvedRun(12)], command: `gh pr merge https://github.com/o/r/pull/99${tail}`, prHeadSha: A }).deny, true, tail);
  for (const tail of ['/files', '/', '?diff=split', '#x'])
    assert.equal(decideMerge({ runs: [approvedRun(12)], command: `gh pr merge https://github.com/o/r/pull/12${tail}`, prHeadSha: A }).deny, false, tail);
});

test('decideMerge: bundled short flags whose last letter takes a value consume the next word', () => {
  for (const command of ['gh pr merge -sb msg 12', 'gh pr merge -dt title 12', 'gh pr merge -sA a@b.c 12', 'gh pr merge -sF notes.md 12', 'gh pr merge -b msg 12'])
    assert.equal(decideMerge({ runs: [approvedRun(12)], command, prHeadSha: A }).deny, false, command);
  const d = decideMerge({ runs: [approvedRun(12)], command: 'gh pr merge -sb msg 99', prHeadSha: A });
  assert.equal(d.deny, true);
  assert.match(d.reason, /99/);
  // -s and -d take no value, so the next word is the target
  assert.equal(decideMerge({ runs: [approvedRun(12)], command: 'gh pr merge -sd feat/x', prHeadSha: A }).deny, true);
});

test('decideMerge: a merge through gh api must name the run\'s PR by number', () => {
  const merge = (n) => `gh api -X PUT repos/o/r/pulls/${n}/merge`;
  assert.equal(decideMerge({ runs: [approvedRun(12)], command: merge(12), prHeadSha: A }).deny, false);
  assert.equal(decideMerge({ runs: [approvedRun(12)], command: merge(99), prHeadSha: A }).deny, true);
  for (const n of ['$PR', '${PR}', '{number}', '12x'])
    assert.equal(decideMerge({ runs: [approvedRun(12)], command: merge(n), prHeadSha: A }).deny, true, n);
  assert.equal(decideMerge({ runs: [approvedRun(12)], command: 'gh api -X PUT repos/o/r/pulls/12/merge?x=1', prHeadSha: A }).deny, false);
  assert.equal(decideMerge({ runs: [approvedRun(12)], command: 'gh api -X PUT repos/o/r/pulls/99/merge?x=1', prHeadSha: A }).deny, true);
  assert.equal(decideMerge({ runs: [approvedRun(12)], command: 'gh api --method PUT repos/o/r/pulls/99/update-branch', prHeadSha: A }).deny, true);
});

test('decideMerge: each gh api rule reads the PR on its own, without help from the other', () => {
  // the /pulls/<n>/merge path alone, no PUT method
  for (const n of ['$PR', '{number}', '12x'])
    assert.equal(decideMerge({ runs: [approvedRun(12)], command: `gh api repos/o/r/pulls/${n}/merge -f merge_method=squash`, prHeadSha: A }).deny, true, n);
  assert.equal(decideMerge({ runs: [approvedRun(12)], command: 'gh api repos/o/r/pulls/12/merge -f merge_method=squash', prHeadSha: A }).deny, false);
  assert.equal(decideMerge({ runs: [approvedRun(12)], command: 'gh api repos/o/r/pulls/99/merge -f merge_method=squash', prHeadSha: A }).deny, true);
  // the PUT method with a /pulls/ path that is not /merge
  for (const n of ['$PR', '{number}', '12x'])
    assert.equal(decideMerge({ runs: [approvedRun(12)], command: `gh api -X PUT repos/o/r/pulls/${n}/update-branch`, prHeadSha: A }).deny, true, n);
  assert.equal(decideMerge({ runs: [approvedRun(12)], command: 'gh api -X PUT repos/o/r/pulls/12/update-branch', prHeadSha: A }).deny, false);
});

test('decideMerge denies a command too long to inspect when the run has a PR number', () => {
  const command = `echo ${'x '.repeat(40_000)} gh`;
  const d = decideMerge({ runs: [approvedRun(12)], command, prHeadSha: A });
  assert.equal(d.deny, true);
  assert.match(d.reason, /12/);
  assert.equal(decideMerge({ runs: [approvedRun(null)], command, prHeadSha: A }).deny, false);
});

// ---- decideMerge: the command names another repository ----

const repoRun = () => run({ owner: 'Acme', repo: 'Shop', active: { pr: 12 }, approval: { sha: A, at: 't' } });

test('decideMerge denies a merge that names another repository, naming both', () => {
  for (const command of [
    'gh pr merge 12 -R other/shop',
    'gh pr merge 12 --repo other/shop',
    'gh pr merge 12 --repo=other/shop',
    'gh pr merge 12 -Rother/shop',
    'gh pr merge 12 -dR other/shop',
    'gh -R other/shop pr merge 12',
    'gh pr -R other/shop merge 12',
    'gh pr merge 12 -R acme/other',
    'gh pr merge 12 -R github.com/other/shop',
    'GH_REPO=other/shop gh pr merge 12',
    'export GH_REPO=other/shop; gh pr merge 12',
    'gh pr merge https://github.com/other/shop/pull/12',
    'gh pr merge https://github.com/acme/other/pull/12',
    'gh api -X PUT repos/other/shop/pulls/12/merge',
    'gh api -X PUT /repos/acme/other/pulls/12/merge',
    'bash -c "gh pr merge 12 -R other/shop"',
  ]) {
    const d = decideMerge({ runs: [repoRun()], command, prHeadSha: A });
    assert.equal(d.deny, true, command);
    assert.match(d.reason, /Acme\/Shop/, command);
    assert.match(d.reason, /other/, command);
  }
});

test('decideMerge checks every repository the command names, not only the first', () => {
  for (const command of [
    'gh pr merge 12 -R acme/shop --repo other/shop',
    'GH_REPO=acme/shop gh pr merge 12 -R other/shop',
    'gh pr merge https://github.com/acme/shop/pull/12 --repo other/shop',
    'gh api -X PUT repos/acme/shop/pulls/12/merge -f x=repos/other/shop/',
  ])
    assert.equal(decideMerge({ runs: [repoRun()], command, prHeadSha: A }).deny, true, command);
});

test('decideMerge allows a merge that names the run\'s own repository, ignoring case', () => {
  for (const command of [
    'gh pr merge 12 -R acme/shop',
    'gh pr merge 12 -R ACME/SHOP',
    'gh pr merge 12 --repo Acme/Shop',
    'gh pr merge 12 --repo=acme/shop',
    'gh pr merge 12 -R github.com/acme/shop',
    'GH_REPO=acme/shop gh pr merge 12',
    'gh pr merge https://github.com/acme/shop/pull/12',
    'gh api -X PUT repos/acme/shop/pulls/12/merge',
    'gh api -X PUT repos/{owner}/{repo}/pulls/12/merge',
    'gh pr merge 12 && rm -R build',
  ])
    assert.equal(decideMerge({ runs: [repoRun()], command, prHeadSha: A }).deny, false, command);
});

test('decideMerge denies a merge whose repository it cannot read from the command', () => {
  for (const command of ['gh pr merge 12 -R $REPO', 'gh pr merge 12 --repo "$R"', 'GH_REPO=$X gh pr merge 12', 'gh pr merge 12 --repo=$(git remote)'])
    assert.equal(decideMerge({ runs: [repoRun()], command, prHeadSha: A }).deny, true, command);
});

test('decideMerge does not check the repository of a run that does not record one', () => {
  const noRepo = run({ active: { pr: 12 }, approval: { sha: A, at: 't' } });
  assert.equal(decideMerge({ runs: [noRepo], command: 'gh pr merge 12 -R other/shop', prHeadSha: A }).deny, false);
});

test('decideMerge falls back to the SHA check when the run has no PR number', () => {
  for (const pr of [undefined, null, 'feat/x', '']) {
    assert.equal(decideMerge({ runs: [approvedRun(pr)], command: 'gh pr merge 99', prHeadSha: A }).deny, false, String(pr));
  }
  assert.equal(decideMerge({ runs: [run({ approval: { sha: A, at: 't' } })], command: 'gh pr merge 99', prHeadSha: A }).deny, false);
});

test('decideMerge reads a PR number written as a digit string in the active file', () => {
  assert.equal(decideMerge({ runs: [approvedRun('12')], command: 'gh pr merge 99', prHeadSha: A }).deny, true);
  assert.equal(decideMerge({ runs: [approvedRun('12')], command: 'gh pr merge 12', prHeadSha: A }).deny, false);
});

test('decideMerge does not take the value of a flag for the PR number', () => {
  for (const command of [
    'gh pr merge --subject 99 12',
    'gh pr merge -t 99 12',
    'gh pr merge --body "fixes 99" 12',
    "gh pr merge -b 'see 99 and 98' 12",
    'gh pr merge --body="fixes 99" 12',
    'gh pr merge --match-head-commit 99 12',
    'gh pr merge -R 99/r 12',
    'gh pr merge --squash --subject 99',
  ])
    assert.equal(decideMerge({ runs: [approvedRun(12)], command, prHeadSha: A }).deny, false, command);
});

test('decideMerge denies when any merge in the command names another PR', () => {
  const d = decideMerge({ runs: [approvedRun(12)], command: 'gh pr merge 12 && gh pr merge 99', prHeadSha: A });
  assert.equal(d.deny, true);
  assert.match(d.reason, /99/);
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
