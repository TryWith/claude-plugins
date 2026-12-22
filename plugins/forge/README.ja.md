# Forge

[English](./README.md) | **日本語** | [中文](./README.zh-CN.md)

GitHub の Issue 番号を渡すと、確認済みの Pull Request まで進めるプラグインです。資料を読み、設計し、計画を立て、コードを書き、PR を作り、実際の画面で確かめ、レビューに答えます。あなたを待つのはマージの前の 1 回だけで、あなたが言わない限りマージしません。

AI コーディングエージェント向けで、Claude Code 用に書かれています。

> **まだ最初から最後まで動かしたことがありません。** 通しの全体、単独で呼んだ各工程、フックのどれも同じです。確かめたものは[エージェントごとに動くもの](../../README.ja.md#エージェントごとに動くもの)に書いてあります。

## 全体の流れ

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 420}}}%%
flowchart TD
    issue(["GitHub の Issue"]) --> trace["<b>trace（照合）</b><br/>リンクを全部開き、照合表を作る"]
    trace --> design["<b>design（設計）</b><br/>設計書を書く"]
    design --> plan["<b>plan（計画）</b><br/>順番のついたタスクに分ける"]
    plan --> implement["<b>implement（実装）</b><br/>タスクごとに、試験・コード・レビュー"]
    implement --> finalize["<b>finalize（仕上げ）</b><br/>CI の検査を手元で流し、push、下書き PR、コードレビュー"]
    finalize --> verify["<b>verify（確認）</b><br/>最新のコミットでアプリを動かし、Figma と比べる"]
    verify --> watch["<b>watch（監視）</b><br/>CI を待ち、直し、レビューに答える"]
    watch -->|"新しいコミット"| verify
    watch -->|"問題なし、または人が必要"| gate{{"<b>関門</b><br/>あなたが結果を見て返事をする"}}
    gate -->|"直しを頼む"| design
    gate -->|"承認"| after["決まったことを資料に書き戻す<br/>マージは、頼まれた時だけ"]
    after --> retro["<b>retro（振り返り）</b><br/>今回の進め方を振り返る"]

    classDef person fill:#fde68a,stroke:#b45309,stroke-width:3px,color:#111827
    class gate person
```

あなたを待つのは黄色の箱だけです。先へ進めない時（ツールが無い、工程が終わらなかったなど）は、その前でも止まって理由を伝えます。

## 使い始める

1. **入れる**（Claude Code の場合。ほかのエージェントは[インストール](../../README.ja.md#インストール)を見てください）。

   ```bash
   /plugin marketplace add TryWith/trywith-dev-agent-plugins
   /plugin install forge@trywith-dev
   ```

2. **対象のリポジトリで Claude Code を開き**、Issue 番号を渡します。専用の git worktree で開くのがおすすめです。

   ```bash
   /forge:develop 123
   ```

3. **関門まで待ちます。** 工程が終わるたびに報告し、途中では何も聞きません。聞くはずだったことは仮に決めて、関門でまとめて見せます。

4. **関門で返事をします。** 普通の言葉で大丈夫です。[関門ですること](#関門ですること)を見てください。

会話を閉じた時、要約された時、途中で止まった時は、番号なしで `/forge:develop` を呼びます。続きから再開します。

**必要なもの**は、`git`、`gh`（サインイン済み）、`node`、`jq`、リポジトリの CI です。ほかのプラグインは要りません。[全部の一覧](./docs/guide.ja.md#前提条件)

## どのコマンドを使うか

| したいこと | コマンド |
|---|---|
| Issue から確認済みの PR まで全部進める | `/forge:develop 123` |
| リンクを全部開いて、Issue が求めていることを洗い出す | `/forge:trace 123` |
| 設計書を書く | `/forge:design 123` |
| 設計書をタスクの計画にする | `/forge:plan` |
| 計画どおりに実装する | `/forge:implement` |
| コミット・push・PR 作成・コードレビューをする | `/forge:finalize` |
| PR の最新のコミットを実際の画面で確かめる | `/forge:verify 456` |
| CI とレビューが片付くまで見張る | `/forge:watch 456` |
| 何がなぜうまくいかなかったかを振り返る | `/forge:retro 456` |
| 設計書や計画書が、実装に進める状態かを判定する | `/forge:review-design` |
| だれかの PR を、自分が最終レビューする前に下調べする | `/forge:review-pr 456` |

`123` は Issue 番号、`456` は PR 番号です。工程を単独で呼ぶと、関門を待たずにその場で質問します。[各工程がすること](./docs/guide.ja.md#工程)

## 関門ですること

確かめたコミット、通ったものと失敗したもの、Figma と並べた画面、そして残っている項目の一覧が出ます。

| タグ | 意味 |
|---|---|
| `[decide]` | あなたの代わりに決めたこと |
| `[unopened]` | 誰も読めなかったリンク |
| `[unverified]` | 確かめられなかったこと |
| `[blocked]` | 拒まれた操作 |
| `[follow-up]` | この Issue の外のこと |
| `[waiting]` | 人にしか終えられないこと |

それを見て、返事をします。

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 420}}}%%
flowchart LR
    gate{{"あなたの返事"}} -->|"承認します"| a["PR をレビュー可にし、<br/>決まったことを資料に書き戻す"]
    gate -->|"承認し、squash でマージ"| b["同じことをしてから、<br/>承認したコミットを 1 回だけマージ"]
    gate -->|"ここを直して"| c["設計か計画に戻ってやり直し、<br/>もう一度関門へ"]

    classDef person fill:#fde68a,stroke:#b45309,stroke-width:3px,color:#111827
    class gate person
```

失敗した検査がある時は、承認しても PR は下書きのままです。承認の後に PR が動いていた時は、マージせず、新しいコミットの承認を求めます。[関門のくわしい説明](./docs/guide.ja.md#関門通しが人を待つ所)

## 聞かずにすること・しないこと

| `/forge:develop` を呼ぶと、聞かずにすること | 関門の後、あなたが言った時だけすること |
|---|---|
| 作業用ブランチへの切り替え、コミット、そのブランチの push | マージ |
| 下書き PR の作成と、本文の記入 | Figma や資料への書き戻し |
| レビューのスレッドへの返信 | 新しい Issue の作成 |
| 状態表示 `forge/verify` の設定と、`success` の時に PR を「レビュー可」にすること | 関門の後に PR を「レビュー可」にすること |
| | データやコンテナに加えた変更を元に戻すこと |

Claude Code では、run（`/forge:develop` の 1 回の通し）が動いている間、承認していないマージをフックでも拒みます。ただし限界があるので、GitHub の側で必ず守らせたい時はブランチ保護を使ってください。[歯止め](./docs/guide.ja.md#歯止め)・[ブランチ保護](./docs/guide.ja.md#ブランチ保護任意)

## ファイルの置き場所

| 場所 | 中身 | 残るか |
|---|---|---|
| `docs/forge/specs/`・`docs/forge/plans/` | 設計書と計画書 | 残る（PR と一緒にコミット） |
| GitHub の PR | 照合表、確認の結果、状態表示 `forge/verify` | 残る |
| worktree の `.forge/` | 撮った画面、リンク一覧の全部、振り返り | **残らない。** git に入らず、worktree を消すと一緒に消える |

`.forge/` の中で残したいものは、worktree を消す前に写しておいてください。[全部の一覧](./docs/guide.ja.md#生成物の置き場所)

## もっとくわしく

詳しい説明は[手引き](./docs/guide.ja.md)にあります。

- [各工程がすること](./docs/guide.ja.md#工程)と[工程を単独で呼ぶ時の動き](./docs/guide.ja.md#工程を単独で呼ぶ)
- [実機のスマートフォンやタブレットで確かめるための、初回の準備](./docs/guide.ja.md#実機の初回の準備)
- [`/forge:review-design`](./docs/guide.ja.md#forgereview-design) と [`/forge:review-pr`](./docs/guide.ja.md#forgereview-pr)：オプションと、フックや CI での使い方
- [出力言語](./docs/guide.ja.md#出力言語)：話しかけた言語で返ります
- [依存するもの](./docs/guide.ja.md#依存するもの)と[前提条件](./docs/guide.ja.md#前提条件)

## 出典

流れの順番は、[SuperPowers](https://github.com/obra/superpowers) v7.1.0（obra/superpowers、MIT）に沿っています。考え方だけを取り入れて自分の言葉で書いており、SuperPowers の文章は写していません。SuperPowers を入れる必要もありません。
