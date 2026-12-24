# trywith-dev-agent-plugins

[English](./README.md) | [日本語](./README.ja.md) | **中文**

面向 AI 编程代理的开发用插件集，支持 **Claude Code、Codex、Cursor 和 Grok**。

本仓库是一个插件市场。每个插件只有一份，各代理读取各自的目录文件，因此四个代理可以使用同一套技能。

| 名称 | 值 | 使用场景 |
|---|---|---|
| 仓库 | `TryWith/trywith-dev-agent-plugins` | 添加市场时 |
| 市场 | `trywith-dev` | 安装插件时（`<插件>@trywith-dev`） |

## 插件

| 插件 | 功能 |
|---|---|
| [`forge`](./plugins/forge/README.zh-CN.md) | AI 从 GitHub Issue 一直做到经过测试的 PR，只在合并前等待你批准一次。还可以评审设计文档，并为 PR 的最终评审做准备。 |

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 420}}}%%
flowchart LR
    issue(["Issue"]) --> think["查阅资料、<br/>设计、制定计划"]
    think --> build["开发、<br/>在真实界面上测试"]
    build --> check["创建 PR、<br/>处理评审"]
    check --> gate{{"你的最终批准"}}
    gate --> done["如有要求<br/>则合并"]

    classDef person fill:#fde68a,stroke:#b45309,stroke-width:3px,color:#111827
    class gate person
```

安装后，运行 `/forge:develop <Issue 编号>`。完整流程和命令列表请参阅 [forge README](./plugins/forge/README.zh-CN.md)。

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

如果 Grok 提示有多个市场提供 `forge`，请加上它显示的标识符，运行 `grok plugin install forge@<标识符> --trust`。

### Cursor

个人使用时运行：

```bash
cursor-agent plugin marketplace add https://github.com/TryWith/trywith-dev-agent-plugins
```

然后在 `cursor-agent` 交互界面中通过 `/plugins` 安装 forge。团队使用时，由管理员在 Cursor 控制台中将本仓库导入为团队市场。

### 更新

请使用各代理自己的命令更新市场，例如在 Claude Code 中运行 `/plugin marketplace update trywith-dev`。

## 各代理的支持情况

forge 专为 Claude Code 开发，因此使用 Claude Code 功能的部分可能无法在其他代理上运行。下表列出已验证和未验证的内容。

| | Claude Code | Codex | Cursor | Grok |
|---|---|---|---|---|
| 添加市场 | ✅ | ✅ | ✅ | ✅ |
| 安装 forge | ✅ | ✅ | 未验证 | ✅ |
| `review-design`、`review-pr` | ✅ | ✅ 仅报告 | ✅ 仅报告 | ✅ 仅报告 |
| `develop`、`trace`、`design`、`plan`、`implement`、`verify`、`retro` | 完整运行过 1 次 | 未验证 | 未验证 | 未验证 |
| `finalize`、`watch`（由命令改为技能） | 完整运行过 1 次 | 未验证 | 未验证 | 未验证 |
| `debug`、`issue`、`spec` | 未验证 | 未验证 | 未验证 | 未验证 |
| 钩子：防止依据过时的测试结果结束工作，以及防止在批准前合并 | 部分验证 | manifest 中为 `"hooks": {}`（效果未验证） | 未验证 | 未验证 |

- **仅报告**：该代理没有用于逐条确认的提问工具，因此 `review-design` 输出报告后即结束。
- **完整运行过 1 次**：在真实的 Issue 上完整运行过一次。此后的更改（例如在创建 PR 之前先进行功能测试）只通过了静态检查和单元测试。
- **未验证**：尚未在该代理上试用。
- **钩子仅支持 Claude Code。** 在其他代理上，仍可使用各技能中的指示和提交状态 `forge/verify`。

<details>
<summary>验证范围的详细说明</summary>

- **仅报告** — 在没有 `AskUserQuestion` 的代理上，`review-design` 不会逐条确认，而是输出报告后结束。已确认可以在 Codex 上完整运行。在 Cursor 和 Grok 上，只确认了技能会显示在列表中并能加载，尚未完整运行。这些 ✅ 是 `review-design` 和 `review-pr` 支持 forge 的文档、链接、真机和 `forge/verify` 之前的结果。此后没有重新运行评测（`plugins/forge/evals/BASELINE.md`），只运行了其中的模式检查。
- **完整运行过 1 次** — 2026-12-22，在一个 Web 应用的 Issue 上运行了 `/forge:develop`，从阅读 Issue 一直进行到最终批准和回顾。其中不包括合并和真机测试，并且使用的是先创建 PR、后进行测试的旧顺序。单独运行各个新步骤尚未验证。`PreToolUse` 钩子已实际运行，拒绝了两条并非合并的命令；尚未验证它拒绝真正的合并，也未验证 `Stop` 钩子阻止结束的情况。所有技能和钩子均已通过 `claude plugin validate --strict`，钩子和脚本有 `node --test` 测试。
- **`finalize`、`watch`** 以前是命令，而 Codex 不读取命令。现在它们是技能，其他代理会像加载 `review-design` 一样加载它们，但能否正常运行尚未验证。它们使用 Claude Code 的功能（`/code-review`、`/security-review`），`/forge:develop` 还会使用子代理和 Claude Code 的 iOS 模拟器工具。这些在 Codex、Cursor 和 Grok 上均未验证。
- **钩子仅支持 Claude Code。** forge 的钩子（`plugins/forge/hooks/hooks.json`）使用 Claude Code 的 `Stop` 和 `PreToolUse` 两个事件。Codex 的 manifest 中写有 `"hooks": {}`，以避免 Codex 加载钩子，但 Codex 是否遵循这一设置尚未验证。Cursor 和 Grok 是否读取 `hooks/hooks.json` 也未验证。设计文档（`docs/forge/specs/2026-12-21-forge-develop-design.md` 第 12 章，英文）根据 Cursor 的文档指出，其 `stop` 事件只发送通知，而 `beforeShellExecution` 可能可以拒绝命令，但两者都没有试过。在钩子无法运行的环境中，仍可使用各技能中的指示和提交状态 `forge/verify`（如已设置，还有分支保护），不过这些也尚未运行过。
- **技能中的 `${CLAUDE_PLUGIN_ROOT}`** — `develop`、`finalize`、`verify` 和 `watch` 使用此变量指定所运行脚本的位置，前提是 Claude Code 在加载 `SKILL.md` 时将其替换为实际路径。如果没有替换，技能会指示代理自行查找脚本。尚未在真实会话中验证过这一替换。
- **在 Cursor 上安装 forge** — 添加市场后，列表中会显示 forge，但从列表中安装尚未验证。将 `plugins/forge` 的副本放入 `~/.cursor/plugins/local/` 即可加载（不支持符号链接）。
- **Grok 和 Cursor 也会加载 Claude Code 的插件。** Grok 会加载 Claude Code 所克隆市场（`~/.claude/plugins/marketplaces/`）中的技能，并优先于 Grok 自己安装的技能。Cursor 的 CLI 会加载 Claude Code 中已安装的插件（`~/.claude/plugins/cache/`）。如果同时使用 Claude Code，请在其中也使用 `trywith-dev`，这样所有代理都会使用同一个 forge。

</details>

## 从旧市场 `trywith` 迁移

本仓库原名 `TryWith/claude-plugins`，市场原名 `trywith`。请重新注册一次：

```bash
/plugin marketplace remove trywith
/plugin marketplace add TryWith/trywith-dev-agent-plugins
/plugin install forge@trywith-dev
```

## 贡献

添加插件的步骤请参阅 [`CLAUDE.md`](./CLAUDE.md) 中的 *Adding a plugin*。在 `plugins/` 下新建目录，为每个代理编写 manifest，并在三个目录文件中登记，然后运行以下检查：

```bash
node scripts/check-marketplace.mjs
claude plugin validate . --strict
```

## 许可证

[Apache-2.0](./LICENSE)
