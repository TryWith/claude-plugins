// Checks the shell blocks written in forge's own commands and skills against the merge gate.
// Run with: node --test plugins/forge/hooks/
//
// The PreToolUse hook in forge-guard.mjs refuses a merge candidate while a forge run is active:
// any command with a `gh` word and a `merge` word (and a few other shapes, see isMergeCommand).
// The check reads the raw text, so a comment that says "merge" in a block that calls `gh` makes the
// whole command a candidate and the hook refuses it, although no merge is meant. A skill author
// cannot see that by reading the block. This test finds it: it takes every fenced bash/sh block
// from plugins/forge/commands/*.md and plugins/forge/skills/**/*.md and asserts that
// isMergeCommand(block) is false.
//
// A block that really is meant to merge goes in INTENDED_MERGE, keyed `<path>:<line>`, where the
// path is relative to the repository root and the line is the one with the opening fence. No
// forge skill merges, so the list is empty today. An entry must stay a candidate: when it stops
// being one (the block was reworded, moved or deleted) the test fails until the entry is removed,
// so the lists cannot grow stale.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMergeCommand } from './forge-guard.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..', '..', '..');
const PLUGIN_DIR = path.join(REPO_ROOT, 'plugins', 'forge');

// Blocks that intend a merge. None today.
const INTENDED_MERGE = new Set([]);

// Blocks that are candidates today by accident and are not allowed to stay that way.
// plugins/forge/commands/watch.md:22 is the Initialization block: a comment in it contains
// "Ready to merge". Task 9 of the forge develop plan moves watch.md to skills/watch/ and rewords
// that comment; the task removes this entry. Do not add anything else here: reword the block.
const KNOWN_UNTIL_TASK_9 = new Set(['plugins/forge/commands/watch.md:22']);

const SHELL_LANGUAGES = new Set(['bash', 'sh', 'zsh', 'shell']);

// Every fenced code block whose language is a shell, as { line, text }. `line` is the 1-based line
// of the opening fence. The fence may be indented (a block inside a list item), use backticks or
// tildes, and be longer than three characters; it closes on a fence of the same character that is
// at least as long and has nothing after it. A shell block inside a fence of another language is
// part of that block, not a block of its own.
function extractShellBlocks(markdown) {
  const lines = markdown.split(/\r?\n/);
  const blocks = [];
  let open = null;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (open === null) {
      const m = /^\s*(`{3,}|~{3,})\s*(.*)$/.exec(line);
      if (m === null) continue;
      // A backtick fence's info string cannot contain a backtick: "```x```" is inline code.
      if (m[1][0] === '`' && m[2].includes('`')) continue;
      open = { char: m[1][0], size: m[1].length, language: m[2].trim().split(/\s+/)[0].toLowerCase(), line: i + 1, body: [] };
    } else {
      const m = /^\s*(`{3,}|~{3,})\s*$/.exec(line);
      if (m !== null && m[1][0] === open.char && m[1].length >= open.size) {
        if (SHELL_LANGUAGES.has(open.language)) blocks.push({ line: open.line, text: open.body.join('\n') });
        open = null;
      } else {
        open.body.push(line);
      }
    }
  }
  return blocks;
}

function markdownFilesUnder(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...markdownFilesUnder(full));
    else if (entry.isFile() && entry.name.endsWith('.md')) files.push(full);
  }
  return files;
}

// Every shell block in the plugin's commands and skills, as { key, text } with key `<path>:<line>`.
function allBlocks() {
  const files = [];
  for (const sub of ['commands', 'skills']) {
    const dir = path.join(PLUGIN_DIR, sub);
    if (fs.existsSync(dir)) files.push(...markdownFilesUnder(dir));
  }
  files.sort();
  const found = [];
  for (const file of files) {
    const rel = path.relative(REPO_ROOT, file).split(path.sep).join('/');
    for (const block of extractShellBlocks(fs.readFileSync(file, 'utf8'))) {
      found.push({ key: `${rel}:${block.line}`, text: block.text });
    }
  }
  return found;
}

test('extractShellBlocks finds bash and sh blocks, indented or not, and skips other languages', () => {
  const md = [
    'intro',
    '```bash',
    'gh pr view 1',
    '```',
    'text',
    '  ```sh',
    '  echo hi',
    '  ```',
    '````markdown',
    '```bash',
    'gh pr merge 1',
    '```',
    '````',
    '```json',
    '{}',
    '```',
    '~~~bash title="x"',
    'ls',
    '~~~',
    'inline ```bash not a fence``` here',
  ].join('\n');
  const blocks = extractShellBlocks(md);
  assert.deepEqual(
    blocks.map((b) => [b.line, b.text]),
    [
      [2, 'gh pr view 1'],
      [6, '  echo hi'],
      [17, 'ls'],
    ],
  );
});

test('extractShellBlocks reads an unterminated block as no block', () => {
  assert.deepEqual(extractShellBlocks('```bash\ngh pr merge 1\n'), []);
});

test('the scan reaches the plugin files', () => {
  // A scan that silently finds nothing would pass everything below. The plugin has shell blocks
  // in both places, so finding none means the extractor or the paths are wrong.
  const keys = allBlocks().map((b) => b.key);
  assert.ok(keys.some((k) => k.startsWith('plugins/forge/commands/')), 'no shell block found under commands/');
  assert.ok(keys.some((k) => k.startsWith('plugins/forge/skills/')), 'no shell block found under skills/');
});

test('no shell block in a forge command or skill is a merge candidate', () => {
  const offenders = allBlocks()
    .filter((b) => !INTENDED_MERGE.has(b.key) && !KNOWN_UNTIL_TASK_9.has(b.key))
    .filter((b) => isMergeCommand(b.text))
    .map((b) => b.key);
  assert.deepEqual(
    offenders,
    [],
    `These blocks are merge candidates, so the PreToolUse hook would refuse them while a forge run is active. ` +
      `Reword them (a comment that says "merge" next to a gh call is enough; put such text in a --body-file, or in a ` +
      `block with no gh word), or, for a block that is meant to merge, add it to INTENDED_MERGE.`,
  );
});

for (const [name, list] of [
  ['INTENDED_MERGE', INTENDED_MERGE],
  ['KNOWN_UNTIL_TASK_9', KNOWN_UNTIL_TASK_9],
]) {
  test(`every ${name} entry is still a merge candidate`, () => {
    const byKey = new Map(allBlocks().map((b) => [b.key, b.text]));
    const stale = [];
    for (const key of list) {
      if (!byKey.has(key)) stale.push(`${key} (no shell block starts there any more)`);
      else if (!isMergeCommand(byKey.get(key))) stale.push(`${key} (no longer a merge candidate)`);
    }
    assert.deepEqual(stale, [], `Remove these entries from ${name}: the blocks they name are gone or fixed.`);
  });
}
