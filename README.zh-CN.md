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

在 Claude Code 的云端会话中使用时，请在 [claude.ai/customize/plugins](https://claude.ai/customize/plugins) 安装。[在云端使用](./plugins/forge/docs/guide.zh-CN.md#在云端使用)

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

| 插件 | Claude Code | Codex | Cursor | Grok |
|---|:---:|:---:|:---:|:---:|
| [`forge`](./plugins/forge) | ✅ | ✅ | ✅ | ✅ |

防止在批准前合并的钩子仅在 Claude Code 上有效。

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
