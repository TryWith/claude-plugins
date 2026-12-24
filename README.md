# trywith-dev-agent-plugins

**English** | [日本語](./README.ja.md) | [中文](./README.zh-CN.md)

Development plugins for AI coding agents: **Claude Code, Codex, Cursor and Grok**.

This repository is a plugin marketplace. There is one copy of each plugin, and each agent reads its own catalog file, so all four agents can use the same skills.

| Name | Value | Where you use it |
|---|---|---|
| Repository | `TryWith/trywith-dev-agent-plugins` | When you add the marketplace |
| Marketplace | `trywith-dev` | When you install a plugin: `<plugin>@trywith-dev` |

## Plugins

| Plugin | What it does |
|---|---|
| [`forge`](./plugins/forge) | The AI takes a GitHub Issue to a tested pull request and waits for your approval once, before the merge. It can also review design documents and prepare a PR for your final review. |

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 420}}}%%
flowchart LR
    issue(["Issue"]) --> think["Read the sources,<br/>design, plan"]
    think --> build["Implement, test<br/>on real screens"]
    build --> check["Open the PR,<br/>handle reviews"]
    check --> gate{{"Your final approval"}}
    gate --> done["Merge,<br/>if you asked for it"]

    classDef person fill:#fde68a,stroke:#b45309,stroke-width:3px,color:#111827
    class gate person
```

After installing it, run `/forge:develop <issue number>`. See the [forge README](./plugins/forge/README.md) for the full workflow and the list of commands.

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

## Support by agent

forge is built for Claude Code, so the parts that use Claude Code features may not work on other agents. This table shows what has been checked.

| | Claude Code | Codex | Cursor | Grok |
|---|---|---|---|---|
| Add the marketplace | ✅ | ✅ | ✅ | ✅ |
| Install forge | ✅ | ✅ | not checked | ✅ |
| `review-design`, `review-pr` | ✅ | ✅ report only | ✅ report only | ✅ report only |
| `develop`, `trace`, `design`, `plan`, `implement`, `verify`, `retro` | one full run | not checked | not checked | not checked |
| `finalize`, `watch` (changed from commands to skills) | one full run | not checked | not checked | not checked |
| `debug`, `issue`, `spec` | not checked | not checked | not checked | not checked |
| Hooks that prevent finishing on outdated test results and merging before approval | partly checked | `"hooks": {}` in the manifest (effect not checked) | not checked | not checked |

- **report only**: The agent has no tool for asking you about each finding, so `review-design` outputs its report and ends.
- **one full run**: The full workflow was run once on a real Issue. Changes made since then, including testing before the PR is opened, have only passed static checks and unit tests.
- **not checked**: It has not been tried on that agent.
- **Hooks work only on Claude Code.** On other agents, you can still use the instructions in each skill and the commit status `forge/verify`.

<details>
<summary>Details of what was checked</summary>

- **report only** — On agents without `AskUserQuestion`, `review-design` outputs its report and ends instead of asking about each finding. A full run was confirmed on Codex. On Cursor and Grok, the skills were confirmed to be listed and loaded, but not run to the end. These ✅ results are from before `review-design` and `review-pr` gained support for forge's documents, links, real devices and `forge/verify`. The evals (`plugins/forge/evals/BASELINE.md`) have not been re-run since then; only their pattern check has.
- **one full run** — On 2026-12-22, `/forge:develop` took a web application's Issue from reading it to the final approval and the look-back. It did not include a merge or a real device, and it used the earlier order, where the PR was opened before the test. Running each new step on its own has not been checked. The `PreToolUse` hook ran and denied two commands that were not merges; it has not been seen denying a real merge, and the `Stop` hook has not been seen stopping anything. All skills and hooks pass `claude plugin validate --strict`, and the hooks and scripts have `node --test` tests.
- **`finalize`, `watch`** used to be commands, which Codex does not read. They are now skills, so other agents load them in the same way as `review-design`, but whether they work there has not been checked. They use Claude Code features (`/code-review`, `/security-review`), and `/forge:develop` also uses subagents and Claude Code's iOS Simulator tool. None of these has been checked on Codex, Cursor or Grok.
- **Hooks work only on Claude Code.** forge's hooks (`plugins/forge/hooks/hooks.json`) use Claude Code's `Stop` and `PreToolUse` events. The Codex manifest contains `"hooks": {}` so that Codex does not load them, but whether Codex follows this has not been checked. Whether Cursor and Grok read `hooks/hooks.json` has not been checked either. Based on Cursor's documentation, the design document (`docs/forge/specs/2026-12-21-forge-develop-design.md`, chapter 12) notes that its `stop` event only sends a notification and that `beforeShellExecution` may be able to deny a command. Neither has been tried. Where hooks do not run, you can still use the instructions in each skill and the commit status `forge/verify`, plus branch protection if you set it up. These have not been run yet either.
- **`${CLAUDE_PLUGIN_ROOT}` in skills** — `develop`, `finalize`, `verify` and `watch` use this variable for the location of the script they run. They rely on Claude Code replacing it with the real path when it loads `SKILL.md`. If it was not replaced, they tell the agent to find the script itself. The replacement has not been checked in a real session yet.
- **Installing forge on Cursor** — forge is listed after you add the marketplace, but installing it from there has not been checked. A copy of `plugins/forge` in `~/.cursor/plugins/local/` is loaded; a symbolic link is not.
- **Grok and Cursor also load Claude Code's plugins.** Grok loads skills from the marketplaces cloned by Claude Code (`~/.claude/plugins/marketplaces/`) and prefers them to those installed in Grok. The Cursor CLI loads plugins installed in Claude Code (`~/.claude/plugins/cache/`). If you also use Claude Code, use `trywith-dev` there too, so that every agent uses the same forge.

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
