// Tests for check-marketplace.mjs. Run with: node --test scripts/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkMarketplace } from './check-marketplace.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = fileURLToPath(new URL('./check-marketplace.mjs', import.meta.url));
const DESC = 'A plugin.';

function write(root, rel, content) {
  const file = path.join(root, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content, null, 2));
}

function readJson(root, rel) {
  return JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
}

function editJson(root, rel, fn) {
  const json = readJson(root, rel);
  fn(json);
  write(root, rel, json);
}

// A minimal consistent marketplace with one plugin, "demo", holding one skill.
function makeRepo(mutate) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'check-marketplace-'));
  const manifest = { name: 'demo', version: '1.0.0', description: DESC, license: 'Apache-2.0' };
  write(root, '.claude-plugin/marketplace.json', {
    name: 'trywith-dev', plugins: [{ name: 'demo', source: './plugins/demo', description: DESC }],
  });
  write(root, '.agents/plugins/marketplace.json', {
    name: 'trywith-dev',
    plugins: [{ name: 'demo', source: { source: 'local', path: './plugins/demo' }, category: 'Developer Tools' }],
  });
  write(root, '.cursor-plugin/marketplace.json', {
    name: 'trywith-dev', plugins: [{ name: 'demo', source: 'plugins/demo', description: DESC }],
  });
  write(root, 'plugins/demo/.claude-plugin/plugin.json', manifest);
  write(root, 'plugins/demo/.codex-plugin/plugin.json', { ...manifest, skills: './skills/' });
  write(root, 'plugins/demo/.cursor-plugin/plugin.json', { ...manifest, skills: './skills/' });
  write(root, 'plugins/demo/skills/hello/SKILL.md', '---\nname: hello\ndescription: Says hello.\n---\n\nBody.\n');
  if (mutate) mutate(root);
  return root;
}

function assertReports(root, ...words) {
  const failures = checkMarketplace(root);
  assert.ok(
    failures.some((line) => words.every((w) => line.includes(w))),
    `expected a failure line containing ${JSON.stringify(words)}, got:\n${failures.join('\n') || '(none)'}`,
  );
}

// Runs the script as a command, as a developer and the CI do.
function runScript(root) {
  const { stdout, stderr, status } = spawnSync(process.execPath, [script, root], { encoding: 'utf8' });
  return { stdout, stderr, status };
}

// Edits the version of demo in all three manifests, so that they still agree.
function editVersions(root, fn) {
  for (const agent of ['claude', 'codex', 'cursor']) editJson(root, `plugins/demo/.${agent}-plugin/plugin.json`, fn);
}

test('passes on a consistent repo', () => assert.deepEqual(checkMarketplace(makeRepo()), []));
test('passes on this repository', () => assert.deepEqual(checkMarketplace(repoRoot), []));

// Rule 1: the same plugins in every catalog, and every catalog named trywith-dev
test('reports a plugin missing from one catalog', () => {
  const root = makeRepo((r) => editJson(r, '.cursor-plugin/marketplace.json', (j) => { j.plugins = []; }));
  assertReports(root, 'demo', '.cursor-plugin/marketplace.json');
});
test('reports a catalog whose name is not trywith-dev', () => {
  const root = makeRepo((r) => editJson(r, '.agents/plugins/marketplace.json', (j) => { j.name = 'trywith'; }));
  assertReports(root, '.agents/plugins/marketplace.json', 'trywith-dev');
});

// Rule 2: sources exist, agree, and hold all three manifests
test('reports a source that does not exist', () => {
  const root = makeRepo((r) => {
    for (const rel of ['.claude-plugin/marketplace.json', '.cursor-plugin/marketplace.json']) {
      editJson(r, rel, (j) => { j.plugins[0].source = './plugins/missing'; });
    }
    editJson(r, '.agents/plugins/marketplace.json', (j) => { j.plugins[0].source.path = './plugins/missing'; });
  });
  assertReports(root, 'plugins/missing');
});
test('reports a plugin directory missing one of its three manifests', () => {
  const root = makeRepo((r) => fs.rmSync(path.join(r, 'plugins/demo/.codex-plugin'), { recursive: true }));
  assertReports(root, '.codex-plugin/plugin.json');
});
test('treats ./x and x as the same source', () => {
  const root = makeRepo((r) => editJson(r, '.claude-plugin/marketplace.json', (j) => { j.plugins[0].source = 'plugins/demo'; }));
  assert.deepEqual(checkMarketplace(root), []);
});
test('reports catalogs whose sources disagree', () => {
  const root = makeRepo((r) => {
    fs.cpSync(path.join(r, 'plugins/demo'), path.join(r, 'plugins/other'), { recursive: true });
    editJson(r, '.cursor-plugin/marketplace.json', (j) => { j.plugins[0].source = 'plugins/other'; });
  });
  assertReports(root, 'demo', 'source');
});

test('reports a plugin directory listed in no catalog', () => {
  const root = makeRepo((r) => fs.cpSync(path.join(r, 'plugins/demo'), path.join(r, 'plugins/orphan'), { recursive: true }));
  assertReports(root, 'plugins/orphan');
});

// Rule 3: the three manifests agree, and the license is Apache-2.0
test('reports manifests that disagree on repository, author or keywords', () => {
  for (const [field, value] of [['repository', 'https://x'], ['author', { name: 'Z' }], ['keywords', ['x']]]) {
    const root = makeRepo((r) => editJson(r, 'plugins/demo/.codex-plugin/plugin.json', (j) => { j[field] = value; }));
    assertReports(root, field);
  }
});
test('reports a Codex or Cursor manifest whose skills path is not ./skills/', () => {
  const root = makeRepo((r) => editJson(r, 'plugins/demo/.cursor-plugin/plugin.json', (j) => { j.skills = './skillz/'; }));
  assertReports(root, '.cursor-plugin/plugin.json', 'skills');
});
test('reports manifests that disagree on version', () => {
  const root = makeRepo((r) => editJson(r, 'plugins/demo/.cursor-plugin/plugin.json', (j) => { j.version = '1.0.1'; }));
  assertReports(root, 'version');
});
test('reports a license other than Apache-2.0', () => {
  const root = makeRepo((r) => {
    for (const host of ['claude', 'codex', 'cursor']) {
      editJson(r, `plugins/demo/.${host}-plugin/plugin.json`, (j) => { j.license = 'MIT'; });
    }
  });
  assertReports(root, 'Apache-2.0');
});

// Rule 4: a catalog entry's description is the plugin's description
test('reports a catalog description that differs from plugin.json', () => {
  const root = makeRepo((r) => editJson(r, '.claude-plugin/marketplace.json', (j) => { j.plugins[0].description = 'Other.'; }));
  assertReports(root, '.claude-plugin/marketplace.json', 'description');
});

// Rule 5: every skill has a SKILL.md whose name is its directory name
test('reports a SKILL.md without name', () => {
  const root = makeRepo((r) => write(r, 'plugins/demo/skills/hello/SKILL.md', '---\ndescription: Says hello.\n---\n'));
  assertReports(root, 'skills/hello/SKILL.md', 'name');
});
test('reports a SKILL.md whose name differs from its directory', () => {
  const root = makeRepo((r) => write(r, 'plugins/demo/skills/hello/SKILL.md', '---\nname: hi\ndescription: Says hello.\n---\n'));
  assertReports(root, 'skills/hello/SKILL.md', 'hi');
});
test('reads quoted values and CRLF frontmatter', () => {
  const root = makeRepo((r) => write(r, 'plugins/demo/skills/hello/SKILL.md', '---\r\nname: "hello"\r\ndescription: \'Says hello.\'\r\n---\r\n'));
  assert.deepEqual(checkMarketplace(root), []);
});
test('reports a skill directory without SKILL.md', () => {
  const root = makeRepo((r) => fs.mkdirSync(path.join(r, 'plugins/demo/skills/empty/references'), { recursive: true }));
  assertReports(root, 'skills/empty');
});

// Rule 6: Cursor catalog entries carry only name, source and description
test('reports an extra key on a Cursor catalog entry', () => {
  const root = makeRepo((r) => editJson(r, '.cursor-plugin/marketplace.json', (j) => { j.plugins[0].category = 'x'; }));
  assertReports(root, '.cursor-plugin/marketplace.json', 'category');
});

// Broken input
test('reports unparsable JSON by file', () => {
  const root = makeRepo((r) => write(r, '.agents/plugins/marketplace.json', '{ "name": '));
  assertReports(root, '.agents/plugins/marketplace.json', 'invalid JSON');
});

// The command's output: the plugins and their versions on success, only the failures otherwise
test('TC-001: prints the plugin and its version after the summary', () => {
  assert.deepEqual(runScript(makeRepo()), {
    stdout: 'check-marketplace: 1 plugin(s), 1 skill(s) OK\n  demo 1.0.0\n', stderr: '', status: 0,
  });
});
test('TC-002: prints several plugins in the order of the Claude Code catalog', () => {
  const root = makeRepo((r) => {
    fs.cpSync(path.join(r, 'plugins/demo'), path.join(r, 'plugins/zeta'), { recursive: true });
    for (const agent of ['claude', 'codex', 'cursor']) {
      editJson(r, `plugins/zeta/.${agent}-plugin/plugin.json`, (j) => { j.name = 'zeta'; j.version = '2.1.0'; });
    }
    editJson(r, '.claude-plugin/marketplace.json', (j) => {
      j.plugins.unshift({ name: 'zeta', source: './plugins/zeta', description: DESC });
    });
    editJson(r, '.agents/plugins/marketplace.json', (j) => {
      j.plugins.push({ name: 'zeta', source: { source: 'local', path: './plugins/zeta' } });
    });
    editJson(r, '.cursor-plugin/marketplace.json', (j) => {
      j.plugins.push({ name: 'zeta', source: 'plugins/zeta', description: DESC });
    });
  });
  assert.deepEqual(runScript(root), {
    stdout: 'check-marketplace: 2 plugin(s), 2 skill(s) OK\n  zeta 2.1.0\n  demo 1.0.0\n', stderr: '', status: 0,
  });
});
test('TC-003: prints only the failure when the manifests disagree', () => {
  const root = makeRepo((r) => editJson(r, 'plugins/demo/.cursor-plugin/plugin.json', (j) => { j.version = '1.0.1'; }));
  const { stdout, stderr, status } = runScript(root);
  assert.equal(stdout, '');
  assert.match(stderr, /^plugin "demo": manifests disagree on version: [^\n]*\n$/);
  assert.equal(status, 1);
});
for (const [id, what, edit] of [
  ['TC-004', 'is missing', (j) => { delete j.version; }],
  ['TC-005', 'is empty', (j) => { j.version = ''; }],
  ['TC-011', 'is null', (j) => { j.version = null; }],
]) {
  test(`${id}: prints (no version) when the version ${what} in every manifest`, () => {
    const { stdout, status } = runScript(makeRepo((r) => editVersions(r, edit)));
    assert.equal(stdout.split('\n')[1], '  demo (no version)');
    assert.equal(status, 0);
  });
}
test('TC-006: prints only the failure when the version is missing too', () => {
  const root = makeRepo((r) => {
    editVersions(r, (j) => { delete j.version; });
    editJson(r, '.cursor-plugin/marketplace.json', (j) => { j.name = 'x'; });
  });
  assert.deepEqual(runScript(root), {
    stdout: '', stderr: '.cursor-plugin/marketplace.json: name is "x", expected "trywith-dev"\n', status: 1,
  });
});
test('TC-007: prints one line for each catalog missing from an empty directory', () => {
  assert.deepEqual(runScript(fs.mkdtempSync(path.join(os.tmpdir(), 'check-marketplace-'))), {
    stdout: '',
    stderr: '.claude-plugin/marketplace.json: missing\n.agents/plugins/marketplace.json: missing\n.cursor-plugin/marketplace.json: missing\n',
    status: 1,
  });
});
test('TC-013: prints only the failures when a plugin has none of its manifests', () => {
  const root = makeRepo((r) => {
    for (const agent of ['claude', 'codex', 'cursor']) fs.rmSync(path.join(r, `plugins/demo/.${agent}-plugin`), { recursive: true });
  });
  assert.deepEqual(runScript(root), {
    stdout: '',
    stderr: ['claude', 'codex', 'cursor'].map((agent) => `plugins/demo/.${agent}-plugin/plugin.json: missing\n`).join(''),
    status: 1,
  });
});
test('TC-010: prints a plugin that has no skills', () => {
  const root = makeRepo((r) => fs.rmSync(path.join(r, 'plugins/demo/skills'), { recursive: true }));
  assert.deepEqual(runScript(root), {
    stdout: 'check-marketplace: 1 plugin(s), 0 skill(s) OK\n  demo 1.0.0\n', stderr: '', status: 0,
  });
});
test('TC-012: starts a new list at each call', () => {
  checkMarketplace(makeRepo());
  checkMarketplace(makeRepo());
  assert.deepEqual(checkMarketplace.listed, [{ name: 'demo', version: '1.0.0' }]);
});
