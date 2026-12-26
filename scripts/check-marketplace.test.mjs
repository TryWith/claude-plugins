// Tests for check-marketplace.mjs. Run with: node --test scripts/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkMarketplace } from './check-marketplace.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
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

// claude.ai refuses a longer one, and cloud sessions get their plugins from there
test('reports a description of more than 500 characters, and takes one of 500', () => {
  const describe = (text) => makeRepo((r) => {
    for (const m of ['.claude-plugin', '.codex-plugin', '.cursor-plugin']) editJson(r, `plugins/demo/${m}/plugin.json`, (j) => { j.description = text; });
    for (const c of ['.claude-plugin', '.cursor-plugin']) editJson(r, `${c}/marketplace.json`, (j) => { j.plugins[0].description = text; });
  });
  assertReports(describe('x'.repeat(501)), 'demo', '501 characters');
  assert.deepEqual(checkMarketplace(describe('x'.repeat(500))), []);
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
