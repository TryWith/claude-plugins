# trywith-dev-agent-plugins

[English](./README.md) | [日本語](./README.ja.md) | **中文**

面向 AI 编程代理的开发用插件集，支持 **Claude Code、Codex、Cursor 和 Grok**。

本仓库是一个插件市场。每个插件在这里只保留一份，各代理读取各自的目录文件，因此同一套技能可以安装到这四个代理上。

| 名称 | 值 | 使用场景 |
|---|---|---|
| 仓库 | `TryWith/trywith-dev-agent-plugins` | 添加市场时 |
| 市场 | `trywith-dev` | 安装插件时（`<插件>@trywith-dev`） |

## 提供的插件

| 插件 | 功能 |
|---|---|
| [`forge`](./plugins/forge/README.zh-CN.md) | 把 GitHub Issue 一直做到经过验证的 PR，只在合并之前等你一次。还能评审设计文档，并为你的最终评审做好 PR 的准备。 |

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 420}}}%%
flowchart LR
    issue(["Issue"]) --> think["阅读资料，<br/>设计，制定计划"]
    think --> build["编写代码，<br/>创建草稿 PR"]
    build --> check["在真实画面上验证，<br/>回复评审"]
    check --> gate{{"你来批准"}}
    gate --> done["只有你要求时<br/>才合并"]

    classDef person fill:#fde68a,stroke:#b45309,stroke-width:3px,color:#111827
    class gate person
```

安装之后，从 `/forge:develop <Issue 编号>` 开始。完整流程和各步骤的命令见 [forge README](./plugins/forge/README.zh-CN.md)。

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

forge 是为 Claude Code 编写的，调用 Claude Code 功能的部分在其他代理上可能无法运行。下表把已经验证的和尚未验证的分开写明。

| | Claude Code | Codex | Cursor | Grok |
|---|---|---|---|---|
| 添加市场 | ✅ | ✅ | ✅ | ✅ |
| 安装 forge | ✅ | ✅ | 尚未验证 | ✅ |
| `review-design`、`review-pr` | ✅ | ✅ 仅报告 | ✅ 仅报告 | ✅ 仅报告 |
| `develop`、`trace`、`design`、`plan`、`implement`、`verify`、`retro` | 尚未运行 | 尚未验证 | 尚未验证 | 尚未验证 |
| `finalize`、`watch`（现在是技能） | 尚未运行 | 尚未验证 | 尚未验证 | 尚未验证 |
| 钩子：防止用过期验证收尾的 Stop 钩子，以及合并守卫 | 尚未运行 | 清单里写了 `"hooks": {}`（是否生效未验证） | 尚未验证 | 尚未验证 |

- **仅报告**：该代理没有用来逐条询问意见的提问工具，所以 `review-design` 输出报告后就停止。
- **尚未运行**：静态检查和单元测试都已通过，但带此标记的项目在任何代理上都还没有从头到尾运行过。
- **尚未验证**：还没有在该代理上试过。
- **钩子只支持 Claude Code。** 在其他代理上，各技能自己的指示和提交状态 `forge/verify` 仍然可用。

<details>
<summary>验证到什么程度（详细说明）</summary>

- **仅报告** —— 没有 `AskUserQuestion` 工具的代理上，`review-design` 不会逐条询问评审意见，而是输出报告后停止。已在 Codex 上完整运行验证；在 Cursor 和 Grok 上已验证能列出并读取技能，完整运行尚未验证。这些 ✅ 是在 `review-design` 和 `review-pr` 扩展为支持 forge 自己的文档、链接、设备和 `forge/verify` 之前得到的。评测（`plugins/forge/evals/BASELINE.md`）此后只运行过模式检查，没有重新运行。
- **尚未运行** —— 新的技能、改写成技能的 `finalize` 和 `watch`，以及钩子，都能通过 `claude plugin validate --strict`，钩子和脚本的代码有 `node --test` 测试。但新的技能在任何代理上都还没有从头到尾运行过。
- **`finalize`、`watch`** 以前是命令，Codex 不读取命令。现在它们是技能，其他代理会像读取 `review-design` 那样读取它们，能否在那里运行没有验证过。它们会调用 Claude Code 的功能（`/code-review`、`/security-review`），串联流程还会用到子代理和 Claude Code 的 iOS Simulator 工具；这些在 Codex、Cursor 和 Grok 上都没有验证过。
- **钩子只支持 Claude Code。** forge 的钩子（`plugins/forge/hooks/hooks.json`）使用 Claude Code 的 `Stop` 和 `PreToolUse` 两个事件。Codex 的清单里写了 `"hooks": {}`，是为了不让 Codex 加载它们，但 Codex 是否照此执行，没有验证过。Cursor 和 Grok 是否读取 `hooks/hooks.json`，没有验证过；设计文档（`docs/forge/specs/2026-12-21-forge-develop-design.md` 第 12 章，是用英文写的文档）根据 Cursor 的文档记录了：它的 `stop` 只发通知，`beforeShellExecution` 或许可以拒绝命令，但两者都没有试过。钩子不运行的地方，各技能自己的指示和提交状态 `forge/verify`（以及你设置的分支保护）仍然有效；不过这些也还没有运行过。
- **技能里的 `${CLAUDE_PLUGIN_ROOT}`** —— `develop`、`finalize`、`verify` 和 `watch` 用这个变量指明要调用的脚本，前提是 Claude Code 在加载 `SKILL.md` 时会替换它；如果没有被替换，技能会让代理自己去找这个脚本。这种替换在真实会话里还没有验证过。
- **在 Cursor 上安装 forge** —— 添加市场后会列出 forge，但从中安装尚未验证。将 `plugins/forge` 的副本放到 `~/.cursor/plugins/local/` 下即可加载（符号链接不会被加载）。
- **Grok 和 Cursor 也会读取 Claude Code 的插件。** Grok 会读取 Claude Code 克隆的市场（`~/.claude/plugins/marketplaces/`）中的技能，并优先于自己安装的版本；Cursor 的 CLI 会读取 Claude Code 已安装的插件（`~/.claude/plugins/cache/`）。如果同时使用 Claude Code，请把它也切换到 `trywith-dev`，这样所有代理使用的是同一个 forge。

</details>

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
