// SessionStart hook: in a Claude Code cloud session, make the name `gh` run forge-gh.mjs.
//
// The GitHub proxy of a cloud session refuses GraphQL, which `gh pr` and `gh issue` use, so forge
// answers those calls over REST there. This writes a small `gh` launcher into a directory of its own and
// puts that directory first on the PATH of the session's shell commands, through CLAUDE_ENV_FILE. On a
// local machine it does nothing, unless FORGE_GH_REST=1 asks for the same behaviour for a test.
//
// It runs again at a resume, a clear and a compaction, and then writes the launcher anew, since the plugin's
// path can have changed. It prints nothing on stdout, which would go into the conversation, and
// always exits 0: when it fails, `gh` stays the real one and forge stops at its own first check.
// Hook processes do not get this PATH, so forge-guard.mjs must not rely on it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PROGRAM = path.join(path.dirname(fileURLToPath(import.meta.url)), 'forge-gh.mjs');

const shellQuote = (text) => `'${text.replaceAll("'", "'\\''")}'`;

function setUp(env) {
  if (env.CLAUDE_CODE_REMOTE !== 'true' && env.FORGE_GH_REST !== '1') return;
  if (!env.CLAUDE_ENV_FILE) throw new Error('CLAUDE_ENV_FILE is not set');
  if (!fs.existsSync(PROGRAM)) throw new Error(`${PROGRAM} is missing`);

  const dir = path.join(env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache'), 'forge', 'gh-bin');
  fs.mkdirSync(dir, { recursive: true });
  // Renamed into place, so a `gh` that another session starts now never reads half a file.
  const temporary = path.join(dir, `.gh-${process.pid}`);
  fs.writeFileSync(temporary, `#!/bin/sh\nexec ${shellQuote(process.execPath)} ${shellQuote(PROGRAM)} "$@"\n`);
  fs.chmodSync(temporary, 0o755);
  fs.renameSync(temporary, path.join(dir, 'gh'));

  const line = `export PATH=${shellQuote(dir)}:"$PATH"`;
  const before = fs.existsSync(env.CLAUDE_ENV_FILE) ? fs.readFileSync(env.CLAUDE_ENV_FILE, 'utf8') : '';
  if (before.split('\n').includes(line)) return;
  fs.appendFileSync(env.CLAUDE_ENV_FILE, `${before === '' || before.endsWith('\n') ? '' : '\n'}${line}\n`);
}

try {
  setUp(process.env);
} catch (error) {
  console.error(`forge: gh was not replaced for this cloud session: ${error.message}`);
}
