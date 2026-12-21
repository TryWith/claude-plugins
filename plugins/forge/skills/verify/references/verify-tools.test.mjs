// Tests for verify-tools.mjs, the two machine checks of /forge:verify.
// Run with: node --test plugins/forge/skills/verify/
//
// `splice` is tested through the command line, as the skill calls it, on files in a temporary
// directory. The byte checks here do not reuse the script's own logic: each one finds the markers in
// the old body and the new body itself and compares the bytes outside them. `recount` is tested on
// result.json fixtures written out below, so nothing depends on a file outside this repository.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const TOOLS = path.join(path.dirname(fileURLToPath(import.meta.url)), 'verify-tools.mjs');
const START = '<!-- forge:verify:start -->';
const END = '<!-- forge:verify:end -->';
const SHA = '3620982352d1660cf2eddd0f0d45047e50ad8fef';
const SECTION = '### Verification\n\n- verified commit: `abc` (same as the PR head)\n| a | b |\n';

function run(...args) {
  const r = spawnSync(process.execPath, [TOOLS, ...args], { encoding: 'utf8' });
  let json = null;
  try {
    json = JSON.parse(r.stdout);
  } catch {
    // usage errors print on stderr and no JSON
  }
  return { code: r.status, json, stdout: r.stdout, stderr: r.stderr };
}

function withDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'verify-tools-test-'));
  try {
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// Writes the old body and the section, runs `splice`, and returns what came out.
function splice(dir, body, section = SECTION) {
  const before = path.join(dir, 'before.md');
  const sec = path.join(dir, 'section.md');
  const out = path.join(dir, 'after.md');
  fs.writeFileSync(before, body);
  fs.writeFileSync(sec, section);
  const r = run('splice', before, sec, out);
  return { ...r, before: Buffer.from(body), out: fs.existsSync(out) ? fs.readFileSync(out) : null, paths: { before, sec, out } };
}

function at(buffer, text) {
  const found = [];
  const needle = Buffer.from(text);
  for (let i = buffer.indexOf(needle); i !== -1; i = buffer.indexOf(needle, i + 1)) found.push(i);
  return found;
}

// The checks every successful splice must pass, written without the script's helpers: exactly one
// marker pair in the output, and the bytes outside the markers are those of the old body.
function assertOutsideUntouched(before, out, mode) {
  assert.equal(at(out, START).length, 1);
  assert.equal(at(out, END).length, 1);
  const [s] = at(out, START);
  const [e] = at(out, END);
  assert.ok(s < e);
  if (mode === 'replace') {
    const [bs] = at(before, START);
    const [be] = at(before, END);
    assert.ok(out.subarray(0, s).equals(before.subarray(0, bs)), 'the bytes before the start marker changed');
    assert.ok(out.subarray(e + END.length).equals(before.subarray(be + END.length)), 'the bytes after the end marker changed');
  } else {
    assert.ok(out.subarray(0, before.length).equals(before), 'the old body is not the start of the new one');
  }
}

test('splice replaces what lies between one marker pair and leaves the rest byte for byte', () => {
  withDir((dir) => {
    const body = `Intro\n\n${START}\nOLD SECTION\nmore old\n${END}\n\nFooter line\n`;
    const r = splice(dir, body);
    assert.equal(r.code, 0);
    assert.equal(r.json.ok, true);
    assert.equal(r.json.mode, 'replace');
    assertOutsideUntouched(r.before, r.out, 'replace');
    const text = r.out.toString('utf8');
    assert.ok(text.includes('verified commit: `abc`'));
    assert.ok(!text.includes('OLD SECTION'));
    assert.equal(text, `Intro\n\n${START}\n${SECTION.replace(/\n+$/, '')}\n${END}\n\nFooter line\n`);
  });
});

test('splice appends the section with its markers when the body has none', () => {
  withDir((dir) => {
    for (const body of ['Intro only\n\nsecond para', 'Intro only\n', '']) {
      const r = splice(dir, body);
      assert.equal(r.code, 0, body);
      assert.equal(r.json.mode, 'append');
      assertOutsideUntouched(r.before, r.out, 'append');
    }
    const r = splice(dir, 'Intro only\n\nsecond para');
    assert.equal(r.out.toString('utf8'), `Intro only\n\nsecond para\n\n${START}\n${SECTION.replace(/\n+$/, '')}\n${END}\n`);
  });
});

test('splice refuses a body whose markers are not exactly one pair, start first (exit 3, nothing written)', () => {
  const cases = {
    'end before start': `x\n${END}\nmid\n${START}\ny\n`,
    'two pairs': `${START}\none\n${END}\ntext\n${START}\ntwo\n${END}\n`,
    'a lone start marker': `a\n${START}\nb\n`,
    'a lone end marker': `a\n${END}\nb\n`,
    'two starts and one end': `${START}\none\n${START}\n${END}\n`,
  };
  withDir((dir) => {
    for (const [name, body] of Object.entries(cases)) {
      const r = splice(dir, body);
      assert.equal(r.code, 3, name);
      assert.equal(r.json.ok, false, name);
      assert.match(r.json.reason, /marker/, name);
      assert.equal(r.out, null, `${name}: the output file must not exist`);
    }
  });
});

test('splice keeps CRLF: the outside bytes stay, and the new block uses CRLF', () => {
  withDir((dir) => {
    const replace = splice(dir, `Intro\r\n\r\n${START}\r\nOLD\r\n${END}\r\n\r\nFooter\r\n`);
    assert.equal(replace.code, 0);
    assertOutsideUntouched(replace.before, replace.out, 'replace');
    // no bare LF anywhere: every \n of the output has a \r before it
    assert.ok(!/(^|[^\r])\n/.test(replace.out.toString('latin1')), 'a bare LF in a CRLF body');

    const append = splice(dir, 'Line1\r\nLine2\r\n');
    assert.equal(append.code, 0);
    assert.equal(append.json.mode, 'append');
    assertOutsideUntouched(append.before, append.out, 'append');
    assert.ok(!/(^|[^\r])\n/.test(append.out.toString('latin1')), 'a bare LF in a CRLF body');
  });
});

test('splice is idempotent: the same section over its own output changes nothing', () => {
  withDir((dir) => {
    const first = splice(dir, `Intro\n\n${START}\n${END}\n\nFooter\n`);
    assert.equal(first.code, 0);
    const second = splice(dir, first.out.toString('utf8'));
    assert.equal(second.code, 0);
    assert.ok(second.out.equals(first.out));
  });
});

test('splice refuses a section that holds a marker, an oversized body and an unreadable file', () => {
  withDir((dir) => {
    const holdsStart = splice(dir, `a\n${START}\nb\n${END}\n`, `text ${START}\n`);
    assert.equal(holdsStart.code, 3);
    assert.equal(holdsStart.json.ok, false);
    assert.equal(holdsStart.out, null);
    const holdsEnd = splice(dir, 'plain body', `${END}\n`);
    assert.equal(holdsEnd.code, 3);

    const big = splice(dir, 'x'.repeat(70000));
    assert.equal(big.code, 3);
    assert.match(big.json.reason, /over/);
    assert.equal(big.out, null);

    const missing = run('splice', path.join(dir, 'nope.md'), path.join(dir, 'section.md'), path.join(dir, 'out.md'));
    assert.equal(missing.code, 3);
    assert.equal(missing.json.ok, false);
    assert.match(missing.json.reason, /ENOENT/);
    assert.ok(!fs.existsSync(path.join(dir, 'out.md')));
  });
});

test('splice does not leave an output behind when it refuses', () => {
  withDir((dir) => {
    const out = path.join(dir, 'after.md');
    fs.writeFileSync(path.join(dir, 'before.md'), `a\n${START}\nb\n`);
    fs.writeFileSync(path.join(dir, 'section.md'), SECTION);
    const r = run('splice', path.join(dir, 'before.md'), path.join(dir, 'section.md'), out);
    assert.equal(r.code, 3);
    assert.ok(!fs.existsSync(out));
  });
});

// ---- recount ----

const OK = {
  sha: SHA,
  status: 'pending',
  limits: ['one browser engine only'],
  checks: [
    { name: 'lint', run: 'npm run lint', result: 'pass', reason: '' },
    { name: 'count', run: 'npm test', result: 'pass', reason: '4,911 -> 4,858: 53 deleted by Task 4' },
  ],
  screens: [
    { id: 'T-001', target: 'web', device: 'Chromium 131, 1280x800', os: 'macOS 26', result: 'pass', reason: '' },
    { id: 'T-002', target: 'ios-device', device: 'none', os: 'none', result: 'unverified', reason: 'Appium not running' },
  ],
  unverified: 1,
};

function variant(change) {
  const copy = structuredClone(OK);
  change(copy);
  return copy;
}

function recount(value, sha = SHA) {
  return withDir((dir) => {
    const file = path.join(dir, 'result.json');
    fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value));
    return run('recount', file, sha);
  });
}

test('recount accepts a result.json that has the shape and whose counts are right', () => {
  const r = recount(OK);
  assert.equal(r.code, 0);
  assert.deepEqual(r.json, { ok: true, pass: 3, fail: 0, unverified: 1, status: 'pending', problems: [] });
  // also when the file is pretty-printed
  assert.equal(recount(JSON.stringify(OK, null, 2)).code, 0);
});

test('recount names the problem in each of the bad samples and never throws', () => {
  const bad = {
    'a sha that is not 40 hex': [variant((r) => { r.sha = 'abc'; }), /sha is missing or not 40/],
    'an upper-case sha': [variant((r) => { r.sha = SHA.toUpperCase(); }), /sha is missing or not 40/],
    'a fail with no reason': [variant((r) => { r.status = 'failure'; r.screens[0].result = 'fail'; }), /screens\[0\] is fail and has no reason/],
    'no checks': [variant((r) => { delete r.checks; }), /checks is missing/],
    'no limits': [variant((r) => { delete r.limits; }), /limits is missing/],
    'screens without target, device and os': [
      variant((r) => { r.screens = [{ id: 'T-001', result: 'pass' }, { result: 'unverified' }]; }),
      /screens\[0\]\.target is missing/,
    ],
    'an unverified count that is wrong': [variant((r) => { r.unverified = 0; }), /unverified is 0 but 1 entries are unverified/],
    'a status that is wrong': [variant((r) => { r.status = 'success'; }), /status is "success" but the entries give pending/],
  };
  for (const [name, [value, pattern]] of Object.entries(bad)) {
    const r = recount(value);
    assert.equal(r.code, 3, name);
    assert.ok(r.json, `${name}: prints one JSON line, not a stack trace`);
    assert.equal(r.json.ok, false, name);
    assert.ok(r.json.problems.some((p) => pattern.test(p)), `${name}: ${JSON.stringify(r.json.problems)}`);
    assert.equal(r.stderr, '', name);
  }
});

test('recount holds a screen to id, target, device and os, and the target to the allowed words', () => {
  const r = recount(variant((x) => { x.screens = [{ id: 'T-001', result: 'pass', reason: '' }, { result: 'unverified' }]; x.unverified = 1; }));
  assert.equal(r.code, 3);
  const problems = r.json.problems.join('\n');
  for (const key of ['target', 'device', 'os']) assert.match(problems, new RegExp(`screens\\[0\\]\\.${key} is missing`));
  assert.match(problems, /screens\[1\]\.id is missing/);
  assert.match(problems, /screens\[1\] is unverified and has no reason/);
  const other = recount(variant((x) => { x.screens[0].target = 'toaster'; }));
  assert.equal(other.code, 3);
  assert.match(other.json.problems.join('\n'), /target is not one of the allowed targets/);
});

test('recount compares the sha with the second argument', () => {
  const r = recount(OK, '0000982352d1660cf2eddd0f0d45047e50ad8fef');
  assert.equal(r.code, 3);
  assert.match(r.json.problems.join('\n'), /sha is not the commit being verified/);
  assert.equal(recount(OK, 'not-a-sha').code, 3);
});

test('recount takes fail and unverified into the status, and a fail wins', () => {
  const r = recount(variant((x) => {
    x.status = 'failure';
    x.screens[0].result = 'fail';
    x.screens[0].reason = 'the heading is 2px smaller than in Figma';
  }));
  assert.equal(r.code, 0);
  assert.equal(r.json.status, 'failure');
  assert.equal(r.json.fail, 1);
  assert.equal(r.json.unverified, 1);
  const success = recount(variant((x) => {
    x.screens.pop();
    x.status = 'success';
    x.unverified = 0;
  }));
  assert.equal(success.code, 0);
  assert.equal(success.json.status, 'success');
});

test('recount refuses a file that is not JSON, not an object, empty of entries, or missing', () => {
  assert.equal(recount('{not json').code, 3);
  assert.equal(recount('[]').code, 3);
  assert.equal(recount('null').code, 3);
  const empty = recount(variant((x) => { x.checks = []; x.screens = []; x.unverified = 0; x.status = 'success'; }));
  assert.equal(empty.code, 3);
  assert.match(empty.json.problems.join('\n'), /no entry/);
  const missing = run('recount', path.join(os.tmpdir(), 'verify-tools-no-such-file.json'), SHA);
  assert.equal(missing.code, 3);
  assert.equal(missing.json.ok, false);
});

test('the tools print a usage message and exit 64 on a call they do not know', () => {
  for (const args of [[], ['splice'], ['recount', 'only-one'], ['nonsense', 'a', 'b']]) {
    const r = run(...args);
    assert.equal(r.code, 64, args.join(' '));
    assert.match(r.stderr, /usage/);
  }
});
