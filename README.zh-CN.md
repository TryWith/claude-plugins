# trywith-dev-agent-plugins

[English](./README.md) | [日本語](./README.ja.md) | **中文**

TryWith 公司面向 AI 编程代理的开发用插件集，支持 **Claude Code、Codex、Cursor 和 Grok**。

本仓库是一个插件市场。每个插件在这里只保留一份，各代理读取各自的目录文件，因此同一套技能可以安装到这四个代理上。

| 名称 | 值 | 使用场景 |
|---|---|---|
| 仓库 | `TryWith/trywith-dev-agent-plugins` | 添加市场时 |
| 市场 | `trywith-dev` | 安装插件时（`<插件>@trywith-dev`） |

## 提供的插件

| 插件 | 功能 | 技能与命令 |
|---|---|---|
| [`forge`](./plugins/forge/README.zh-CN.md) | 在实现前评审设计文档，为人工最终评审准备拉取请求，并执行实现后的工作流（提交 → PR → 代码评审 → 安全评审 → 监视 CI 与评审 → 自动修复直到可以合并）。 | 技能：`review-design`、`review-pr`<br>命令（仅 Claude Code）：`finalize`、`watch` |

## 安装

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

如果 Grok 提示有多个市场提供 `forge`，请使用它给出的标识安装：`grok plugin install forge@<标识> --trust`。

### Cursor

个人使用时运行：

```bash
cursor-agent plugin marketplace add https://github.com/TryWith/trywith-dev-agent-plugins
```

然后在 `cursor-agent` 交互界面中通过 `/plugins` 安装 forge。团队使用时，由管理员在 Cursor 控制台中将本仓库导入为团队市场。

### 更新

各代理用各自的命令更新市场，例如在 Claude Code 中使用 `/plugin marketplace update trywith-dev`。

## 各代理的可用功能

技能在所有代理上都能运行。forge 是为 Claude Code 编写的，因此调用 Claude Code 功能的部分在其他代理上无法运行。

| | Claude Code | Codex | Cursor | Grok |
|---|---|---|---|---|
| 添加市场 | ✅ | ✅ | ✅ | ✅ |
| 安装 forge | ✅ | ✅ | 尚未验证 | ✅ |
| `review-design`、`review-pr` | ✅ | ✅ 仅报告 | ✅ 仅报告 | ✅ 仅报告 |
| `finalize`、`watch` | ✅ | ❌ | ❌ | ❌ |

- **仅报告** —— 没有 `AskUserQuestion` 工具的代理上，`review-design` 不会逐条询问评审意见，而是输出报告后停止。已在 Codex 上完整运行验证；在 Cursor 和 Grok 上已验证能列出并读取技能，完整运行尚未验证。
- **`finalize`、`watch`** 是命令，Codex 不读取命令；它们还会调用 Claude Code 的功能（`/code-review`、`/security-review`、`/commit-commands:commit-push-pr`），因此预计在 Cursor 和 Grok 上也无法运行（尚未验证）。
- **在 Cursor 上安装 forge** —— 添加市场后会列出 forge，但从中安装尚未验证。将 `plugins/forge` 的副本放到 `~/.cursor/plugins/local/` 下即可加载（符号链接不会被加载）。
- **Grok 和 Cursor 也会读取 Claude Code 的插件。** Grok 会读取 Claude Code 克隆的市场（`~/.claude/plugins/marketplaces/`）中的技能，并优先于自己安装的版本；Cursor 的 CLI 会读取 Claude Code 已安装的插件（`~/.claude/plugins/cache/`）。如果同时使用 Claude Code，请把它也切换到 `trywith-dev`，这样所有代理使用的是同一个 forge。

## 从旧市场 `trywith` 迁移

本仓库原名 `TryWith/claude-plugins`，市场原名 `trywith`。请重新注册一次：

```bash
/plugin marketplace remove trywith
/plugin marketplace add TryWith/trywith-dev-agent-plugins
/plugin install forge@trywith-dev
```

## 贡献

添加插件请按照 [`CLAUDE.md`](./CLAUDE.md) 中的 *Adding a plugin* 进行。简而言之：在 `plugins/` 下新建一个目录，为每个代理编写清单文件，在三个目录文件中各添加一条，然后运行：

```bash
node scripts/check-marketplace.mjs
claude plugin validate . --strict
```

## 许可证

[Apache-2.0](./LICENSE)
