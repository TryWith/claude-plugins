# Forge

[English](./README.md) | **日本語** | [中文](./README.zh-CN.md)

GitHub の Issue 番号を渡すと、動作確認済みの Pull Request ができるまでを AI が進めるプラグインです。資料の確認、設計、計画、実装、PR の作成、実際の画面での動作確認、レビューへの対応までを行います。あなたの承認を待つのはマージ前の 1 回だけで、指示がない限りマージはしません。

AI コーディングエージェント向けのプラグインで、Claude Code 用に作られています。

> **まだ新しいプラグインです。** 全工程を実行した実際の Issue は 2 件で、forge によるマージはまだ試していません。結果はご自身でも確認してください。[確認済みの範囲](../../docs/forge/agent-support.md)（英語）

## 全体の流れ

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 420}}}%%
flowchart TD
    issue(["GitHub の Issue"]) --> trace["<b>trace（要件の整理）</b><br/>リンクをすべて開き、要件一覧を作る"]
    trace -->|"不具合の Issue"| debug["<b>debug（原因調査）</b><br/>再現させ、原因を確かめる"]
    debug --> design
    trace --> design["<b>design（設計）</b><br/>設計書とテストケースを書く"]
    design --> plan["<b>plan（計画）</b><br/>作業をタスクに分け、順番を決める"]
    plan --> implement["<b>implement（実装）</b><br/>タスクごとにテスト、実装、レビューを行う"]
    implement --> finalize["<b>finalize（レビュー）</b><br/>CI と同じチェックとコードレビューを行う。まだ push しない"]
    finalize --> verify["<b>verify（動作確認）</b><br/>ブラウザ、シミュレーター、エミュレーター、<br/>実機でアプリを動かし、Figma と比較する"]
    verify -->|"不具合あり：修正する"| finalize
    verify --> pr["<b>finalize（PR 作成）</b><br/>確認したコミットを push し、結果を載せた下書き PR を作る"]
    pr --> watch["<b>watch（CI・レビュー対応）</b><br/>CI の結果を待ち、修正し、レビューに返信する"]
    watch -->|"修正した時：もう一度確認する"| verify
    watch -->|"問題なし、または要対応"| gate{{"<b>最終承認</b><br/>あなたが結果を見て返事をする"}}
    gate -->|"修正を依頼"| design
    gate -->|"承認"| after["決定事項を資料に反映する<br/>マージは指示があった時だけ"]
    after --> retro["<b>retro（振り返り）</b><br/>今回の進め方を振り返る"]

    classDef person fill:#fde68a,stroke:#b45309,stroke-width:3px,color:#111827
    class gate person
```

あなたの返事を待つのは、黄色の「最終承認」だけです。ツールが足りない、工程が完了しなかったなどの理由で続けられない時は、途中でも停止して理由を伝えます。

## 使い方

1. **インストールします**（Claude Code の場合。ほかのエージェントは[インストール](../../README.ja.md#インストール)を参照）。

   ```bash
   /plugin marketplace add TryWith/trywith-dev-agent-plugins
   /plugin install forge@trywith-dev
   ```

2. **対象のリポジトリで Claude Code を開き**、Issue 番号を渡します。専用の git worktree で開くことをおすすめします。

   ```bash
   /forge:develop 123
   ```

3. **最終承認まで待ちます。** 工程が終わるたびに報告があり、途中で質問されることはありません。判断が必要なことは仮に決めて進め、最終承認の時にまとめて提示します。

4. **結果を見て返事をします。** 普段の言葉で構いません。[最終承認ですること](#最終承認ですること)を参照してください。

会話を閉じた時、会話が要約された時、途中で停止した時は、番号を付けずに `/forge:develop` を実行すると、続きから再開します。

**クラウドで使う場合：** Claude Code のクラウドセッションでも使えます。インストールの方法が異なり、いくつか制限があります。[クラウドで使う](./docs/guide.ja.md#クラウドで使う)

**必要なもの**は、`git`、`gh`（ログイン済み）、`node`、`jq`、リポジトリの CI です。ほかのプラグインは不要です。[詳しい動作環境](./docs/guide.ja.md#動作環境)

### Issue を作る前

```mermaid
flowchart LR
    idea(["アイデア・要望"]) --> spec
    ask(["設計の Issue"]) --> spec
    doc(["直したい設計書"]) --> spec
    spec["<b>spec（仕様の決定）</b><br/>何を作るかを一緒に決め、<br/>設計書を書く・直す"] --> new
    subject(["題材（例：メニュー）"]) --> new["<b>issue（Issue の整理）</b><br/>今ある Issue を調べ、<br/>足りないものと分け方を提案する"]
    new -->|"Issue ごとに"| dev["<b>develop</b><br/>上の全体の流れ"]
```

この 2 つは、あなたと相談しながら進めます。質問は一つずつで、書き込む内容を先に見せ、承認された後にだけ書き込みます。

- **`spec`** は最初に、どの資料を作り、どこに保存するかを確認します（例：画面は Figma、仕様は Outline）。リポジトリに決まりがあれば、それに従います。
- **`issue`** は、提案の前に今ある Issue を調べます。`/forge:issue メニュー` と入力すると、メニューに関する Issue と、できているもの、足りないものを示します。Issue がなければ、新しく作る Issue と作業の分け方を提案します。

次の工程は自動では始まりません。

## コマンド一覧

| やりたいこと | コマンド |
|---|---|
| 何を作るかを決め、設計書（Figma、Outline、ファイルなど）を書く・直す | `/forge:spec <アイデア・Issue・設計書>` |
| 題材に関する Issue を調べ、足りない Issue を作る | `/forge:issue メニュー` |
| Issue から動作確認済みの PR まで、すべて任せる | `/forge:develop 123` |
| Issue のリンクをすべて開き、要件を整理する | `/forge:trace 123` |
| 不具合やテストの失敗の原因を調べる（コードは変更しない） | `/forge:debug 123` |
| 設計書とテストケースを書く | `/forge:design 123` |
| 設計書から実装計画を作る | `/forge:plan` |
| 計画に沿って実装する | `/forge:implement` |
| コードレビューとローカルでの動作確認を行い、push して PR を作る | `/forge:finalize` |
| PR の最新のコミットを、実際の画面で動作確認する | `/forge:verify 456` |
| CI とレビューの対応が終わるまで監視する | `/forge:watch 456` |
| 問題点とその原因を振り返る | `/forge:retro 456` |
| 設計書や計画書が、実装に進める内容かを判定する | `/forge:review-design` |
| 自分が最終レビューする PR を、事前に調べてもらう | `/forge:review-pr 456` |

`123` は Issue 番号、`456` は PR 番号の例です。工程を単独で実行した時は、最終承認を待たずにその場で質問します。[各工程の内容](./docs/guide.ja.md#各工程の内容)

## 最終承認ですること

最初に結果を伝えます。次に、決めてほしいことを一つずつ、説明とおすすめ、必要に応じて図を添えて確認します。最後に承認を求め、そのまま送れる返信の例を示します。未解決の項目には、次のタグが付きます。

| タグ | 意味 |
|---|---|
| `[decide]` | あなたの代わりに仮に決めたこと |
| `[unopened]` | 開けなかったリンク |
| `[unverified]` | 確認できなかったこと |
| `[blocked]` | 拒否された操作 |
| `[follow-up]` | この Issue の範囲外のこと |
| `[waiting]` | 人にしかできないこと |

内容を確認して、返事をします。報告に失敗した項目がある場合、承認するとその失敗も了承したことになります。

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 420}}}%%
flowchart LR
    gate{{"あなたの返事"}} -->|"承認"| a["PR をレビュー可能にし、<br/>決定事項を資料に反映する"]
    gate -->|"承認して squash マージ"| b["上と同じ処理の後、<br/>承認したコミットをマージする"]
    gate -->|"修正を依頼"| c["設計または計画からやり直し、<br/>もう一度、最終承認に進む"]

    classDef person fill:#fde68a,stroke:#b45309,stroke-width:3px,color:#111827
    class gate person
```

承認後も PR を下書きのままにしたい場合は、返事でそう伝えてください。承認後に PR へ新しいコミットが追加されていた場合は、マージせずに、もう一度承認を求めます。[最終承認の詳細](./docs/guide.ja.md#最終承認)

## 自動で行うこと・指示が必要なこと

| `/forge:develop` を実行すると自動で行うこと | 最終承認の後、指示があった時だけ行うこと |
|---|---|
| 作業用ブランチへの切り替え、コミット、そのブランチの push | マージ |
| 下書き PR の作成と本文の記入 | Figma や資料への反映 |
| レビューコメントへの返信 | 新しい Issue の作成 |
| コミットステータス `forge/verify` の設定と、`success` の時に PR をレビュー可能にすること | 最終承認の後に PR をレビュー可能にすること |
| | データやコンテナに加えた変更を元に戻すこと |

Claude Code では、`/forge:develop` の実行中に承認されていないマージが行われないよう、フックでも防ぎます。ただし、すべてのマージを防げるわけではありません。GitHub 側で確実に防ぐには、ブランチ保護を設定してください。[誤ったマージを防ぐ仕組み](./docs/guide.ja.md#誤ったマージを防ぐ仕組み)・[ブランチ保護](./docs/guide.ja.md#ブランチ保護任意)

## ファイルの保存場所

| 場所 | 内容 | 保存されるか |
|---|---|---|
| `docs/forge/specs/`・`docs/forge/plans/` | 設計書と計画書 | 残る（PR と一緒にコミット。作業文書を git で管理しないリポジトリでは手元だけ） |
| GitHub の PR | 要件一覧、動作確認の結果と画像、コミットステータス `forge/verify` | 残る |
| worktree の `.forge/` | すべてのスクリーンショット、リンクの一覧、振り返り | **残らない。** git の管理対象外で、worktree を削除すると消える |

`.forge/` に残しておきたいファイルがある場合は、worktree を削除する前にコピーしてください。[保存されるファイルの一覧](./docs/guide.ja.md#ファイルの保存場所)

## 詳しい説明

[詳細ガイド](./docs/guide.ja.md)に、次の内容を記載しています。

- [各工程の内容](./docs/guide.ja.md#各工程の内容)と[工程の単独実行](./docs/guide.ja.md#工程の単独実行)
- [クラウドで使う](./docs/guide.ja.md#クラウドで使う)
- [実機のスマートフォンやタブレットで動作確認するための初期設定](./docs/guide.ja.md#実機の初期設定)
- [`/forge:review-design`](./docs/guide.ja.md#forgereview-design) と [`/forge:review-pr`](./docs/guide.ja.md#forgereview-pr) のオプションと、フックや CI での使い方
- [出力言語](./docs/guide.ja.md#出力言語)：会話で使っている言語で出力します
- [使用する機能](./docs/guide.ja.md#使用する機能)と[動作環境](./docs/guide.ja.md#動作環境)

## 謝辞

工程の順番は [SuperPowers](https://github.com/obra/superpowers) v7.1.0（obra/superpowers、MIT）を参考にしています。取り入れたのは考え方だけで、文章は流用していません。SuperPowers のインストールは不要です。
