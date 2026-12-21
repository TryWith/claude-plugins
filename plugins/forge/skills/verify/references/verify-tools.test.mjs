// Tests for verify-tools.mjs, the two machine checks of /forge:verify.
// Run with: node --test plugins/forge/skills/verify/
//
// `splice` is tested mostly through the command line, as the skill calls it, on files in a temporary
// directory; the read-back check is tested through the exported function, with a file layer that
// corrupts the write, because nothing on the command line can change the file between the write and the
// read-back. The byte checks here do not reuse the script's own logic: each one finds the markers in
// the old body and the new body itself and compares the bytes outside them. `recount` is tested on
// result.json fixtures written out below, so nothing depends on a file outside this repository.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { splice as spliceWith, outsideIntact } from './verify-tools.mjs';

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

test('splice removes an output left by an earlier call, so a refusal leaves no output', () => {
  withDir((dir) => {
    const out = path.join(dir, 'after.md');
    fs.writeFileSync(path.join(dir, 'before.md'), `a\n${START}\nb\n`);
    fs.writeFileSync(path.join(dir, 'section.md'), SECTION);
    fs.writeFileSync(out, 'OLD OUTPUT FROM AN EARLIER CALL');
    const refused = run('splice', path.join(dir, 'before.md'), path.join(dir, 'section.md'), out);
    assert.equal(refused.code, 3);
    assert.ok(!fs.existsSync(out), 'the old output survived a refusal');

    // and a good call overwrites it
    fs.writeFileSync(path.join(dir, 'before.md'), 'plain');
    fs.writeFileSync(out, 'OLD OUTPUT FROM AN EARLIER CALL');
    const ok = run('splice', path.join(dir, 'before.md'), path.join(dir, 'section.md'), out);
    assert.equal(ok.code, 0);
    assert.ok(!fs.readFileSync(out, 'utf8').includes('OLD OUTPUT'));
  });
});

test('splice refuses an output path that is one of its inputs and leaves the input alone', () => {
  withDir((dir) => {
    const before = path.join(dir, 'before.md');
    const sec = path.join(dir, 'section.md');
    fs.writeFileSync(before, 'the PR body');
    fs.writeFileSync(sec, SECTION);
    for (const target of [before, sec]) {
      const r = run('splice', before, sec, target);
      assert.equal(r.code, 3);
      assert.match(r.json.reason, /input/);
    }
    assert.equal(fs.readFileSync(before, 'utf8'), 'the PR body');
    assert.equal(fs.readFileSync(sec, 'utf8'), SECTION);
  });
});

test('splice refuses an output that is an input under another name: a symlink, a symlinked directory', () => {
  withDir((dir) => {
    const before = path.join(dir, 'before.md');
    const sec = path.join(dir, 'section.md');
    fs.writeFileSync(before, 'the PR body');
    fs.writeFileSync(sec, SECTION);
    // a symlink that points at an input
    for (const target of [before, sec]) {
      const link = path.join(dir, `link-to-${path.basename(target)}`);
      fs.symlinkSync(target, link);
      const r = run('splice', before, sec, link);
      assert.equal(r.code, 3, link);
      assert.match(r.json.reason, /input/, link);
      assert.ok(fs.lstatSync(link).isSymbolicLink(), 'the link must not be removed');
    }
    // the same file reached through a symlinked directory
    fs.symlinkSync(dir, path.join(dir, 'alias-dir'));
    const viaDir = run('splice', before, sec, path.join(dir, 'alias-dir', 'before.md'));
    assert.equal(viaDir.code, 3);
    assert.match(viaDir.json.reason, /input/);
    assert.equal(fs.readFileSync(before, 'utf8'), 'the PR body');
    assert.equal(fs.readFileSync(sec, 'utf8'), SECTION);
  });
});

test('splice refuses an output that differs from an input only in case, on a case-insensitive disk', (t) => {
  withDir((dir) => {
    const before = path.join(dir, 'before.md');
    const sec = path.join(dir, 'section.md');
    fs.writeFileSync(before, 'the PR body');
    fs.writeFileSync(sec, SECTION);
    const alias = path.join(dir, 'BEFORE.MD');
    if (!fs.existsSync(alias)) {
      t.skip('this disk is case-sensitive, so BEFORE.MD is another file');
      return;
    }
    const r = run('splice', before, sec, alias);
    assert.equal(r.code, 3);
    assert.match(r.json.reason, /input/);
    assert.equal(fs.readFileSync(before, 'utf8'), 'the PR body');
  });
});

test('splice removes a stale output even when an input cannot be read', () => {
  withDir((dir) => {
    const out = path.join(dir, 'after.md');
    fs.writeFileSync(path.join(dir, 'section.md'), SECTION);
    fs.writeFileSync(out, 'OLD OUTPUT FROM AN EARLIER CALL');
    const r = run('splice', path.join(dir, 'no-such-before.md'), path.join(dir, 'section.md'), out);
    assert.equal(r.code, 3);
    assert.match(r.json.reason, /ENOENT/);
    assert.ok(!fs.existsSync(out), 'the old output survived a refusal for a missing input');
  });
});

test('splice writes the section with the body\'s line endings, whatever the section had', () => {
  withDir((dir) => {
    const block = (eol, text) => `${START}${eol}${text}${eol}${END}`;
    // a CRLF section into an LF body: the block is LF only, and trailing blank lines are dropped
    const lf = splice(dir, `top\n${START}\nold\n${END}\nbottom\n`, 'a\r\nb\r\n\r\n');
    assert.equal(lf.out.toString('utf8'), `top\n${block('\n', 'a\nb')}\nbottom\n`);
    assert.ok(!lf.out.includes(0x0d), 'a CR in an LF body');
    // an LF section into a CRLF body: the block is CRLF
    const crlf = splice(dir, `top\r\n${START}\r\nold\r\n${END}\r\nbottom\r\n`, 'a\nb\n\n');
    assert.equal(crlf.out.toString('utf8'), `top\r\n${block('\r\n', 'a\r\nb')}\r\nbottom\r\n`);
    // a section with mixed endings is made uniform, with no doubled CR
    const mixed = splice(dir, `top\r\n${START}\r\nold\r\n${END}\r\n`, 'a\r\nb\nc\r\n');
    assert.equal(mixed.out.toString('utf8'), `top\r\n${block('\r\n', 'a\r\nb\r\nc')}\r\n`);
    assert.ok(!mixed.out.toString('latin1').includes('\r\r'));
  });
});

// The read-back check, with a file layer that corrupts what was written. Nothing on the command line
// can change the file between the write and the read-back, so this goes through the exported function.
function corrupting(change) {
  return {
    readFileSync: fs.readFileSync,
    rmSync: fs.rmSync,
    realpathSync: fs.realpathSync,
    statSync: fs.statSync,
    writeFileSync(file, data) {
      fs.writeFileSync(file, change(Buffer.from(data)));
    },
  };
}

test('splice removes its output and exits 3 when the read-back finds the outside bytes changed', () => {
  const corruptions = {
    'the last byte': (b) => { b[b.length - 1] ^= 1; return b; },
    'the first byte': (b) => { b[0] ^= 1; return b; },
    'a second marker pair added': (b) => Buffer.concat([b, Buffer.from(`\n${START}\n${END}`)]),
    'the markers gone': (b) => Buffer.from(b.toString('latin1').replaceAll(START, 'x').replaceAll(END, 'y'), 'latin1'),
  };
  withDir((dir) => {
    for (const [mode, body] of [['replace', `head\n${START}\nold\n${END}\ntail\n`], ['append', 'head only\n']]) {
      for (const [name, change] of Object.entries(corruptions)) {
        const before = path.join(dir, 'before.md');
        const sec = path.join(dir, 'section.md');
        const out = path.join(dir, 'after.md');
        fs.writeFileSync(before, body);
        fs.writeFileSync(sec, SECTION);
        const r = spliceWith(before, sec, out, corrupting(change));
        assert.equal(r.code, 3, `${mode}, ${name}`);
        assert.equal(r.json.ok, false, `${mode}, ${name}`);
        assert.match(r.json.reason, /outside the markers|removed/, `${mode}, ${name}`);
        assert.ok(!fs.existsSync(out), `${mode}, ${name}: the corrupted output must be removed`);
      }
      // the same call with an honest file layer succeeds
      const before = path.join(dir, 'before.md');
      fs.writeFileSync(before, body);
      fs.writeFileSync(path.join(dir, 'section.md'), SECTION);
      assert.equal(spliceWith(before, path.join(dir, 'section.md'), path.join(dir, 'after.md')).code, 0, mode);
    }
  });
});

test('outsideIntact accepts the right output and refuses a changed prefix, a changed tail, and the wrong markers', () => {
  const old = Buffer.from(`head\n${START}\nold\n${END}\ntail\n`);
  const good = Buffer.from(`head\n${START}\nnew\n${END}\ntail\n`);
  assert.equal(outsideIntact(old, good, 'replace'), true);
  assert.equal(outsideIntact(old, Buffer.from(`heaD\n${START}\nnew\n${END}\ntail\n`), 'replace'), false);
  assert.equal(outsideIntact(old, Buffer.from(`head\n${START}\nnew\n${END}\ntaiL\n`), 'replace'), false);
  assert.equal(outsideIntact(old, Buffer.from(`head\n${START}\nnew\n${END}\ntail`), 'replace'), false);
  assert.equal(outsideIntact(old, Buffer.from(`head\n${END}\nnew\n${START}\ntail\n`), 'replace'), false);
  assert.equal(outsideIntact(old, Buffer.from('head\ntail\n'), 'replace'), false);
  assert.equal(outsideIntact(old, Buffer.from(`head\n${START}\n${END}\n${START}\n${END}\ntail\n`), 'replace'), false);
  const bare = Buffer.from('head only\n');
  assert.equal(outsideIntact(bare, Buffer.from(`head only\n\n${START}\nnew\n${END}\n`), 'append'), true);
  assert.equal(outsideIntact(bare, Buffer.from(`head onlY\n\n${START}\nnew\n${END}\n`), 'append'), false);
  assert.equal(outsideIntact(bare, Buffer.from('head only\n'), 'append'), false);
  // an append may add line endings and the pair and nothing else
  assert.equal(outsideIntact(bare, Buffer.from(`head only\n\n${START}\nnew\n${END}\nstray`), 'append'), false);
  assert.equal(outsideIntact(bare, Buffer.from(`head only\nstray${START}\nnew\n${END}\n`), 'append'), false);
  assert.equal(outsideIntact(Buffer.alloc(0), Buffer.from(`${START}\nnew\n${END}\n`), 'append'), true);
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

test('recount requires run on every check, and accepts an empty one (a check that found nothing to run)', () => {
  const r = recount(variant((x) => { delete x.checks[0].run; }));
  assert.equal(r.code, 3);
  assert.ok(r.json.problems.some((p) => /checks\[0\]\.run is missing/.test(p)), JSON.stringify(r.json.problems));
  const nonText = recount(variant((x) => { x.checks[0].run = 5; }));
  assert.equal(nonText.code, 3);
  const nothing = recount({
    sha: SHA,
    status: 'pending',
    limits: [],
    checks: [{ name: 'nothing to run', run: '', result: 'unverified', reason: 'no check could be found' }],
    screens: [],
    unverified: 1,
  });
  assert.equal(nothing.code, 0, JSON.stringify(nothing.json));
});

test('recount refuses a check name that occurs twice and a screen id that occurs twice on one target', () => {
  const dupName = recount(variant((x) => { x.checks.push({ ...x.checks[0], result: 'fail', reason: 'it failed' }); x.status = 'failure'; }));
  assert.equal(dupName.code, 3);
  assert.ok(dupName.json.problems.some((p) => /repeats an earlier entry: check lint/.test(p)), JSON.stringify(dupName.json.problems));

  const dupScreen = recount(variant((x) => { x.screens.push({ ...x.screens[0], result: 'fail', reason: 'it failed' }); x.status = 'failure'; }));
  assert.equal(dupScreen.code, 3);
  assert.ok(dupScreen.json.problems.some((p) => /repeats an earlier entry: screen T-001 on web/.test(p)), JSON.stringify(dupScreen.json.problems));

  // the same id on another target is the normal case, and passes
  const otherTarget = recount(variant((x) => { x.screens.push({ ...x.screens[0], target: 'ios-simulator', device: 'iPhone 15', os: 'iOS 17' }); }));
  assert.equal(otherTarget.code, 0, JSON.stringify(otherTarget.json));
});

test('recount compares names and ids trimmed and in lower case when it looks for repeats', () => {
  const name = recount(variant((x) => { x.checks.push({ ...x.checks[0], name: ' Lint ', result: 'fail', reason: 'it failed' }); x.status = 'failure'; }));
  assert.equal(name.code, 3);
  assert.ok(name.json.problems.some((p) => /repeats an earlier entry: check  Lint /.test(p)), JSON.stringify(name.json.problems));
  const id = recount(variant((x) => { x.screens.push({ ...x.screens[0], id: 't-001 ', result: 'fail', reason: 'it failed' }); x.status = 'failure'; }));
  assert.equal(id.code, 3);
  assert.ok(id.json.problems.some((p) => /repeats an earlier entry: screen t-001  on web/.test(p)), JSON.stringify(id.json.problems));
});

test('recount refuses a screen with the target none that passed, and accepts one that is unverified', () => {
  const pass = recount(variant((x) => { x.screens.push({ id: 'T-003', target: 'none', device: 'none', os: 'none', result: 'pass', reason: '' }); }));
  assert.equal(pass.code, 3);
  assert.ok(pass.json.problems.some((p) => /target none and cannot be a pass/.test(p)), JSON.stringify(pass.json.problems));
  const unverified = recount(variant((x) => {
    x.screens.push({ id: 'T-003', target: 'none', device: 'none', os: 'none', result: 'unverified', reason: 'no target available' });
    x.unverified = 2;
  }));
  assert.equal(unverified.code, 0, JSON.stringify(unverified.json));
});

test('the tools print a usage message and exit 64 on a call they do not know', () => {
  for (const args of [[], ['splice'], ['recount', 'only-one'], ['nonsense', 'a', 'b']]) {
    const r = run(...args);
    assert.equal(r.code, 64, args.join(' '));
    assert.match(r.stderr, /usage/);
  }
});
