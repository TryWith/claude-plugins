# trywith-dev-agent-plugins

[English](./README.md) | **日本語** | [中文](./README.zh-CN.md)

株式会社TryWith の、AI コーディングエージェント向け開発用プラグイン集です。**Claude Code・Codex・Cursor・Grok** に対応します。

このリポジトリはプラグインのマーケットプレイスです。プラグインの本体はここに 1 つだけ置き、各エージェントはそれぞれ用の目録を読みます。そのため、同じスキルを 4 つのエージェントに入れられます。

| 名前 | 値 | 使う場面 |
|---|---|---|
| リポジトリ | `TryWith/trywith-dev-agent-plugins` | マーケットプレイスを追加する時 |
| マーケットプレイス | `trywith-dev` | プラグインを入れる時（`<プラグイン>@trywith-dev`） |

## 提供プラグイン

| プラグイン | できること | スキルとコマンド |
|---|---|---|
| [`forge`](./plugins/forge/README.ja.md) | 実装前の設計書レビュー、PR を人が最終確認するための準備、実装後のワークフロー（コミット → PR → コードレビュー → セキュリティレビュー → CI・レビューの監視 → マージできるまで自動修正）。 | スキル: `review-design`, `review-pr`<br>コマンド（Claude Code のみ）: `finalize`, `watch` |

## インストール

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

Grok が「複数のマーケットプレイスが `forge` を提供している」と言った時は、表示された指定を付けて `grok plugin install forge@<指定> --trust` で入れてください。

### Cursor

自分用には次を実行します。

```bash
cursor-agent plugin marketplace add https://github.com/TryWith/trywith-dev-agent-plugins
```

そのあと、`cursor-agent` の対話画面で `/plugins` から forge を入れます。チームで使う場合は、管理者が Cursor のダッシュボードで、このリポジトリをチーム用マーケットプレイスとして取り込みます。

### 更新

マーケットプレイスの更新は、エージェントごとのコマンドで行います。たとえば Claude Code では `/plugin marketplace update trywith-dev` です。

## エージェントごとに動くもの

スキルはどのエージェントでも動きます。forge は Claude Code 向けに書かれているため、Claude Code の機能を呼ぶ部分はほかのエージェントでは動きません。

| | Claude Code | Codex | Cursor | Grok |
|---|---|---|---|---|
| マーケットプレイスの追加 | ✅ | ✅ | ✅ | ✅ |
| forge のインストール | ✅ | ✅ | 未確認 | ✅ |
| `review-design`・`review-pr` | ✅ | ✅ レポートのみ | ✅ レポートのみ | ✅ レポートのみ |
| `finalize`・`watch` | ✅ | ❌ | ❌ | ❌ |

- **レポートのみ** — `AskUserQuestion` が無いエージェントでは、`review-design` は指摘を 1 件ずつ尋ねず、レポートを出して止まります。Codex では最後まで走らせて確かめました。Cursor と Grok では、スキルが一覧に出て読めることまで確かめています（最後まで走らせるのは未確認）。
- **`finalize`・`watch`** はコマンドで、Codex はコマンドを読みません。また Claude Code の機能（`/code-review`・`/security-review`・`/commit-commands:commit-push-pr`）を呼ぶため、Cursor と Grok でも動かない見込みです（未確認）。
- **Cursor での forge のインストール** — マーケットプレイスを追加すると forge が一覧に出ますが、そこから入れるのは未確認です。`plugins/forge` の写しを `~/.cursor/plugins/local/` に置くと読み込まれます（シンボリックリンクでは読み込まれません）。
- **Grok と Cursor は Claude Code のプラグインも読みます。** Grok は Claude Code が取り込んだマーケットプレイス（`~/.claude/plugins/marketplaces/`）のスキルを読み、自分で入れたものより優先します。Cursor の CLI は Claude Code が入れたプラグイン（`~/.claude/plugins/cache/`）を読みます。Claude Code も使う場合は、Claude Code も `trywith-dev` にしておくと、どのエージェントも同じ forge を使います。

## 旧マーケットプレイス `trywith` から移る場合

このリポジトリの旧名は `TryWith/claude-plugins`、マーケットプレイスの旧名は `trywith` です。一度だけ登録し直してください。

```bash
/plugin marketplace remove trywith
/plugin marketplace add TryWith/trywith-dev-agent-plugins
/plugin install forge@trywith-dev
```

## コントリビュート

プラグインの足し方は [`CLAUDE.md`](./CLAUDE.md) の *Adding a plugin* に従ってください。要点は、`plugins/` にディレクトリを 1 つ作り、エージェントごとの定義ファイルと 3 つの目録のエントリを書いて、次を通すことです。

```bash
node scripts/check-marketplace.mjs
claude plugin validate . --strict
```

## ライセンス

[Apache-2.0](./LICENSE)
