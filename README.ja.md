# trywith-dev-agent-plugins

[English](./README.md) | **日本語** | [中文](./README.zh-CN.md)

AI コーディングエージェント向けの開発用プラグイン集です。**Claude Code・Codex・Cursor・Grok** に対応します。

このリポジトリはプラグインのマーケットプレイスです。プラグインの本体は 1 つだけで、各エージェントは専用のカタログファイルを読み込みます。そのため、同じスキルを 4 つのエージェントで利用できます。

| 名前 | 値 | 使う場面 |
|---|---|---|
| リポジトリ | `TryWith/trywith-dev-agent-plugins` | マーケットプレイスを追加する時 |
| マーケットプレイス | `trywith-dev` | プラグインをインストールする時（`<プラグイン>@trywith-dev`） |

## 提供プラグイン

| プラグイン | できること |
|---|---|
| [`forge`](./plugins/forge/README.ja.md) | GitHub の Issue から、動作確認済みの Pull Request ができるまでを AI が進めます。あなたの承認を待つのは、マージ前の 1 回だけです。設計書のレビューや、PR の最終レビューの準備もできます。 |

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 420}}}%%
flowchart LR
    issue(["Issue"]) --> think["資料の確認、<br/>設計、計画"]
    think --> build["実装、<br/>実際の画面で動作確認"]
    build --> check["PR の作成、<br/>レビュー対応"]
    check --> gate{{"あなたの最終承認"}}
    gate --> done["指示があれば<br/>マージ"]

    classDef person fill:#fde68a,stroke:#b45309,stroke-width:3px,color:#111827
    class gate person
```

インストールしたら、`/forge:develop <Issue 番号>` を実行してください。全体の流れとコマンドの一覧は、[forge の README](./plugins/forge/README.ja.md) を参照してください。

## インストール

### Claude Code

```bash
/plugin marketplace add TryWith/trywith-dev-agent-plugins
/plugin install forge@trywith-dev
```

Claude Code のクラウドセッションで使う場合は、[claude.ai/customize/plugins](https://claude.ai/customize/plugins) でインストールします。[クラウドで使う](./plugins/forge/docs/guide.ja.md#クラウドで使う)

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

複数のマーケットプレイスに `forge` があると Grok に表示された場合は、表示された識別子を付けて `grok plugin install forge@<識別子> --trust` を実行してください。

### Cursor

個人で使う場合は、次を実行します。

```bash
cursor-agent plugin marketplace add https://github.com/TryWith/trywith-dev-agent-plugins
```

そのあと、`cursor-agent` の対話画面で `/plugins` から forge をインストールします。チームで使う場合は、管理者が Cursor のダッシュボードで、このリポジトリをチーム用マーケットプレイスとして取り込みます。

### 更新

マーケットプレイスの更新は、エージェントごとのコマンドで行います。たとえば Claude Code では `/plugin marketplace update trywith-dev` です。

## エージェント別の対応状況

| プラグイン | Claude Code | Codex | Cursor | Grok |
|---|:---:|:---:|:---:|:---:|
| [`forge`](./plugins/forge) | ✅ | ✅ | ✅ | ✅ |

承認前のマージを防ぐフックは、Claude Code だけで動作します。

## 旧マーケットプレイス `trywith` からの移行

このリポジトリの旧名は `TryWith/claude-plugins`、マーケットプレイスの旧名は `trywith` です。次のコマンドで、一度だけ登録し直してください。

```bash
/plugin marketplace remove trywith
/plugin marketplace add TryWith/trywith-dev-agent-plugins
/plugin install forge@trywith-dev
```

## コントリビュート

プラグインを追加する手順は、[`CLAUDE.md`](./CLAUDE.md) の *Adding a plugin* を参照してください。`plugins/` にディレクトリを作り、エージェントごとの manifest と、3 つのカタログファイルへの登録を追加した後、次のチェックを実行します。

```bash
node scripts/check-marketplace.mjs
claude plugin validate . --strict
```

## ライセンス

[Apache-2.0](./LICENSE)
