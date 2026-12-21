// Checks the shell blocks written in forge's own commands and skills against the merge gate.
// Run with: node --test plugins/forge/hooks/
//
// The PreToolUse hook in forge-guard.mjs refuses a merge candidate while a forge run is active:
// any command with a `gh` word and a `merge` word (and a few other shapes, see isMergeCommand).
// The check reads the raw text, so a comment that says "merge" in a block that calls `gh` makes the
// whole command a candidate and the hook refuses it, although no merge is meant. A skill author
// cannot see that by reading the block. This test finds it: it takes every fenced bash/sh block
// from plugins/forge/skills/**/*.md (and from plugins/forge/commands/*.md, should that directory
// come back: every command has been moved into a skill, so it is gone today) and asserts that
// isMergeCommand(block) is false.
//
// A block that really is meant to merge goes in INTENDED_MERGE, named by the file (relative to the
// repository root) and the block's text (trimmed), not by a line number, so editing the lines above
// it does not break the entry. An entry covers one block: a second block with the same text in the
// same file is not covered, and fails the test. Only /forge:develop merges, and only when the person
// asks for it after approving the gate, so the list holds one block. An entry must stay a candidate:
// when no block with its text is a candidate any more (the block was reworded, moved or deleted) the
// test fails until the entry is removed, so the list cannot grow stale.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMergeCommand } from './forge-guard.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..', '..', '..');
const PLUGIN_DIR = path.join(REPO_ROOT, 'plugins', 'forge');

// Blocks that intend a merge: the one command /forge:develop runs when the person asks for a merge.
const INTENDED_MERGE = [{ file: 'plugins/forge/skills/develop/references/2-gate.md', text: 'gh pr merge <PR> --squash' }];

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

// Every shell block in the plugin's commands and skills, as { key, rel, text } with key `<path>:<line>`
// (for messages) and rel the path relative to the repository root.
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
      found.push({ key: `${rel}:${block.line}`, rel, text: block.text });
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
  // A scan that silently finds nothing would pass everything below. The plugin's commands have all
  // moved into skills, and the skills have shell blocks, so finding none means the extractor or the
  // paths are wrong.
  const keys = allBlocks().map((b) => b.key);
  assert.ok(keys.some((k) => k.startsWith('plugins/forge/skills/')), 'no shell block found under skills/');
  assert.ok(keys.some((k) => k.startsWith('plugins/forge/skills/watch/')), 'no shell block found in the watch skill');
});

// Splits the merge candidates into the ones INTENDED_MERGE covers and the rest. An entry covers one
// block; the entries that no candidate used are stale.
function classifyCandidates(blocks) {
  const entries = INTENDED_MERGE.map((e) => ({ ...e, used: false }));
  const offenders = [];
  for (const b of blocks) {
    if (!isMergeCommand(b.text)) continue;
    const entry = entries.find((e) => !e.used && e.file === b.rel && e.text === b.text.trim());
    if (entry) entry.used = true;
    else offenders.push(b.key);
  }
  return { offenders, stale: entries.filter((e) => !e.used).map((e) => `${e.file}: ${e.text}`) };
}

test('no shell block in a forge command or skill is a merge candidate', () => {
  const { offenders } = classifyCandidates(allBlocks());
  assert.deepEqual(
    offenders,
    [],
    `These blocks are merge candidates, so the PreToolUse hook would refuse them while a forge run is active. ` +
      `Reword them (a comment that says "merge" next to a gh call is enough; put such text in a --body-file, or in a ` +
      `block with no gh word), or, for a block that is meant to merge, add it to INTENDED_MERGE.`,
  );
});

test('every INTENDED_MERGE entry is still a merge candidate', () => {
  const { stale } = classifyCandidates(allBlocks());
  assert.deepEqual(stale, [], 'Remove these entries from INTENDED_MERGE: the blocks they name are gone or fixed.');
});
