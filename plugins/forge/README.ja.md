# Forge

[English](./README.md) | **日本語** | [中文](./README.zh-CN.md)

GitHub の Issue から、確認済みの Pull Request までを、照合・設計・計画・実装・仕上げ・確認・監視・振り返り（trace・design・plan・implement・finalize・verify・watch・retro）の工程に分けて進める、AI コーディングエージェント向けのプラグインです（Claude Code 向けに書かれています）。工程は 1 つずつ単独で呼べます。`/forge:develop` で全部をつなぐと、人を待つのはマージの前の関門だけです。forge は、あなたが会話で言わない限りマージしません。設計書のレビュー（`/forge:review-design`）と、人が最終レビューする前の PR の準備（`/forge:review-pr`）もできます。

新しいスキル（`trace`・`design`・`plan`・`implement`・`verify`・`retro`・`develop`）と、作り直した `finalize`・`watch` は、まだ最初から最後まで動かしたことがありません。確かめたものと確かめていないものは、[エージェントごとに動くもの](../../README.ja.md#エージェントごとに動くもの)に書いてあります。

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

## スキル

通しの工程を、順番に並べました。どれも単独でも動きます。

| スキル | やること |
|---|---|
| `/forge:trace <issue>` | Issue の中のリンクを全部開き、1 本ずつ「開けたか、開けなかったなら理由」を一覧にします。画面・状態・操作・権限・遷移ごとに 1 行ずつ、根拠の資料を添えた照合表を作ります。資料どうしが食い違って仮に決めたことも、全部記録します。 |
| `/forge:design [<issue>]` | 照合表から、`docs/forge/specs/` に設計書を作ります。照合表で決まらない所だけを決め、状態がどこにどれだけの間残るかを書き、入力の上限とエラー応答を挙げ、照合表の全部の行を設計のどこが受け持つかを対応づけます。`/forge:review-design` にかけ、コミットします。 |
| `/forge:plan [<design>]` | 設計書から、`docs/forge/plans/` に、順番のついたタスクの計画を作ります。各タスクに、満たす照合表の行、触るファイル、ここで動くと確かめた検査を書きます。照合表の全部の行がどれかのタスクに入っていることを確かめます。`/forge:review-design` にかけ、コミットします。 |
| `/forge:implement [<plan>]` | 計画をタスクごとに作ります。実装役のサブエージェントが先に試験を書き、レビュー役のサブエージェントが、そのタスクの検査を自分で流し、差分の周りのコードも読みます。コミットは手元だけで、ファイルを名指しで加えます。 |
| `/forge:finalize [<issue>]` | CI が流す検査をこの手元で先に流し、ファイルを名指しでコミットして push し、下書き（draft）の PR を作ります。本文は照合表と記録から作ります。続けて `/code-review --fix` を繰り返し、差分にセキュリティに関わる所があれば `/security-review` も流します。単独で呼んだ時は、最後に `/forge:watch` を流します。 |
| `/forge:verify [<PR>]` | PR のいちばん新しいコミットを確認します。CI の検査のあと、照合表の全画面 × 全状態を、ブラウザ・iOS シミュレーター・Android エミュレーター・実機のどれかで動かし、Figma と比べます。記録はそのコミットの SHA の下に残し、コミットの状態表示 `forge/verify` を付け、PR 本文の確認結果の欄を書き換えます。状態表示が `success` の時だけ、下書きを「レビュー可」に変えます。コードは変えず、push もしません。 |
| `/forge:watch [<PR>]` | PR を 5 分おきに見て、CI が通り、レビューのスレッドにすべて返信が付き、「変更を求める」レビューが残っていない状態が 2 回続くまで繰り返します。直せるものは直し、ファイルを名指しでコミットし、スレッドに返信してから解決にします。通しの中では、push のたびに `/forge:verify` を流します。 |
| `/forge:retro [<PR>]` | 1 回の run が残した記録から振り返ります。作り直し・未確認・覆った判断・レビューの指摘の数を数え、問題ごとに「どの工程が止められたはずか」を書き、直し案を出します。直しは何も適用しません。`retro.md` と、数だけを載せた PR のコメント 1 つ（書き換えて使い回します）を残します。 |

通しの外に、3 つのスキルがあります。

| スキル | やること |
|---|---|
| `/forge:develop [<issue>]` | 上の工程を全部つなぎます（[下で説明します](#全部をつなぐ)）。 |
| `/forge:review-design [<path>]` | 設計書か計画書が、実装に進んでよい状態かを判定します。[くわしくは下](#forgereview-design)。 |
| `/forge:review-pr <PR>` | 人が最終レビューする前の PR の準備をします。通しには入りません。[くわしくは下](#forgereview-pr)。 |

### 単独で呼ぶ

```bash
/forge:trace 123
/forge:design 123
/forge:plan
/forge:implement
/forge:finalize
/forge:verify 456
/forge:watch 456
/forge:retro 456
```

単独で呼ぶと、通しなら `gate.md` に書いて先へ進む質問を、その場であなたに聞きます。前の工程のファイルが無い時は、「先にそれを流して」と頼まずに、いちばん小さい前の工程を自分で済ませます。たとえば、照合表が無いまま `/forge:design 123` を呼ぶと、照合から始めます。照合表が無いまま `/forge:verify` を呼ぶと、照合だけを先に済ませます。

## 全部をつなぐ

```bash
/forge:develop 123
```

流れは、Issue、trace、design、plan、implement、finalize、verify、watch、**関門**、retro です。1 つの工程が終わるたびに、聞かれなくても報告します。途中では何も聞きません。聞くはずだったことは、仮に決めて（Issue の決定事項、Figma、資料、今のコード、の順で上にあるものを採ります）、理由を添えて `gate.md` に書き、関門でまとめてあなたに渡します。

`/forge:develop` を 1 回通して動かすことを、ここでは run と呼びます。`/forge:develop` を呼ぶことは、その run の中に限って、次のことを承認したことになります。作業用ブランチへの切り替え、コミット、そのブランチの push、下書き PR の作成、レビューのスレッドへの返信、そして `/forge:verify` が GitHub に書く 3 つ（状態表示 `forge/verify`、PR 本文の確認結果の欄、状態表示が `success` の時の「レビュー可」への変更）です。次のことは承認に**含まれません**。Figma や資料への書き戻し、新しい Issue を作ること、関門の後に PR を「レビュー可」にすること、run がデータやコンテナに加えた変更を元に戻すこと、マージ。どれも、関門の後で、あなたの言葉があった時だけ行います。

会話が要約された時や、新しいセッションで続ける時は、引数なしで `/forge:develop` を呼びます。その worktree で動いている run がちょうど 1 つなら、残っているファイルから続きを再開します。

run は 1 つの worktree につき 1 度に 1 つです。同じ worktree で別の run（別の Issue のもの、別のリポジトリのもの）が動いている時、`/forge:develop` は 2 つ目を始めずに止まり、その run を名指しします。その worktree で run が 2 つ以上動いている間は、下のマージのフックがマージを拒みます。別の worktree の run どうしは互いに見えません。run はそれぞれの worktree の `.forge/` の下にあり、この確認もフックも別の worktree の中は見ません。放置された run は、その `active` ファイルを消すと終わります。

## 関門：通しが人を待つ所

通しが人を待つのは、マージの前のここだけです。次のことを渡します。

- 確かめたコミット：その SHA（PR のいちばん新しいコミットと同じです）と、そのコミットに付いている `forge/verify` の状態。
- 通ったもの・失敗したもの・確かめられなかったものの数と、撮った画面（Figma との比べ）。
- `gate.md` の全部の項目。タグごとに分けます：`[decide]`（あなたの代わりに決めたこと）、`[unopened]`（誰も読めなかったリンク）、`[unverified]`（未確認）、`[blocked]`（止められた作業）、`[follow-up]`（この Issue の外のこと。Issue の下書きの題つき）、`[waiting]`（人にしか終えられないこと）。
- run が作った・変えた・消したデータとコンテナと、変える前の値。

返事は会話でします。**承認**すると、forge は次のことをします。未確認を承知で承認したなら `forge/verify` を `success` にします（`failure` は `failure` のままです）。PR を「レビュー可」にします（状態表示が `failure` の間は変えません）。決まったことを Figma や資料に書き戻します。あなたが名指しした追いかけの Issue を作ります。あなたが名指ししたデータを元に戻します。`/forge:retro` を流します。**直しを頼む**と、その直しに関わるいちばん早い工程からやり直して、また関門に戻ります。

**forge は、あなたが会話で言わない限りマージしません。** マージしたい時は、関門で方法（squash・merge・rebase）を添えて頼むと、`/forge:develop` が承認されたコミットに対して `gh pr merge` を 1 回だけ実行します。頼まなければ何もマージしません。承認の後に PR が動いていた時は、マージを拒み、新しいコミットを承認し直すよう求めます。マージの後にもう一度 `/forge:retro` を呼ぶと、振り返りのコメントが最新になります。

通しは、関門のほかにも、先へ進めない時には止まります。必要なツールが無い、PR のいちばん新しいコミットが読めない、ほかの run が動いている、工程が終わっていない、などです。何が足りないか、何を拒まれたかを伝えて、ターンを終えます。直したら、もう一度 `/forge:develop` を呼んでください。その run を引き継ぎます。

## 生成物の置き場所

主な生成物を、置き場所ごとに示します。

| 置き場所 | 中身 | git |
|---|---|---|
| `docs/forge/specs/`・`docs/forge/plans/` | 設計書と計画書 | する（PR と一緒にコミット） |
| worktree の `.forge/develop/<owner>/<repo>/<key>/` | `trace.md`（リンク一覧・仮に決めたこと・照合表）、`gate.md`、`rulings.md`、`progress.md`、`ledger.md`、`evidence/<SHA>/`（撮った画面・Figma との比べ・結果）、`retro.md`、run の制御用ファイル（`active`・`stage`・`approval`・`answers.md`） | しない（`.forge/.gitignore` の中身は `*`） |
| GitHub | コミットの状態表示 `forge/verify`、PR 本文（照合表・触った共通部品・設計との差分・この PR が触らないもの・開けなかったリンク・確認結果の欄）、レビューのスレッドへの返信、直しを求めるレビューへの `/forge:watch` のコメント、`/forge:finalize` が先送りしたコードレビューの指摘を並べたコメント（先送りがあった時だけ）、数だけを載せた振り返りのコメント 1 つ | — |
| Figma・Outline・ほかの資料 | 書き戻した決定 | 関門の後、あなたの言葉があった時だけ |

`<key>` は `issue-<n>` です。Issue の無い PR に単独で呼んだスキルは、`pr-<n>`、それも無ければブランチ名（`/` は `-` に置き換えます）を使います。

**worktree を消すと失われるもの。** `.forge/` の下は、worktree と一緒に消えます。`retro.md`（分析）、`trace.md`（リンク一覧の全部・仮に決めたこと・照合表）、`evidence/`（撮った画面と Figma との比べ）が失われます。GitHub に残るのは、どのコミットを確かめたかと検査の結果（`forge/verify` と PR 本文）、PR を作った時点の照合表の写し（PR 本文）、振り返りのコメントの数です。残したいものは、worktree を消す前に写しておいてください。

## 歯止め

2 つの失敗を、3 段で止めます。「確認済み」が古いコミットの話になっていること、そしてあなたが承認する前にマージが起きることです。

1. **各スキルの指示文。** 「完了」と言う前、結果をあなたに渡す前、PR 本文を書く前に、話しているコミットが PR のいちばん新しいコミットかどうかを確かめます。
2. **コミットの状態表示 `forge/verify`。** `/forge:verify` が、確かめたコミットに付けます。新しいコミットには、確かめ直すまで付いていません。`gh` が使えるエージェントなら、どれでも効きます。
3. **Claude Code のフック**（`hooks/hooks.json`。`node` で動きます）。`/forge:develop` の run が動いている間（run のディレクトリに `active` というファイルがある間）だけ効きます。ほかの作業は止めません。
   - `Stop` フック：確認・監視・関門の工程で、その run に確認の記録があり、PR のいちばん新しいコミットが最後に確かめたコミットと違う時だけ、ターンを終わらせません。記録がまだ無い時や、`gh` が PR を読めない時は、終わらせます。
   - `PreToolUse` フック：承認したのが PR の今のいちばん新しいコミットでなければ、`gh pr merge` を通しません。通すのは、決まった書き方の 1 つのコマンドだけです。run が動いている間は、そのコマンドに `--match-head-commit <承認した完全な SHA>`（40 文字すべて、引用符なし）が必要です。フックが PR を読んだ後にコミットが push されていれば、GitHub 自身がマージを断ります。また、`gh` と `merge` という語の両方を含むコマンドも、run が動いている間は、マージのつもりがなくても拒みます。そういう文字列は、ファイルに書くか、`gh` を含まない別のコマンドに入れてください。

フックが止めるのは、関門の前のマージです。承認のファイルが正直に書かれたかは見分けられません。`curl`・GraphQL API・MCP ツールを使ったマージは見えません。フックが起動に失敗したり時間切れになったりした時は、Claude Code はコマンドを止めません。人のレビューを必ず取りたい時は、下のブランチ保護を使ってください。

## 実機の初回の準備

forge は、`/forge:verify` と `/forge:review-pr` で、実機のスマートフォンやタブレットを動かせます。動かすのは、次の 3 つが全部そろった時だけです。

1. PR がモバイルアプリの画面を変えている（`/forge:review-pr` では、Issue の完了条件が端末での確認を挙げている時も）。
2. 下の初回の準備をした。
3. 端末の id が `.forge/devices` に書いてある。

1 が当てはまらない時（PR がモバイルの画面を変えておらず、`/forge:review-pr` では完了条件も端末での確認を挙げていない時）は、端末は要らないので「不要」と書きます。1 が当てはまり、2 か 3 が欠けている時は、足りない準備を書いて「未確認」にします。黙って飛ばすことはありません。Android のエミュレーターと iOS のシミュレーターは実機ではないので、`.forge/devices` への記載は要りません（エミュレーターは起動しておき、Xcode は準備しておきます）。

**使うのは試験用の端末だけにしてください。** forge は、試すビルドを今のアプリの上に入れ、そのアプリだけを操作します。アプリを消すこと、アプリのデータを消すこと、端末の設定を変えること、個人のアカウントでサインインすることは、しません。それでも AI が操作するので、個人のアカウントやデータを入れていない、試験のための端末を使ってください。

**Android**

1. Android の platform-tools を入れ、`adb` が動くようにします。
2. 端末で、設定、端末情報を開き、「ビルド番号」を 7 回タップして開発者向けオプションを出します。開発者向けオプションで「USB デバッグ」をオンにします。
3. USB でつなぎ、「USB デバッグを許可しますか？」にこの Mac を許可します。
4. `adb devices` に、その端末が `unauthorized` ではなく `device` と出ることを確かめます。

**iOS**

1. Xcode を入れます。端末（iOS 16 以降）で、設定、プライバシーとセキュリティを開き、「デベロッパモード」をオンにします。端末が再起動します。
2. USB でつなぎ、「このコンピュータを信頼しますか？」で「信頼」を選びます。
3. Appium と XCUITest ドライバーを入れます：`npm install -g appium`、続けて `appium driver install xcuitest`。起動は `appium` です。
4. WebDriverAgent に署名します：`appium driver run xcuitest open-wda` で Xcode にそのプロジェクトが開きます。`WebDriverAgentRunner` ターゲットの Signing & Capabilities で、自分のチームを選びます。
5. `xcrun devicectl list devices` に、その端末が出ることを確かめます。

くわしくは Appium の説明にあります：[端末の準備](https://github.com/appium/appium-xcuitest-driver/blob/master/docs/getting-started/device-setup.md)（設定の「デベロッパ」で「UI オートメーション」をオンにすることも求めています）と、[プロビジョニングプロファイル](https://github.com/appium/appium-xcuitest-driver/blob/master/docs/getting-started/provisioning-profile/index.md)。

**端末を書く。** 端末の id を、1 行に 1 つ、いま動かしている worktree の最上位にある `.forge/devices` に書きます。Android は `adb devices` に出る serial、iOS は `xcrun devicectl list devices` に出る `identifier` です。このファイルは worktree ごとのものなので、新しい worktree には新しく書きます。git には入れないでください。PR のコミット自身が持っている `.forge/devices` は、`/forge:review-pr` は読みません。

```bash
mkdir -p .forge && printf '*\n' > .forge/.gitignore
printf '%s\n' '<device id>' >> .forge/devices
```

## ブランチ保護（任意）

forge は、リポジトリの設定を変えません。GitHub の側でも守らせたい時は、既定のブランチに、ブランチ保護のルール（かルールセット）を自分で設定します。

1. Settings の Branches（か Rules）で、既定のブランチにルールを足します。
2. 「Require a pull request before merging」をオンにし、承認を 1 人以上にします。forge はあなたのアカウントで PR を作り、GitHub では自分の PR を自分で承認できないので、承認は別の人が付けます。
3. 「Require status checks to pass before merging」をオンにし、`forge/verify` を足します。これはコミットの状態表示で、GitHub Actions のチェックではありません。一覧に名前が出ない時は、先に `/forge:verify` で 1 つの PR に付けてください。GitHub が一覧に出すのは、過去 7 日以内に完了したチェックだけなので、1 週間何も無いと、名前がまた一覧から消えることがあります（GitHub の文書にある動きで、ここでは確かめていません）。

このルールがあると、状態表示が `pending`（失敗は無いが未確認が残る）か `failure` のコミットは、マージできません。関門で未確認を承知で承認すると、forge は `success` を付け、承認した件数を状態表示の説明に書きます。

## 依存するもの

forge は、ほかのプラグインを要りません。Claude Code の機能を 2 つ使います。

| コマンド | 提供元 | 使うもの |
|---------|--------|---------|
| `/code-review --fix` | Claude Code 組み込み | `/forge:finalize` |
| `/security-review` | Claude Code 標準バンドルのスキル | `/forge:finalize` |

`/forge:trace`・`/forge:verify`・関門の後の書き戻しは、このほかに、セッションにある Figma・資料・ブラウザー・シミュレーターのツールも使います。forge はそれらを入れません。無い時は、リンクは「開けなかった」、確認は「未確認」として、足りないものを書きます。

> **`/code-review` について:** Claude 側から起動できるかどうかは、Claude Code の
> バージョンではなく**実行時のフィーチャーゲート**で決まります。`/forge:finalize` は
> まず起動を試みます。許可されていれば、そのままレビューが走ります。拒否された時、
> 単独で呼んでいれば、`/forge:finalize` はいったん止まって `/code-review --fix` の
> 入力を頼み（レビュー 1 周ごとに 1 回）、終わると自分で再開します。通しの中では、
> `gate.md` に `[blocked]` の行を書いて、そのレビューを飛ばします。コマンド自体が
> 使えない時は、レビューを飛ばし、飛ばしたことを記録します。ほかは変わりません。

> **SuperPowers について:** forge は SuperPowers を要りません。`/forge:review-design` は
> SuperPowers が書く設計書・計画書も読みます。また、`READY` と判定した SuperPowers の
> 計画書は、入っていれば `superpowers:subagent-driven-development` か
> `superpowers:executing-plans` に渡します。

## `/forge:review-design`

`/forge:review-design` は、設計書（spec）か計画書（plan）を読み、実装に進んでよいかを判定します。読めるのは、forge が書くもの（`/forge:design` が `docs/forge/specs/` に書く設計書と、`/forge:plan` が `docs/forge/plans/` に書く計画書）と、SuperPowers が書くもの（`superpowers:brainstorming`・`superpowers:writing-plans`）です。`/forge:design` と `/forge:plan` は自分でこれを呼びます。ほかの文書には、手で呼んでください。

確認するのは、完全性・内部整合性・リポジトリとの整合・抜け観点・実装可能性・スコープ・前提の根拠・代替案の痕跡・YAGNI・受け入れ条件の 10 観点に加えて、次の 5 つです。入力の上限とエラー応答、データの状態の組み合わせ、その変更で事実と合わなくなる資料や API 定義、変わる共通部品をほかに使っている所、そして（forge の文書だけ）Issue を照合した照合表の全部の行を、設計か計画が受け持っているか。最後の確認には照合のファイルが要りますが、それは `/forge:trace` を流したチェックアウトの中にしかありません。照合のファイルが無いチェックアウトでは、この確認を飛ばし、レポートに 1 行でそう書きます。飛ばすことは失敗ではありません。`Blocker` と `Major` と未解決の `Ask` がすべて 0 のときだけ `READY` と判定します。

既定では対話形式です。判定を出したあと、指摘を 1 件ずつ選択式のカードで示し（修正を適用するか文書のままにするか、設計判断ならどの案にするか）、回答をまとめて反映して再レビューします（最大 3 周）。最初のカードでは全文レポートを選ぶこともできます。`--report-only` を付けるとレポートで止まりファイルを変更しないので、フックや CI からはこちらを使ってください。質問できない環境（`claude -p`、フック、eval のサンドボックス）では自動的にこのモードに落ちます。完全に無人で実行するには `--report-only` に加えて、種別が一意に定まるパス（`specs/` または `plans/` 配下、もしくは `-design.md` で終わるファイル名。ただし両方を含むパスは除く）を明示的に渡してください。渡さない場合、対象文書やその種別を質問することがあります。`--fix` は互換のため受け付けますが、動作は既定と同じです。**1.x から上げる場合:** フックや CI でフラグなしに `/forge:review-design <path>` を回していたなら `--report-only` を足してください。フラグなしでも動くのは、ヘッドレスのセッションに質問ツールが無いからにすぎません。

```bash
# 最新の設計書をレビューし、指摘をカードで 1 件ずつ確認する。同じ機能の
# spec と plan が同じ日付の時は、通常、先にどちらを見るか質問されます。
/forge:review-design

# レポートのみ（フックや CI のゲート向け）
/forge:review-design docs/forge/specs/2026-08-29-foo-design.md --report-only
```

## `/forge:review-pr`

`/forge:review-pr` は、PR を人間が最終レビューするための準備をします。PR・関連 Issue の完了定義・**その Issue の中のリンク全部**（開けなかったリンクは、理由を添えて知らせます。黙って落としません）・リポジトリのルール（`CLAUDE.md`・`REVIEW.md`・セットアップ手順）・一次レビューをすべて読み、AI が確認できること（コード・テスト・CI ログ・Issue の照会、1 回の確認のあとにローカル環境での E2E とブラウザ確認）を実行します。PR のいちばん新しいコミットに `forge/verify` の状態表示が付いていれば、その結果を使います。準備ができて `.forge/devices` に書いてある実機は、AI が動かします（上の説明を見てください）。出力は 2 つの Markdown ファイルです。1 つは **レビュアーがやることの一覧（これで全部）** を冒頭に置き（判断・期待結果つきの手順・AI の根拠の抜き取り確認）、チェックリスト全体を付録にしたもの、もう 1 つは提出用のレビュー文の下書きです。どちらも実行した worktree の `.forge/review-pr/` の下（本体のチェックアウトでは `.git/forge/review-pr/` の下）に書き、実行時にフルパスを表示します。worktree の中で実行すると PR の head をそこに detached で、git の hook を止めて checkout し、追跡ファイルに未コミットの変更があれば止まります。PR が Claude Code の設定や `CLAUDE.md` を変えている場合は、PR のコードを実行してよいとあなたが答えるまで head をディスクに置きません。本体のチェックアウトでは何も checkout しません。`.forge/` の下のファイルは未追跡で、専用の `.gitignore` により `git add` に拾われず、worktree と一緒に消えます。頼まれない限り GitHub には投稿せず、結論の判断はしません。提出前には head のコミットを確認し直します。環境を作ると PR のコードを手元で実行するため、先に確認を取ります。環境を作らない場合は `--no-env` を付けます。

```bash
/forge:review-pr https://github.com/OWNER/REPO/pull/123
/forge:review-pr 123 --no-env
```

## 出力言語

メッセージ・通知・コミットメッセージ本文・レビューリプライは、**会話している言語で返ります。**設定は不要です。日本語で話しかければ日本語、英語なら英語です。

> **1.6 で撤去:** 以前のバージョンは `FORGE_LANG` 環境変数を読んでいました
> （`FORGE_LANG=en /forge:finalize`、または `export FORGE_LANG=en`）。現在は
> どこからも読まれず、設定しても何も起きません。代替はありません — 会話の言語
> がその答えであり、それを言い直すだけの変数は同じ事実の 2 つ目の置き場でした。
> シェルの profile に `export FORGE_LANG=…` が残っていれば、その行は削除して
> 構いません。

> **翻訳されないもの:** 人ではなく機械が読む文字列は、どの言語でも英語のまま
> です。Conventional Commits の接頭辞（`fix:` など）、すべての絵文字、コマンド名
> とファイル名、そして各スキルが自身の出力から読み戻す内部キーが該当します。
> CI のゲートは `/forge:review-design` の出力を `Verdict:` や `NOT READY` で
> grep するため、これらを翻訳すると壊れます。
>
> ここに一覧は置きません。該当する文字列はすべて、スキルのファイル内の定義箇所
> に「何がそれを読むのか」と併せて明記してあります。ここにも一覧を置くとそれは
> 二つ目の複製になり、キーが増えた最初の一回で古くなります。

## 前提条件

- **`git`** と **git リポジトリ**：forge はすべてのパスをリポジトリルート基準で解決します。`/forge:review-design` に必要なのは、この一覧ではここまでです。
- **`gh`**：インストールして、そのリポジトリに入れる権限で認証済みであること。PR・Issue・状態表示を読み書きするスキルすべてが使います。
- **`node`**：フックと、スキルが呼ぶスクリプトを動かします。forge に、入れるパッケージはありません。
- **`jq`**：スキルが JSON の記録を読むのに使います。
- リポジトリで GitHub Actions などの **CI** が動いていること：`/forge:finalize`・`/forge:verify`・`/forge:watch` が流す検査と、見る相手があるようにするためです。
- **macOS**：単独で呼んだ `/forge:watch` の最後のデスクトップ通知にだけ要ります。`osascript` が無ければ、端末の報告がその代わりになります。
- `/forge:review-pr` は、PR のリポジトリをクローンした手元のリポジトリの中で実行してください（fork でも、そのリポジトリを指すリモートがあれば使えます）。そのクローンの worktree の中なら PR の head を checkout します（本体のチェックアウトでは head を fetch するだけです）。確認用の環境を作る場合は、そのリポジトリのセットアップ手順が求めるものも必要です。
- `/forge:verify` が使うブラウザ・シミュレーター・エミュレーター・端末は、試すアプリが要るものです。足りないものは、準備を書いて「未確認」にします。

## 出典

流れの順番（設計・計画・実装・確認・仕上げ・レビュー）は、[SuperPowers](https://github.com/obra/superpowers) v7.1.0（obra/superpowers、MIT）に沿っています。forge は考え方だけを取り入れて、自分の言葉で書き直しており、SuperPowers の文章は写していません。
