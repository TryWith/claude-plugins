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

For Claude Code cloud sessions, install it at [claude.ai/customize/plugins](https://claude.ai/customize/plugins) instead. [Using forge in the cloud](./plugins/forge/docs/guide.md#using-forge-in-the-cloud)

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

| Plugin | Claude Code | Codex | Cursor | Grok |
|---|:---:|:---:|:---:|:---:|
| [`forge`](./plugins/forge) | ✅ | ✅ | ✅ | ✅ |

The hooks that prevent a merge before your approval work only on Claude Code.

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
