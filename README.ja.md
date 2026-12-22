# trywith-dev-agent-plugins

[English](./README.md) | **日本語** | [中文](./README.zh-CN.md)

AI コーディングエージェント向けの開発用プラグイン集です。**Claude Code・Codex・Cursor・Grok** に対応します。

このリポジトリはプラグインのマーケットプレイスです。プラグインの本体はここに 1 つだけ置き、各エージェントはそれぞれ用の目録を読みます。そのため、同じスキルを 4 つのエージェントに入れられます。

| 名前 | 値 | 使う場面 |
|---|---|---|
| リポジトリ | `TryWith/trywith-dev-agent-plugins` | マーケットプレイスを追加する時 |
| マーケットプレイス | `trywith-dev` | プラグインを入れる時（`<プラグイン>@trywith-dev`） |

## 提供プラグイン

| プラグイン | できること |
|---|---|
| [`forge`](./plugins/forge/README.ja.md) | GitHub の Issue から、確認済みの Pull Request まで進めます。あなたを待つのは、マージの前の 1 回だけです。設計書のレビューと、人が最終レビューする前の PR の準備もできます。 |

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 420}}}%%
flowchart LR
    issue(["Issue"]) --> think["資料を読み、<br/>設計し、計画を立てる"]
    think --> build["コードを書き、<br/>下書き PR を作る"]
    build --> check["実際の画面で確かめ、<br/>レビューに答える"]
    check --> gate{{"あなたが承認"}}
    gate --> done["マージは、<br/>頼まれた時だけ"]

    classDef person fill:#fde68a,stroke:#b45309,stroke-width:3px,color:#111827
    class gate person
```

入れたら、`/forge:develop <Issue 番号>` から始めてください。全体の流れと工程ごとのコマンドは、[forge の README](./plugins/forge/README.ja.md) にあります。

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

forge は Claude Code 向けに書かれていて、Claude Code の機能を呼ぶ部分はほかのエージェントでは動かないことがあります。この表は、確かめたものと確かめていないものを分けて書いています。

| | Claude Code | Codex | Cursor | Grok |
|---|---|---|---|---|
| マーケットプレイスの追加 | ✅ | ✅ | ✅ | ✅ |
| forge のインストール | ✅ | ✅ | 未確認 | ✅ |
| `review-design`・`review-pr` | ✅ | ✅ レポートのみ | ✅ レポートのみ | ✅ レポートのみ |
| `develop`・`trace`・`design`・`plan`・`implement`・`verify`・`retro` | まだ動かしていない | 未確認 | 未確認 | 未確認 |
| `finalize`・`watch`（スキルになった） | まだ動かしていない | 未確認 | 未確認 | 未確認 |
| フック：古い確認で終わらせない Stop フックと、マージの番人 | まだ動かしていない | manifest に `"hooks": {}`（効くかは未確認） | 未確認 | 未確認 |

- **レポートのみ**：指摘を 1 件ずつ尋ねるための質問ツールがそのエージェントに無いので、`review-design` はレポートを出して止まります。
- **まだ動かしていない**：静的な検査と単体の試験は通っていますが、この印のものは、どのエージェントでも最初から最後まで動かしたことがありません。
- **未確認**：そのエージェントでは、まだ試していません。
- **フックは Claude Code だけです。** ほかのエージェントでも、各スキルの指示文とコミットの状態表示 `forge/verify` は使えます。

<details>
<summary>何をどこまで確かめたか（くわしい説明）</summary>

- **レポートのみ** — `AskUserQuestion` が無いエージェントでは、`review-design` は指摘を 1 件ずつ尋ねず、レポートを出して止まります。Codex では最後まで走らせて確かめました。Cursor と Grok では、スキルが一覧に出て読めることまで確かめています（最後まで走らせるのは未確認）。この ✅ は、`review-design` と `review-pr` が forge 自身の文書・リンク・端末・`forge/verify` に対応する前のものです。評価（`plugins/forge/evals/BASELINE.md`）はそれ以来、パターンの検査しか流していません。
- **まだ動かしていない** — 新しいスキル、スキルに作り直した `finalize` と `watch`、そしてフックは `claude plugin validate --strict` を通り、フックとスクリプトのコードには `node --test` の試験があります。ただし、新しいスキルは、どのエージェントでも、最初から最後まで動かしたことがまだありません。
- **`finalize`・`watch`** は以前はコマンドで、Codex はコマンドを読みませんでした。今はスキルなので、ほかのエージェントも `review-design` と同じように読みます。そこで動くかは確かめていません。この 2 つは Claude Code の機能（`/code-review`・`/security-review`）を呼び、通しではサブエージェントと Claude Code の iOS Simulator ツールも使います。Codex・Cursor・Grok では、そのどれも確かめていません。
- **フックは Claude Code だけです。** forge のフック（`plugins/forge/hooks/hooks.json`）は、Claude Code の `Stop` と `PreToolUse` の 2 つの契機を使います。Codex の manifest には、Codex にフックを読み込ませないために `"hooks": {}` と書いてありますが、Codex がそれに従うかは確かめていません。Cursor と Grok が `hooks/hooks.json` を読むかは、確かめていません。設計書（`docs/forge/specs/2026-12-21-forge-develop-design.md` の 12 章。英語で書かれた文書です）は、Cursor の説明書きから、`stop` は知らせるだけで、`beforeShellExecution` ならコマンドを拒めそうだと記録していますが、どちらも試していません。フックが動かない所でも、各スキルの指示文とコミットの状態表示 `forge/verify`（設定すればブランチ保護も）は効きます。ただし、これらもまだ動かしていません。
- **スキルの中の `${CLAUDE_PLUGIN_ROOT}`** — `develop`・`finalize`・`verify`・`watch` は、呼ぶスクリプトをこの変数で指しています。Claude Code が `SKILL.md` を読み込む時にこの変数を置き換える、という想定です。置き換わっていなければ、エージェント自身にスクリプトを探させる書き方にしてあります。この置き換えは、実際のセッションではまだ確かめていません。
- **Cursor での forge のインストール** — マーケットプレイスを追加すると forge が一覧に出ますが、そこから入れるのは未確認です。`plugins/forge` の写しを `~/.cursor/plugins/local/` に置くと読み込まれます（シンボリックリンクでは読み込まれません）。
- **Grok と Cursor は Claude Code のプラグインも読みます。** Grok は Claude Code が取り込んだマーケットプレイス（`~/.claude/plugins/marketplaces/`）のスキルを読み、自分で入れたものより優先します。Cursor の CLI は Claude Code が入れたプラグイン（`~/.claude/plugins/cache/`）を読みます。Claude Code も使う場合は、Claude Code も `trywith-dev` にしておくと、どのエージェントも同じ forge を使います。

</details>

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
