// verify-tools: the two machine checks that /forge:verify runs instead of trusting its own
// reading. It has no dependency outside the Node standard library. The skill names this file in
// SKILL.md; the commands and what to do with the answers are in references/4-evidence.md.
//
//   node verify-tools.mjs splice <before.md> <section.md> <out.md>
//       Writes <out.md>: the PR body in <before.md> with the verification section in <section.md>
//       put between the two markers below. Exactly one marker pair: what lies between them is
//       replaced. No marker at all: the section, wrapped in the markers, is appended. Anything else
//       (one marker without the other, more than one pair, the end before the start, a marker inside
//       the section): nothing is written and the exit code is 3. Before it writes, it checks that the
//       bytes before the start marker and after the end marker (or, for an append, the whole old
//       body) are identical to <before.md>'s, line endings included.
//
//   node verify-tools.mjs recount <result.json> <sha>
//       Reads result.json and checks it against the shape SKILL.md defines: the sha is the 40-hex
//       commit given as the second argument, the keys and fields are there, every `fail` and
//       `unverified` has a reason, `unverified` and `status` agree with the entries. It never throws
//       on a missing key: it prints ok:false and the problems, and exits 3.
//
// Both print one JSON line on stdout. Exit codes: 0 ok, 3 refused or not ok (a file that cannot be
// read or written is a refusal too), 64 usage error. Any other code means the script did not run
// (node missing, a wrong path): treat it as refused.
import fs from 'node:fs';

// The two markers of the verification section of the PR body. READ BY /forge:verify (to find its own
// section again) and put into the body, as an empty pair, by /forge:finalize. Never translate them.
const START = '<!-- forge:verify:start -->';
const END = '<!-- forge:verify:end -->';
const SHA_40 = /^[0-9a-f]{40}$/;
const RESULTS = new Set(['pass', 'fail', 'unverified']);
const TARGETS = new Set(['web', 'ios-simulator', 'android-emulator', 'android-device', 'ios-device', 'automated', 'none']);

function out(value, code) {
  process.stdout.write(`${JSON.stringify(value)}\n`);
  process.exitCode = code;
}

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

function splice(beforeFile, sectionFile, outFile) {
  const before = fs.readFileSync(beforeFile);
  const sectionText = fs.readFileSync(sectionFile, 'utf8');
  const refuse = (reason) => out({ ok: false, reason }, 3);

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

  fs.writeFileSync(outFile, result);

  // The check, done on what is on disk and not on what was built: read both files again, find the
  // markers in the output, and compare the bytes outside them with the old body.
  const written = fs.readFileSync(outFile);
  const old = fs.readFileSync(beforeFile);
  const ws = positions(written, START);
  const we = positions(written, END);
  let intact = ws.length === 1 && we.length === 1 && ws[0] < we[0];
  if (intact && mode === 'replace') {
    const os = positions(old, START)[0];
    const oe = positions(old, END)[0] + Buffer.byteLength(END);
    const we2 = we[0] + Buffer.byteLength(END);
    intact = written.subarray(0, ws[0]).equals(old.subarray(0, os)) && written.subarray(we2).equals(old.subarray(oe));
  } else if (intact) {
    intact = written.subarray(0, old.length).equals(old);
  }
  if (!intact) {
    fs.rmSync(outFile, { force: true });
    return refuse('the bytes outside the markers differ from the old body, so the output was removed');
  }
  out({ ok: true, mode, bytes: written.length }, 0);
}

function recount(resultFile, sha) {
  const problems = [];
  let r;
  try {
    r = JSON.parse(fs.readFileSync(resultFile, 'utf8'));
  } catch (error) {
    return out({ ok: false, problems: [`result.json cannot be read as JSON: ${error.message}`] }, 3);
  }
  const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
  const text = (x) => typeof x === 'string';
  const filled = (x) => text(x) && x.trim() !== '';
  if (!isObject(r)) return out({ ok: false, problems: ['result.json is not an object'] }, 3);

  if (!SHA_40.test(sha ?? '')) problems.push('the sha argument is not 40 lowercase hex characters');
  if (!text(r.sha) || !SHA_40.test(r.sha)) problems.push('sha is missing or not 40 lowercase hex characters');
  else if (r.sha !== sha) problems.push('sha is not the commit being verified');
  if (!Array.isArray(r.limits) || !r.limits.every(text)) problems.push('limits is missing or not an array of strings');
  const checks = Array.isArray(r.checks) ? r.checks : (problems.push('checks is missing or not an array'), []);
  const screens = Array.isArray(r.screens) ? r.screens : (problems.push('screens is missing or not an array'), []);

  const entries = [];
  const entry = (kind, i, e, fields) => {
    const where = `${kind}[${i}]`;
    if (!isObject(e)) return problems.push(`${where} is not an object`);
    for (const f of fields) if (!filled(e[f])) problems.push(`${where}.${f} is missing or empty`);
    if (!text(e.reason)) problems.push(`${where}.reason is missing`);
    if (!RESULTS.has(e.result)) problems.push(`${where}.result is not pass, fail or unverified`);
    else if (e.result !== 'pass' && !filled(e.reason)) problems.push(`${where} is ${e.result} and has no reason`);
    if (kind === 'checks' && !text(e.run)) problems.push(`${where}.run is missing`);
    if (kind === 'screens' && filled(e.target) && !TARGETS.has(e.target)) problems.push(`${where}.target is not one of the allowed targets`);
    entries.push(e);
  };
  checks.forEach((e, i) => entry('checks', i, e, ['name']));
  screens.forEach((e, i) => entry('screens', i, e, ['id', 'target', 'device', 'os']));

  const n = (word) => entries.filter((e) => e.result === word).length;
  const status = n('fail') > 0 ? 'failure' : n('unverified') > 0 ? 'pending' : 'success';
  if (entries.length === 0) problems.push('there is no entry in checks or screens');
  if (r.status !== status) problems.push(`status is ${JSON.stringify(r.status)} but the entries give ${status}`);
  if (r.unverified !== n('unverified')) problems.push(`unverified is ${JSON.stringify(r.unverified)} but ${n('unverified')} entries are unverified`);

  out({ ok: problems.length === 0, pass: n('pass'), fail: n('fail'), unverified: n('unverified'), status, problems: problems.slice(0, 20) }, problems.length === 0 ? 0 : 3);
}

// A file that cannot be read or written is a refusal too (exit 3 and a reason), never a stack trace.
function guarded(run) {
  try {
    run();
  } catch (error) {
    out({ ok: false, reason: `cannot read or write a file: ${error.code ?? error.message}` }, 3);
  }
}

const [command, ...args] = process.argv.slice(2);
if (command === 'splice' && args.length === 3) guarded(() => splice(...args));
else if (command === 'recount' && args.length === 2) guarded(() => recount(...args));
else {
  process.stderr.write('usage: node verify-tools.mjs splice <before.md> <section.md> <out.md>\n       node verify-tools.mjs recount <result.json> <sha>\n');
  process.exitCode = 64;
}
