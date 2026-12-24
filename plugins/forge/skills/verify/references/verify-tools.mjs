// verify-tools: the two machine checks that /forge:verify runs instead of trusting its own
// reading. It has no dependency outside the Node standard library. The skill names this file in
// SKILL.md; the commands, the shape of result.json and what to do with the answers are in
// references/4-evidence.md.
//
//   node verify-tools.mjs splice <before.md> <section.md> <out.md>
//       Writes <out.md>: the PR body in <before.md> with the verification section in <section.md>
//       put between the two markers below. Exactly one marker pair: what lies between them is
//       replaced. No marker at all: the section, wrapped in the markers, is appended. Anything else
//       (one marker without the other, more than one pair, the end before the start, a marker inside
//       the section, an output path that is one of the inputs): nothing is written and the exit code
//       is 3. The output is one of the inputs when the paths resolve to the same place, when their real
//       paths are equal (a symlink), or when both exist and are the same file by inode and device (a
//       case-only alias on a case-insensitive disk). Once it is known not to be an input, an <out.md>
//       that already exists is removed before the inputs are read, so that after any refusal, a missing
//       input included, there is no output at all, and never an old one. After it writes, it reads
//       both files back from disk and checks that the bytes before the start marker and after the
//       end marker (or, for an append, the whole old body) are identical to <before.md>'s, line
//       endings included; if not, it removes the output and exits 3.
//
//   node verify-tools.mjs recount <result.json> <sha>
//       Reads result.json and checks it against the shape of 4.2 in references/4-evidence.md: the sha is the 40-hex
//       commit given as the second argument, the keys and fields are there, every `fail` and
//       `unverified` has a reason, a check name and a screen (id, target) pair occur once (compared
//       trimmed and in lower case, so `Lint ` repeats `lint`), a screen with the target `none` is
//       not a `pass`, and `unverified` and `status` agree with the entries. It never throws on a
//       missing key: it prints ok:false and the problems, and exits 3.
//
// Both print one JSON line on stdout. Exit codes: 0 ok, 3 refused or not ok (a file that cannot be
// read or written is a refusal too), 64 usage error. Any other code, or no JSON line on stdout
// whatever the code, means the script did not run as it should (node missing, a wrong path, a crash):
// treat it as a refusal.
//
// The two functions are exported for verify-tools.test.mjs. They return {code, json} and take the
// file functions as a last argument (the real `fs` by default), so that a test can corrupt a write.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The two markers of the verification section of the PR body. READ BY /forge:verify (to find its own
// section again) and put into the body, as an empty pair, by /forge:finalize. Never translate them.
const START = '<!-- forge:verify:start -->';
const END = '<!-- forge:verify:end -->';
const SHA_40 = /^[0-9a-f]{40}$/;
const RESULTS = new Set(['pass', 'fail', 'unverified']);
const TARGETS = new Set(['web', 'ios-simulator', 'android-emulator', 'android-device', 'ios-device', 'automated', 'none']);

function positions(buffer, mark) {
  const needle = Buffer.from(mark, 'utf8');
  const found = [];
  let at = buffer.indexOf(needle);
  while (at !== -1) {
    found.push(at);
    at = buffer.indexOf(needle, at + 1);
  }
  return found;
}

// GitHub refuses a PR body of 65,536 characters; stay well under it (bytes are never fewer than characters).
const MAX_BODY_BYTES = 65000;

// True when the output path names the same file as an input: the same resolved path, the same real
// path (a symlink on either side, or in the output's parent directory), or, when both exist, the same
// inode on the same device (a case-only alias on a case-insensitive disk, a hard link).
export function samePlace(input, output, io = fs) {
  if (path.resolve(input) === path.resolve(output)) return true;
  const real = (p) => {
    try {
      return io.realpathSync(p);
    } catch {
      return null;
    }
  };
  const realOutput = real(output) ?? (() => {
    const parent = real(path.dirname(path.resolve(output)));
    return parent === null ? null : path.join(parent, path.basename(output));
  })();
  const realInput = real(input);
  if (realInput !== null && realOutput !== null && realInput === realOutput) return true;
  try {
    const a = io.statSync(input);
    const b = io.statSync(output);
    return a.ino === b.ino && a.dev === b.dev;
  } catch {
    return false;
  }
}

export function splice(beforeFile, sectionFile, outFile, io = fs) {
  const refuse = (reason) => ({ code: 3, json: { ok: false, reason } });
  if (samePlace(beforeFile, outFile, io) || samePlace(sectionFile, outFile, io)) return refuse('the output path is one of the input files');
  // An output from an earlier call must not survive a refusal, including a refusal because an input
  // cannot be read: remove it before reading anything.
  io.rmSync(outFile, { force: true });
  const before = io.readFileSync(beforeFile);
  const sectionText = io.readFileSync(sectionFile, 'utf8');

  if (sectionText.includes(START) || sectionText.includes(END)) return refuse('the section holds a marker');
  const starts = positions(before, START);
  const ends = positions(before, END);
  const eol = before.includes(Buffer.from('\r\n')) ? '\r\n' : '\n';
  const section = sectionText.replace(/\r\n/g, '\n').replace(/\n+$/, '').replace(/\n/g, eol);
  const block = Buffer.from(`${START}${eol}${section}${eol}${END}`, 'utf8');

  let result;
  let mode;
  if (starts.length === 1 && ends.length === 1 && starts[0] < ends[0]) {
    mode = 'replace';
    result = Buffer.concat([before.subarray(0, starts[0]), block, before.subarray(ends[0] + Buffer.byteLength(END))]);
  } else if (starts.length === 0 && ends.length === 0) {
    mode = 'append';
    const eolBytes = Buffer.from(eol, 'utf8');
    const endsWithEol = before.length >= eolBytes.length && before.subarray(before.length - eolBytes.length).equals(eolBytes);
    const gap = before.length === 0 ? '' : endsWithEol ? eol : eol + eol;
    result = Buffer.concat([before, Buffer.from(gap, 'utf8'), block, eolBytes]);
  } else {
    return refuse(`markers: ${starts.length} start, ${ends.length} end, or the end is before the start`);
  }
  if (result.length > MAX_BODY_BYTES) return refuse(`the new body is ${result.length} bytes, over ${MAX_BODY_BYTES}`);

  io.writeFileSync(outFile, result);

  // The check, done on what is on disk and not on what was built: read both files again, find the
  // markers in the output, and compare the bytes outside them with the old body.
  const written = io.readFileSync(outFile);
  const old = io.readFileSync(beforeFile);
  if (!outsideIntact(old, written, mode)) {
    io.rmSync(outFile, { force: true });
    return refuse('the bytes outside the markers differ from the old body, so the output was removed');
  }
  return { code: 0, json: { ok: true, mode, bytes: written.length } };
}

// True when `written` holds exactly one marker pair, start first, and the bytes outside it are the
// old body's: before the start marker and after the end marker for a replace; for an append, all of
// the old body first, and nothing but line endings around the pair.
export function outsideIntact(old, written, mode) {
  const ws = positions(written, START);
  const we = positions(written, END);
  if (!(ws.length === 1 && we.length === 1 && ws[0] < we[0])) return false;
  if (mode === 'replace') {
    const os = positions(old, START);
    const oe = positions(old, END);
    if (os.length !== 1 || oe.length !== 1) return false;
    return (
      written.subarray(0, ws[0]).equals(old.subarray(0, os[0])) &&
      written.subarray(we[0] + Buffer.byteLength(END)).equals(old.subarray(oe[0] + Buffer.byteLength(END)))
    );
  }
  // An append: the old body, then only line endings, then the pair, then one line ending.
  const lineEndings = /^(\r?\n)*$/;
  return (
    written.subarray(0, old.length).equals(old) &&
    lineEndings.test(written.subarray(old.length, ws[0]).toString('latin1')) &&
    /^\r?\n$/.test(written.subarray(we[0] + Buffer.byteLength(END)).toString('latin1'))
  );
}

export function recount(resultFile, sha, io = fs) {
  const problems = [];
  const done = (json) => ({ code: json.ok ? 0 : 3, json });
  let r;
  try {
    r = JSON.parse(io.readFileSync(resultFile, 'utf8'));
  } catch (error) {
    return done({ ok: false, problems: [`result.json cannot be read as JSON: ${error.message}`] });
  }
  const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
  const text = (x) => typeof x === 'string';
  const filled = (x) => text(x) && x.trim() !== '';
  if (!isObject(r)) return done({ ok: false, problems: ['result.json is not an object'] });

  if (!SHA_40.test(sha ?? '')) problems.push('the sha argument is not 40 lowercase hex characters');
  if (!text(r.sha) || !SHA_40.test(r.sha)) problems.push('sha is missing or not 40 lowercase hex characters');
  else if (r.sha !== sha) problems.push('sha is not the commit being verified');
  if (!Array.isArray(r.limits) || !r.limits.every(text)) problems.push('limits is missing or not an array of strings');
  const checks = Array.isArray(r.checks) ? r.checks : (problems.push('checks is missing or not an array'), []);
  const screens = Array.isArray(r.screens) ? r.screens : (problems.push('screens is missing or not an array'), []);

  const entries = [];
  const seen = new Set();
  const entry = (kind, i, e, fields) => {
    const where = `${kind}[${i}]`;
    if (!isObject(e)) return problems.push(`${where} is not an object`);
    for (const f of fields) if (!filled(e[f])) problems.push(`${where}.${f} is missing or empty`);
    if (!text(e.reason)) problems.push(`${where}.reason is missing`);
    if (!RESULTS.has(e.result)) problems.push(`${where}.result is not pass, fail or unverified`);
    else if (e.result !== 'pass' && !filled(e.reason)) problems.push(`${where} is ${e.result} and has no reason`);
    if (kind === 'checks' && !text(e.run)) problems.push(`${where}.run is missing`);
    if (kind === 'screens' && filled(e.target) && !TARGETS.has(e.target)) problems.push(`${where}.target is not one of the allowed targets`);
    if (kind === 'screens' && e.target === 'none' && e.result === 'pass') problems.push(`${where} has the target none and cannot be a pass`);
    // A check name occurs once, and a screen id once for each target: result.json has one entry for
    // each, and a repeat would let a pass hide a fail.
    // Compared trimmed and in lower case, so that `Lint ` cannot stand next to `lint`.
    const fold = (x) => x.trim().toLowerCase();
    const label = kind === 'checks' ? (filled(e.name) ? `check ${e.name}` : null) : filled(e.id) && filled(e.target) ? `screen ${e.id} on ${e.target}` : null;
    if (label !== null) {
      const key = kind === 'checks' ? `check\u0000${fold(e.name)}` : `screen\u0000${fold(e.id)}\u0000${fold(e.target)}`;
      if (seen.has(key)) problems.push(`${where} repeats an earlier entry: ${label}`);
      seen.add(key);
    }
    entries.push(e);
  };
  checks.forEach((e, i) => entry('checks', i, e, ['name']));
  screens.forEach((e, i) => entry('screens', i, e, ['id', 'target', 'device', 'os']));

  const n = (word) => entries.filter((e) => e.result === word).length;
  const status = n('fail') > 0 ? 'failure' : n('unverified') > 0 ? 'pending' : 'success';
  if (entries.length === 0) problems.push('there is no entry in checks or screens');
  if (r.status !== status) problems.push(`status is ${JSON.stringify(r.status)} but the entries give ${status}`);
  if (r.unverified !== n('unverified')) problems.push(`unverified is ${JSON.stringify(r.unverified)} but ${n('unverified')} entries are unverified`);

  return done({ ok: problems.length === 0, pass: n('pass'), fail: n('fail'), unverified: n('unverified'), status, problems: problems.slice(0, 20) });
}

// A file that cannot be read or written is a refusal too (exit 3 and a reason), never a stack trace.
function call(run) {
  let result;
  try {
    result = run();
  } catch (error) {
    result = { code: 3, json: { ok: false, reason: `cannot read or write a file: ${error.code ?? error.message}` } };
  }
  process.stdout.write(`${JSON.stringify(result.json)}\n`);
  process.exitCode = result.code;
}

function isMain() {
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) {
  const [command, ...args] = process.argv.slice(2);
  if (command === 'splice' && args.length === 3) call(() => splice(...args));
  else if (command === 'recount' && args.length === 2) call(() => recount(...args));
  else {
    process.stderr.write('usage: node verify-tools.mjs splice <before.md> <section.md> <out.md>\n       node verify-tools.mjs recount <result.json> <sha>\n');
    process.exitCode = 64;
  }
}
