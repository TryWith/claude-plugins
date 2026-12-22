# Forge

[English](./README.md) | [日本語](./README.ja.md) | **中文**

给 forge 一个 GitHub Issue 编号，它就会一直做到经过验证的 PR：阅读资料、设计、制定计划、编写代码、创建 PR、在真实画面上验证，并回复评审。它只在合并之前等你一次；除非你明确说要合并，它不会合并。

这是一个面向 AI 编程代理的插件，为 Claude Code 编写。

> **还没有从头到尾运行过。** 整条流程、单独调用的每个步骤以及钩子都是如此。哪些已经验证，见[各代理的可用功能](../../README.zh-CN.md#各代理的可用功能)。

## 整体流程

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 420}}}%%
flowchart TD
    issue(["GitHub Issue"]) --> trace["<b>trace（对照）</b><br/>打开所有链接，生成对照表"]
    trace --> design["<b>design（设计）</b><br/>编写设计文档"]
    design --> plan["<b>plan（计划）</b><br/>拆成按顺序排列的任务"]
    plan --> implement["<b>implement（实现）</b><br/>逐个任务：先测试，再代码，再评审"]
    implement --> finalize["<b>finalize（收尾）</b><br/>在本机运行 CI 检查，push，创建草稿 PR，评审代码"]
    finalize --> verify["<b>verify（验证）</b><br/>用最新的提交运行应用，与 Figma 对比"]
    verify --> watch["<b>watch（监控）</b><br/>等待 CI，修复，回复评审"]
    watch -->|"有新的提交"| verify
    watch -->|"没有问题，或需要人处理"| gate{{"<b>关卡</b><br/>你查看结果并回复"}}
    gate -->|"要求修改"| design
    gate -->|"批准"| after["把决定回写到文档<br/>只有你要求时才合并"]
    after --> retro["<b>retro（复盘）</b><br/>回顾这次的过程"]

    classDef person fill:#fde68a,stroke:#b45309,stroke-width:3px,color:#111827
    class gate person
```

只有黄色的方框会等你。如果无法继续（缺少工具、某个步骤没有完成等），它会提前停下并说明原因。

## 快速开始

1. **安装**（以 Claude Code 为例，其他代理见[安装](../../README.zh-CN.md#安装)）：

   ```bash
   /plugin marketplace add TryWith/trywith-dev-agent-plugins
   /plugin install forge@trywith-dev
   ```

2. **在目标仓库中打开 Claude Code**，并给出 Issue 编号。建议使用专门的 git worktree：

   ```bash
   /forge:develop 123
   ```

3. **等到关卡。** 每个步骤结束后它都会汇报，途中不会提问。本来要问的事会先暂定下来，在关卡处一并给你看。

4. **在关卡处回复**，用平常的话就可以。见[在关卡处要做什么](#在关卡处要做什么)。

如果会话被关闭、被压缩成摘要，或中途停下，请不带编号调用 `/forge:develop`，它会从中断处继续。

**需要准备** `git`、`gh`（已登录）、`node`、`jq`，以及仓库的 CI。不需要其他插件。[完整清单](./docs/guide.zh-CN.md#前提条件)

## 该用哪个命令

| 想做的事 | 命令 |
|---|---|
| 从 Issue 一直做到经过验证的 PR | `/forge:develop 123` |
| 打开所有链接，弄清 Issue 到底要求什么 | `/forge:trace 123` |
| 编写设计文档 | `/forge:design 123` |
| 把设计变成任务计划 | `/forge:plan` |
| 按计划实现 | `/forge:implement` |
| 提交、push、创建 PR 并评审代码 | `/forge:finalize` |
| 在真实画面上验证 PR 最新的提交 | `/forge:verify 456` |
| 监控 CI 和评审，直到全部处理完 | `/forge:watch 456` |
| 回顾哪里出了问题、为什么 | `/forge:retro 456` |
| 判断设计文档或计划是否可以开始实现 | `/forge:review-design` |
| 在你做最终评审之前，先为别人的 PR 做好准备 | `/forge:review-pr 456` |

`123` 是 Issue 编号，`456` 是 PR 编号。单独调用某个步骤时，它会当场提问，而不是等到关卡。[每个步骤做什么](./docs/guide.zh-CN.md#各个步骤)

## 在关卡处要做什么

你会看到验证过的提交、通过和失败的项目、与 Figma 并排的画面，以及尚未了结的条目清单：

| 标签 | 含义 |
|---|---|
| `[decide]` | 它替你做的决定 |
| `[unopened]` | 没人读到的链接 |
| `[unverified]` | 它没能确认的事 |
| `[blocked]` | 被拒绝的操作 |
| `[follow-up]` | 这个 Issue 之外的事 |
| `[waiting]` | 只有人才能完成的事 |

看完后回复：

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 420}}}%%
flowchart LR
    gate{{"你的回复"}} -->|"批准"| a["把 PR 改为可评审，<br/>把决定回写到文档"]
    gate -->|"批准，并用 squash 合并"| b["先做同样的事，再对你批准的<br/>提交执行一次合并"]
    gate -->|"请修改这里"| c["回到设计或计划重新做，<br/>然后再次来到关卡"]

    classDef person fill:#fde68a,stroke:#b45309,stroke-width:3px,color:#111827
    class gate person
```

如果有检查失败，即使你批准，PR 也仍是草稿。如果批准之后 PR 又有变动，forge 不会合并，而是请你批准新的提交。[关卡的详细说明](./docs/guide.zh-CN.md#关卡串联在此等你)

## 哪些事不问就做，哪些不会

| 调用 `/forge:develop` 即允许 | 只在关卡之后、你明确说了才做 |
|---|---|
| 切换到工作分支、提交、推送该分支 | 合并 |
| 创建草稿 PR 并填写正文 | 回写 Figma 或文档 |
| 在评审讨论串里回复 | 新建 Issue |
| 设置状态 `forge/verify`，并在其为 `success` 时把 PR 改为「可评审」 | 在关卡之后把 PR 改为「可评审」 |
| | 撤销对数据或容器所做的改动 |

在 Claude Code 上，一次 run（`/forge:develop` 的一次完整运行）进行期间，钩子也会拒绝你没有批准的合并。但钩子有局限；如果要由 GitHub 强制执行，请使用分支保护。[防线](./docs/guide.zh-CN.md#防线) · [分支保护](./docs/guide.zh-CN.md#分支保护可选)

## 文件存放在哪里

| 位置 | 内容 | 是否保留 |
|---|---|---|
| `docs/forge/specs/`、`docs/forge/plans/` | 设计文档和计划 | 保留（随 PR 一起提交） |
| GitHub 上的 PR | 对照表、验证结果、状态 `forge/verify` | 保留 |
| worktree 中的 `.forge/` | 拍下的画面、完整的链接清单、复盘 | **不保留。** 不进入 git，删除 worktree 时一起消失 |

`.forge/` 中想保留的内容，请在删除 worktree 之前复制出来。[完整清单](./docs/guide.zh-CN.md#产物存放位置)

## 更多说明

细节见[指南](./docs/guide.zh-CN.md)：

- [每个步骤做什么](./docs/guide.zh-CN.md#各个步骤)，以及[单独调用某个步骤](./docs/guide.zh-CN.md#单独调用某个步骤)
- [在真实手机或平板上验证：首次准备](./docs/guide.zh-CN.md#真机的首次准备)
- [`/forge:review-design`](./docs/guide.zh-CN.md#forgereview-design) 和 [`/forge:review-pr`](./docs/guide.zh-CN.md#forgereview-pr)：选项，以及在 hook 或 CI 中的用法
- [输出语言](./docs/guide.zh-CN.md#输出语言)：用你对话所用的语言回答
- [依赖](./docs/guide.zh-CN.md#依赖)和[前提条件](./docs/guide.zh-CN.md#前提条件)

## 出处

流程的顺序参照 [SuperPowers](https://github.com/obra/superpowers) v7.1.0（obra/superpowers，MIT）。forge 只吸收其中的思路并用自己的话来写，没有复制 SuperPowers 的任何文字，也不需要安装 SuperPowers。
