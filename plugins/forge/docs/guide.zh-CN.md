# forge 详细指南

[English](./guide.md) | [日本語](./guide.ja.md) | **中文**

本指南是 [forge README](../README.zh-CN.md) 的补充。请先阅读 README，再根据需要查看相应内容。

- [各步骤的内容](#各步骤的内容)
- [单独运行步骤](#单独运行步骤)
- [运行完整流程](#运行完整流程)
- [最终批准](#最终批准)
- [文件保存位置](#文件保存位置)
- [防止误合并](#防止误合并)
- [设置真机](#设置真机)
- [分支保护（可选）](#分支保护可选)
- [在云端使用](#在云端使用)
- [使用的功能](#使用的功能)
- [`/forge:review-design`](#forgereview-design)
- [`/forge:review-pr`](#forgereview-pr)
- [输出语言](#输出语言)
- [环境要求](#环境要求)

## 各步骤的内容

以下按 `/forge:develop` 的运行顺序排列。每个步骤也可以单独运行。

| 技能 | 内容 |
|---|---|
| `/forge:trace <issue>` | 打开 Issue 中的所有链接，列出是否成功打开以及失败的原因。生成需求清单（在文件和 PR 中的标题为 `Trace table`）：每个界面、状态、操作、权限和页面跳转各占一行，并注明依据的资料。资料相互矛盾时所做的临时决定也会全部记录。 |
| `/forge:debug [<issue> \| <出现的问题>]` | 在修复之前，先查明缺陷或测试失败的原因。先确认该行为是否符合需求，再在本地复现，并逐一验证可能的原因。记录原因及证据、应修复的位置，以及存在相同原因的其他位置。不修改代码，为复现而改动的数据会恢复原状。如果无法复现或找不到原因，会如实报告，不做猜测。在 `/forge:develop` 中，只有 Issue 报告的是缺陷时才会运行。 |
| `/forge:design [<issue>]` | 根据需求清单，在 `docs/forge/specs/` 中编写设计文档。只决定需求中尚未明确的内容。写明数据和界面状态保存在哪里、保存多久，以及输入上限和错误响应，并标明每条需求由设计的哪一部分覆盖。在编写代码之前，还会列出测试用例（步骤、预期结果、验证方式），并用表格标明每条需求在哪些角度（正常、状态、上限、错误、权限、重复或同时操作、对其他位置的影响）有用例，以及其余角度为何不需要。之后由另一个 AI 查找遗漏的用例。用 `/forge:review-design` 评审后提交。 |
| `/forge:plan [<design>]` | 根据设计文档，在 `docs/forge/plans/` 中编写开发计划。每个任务列出对应的需求、要修改的文件，以及已确认可在当前环境运行的检查。确认每条需求都包含在某个任务中。用 `/forge:review-design` 评审后提交。 |
| `/forge:implement [<plan>]` | 逐个完成计划中的任务。负责开发的子代理先按测试用例编写测试，再编写代码，途中发现的用例可以追加；负责评审的子代理运行检查，并连同周边代码一起审查改动。只在本地提交，并逐个指定文件。 |
| `/forge:finalize [<issue>]` | 先在本地完成所有确认，最后才创建 PR。运行与 CI 相同的检查，指定文件提交，然后反复运行 `/code-review --fix`；如果改动涉及安全，还会运行 `/security-review`。接着用 `/forge:verify --local` 在浏览器、模拟器或真机上测试所有界面和状态。发现的缺陷会修复并重新测试，最多 2 次。之后才推送，并创建附有测试结果的草稿 PR。单独运行时，只有存在需求清单才会测试界面，最后会运行 `/forge:watch`。 |
| `/forge:verify [<PR>]` | 测试 PR 的最新提交。运行 CI 检查后，在浏览器、iOS 模拟器、Android 模拟器或真机上逐一查看需求清单中的所有界面和状态，并与 Figma 对比。对于仓库规范规定以代码为准的属性（例如颜色），差异不算失败。结果按提交的 SHA 保存，同时设置提交状态 `forge/verify`，并更新 PR 描述中的测试结果，附上所测界面的截图。附上之前会逐张检查，含有个人信息或密码的截图不会附上。在公开仓库中，只有得到你的同意才会附上截图。只有状态为 `success` 时，才将草稿 PR 设为可评审。不修改代码，也不推送。加上 `--local` 时，在推送之前测试本地的提交，不向 GitHub 写入任何内容。加上 `--publish <PR>` 时，不重新测试，直接把该结果更新到 PR。 |
| `/forge:watch [<PR>]` | 每 5 分钟检查一次 PR，直到连续两次确认 CI 已通过（如果所有检查都被跳过，则报告 CI 未运行）、所有评审评论都已回复，且没有「Changes requested」的评审。能修复的会修复，并指定文件提交。对评审评论先回复，再标为已解决。在 `/forge:develop` 中，每次推送后都会运行 `/forge:verify`。 |
| `/forge:retro [<PR>]` | 根据工作记录进行复盘。统计返工、未验证事项、被更改的决定和评审意见的数量，指出每个问题本可以在哪个步骤避免，并针对仓库的 `CLAUDE.md` 或 AI 的记忆提出改进建议。不会自动实施这些建议。全部内容会显示在对话中，并保存到 `retro.md`。不会发布到 PR 或 Issue。 |

### 创建 Issue 之前使用的技能

`/forge:develop` 不会运行以下两个技能。它们需要你的回答，请单独运行。

| 技能 | 内容 |
|---|---|
| `/forge:spec [<想法> \| <issue> \| <文档>]` | 与你一起决定做什么：界面、状态、操作、权限、文案和规则。可以从想法开始，也可以从要求做设计的 Issue（逐一解决未决定的事项）或已有的设计文档（对比修改前后，并说明对其他文档、代码和进行中的 Issue 的影响）开始。先查看仓库，提议要编写哪些资料、保存在哪里，由你决定。如果仓库已有规定，则按规定执行并告知你。界面先用文字图确定内容；然后在得到你的同意后，在 Figma 中单独的草稿区域画出来，供你确认外观，现有界面保持不变。小改动会省略这一步。展示所有要写入的位置，在你批准后写入正式的界面和设计文档。最后对比各份资料，报告不一致之处。没有你的指示，不会删除任何内容。 |
| `/forge:issue [<主题> \| <链接> \| <改动或缺陷> \| <issue>]` | 查找与某个主题（例如 `菜单`）有关的 Issue，与设计文档和代码进行对比，列出已完成、进行中、已计划和缺少的部分。如果已有 Issue，则提议直接使用、补全或拆分；如果没有，则提议新建。通常只建一个 Issue，只有在规模、发布顺序或应用不同等理由下才拆分，并说明顺序和可以同时进行的部分。遵循仓库的 Issue 模板，只询问缺少的信息。正文得到批准后才创建或修改 Issue。 |

`/forge:spec` 决定做什么，`/forge:design` 根据 Issue 决定怎么做。

## 单独运行步骤

```bash
/forge:trace 123
/forge:debug 123
/forge:design 123
/forge:plan
/forge:implement
/forge:finalize
/forge:verify 456
/forge:watch 456
/forge:retro 456
```

在 `/forge:develop` 中，问题会记录到 `gate.md`，工作继续进行。单独运行某个步骤时，它会当场逐一提问。如果缺少前面步骤生成的文件，它会自动完成最低限度的前置工作。例如，没有需求清单时运行 `/forge:design 123`，会先梳理需求。`/forge:verify` 也只会先梳理需求。

## 运行完整流程

```bash
/forge:develop 123
```

顺序为 Issue、trace、debug（仅当 Issue 报告缺陷时）、design、plan、implement、finalize、verify、watch、**最终批准**、retro。如果无法确认缺陷的原因，不会凭猜测修复，而是停止并说明情况。**只有在本地完成测试之后才会创建 PR：** finalize 在推送之前运行 verify。如果有无法测试的项目（例如没有连接真机），PR 会保持草稿状态，并在描述中列出这些项目。每个步骤完成后都会汇报，中途不会提问。需要做决定时，会按 Issue 中的决定、Figma、其他文档、现有代码的优先顺序采用临时方案，连同理由记录到 `gate.md`，并在最终批准时一并列出。开始开发之前，在没有冲突等问题时，会把默认分支的最新内容合入工作分支。如果其中的更改使某个临时决定的理由不再成立，会在编写代码之前重新决定。

运行 `/forge:develop`，即表示你批准在本次工作中执行以下操作：切换到工作分支、将默认分支的最新内容合入该分支、提交、推送该分支、创建草稿 PR、回复评审评论，以及 `/forge:verify` 对 GitHub 的三项更新（提交状态 `forge/verify`、PR 描述中的测试结果和截图，以及状态为 `success` 时将 PR 设为可评审）。这**不包括**：更新 Figma 或文档、创建新的 Issue、在最终批准后将 PR 设为可评审、还原对数据或容器所做的更改，以及合并。这些操作只会在最终批准之后、你提出要求时执行。

如果对话被压缩成摘要，或者要在新会话中继续，请运行不带参数的 `/forge:develop`。如果该 worktree 中只有一项工作正在进行，forge 会根据保存的文件继续。

每个 worktree 同一时间只能进行一项工作。如果同一 worktree 中已有其他工作正在进行（其他 Issue 或其他仓库），`/forge:develop` 不会开始新的工作，而是停止并告诉你是哪一项。如果有两项或以上的工作正在进行，后文所述的钩子会拒绝所有合并。其他 worktree 中的工作不在检查范围内，因为每个 worktree 都把记录保存在自己的 `.forge/` 中。要结束已放弃的工作，请删除其 `active` 文件。

## 最终批准

`/forge:develop` 只在合并前的这一处等待你。按以下顺序进行：

1. 用几句话说明**结果**，并告诉你有几件事需要决定（最多 5 件）。
2. **逐一确认需要决定的事项。** 每一项都有说明、选项和建议；有助于理解时还会附上图示，例如当前界面与修改后界面的对比、流程图或表格。如果其余各项都按建议处理，请回复“全部按建议”。
3. **请求批准。** 列出你的决定、未能验证的内容、批准后会执行的操作，以及可以直接发送的回复示例。只有对这条消息的回复才算批准。

如果会话中途结束，再次运行 `/forge:develop` 即可从尚未回答的问题继续。完整报告以 `gate-report.md` 保存在工作记录目录中，内容如下：

- 测试过的提交的 SHA（即 PR 的最新提交），以及该提交上 `forge/verify` 的状态。
- PR 落后默认分支多少个提交，以及两边都修改过的文件。
- 通过、失败和未能验证的数量，以及与 Figma 对比的截图。
- `gate.md` 中的所有事项，按标签分组；重复的事项和已在后续步骤中解决的事项会单独列出：`[decide]`（替你做出的临时决定）、`[unopened]`（无法打开的链接）、`[unverified]`（未能验证的内容）、`[blocked]`（被拒绝的操作）、`[follow-up]`（不属于此 Issue 范围的事项，附建议的 Issue 标题）、`[waiting]`（只有人才能完成的事项）。
- 工作中创建、修改或删除的数据和容器，以及更改前的值。

请在对话中回复。**批准**后，forge 会：如果你接受了未验证的事项，将 `forge/verify` 设为 `success`（`failure` 不会改变）；将 PR 设为可评审，如果随后启动了 CI，则等待其结果；把决定更新到 Figma 或文档；创建你选定的 Issue；还原你选定的数据；最后运行 `/forge:retro`。如果报告中有失败的项目，批准即表示你也接受这些失败，PR 仍会设为可评审。如果随后的 CI 失败，forge 会修复能修复的问题，并再次请求你批准。如果希望 PR 保持草稿状态，请在回复中说明。**要求修改**时，会从受影响的最早步骤重新开始，然后再次请求最终批准。

**没有你的指示，forge 不会合并。** 如需合并，请在最终批准时指定方式（squash、merge 或 rebase）。`/forge:develop` 会对你批准的提交运行一次 `gh pr merge`。如果批准后 PR 有新的提交，它不会合并，而是请你重新批准。

无法继续时，forge 也会在最终批准之前停止，例如：缺少 `git`、`gh` 或 `jq`，无法读取 PR 的最新提交，有其他工作正在进行，或某个步骤未完成。它会说明缺少什么或什么操作被拒绝。解决后再次运行 `/forge:develop` 即可继续。

## 文件保存位置

主要文件按保存位置列出如下：

| 保存位置 | 内容 | 是否由 git 管理 |
|---|---|---|
| `docs/forge/specs/`、`docs/forge/plans/` | 设计文档和计划 | 是（随 PR 一起提交）。如果仓库不用 git 管理这类工作文档，则只保留在本地 |
| worktree 中的 `.forge/develop/<owner>/<repo>/<key>/` | `trace.md`（链接列表、临时决定、需求清单）、`cause.md`（缺陷的原因）、`gate.md`、`rulings.md`、`progress.md`、`ledger.md`、`testcases.md`（开发过程中追加的测试用例）、`evidence/<SHA>/`（截图、与 Figma 的对比、测试结果）、`retro.md`，以及用于记录进度的文件（`active`、`stage`、`approval`、`answers.md`） | 否（`.forge/.gitignore` 的内容为 `*`） |
| GitHub | 提交状态 `forge/verify`、PR 描述（需求清单、修改的共用代码、与设计的差异、此 PR 不修改的内容、无法打开的链接、测试结果）、对评审评论的回复、`/forge:watch` 对要求修改的评审所发的评论、`/forge:finalize` 列出暂不处理的评审意见的评论（仅在有此类意见时） | — |
| worktree 中的 `.forge/spec/<topic>/`、`.forge/issue/<topic>/` | `/forge:spec` 和 `/forge:issue` 的草稿和笔记 | 否 |
| Figma、Outline、其他文档 | 更新到其中的决定 | 仅在最终批准之后、你提出要求时。`/forge:spec` 会写入你批准的位置 |

`<key>` 为 `issue-<n>`。针对没有 Issue 的 PR 单独运行步骤时，使用 `pr-<n>`；如果也没有 PR，则使用分支名（`/` 替换为 `-`）。

**删除 worktree 后会丢失的内容。** `.forge/` 中的所有内容会随 worktree 一起删除，包括 `retro.md`（复盘分析）、`trace.md`（链接列表、临时决定、需求清单）和 `evidence/`（所有截图以及与 Figma 的对比）。GitHub 上会保留：测试过的提交及其结果（`forge/verify` 和 PR 描述）、附在 PR 上的截图，以及 PR 描述中的需求清单（最后一次更新描述时的内容）。复盘不会保留在 GitHub 上。需要保留的文件，请在删除之前复制出来。

## 防止误合并

forge 通过以下三种方式，防止把旧提交的测试结果当作最新结果，以及在你批准之前合并。

1. **各技能中的指示。** 在报告完成、展示结果或编写 PR 描述之前，先确认所指的提交是 PR 的最新提交。
2. **提交状态 `forge/verify`。** 由 `/forge:verify` 设置在测试过的提交上。新提交在重新测试之前没有此状态。任何能使用 `gh` 的代理都可以使用。
3. **Claude Code 的钩子**（`hooks/hooks.json`，使用 `node` 运行）。只在 `/forge:develop` 的工作进行期间（工作目录中有 `active` 文件时）生效，不影响其他工作。
   - `Stop` 钩子：在功能测试、处理 CI 和评审、最终批准这几个步骤中，只有当已有测试结果，且 PR 的最新提交不是最后测试过的提交时，才会阻止 AI 结束本轮回复。如果还没有测试结果，或 `gh` 无法读取 PR，则允许结束。
   - `PreToolUse` 钩子：除非你批准的是 PR 当前的最新提交，否则拒绝 `gh pr merge`。只接受固定格式的单条命令。工作进行期间，命令必须包含 `--match-head-commit <已批准提交的 SHA>`（完整的 40 个字符，不加引号）；这样，如果在钩子检查之后又有新提交被推送，GitHub 会拒绝合并。工作进行期间，任何同时包含 `gh` 和 `merge` 的命令都会被拒绝，即使目的不是合并。请将这类文字写入文件，或放在不包含 `gh` 的其他命令中。

钩子只能防止最终批准之前的合并。它无法判断批准记录是否属实，也检测不到通过 `curl`、GraphQL API 或 MCP 工具进行的合并。此外，如果钩子启动失败或超时，Claude Code 不会阻止命令。如果必须经过人工评审，请按下文设置分支保护。

## 设置真机

`/forge:verify` 和 `/forge:review-pr` 可以操作真实的手机或平板，但必须同时满足以下三个条件：

1. PR 修改了移动应用的界面。对于 `/forge:review-pr`，Issue 的完成条件要求在设备上测试时也适用。
2. 已完成下述设置。
3. 设备 ID 已登记在 `.forge/devices` 中。

如果不满足第 1 条，则不需要真机，结果为「不需要」。如果满足第 1 条，但不满足第 2 条或第 3 条，则结果为「未验证」，并列出缺少的准备工作，不会在不告知的情况下跳过。Android 模拟器和 iOS 模拟器不是真机，无需登记到 `.forge/devices`。请提前启动 Android 模拟器，并确保 Xcode 可以使用。

**请只使用测试专用设备。** forge 会将待测版本覆盖安装到现有应用上，并且只操作该应用。它不会卸载应用、清除应用数据、更改设备设置，也不会使用个人账号登录。由于操作设备的是 AI，请使用没有个人账号和数据的设备。

**Android**

1. 安装 Android platform-tools，确保可以使用 `adb`。
2. 在设备上打开「设置」→「关于手机」，连续点按「版本号」7 次，启用开发者选项。然后在开发者选项中打开「USB 调试」。
3. 用 USB 连接设备，在出现「允许 USB 调试吗？」时允许这台 Mac。
4. 运行 `adb devices`，确认设备显示为 `device`，而不是 `unauthorized`。

**iOS**

1. 安装 Xcode。在设备（iOS 16 或更高版本）上打开「设置」→「隐私与安全性」，打开「开发者模式」。设备会重新启动。
2. 用 USB 连接设备，在出现「要信任此电脑吗？」时点按「信任」。
3. 安装 Appium 及其 XCUITest 驱动：先运行 `npm install -g appium`，再运行 `appium driver install xcuitest`。使用 `appium` 启动。
4. 为 WebDriverAgent 签名：运行 `appium driver run xcuitest open-wda`，Xcode 会打开其项目。在 `WebDriverAgentRunner` target 的「Signing & Capabilities」中选择你的团队。
5. 运行 `xcrun devicectl list devices`，确认列表中有该设备。

详细步骤请参阅 Appium 官方文档：[设备设置](https://github.com/appium/appium-xcuitest-driver/blob/master/docs/getting-started/device-setup.md)（其中还包括在「设置」→「开发者」中打开「UI 自动化」）和[配置描述文件](https://github.com/appium/appium-xcuitest-driver/blob/master/docs/getting-started/provisioning-profile/index.md)。

**登记设备。** 在所用 worktree 根目录下的 `.forge/devices` 中写入设备 ID，每行一个。Android 使用 `adb devices` 显示的序列号，iOS 使用 `xcrun devicectl list devices` 显示的 `identifier`。每个 worktree 都需要单独的文件。请不要将它添加到 git：`/forge:review-pr` 不会使用 PR 提交中包含的 `.forge/devices`。

```bash
mkdir -p .forge && printf '*\n' > .forge/.gitignore
printf '%s\n' '<device id>' >> .forge/devices
```

## 分支保护（可选）

forge 不会更改仓库设置。如果希望 GitHub 也能防止误合并，请为默认分支设置分支保护规则（或规则集）：

1. 在「Settings」的「Branches」（或「Rules」）中，为默认分支添加规则。
2. 打开「Require a pull request before merging」，并要求至少 1 个批准。forge 使用你的账号创建 PR，而 GitHub 不允许批准自己的 PR，因此需要由其他人批准。
3. 打开「Require status checks to pass before merging」，并添加 `forge/verify`。它是提交状态，不是 GitHub Actions 检查。如果列表中没有，请先对任意一个 PR 运行 `/forge:verify`。GitHub 只列出过去 7 天内完成的检查，因此超过一周未使用时，它可能会从列表中消失（这是 GitHub 文档中说明的行为，forge 尚未验证）。

设置此规则后，状态为 `pending`（没有失败，但有未验证的事项）或 `failure` 的提交无法合并。如果你在最终批准时接受未验证的事项，forge 会将状态设为 `success`，并在状态说明中记录接受的数量。

## 在云端使用

除了在本地使用，forge 也可以在 Claude Code 的云端会话（[claude.ai/code](https://claude.ai/code)）中运行。命令和流程相同。

1. **将 GitHub 连接到 Claude**，只需一次：为目标仓库授权 Claude 的 GitHub App，或在本地的 Claude Code 中运行 `/web-setup`。无需创建令牌，也不要在云端环境中设置 `GH_TOKEN`：它不能解除下面的限制，而且使用同一环境的其他人可能读到它。
2. **为云端会话安装 forge**：在 [claude.ai/customize/plugins](https://claude.ai/customize/plugins) 中添加市场 `TryWith/trywith-dev-agent-plugins`，再添加 `forge`。在本地安装的插件，以及仓库设置中指定的插件，在云端不会使用。
3. **用目标仓库新建会话**，运行 `/forge:develop 123`。如果 Issue 在另一个仓库中，请把该仓库也加入会话。

云端的不同之处：

| | 本地 | 云端 |
|---|---|---|
| GitHub 操作 | `gh` | forge 自带的小型 `gh`，只通过云端允许的 GitHub API 完成同样的操作。仅在云端使用 |
| 提交状态 `forge/verify` | 设置 | **无法设置。** 结果写在 PR 描述中，最终批准时会给出从本地设置该状态的命令。如果仓库要求 `forge/verify`，请在合并前运行该命令 |
| 在 PR 中附上截图 | `gh` 支持时附上 | 不附上 |
| iOS、Android 和真机测试 | 可以 | 记为「未验证」 |
| 在 GitHub 页面上手动添加的 Issue 关联 | 可以读取 | 无法读取，请在 PR 描述中写 `Closes #123` |
| 合并后的分支 | 按你的要求删除 | 请在 GitHub 上删除 |

云端会话的文件可能会消失，`.forge/` 和未推送的提交也会随之丢失。如果 PR 已经创建，请在新会话中运行 `/forge:develop 123`：forge 会根据 PR 重建记录，重新测试，并再次请求最终批准。

读取、评论、解决讨论、设为可评审和合并，都已分别在云端会话中试过。完整流程已用一个不含界面的小 Issue 运行到最终批准之前；批准之后的步骤尚未试过。[已验证的范围](../../../docs/forge/agent-support.md)（英文）

## 使用的功能

forge 不需要其他插件，但会使用 Claude Code 的两项功能：

| 命令 | 提供方 | 使用它的技能 |
|------|------|------|
| `/code-review --fix` | Claude Code 内置功能 | `/forge:finalize` |
| `/security-review` | Claude Code 附带的技能 | `/forge:finalize` |

`/forge:trace`、`/forge:verify` 以及最终批准后的文档更新，还会使用你的会话中可用的 Figma、文档、浏览器和模拟器工具。forge 不会安装这些工具。缺少工具时，链接会记为「无法打开」，测试会记为「未验证」，并说明缺少什么。

> **关于 `/code-review`：** AI 能否自动启动它，取决于运行时的功能设置，而不是
> Claude Code 的版本。`/forge:finalize` 会先尝试自动启动。如果被拒绝，单独运行时
> 会暂停，请你输入 `/code-review --fix`（每次评审输入一次），评审结束后自动继续；
> 在 `/forge:develop` 中，则在 `gate.md` 中记录一条 `[blocked]`，并跳过评审。
> 如果该命令完全不可用，也会记录已跳过评审，然后继续。

> **关于 SuperPowers：** forge 不需要它。`/forge:review-design` 也可以评审用
> SuperPowers 编写的设计文档和计划。如果 SuperPowers 的计划被判定为 `READY`，
> 并且已安装 `superpowers:subagent-driven-development` 或
> `superpowers:executing-plans`，则会交给它们执行。

## `/forge:review-design`

读取设计文档（spec）或计划（plan），判断是否可以进入开发。`/forge:design` 和 `/forge:plan` 会自动使用它。对于其他文档，请手动运行。

```bash
# 评审最新的设计文档，并逐条确认发现的问题。如果同一功能的 spec 和 plan
# 日期相同，通常会先询问要评审哪一个。
/forge:review-design

# 只输出报告（用于钩子和 CI）
/forge:review-design docs/forge/specs/2026-08-29-foo-design.md --report-only
```

**可评审的文档。** forge 编写的文档（`docs/forge/specs/`、`docs/forge/plans/`），以及 SuperPowers 编写的文档（`superpowers:brainstorming`、`superpowers:writing-plans`）。

**检查内容。**

- 十个方面：完整性、文档内部的一致性、与仓库的一致性、遗漏、是否具体到可以开发、范围、假设的依据、是否考虑过其他方案、YAGNI（没有不必要的功能）、验收条件。
- 输入上限和错误响应。
- 数据状态的组合。
- 因改动而过时的文档和 API 定义。
- 被修改的共用代码在其他地方的使用情况。
- 含测试用例列表的 forge 设计文档：遗漏的用例、排除某个角度的理由是否有误、过于含糊的预期结果。
- 仅限 forge 的文档：设计或计划是否覆盖需求清单的每一行。这需要用到只存在于运行过 `/forge:trace` 的工作目录中的文件。没有该文件时会跳过此项，并在报告中用一行说明，不算作失败。

**判定。** 只有在没有 `Blocker`、`Major` 和未解决的 `Ask` 时，才判定为 `READY`。

**判定之后。** 以选择题的形式逐条显示发现的问题：应用修改还是保留原文；如果是设计决策，则选择哪个方案。之后统一应用你的回答并重新评审，最多 3 次。在第一题中，也可以选择查看完整报告。

**在钩子和 CI 中使用。**

- 加上 `--report-only` 后，只输出报告，不修改文件。在无法提问的环境中（`claude -p`、钩子、eval 沙箱），会自动采用这种方式。
- 如需完全自动运行，还应指定能够判断文档类型的路径：位于 `specs/` 或 `plans/` 下，或以 `-design.md` 结尾，但不能同时包含 `specs/` 和 `plans/`。否则，它可能会询问要评审哪份文档或文档的类型。
- `--fix` 仍可使用，但没有任何效果。
- **从 1.x 升级：** 如果以前的任务不带选项运行 `/forge:review-design <path>`，请加上 `--report-only`。不加也能运行，但这只是因为自动运行的会话没有提问工具。

## `/forge:review-pr`

为 PR 的最终人工评审做准备。AI 能检查的内容全部由它检查，只列出需要人来判断的内容。它不决定是否批准，除非你要求，也不会向 GitHub 发布任何内容。

```bash
/forge:review-pr https://github.com/OWNER/REPO/pull/123
/forge:review-pr 123 --no-env
```

**读取的内容。** PR、相关 Issue 的完成条件、**这些 Issue 中的所有链接**（无法打开的链接会连同原因一起报告）、仓库的规则（`CLAUDE.md`、`REVIEW.md`、环境搭建说明），以及之前的所有评审。

**检查的内容。** 代码、测试、CI 日志和 Issue。征得你同意后，还会搭建本地环境，运行 E2E 测试并在浏览器中检查。如果 PR 的最新提交设置了 `forge/verify` 状态，则使用该结果。只有在真机已完成设置和登记时才会操作它（[设置真机](#设置真机)）。

**输出。** 两个 Markdown 文件，运行时会显示完整路径。

1. 以 **评审者需要完成的全部事项** 开头的资料：需要做的决定、附有预期结果的操作步骤，以及对 AI 检查结果的抽查。最后附有完整的检查清单。
2. 评审评论的草稿。

文件保存在 worktree 的 `.forge/review-pr/` 中（在普通工作目录中则为 `.git/forge/review-pr/`）。`.forge/` 中的文件不受 git 管理，会随 worktree 一起删除。

**对本机的影响。**

- 搭建环境会在本机运行 PR 的代码，因此会先征求你的同意。使用 `--no-env` 可以跳过。
- 在 worktree 中运行时，会在其中检出 PR 的最新提交（detached HEAD，并禁用 git 钩子）。如果受 git 管理的文件有未提交的更改，则会停止。
- 如果 PR 修改了 Claude Code 的设置或 `CLAUDE.md`，在你同意运行 PR 的代码之前不会检出。
- 在普通工作目录中，不会检出任何内容。
- 在你提交评审之前，会再次确认 PR 的最新提交。

## 输出语言

消息、通知、提交信息的正文和评审回复都使用**你对话所用的语言**。无需设置：用日语交流就输出日语，用英语交流就输出英语。

> **1.6 中已移除：** 早期版本可以通过环境变量 `FORGE_LANG` 指定语言
> （`FORGE_LANG=en /forge:finalize` 或 `export FORGE_LANG=en`）。现在已不再使用，
> 设置后也没有效果。由于 forge 会自动使用对话的语言，因此没有替代设置。
> 如果 shell 配置文件中仍有 `export FORGE_LANG=…`，可以删除该行。

> **不翻译的文字：** 供程序读取的文字在任何语言下都保持英文，包括 Conventional
> Commits 前缀（如 `fix:`）、所有表情符号、命令名、文件名，以及各技能从自身输出中
> 读取的键。例如，如果 CI 任务会在 `/forge:review-design` 的输出中查找 `Verdict:`
> 或 `NOT READY`，翻译后就会失效。
>
> 这里没有列出这些文字。它们都在各技能的文件中定义，并注明由什么读取。
> 如果另外维护一份清单，新增键时就容易过时。

## 环境要求

- **`git`** 和 **git 仓库**：forge 以仓库根目录为基准解析路径。如果只使用 `/forge:review-design`，有这些就够了。
- **`gh`**：已安装，并使用有权访问该仓库的账号登录。所有处理 PR、Issue 或提交状态的技能都需要它。要在 PR 中附上截图，`gh pr edit` 必须支持 `--attach`（已在 2.105.0 上确认）。版本较旧时，截图仅保留在本地。
- **`node`**：用于运行钩子和技能使用的脚本。无需安装其他软件包。
- **`jq`**：技能用它读取 JSON 记录。
- 仓库的 **CI**（如 GitHub Actions）：`/forge:finalize`、`/forge:verify` 和 `/forge:watch` 会运行其中的检查并读取结果。
- 保存设计资料的服务（Figma、Outline 等）的 **MCP 服务器**：需已连接并登录。forge 通过 MCP 读写这些服务。如有缺少，会告知是哪一个。GitHub 是例外，使用 `gh`。
- **macOS**：仅在单独运行 `/forge:watch` 时，用于完成后的桌面通知。没有 `osascript` 时，只会在终端中显示报告。
- 请在 PR 所属仓库的本地克隆中运行 `/forge:review-pr`。如果是 fork，需要有指向该仓库的 remote。建议在 worktree 中运行：在 worktree 中会检出 PR 的最新提交，在普通工作目录中则只获取（fetch）。如需搭建测试环境，还要准备该仓库搭建说明中要求的内容。
- `/forge:verify` 需要被测应用所要求的浏览器、模拟器或真机。如有缺少，会说明需要做的准备，并将结果记为「未验证」。
