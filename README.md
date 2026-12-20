# trywith-dev-agent-plugins

[English](#english) | [日本語](#日本語) | [中文](#中文)

---

## English

Development plugins from TryWith Inc. for AI coding agents — Claude Code, Codex, Cursor and Grok. One repository, one copy of every skill; each agent reads its own catalog (marketplace name: `trywith-dev`).

### Install

| Agent | Add the marketplace | Install forge |
|-------|---------------------|---------------|
| Claude Code | `/plugin marketplace add TryWith/trywith-dev-agent-plugins` | `/plugin install forge@trywith-dev` |
| Codex | `codex plugin marketplace add TryWith/trywith-dev-agent-plugins` | `codex plugin add forge@trywith-dev` |
| Grok | `grok plugin marketplace add TryWith/trywith-dev-agent-plugins` | `grok plugin install forge --trust` |
| Cursor | `cursor-agent plugin marketplace add https://github.com/TryWith/trywith-dev-agent-plugins` (for yourself), or a team admin imports the repository as a team marketplace in the Cursor dashboard | Install forge from that marketplace (`/plugins` in an interactive `cursor-agent` session) |

If Grok reports that several marketplaces provide `forge` (for example the old `trywith` one), install with the pin it prints: `grok plugin install forge@<pin> --trust`. Grok also loads the skills of every marketplace Claude Code has cloned under `~/.claude/plugins/marketplaces/`, and that copy wins over its own install — so after moving Claude Code to `trywith-dev`, Grok picks up the new forge too. Cursor's CLI likewise loads the skills of plugins Claude Code has installed (from `~/.claude/plugins/cache/`), alongside its own.

#### Moving from `TryWith/claude-plugins` (Claude Code)

The marketplace used to be called `trywith`. Re-register it once:

```bash
/plugin marketplace remove trywith
/plugin marketplace add TryWith/trywith-dev-agent-plugins
/plugin install forge@trywith-dev
```

### Plugins

| Plugin | Overview | Commands |
|--------|----------|----------|
| [`forge`](./plugins/forge) | Design-document review, final-review preparation for pull requests, plus post-implementation workflow orchestration: review spec/plan → commit → PR → code-review/security-review → CI/review watch → auto-fix until merge-ready. | `/forge:review-design`, `/forge:review-pr`, `/forge:finalize`, `/forge:watch` |

### What works where

forge was written for Claude Code. On the other agents it installs, but parts of it call Claude Code features those agents do not have.

| | Claude Code | Codex | Cursor | Grok |
|---|---|---|---|---|
| Add the marketplace and install forge | ✅ | ✅ | adding the marketplace with `cursor-agent plugin marketplace add` ✅ (it lists forge); installing forge from it and the team-marketplace import not yet verified; a copy of `plugins/forge` placed in `~/.cursor/plugins/local/` loads (a symlink there does not) | ✅ |
| `review-design`, `review-pr` (skills) | ✅ | ✅ Codex lists and reads both. It has no `AskUserQuestion`, so `review-design` falls back to its report-only mode — a full run on a spec completed with a verdict report (verified) | ✅ Cursor's CLI lists and reads both from the local copy. It has `AskQuestion`, not `AskUserQuestion`, so `review-design` falls back to report-only (a full review run not yet verified) | ✅ Grok lists and reads both, and like Codex falls back to report-only without `AskUserQuestion` (checked with the old `trywith` copy — see the note under Install; a full review run not yet verified) |
| `finalize`, `watch` (commands) | ✅ | not available: Codex does not list them (verified) | not expected to work: they call `/code-review`, `/security-review` and `/commit-commands:commit-push-pr` (not verified) | same as Cursor |

### Contributing

To add a plugin, see *Adding a plugin* in [`CLAUDE.md`](./CLAUDE.md): one directory under `plugins/`, a manifest for each agent, an entry in each of the three catalogs, then `node scripts/check-marketplace.mjs`.

---

## 日本語

株式会社TryWith の、AI コーディングエージェント向け開発用プラグイン集です。Claude Code・Codex・Cursor・Grok に対応します。スキルの本体はこのリポジトリに 1 つだけ置き、各エージェントはそれぞれの目録を読みます（マーケットプレイス名は `trywith-dev`）。

### インストール

| エージェント | マーケットプレイスの追加 | forge のインストール |
|------------|----------------------|-------------------|
| Claude Code | `/plugin marketplace add TryWith/trywith-dev-agent-plugins` | `/plugin install forge@trywith-dev` |
| Codex | `codex plugin marketplace add TryWith/trywith-dev-agent-plugins` | `codex plugin add forge@trywith-dev` |
| Grok | `grok plugin marketplace add TryWith/trywith-dev-agent-plugins` | `grok plugin install forge --trust` |
| Cursor | 自分用には `cursor-agent plugin marketplace add https://github.com/TryWith/trywith-dev-agent-plugins`。チームでは、管理者が Cursor のダッシュボードでこのリポジトリをチーム用マーケットプレイスとして取り込む | そのマーケットプレイスから forge を入れる（`cursor-agent` の対話画面で `/plugins`） |

Grok が「複数のマーケットプレイスが `forge` を提供している」と言った時（旧 `trywith` が残っている時など）は、表示された指定で `grok plugin install forge@<表示された指定> --trust` と入れる。また Grok は、Claude Code が `~/.claude/plugins/marketplaces/` に取り込んだ棚のスキルも読み、そちらが Grok 自身で入れたものより優先されます。Claude Code を `trywith-dev` に移せば、Grok も新しい forge を読みます。 Cursor の CLI も同じように、Claude Code が入れたプラグイン（`~/.claude/plugins/cache/`）のスキルを、自分のものと並べて読み込む。

#### `TryWith/claude-plugins` から移る場合（Claude Code）

マーケットプレイスの旧名は `trywith` です。一度だけ登録し直してください。

```bash
/plugin marketplace remove trywith
/plugin marketplace add TryWith/trywith-dev-agent-plugins
/plugin install forge@trywith-dev
```

### 提供プラグイン

| プラグイン | 概要 | コマンド |
|----------|------|---------|
| [`forge`](./plugins/forge) | 設計書レビュー、PR の最終レビューの準備、実装完了後のワークフローを一括実行: 設計書・計画レビュー → コミット → PR → コードレビュー・セキュリティレビュー → CI・レビュー監視 → 自動修正でマージ可能まで。 | `/forge:review-design`, `/forge:review-pr`, `/forge:finalize`, `/forge:watch` |

### エージェントごとに動くもの

forge は Claude Code 向けに書かれています。ほかのエージェントでも入れられますが、そのエージェントに無い Claude Code の機能を呼ぶ部分があります。

| | Claude Code | Codex | Cursor | Grok |
|---|---|---|---|---|
| マーケットプレイスの追加と forge のインストール | ✅ | ✅ | `cursor-agent plugin marketplace add` での棚の追加は ✅（forge が一覧に出る）。そこからの forge のインストールと、チーム用マーケットプレイスへの取り込みは未確認。`plugins/forge` の写しを `~/.cursor/plugins/local/` に置くと読み込まれる（シンボリックリンクでは読み込まれない） | ✅ |
| `review-design`・`review-pr`（スキル） | ✅ | ✅ 2 つとも一覧に出て、中身も読める。`AskUserQuestion` が無いので、`review-design` はレポートだけを出す形で動く。設計書 1 本を最後まで走らせ、判定つきのレポートが出た（確かめた） | ✅ Cursor の CLI はローカルの写しから 2 つとも一覧に出して読める。あるのは `AskUserQuestion` ではなく `AskQuestion` なので、`review-design` はレポートだけを出す形になる（レビューを最後まで走らせるのは未確認） | ✅ 2 つとも一覧に出て読める。Codex と同じく、`AskUserQuestion` が無いのでレポートだけを出す形になる（インストールの節の注にある旧 `trywith` の写しで確認。レビューを最後まで走らせるのは未確認） |
| `finalize`・`watch`（コマンド） | ✅ | 使えない。Codex の一覧に出ない（確かめた） | 動かない見込み。`/code-review`・`/security-review`・`/commit-commands:commit-push-pr` を呼ぶため（未確認） | Cursor と同じ |

### コントリビュート

プラグインの足し方は [`CLAUDE.md`](./CLAUDE.md) の *Adding a plugin* を見てください。`plugins/` にディレクトリを 1 つ作り、エージェントごとの定義ファイルと 3 つの目録のエントリを書いて、`node scripts/check-marketplace.mjs` を通します。

---

## 中文

TryWith 公司面向 AI 编程代理的开发用插件集，支持 Claude Code、Codex、Cursor 和 Grok。每个技能在本仓库中只保留一份，各代理读取各自的目录（市场名称：`trywith-dev`）。

### 安装

| 代理 | 添加市场 | 安装 forge |
|------|---------|-----------|
| Claude Code | `/plugin marketplace add TryWith/trywith-dev-agent-plugins` | `/plugin install forge@trywith-dev` |
| Codex | `codex plugin marketplace add TryWith/trywith-dev-agent-plugins` | `codex plugin add forge@trywith-dev` |
| Grok | `grok plugin marketplace add TryWith/trywith-dev-agent-plugins` | `grok plugin install forge --trust` |
| Cursor | 个人使用：`cursor-agent plugin marketplace add https://github.com/TryWith/trywith-dev-agent-plugins`；团队使用：由团队管理员在 Cursor 控制台中将该仓库导入为团队市场 | 从该市场安装 forge（在 `cursor-agent` 交互界面中使用 `/plugins`） |

如果 Grok 提示有多个市场提供 `forge`（例如旧的 `trywith` 仍在），请使用它给出的标识安装：`grok plugin install forge@<标识> --trust`。此外，Grok 也会读取 Claude Code 克隆到 `~/.claude/plugins/marketplaces/` 下的市场中的技能，并且这些副本优先于 Grok 自己安装的版本；因此将 Claude Code 迁移到 `trywith-dev` 后，Grok 也会使用新的 forge。 Cursor 的 CLI 同样会读取 Claude Code 已安装插件（`~/.claude/plugins/cache/` 下）的技能，并与自己的插件一起加载。

#### 从 `TryWith/claude-plugins` 迁移（Claude Code）

市场原名为 `trywith`。请重新注册一次：

```bash
/plugin marketplace remove trywith
/plugin marketplace add TryWith/trywith-dev-agent-plugins
/plugin install forge@trywith-dev
```

### 提供插件

| 插件 | 概要 | 命令 |
|------|------|------|
| [`forge`](./plugins/forge) | 设计文档评审、PR 最终评审准备，以及实现后工作流一键执行：评审设计文档/计划 → 提交 → PR → 代码评审/安全评审 → CI/评审监控 → 自动修复至可合并。 | `/forge:review-design`, `/forge:review-pr`, `/forge:finalize`, `/forge:watch` |

### 各代理的可用功能

forge 是为 Claude Code 编写的。其他代理也可以安装，但其中部分功能调用了这些代理所没有的 Claude Code 功能。

| | Claude Code | Codex | Cursor | Grok |
|---|---|---|---|---|
| 添加市场并安装 forge | ✅ | ✅ | 使用 `cursor-agent plugin marketplace add` 添加市场 ✅（可列出 forge）；从中安装 forge 以及导入团队市场尚未验证；将 `plugins/forge` 的副本放到 `~/.cursor/plugins/local/` 下即可加载（符号链接不会被加载） | ✅ |
| `review-design`、`review-pr`（技能） | ✅ | ✅ Codex 能列出并读取这两个技能。由于没有 `AskUserQuestion`，`review-design` 会退回到只输出报告的模式；已对一份设计文档完整运行，并输出了带结论的报告（已验证） | ✅ Cursor 的 CLI 能从本地副本列出并读取这两个技能。它只有 `AskQuestion` 而没有 `AskUserQuestion`，因此 `review-design` 会退回到只输出报告的模式（完整评审运行尚未验证） | ✅ Grok 能列出并读取这两个技能，与 Codex 一样在没有 `AskUserQuestion` 时退回到只输出报告的模式（使用“安装”一节说明中提到的旧 `trywith` 副本验证；完整评审运行尚未验证） |
| `finalize`、`watch`（命令） | ✅ | 不可用：Codex 不会列出它们（已验证） | 预计无法运行：会调用 `/code-review`、`/security-review` 和 `/commit-commands:commit-push-pr`（尚未验证） | 同 Cursor |

### 贡献

添加插件的方法见 [`CLAUDE.md`](./CLAUDE.md) 的 *Adding a plugin*：在 `plugins/` 下新建一个目录，为每个代理编写清单文件，在三个目录文件中各添加一条，然后运行 `node scripts/check-marketplace.mjs`。
