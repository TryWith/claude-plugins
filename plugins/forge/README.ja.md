# Forge

[English](./README.md) | **日本語** | [中文](./README.zh-CN.md)

実装前の設計書レビューに加え、既存の開発系コマンドをオーケストレーションし、PR作成後のCI・レビュー監視・自動修正までを完遂する、AI コーディングエージェント向けのプラグイン（Claude Code 向けに書かれています）。

## インストール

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

Cursor では、自分用には `cursor-agent plugin marketplace add https://github.com/TryWith/trywith-dev-agent-plugins` を実行します。チームでは、管理者がこのリポジトリをチーム用マーケットプレイスとして取り込みます。forge は Claude Code 向けに書かれています。ほかのエージェントで動く範囲と、旧マーケットプレイス `trywith` からの移り方は、[エージェントごとに動くもの](../../README.ja.md#エージェントごとに動くもの) を見てください。

## 依存コマンド

事前に以下が利用可能であること:

| コマンド | 提供元 |
|---------|--------|
| `/commit-commands:commit-push-pr` | `commit-commands` Plugin |
| `/code-review --fix` | Claude Code 組み込み |
| `/security-review` | Claude Code 標準バンドルSkill |

> **`/code-review` について:** Claude 側から起動できるかどうかは Claude Code の
> バージョンではなく**実行時のフィーチャーゲート**で決まる。Step 2 はまず起動を
> 試み、許可されていればそのまま自動でレビューが走る。拒否された場合のみ一旦
> 停止して `/code-review --fix` の入力を促し（レビュー1周ごとに1回）、完了後は
> 自動で再開する。コマンド自体が利用できない場合（未検出・無効化）は警告を出して
> Step 2 をスキップする。いずれの場合もそれ以外の挙動は変わらない。

> **`/forge:review-design` について:** 上記の依存コマンドはいずれも不要で、
> Markdown ファイルを読む（修正を適用したときはその同じファイルを書き換える）だけなので
> 素の Claude Code でも動作する。
> `superpowers` プラグインは任意で、フローの両端にのみ関わる。レビュー対象の
> 設計書・実装計画を生成するのは `superpowers` 側であり、`READY` と判定された
> 実装計画の受け渡し先となる `superpowers:subagent-driven-development` /
> `superpowers:executing-plans` を提供するのも `superpowers` 側である。

## 使い方

実装完了後、以下を実行するだけ:

```bash
/forge:finalize
```

以下が実行される:

1. `/commit-commands:commit-push-pr` — コミット・プッシュ・PR作成
2. `/code-review --fix` — セッションが許可していれば自動起動、拒否された場合のみレビュー1周ごとに入力を依頼。適用された修正をコミットし、クリーンになるまで再レビュー。レビューが報告したが**修正しなかった**指摘は捨てずに精査し、実際の欠陥は修正して再レビュー、スコープ外のものは PR コメントとして投稿してランを跨いで残す
3. `/security-review` — 条件付き実行: diff がセキュリティ関連箇所に触れる場合のみ。重大・大は自動修正、中・低はユーザーに判断依頼
4. PR監視ループ（5分間隔・連続2回クリアで完了）
   - CI失敗 → 自動修正
   - CI承認待ち・スタック → 検知して通知（cap まで黙って待ち続けない）
   - レビューコメント → 自動対応
   - Changes Requested → 自動対応
5. macOSデスクトップ通知

## コマンド一覧

| コマンド | 用途 |
|---------|------|
| `/forge:finalize` | フルワークフロー |
| `/forge:watch` | PR監視ループのみ |
| `/forge:review-design` | 実装前に superpowers の設計書・実装計画をレビュー |
| `/forge:review-pr` | PR の最終レビュー（人間による確認）の準備をする |

`/forge:review-design` は `superpowers:brainstorming` が生成した設計書（spec）
または `superpowers:writing-plans` が生成した実装計画（plan）を読み、実装に
進んでよいかを判定します。完全性・内部整合性・リポジトリとの整合・抜け観点・
実装可能性・スコープ・前提の根拠・代替案の痕跡・YAGNI・受け入れ条件の10観点を
確認し、`Blocker` と `Major` と未解決の `Ask` がすべて 0 のときだけ `READY` と
判定します。

既定では対話形式です。判定を出したあと、指摘を 1 件ずつ選択式のカードで示し
（修正を適用するか文書のままにするか、設計判断ならどの案にするか）、回答を
まとめて反映して再レビューします（最大 3 周）。最初のカードでは全文レポートを
選ぶこともできます。`--report-only` を付けるとレポートで止まりファイルを変更
しないので、フックや CI からはこちらを使ってください。質問できない環境
（`claude -p`、フック、eval のサンドボックス）では自動的にこのモードに落ちます。
完全に無人で実行するには `--report-only` に加えて、種別が一意に定まるパス
（`specs/` または `plans/` 配下、もしくは `-design.md` で終わるファイル名。
ただし両方を含むパスは除く）を明示的に渡してください。渡さない場合、対象文書
やその種別を質問することがあります。`--fix` は互換のため受け付けますが、
動作は既定と同じです。**1.x から上げる場合:** フックや CI でフラグなしに
`/forge:review-design <path>` を回していたなら `--report-only` を足してください。
フラグなしでも動くのは、ヘッドレスのセッションに質問ツールが無いからにすぎません。

```bash
# 最新の設計書をレビューし、指摘をカードで 1 件ずつ確認する。superpowers の
# 標準構成では同じ機能の spec と plan が同じ日付になるため、通常は先にどちらを
# 見るか質問されます。
/forge:review-design

# レポートのみ（フックや CI のゲート向け）
/forge:review-design docs/superpowers/specs/2026-08-29-foo-design.md --report-only
```

superpowers と組み合わせた典型的な流れ:

```
superpowers:brainstorming  →  /forge:review-design  →  superpowers:writing-plans
                                                    →  /forge:review-design
                                                    →  実装
```

`/forge:review-pr` は、PR を人間が最終レビューするための準備をします。PR・
関連 Issue の完了定義・リポジトリのルール（`CLAUDE.md`・`REVIEW.md`・セット
アップ手順）・一次レビューをすべて読み、AI が確認できること（コード・テスト・
CI ログ・Issue の照会、1 回の確認のあとにローカル環境での E2E とブラウザ確認）を
実行します。出力は 2 つの Markdown ファイルです。1 つは **レビュアーがやること
の一覧（これで全部）** を冒頭に置き（判断・期待結果つきの手順・AI の根拠の抜き
取り確認）、チェックリスト全体を付録にしたもの、もう 1 つは提出用のレビュー文
の下書きです。どちらも実行した worktree の `.forge/review-pr/` の下（本体のチェック
アウトでは `.git/forge/review-pr/` の下）に書き、実行時にフルパスを表示します。
worktree の中で実行すると PR の head をそこに detached で、git の hook を止めて
checkout し、追跡ファイルに未コミットの変更があれば止まります。PR が Claude Code
の設定や `CLAUDE.md` を変えている場合は、PR のコードを実行してよいとあなたが答え
るまで head をディスクに置きません。本体のチェックアウトでは何も checkout しませ
ん。`.forge/` の下のファイルは未追跡で、専用の `.gitignore` により `git add` に拾われず、worktree と一緒に消えます。頼まれない限り GitHub には投稿せず、結論の判断はしま
せん。提出前には head のコミットを確認し直します。環境を作ると PR のコードを
手元で実行するため、先に確認を取ります。環境を作らない場合は `--no-env` を
付けます。

```bash
/forge:review-pr https://github.com/OWNER/REPO/pull/123
/forge:review-pr 123 --no-env
```

## 出力言語

メッセージ・通知・コミットメッセージ本文・レビューリプライは、**会話している
言語で返ります。**設定は不要です。日本語で話しかければ日本語、英語なら英語です。

> **1.6 で撤去:** 以前のバージョンは `FORGE_LANG` 環境変数を読んでいました
> （`FORGE_LANG=en /forge:finalize`、または `export FORGE_LANG=en`）。現在は
> どこからも読まれず、設定しても何も起きません。代替はありません — 会話の言語
> がその答えであり、それを言い直すだけの変数は同じ事実の 2 つ目の置き場でした。
> シェルの profile に `export FORGE_LANG=…` が残っていれば、その行は削除して
> 構いません。

> **翻訳されないもの:** 人ではなく機械が読む文字列は、どの言語でも英語のまま
> です。Conventional Commits の接頭辞（`fix:` など）、すべての絵文字、コマンド名
> とファイル名、そして各コマンドが自身の出力から読み戻す内部キーが該当します。
> CI のゲートは `/forge:review-design` の出力を `Verdict:` や `NOT READY` で
> grep するため、これらを翻訳すると壊れます。
>
> ここに一覧は置きません。該当する文字列はすべて、コマンドファイル内の定義箇所
> に「何がそれを読むのか」と併せて明記してあります。ここにも一覧を置くとそれは
> 二つ目の複製になり、キーが増えた最初の一回で古くなります。

## 前提条件

`/forge:review-design` に必要なのは **git リポジトリ** だけです。全てのパスを
リポジトリルート基準で解決するため、リポジトリ内で実行してください。以下の
項目はいずれもこのコマンドには不要です。

`/forge:review-pr` は、PR のリポジトリをクローンした手元のリポジトリの中で実行
してください（fork でも、そのリポジトリを指すリモートがあれば使えます）。そのクロー
ンの worktree の中なら PR の head を checkout します（本体のチェックアウトでは head
を fetch するだけです）。また、リポジトリを読める権限で認証済みの `gh` CLI が必要
です。確認用の環境を作る場合は、そのリポジトリのセットアップ手順が求めるものも
必要です。

`/forge:finalize` と `/forge:watch` には加えて以下が必要です:

- `gh` CLI がインストール・認証済み
- macOS（通知機能を利用する場合）
- リポジトリで GitHub Actions などの CI が稼働
- 上記「依存コマンド」が全て利用可能
