// Tests for forge-gh-setup.mjs. Run with: node --test plugins/forge/hooks/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

// A plugin directory of its own, under a path with a space and a quote, with a program that prints
// its arguments, so the test does not depend on the real forge-gh.mjs.
function fixture({ program = true } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "forge gh's-"));
  const hooks = path.join(root, 'hooks');
  fs.mkdirSync(hooks);
  fs.copyFileSync(path.join(HERE, 'forge-gh-setup.mjs'), path.join(hooks, 'forge-gh-setup.mjs'));
  if (program) fs.writeFileSync(path.join(hooks, 'forge-gh.mjs'), 'console.log("forge-gh", JSON.stringify(process.argv.slice(2)));\n');
  const envFile = path.join(root, 'env.sh');
  const cache = path.join(root, 'cache');
  const run = (env) => spawnSync(process.execPath, [path.join(hooks, 'forge-gh-setup.mjs')], {
    env: { PATH: process.env.PATH, HOME: root, XDG_CACHE_HOME: cache, CLAUDE_ENV_FILE: envFile, ...env },
    input: '{"hook_event_name":"SessionStart","source":"startup"}',
    encoding: 'utf8',
  });
  const envText = () => (fs.existsSync(envFile) ? fs.readFileSync(envFile, 'utf8') : '');
  return { root, envFile, cache, run, envText };
}

test('on a local machine it changes nothing', (t) => {
  const f = fixture();
  t.after(() => fs.rmSync(f.root, { recursive: true }));
  for (const env of [{}, { CLAUDE_CODE_REMOTE: 'false' }, { FORGE_GH_REST: '0' }]) {
    const result = f.run(env);
    assert.equal(result.status, 0);
    assert.equal(result.stdout + result.stderr, '');
  }
  assert.equal(f.envText(), '');
  assert.equal(fs.existsSync(f.cache), false);
});

for (const env of [{ CLAUDE_CODE_REMOTE: 'true' }, { FORGE_GH_REST: '1' }]) {
  test(`with ${Object.keys(env)[0]} the name gh runs forge's program, arguments intact`, (t) => {
    const f = fixture();
    t.after(() => fs.rmSync(f.root, { recursive: true }));
    const result = f.run(env);
    assert.equal(result.status, 0);
    assert.equal(result.stdout, '', 'stdout of a SessionStart hook goes into the conversation');
    const shell = spawnSync('sh', ['-c', '. "$ENV_FILE"; gh pr view "a b" \'$x\''], {
      env: { PATH: process.env.PATH, ENV_FILE: f.envFile }, encoding: 'utf8',
    });
    assert.equal(shell.stdout, 'forge-gh ["pr","view","a b","$x"]\n', shell.stderr);
  });
}

test('a second start (a resume or a compaction) does not add the directory twice', (t) => {
  const f = fixture();
  t.after(() => fs.rmSync(f.root, { recursive: true }));
  f.run({ CLAUDE_CODE_REMOTE: 'true' });
  const first = f.envText();
  assert.equal(f.run({ CLAUDE_CODE_REMOTE: 'true' }).status, 0);
  assert.equal(f.envText(), first);
});

test('an env file whose last line has no newline keeps that line', (t) => {
  const f = fixture();
  t.after(() => fs.rmSync(f.root, { recursive: true }));
  fs.writeFileSync(f.envFile, 'export OTHER=1');
  f.run({ CLAUDE_CODE_REMOTE: 'true' });
  assert.match(f.envText(), /^export OTHER=1\nexport PATH=/);
});

test('when it cannot work it leaves gh alone, says why on stderr and does not fail the session', (t) => {
  const f = fixture({ program: false });
  const g = fixture();
  t.after(() => { for (const x of [f, g]) fs.rmSync(x.root, { recursive: true }); });
  const missing = f.run({ CLAUDE_CODE_REMOTE: 'true' });
  assert.equal(missing.status, 0);
  assert.match(missing.stderr, /forge-gh\.mjs/);
  assert.equal(f.envText(), '');
  const noFile = g.run({ CLAUDE_CODE_REMOTE: 'true', CLAUDE_ENV_FILE: '' });
  assert.equal(noFile.status, 0);
  assert.match(noFile.stderr, /CLAUDE_ENV_FILE/);
  fs.writeFileSync(g.cache, 'a file where the directory should be');
  const blocked = g.run({ CLAUDE_CODE_REMOTE: 'true' });
  assert.equal(blocked.status, 0);
  assert.notEqual(blocked.stderr, '');
  assert.equal(g.envText(), '');
});
