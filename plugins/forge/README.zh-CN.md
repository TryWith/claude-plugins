# Forge

[English](./README.md) | [日本語](./README.ja.md) | **中文**

在实现前评审设计文档，并将既有开发命令编排起来，从 PR 创建到 CI / 评审监控直至自动修复一并完成的 AI 编程代理插件（为 Claude Code 编写）。

## 安装

```bash
# Claude Code
/plugin marketplace add TryWith/trywith-dev-agent-plugins
/plugin install forge@trywith-dev

# Codex
codex plugin marketplace add TryWith/trywith-dev-agent-plugins
codex plugin add forge@trywith-dev

# Grok
grok plugin marketplace add TryWith/trywith-dev-agent-plugins
grok plugin install forge --trust
```

在 Cursor 中，个人使用时运行 `cursor-agent plugin marketplace add https://github.com/TryWith/trywith-dev-agent-plugins`；团队使用时由团队管理员将该仓库导入为团队市场。forge 是为 Claude Code 编写的：其他代理上可运行的范围，以及如何从旧市场 `trywith` 迁移，请见[各代理的可用功能](../../README.zh-CN.md#各代理的可用功能)。

## 依赖命令

使用前需确保以下命令可用:

| 命令 | 来源 |
|------|------|
| `/commit-commands:commit-push-pr` | `commit-commands` 插件 |
| `/code-review --fix` | Claude Code 内置 |
| `/security-review` | Claude Code 内置 Skill |

> **关于 `/code-review`:** Claude 能否自行启动它，取决于**运行时的功能开关**，
> 而非 Claude Code 的版本。Step 2 会先尝试启动：若当前会话允许，评审即自动运行；
> 仅当被拒绝时才暂停并提示你输入 `/code-review --fix`（每轮评审各一次），完成后
> 自动恢复流程。若该命令根本不可用（未找到或已禁用），则发出警告并跳过 Step 2。
> 上述任一情况下其余步骤均不变。

> **关于 `/forge:review-design`:** 它不需要上述任何依赖命令——只读取一个
> Markdown 文件（当你接受某项修复时改写同一个文件），因此在原生 Claude Code 上
> 即可运行。`superpowers` 插件是可选的，
> 只涉及流程的两端：它生成供本命令评审的设计文档与实现计划，并提供判定为
> `READY` 的实现计划所交接到的 `superpowers:subagent-driven-development` /
> `superpowers:executing-plans` 技能。

## 使用方法

完成实现后，运行:

```bash
/forge:finalize
```

将执行:

1. `/commit-commands:commit-push-pr` — 提交、推送、创建 PR
2. `/code-review --fix` — 会话允许时自动启动，被拒绝时才请你在每轮评审各输入一次；随后自动提交所应用的修复并重新评审直至无问题。评审报告了但**未修复**的问题不会被丢弃：确属缺陷的由 Claude 修复并重新评审，超出本次范围的则作为 PR 评论发布，从而在本次运行结束后仍然保留
3. `/security-review` — 条件执行：仅当 diff 涉及安全相关部分时运行；严重/高自动修复，中/低交由用户判断
4. PR 监控循环（每 5 分钟一次，连续 2 次全部通过即结束）
   - CI 失败 → 自动修复
   - CI 等待审批 / 卡住 → 检测并通知（不再静默等待至上限）
   - 评审评论 → 自动响应
   - Changes Requested → 自动响应
5. macOS 桌面通知

## 命令一览

| 命令 | 用途 |
|------|------|
| `/forge:finalize` | 完整工作流 |
| `/forge:watch` | 仅 PR 监控循环 |
| `/forge:review-design` | 实现前审查 superpowers 的设计文档与实现计划 |
| `/forge:review-pr` | 为 PR 的最终人工评审做准备 |

`/forge:review-design` 读取由 `superpowers:brainstorming` 生成的设计文档
（spec）或由 `superpowers:writing-plans` 生成的实现计划（plan），判断是否
可以进入实现阶段。它检查十个方面——完整性、内部一致性、与本仓库的一致性、
遗漏视角、可实现性、范围、前提依据、备选方案记录、YAGNI、验收条件——仅当
`Blocker`、`Major` 和未解决的 `Ask` 全部为 0 时才判定为 `READY`。

默认是交互式的：给出判定后，它会把每条发现逐一以选择题卡片的形式呈现给你
（应用此修复还是保持原文；若是设计决策，则选哪个方案），然后一次性应用你的
回答并重新审查，最多 3 轮。第一张卡片也可以选择改为显示完整报告。加上
`--report-only` 则在报告处停止、不修改文件，hook 或 CI 请使用这一模式；在无法
提问的环境（`claude -p`、hook、eval 沙箱）中会自动回落到该模式。若要完全无人
值守地运行，请在 `--report-only` 之外显式传入类型可自行判定的路径（位于
`specs/` 或 `plans/` 下，或文件名以 `-design.md` 结尾，但不可同时包含两者）；
否则它仍可能询问要审查哪份文档、或它属于哪种类型。`--fix` 出于兼容仍被接受，
但行为与默认相同。**从 1.x 升级时：** 若 hook 或 CI 以前不带参数运行
`/forge:review-design <path>`，现在请加上 `--report-only`；不加也能运行，只是
因为无头会话没有可供回落的提问工具。

```bash
# 审查最新的设计文档，并逐条以卡片处理发现。在 superpowers 的标准布局中，
# 同一功能的 spec 与 plan 日期相同，因此通常会先询问你指的是哪一个。
/forge:review-design

# 仅输出报告——用于 hook 或 CI 门禁
/forge:review-design docs/superpowers/specs/2026-08-29-foo-design.md --report-only
```

与 superpowers 配合的典型流程：

```
superpowers:brainstorming  →  /forge:review-design  →  superpowers:writing-plans
                                                    →  /forge:review-design
                                                    →  实现
```

`/forge:review-pr` 为 PR 的最终人工评审做准备。它读取 PR、关联 Issue 的
完成标准、仓库自身的规则（`CLAUDE.md`、`REVIEW.md`、搭建文档）以及所有一轮评审，
然后执行 AI 能够验证的一切——代码、测试、CI 日志、Issue 查询，以及在一次确认后
于本地环境中运行 E2E 和浏览器检查。输出为两个 Markdown 文件：一个以 **评审者的
完整待办清单**（决策、附预期结果的操作步骤、对 AI 证据的抽查）开头、并将完整
检查清单作为附录；另一个是用于提交的评审草稿。两者都写在运行所在 worktree 的
`.forge/review-pr/` 下（在主检出中则为 `.git/forge/review-pr/`），运行时会显示完整
路径。在 worktree 中运行时，会在关闭 git hook 的情况下把 PR 的 head 以 detached 方式
checkout 到该 worktree，若已跟踪文件有未提交的改动则会停止；若 PR 修改了 Claude Code
的设置或 `CLAUDE.md`，在你同意运行 PR 的代码之前不会把 head 放到磁盘上。在主检出中不
会 checkout 任何内容。`.forge/` 下的文件未被跟踪，其自带的 `.gitignore` 使它们不会被 `git add` 收入，并会随 worktree 一起消失。除非你要求，它不会向
GitHub 发布内容，也不替你做结论；提交前会重新确认 head 提交。搭建环境会在
本机运行 PR 的代码，因此会先征求确认；若不搭建环境，请加上 `--no-env`。

```bash
/forge:review-pr https://github.com/OWNER/REPO/pull/123
/forge:review-pr 123 --no-env
```

## 输出语言

消息、通知、提交消息正文、评审回复都会以**你对话所用的语言**返回。无需配置：
用日语交流就输出日语，用英语就输出英语。

> **1.6 中已移除：** 早期版本会读取 `FORGE_LANG` 环境变量
> （`FORGE_LANG=en /forge:finalize` 或 `export FORGE_LANG=en`）。现在任何地方
> 都不再读取它，设置了也不会有任何效果。没有替代项——对话所用的语言就是答案，
> 而只是重述这一点的变量，不过是同一事实的第二个存放处。若 shell profile 中
> 仍有 `export FORGE_LANG=…`，可以删掉那一行。

> **不翻译的内容：** 由程序而非人读取的字符串，在任何语言下都保持英文：
> Conventional Commits 前缀（如 `fix:`）、所有表情符号、命令名与文件名，以及
> 各命令从自身输出中读回的内部键。CI 门禁会在 `/forge:review-design` 的输出中
> grep `Verdict:` 和 `NOT READY`，翻译后就会失效。
>
> 这里刻意不列清单。每个这样的字符串都在命令文件的定义处标注，并注明是什么在
> 读取它；在这里再列一份就成了第二个副本，而这类副本在新增一个键时就会过时。

## 前提条件

`/forge:review-design` 只需要一件事：一个 **git 仓库**。它从仓库根目录解析
所有路径，因此必须在仓库内运行；下面列出的其余项均与它无关。

`/forge:review-pr` 必须在 PR 所属仓库的本地克隆中运行（fork 也可以，只要有一个
remote 指向该仓库）；在该克隆的 worktree 中运行时会替你 checkout PR 的 head（在主
检出中只 fetch 该 head）。还需要已安装并以具备仓库读取权限的账号认证的 `gh` CLI；如需
搭建验证环境，还需要该仓库自身搭建文档所要求的一切。

`/forge:finalize` 与 `/forge:watch` 则额外需要：

- 已安装并完成认证的 `gh` CLI
- macOS（如需使用通知功能）
- 仓库中已配置 GitHub Actions 等 CI
- 上述「依赖命令」全部可用
