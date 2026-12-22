# Forge

[English](./README.md) | [日本語](./README.ja.md) | **中文**

一个面向 AI 编程代理的插件（为 Claude Code 编写），把一个 GitHub Issue 分成对照、设计、计划、实现、收尾、验证、监控、复盘（trace、design、plan、implement、finalize、verify、watch、retro）几个步骤，一直做到一个经过验证的 PR。每个步骤都可以单独调用；用 `/forge:develop` 把它们全部串起来，则只在合并之前的关卡处等人。除非你在对话里明确说要合并，forge 不会合并。它还能评审设计文档（`/forge:review-design`），并为人工最终评审做好 PR 的准备（`/forge:review-pr`）。

新的技能（`trace`、`design`、`plan`、`implement`、`verify`、`retro`、`develop`）以及改写后的 `finalize` 和 `watch`，还没有从头到尾运行过。哪些已验证、哪些没验证，见[各代理的可用功能](../../README.zh-CN.md#各代理的可用功能)。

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

## 技能

串联流程的各个步骤，按顺序排列。每一个也都可以单独运行。

| 技能 | 作用 |
|---|---|
| `/forge:trace <issue>` | 打开 Issue 里的每一个链接，逐个列出「是否打开了；没打开的原因」。生成一张对照表：每个画面、状态、操作、权限和跳转各占一行，并注明各自的依据。资料之间有出入而暂定的事项，也全部记录下来。 |
| `/forge:design [<issue>]` | 把对照表变成 `docs/forge/specs/` 下的设计文档。只决定对照表没有定下来的部分，写明每份状态存放在哪里、保留多久，列出输入上限和错误响应，并把对照表的每一行对应到设计中负责它的部分。用 `/forge:review-design` 评审后提交。 |
| `/forge:plan [<design>]` | 把设计文档变成 `docs/forge/plans/` 下按顺序排列的任务计划。每个任务写明它满足的对照表行、涉及的文件，以及确认过能在本机运行的检查。证明对照表的每一行都落在某个任务里。用 `/forge:review-design` 评审后提交。 |
| `/forge:implement [<plan>]` | 按任务逐个实现计划。实现子代理先写测试，评审子代理自己运行该任务的检查，并阅读 diff 周围的代码。只在本地提交，并按文件名逐个添加。 |
| `/forge:finalize [<issue>]` | 先在本机运行 CI 会运行的检查，按文件名提交并 push，创建草稿（draft）PR，正文由对照表和记录生成。接着循环运行 `/code-review --fix`；diff 涉及安全相关部分时，再运行 `/security-review`。单独调用时，最后会运行 `/forge:watch`。 |
| `/forge:verify [<PR>]` | 验证 PR 最新的提交。先运行 CI 的检查，再在浏览器、iOS 模拟器、Android 模拟器或真机上，把对照表的所有画面 × 所有状态跑一遍，并与 Figma 对比。记录保存在该提交的 SHA 之下，为该提交设置提交状态 `forge/verify`，改写 PR 正文中的验证结果部分。只有状态为 `success` 时，才把草稿改为「可评审」。它不改代码，也不 push。 |
| `/forge:watch [<PR>]` | 每 5 分钟检查一次 PR，直到连续两次检查都满足：CI 通过、每个评审讨论串都已回复、没有仍在生效的「要求修改」评审。能修的就修，按文件名提交，先在讨论串里回复再标为已解决。在串联流程中，每次 push 之后都会运行 `/forge:verify`。 |
| `/forge:retro [<PR>]` | 根据一次运行留下的记录进行复盘：统计返工、未确认、被推翻的决定和评审意见的数量，针对每个问题说明哪个步骤本来能拦住它，并提出修复建议。它不会应用任何修复。写出 `retro.md`，以及只含数字的 PR 评论一条（原地改写，重复使用）。 |

串联流程之外，还有 3 个技能：

| 技能 | 作用 |
|---|---|
| `/forge:develop [<issue>]` | 把上面的步骤全部串起来，[见下文](#串联整条流程)。 |
| `/forge:review-design [<path>]` | 判断一份设计文档（spec）或计划（plan）是否可以进入实现。[详见下文。](#forgereview-design) |
| `/forge:review-pr <PR>` | 为人工最终评审准备 PR。不属于串联流程。[详见下文。](#forgereview-pr) |

### 单独调用

```bash
/forge:trace 123
/forge:design 123
/forge:plan
/forge:implement
/forge:finalize
/forge:verify 456
/forge:watch 456
/forge:retro 456
```

单独调用时，串联流程中会写进 `gate.md` 然后继续的问题，会当场问你。如果前面某个步骤的文件不存在，它不会让你先去运行那个步骤，而是自己完成最小的那个前置步骤：没有对照表就运行 `/forge:design 123`，会先从对照开始；没有对照表就运行 `/forge:verify`，会先只做对照。

## 串联整条流程

```bash
/forge:develop 123
```

流程依次为：Issue、trace、design、plan、implement、finalize、verify、watch、**关卡**、retro。每个步骤结束后，不用你问就会汇报。途中不会向你提问：本来要问的事，会先暂定下来（按 Issue 中已有的决定、Figma、文档、现有代码的顺序，取靠前的那个），连同理由写进 `gate.md`，在关卡处一并交给你。

把 `/forge:develop` 完整运行一遍，这里称为一次 run。调用 `/forge:develop` 就等于仅在这次 run 内批准以下事项：切换到工作分支、提交、推送该分支、创建草稿 PR、在评审讨论串里回复，以及 `/forge:verify` 写到 GitHub 的三件事（状态 `forge/verify`、PR 正文的验证结果部分、状态为 `success` 时改为「可评审」）。以下事项**不在**批准范围内：回写 Figma 或任何文档、新建 Issue、在关卡之后把 PR 改为「可评审」、撤销这次 run 对数据或容器所做的改动、合并。这些都只能在关卡之后、有你的明确表态时才会做。

如果对话被压缩了摘要，或你开了新的会话，请不带参数调用 `/forge:develop`：当这个 worktree 里恰好有一次 run 在进行时，它会根据留下的文件接着往下做。

每个 worktree 一次只有一次 run：如果同一个 worktree 里已经有另一次 run 在进行（别的 Issue 的，或别的仓库的），`/forge:develop` 不会再开始第二次，而是停下并指出那一次；该 worktree 里有不止一次 run 在进行时，下面的合并钩子会拒绝任何合并。不同 worktree 的 run 彼此看不到：每个 worktree 把自己的 run 放在自己的 `.forge/` 下，这项检查和钩子都不会去看别的 worktree。被放弃的 run，删掉它的 `active` 文件即可结束。

## 关卡：串联在此等你

串联流程只在合并之前的这里等人。它会交给你：

- 验证过的提交：它的 SHA（与 PR 最新的提交相同），以及该提交上 `forge/verify` 的状态。
- 通过、失败和无法确认的数量，以及拍下的画面（与 Figma 的对比）。
- `gate.md` 的全部条目，按标签分组：`[decide]`（替你做的决定）、`[unopened]`（没人读到的链接）、`[unverified]`（未确认）、`[blocked]`（被拒绝的操作）、`[follow-up]`（这个 Issue 之外的事，附 Issue 草稿标题）、`[waiting]`（只有人才能完成的事）。
- 这次 run 创建、修改或删除过的数据和容器，以及改动前的值。

你在对话里回复。**批准**之后，forge 会：如果你是明知有未确认项而批准的，把 `forge/verify` 设为 `success`（`failure` 仍是 `failure`）；把 PR 改为「可评审」（状态为 `failure` 时不改）；把决定回写到 Figma 或文档；创建你点名的后续 Issue；恢复你点名的数据；运行 `/forge:retro`。**要求修改**，则从与该修改相关的最早步骤重新做起，然后回到关卡。

**除非你在对话里明确说要合并，forge 不会合并。** 想合并时，在关卡处连同方式（squash、merge 或 rebase）一起提出，`/forge:develop` 就会对你批准的那个提交执行一次 `gh pr merge`。没有这个要求，就什么都不会合并。如果批准之后 PR 又有了变动，它会拒绝合并，并请你重新批准新的提交。合并之后再运行一次 `/forge:retro`，复盘评论就会更新到最新。

除了关卡，串联流程在无法继续时也会停下，例如：缺少需要的工具、读不到 PR 最新的提交、另一次 run 正在进行、某个步骤没有完成。它会说明缺了什么、什么被拒绝，然后结束这一轮。你处理好之后，请再次调用 `/forge:develop`，它会接着这次 run 往下做。

## 产物存放位置

主要产物，按存放位置列出：

| 位置 | 内容 | git |
|---|---|---|
| `docs/forge/specs/`、`docs/forge/plans/` | 设计文档和计划 | 提交（随 PR 一起） |
| worktree 中的 `.forge/develop/<owner>/<repo>/<key>/` | `trace.md`（链接清单、暂定的决定和对照表）、`gate.md`、`rulings.md`、`progress.md`、`ledger.md`、`evidence/<SHA>/`（拍下的画面、与 Figma 的对比、结果）、`retro.md`，以及这次 run 的控制文件（`active`、`stage`、`approval`、`answers.md`） | 不提交（`.forge/.gitignore` 的内容是 `*`） |
| GitHub | 提交状态 `forge/verify`、PR 正文（对照表、涉及的共用部分、与设计的差异、本 PR 不涉及的内容、没能打开的链接、验证结果部分）、评审讨论串里的回复、`/forge:watch` 对要求修改的评审留下的评论、`/forge:finalize` 把推迟处理的代码评审意见列出来的评论（仅在有推迟项时），以及一条只含数字的复盘评论 | — |
| Figma、Outline、其他文档 | 回写的决定 | 仅在关卡之后、有你的明确表态时 |

`<key>` 是 `issue-<n>`。对没有 Issue 的 PR 单独调用的技能，使用 `pr-<n>`，再没有就用分支名（`/` 换成 `-`）。

**删除 worktree 会丢失什么。** `.forge/` 之下的所有内容都会随 worktree 一起消失：`retro.md`（分析）、`trace.md`（完整的链接清单、暂定的决定和对照表），以及 `evidence/`（拍下的画面和与 Figma 的对比）。留在 GitHub 上的是：验证了哪个提交以及检查结果（`forge/verify` 和 PR 正文）、创建 PR 时对照表的副本（在 PR 正文里），以及复盘评论里的数字。想保留的内容，请在删除 worktree 之前复制出来。

## 防线

用三道防线拦住两种失误：把「已验证」说成了旧提交的事，以及在你批准之前就合并。

1. **每个技能里的指示。** 在说「完成」之前、把结果交给你之前、写 PR 正文之前，先确认它所说的提交就是 PR 最新的提交。
2. **提交状态 `forge/verify`。** 由 `/forge:verify` 设在它检查过的那个提交上。新的提交在重新验证之前没有这个状态。只要能用 `gh`，任何代理上都有效。
3. **Claude Code 的钩子**（`hooks/hooks.json`，用 `node` 运行）。只在 `/forge:develop` 有一次 run 正在进行时（run 目录里有名为 `active` 的文件）才起作用，不会干扰你的其他工作。
   - `Stop` 钩子：在验证、监控和关卡这几个步骤，只有当这次 run 已有验证记录、且 PR 最新的提交不是最后验证过的那个时，才不让这一轮结束。还没有验证记录，或 `gh` 读不到 PR 时，则允许结束。
   - `PreToolUse` 钩子：除非你批准的就是 PR 当前最新的提交，否则不放行 `gh pr merge`，而且只接受一种固定写法的单条命令。run 进行期间，该命令必须带上 `--match-head-commit <已批准的完整 SHA>`（完整的 40 个字符，不加引号），这样如果在钩子读取 PR 之后又有提交被推送，GitHub 自己就会拒绝这次合并。此外，run 进行期间，同时含有 `gh` 和 `merge` 这个词的命令，即使并不是要合并，也会被拒绝：请把这样的文字写进文件，或放进不含 `gh` 的另一条命令。

钩子拦的是关卡之前的合并。它分辨不出批准文件是不是如实写入的，看不到通过 `curl`、GraphQL API 或 MCP 工具完成的合并；钩子启动失败或超时时，Claude Code 也不会拦下命令。如果必须强制要求人工评审，请使用下面的分支保护。

## 真机的首次准备

在 `/forge:verify` 和 `/forge:review-pr` 里，forge 可以操作真实的手机或平板。只有下面三条同时满足时才会这么做：

1. PR 改动了移动应用的画面（对 `/forge:review-pr` 来说，Issue 的完成条件中要求在设备上测试时也算）。
2. 你做完了下面的首次准备。
3. 设备的 id 已写进 `.forge/devices`。

第 1 条不满足（PR 没有改动移动应用的画面，并且对 `/forge:review-pr` 来说完成条件也没有要求在设备上测试）时，不需要设备，结果记为「不需要」。第 1 条满足而第 2 或第 3 条不满足时，会写明缺了哪一步，并记为「未确认」，绝不会悄悄跳过。Android 模拟器和 iOS 模拟器不是真机，不需要写进 `.forge/devices`（模拟器要先启动，Xcode 要先装好）。

**只使用测试专用的设备。** forge 会把待测的构建装在现有的应用之上，并且只操作这个应用。它不会卸载应用、清除应用数据、更改设备设置，也不会用个人自己的账号登录。尽管如此，操作的仍是 AI，所以请使用专门用于测试、没有放入个人账号和数据的设备。

**Android**

1. 安装 Android platform-tools，让 `adb` 可用。
2. 在设备上打开「设置」「关于手机」，连续点按「版本号」7 次，开启开发者选项。在开发者选项中打开「USB 调试」。
3. 用 USB 连接，在「允许 USB 调试吗？」的提示中允许这台 Mac。
4. 确认 `adb devices` 中该设备显示为 `device`，而不是 `unauthorized`。

**iOS**

1. 安装 Xcode。在设备（iOS 16 及以上）上打开「设置」「隐私与安全性」，打开「开发者模式」。设备会重启。
2. 用 USB 连接，在「要信任此电脑吗？」中点「信任」。
3. 安装 Appium 及其 XCUITest 驱动：`npm install -g appium`，然后 `appium driver install xcuitest`。用 `appium` 启动。
4. 给 WebDriverAgent 签名：`appium driver run xcuitest open-wda` 会在 Xcode 中打开它的项目。在 `WebDriverAgentRunner` target 的 Signing & Capabilities 里选择你的团队。
5. 确认 `xcrun devicectl list devices` 中列出了该设备。

详细步骤见 Appium 自己的文档：[设备准备](https://github.com/appium/appium-xcuitest-driver/blob/master/docs/getting-started/device-setup.md)（其中还要求在「设置」「开发者」里打开「UI 自动化」）和[配置描述文件](https://github.com/appium/appium-xcuitest-driver/blob/master/docs/getting-started/provisioning-profile/index.md)。

**写入设备。** 把设备 id 写进你当前运行所在 worktree 顶层的 `.forge/devices`，每行一个：Android 用 `adb devices` 显示的 serial，iOS 用 `xcrun devicectl list devices` 显示的 `identifier`。这个文件属于某一个 worktree，所以新的 worktree 要重新写一份。不要让它进入 git：PR 的提交自带的 `.forge/devices`，`/forge:review-pr` 不会读取。

```bash
mkdir -p .forge && printf '*\n' > .forge/.gitignore
printf '%s\n' '<device id>' >> .forge/devices
```

## 分支保护（可选）

forge 不会改动仓库的设置。如果希望 GitHub 这一侧也把关，请自己在默认分支上设置分支保护规则（或 ruleset）：

1. 在 Settings 的 Branches（或 Rules）中，为默认分支添加规则。
2. 打开「Require a pull request before merging」，并要求至少 1 个批准。forge 用你的账号创建 PR，而 GitHub 不允许你批准自己的 PR，所以批准必须由另一个人给出。
3. 打开「Require status checks to pass before merging」，并添加 `forge/verify`。它是提交状态，不是 GitHub Actions 的检查。如果列表里没有这个名称，请先用 `/forge:verify` 在某一个 PR 上设置一次。GitHub 只列出过去 7 天内完成过的检查，所以一周没有动静后，这个名称可能又会从列表里消失（这是 GitHub 文档中写的行为，这里没有验证过）。

有了这条规则，状态为 `pending`（没有失败，但还有未确认项）或 `failure` 的提交就不能合并。如果你在关卡处明知有未确认项而批准，forge 会设为 `success`，并把已接受的数量写进状态说明。

## 依赖

forge 不需要其他插件。它用到 Claude Code 的两项功能：

| 命令 | 来源 | 用在 |
|------|------|------|
| `/code-review --fix` | Claude Code 内置 | `/forge:finalize` |
| `/security-review` | Claude Code 内置 Skill | `/forge:finalize` |

`/forge:trace`、`/forge:verify` 以及关卡之后的回写，还会用到你的会话里已有的 Figma、文档、浏览器和模拟器工具；forge 不会安装它们。缺少时，链接会记为「没能打开」，检查会记为「未确认」，并写明缺了什么。

> **关于 `/code-review`:** Claude 能否自行启动它，取决于**运行时的功能开关**，
> 而非 Claude Code 的版本。`/forge:finalize` 会先尝试启动：若当前会话允许，评审即自动运行。
> 若被拒绝：单独调用时，`/forge:finalize` 会暂停并请你输入 `/code-review --fix`
>（每轮评审各一次），完成后自动恢复；在串联流程中，则在 `gate.md` 里写一行
> `[blocked]` 并跳过这次评审。若该命令根本不可用，则跳过评审，并记下这个缺口。
> 其余均不变。

> **关于 SuperPowers:** forge 不需要它。`/forge:review-design` 也能读取 SuperPowers
> 写出的设计文档和计划；判定为 `READY` 的 SuperPowers 计划，如果你装了
> `superpowers:subagent-driven-development` 或 `superpowers:executing-plans`，
> 会交接给它们。

## `/forge:review-design`

`/forge:review-design` 读取一份设计文档（spec）或计划（plan），判断是否可以进入实现。它能读 forge 写的文档（`/forge:design` 在 `docs/forge/specs/` 下写设计文档，`/forge:plan` 在 `docs/forge/plans/` 下写计划），也能读 SuperPowers 写的文档（`superpowers:brainstorming`、`superpowers:writing-plans`）。`/forge:design` 和 `/forge:plan` 会自己调用它；对其他文档请手动调用。

它检查十个方面——完整性、内部一致性、与本仓库的一致性、遗漏视角、可实现性、范围、前提依据、备选方案记录、YAGNI、验收条件——此外还有五项检查：输入上限和错误响应、数据状态的组合、这项改动会使之失实的文档和 API 定义、被改动的共用部分还有谁在使用，以及（仅限 forge 的文档）该 Issue 所对照出的对照表的每一行，是否都由设计或计划承担。最后这一项需要对照文件，而对照文件只存在于运行过 `/forge:trace` 的那个检出里。在没有对照文件的检出中，这一项会被跳过，报告里用一行说明；跳过不算失败。仅当 `Blocker`、`Major` 和未解决的 `Ask` 全部为 0 时才判定为 `READY`。

默认是交互式的：给出判定后，它会把每条发现逐一以选择题卡片的形式呈现给你（应用此修复还是保持原文；若是设计决策，则选哪个方案），然后一次性应用你的回答并重新审查，最多 3 轮。第一张卡片也可以选择改为显示完整报告。加上 `--report-only` 则在报告处停止、不修改文件，hook 或 CI 请使用这一模式；在无法提问的环境（`claude -p`、hook、eval 沙箱）中会自动回落到该模式。若要完全无人值守地运行，请在 `--report-only` 之外显式传入类型可自行判定的路径（位于 `specs/` 或 `plans/` 下，或文件名以 `-design.md` 结尾，但不可同时包含两者）；否则它仍可能询问要审查哪份文档、或它属于哪种类型。`--fix` 出于兼容仍被接受，但行为与默认相同。**从 1.x 升级时：** 若 hook 或 CI 以前不带参数运行 `/forge:review-design <path>`，现在请加上 `--report-only`；不加也能运行，只是因为无头会话没有可供回落的提问工具。

```bash
# 审查最新的设计文档，并逐条以卡片处理发现。同一功能的 spec 与 plan
# 日期相同时，通常会先询问你指的是哪一个。
/forge:review-design

# 仅输出报告——用于 hook 或 CI 门禁
/forge:review-design docs/forge/specs/2026-08-29-foo-design.md --report-only
```

## `/forge:review-pr`

`/forge:review-pr` 为 PR 的最终人工评审做准备。它读取 PR、关联 Issue 的完成标准、**这些 Issue 里的每一个链接**（没能打开的链接会连同原因一起报告，不会被悄悄丢掉）、仓库自身的规则（`CLAUDE.md`、`REVIEW.md`、搭建文档）以及所有一轮评审，然后执行 AI 能够验证的一切——代码、测试、CI 日志、Issue 查询，以及在一次确认后于本地环境中运行 E2E 和浏览器检查。如果 PR 最新的提交上有 `forge/verify` 状态，它就使用该结果；已经准备好并写进 `.forge/devices` 的真机，它会去操作（见上文）。输出为两个 Markdown 文件：一个以 **评审者的完整待办清单**（决策、附预期结果的操作步骤、对 AI 证据的抽查）开头、并将完整检查清单作为附录；另一个是用于提交的评审草稿。两者都写在运行所在 worktree 的 `.forge/review-pr/` 下（在主检出中则为 `.git/forge/review-pr/`），运行时会显示完整路径。在 worktree 中运行时，会在关闭 git hook 的情况下把 PR 的 head 以 detached 方式 checkout 到该 worktree，若已跟踪文件有未提交的改动则会停止；若 PR 修改了 Claude Code 的设置或 `CLAUDE.md`，在你同意运行 PR 的代码之前不会把 head 放到磁盘上。在主检出中不会 checkout 任何内容。`.forge/` 下的文件未被跟踪，其自带的 `.gitignore` 使它们不会被 `git add` 收入，并会随 worktree 一起消失。除非你要求，它不会向 GitHub 发布内容，也不替你做结论；提交前会重新确认 head 提交。搭建环境会在本机运行 PR 的代码，因此会先征求确认；若不搭建环境，请加上 `--no-env`。

```bash
/forge:review-pr https://github.com/OWNER/REPO/pull/123
/forge:review-pr 123 --no-env
```

## 输出语言

消息、通知、提交消息正文、评审回复都会以**你对话所用的语言**返回。无需配置：用日语交流就输出日语，用英语就输出英语。

> **1.6 中已移除：** 早期版本会读取 `FORGE_LANG` 环境变量
> （`FORGE_LANG=en /forge:finalize` 或 `export FORGE_LANG=en`）。现在任何地方
> 都不再读取它，设置了也不会有任何效果。没有替代项——对话所用的语言就是答案，
> 而只是重述这一点的变量，不过是同一事实的第二个存放处。若 shell profile 中
> 仍有 `export FORGE_LANG=…`，可以删掉那一行。

> **不翻译的内容：** 由程序而非人读取的字符串，在任何语言下都保持英文：
> Conventional Commits 前缀（如 `fix:`）、所有表情符号、命令名与文件名，以及
> 各技能从自身输出中读回的内部键。CI 门禁会在 `/forge:review-design` 的输出中
> grep `Verdict:` 和 `NOT READY`，翻译后就会失效。
>
> 这里刻意不列清单。每个这样的字符串都在技能文件的定义处标注，并注明是什么在
> 读取它；在这里再列一份就成了第二个副本，而这类副本在新增一个键时就会过时。

## 前提条件

- **`git`** 和一个 **git 仓库**：forge 从仓库根目录解析所有路径。在这份清单里，`/forge:review-design` 只需要到这一项。
- **`gh`**：已安装，并以有权访问该仓库的账号完成认证。所有读写 PR、Issue 或状态的技能都要用它。
- **`node`**：运行钩子和技能所调用的脚本。forge 没有需要安装的包。
- **`jq`**：技能用它读取 JSON 记录。
- 仓库中已配置 GitHub Actions 等 **CI**：这样 `/forge:finalize`、`/forge:verify`、`/forge:watch` 才有检查可跑、有对象可看。
- **macOS**：只有单独调用 `/forge:watch` 时结尾的桌面通知才需要；没有 `osascript` 时，由终端里的报告代为传达。
- `/forge:review-pr` 必须在 PR 所属仓库的本地克隆中运行（fork 也可以，只要有一个 remote 指向该仓库）；在该克隆的 worktree 中运行时会替你 checkout PR 的 head（在主检出中只 fetch 该 head）。如需搭建验证环境，还需要该仓库自身搭建文档所要求的一切。
- `/forge:verify` 用到的浏览器、模拟器和设备，是待测应用所需要的那些；缺的会写明要做的准备，并记为「未确认」。

## 出处

流程的顺序（设计、计划、实现、验证、收尾、评审）参照 [SuperPowers](https://github.com/obra/superpowers) v7.1.0（obra/superpowers，MIT）。forge 只吸收其中的思路并用自己的话重写，没有复制 SuperPowers 的任何文字。
