# trywith-dev-agent-plugins

**English** | [日本語](./README.ja.md) | [中文](./README.zh-CN.md)

Development plugins from TryWith Inc. for AI coding agents: **Claude Code, Codex, Cursor and Grok**.

This repository is a plugin marketplace. Every plugin lives here once, and each agent reads its own catalog of it, so the same skills install on all four agents.

| Name | Value | Where you use it |
|---|---|---|
| Repository | `TryWith/trywith-dev-agent-plugins` | When you add the marketplace |
| Marketplace | `trywith-dev` | When you install a plugin: `<plugin>@trywith-dev` |

## Plugins

| Plugin | What it does | Skills and commands |
|---|---|---|
| [`forge`](./plugins/forge) | Reviews a design document before implementation, prepares a pull request for its final human review, and runs the post-implementation workflow (commit → PR → code review → security review → CI and review watch → auto-fix until merge-ready). | Skills: `review-design`, `review-pr`<br>Commands (Claude Code only): `finalize`, `watch` |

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

The skills work on every agent. forge was written for Claude Code, so the parts that call Claude Code features do not run elsewhere.

| | Claude Code | Codex | Cursor | Grok |
|---|---|---|---|---|
| Add the marketplace | ✅ | ✅ | ✅ | ✅ |
| Install forge | ✅ | ✅ | not verified | ✅ |
| `review-design`, `review-pr` | ✅ | ✅ report only | ✅ report only | ✅ report only |
| `finalize`, `watch` | ✅ | ❌ | ❌ | ❌ |

- **report only** — the agent has no `AskUserQuestion` tool, so `review-design` prints its report and stops instead of walking you through each finding. A full run on Codex was verified; on Cursor and Grok the skills were listed and read, but a full run was not.
- **`finalize`, `watch`** are commands, which Codex does not read, and they call Claude Code features (`/code-review`, `/security-review`, `/commit-commands:commit-push-pr`). They are not expected to work on Cursor or Grok (not verified).
- **Install forge on Cursor** — adding the marketplace lists forge; installing it from there was not verified. A copy of `plugins/forge` placed in `~/.cursor/plugins/local/` loads; a symlink there does not.
- **Grok and Cursor also read Claude Code's plugins.** Grok loads the skills of the marketplaces Claude Code has cloned (`~/.claude/plugins/marketplaces/`) and prefers them to its own install; Cursor's CLI loads those Claude Code has installed (`~/.claude/plugins/cache/`). If you use Claude Code too, keep it on `trywith-dev` so they all see the same forge.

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
