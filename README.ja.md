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

forge は Claude Code 向けに作られているため、Claude Code の機能を使う部分は、ほかのエージェントでは動作しないことがあります。確認済みのものと未確認のものを、次の表に示します。

| | Claude Code | Codex | Cursor | Grok |
|---|---|---|---|---|
| マーケットプレイスの追加 | ✅ | ✅ | ✅ | ✅ |
| forge のインストール | ✅ | ✅ | 未確認 | ✅ |
| `review-design`・`review-pr` | ✅ | ✅ レポートのみ | ✅ レポートのみ | ✅ レポートのみ |
| `develop`・`trace`・`design`・`plan`・`implement`・`verify`・`retro` | 通しで 1 回実行 | 未確認 | 未確認 | 未確認 |
| `finalize`・`watch`（コマンドからスキルに変更） | 通しで 1 回実行 | 未確認 | 未確認 | 未確認 |
| `debug`・`issue`・`spec` | 未確認 | 未確認 | 未確認 | 未確認 |
| フック：古い確認結果のまま終了するのを防ぐフックと、承認前のマージを防ぐフック | 一部確認 | manifest に `"hooks": {}`（効果は未確認） | 未確認 | 未確認 |

- **レポートのみ**：指摘を 1 件ずつ確認するための質問ツールがないため、`review-design` はレポートを出力して終了します。
- **通しで 1 回実行**：実際の Issue で、全工程を 1 回実行しました。その後の変更（PR を作る前に動作確認する順番など）は、静的なチェックと単体テストだけを行っています。
- **未確認**：そのエージェントでは、まだ試していません。
- **フックは Claude Code だけです。** ほかのエージェントでも、各スキルの指示とコミットステータス `forge/verify` は利用できます。

<details>
<summary>確認した範囲の詳細</summary>

- **レポートのみ** — `AskUserQuestion` がないエージェントでは、`review-design` は指摘を 1 件ずつ確認せず、レポートを出力して終了します。Codex では、最後まで実行できることを確認しました。Cursor と Grok では、スキルが一覧に表示され、読み込めることまで確認しています（最後までの実行は未確認）。この ✅ は、`review-design` と `review-pr` が forge の文書、リンク、実機、`forge/verify` に対応する前の結果です。その後、評価テスト（`plugins/forge/evals/BASELINE.md`）は再実行しておらず、判定パターンのチェックだけを行っています。
- **通しで 1 回実行** — 2026-12-22 に、Web アプリの Issue で `/forge:develop` を実行し、Issue の確認から最終承認、振り返りまで進みました。マージと実機での確認は含みません。また、動作確認の前に PR を作る、以前の順番での実行です。新しい各工程の単独実行は未確認です。`PreToolUse` フックは動作し、マージではないコマンドを 2 回拒否しました。実際のマージを拒否する場面と、`Stop` フックが終了を防ぐ場面は未確認です。スキルとフックは `claude plugin validate --strict` に合格しており、フックとスクリプトには `node --test` のテストがあります。
- **`finalize`・`watch`** は以前はコマンドで、Codex はコマンドを読みませんでした。現在はスキルなので、ほかのエージェントも `review-design` と同じように読み込みますが、動作は未確認です。この 2 つは Claude Code の機能（`/code-review`・`/security-review`）を使用し、`/forge:develop` ではサブエージェントと Claude Code の iOS シミュレーターのツールも使用します。いずれも、Codex・Cursor・Grok では未確認です。
- **フックは Claude Code だけです。** forge のフック（`plugins/forge/hooks/hooks.json`）は、Claude Code の `Stop` と `PreToolUse` の 2 つのイベントを使用します。Codex の manifest には、フックを読み込ませないために `"hooks": {}` と書いていますが、Codex がこの指定に従うかは未確認です。Cursor と Grok が `hooks/hooks.json` を読み込むかどうかも未確認です。設計書（`docs/forge/specs/2026-12-21-forge-develop-design.md` の 12 章、英語）には、Cursor のドキュメントをもとに、`stop` は通知だけを行い、`beforeShellExecution` ならコマンドを拒否できる可能性があると記載していますが、どちらも試していません。フックが動作しない環境でも、各スキルの指示とコミットステータス `forge/verify`（設定した場合はブランチ保護も）は利用できます。ただし、これらもまだ実行していません。
- **スキルの中の `${CLAUDE_PLUGIN_ROOT}`** — `develop`・`finalize`・`verify`・`watch` は、実行するスクリプトの場所をこの変数で指定しています。Claude Code が `SKILL.md` を読み込む時に、実際のパスに置き換えることを前提としています。置き換えられなかった場合は、エージェントが自分でスクリプトを探すように指示しています。実際のセッションでの置き換えは、まだ確認していません。
- **Cursor での forge のインストール** — マーケットプレイスを追加すると forge が一覧に表示されますが、そこからのインストールは未確認です。`plugins/forge` のコピーを `~/.cursor/plugins/local/` に置くと読み込まれます（シンボリックリンクは不可）。
- **Grok と Cursor は Claude Code のプラグインも読み込みます。** Grok は Claude Code が取り込んだマーケットプレイス（`~/.claude/plugins/marketplaces/`）のスキルを読み込み、Grok にインストールしたものより優先します。Cursor の CLI は、Claude Code にインストールされたプラグイン（`~/.claude/plugins/cache/`）を読み込みます。Claude Code も使う場合は、`trywith-dev` のものに揃えておくと、どのエージェントでも同じ forge が使われます。

</details>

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
