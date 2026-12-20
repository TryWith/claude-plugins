# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repository is

A marketplace of development plugins for AI coding agents — Claude Code, Codex, Cursor and Grok — published as `TryWith/trywith-dev-agent-plugins` under the marketplace name `trywith-dev`. Each agent reads its own catalog and its own manifest in each plugin; the skills themselves exist once. **There is no build pipeline** — every "command" is a markdown file that the agent reads and interprets at invocation time, and the only executable code in the repository is the eval suite's fixtures, its grader-pattern checker, and the catalog checker under `scripts/`. Behaviour is checked by an eval suite under `plugins/forge/evals/` (see *Validation*). Currently ships one plugin: `forge`, written for Claude Code; the root `README.md` says what of it works on the other agents.

## Repository layout

- `.claude-plugin/marketplace.json` — catalog read by Claude Code (and Grok)
- `.agents/plugins/marketplace.json` — catalog read by Codex
- `.cursor-plugin/marketplace.json` — catalog read by Cursor (and Grok's team marketplaces). Its plugin entries may carry only `name`, `source` and `description`
- `plugins/<name>/.claude-plugin/plugin.json`, `.codex-plugin/plugin.json`, `.cursor-plugin/plugin.json` — the plugin's manifest for each agent. There is deliberately no `plugin.json` at the plugin root: Grok reads one there as a different schema
- `scripts/check-marketplace.mjs` — fails when the catalogs or manifests disagree (see *Adding a plugin*)
- `plugins/<name>/commands/*.md` — slash command files; frontmatter `description:` exposes each one as `/<plugin>:<command>`. Each command or skill is self-contained — a skill's `references/` belong to that skill alone, and there is no shared library directory; reuse across commands happens by invoking another slash command (e.g. `/forge:finalize` invokes `/forge:watch`).
- `plugins/<name>/skills/<skill>/SKILL.md` — a skill, invoked as `/<plugin>:<skill>` like a command. Its steps name the files under its own `references/` directory, which Claude reads only when a step reaches them. `/forge:review-design` and `/forge:review-pr` live here.

## Validation (there is no build)

```bash
claude plugin validate . --strict
claude plugin validate plugins/<name> --strict
node scripts/check-marketplace.mjs
node --test scripts/
node plugins/forge/evals/check-patterns.mjs
```

`claude plugin validate` reads only the Claude Code catalog and manifest.
`check-marketplace.mjs` is what keeps the other agents' copies in step with it:
the same plugins in all three catalogs, every directory under `plugins/` listed,
one source directory, the same `name`, `version`, `description`, `license`,
`author`, `repository` and `keywords` in all three manifests, `"skills": "./skills/"`
in the Codex and Cursor ones, and a `name` in every `SKILL.md` equal to its directory.

`claude plugin validate` is the check to run on a manifest, not `jq`. `jq -e .`
only proves the file is JSON: it passes a manifest whose fields Claude Code
silently ignores, which is how `"components": {"commands": [...]}` sat in
`plugins/forge/.claude-plugin/plugin.json` describing the plugin's contents to
nobody. `--strict` turns those warnings into a non-zero exit. Pointed at a
directory rather than a manifest it also validates the skills, agents and
commands under it.

The eval check is free and takes a second. Run it after **any** edit under
`plugins/forge/evals/` — it is the only check that catches a mistyped `regex`
grader (a `not_contains` pattern that matches nothing passes every eval run,
broken or not), the only one that catches a grader field `claude plugin eval`
would refuse the whole case over, and the only one that catches a shared
`fixture.sh` or grader copy that has drifted from its siblings. A full eval run
costs well over $20 and nobody runs one for a one-line grader edit; this is what
stands in for it.

### Evals

`plugins/forge/evals/` is a `claude plugin eval` suite for `/forge:review-design`
(cases `01`–`08`) and `/forge:review-pr` (cases `09`–`12`).
How to run it, what it costs, and what a change must keep passing are in
`plugins/forge/evals/BASELINE.md` — follow its *Run* section, not a copy of it.

### Loading a change you just made

There is no build step, but there are **three copies** of every command file, and
editing the first does not update the third:

1. this repository — where you edit
2. `~/.claude/plugins/marketplaces/trywith-dev/` — a git clone of the GitHub repo
3. `~/.claude/plugins/cache/trywith-dev/forge/<version>/` — **what Claude Code actually reads**

The cache is keyed on the `version` in `plugin.json`. While that string is
unchanged, neither syncing the clone nor `/reload-plugins` replaces the cached
copy — Claude Code keeps serving the build that first populated that version's
directory. A whole afternoon of "verification" can run against a stale command
without a single error appearing.

To test an edit end to end, **bump `version` in `plugins/forge/.claude-plugin/plugin.json`**
— and in the `.codex-plugin/` and `.cursor-plugin/` manifests, which `check-marketplace.mjs`
holds to the same value — then `/reload-plugins`. Confirm what is actually loaded before trusting a result:

```bash
diff -r plugins/forge/skills/review-design \
     ~/.claude/plugins/cache/trywith-dev/forge/$(jq -r .version plugins/forge/.claude-plugin/plugin.json)/skills/review-design
```

Note that `/plugin install ./plugins/forge` does **not** work — that command
takes a marketplace, not a plugin directory, and reports
`Marketplace "./plugins/forge" not found`.

Also note that the clone in step 2 is updated by **git**, not by copying files
into it. An edit only reaches the cache once it is committed and the clone has
fetched it, so a live test of an uncommitted change tests nothing.

**Bump the version when you are about to test, not on every commit.** The rule
above exists so a *live invocation* loads fresh code; it is not a per-commit
obligation. A review loop that bumps on each of its own fix commits walks the
version several patch releases in an afternoon, leaves a cache directory behind
for each one, and makes every document that records the target version stale
again. Batch it: leave the version alone while iterating, and bump once before
the run you intend to verify, and once more before merge if anything changed
after that.

## Adding a plugin

1. Create `plugins/<name>/` with its skills under `skills/<skill>/SKILL.md`. Give every
   `SKILL.md` a frontmatter `name` equal to its directory and a `description`: Codex,
   Cursor and Grok find skills by that frontmatter. Prefer skills to `commands/`, which
   Codex does not read.
2. Write the three manifests — `.claude-plugin/plugin.json`, `.codex-plugin/plugin.json`
   and `.cursor-plugin/plugin.json` — with the same `name`, `version`, `description`,
   `author`, `license` (`Apache-2.0`), `repository` and `keywords`. The Codex and Cursor
   ones also say `"skills": "./skills/"`.
3. Add one entry to each catalog, copying an existing entry's shape: Claude Code takes
   `"source": "./plugins/<name>"`, Codex `{"source": "local", "path": "./plugins/<name>"}`
   plus `policy` and `category`, Cursor `"source": "plugins/<name>"`. Where an entry has
   a `description`, it is the manifest's.
4. Run `node scripts/check-marketplace.mjs` and `claude plugin validate . --strict`, then
   add the plugin to the tables in the root `README.md`, `README.ja.md` and `README.zh-CN.md`.

## Non-obvious conventions

### Command files are prompts, not scripts

`finalize.md`, `watch.md`, etc. are read **by Claude as instructions**. The shell snippets inside (`gh ...`, `git ...`) are templates Claude executes and may adapt — substituting variables, translating strings, etc. They are not raw bash scripts.

### i18n: English source, conversation-language output

All command files are written in English as the **source language**. At execution time Claude writes to the user in the language of the conversation. That is its default behaviour — there is no resolution step, no env var, and no translation table.

When editing command files:
- Keep prose and template strings in English
- Do **not** hard-code Japanese / other-language strings into command files — they belong only in the `README.ja.md` / `README.zh-CN.md` translations
- Where a string is **read by something rather than by a person** — a `grep` in a hook, a Conventional Commits parser, a marker the command finds its own PR comment by, a literal it reads back out of its own output — say so **where that string is defined**, and say what reads it. Claude keeps it verbatim because it is an identifier, not because a list told it to. A separate "do not translate" table is a copy of that fact, and copies drift: every i18n defect in this plugin's history was a table that had fallen behind the thing it described.

### Two-level command composition

`/forge:finalize` invokes other commands by name: `/commit-commands:commit-push-pr` (external plugin — must be installed separately) and `/code-review` (Claude Code bundled skill). If a user's environment uses different namespaces, the call sites in `finalize.md` need editing.

### READMEs: English by default, one file per language

The repository's default language is English. Each README is three files: `README.md` (English), `README.ja.md` (Japanese) and `README.zh-CN.md` (Chinese), at the repository root and in each plugin directory. Each file opens with the same language switcher, linking the other two by relative path. When adding or modifying user-facing docs, update **all three** files — do not let them drift out of sync. A link into a README section points at the file in the same language (`../../README.ja.md#エージェントごとに動くもの`, not `../../README.md#...`).

## License

Apache-2.0 (see `LICENSE`). The `plugin.json` `license` field must match. Do not change the license — even if a design document or template suggests otherwise — without explicit user sign-off; license changes have legal implications.
