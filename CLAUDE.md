# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repository is

A marketplace of development plugins for AI coding agents — Claude Code, Codex, Cursor and Grok — published as `TryWith/trywith-dev-agent-plugins` under the marketplace name `trywith-dev`. Each agent reads its own catalog and its own manifest in each plugin; the skills themselves exist once. **There is no build pipeline** — every skill is a markdown file that the agent reads and interprets at invocation time. The executable code in the repository is the forge hooks and the guard script they share with the skills (`plugins/forge/hooks/`), the programs that a skill's `references/` hold (`plugins/forge/skills/*/references/*.mjs`), the tests of both, the eval suite's fixtures, its grader-pattern checker, and the catalog checker under `scripts/` with its test (`scripts/check-marketplace.test.mjs`). The eval suite under `plugins/forge/evals/` covers `/forge:review-design` and `/forge:review-pr` only; the other skills have no eval yet (see *Validation*). Currently ships one plugin: `forge`, written for Claude Code; the root `README.md` has one short table of support by agent, and `docs/forge/agent-support.md` the record of what was checked on each.

## Repository layout

- `.claude-plugin/marketplace.json` — catalog read by Claude Code (and Grok)
- `.agents/plugins/marketplace.json` — catalog read by Codex
- `.cursor-plugin/marketplace.json` — catalog read by Cursor (and Grok's team marketplaces). Its plugin entries may carry only `name`, `source` and `description`
- `plugins/<name>/.claude-plugin/plugin.json`, `.codex-plugin/plugin.json`, `.cursor-plugin/plugin.json` — the plugin's manifest for each agent. There is deliberately no `plugin.json` at the plugin root: Grok reads one there as a different schema
- `scripts/check-marketplace.mjs` — fails when the catalogs or manifests disagree (see *Adding a plugin*)
- `plugins/<name>/skills/<skill>/SKILL.md` — a skill, invoked as `/<plugin>:<skill>`; frontmatter `name` (equal to the directory) and `description:` expose it. Its steps name the files under its own `references/` directory, which Claude reads only when a step reaches them. Each skill is self-contained — a skill's `references/` belong to that skill alone, and there is no shared library directory; reuse across skills happens by invoking another skill (e.g. `/forge:develop` calls `/forge:trace`, `/forge:debug`, `/forge:design`, `/forge:plan`, `/forge:implement`, `/forge:finalize`, `/forge:verify`, `/forge:watch` and `/forge:retro`; `/forge:finalize` calls `/forge:watch` when it is called alone). forge's skills are `spec` and `issue` (used with a person, before there is an Issue; `/forge:develop` does not call them), `trace`, `debug`, `design`, `plan`, `implement`, `finalize`, `verify`, `watch`, `retro`, `develop`, `review-design` and `review-pr`.
- `plugins/<name>/hooks/hooks.json` — the Claude Code hooks (forge: a `Stop` and a `PreToolUse` guard, both run by `forge-guard.mjs`, which the skills also call as `check-head`; and a `SessionStart` hook, `forge-gh-setup.mjs`, that acts only in a cloud session). Claude Code reads it from this path with no manifest field: `claude plugin validate plugins/forge` lists the hooks as provided. In a live run (2026-12-22) the `PreToolUse` guard ran and refused two multi-line commands that were not merges; a real merge without approval, and the `Stop` guard, have not been seen live. The Codex manifest says `"hooks": {}` so that Codex loads no hooks, but whether Codex honours that is not verified; whether Cursor or Grok read the file is not checked either.
- `plugins/forge/hooks/forge-gh.mjs` — the `gh` of a Claude Code cloud session, whose GitHub proxy refuses GraphQL: it answers the `gh` commands of the skills over REST. The skills keep writing plain `gh` commands; a local machine uses the real one. A new `gh` subcommand, flag, `--json` field or GraphQL document in a skill must be taught to it (`skill-gh.test.mjs` fails until then). After a change to it, run `node plugins/forge/hooks/compare-gh.mjs` by hand: it compares its reads with the real `gh` and needs a login.
- `docs/forge/specs/`, `docs/forge/plans/` — the design documents and plans for forge itself, in the layout that `/forge:design` and `/forge:plan` write. `.forge/` (git-ignored) holds the local files of a run.

## Validation (there is no build)

```bash
claude plugin validate . --strict
claude plugin validate plugins/<name> --strict
node scripts/check-marketplace.mjs
node --test scripts/
node --test plugins/forge/hooks/
node --test plugins/forge/skills/
node plugins/forge/evals/check-patterns.mjs
```

`.github/workflows/ci.yml` runs all of these on every pull request and on `main`; a check added here belongs there too.
It pins the Claude Code version that validates, and calls no model.

`claude plugin validate` reads only the Claude Code catalog and manifest.
`check-marketplace.mjs` is what keeps the other agents' copies in step with it:
the same plugins in all three catalogs, every directory under `plugins/` listed,
one source directory, the same `name`, `version`, `description`, `license`,
`author`, `repository` and `keywords` in all three manifests, `"skills": "./skills/"`
in the Codex and Cursor ones, a `name` in every `SKILL.md` equal to its directory, and a plugin
`description` of at most 500 characters, over which claude.ai refuses the plugin.

`claude plugin validate` is the check to run on a manifest, not `jq`. `jq -e .`
only proves the file is JSON: it passes a manifest whose fields Claude Code
silently ignores, which is how `"components": {"commands": [...]}` sat in
`plugins/forge/.claude-plugin/plugin.json` describing the plugin's contents to
nobody. `--strict` turns those warnings into a non-zero exit. Pointed at a
directory rather than a manifest it also validates the skills, agents and
commands under it.

`node --test plugins/forge/hooks/` tests the hooks and the guard script, and also reads every fenced shell block of every skill (`skill-blocks.test.mjs`): to the merge hook, a block that has a `gh` word and the word `merge` anywhere, even in a comment, is a merge, so run it after editing a skill's shell block. It also checks every `gh` command of the skills against `forge-gh.mjs` (`skill-gh.test.mjs`). `node --test plugins/forge/skills/` tests the programs under the skills' `references/`.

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
(cases `01`–`08` and `13`) and `/forge:review-pr` (cases `09`–`12`).
How to run it, what it costs, and what a change must keep passing are in
`plugins/forge/evals/BASELINE.md` — follow its *Run* section, not a copy of it.

### Loading a change you just made

There is no build step, but there are **three copies** of every skill file (and of the hooks and
scripts beside them), and editing the first does not update the third:

1. this repository — where you edit
2. `~/.claude/plugins/marketplaces/trywith-dev/` — a git clone of the GitHub repo
3. `~/.claude/plugins/cache/trywith-dev/forge/<version>/` — **what Claude Code actually reads**

The cache is keyed on the `version` in `plugin.json`. While that string is
unchanged, neither syncing the clone nor `/reload-plugins` replaces the cached
copy — Claude Code keeps serving the build that first populated that version's
directory. A whole afternoon of "verification" can run against a stale skill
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
   Cursor and Grok find skills by that frontmatter. Write skills, not slash-command
   files: Codex does not read command files.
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

### Skill files are prompts, not scripts

Each `SKILL.md`, and the `references/` files it names, are read **by Claude as instructions**. The shell snippets inside (`gh ...`, `git ...`) are templates Claude executes and may adapt — substituting variables, translating strings, etc. They are not raw bash scripts. The `.mjs` files are the exception: they are real programs with tests. A skill names the guard script once, in its `SKILL.md`, as `${CLAUDE_PLUGIN_ROOT}/hooks/forge-guard.mjs`, because Claude Code fills that variable in when it loads a `SKILL.md` and not for the `references/` files read later; that substitution has not been checked in a live session yet.

Keep them short: `SKILL.md` is loaded whole at every call, and `/forge:develop` loads ten or eleven skills into one conversation. Write the rule, and a reason only when the rule would be misapplied without it. History and rationale belong in `docs/forge/specs/`; detail that one step needs belongs in the reference that step reads. Keep every `SKILL.md` under 20,000 bytes:
after a compaction Claude Code is reported to put back only the first 20,000 characters of a skill (SuperPowers
tests for this limit; not checked here), so what stands after that would be lost in a long run.

### i18n: English source, conversation-language output

All skill files are written in English as the **source language**. At execution time Claude writes to the user in the language of the conversation. That is its default behaviour — there is no resolution step, no env var, and no translation table.

When editing skill files:
- Keep prose and template strings in English
- Do **not** hard-code Japanese / other-language strings into skill files — they belong only in the `README.ja.md` / `README.zh-CN.md` translations
- Where a string is **read by something rather than by a person** — a `grep` in a hook, a Conventional Commits parser, a marker the skill finds its own PR comment by, a literal it reads back out of its own output — say so **where that string is defined**, and say what reads it. Claude keeps it verbatim because it is an identifier, not because a list told it to. A separate "do not translate" table is a copy of that fact, and copies drift: every i18n defect in this plugin's history was a table that had fallen behind the thing it described.

### Skills call other skills

`/forge:develop` calls the other forge skills one after another with the Skill tool, and each of them also runs on its own: with `<run>/active` present a skill is in the chain and asks nothing, without it the skill asks on the spot. `/forge:finalize` runs `/forge:verify --local` before it pushes, so a PR is opened only with work that was already tried on its screens, and `/forge:verify --publish` after it. It needs no other plugin — it commits, pushes and opens the PR with `git` and `gh` itself — but it calls two Claude Code features by name, `/code-review` (built-in) and `/security-review` (bundled skill). If a user's environment names them differently, or lacks them, the call sites in `skills/finalize/references/4-code-review.md` and `5-security.md` need editing: a missing one is skipped and the gap is written down.

### READMEs: English by default, one file per language

The repository's default language is English. Each README is three files: `README.md` (English), `README.ja.md` (Japanese) and `README.zh-CN.md` (Chinese), at the repository root and in each plugin directory. forge's README is the short entry page; its details live in `plugins/forge/docs/guide.md`, `guide.ja.md` and `guide.zh-CN.md`, under the same rules. Each file opens with the same language switcher, linking the other two by relative path. When adding or modifying user-facing docs, update **all three** files — do not let them drift out of sync. A link into a README section points at the file in the same language (`../../README.ja.md#エージェント別の対応状況`, not `../../README.md#...`).

## License

Apache-2.0 (see `LICENSE`). The `plugin.json` `license` field must match. Do not change the license — even if a design document or template suggests otherwise — without explicit user sign-off; license changes have legal implications.
