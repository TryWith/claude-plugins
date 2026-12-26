#!/usr/bin/env node
// Checks that the marketplace's catalogs agree with each other and with the
// plugins they list. Each AI agent reads its own catalog and its own manifest
// in each plugin, and all of them are written by hand, so a plugin added to one
// catalog and forgotten in another, or a version bumped in one manifest only,
// would ship without any agent reporting an error. This catches that.
//
// Usage: node scripts/check-marketplace.mjs [repo-root]   (default: this file's parent directory)
//
// It fails when any of these does not hold:
//   1. every catalog is named trywith-dev and lists the same plugins
//   2. each plugin's source is the same directory in every catalog, exists, and
//      holds one manifest per agent
//   3. a plugin's manifests agree on name, version, description, license,
//      author, repository and keywords; the license is Apache-2.0; and the
//      Codex and Cursor manifests point at ./skills/
//   7. every directory under plugins/ is listed in the catalogs
//   4. a catalog entry's description, where it has one, is the plugin's
//   5. every skills/<dir>/ holds a SKILL.md whose frontmatter has a
//      description and a name equal to <dir>
//   6. Cursor catalog entries carry only name, source and description
//
// To support another agent, add its catalog to CATALOGS and its manifest to
// MANIFESTS; nothing else here names an agent.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MARKETPLACE_NAME = 'trywith-dev';
const LICENSE = 'Apache-2.0';
// The limit that the plugin upload of claude.ai states (2026-12-26). `claude plugin validate` does not check it.
const MAX_DESCRIPTION = 500;
const CATALOGS = [
  { file: '.claude-plugin/marketplace.json' },
  { file: '.agents/plugins/marketplace.json' },
  { file: '.cursor-plugin/marketplace.json', entryKeys: ['name', 'source', 'description'] },
];
const MANIFESTS = ['.claude-plugin/plugin.json', '.codex-plugin/plugin.json', '.cursor-plugin/plugin.json'];
// Manifests that must say where the skills are, and the one value they may say.
const SKILLS_PATH = { manifests: ['.codex-plugin/plugin.json', '.cursor-plugin/plugin.json'], value: './skills/' };
const SHARED_FIELDS = ['name', 'version', 'description', 'license', 'author', 'repository', 'keywords'];
const PLUGINS_DIR = 'plugins';

function sourcePath(source) {
  return typeof source === 'string' ? source : source?.path;
}

function frontmatter(text) {
  const lines = text.replace(/\r/g, '').split('\n');
  if (lines[0] !== '---') return null;
  const fields = {};
  for (const line of lines.slice(1)) {
    if (line === '---') return fields;
    const m = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    if (m) fields[m[1]] = m[2].trim().replace(/^(["'])(.*)\1$/, '$2');
  }
  return null;
}

export function checkMarketplace(root) {
  const failures = [];
  const rel = (p) => path.relative(root, p) || '.';
  const readJson = (file) => {
    try {
      return JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
    } catch (err) {
      failures.push(`${file}: ${err.code === 'ENOENT' ? 'missing' : `invalid JSON: ${err.message}`}`);
      return null;
    }
  };

  // plugin name -> { dirs: Map(absolute dir -> catalog files), description }
  const plugins = new Map();
  const catalogs = [];
  for (const catalog of CATALOGS) {
    const json = readJson(catalog.file);
    if (!json) continue;
    catalogs.push(catalog.file);
    if (json.name !== MARKETPLACE_NAME) {
      failures.push(`${catalog.file}: name is ${JSON.stringify(json.name)}, expected "${MARKETPLACE_NAME}"`);
    }
    for (const entry of Array.isArray(json.plugins) ? json.plugins : []) {
      const where = `${catalog.file}: plugin ${JSON.stringify(entry.name)}`;
      if (catalog.entryKeys) {
        for (const key of Object.keys(entry)) {
          if (!catalog.entryKeys.includes(key)) failures.push(`${where}: key "${key}" is not allowed here`);
        }
      }
      const src = sourcePath(entry.source);
      if (typeof src !== 'string') {
        failures.push(`${where}: has no source path`);
        continue;
      }
      if (!plugins.has(entry.name)) plugins.set(entry.name, { dirs: new Map(), entries: [] });
      const p = plugins.get(entry.name);
      const dir = path.resolve(root, src);
      if (!p.dirs.has(dir)) p.dirs.set(dir, []);
      p.dirs.get(dir).push(catalog.file);
      p.entries.push({ file: catalog.file, entry, where });
    }
  }

  let skills = 0;
  for (const [name, p] of plugins) {
    const listedIn = p.entries.map((e) => e.file);
    for (const file of catalogs) {
      if (!listedIn.includes(file)) failures.push(`${file}: plugin "${name}" is missing (listed in ${listedIn.join(', ')})`);
    }
    if (p.dirs.size > 1) {
      const where = [...p.dirs].map(([d, files]) => `${rel(d)} in ${files.join(', ')}`).join('; ');
      failures.push(`plugin "${name}": catalogs disagree on its source: ${where}`);
      continue;
    }
    const [dir] = p.dirs.keys();
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
      failures.push(`plugin "${name}": source ${rel(dir)} is not a directory`);
      continue;
    }

    const manifests = MANIFESTS.map((m) => ({ file: path.join(rel(dir), m), json: readJson(path.join(rel(dir), m)) }))
      .filter((m) => m.json);
    for (const field of SHARED_FIELDS) {
      const values = new Set(manifests.map((m) => JSON.stringify(m.json[field])));
      if (values.size > 1) {
        failures.push(`plugin "${name}": manifests disagree on ${field}: ` +
          manifests.map((m) => `${m.file}=${JSON.stringify(m.json[field])}`).join(', '));
      }
    }
    for (const m of manifests) {
      if (m.json.name !== name) failures.push(`${m.file}: name is ${JSON.stringify(m.json.name)}, catalogs list "${name}"`);
      if (m.json.license !== LICENSE) failures.push(`${m.file}: license is ${JSON.stringify(m.json.license)}, expected "${LICENSE}"`);
      if (SKILLS_PATH.manifests.some((s) => m.file.endsWith(s)) && m.json.skills !== SKILLS_PATH.value) {
        failures.push(`${m.file}: skills is ${JSON.stringify(m.json.skills)}, expected "${SKILLS_PATH.value}"`);
      }
    }
    const description = manifests[0]?.json.description;
    if ((description?.length ?? 0) > MAX_DESCRIPTION) {
      failures.push(`plugin "${name}": description has ${description.length} characters; claude.ai refuses a plugin over ${MAX_DESCRIPTION}`);
    }
    for (const { entry, where } of p.entries) {
      if ('description' in entry && manifests.length > 0 && entry.description !== description) {
        failures.push(`${where}: description differs from ${manifests[0].file}`);
      }
    }

    const skillsDir = path.join(dir, 'skills');
    if (!fs.existsSync(skillsDir)) continue;
    for (const d of fs.readdirSync(skillsDir, { withFileTypes: true })) {
      if (!d.isDirectory()) continue;
      const file = path.join(skillsDir, d.name, 'SKILL.md');
      if (!fs.existsSync(file)) {
        failures.push(`${rel(path.join(skillsDir, d.name))}: has no SKILL.md`);
        continue;
      }
      skills++;
      const fm = frontmatter(fs.readFileSync(file, 'utf8'));
      if (!fm) {
        failures.push(`${rel(file)}: has no frontmatter`);
        continue;
      }
      if (!fm.description) failures.push(`${rel(file)}: frontmatter has no description`);
      if (!fm.name) failures.push(`${rel(file)}: frontmatter has no name`);
      else if (fm.name !== d.name) failures.push(`${rel(file)}: name is "${fm.name}", expected the directory name "${d.name}"`);
    }
  }

  const listed = new Set([...plugins.values()].flatMap((p) => [...p.dirs.keys()]));
  const pluginsDir = path.join(root, PLUGINS_DIR);
  if (fs.existsSync(pluginsDir)) {
    for (const d of fs.readdirSync(pluginsDir, { withFileTypes: true })) {
      const dir = path.join(pluginsDir, d.name);
      if (d.isDirectory() && !listed.has(dir)) failures.push(`${rel(dir)}: is in no catalog`);
    }
  }

  if (plugins.size === 0 && catalogs.length > 0) failures.push('no catalog lists any plugin');
  checkMarketplace.counts = { plugins: plugins.size, skills };
  return failures;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
  const failures = checkMarketplace(root);
  if (failures.length > 0) {
    for (const f of failures) console.error(f);
    process.exit(1);
  }
  const { plugins, skills } = checkMarketplace.counts;
  console.log(`check-marketplace: ${plugins} plugin(s), ${skills} skill(s) OK`);
}
