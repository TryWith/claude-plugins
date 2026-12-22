# trywith-dev-agent-plugins

**English** | [日本語](./README.ja.md) | [中文](./README.zh-CN.md)

Development plugins for AI coding agents: **Claude Code, Codex, Cursor and Grok**.

This repository is a plugin marketplace. Every plugin lives here once, and each agent reads its own catalog of it, so the same skills install on all four agents.

| Name | Value | Where you use it |
|---|---|---|
| Repository | `TryWith/trywith-dev-agent-plugins` | When you add the marketplace |
| Marketplace | `trywith-dev` | When you install a plugin: `<plugin>@trywith-dev` |

## Plugins

| Plugin | What it does |
|---|---|
| [`forge`](./plugins/forge) | Takes a GitHub Issue to a verified pull request, and waits for you once, before the merge. Also reviews design documents and prepares pull requests for your final review. |

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 420}}}%%
flowchart LR
    issue(["Issue"]) --> think["Read the sources,<br/>design, plan"]
    think --> build["Write the code,<br/>open a draft PR"]
    build --> check["Check on real screens,<br/>answer reviews"]
    check --> gate{{"You approve"}}
    gate --> done["Merge, only if<br/>you asked for it"]

    classDef person fill:#fde68a,stroke:#b45309,stroke-width:3px,color:#111827
    class gate person
```

After installing, start with `/forge:develop <issue number>`. The [forge README](./plugins/forge/README.md) has the full flow and the command for each step.

## Install

### Claude Code

```bash
/plugin marketplace add TryWith/trywith-dev-agent-plugins
/plugin install forge@trywith-dev
```

### Codex

```bash
codex plugin marketplace add TryWith/trywith-dev-agent-plugins
codex plugin add forge@trywith-dev
```

### Grok

```bash
grok plugin marketplace add TryWith/trywith-dev-agent-plugins
grok plugin install forge --trust
```

If Grok says several marketplaces provide `forge`, install with the pin it prints: `grok plugin install forge@<pin> --trust`.

### Cursor

For yourself:

```bash
cursor-agent plugin marketplace add https://github.com/TryWith/trywith-dev-agent-plugins
```

Then install forge from it with `/plugins` in an interactive `cursor-agent` session. For a team, an admin imports the repository as a team marketplace in the Cursor dashboard instead.

### Update

Each agent refreshes a marketplace with its own command, for example `/plugin marketplace update trywith-dev` in Claude Code.

## What works where

forge was written for Claude Code, and the parts that call Claude Code features may not run elsewhere. This table says what was checked and what was not.

| | Claude Code | Codex | Cursor | Grok |
|---|---|---|---|---|
| Add the marketplace | ✅ | ✅ | ✅ | ✅ |
| Install forge | ✅ | ✅ | not verified | ✅ |
| `review-design`, `review-pr` | ✅ | ✅ report only | ✅ report only | ✅ report only |
| `develop`, `trace`, `design`, `plan`, `implement`, `verify`, `retro` | not run yet | not verified | not verified | not verified |
| `finalize`, `watch` (now skills) | not run yet | not verified | not verified | not verified |
| Hooks: the stale-verification stop and the merge guard | not run yet | `"hooks": {}` in the manifest; not verified | not verified | not verified |

- **report only**: `review-design` prints its report and stops, because the agent has no question tool to walk you through each finding.
- **not run yet**: the static checks and the unit tests pass, but none of these has been run end to end on any agent.
- **not verified**: it has not been tried there.
- **Hooks are Claude Code only.** Elsewhere, the skills' own instructions and the commit status `forge/verify` still apply.

<details>
<summary>What was checked, in detail</summary>

- **report only** — the agent has no `AskUserQuestion` tool, so `review-design` prints its report and stops instead of walking you through each finding. A full run on Codex was verified; on Cursor and Grok the skills were listed and read, but a full run was not. These ✅ marks date from before `review-design` and `review-pr` were extended for forge's own documents, links, devices and `forge/verify`. The eval suite (`plugins/forge/evals/BASELINE.md`) has not been re-run since; only its pattern check has.
- **not run yet** — the new skills, the rewritten `finalize` and `watch`, and the hooks pass `claude plugin validate --strict`, and the hook and script code have `node --test` suites. None of the new skills has been run end to end on any agent yet.
- **`finalize`, `watch`** used to be commands, which Codex does not read. They are skills now, which the other agents read like `review-design`. Whether they run there was not checked. They call Claude Code features (`/code-review`, `/security-review`), and the chain uses subagents and Claude Code's iOS Simulator tool; none of that was checked on Codex, Cursor or Grok.
- **Hooks are Claude Code only.** forge's hooks (`plugins/forge/hooks/hooks.json`) use Claude Code's `Stop` and `PreToolUse` events. The Codex manifest says `"hooks": {}` so that Codex does not load them; whether Codex honours that was not checked. Whether Cursor or Grok read `hooks/hooks.json` was not checked; the design document (`docs/forge/specs/2026-12-21-forge-develop-design.md`, chapter 12) records, from Cursor's documentation, that its `stop` event only notifies and that `beforeShellExecution` could refuse a command, and neither was tried. Where the hooks do not run, the skills' own instructions and the commit status `forge/verify` (and branch protection, if you set it up) still apply; none of these was run yet either.
- **`${CLAUDE_PLUGIN_ROOT}` in skills** — `develop`, `finalize`, `verify` and `watch` name the script they call with this variable, on the assumption that Claude Code fills it in when it loads a `SKILL.md`; they tell the agent to look for the script itself if it did not. That substitution has not been checked in a live session yet.
- **Install forge on Cursor** — adding the marketplace lists forge; installing it from there was not verified. A copy of `plugins/forge` placed in `~/.cursor/plugins/local/` loads; a symlink there does not.
- **Grok and Cursor also read Claude Code's plugins.** Grok loads the skills of the marketplaces Claude Code has cloned (`~/.claude/plugins/marketplaces/`) and prefers them to its own install; Cursor's CLI loads those Claude Code has installed (`~/.claude/plugins/cache/`). If you use Claude Code too, keep it on `trywith-dev` so they all see the same forge.

</details>

## Moving from the old `trywith` marketplace

This repository used to be `TryWith/claude-plugins`, with the marketplace name `trywith`. Re-register once:

```bash
/plugin marketplace remove trywith
/plugin marketplace add TryWith/trywith-dev-agent-plugins
/plugin install forge@trywith-dev
```

## Contributing

To add a plugin, follow *Adding a plugin* in [`CLAUDE.md`](./CLAUDE.md). In short: one directory under `plugins/`, a manifest for each agent, an entry in each of the three catalogs, then

```bash
node scripts/check-marketplace.mjs
claude plugin validate . --strict
```

## License

[Apache-2.0](./LICENSE)
