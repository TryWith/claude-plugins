# devforge-agents

[English](#english) | [日本語](#日本語) | [中文](#中文)

---

## English

Development plugins from TryWith Inc. for AI coding agents — Claude Code, Codex, Cursor and Grok. One repository, one copy of every skill; each agent reads its own catalog (marketplace name: `trywith-dev`).

### Install

| Agent | Add the marketplace | Install forge |
|-------|---------------------|---------------|
| Claude Code | `/plugin marketplace add TryWith/devforge-agents` | `/plugin install forge@trywith-dev` |
| Codex | `codex plugin marketplace add TryWith/devforge-agents` | `codex plugin add forge@trywith-dev` |
| Grok | `grok plugin marketplace add TryWith/devforge-agents` | `grok plugin install forge --trust` |
| Cursor | A team admin imports the GitHub repository `TryWith/devforge-agents` as a team marketplace in the Cursor dashboard | Install forge from that marketplace |

#### Moving from `TryWith/claude-plugins` (Claude Code)

The marketplace used to be called `trywith`. Re-register it once:

```bash
/plugin marketplace remove trywith
/plugin marketplace add TryWith/devforge-agents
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
| Add the marketplace and install forge | ✅ | ✅ | not yet verified | ✅ |
| `review-design`, `review-pr` (skills) | ✅ | installs; running it not yet verified (choice cards are Claude Code-only, so expect plain-text questions) | not yet verified | same as Codex |
| `finalize`, `watch` (commands) | ✅ | not expected to work: Codex may not list `commands/` at all, and both call `/code-review`, `/security-review` and `/commit-commands:commit-push-pr` (not verified) | not expected to work: they call those Claude Code commands (not verified) | same as Cursor |

### Contributing

To add a plugin, see *Adding a plugin* in [`CLAUDE.md`](./CLAUDE.md): one directory under `plugins/`, a manifest for each agent, an entry in each of the three catalogs, then `node scripts/check-marketplace.mjs`.

---

## 日本語

株式会社TryWith の、AI コーディングエージェント向け開発用プラグイン集です。Claude Code・Codex・Cursor・Grok に対応します。スキルの本体はこのリポジトリに 1 つだけ置き、各エージェントはそれぞれの目録を読みます（マーケットプレイス名は `trywith-dev`）。

### インストール

| エージェント | マーケットプレイスの追加 | forge のインストール |
|------------|----------------------|-------------------|
| Claude Code | `/plugin marketplace add TryWith/devforge-agents` | `/plugin install forge@trywith-dev` |
| Codex | `codex plugin marketplace add TryWith/devforge-agents` | `codex plugin add forge@trywith-dev` |
| Grok | `grok plugin marketplace add TryWith/devforge-agents` | `grok plugin install forge --trust` |
| Cursor | チームの管理者が Cursor のダッシュボードで、GitHub のリポジトリ `TryWith/devforge-agents` をチーム用マーケットプレイスとして取り込む | 取り込んだマーケットプレイスから forge を入れる |

#### `TryWith/claude-plugins` から移る場合（Claude Code）

マーケットプレイスの旧名は `trywith` です。一度だけ登録し直してください。

```bash
/plugin marketplace remove trywith
/plugin marketplace add TryWith/devforge-agents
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
| マーケットプレイスの追加と forge のインストール | ✅ | ✅ | 未確認 | ✅ |
| `review-design`・`review-pr`（スキル） | ✅ | 入る。実行は未確認（選択肢カードは Claude Code の機能なので、文章での質問になる見込み） | 未確認 | Codex と同じ |
| `finalize`・`watch`（コマンド） | ✅ | 動かない見込み。Codex は `commands/` をそもそも一覧に出さない可能性があり、どちらも `/code-review`・`/security-review`・`/commit-commands:commit-push-pr` を呼ぶ（未確認） | 動かない見込み。それらの Claude Code のコマンドを呼ぶため（未確認） | Cursor と同じ |

### コントリビュート

プラグインの足し方は [`CLAUDE.md`](./CLAUDE.md) の *Adding a plugin* を見てください。`plugins/` にディレクトリを 1 つ作り、エージェントごとの定義ファイルと 3 つの目録のエントリを書いて、`node scripts/check-marketplace.mjs` を通します。

---

## 中文

TryWith 公司面向 AI 编程代理的开发用插件集，支持 Claude Code、Codex、Cursor 和 Grok。每个技能在本仓库中只保留一份，各代理读取各自的目录（市场名称：`trywith-dev`）。

### 安装

| 代理 | 添加市场 | 安装 forge |
|------|---------|-----------|
| Claude Code | `/plugin marketplace add TryWith/devforge-agents` | `/plugin install forge@trywith-dev` |
| Codex | `codex plugin marketplace add TryWith/devforge-agents` | `codex plugin add forge@trywith-dev` |
| Grok | `grok plugin marketplace add TryWith/devforge-agents` | `grok plugin install forge --trust` |
| Cursor | 由团队管理员在 Cursor 控制台中，将 GitHub 仓库 `TryWith/devforge-agents` 导入为团队市场 | 从该市场安装 forge |

#### 从 `TryWith/claude-plugins` 迁移（Claude Code）

市场原名为 `trywith`。请重新注册一次：

```bash
/plugin marketplace remove trywith
/plugin marketplace add TryWith/devforge-agents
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
| 添加市场并安装 forge | ✅ | ✅ | 尚未验证 | ✅ |
| `review-design`、`review-pr`（技能） | ✅ | 可安装；运行尚未验证（选项卡片是 Claude Code 的功能，预计改为文字提问） | 尚未验证 | 同 Codex |
| `finalize`、`watch`（命令） | ✅ | 预计无法运行：Codex 可能根本不列出 `commands/`，且两者都会调用 `/code-review`、`/security-review` 和 `/commit-commands:commit-push-pr`（尚未验证） | 预计无法运行：会调用这些 Claude Code 命令（尚未验证） | 同 Cursor |

### 贡献

添加插件的方法见 [`CLAUDE.md`](./CLAUDE.md) 的 *Adding a plugin*：在 `plugins/` 下新建一个目录，为每个代理编写清单文件，在三个目录文件中各添加一条，然后运行 `node scripts/check-marketplace.mjs`。
