# Forge

[English](./README.md) | [日本語](./README.ja.md) | **中文**

给 forge 一个 GitHub Issue 编号，AI 就会一直做到经过测试的 PR：查阅资料、设计、制定计划、开发、创建 PR、在真实界面上测试，并处理评审意见。它只在合并前等待你批准一次；没有你的指示，不会合并。

这是一个面向 AI 编程代理的插件，专为 Claude Code 开发。

> **这个插件还比较新。** 完整流程已在 2 个真实的 Issue 上运行过，但尚未试过由 forge 执行合并，请自行确认结果后再使用。[已验证的范围](../../docs/forge/agent-support.md)（英文）

## 整体流程

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 420}}}%%
flowchart TD
    issue(["GitHub Issue"]) --> trace["<b>trace（需求梳理）</b><br/>打开所有链接，整理需求清单"]
    trace -->|"缺陷类 Issue"| debug["<b>debug（原因调查）</b><br/>复现问题，确认原因"]
    debug --> design
    trace --> design["<b>design（设计）</b><br/>编写设计文档和测试用例"]
    design --> plan["<b>plan（计划）</b><br/>拆分任务并确定顺序"]
    plan --> implement["<b>implement（开发）</b><br/>逐个任务编写测试、代码并评审"]
    implement --> finalize["<b>finalize（代码评审）</b><br/>运行与 CI 相同的检查并评审代码，此时还不推送"]
    finalize --> verify["<b>verify（功能测试）</b><br/>在浏览器、模拟器或真机上运行应用，并与 Figma 对比"]
    verify -->|"发现缺陷：修复"| finalize
    verify --> pr["<b>finalize（创建 PR）</b><br/>推送已测试的提交，创建附有测试结果的草稿 PR"]
    pr --> watch["<b>watch（处理 CI 和评审）</b><br/>等待 CI 结果，修复问题，回复评审"]
    watch -->|"有修复：重新测试"| verify
    watch -->|"没有问题，或需要你处理"| gate{{"<b>最终批准</b><br/>你查看结果并回复"}}
    gate -->|"要求修改"| design
    gate -->|"批准"| after["把决定更新到文档<br/>只有你要求时才合并"]
    after --> retro["<b>retro（复盘）</b><br/>回顾本次的工作过程"]

    classDef person fill:#fde68a,stroke:#b45309,stroke-width:3px,color:#111827
    class gate person
```

只有黄色的「最终批准」会等待你回复。如果因为缺少工具、步骤未完成等原因无法继续，它会提前停止并说明原因。

## 快速开始

1. **安装**（以 Claude Code 为例，其他代理见[安装](../../README.zh-CN.md#安装)）。

   ```bash
   /plugin marketplace add TryWith/trywith-dev-agent-plugins
   /plugin install forge@trywith-dev
   ```

2. **在目标仓库中打开 Claude Code**，并提供 Issue 编号。建议使用单独的 git worktree。

   ```bash
   /forge:develop 123
   ```

3. **等待最终批准。** 每个步骤完成后都会汇报，中途不会提问。需要做决定时，会先采用临时方案继续，并在最终批准时一并列出。

4. **查看结果并回复**，用日常语言即可。见[最终批准](#最终批准)。

如果对话被关闭、被压缩成摘要，或工作中途停止，运行不带编号的 `/forge:develop` 即可继续。

**在云端使用：** forge 也可以在 Claude Code 的云端会话中运行，但安装方法不同，并有一些限制。[在云端使用](./docs/guide.zh-CN.md#在云端使用)

**使用前需要** `git`、`gh`（已登录）、`node`、`jq`，以及仓库的 CI。不需要其他插件。[详细的环境要求](./docs/guide.zh-CN.md#环境要求)

### 创建 Issue 之前

```mermaid
flowchart LR
    idea(["想法、需求"]) --> spec
    ask(["要求做设计的 Issue"]) --> spec
    doc(["需要修改的设计文档"]) --> spec
    spec["<b>spec（确定规格）</b><br/>与你一起决定做什么，<br/>编写或修改设计文档"] --> new
    subject(["主题（例如：菜单）"]) --> new["<b>issue（整理 Issue）</b><br/>查找已有的 Issue，<br/>提议缺少的部分和拆分方式"]
    new -->|"每个 Issue"| dev["<b>develop</b><br/>上面的完整流程"]
```

这两个步骤会与你商量着进行：逐一提问，先展示要写入的内容，得到你的批准后才写入。

- **`spec`** 会先与你确认要编写哪些资料、保存在哪里（例如界面放在 Figma，规格放在 Outline）。如果仓库已有规定，则按规定执行。
- **`issue`** 会先查找再提议。输入 `/forge:issue 菜单`，会列出与菜单有关的 Issue，以及已完成和缺少的部分。如果没有相关的 Issue，则提议要新建的 Issue 和工作的拆分方式。

下一个步骤不会自动开始。

## 命令一览

| 想做的事 | 命令 |
|---|---|
| 决定做什么，并编写或修改设计文档（Figma、Outline、文件等） | `/forge:spec <想法、Issue 或文档>` |
| 查找某个主题的 Issue，并创建缺少的 Issue | `/forge:issue 菜单` |
| 从 Issue 一直做到经过测试的 PR | `/forge:develop 123` |
| 打开 Issue 中的所有链接，梳理需求 | `/forge:trace 123` |
| 调查缺陷或测试失败的原因（不修改代码） | `/forge:debug 123` |
| 编写设计文档和测试用例 | `/forge:design 123` |
| 根据设计文档制定开发计划 | `/forge:plan` |
| 按计划开发 | `/forge:implement` |
| 评审代码，在本地完成测试，然后推送并创建 PR | `/forge:finalize` |
| 在真实界面上测试 PR 的最新提交 | `/forge:verify 456` |
| 持续关注 CI 和评审，直到全部处理完 | `/forge:watch 456` |
| 回顾出现的问题及其原因 | `/forge:retro 456` |
| 判断设计文档或计划是否可以进入开发 | `/forge:review-design` |
| 在你做最终评审之前，先检查 PR | `/forge:review-pr 456` |

`123` 是 Issue 编号示例，`456` 是 PR 编号示例。单独运行某个步骤时，它会当场提问，而不是留到最终批准。[各步骤的内容](./docs/guide.zh-CN.md#各步骤的内容)

## 最终批准

forge 会先说明结果，然后逐一确认需要你决定的事项，每一项都附有说明和建议，必要时还有图示。最后请求你批准，并给出可以直接发送的回复示例。尚未解决的事项带有以下标签：

| 标签 | 含义 |
|---|---|
| `[decide]` | 替你做出的临时决定 |
| `[unopened]` | 无法打开的链接 |
| `[unverified]` | 未能验证的内容 |
| `[blocked]` | 被拒绝的操作 |
| `[follow-up]` | 不属于此 Issue 范围的事项 |
| `[waiting]` | 只有人才能完成的事项 |

确认后回复即可。如果报告中有失败的项目，批准即表示你也接受这些失败。

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 420}}}%%
flowchart LR
    gate{{"你的回复"}} -->|"批准"| a["将 PR 设为可评审，<br/>把决定更新到文档"]
    gate -->|"批准并 squash 合并"| b["完成上述操作后，<br/>合并已批准的提交"]
    gate -->|"要求修改"| c["从设计或计划重新开始，<br/>然后再次请求最终批准"]

    classDef person fill:#fde68a,stroke:#b45309,stroke-width:3px,color:#111827
    class gate person
```

如果希望批准后 PR 仍为草稿，请在回复中说明。如果批准后 PR 有新的提交，forge 不会合并，而是请你重新批准。[最终批准的详细说明](./docs/guide.zh-CN.md#最终批准)

## 自动执行的操作和需要你指示的操作

| 运行 `/forge:develop` 后自动执行 | 最终批准后，仅在你要求时执行 |
|---|---|
| 切换到工作分支、提交并推送该分支 | 合并 |
| 创建草稿 PR 并填写描述 | 更新 Figma 或文档 |
| 回复评审评论 | 创建新的 Issue |
| 设置提交状态 `forge/verify`，并在其为 `success` 时将 PR 设为可评审 | 在最终批准后将 PR 设为可评审 |
| | 还原对数据或容器所做的更改 |

在 Claude Code 上，`/forge:develop` 工作期间，钩子也会防止未经批准的合并。但钩子无法拦截所有合并方式；如需由 GitHub 强制执行，请设置分支保护。[防止误合并](./docs/guide.zh-CN.md#防止误合并) · [分支保护](./docs/guide.zh-CN.md#分支保护可选)

## 文件保存位置

| 位置 | 内容 | 是否保留 |
|---|---|---|
| `docs/forge/specs/`、`docs/forge/plans/` | 设计文档和计划 | 保留（随 PR 一起提交；如果仓库不用 git 管理这类文档，则仅保留在本地） |
| GitHub 上的 PR | 需求清单、测试结果和截图、提交状态 `forge/verify` | 保留 |
| worktree 中的 `.forge/` | 全部截图、链接列表、复盘 | **不保留。** 不受 git 管理，删除 worktree 时一并删除 |

如需保留 `.forge/` 中的文件，请在删除 worktree 之前复制出来。[完整的文件列表](./docs/guide.zh-CN.md#文件保存位置)

## 更多说明

[详细指南](./docs/guide.zh-CN.md)包括以下内容：

- [各步骤的内容](./docs/guide.zh-CN.md#各步骤的内容)和[单独运行步骤](./docs/guide.zh-CN.md#单独运行步骤)
- [在云端使用](./docs/guide.zh-CN.md#在云端使用)
- [设置用于测试的真实手机或平板](./docs/guide.zh-CN.md#设置真机)
- [`/forge:review-design`](./docs/guide.zh-CN.md#forgereview-design) 和 [`/forge:review-pr`](./docs/guide.zh-CN.md#forgereview-pr) 的选项，以及在钩子和 CI 中的用法
- [输出语言](./docs/guide.zh-CN.md#输出语言)：使用你对话所用的语言
- [使用的功能](./docs/guide.zh-CN.md#使用的功能)和[环境要求](./docs/guide.zh-CN.md#环境要求)

## 致谢

步骤的顺序参考了 [SuperPowers](https://github.com/obra/superpowers) v7.1.0（obra/superpowers，MIT）。forge 只借鉴了思路，没有复制其文字，也不需要安装 SuperPowers。
