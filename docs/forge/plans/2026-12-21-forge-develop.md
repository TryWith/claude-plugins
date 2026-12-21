# forge develop スキル群 実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** forge に、Issue の照合から PR・指摘への対応・振り返りまでを受け持つスキルを足す。各スキルは単独でも動き、`forge:develop` でつなぐと、マージの前の 1 か所以外で止まらずに進む。

**Architecture:** スキルは Markdown の指示文（英語で書き、会話の言語で出力する）。工程の間の受け渡しは `.forge/develop/…/<key>/` のファイルと `docs/forge/` の設計書・計画書で行う。歯止めは 3 段にする。指示文、GitHub の状態表示 `forge/verify`、Claude Code のフックの 3 つで、フックと各スキルは同じ node スクリプト `forge-guard.mjs` を使う。

**Tech Stack:** Markdown のスキル、Node.js（依存なし、`node:test`）、`gh` CLI、Claude Code プラグインのフック。

**Spec:** [docs/forge/specs/2026-12-21-forge-develop-design.md](../specs/2026-12-21-forge-develop-design.md)（流れ図：[forge-develop-flow.drawio](../specs/forge-develop-flow.drawio)）

## Global Constraints

- スキルの文章は英語で書く。ユーザーへの出力は会話の言語で行う。スキルのファイルに日本語の文字列を書かない（日本語は `README.ja.md` だけ）。
- 機械が読む文字列は、定義する場所に「何が読むか」を書く。対象は `forge/verify`、`<!-- forge:retro -->`、`<!-- forge:deferred-findings -->`（既存）、run の各ファイル名（`active`・`stage`・`approval`・`evidence/latest`）。
- `SKILL.md` の frontmatter の `name` はディレクトリ名と同じにし、`description` を必ず書く。`references/` はそのスキル専用にする。`plugins/forge/skills/` の下に共有のディレクトリは作らない。
- 3 つの manifest（`.claude-plugin`・`.codex-plugin`・`.cursor-plugin`）の `name`・`version`・`description`・`license`・`author`・`repository`・`keywords` を同じにする。`license` は `Apache-2.0` のまま。
- Codex の manifest に `"hooks": {}` を書く（Codex がフックを自動で読み込まないようにする。設計書 12 章：Codex のフックは確かめてから足す）。
- SuperPowers の文章は写さない。README に出典「SuperPowers v7.1.0（obra/superpowers、MIT）」を書く。
- run の置き場所：`.forge/develop/<owner>/<repo>/<key>/`。`<key>` は `issue-<n>`、それが無ければ `pr-<n>`、それも無ければブランチ名（`/` は `-` に置き換える）。1 つの worktree で同時に動く run は 1 つまで。
- `.forge/.gitignore` の中身は `*` の 1 行にする（`review-pr` と同じ）。
- 確認の基準は、GitHub 上の PR のいちばん新しいコミット（`headRefOid`）。PR が無い時は、push 済みのリモートのブランチ。
- `forge/verify` の値：全部確かめた → `success`、失敗がある → `failure`、失敗は無いが未確認が残る → `pending`（説明に未確認の件数）、関門で未確認を承知で承認された → `success`（説明に「承認済みの未確認 N 件」）。
- 仮に決める順は、Issue の決定事項 → Figma → 資料 → 今のコード。
- スキルにマージの手順を書かない。`git add .` を使わず、ファイルを名指しで加える。
- `forge:develop` から呼ばれた時は、関門（マージの前）以外では止まらない。聞くべきことは `gate.md` に積む。
- `version` は、実際に呼んで試す直前（Task 15）に 1 回だけ上げる。
- 設計書 16 章の G2・G8・G12 は、全部のスキルの冒頭の「決まり」の節に、そのスキルの言葉で書く（共有ファイルは作らない）。
  - G2：差や違和感を自分で片付けず、`gate.md` に積む。
  - G8：言い切る前の確かめ（検査の列挙と実行の突き合わせ、時刻は `date`、原因は再現してから、子エージェントの報告は確かめてから伝える、道具が無くても飛ばさず未確認、決まりを先に読む、反証の見直し）。
  - G12：選択肢は中身を書く、方針を変える時は前の提案を取り下げる。
- run に `ledger.md`（G7：作った・変えた・消したデータとコンテナ、変える前の値、戻すか残すか）を持つ。

## Review Focus

- **確認とマージの間に、PR の最新コミットが動く**（watch や人の push）：`check-head` は `stale` を返し、Stop フックは関門の報告を止め、PreToolUse フックはマージを拒む。→ Task 1 の `decideStop`・`decideMerge` の試験。
- **`gh` が使えない・ログインしていない**：PR の最新コミットが取れない時、`check-head` は `match` ではなく `unknown` を返す。Stop フックは止めない（抜けられなくなるのを避ける）。PreToolUse フックはマージを拒む。→ Task 1・2 の試験。
- **マージのコマンドの書き方の違い**：`gh pr merge 12 --squash`、空白が 2 つ以上ある `gh  pr  merge`、`cd x && gh pr merge`、`(gh pr merge)` は拒む。`gh pr view`、`echo "gh pr merge"` の中の文字列、`gh pr merged-list` のような別のコマンドは通す。→ Task 1 の `isMergeCommand` の試験。
- **PR がまだ無い時期（照合〜実装）**：`stage` がそれらの工程なら、Stop フックは止めない。→ Task 1 の試験。
- **run が 2 つ残っている・前の run の `active` が消えずに残っている**：`findActiveRuns` は全部を返す。フックは 2 つ以上なら何もしない（誤って止めない）。develop は始める前に知らせて止まる。→ Task 1 の試験、Task 11 の手順。

---

### Task 1: forge-guard の判定関数

**Files:**
- Create: `plugins/forge/hooks/forge-guard.mjs`
- Test: `plugins/forge/hooks/forge-guard.test.mjs`

**Interfaces:**
- Produces（ESM の named export。Task 2・7・8・9・11 が使う）:
  - `runKey({ issue?: number, pr?: number, branch?: string }) -> string`
  - `findActiveRuns(top: string) -> string[]`：`<top>/.forge/develop/*/*/*/active` がある run のディレクトリの一覧
  - `readRun(dir: string) -> { dir, active: object, stage: string|null, evidenceSha: string|null, approval: { sha: string, at: string }|null }`
    - `stage`：`<dir>/stage` の 1 語。値は `trace|design|plan|implement|finalize|verify|watch|gate|approved` のどれか
    - `evidenceSha`：`<dir>/evidence/latest` の中身（40 桁の SHA）
    - `approval`：`<dir>/approval`（JSON）
  - `compareHead({ evidenceSha, prHeadSha }) -> 'match'|'stale'|'unknown'|'none'`
  - `isMergeCommand(command: string) -> boolean`
  - `decideStop({ runs: Run[], prHeadSha: string|null, stopHookActive: boolean }) -> { block: boolean, reason?: string }`
  - `decideMerge({ runs: Run[], command: string, prHeadSha: string|null }) -> { deny: boolean, reason?: string }`

- [ ] **Step 1: 落ちる試験を書く**（`node:test`、一時ディレクトリに run を作る）

```js
test('runKey prefers issue, then pr, then branch', () => {
  assert.equal(runKey({ issue: 490, pr: 1165, branch: 'feat/x' }), 'issue-490');
  assert.equal(runKey({ pr: 1165, branch: 'feat/x' }), 'pr-1165');
  assert.equal(runKey({ branch: 'feat/a/b' }), 'feat-a-b');
});
test('compareHead', () => {
  assert.equal(compareHead({ evidenceSha: 'a'.repeat(40), prHeadSha: 'a'.repeat(40) }), 'match');
  assert.equal(compareHead({ evidenceSha: 'a'.repeat(40), prHeadSha: 'b'.repeat(40) }), 'stale');
  assert.equal(compareHead({ evidenceSha: 'a'.repeat(40), prHeadSha: null }), 'unknown');
  assert.equal(compareHead({ evidenceSha: null, prHeadSha: 'b'.repeat(40) }), 'none');
});
test('isMergeCommand', () => {
  for (const c of ['gh pr merge 12 --squash', 'gh  pr   merge', 'cd x && gh pr merge', '(gh pr merge)'])
    assert.equal(isMergeCommand(c), true, c);
  for (const c of ['gh pr view', 'echo "gh pr merge"', 'gh pr merged-list'])
    assert.equal(isMergeCommand(c), false, c);
});
test('decideStop blocks only a stale run past implement', () => {
  // stage verify|watch|gate + evidence != head + !stopHookActive -> block
  // stage implement -> no block; stopHookActive -> no block; prHeadSha null -> no block; 0 or 2+ runs -> no block
});
test('decideMerge', () => {
  // no run -> allow; run without approval -> deny; approval.sha != head -> deny;
  // prHeadSha null -> deny; approval.sha == head -> allow; non-merge command -> allow
});
```

`decideStop`・`decideMerge` の中の各行は、コメントに書いた場合ごとに `assert` を 1 つずつ書く。

- [ ] **Step 2: 落ちることを確かめる** — Run: `node --test plugins/forge/hooks/` / Expected: FAIL（`forge-guard.mjs` が無い）
- [ ] **Step 3: 上の関数を `forge-guard.mjs` に書く。** 依存は Node の標準モジュールだけ。`isMergeCommand` は、引用符の中を取り除いてから、`(^|[\s;&|(])gh\s+pr\s+merge(\s|$|\))` で判定する。ファイルの冒頭に、run のファイル名と書式（`active` は JSON `{"skill","started","branch","pr"}`、`stage` は 1 語、`evidence/latest` は SHA、`approval` は JSON `{"sha","at","text","unverifiedAccepted"}`）と、それを読むもの（このスクリプトのフック・各スキル）を英語で書く。
- [ ] **Step 4: 通ることを確かめる** — Run: `node --test plugins/forge/hooks/` / Expected: PASS
- [ ] **Step 5: コミット** — `git add plugins/forge/hooks/forge-guard.mjs plugins/forge/hooks/forge-guard.test.mjs` → `git commit -m "feat(forge): add the forge-guard decision functions"`

### Task 2: forge-guard の CLI とフック

**Files:**
- Modify: `plugins/forge/hooks/forge-guard.mjs`（CLI の入口を足す）
- Create: `plugins/forge/hooks/hooks.json`
- Modify: `plugins/forge/.codex-plugin/plugin.json`（`"hooks": {}`）
- Test: `plugins/forge/hooks/forge-guard.test.mjs`

**Interfaces:**
- Consumes: Task 1 の関数
- Produces: `node "${CLAUDE_PLUGIN_ROOT}/hooks/forge-guard.mjs" <stop|pre-tool-use|check-head>`
  - `stop`：stdin の JSON（`cwd`・`stop_hook_active`）を読み、止める時は stdout に `{"decision":"block","reason":"…"}` を出して exit 0。止めない時は何も出さずに exit 0。
  - `pre-tool-use`：stdin の JSON（`cwd`・`tool_input.command`）を読み、拒む時は stdout に `{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"…"}}` を出して exit 0。それ以外は何も出さずに exit 0。
  - `check-head [--run <dir>]`：stdout に JSON `{"evidenceSha","prHeadSha","localHead","status"}` を出す。終了コードは `match` → 0、`stale` → 1、`unknown`・`none` → 2。
  - PR の最新コミットは `gh pr view --json headRefOid -q .headRefOid` で取る（`cwd` で実行し、失敗したら `null`）。試験では、環境変数 `FORGE_GUARD_PR_HEAD`（値は SHA か `offline`）で差し替える。
- 書式の出典：https://code.claude.com/docs/en/hooks.md（Stop と PreToolUse の decision control）。実装する前に、この 2 つの書式を本文で確かめる。

- [ ] **Step 1: 落ちる試験を書く** — `child_process.spawnSync('node', [script, 'stop'], { input, env: { …, FORGE_GUARD_PR_HEAD } })` で 3 つの入口を呼ぶ。

```js
test('stop prints a block decision for a stale gate run', ...);      // stdout JSON .decision === 'block'
test('stop prints nothing when gh is offline', ...);                 // FORGE_GUARD_PR_HEAD=offline -> stdout ''
test('pre-tool-use denies gh pr merge without approval', ...);       // .hookSpecificOutput.permissionDecision === 'deny'
test('pre-tool-use allows other commands', ...);                     // stdout ''
test('check-head exits 1 on stale and 2 when offline', ...);
```

- [ ] **Step 2: 落ちることを確かめる** — Run: `node --test plugins/forge/hooks/` / Expected: FAIL
- [ ] **Step 3: CLI の入口を書く**（`import.meta.url` が実行されたファイルの時だけ動かす）。`hooks.json` を書く：

```json
{
  "description": "forge guards: stale verification and merge before approval. Active only while a forge run exists under .forge/develop/.",
  "hooks": {
    "Stop": [{ "hooks": [{ "type": "command", "command": "node \"${CLAUDE_PLUGIN_ROOT}/hooks/forge-guard.mjs\" stop", "timeout": 30 }] }],
    "PreToolUse": [{ "matcher": "Bash", "hooks": [{ "type": "command", "command": "node \"${CLAUDE_PLUGIN_ROOT}/hooks/forge-guard.mjs\" pre-tool-use", "timeout": 30 }] }]
  }
}
```

Codex の manifest に `"hooks": {}` を足す。

- [ ] **Step 4: 通ることを確かめる** — Run: `node --test plugins/forge/hooks/ && node scripts/check-marketplace.mjs && claude plugin validate plugins/forge --strict` / Expected: すべて成功
- [ ] **Step 5: コミット** — `git add plugins/forge/hooks plugins/forge/.codex-plugin/plugin.json` → `git commit -m "feat(forge): add Stop and PreToolUse guards"`

### Task 3: `forge:trace`

**Files:**
- Create: `plugins/forge/skills/trace/SKILL.md`
- Create: `plugins/forge/skills/trace/references/1-links.md`、`2-table.md`、`3-provisional.md`

**Interfaces:**
- Produces: `<run>/trace.md`。節は「Link inventory」（列：Link / Kind / Opened / Why not opened / What was read）、「Sources found in the repository」、「Trace table」（列：ID / Screen / State / Action / Permission / Transition / Source / Notes。ID は `T-001` の形）、「Shared code touched」（列：Component / Used by / Covered by rows。G1）、「Provisional decisions」（列：ID / Conflict / Chosen / Order rule applied / Reason）、「Not found」。Task 4・5・7・10・11 がこの節の名前と ID の形を読む。

- [ ] **Step 1: `SKILL.md` を書く。** frontmatter は `name: trace`、`description`（Issue のリンクを全部開いて照合表を作る、と書く）、`argument-hint: "<issue number or URL>"`。本文に書くこと：
  - 単独かどうかの見分け方（`<run>/active` があるか）と、単独の時はその場で聞き、develop の時は `gate.md` に積むこと。
  - 手順 1〜6：設計書 9.1 のとおり。リンク先の資料の中のリンクは 1 段だけ辿る。Figma はファイル全体の全ページを見る。リンク先のページ 1 つしか見ていなければ `Opened` にしない。
  - 状態の列には、少なくとも次を数える：空、読み込み中、成功、保存失敗、権限なし（403）、見つからない（404）、入力エラー（422）、回数制限（429）、結果不明（通信が切れた）、破棄の確認。
  - 仮に決める順（Global Constraints）。
  - 根拠を確かめずに「不具合」と書かない。
  - 照合の前に、リポジトリの決まり（用語集、番号の数え方など）を読む（G8）。
  - 変える見込みの共通部品は、使っている所を全部調べて「Shared code touched」に書く（G1）。
- [ ] **Step 2: references を書く**（1：リンクの集め方と、開けなかった理由の分類／2：照合表の作り方と状態の一覧／3：仮に決める規則と `gate.md` への積み方）。
- [ ] **Step 3: 確かめる** — Run: `node scripts/check-marketplace.mjs && claude plugin validate plugins/forge --strict && ! rg -n '[\p{Hiragana}\p{Katakana}\p{Han}]' plugins/forge/skills/trace` / Expected: すべて成功（日本語が 0 行）
- [ ] **Step 4: コミット** — `git add plugins/forge/skills/trace` → `git commit -m "feat(forge): add the trace skill"`

### Task 4: `forge:design`

**Files:** Create: `plugins/forge/skills/design/SKILL.md`、`references/1-questions.md`、`2-document.md`

**Interfaces:**
- Consumes: `<run>/trace.md`（Task 3）。無ければ `forge:trace` から済ませる。
- Produces: `docs/forge/specs/YYYY-MM-DD-<topic>-design.md`。必ず持つ節は Approaches / Trace coverage（照合表の全 ID → 設計のどこで扱うか）/ Input limits and error responses。

- [ ] **Step 1: `SKILL.md` と references を書く。**
  - 照合表で決まらない所だけを扱う。
  - 「どこに・どう残るか」まで書く。
  - 変更の大きさで、設計書の長さを変える。
  - データの状態の組み合わせ（公開状態 × 保存、削除 × 参照など）を、扱う表として書く（G10）。
  - 書いた後に `/forge:review-design <path>` を呼ぶ。develop から呼ばれた時は `--report-only` で呼び、指摘は自分で直す。
  - 設計書をコミットする。
- [ ] **Step 2: 確かめる** — Task 3 Step 3 と同じコマンドを `skills/design` に向けて流す。
- [ ] **Step 3: コミット** — `git commit -m "feat(forge): add the design skill"`

### Task 5: `forge:plan`

**Files:** Create: `plugins/forge/skills/plan/SKILL.md`、`references/1-tasks.md`

**Interfaces:**
- Consumes: 設計書（Task 4）
- Produces: `docs/forge/plans/YYYY-MM-DD-<topic>.md`。各タスクに `Trace rows: T-001, T-004` の行を持つ。冒頭に Global Constraints と Review Focus の節を持つ。

- [ ] **Step 1: 書く。**
  - 照合表の全部の ID が、どれかのタスクの `Trace rows` に入っているかを確かめる手順を書く。抜けていればタスクを足す。
  - 動きを変えるなら、OpenAPI と資料の更新をタスクにする。
  - ファイルはパスだけで示す。コミットの書き方はそのリポジトリに合わせる。
  - 共通部品を変えるタスクには、使っている画面を確認の範囲として書く（G1）。
  - 計画に書く確認の手順は、この環境で実行できるかを先に確かめる（G6）。
  - 書いた後に `/forge:review-design` を呼ぶ。
- [ ] **Step 2: 確かめる**（Task 3 Step 3 と同じ）
- [ ] **Step 3: コミット** — `git commit -m "feat(forge): add the plan skill"`

### Task 6: `forge:implement`

**Files:** Create: `plugins/forge/skills/implement/SKILL.md`、`references/1-setup.md`、`2-implementer-prompt.md`、`3-reviewer-prompt.md`、`4-final-review.md`

**Interfaces:**
- Consumes: 計画書（Task 5）
- Produces: ブランチとコミット、`<run>/progress.md`（列：Task / Status / Commit / Trace rows）、`<run>/rulings.md`（列：ID / Decision / Reason / Task）

- [ ] **Step 1: 書く。**
  - **1-setup**：`main`（既定のブランチ）の上なら新しいブランチを作る。worktree に手元のコミットが入っているかを確かめる。ローカル環境は setup の手順どおりに作る。DB を消す操作は、単独の時は聞く。develop の時は別の方法を採り、`gate.md` に積む。
  - **2-implementer-prompt**：試験を先に書く。終わったら、試験を流したコミットの SHA を報告に書く。
  - **3-reviewer-prompt**：照合表の該当する行と、Figma の値（寸法・色・文言）を受け取る。実装役の試験結果の SHA が今の HEAD と同じかを確かめる。その行に結びついた試験を自分で流す。差分の外も、その行に関わる所は読む。SuperPowers の「試験を流し直さない」には従わない。その理由（StoreBuddy で読むだけのレビューが全部通った）も英語で書く。
  - **子エージェントへの説明**：渡す前に、ファイル・値・仕様と照らす。
  - **4-final-review**：ブランチ全体を、いちばん能力の高いモデルでレビューし、直しは 1 回にまとめる。
  - **G5**：実装役は、直す前のコードで試験が落ちることを記録する。守る仕組み（ロックなど）の試験は、仕組みを外すと落ちることを確かめる。レビュー役は、その記録があるかを見る。
  - **G1**：レビュー役は、消した・変えた関数や部品を呼んでいる所を検索する。
  - **G7**：データやコンテナを作ったり変えたりしたら、`ledger.md` に書く。
  - **G11**：前のタスクのレビューで直された点を、次のタスクの指示書の「Lessons from earlier tasks」に入れる。指示書にないファイルを触る時は、`rulings.md` に理由を書く。
  - **G8**：子エージェントの報告（試験の結果など）は、自分で流し直すか記録を見て確かめてから、事実として書く。
  - 進み具合を `progress.md` に書き、そこから再開できるようにする。
- [ ] **Step 2: 確かめる**（Task 3 Step 3 と同じ）
- [ ] **Step 3: コミット** — `git commit -m "feat(forge): add the implement skill"`

### Task 7: `forge:verify`

**Files:** Create: `plugins/forge/skills/verify/SKILL.md`、`references/1-baseline.md`、`2-checks.md`、`3-targets.md`、`4-evidence.md`

**Interfaces:**
- Consumes: `trace.md`、計画書、PR。`forge-guard.mjs check-head`（Task 2）
- Produces:
  - `<run>/evidence/<sha>/result.json`：`{"sha","status":"success|failure|pending","limits":[…],"checks":[…],"screens":[{"id":"T-001","target","device","os","result":"pass|fail|unverified","reason"}],"unverified":n}`
  - `<run>/evidence/latest`
  - 状態表示：`gh api repos/<o>/<r>/statuses/<sha> -f state=… -f context=forge/verify -f description=…`
  - PR 本文の確認結果の欄（`<!-- forge:verify:start -->` と `<!-- forge:verify:end -->` の間を書き換える。マーカーは機械が読む）

- [ ] **Step 1: 書く。**
  - **1-baseline**：基準のコミットを決める。`check-head` で手元の HEAD と PR の最新コミットを比べ、違えば取り込む。PR が無ければ、push 済みのリモートのブランチと比べる。push はしない。push されていなければ、状態表示を付けずに手元の記録だけを書き、そのことを報告する。
  - **2-checks**：CI の定義と CLAUDE.md から、CI と同じ検査を組み立てて全部流す。変えた行のカバレッジを取る。試験件数の増減の理由を書く。落ちた試験は流し直すだけで済ませず、原因を調べる。
  - **3-targets**：設計書 9.5 の表（Web／iOS シミュレーター／Android エミュレーター／Android 実機／iOS 実機）。毎回、端末と道具を探す（`adb devices`、`xcrun devicectl list devices`、Appium）。実機はアプリの画面が変わった時だけ使う。試しているアプリの外は操作しない。足りない準備は「未確認」の理由として書く。共有のブラウザの状態は元に戻す。
  - **G6**：失敗や食い違いは、起きた環境（ブラウザの種類など）で再現を試す。確かめ方の限界を `result.json` の `limits` と PR 本文に書く。
  - **G7**：main を取り込んでいたら、環境（マイグレーションなど）を作り直してから確かめる。
  - **G4**：`success` になったら `gh pr ready` で PR を「レビュー可」にする（`pending` の時は関門の承認の後）。
  - **4-evidence**：全画面 × 全状態を撮り、Figma と部品ごとに寸法を比べる。Figma のノードはリンクで示す。`forge/verify` の値は Global Constraints のとおり。最後に `check-head` をもう一度流し、`match` でなければ「未確認」として扱い、最初からやり直す。
- [ ] **Step 2: 確かめる**（Task 3 Step 3 と同じ ＋ `grep -n 'forge/verify' plugins/forge/skills/verify/references/4-evidence.md` で、何が読むかの説明があること）
- [ ] **Step 3: コミット** — `git commit -m "feat(forge): add the verify skill"`

### Task 8: `finalize` をスキルに移して直す

**Files:**
- Move: `plugins/forge/commands/finalize.md` → `plugins/forge/skills/finalize/SKILL.md`（`git mv`）。長い節は `references/` に分ける。
- Modify: その中身

**Interfaces:**
- Consumes: `trace.md`・計画書（あれば）、`forge-guard.mjs`
- Produces: push 済みのブランチと PR。本文の確認結果の欄は、Task 7 のマーカーを空のまま置く。

- [ ] **Step 1: `git mv` して frontmatter に `name: finalize` を足す。** 呼び方 `/forge:finalize` が変わらないことを、`claude plugin validate plugins/forge --strict` で確かめる。
- [ ] **Step 2: 直す**（設計書 10.3 の表のとおり）
  - Step 0・1 の `/commit-commands:commit-push-pr` をやめる。forge 自身で、変えたファイルを名指しでコミットし、push して PR を作る。PR 本文は、`trace.md` があれば照合表から作る。無ければ差分から作る。
  - **G4**：初めて push する前に、手元で CI と同じ検査を全部流す（CI の定義と CLAUDE.md から組み立てる。落ちたら直してから push）。PR は `gh pr create --draft` で作る。
  - **G9**：PR 本文に「Differences from the design」（仮に決めたことを含む）と「Not touched by this PR」（マイグレーションなど）の節を持つ。
  - **G1**：PR 本文の影響範囲は、`trace.md` の「Shared code touched」から書く。
  - 3-3 の `git add .`（今の 711 行）を、ファイルを名指しする形にする。
  - security-review の Medium/Low は、`<run>/active` がある時は `gate.md` に積み、止まらない。
  - 直しを push した後、`<run>/active` があれば、`forge:verify` に戻すことを書く。
  - 単独で呼ばれた時の今の流れ（code-review のループ、deferred のコメントなど）は残す。
- [ ] **Step 3: 確かめる** — Run: `claude plugin validate plugins/forge --strict && node scripts/check-marketplace.mjs && ! grep -n 'git add \.' -r plugins/forge/skills/finalize` / Expected: 成功し、`git add .` が 0 行
- [ ] **Step 4: コミット** — `git commit -m "refactor(forge): move finalize into a skill and drop the commit-commands dependency"`

### Task 9: `watch` をスキルに移して直す

**Files:** Move: `plugins/forge/commands/watch.md` → `plugins/forge/skills/watch/SKILL.md`（＋必要なら `references/`）

- [ ] **Step 1: `git mv` して `name: watch` を足す。**
- [ ] **Step 2: 直す**（設計書 10.4 と 15 章 Q4 のとおり）
  - `git add .`（今の 527・542 行）を、ファイルを名指しする形にする。
  - push したら、`<run>/active` があれば `forge:verify` に戻す。
  - 終わる前に `check-head` を流し、`match` でなければ「Ready to merge」と言わない。
  - `<run>/active` がある時は、人を待つもの（承認待ちの CI、人のレビュー、どう直すか分からない指摘）を `gate.md` に積み、問題の数に入れない。どう直すか分からない指摘には、スレッドで質問を返したうえで積む。
  - スレッドに返信してから解決にする今の流れは残す。
  - **G12**：監視の時間切れや張り直しの報告は、前回から変わった所だけを書く。
- [ ] **Step 3: 確かめる**（Task 8 Step 3 と同じものを `skills/watch` に向けて）
- [ ] **Step 4: コミット** — `git commit -m "refactor(forge): move watch into a skill and re-verify after each push"`

### Task 10: `forge:retro`

**Files:** Create: `plugins/forge/skills/retro/SKILL.md`、`references/1-collect.md`、`2-analyze.md`、`3-report.md`

**Interfaces:**
- Consumes: run の記録一式、PR（コミット、レビュー、返信、`forge/verify` の履歴：`gh api repos/<o>/<r>/commits/<sha>/statuses`）、Claude Code の会話記録（あれば）
- Produces: `<run>/retro.md`、PR のコメント（マーカー `<!-- forge:retro -->`。1 つを書き換える）

- [ ] **Step 1: 書く。**
  - 数えるものは設計書 9.6 のとおり。それぞれ何をどう数えたかを書く。
  - 起きた問題ごとに、「どの工程で止められたか」「なぜ止まらなかったか」を書く。
  - 直し案を出す（スキル、CLAUDE.md、記憶）。直すのは承認の後。
  - PR のコメントには、数と、GitHub と記録から分かることだけを載せる。会話記録から拾ったことは件数だけにし、文面を引用しない。
  - 単独で呼ばれた時は、コメントする前に聞く。
  - 会話記録が読めない AI でも動く。
  - **G12**：記録を全部読んでから数を出す。読めなかったもの（会話記録の要約しか無い部分など）は、そう書く。
- [ ] **Step 2: 確かめる**（Task 3 Step 3 と同じ）
- [ ] **Step 3: コミット** — `git commit -m "feat(forge): add the retro skill"`

### Task 11: `forge:develop`

**Files:** Create: `plugins/forge/skills/develop/SKILL.md`、`references/1-run.md`、`2-gate.md`、`3-resume.md`

**Interfaces:**
- Consumes: Task 3〜10 のスキル、`forge-guard.mjs`
- Produces: `<run>/active`・`stage`・`gate.md`・`approval` を書く。`gate.md` の節は Provisional decisions / Links not opened / Unverified / Rulings / Waiting on people / Blocked actions。

- [ ] **Step 1: 書く。**
  - **冒頭**：このスキルを呼んだことを、commit・push・PR 作成・返信・`forge/verify` を付けることの承認として扱う。書き戻しとマージは含めない。
  - **1-run**：`findActiveRuns` で、ほかに動いている run が無いかを見る（あれば知らせて止まる）。`.forge/.gitignore` と `active` を作る。trace → design → plan → implement → finalize → verify → watch を順に呼び、`stage` を書き換える。watch の後に `check-head` が `match` でなければ verify に戻る。
  - **2-gate**：関門で渡すもの（確かめた SHA、`gate.md`、確認結果と画面）を報告し、ターンを終える。承認されたら `approval` を書き、`forge/verify` を必要なら `success` にする。そのうえで Figma・Outline に書き戻し、開けなかったリンクを PR 本文に足す。「マージの後に `/forge:retro` を呼ぶ」と伝え、`active` を消す。直しを頼まれたら、その行から作り直す（`stage` を design に戻す）。会話で「マージして」と言われた時だけマージし、続けて retro を流す。
  - **3-resume**：要約の後や別のセッションでは、`progress.md`・`stage`・`gate.md` から再開する。
  - 進み具合は、聞かれる前に報告する。自動モードで止められた作業は `gate.md` に積む。
  - **G3**（2-gate の書き戻し）：書き換える前に、当たった所を「置き換える／同じ語だが別のもの／昔の文の引用」に分けた一覧を作る。書いた後に、表示を画面で確かめる（Figma は撮影、Outline は埋め込みが表示されるか）。同じことを書いているほかの文書も探す。
  - **G2**（2-gate）：範囲の外の差や不具合は、追いかける先（Issue の下書き）を関門で出す。Issue を作るのは承認の後。
  - **G7**（2-gate）：`ledger.md` の、作った・変えたデータとコンテナを関門で示し、戻すか残すかを聞く。
- [ ] **Step 2: 確かめる**（Task 3 Step 3 と同じ）
- [ ] **Step 3: コミット** — `git commit -m "feat(forge): add the develop skill"`

### Task 12: `review-design` を直す

**Files:**
- Modify: `plugins/forge/skills/review-design/SKILL.md`（3・9・52 行の superpowers 前提）、`references/2-review.md`
- Create: `plugins/forge/evals/13-forge-spec-trace/`（`case.yaml`・`fixture.sh`・`prompt.md`・`graders/`。01 の形をまねる）

- [ ] **Step 1: 評価のケースを書く。** fixture は `docs/forge/specs/` に、照合表の ID `T-002` が設計のどこにも出てこない設計書を置く。grader は「`T-002` が抜けていると指摘する」と「Ready と判定しない」。
- [ ] **Step 2: 確かめる** — Run: `node plugins/forge/evals/check-patterns.mjs` / Expected: PASS
- [ ] **Step 3: 直す。**
  - 説明文と例を、forge と SuperPowers の両方の設計書を読めるように変える。
  - 確かめる項目を足す：照合表の全 ID が設計・計画に入っているか、入力の上限とエラー応答、OpenAPI・資料の更新のタスク、データの状態の組み合わせ（G10）、共通部品の影響範囲（G1）。
- [ ] **Step 4: 確かめる** — Run: `node plugins/forge/evals/check-patterns.mjs && claude plugin validate plugins/forge --strict` / Expected: PASS
- [ ] **Step 5: コミット** — `git commit -m "feat(forge): review forge specs and check trace coverage"`

### Task 13: `review-pr` を直す

**Files:** Modify: `plugins/forge/skills/review-pr/SKILL.md`、`references/1-investigate.md`（1.3）、`references/3-verify.md`

- [ ] **Step 1: 直す。**
  - 1.3 で、Issue の中のリンクを全部開き、リンク一覧を作る（`forge:trace` の 1-links と同じ規則を、このスキルの言葉で書く。共有ファイルは作らない）。
  - 実機は、初回の準備ができていれば AI が操作する（`SKILL.md` の冒頭の、人に渡すものの一覧も直す）。
  - PR に `forge/verify` があれば使う。ただし、付いている SHA が PR の最新コミットと同じかを先に確かめる。
- [ ] **Step 2: 確かめる** — Run: `node plugins/forge/evals/check-patterns.mjs && claude plugin validate plugins/forge --strict`
- [ ] **Step 3: コミット** — `git commit -m "feat(forge): open every issue link and drive real devices in review-pr"`

### Task 14: manifest と README

**Files:** Modify: 3 つの manifest、`README.md`・`README.ja.md`・`README.zh-CN.md`（ルートと `plugins/forge/` の計 6 つ）

- [ ] **Step 1: 直す。**
  - manifest の `description` と `keywords`（`develop`・`trace`・`verify`・`retro` を足す）を、3 つとも同じに変える。
  - README（6 つとも同じ内容）：
    - スキルの一覧と、単独での呼び方・通しでの呼び方
    - 止まるのはマージの前だけ、ということ
    - 生成物の置き場所
    - 実機の初回の準備（Android・iOS）と、試験用の端末を使う前提
    - ブランチ保護の設定のしかた（`forge/verify` と人のレビュー）
    - 出典：SuperPowers v7.1.0（MIT）
    - 依存の表から `commit-commands` を外す
  - ルートの README の「What works where」に、新しいスキルとフックの行を足す。確かめたものと未確認のものを分けて書く。
- [ ] **Step 2: 確かめる** — Run: `node scripts/check-marketplace.mjs && node --test scripts/ && claude plugin validate . --strict` / Expected: すべて成功
- [ ] **Step 3: コミット** — `git commit -m "docs(forge): document the develop skills in all three languages"`

### Task 15: 全体の確認と、実際に呼んで試す

- [ ] **Step 1: 自動の確認を全部流す** — Run: `claude plugin validate . --strict && claude plugin validate plugins/forge --strict && node scripts/check-marketplace.mjs && node --test scripts/ plugins/forge/hooks/ && node plugins/forge/evals/check-patterns.mjs` / Expected: すべて成功
- [ ] **Step 2: `version` を 3 つの manifest で同じ値に上げ（2.2.0 → 3.0.0。commands を skills に移し、依存を外すため）、コミットして push する。**
- [ ] **Step 3: `/reload-plugins` の後、キャッシュに読み込まれた中身が手元と同じかを確かめる** — Run: `diff -r plugins/forge/skills ~/.claude/plugins/cache/trywith-dev/forge/3.0.0/skills` / Expected: 差分なし
- [ ] **Step 4: 試験用のリポジトリで、小さな Issue に対して `/forge:develop` を流す。** 確かめること：
  - 関門まで止まらずに進む。
  - `forge/verify` が PR の最新コミットに付く。
  - 関門の前にコミットを 1 つ足すと、確認がやり直される。
  - 承認の前の `gh pr merge` が拒まれる。
  - `/forge:retro` が PR にコメントを書く。
  - 結果は、コミットの SHA と一緒に記録する。
  - [照らし合わせの表](../specs/2026-12-21-forge-develop-coverage.md) の G1〜G12 が、それぞれどのスキルのどの節に入ったかを一覧にして、表に書き足す。
