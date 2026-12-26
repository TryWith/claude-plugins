// Checks every `gh` command written in forge's skills against forge-gh.mjs, the gh of a cloud session.
// Run with: node --test plugins/forge/hooks/
//
// A skill that starts to use a subcommand, a flag, a --json field or a GraphQL document that forge-gh.mjs does not know works on a
// local machine and stops in the cloud. This test reads the fenced shell blocks and the inline code of plugins/forge/skills/**/*.md and
// fails there and then: teach forge-gh.mjs the new part (and compare-gh.mjs, when it is a read), or, for a command that the
// proxy lets through as it is, add it to HANDED_ON.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { classify, problemWith } from './forge-gh.mjs';

const SKILLS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'skills');

// Tried in a cloud session: these use REST. `gh api` with a REST path is always handed on.
const HANDED_ON = new Set(['run list', 'run view', 'pr diff']);
// Named in the text, not run by a skill: what a person runs on their own machine, or what a skill says never to run.
const ONLY_NAMED = new Set(['auth login', 'repo set-default', 'pr review']);
// Written on purpose although the cloud refuses it: the skill asks `--help` first.
const REFUSED_ON_PURPOSE = [/^pr edit .*--attach\b/];

// The words of the gh commands in `text`, by the shell's rules for quotes, comments and separators. A <placeholder> becomes 5.
function ghCommands(text) {
  const source = text.replace(/<[A-Za-z][^<>\n]*>/g, '5').replace(/\\\r?\n/g, ' ');
  const commands = [];
  let words = [];
  let word = null;
  const endWord = () => {
    if (word !== null) words.push(word);
    word = null;
  };
  const end = () => {
    endWord();
    const at = words.findIndex((w) => /^(?:.*\$\()?gh$/.test(w));
    if (at >= 0) commands.push(words.slice(at + 1));
    words = [];
  };
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === "'" || c === '"') {
      let j = i + 1;
      while (j < source.length && source[j] !== c) j += c === '"' && source[j] === '\\' ? 2 : 1;
      const inner = source.slice(i + 1, j);
      if (c === '"' && inner.includes('$(')) commands.push(...ghCommands(inner));
      word = (word ?? '') + inner;
      i = j;
    } else if (c === '#' && word === null) {
      while (i + 1 < source.length && source[i + 1] !== '\n') i++;
    } else if (/[ \t]/.test(c)) {
      endWord();
    } else if (/[\n;|&()`]/.test(c)) {
      if (c === '(' || c === '`') word = null;
      end();
    } else if (c === '>' || c === '<') {
      // A redirection: its file name, and a file descriptor before it, are not arguments.
      if (/^\d$/.test(word ?? '')) word = null;
      endWord();
      while (/[>&< ]/.test(source[i + 1] ?? '')) i++;
      while (/[^\s;|&()]/.test(source[i + 1] ?? '')) i++;
    } else {
      word = (word ?? '') + c;
    }
  }
  end();
  return commands;
}

// Fenced shell blocks, and inline code that starts with `gh `, as [line, text].
function codeOf(markdown) {
  const found = [];
  let fence = null;
  const prose = [];
  markdown.split('\n').forEach((line, i) => {
    const m = /^\s*(`{3,}|~{3,})\s*(\w*)/.exec(line);
    if (fence && m && m[1].startsWith(fence.mark) && !m[2]) {
      if (/^(?:bash|sh|zsh|shell)$/.test(fence.language)) found.push([fence.line, fence.body.join('\n')]);
      fence = null;
      prose.push('');
    } else if (fence) {
      fence.body.push(line);
      prose.push('');
    } else if (m) {
      fence = { mark: m[1], language: m[2], line: i + 1, body: [] };
      prose.push('');
    } else {
      prose.push(line);
    }
  });
  // An inline span may break over a line, but not over a paragraph.
  const text = prose.join('\n');
  for (const m of text.matchAll(/`(gh (?:[^`\n]|\n(?!\s*\n))+)`/g)) found.push([text.slice(0, m.index).split('\n').length, m[1].replace(/\s*\n\s*/g, ' ')]);
  return found;
}

function problems(name, markdown) {
  const list = [];
  let count = 0;
  for (const [line, code] of codeOf(markdown)) {
    for (const args of ghCommands(code)) {
      const command = args.slice(0, 2).join(' ');
      // `gh pr`, or a mention such as `gh …`, names no command.
      if (!/^[a-z]+ \S/.test(command)) continue;
      count++;
      if (REFUSED_ON_PURPOSE.some((r) => r.test(args.join(' '))) || HANDED_ON.has(command) || ONLY_NAMED.has(command)) continue;
      const problem = args[0] !== 'api' && classify(args) === 'real' ? `\`gh ${command}\` is not answered by forge-gh.mjs` : problemWith(args);
      // "`gh pr view --json`" in a sentence names a flag without its value.
      if (problem && !/needs an argument/.test(problem)) list.push(`${name}:${line}: ${problem}`);
    }
  }
  return { list, count };
}

test('ghCommands reads the words as a shell does', () => {
  assert.deepEqual(ghCommands(`A=$(gh pr view "$PR" --json number -q '.a | .b') # gh x y\ngh pr list -R '<owner>/<repo>' \\\n  --head "a b" 2>/dev/null | jq .`), [
    ['pr', 'view', '$PR', '--json', 'number', '-q', '.a | .b'],
    ['pr', 'list', '-R', '5/5', '--head', 'a b'],
  ]);
  assert.deepEqual(ghCommands('if ! X="$(gh repo view --json name)"; then gh auth status > /dev/null; fi'), [['repo', 'view', '--json', 'name'], ['auth', 'status']]);
});

test('a new field, flag, command or GraphQL document is found', () => {
  const md = ['`gh pr view 1 --json autoMergeRequest`', '```bash', 'gh pr lock 1', 'gh issue view 1 --web', "gh api graphql -f query='query { viewer { login } }'", 'gh api repos/o/r', '```'].join('\n');
  const { list, count } = problems('x.md', md);
  assert.equal(count, 5);
  assert.deepEqual(list.map((p) => /autoMergeRequest|pr lock|--web|GraphQL/.exec(p)?.[0]).sort(), ['--web', 'GraphQL', 'autoMergeRequest', 'pr lock']);
});

test('forge-gh.mjs knows every gh command of the skills', () => {
  const list = [];
  let count = 0;
  for (const file of fs.readdirSync(SKILLS, { recursive: true }).filter((f) => f.endsWith('.md')).sort()) {
    const found = problems(file, fs.readFileSync(path.join(SKILLS, file), 'utf8'));
    list.push(...found.list);
    count += found.count;
  }
  assert.ok(count > 80, `only ${count} gh commands found: the reader above is broken`);
  assert.deepEqual(list, []);
});
