# forge develop Skills Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add skills to forge that take work from checking the Issue through to the PR, handling review comments and the retrospective. Each skill also works alone. When chained with `forge:develop`, work proceeds without stopping anywhere except 1 place before the merge.

**Architecture:** The skills are Markdown instructions (written in English, output in the conversation's language). Hand-offs between steps go through files under `.forge/develop/…/<key>/` and the design and plan documents in `docs/forge/`. The safeguards have 3 layers. The 3 are the instructions, GitHub's commit status `forge/verify`, and Claude Code hooks. The hooks and each skill use the same node script, `forge-guard.mjs`.

**Tech Stack:** Markdown skills, Node.js (no dependencies, `node:test`), the `gh` CLI, Claude Code plugin hooks.

**Spec:** `docs/forge/specs/2026-12-21-forge-develop-design.md`

> **Changed after this plan was carried out (2026-12-22):** verification now runs before the push and before the PR is opened. Where this plan says finalize → verify, chapter 15 Q5 of the spec has the order that holds.

[Open the spec](../specs/2026-12-21-forge-develop-design.md); flow diagram: [forge-develop-flow.drawio](../specs/forge-develop-flow.drawio)

## Global Constraints

- Write skill text in English. Output to the user in the conversation's language. Do not write Japanese strings in the skill files (Japanese goes only in `README.ja.md`).
- For a string that a machine reads, say where it is defined what reads it. These are `forge/verify`, `<!-- forge:retro -->`, `<!-- forge:deferred-findings -->` (existing), and the run's file names (`active`, `stage`, `approval`, `evidence/latest`).
- Make the `name` in the `SKILL.md` frontmatter equal to the directory name, and always write a `description`. `references/` belongs to that skill alone. Do not create a shared directory under `plugins/forge/skills/`.
- Keep `name`, `version`, `description`, `license`, `author`, `repository` and `keywords` the same in the 3 manifests (`.claude-plugin`, `.codex-plugin`, `.cursor-plugin`). Keep `license` as `Apache-2.0`.
- Write `"hooks": {}` in the Codex manifest (so that Codex does not load hooks automatically. Design chapter 12: Codex hooks are added after they are checked).
- Do not copy SuperPowers' text. Write the source in the README: "SuperPowers v7.1.0 (obra/superpowers, MIT)".
- Where a run lives: `.forge/develop/<owner>/<repo>/<key>/`. `<key>` is `issue-<n>`, or `pr-<n>` if there is none, or the branch name if there is none of those either (with `/` replaced by `-`). In 1 worktree, at most 1 run can be active at a time.
- The content of `.forge/.gitignore` is 1 line: `*` (the same as `review-pr`).
- The baseline for verification is the latest commit of the PR on GitHub (`headRefOid`). When there is no PR, it is the pushed remote branch.
- Values of `forge/verify`: everything verified → `success`; there is a failure → `failure`; no failure but unverified items remain → `pending` (the description has the number of unverified items); approved at the gate knowing there are unverified items → `success` (the description has "N unverified items approved").
- The order for provisional decisions: decisions in the Issue → Figma → documents → current code.
- Do not write merge steps in a skill. Do not use `git add .`; add files by name.
- When called from `forge:develop`, do not stop anywhere except the gate (before merge). Add what would be asked to `gate.md`.
- Raise `version` only once, right before calling the skills for real to try them (Task 15).
- Write G2, G8 and G12 of design chapter 16 in the "Rules" section at the start of every skill, in that skill's own words (do not create a shared file).
  - G2: do not dismiss a difference or a doubt yourself; add it to `gate.md`.
  - G8: check before asserting (compare the list of checks with what was run, get the time with `date`, say the cause only after reproducing it, check a subagent's report before passing it on, do not skip with "no tool" but mark it unverified, read the rules first, look over the conclusion with an eye to disproving it).
  - G12: write out the content of the options, and withdraw the earlier proposal when changing course.
- Keep `ledger.md` in the run (G7: the data and containers that were created, changed or deleted, the values before the change, and whether to restore them or keep them).

## Review Focus

- **The latest commit of the PR moves between verification and merge** (watch or a human push): `check-head` returns `stale`, the Stop hook blocks the report at the gate, and the PreToolUse hook refuses the merge. → The tests of `decideStop` and `decideMerge` in Task 1.
- **`gh` is unavailable or not logged in**: when the latest commit of the PR cannot be read, `check-head` returns `unknown`, not `match`. The Stop hook does not block (this avoids stopping forever with no way out). The PreToolUse hook refuses the merge. → The tests in Tasks 1 and 2.
- **Differences in how a merge command is written**: `gh pr merge 12 --squash`, `gh  pr  merge` with 2 or more spaces, `cd x && gh pr merge`, and `(gh pr merge)` are refused. `gh pr view`, a string inside `echo "gh pr merge"`, and a different command such as `gh pr merged-list` pass. → The tests of `isMergeCommand` in Task 1.
- **The period before a PR exists (trace to implementation)**: when `stage` is one of those steps, the Stop hook does not block. → The tests in Task 1.
- **2 runs remain, or the `active` of an earlier run was left behind**: `findActiveRuns` returns all of them. With 2 or more, the hooks do nothing (they do not block by mistake). develop tells the person and stops before it starts. → The tests in Task 1, the steps in Task 11.

---

### Task 1: The decision functions of forge-guard

**Files:**
- Create: `plugins/forge/hooks/forge-guard.mjs`
- Test: `plugins/forge/hooks/forge-guard.test.mjs`

**Interfaces:**
- Produces (ESM named exports. Tasks 2, 7, 8, 9 and 11 use them):
  - `runKey({ issue?: number, pr?: number, branch?: string }) -> string`
  - `findActiveRuns(top: string) -> string[]`: the list of directories of runs that have `<top>/.forge/develop/*/*/*/active`
  - `readRun(dir: string) -> { dir, active: object, stage: string|null, evidenceSha: string|null, approval: { sha: string, at: string }|null }`
    - `stage`: 1 word in `<dir>/stage`. The value is one of `trace|design|plan|implement|finalize|verify|watch|gate|approved`
    - `evidenceSha`: the content of `<dir>/evidence/latest` (a 40-character SHA)
    - `approval`: `<dir>/approval` (JSON)
  - `compareHead({ evidenceSha, prHeadSha }) -> 'match'|'stale'|'unknown'|'none'`
  - `isMergeCommand(command: string) -> boolean`
  - `decideStop({ runs: Run[], prHeadSha: string|null, stopHookActive: boolean }) -> { block: boolean, reason?: string }`
  - `decideMerge({ runs: Run[], command: string, prHeadSha: string|null }) -> { deny: boolean, reason?: string }`

- [ ] **Step 1: Write the failing tests** (`node:test`; create runs in a temporary directory)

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

For each line inside `decideStop` and `decideMerge`, write 1 `assert` for each case named in the comment.

- [ ] **Step 2: Check that they fail** — Run: `node --test plugins/forge/hooks/` / Expected: FAIL (`forge-guard.mjs` does not exist)
- [ ] **Step 3: Write the functions above in `forge-guard.mjs`.** The only dependencies are Node's standard modules. `isMergeCommand` removes what is inside quotation marks and then judges with `(^|[\s;&|(])gh\s+pr\s+merge(\s|$|\))`. At the top of the file, write in English the run's file names and formats (`active` is JSON `{"skill","started","branch","pr"}`, `stage` is 1 word, `evidence/latest` is a SHA, `approval` is JSON `{"sha","at","text","unverifiedAccepted"}`), and what reads them (this script's hooks and each skill).
- [ ] **Step 4: Check that they pass** — Run: `node --test plugins/forge/hooks/` / Expected: PASS
- [ ] **Step 5: Commit** — `git add plugins/forge/hooks/forge-guard.mjs plugins/forge/hooks/forge-guard.test.mjs` → `git commit -m "feat(forge): add the forge-guard decision functions"`

### Task 2: The forge-guard CLI and the hooks

**Files:**
- Modify: `plugins/forge/hooks/forge-guard.mjs` (add the CLI entry point)
- Create: `plugins/forge/hooks/hooks.json`
- Modify: `plugins/forge/.codex-plugin/plugin.json` (`"hooks": {}`)
- Test: `plugins/forge/hooks/forge-guard.test.mjs`

**Interfaces:**
- Consumes: the functions of Task 1
- Produces: `node "${CLAUDE_PLUGIN_ROOT}/hooks/forge-guard.mjs" <stop|pre-tool-use|check-head>`
  - `stop`: reads JSON from stdin (`cwd`, `stop_hook_active`). To block, prints `{"decision":"block","reason":"…"}` to stdout and exits 0. When it does not block, prints nothing and exits 0.
  - `pre-tool-use`: reads JSON from stdin (`cwd`, `tool_input.command`). To refuse, prints `{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"…"}}` to stdout and exits 0. Otherwise prints nothing and exits 0.
  - `check-head [--run <dir>]`: prints JSON `{"evidenceSha","prHeadSha","localHead","status"}` to stdout. The exit code is `match` → 0, `stale` → 1, `unknown` and `none` → 2.
  - The latest commit of the PR is read with `gh pr view --json headRefOid -q .headRefOid` (run in `cwd`; `null` on failure). In tests, replace it with the environment variable `FORGE_GUARD_PR_HEAD` (the value is a SHA or `offline`).
- Source of the formats: https://code.claude.com/docs/en/hooks.md (decision control for Stop and PreToolUse). Before implementing, check these 2 formats against the page text.

- [ ] **Step 1: Write the failing tests** — Call the 3 entry points with `child_process.spawnSync('node', [script, 'stop'], { input, env: { …, FORGE_GUARD_PR_HEAD } })`.

```js
test('stop prints a block decision for a stale gate run', ...);      // stdout JSON .decision === 'block'
test('stop prints nothing when gh is offline', ...);                 // FORGE_GUARD_PR_HEAD=offline -> stdout ''
test('pre-tool-use denies gh pr merge without approval', ...);       // .hookSpecificOutput.permissionDecision === 'deny'
test('pre-tool-use allows other commands', ...);                     // stdout ''
test('check-head exits 1 on stale and 2 when offline', ...);
```

- [ ] **Step 2: Check that they fail** — Run: `node --test plugins/forge/hooks/` / Expected: FAIL
- [ ] **Step 3: Write the CLI entry point** (run it only when `import.meta.url` is the file that was executed). Write `hooks.json`:

```json
{
  "description": "forge guards: stale verification and merge before approval. Active only while a forge run exists under .forge/develop/.",
  "hooks": {
    "Stop": [{ "hooks": [{ "type": "command", "command": "node \"${CLAUDE_PLUGIN_ROOT}/hooks/forge-guard.mjs\" stop", "timeout": 30 }] }],
    "PreToolUse": [{ "matcher": "Bash", "hooks": [{ "type": "command", "command": "node \"${CLAUDE_PLUGIN_ROOT}/hooks/forge-guard.mjs\" pre-tool-use", "timeout": 30 }] }]
  }
}
```

Add `"hooks": {}` to the Codex manifest.

- [ ] **Step 4: Check that they pass** — Run: `node --test plugins/forge/hooks/ && node scripts/check-marketplace.mjs && claude plugin validate plugins/forge --strict` / Expected: all succeed
- [ ] **Step 5: Commit** — `git add plugins/forge/hooks plugins/forge/.codex-plugin/plugin.json` → `git commit -m "feat(forge): add Stop and PreToolUse guards"`

### Task 3: `forge:trace`

**Files:**
- Create: `plugins/forge/skills/trace/SKILL.md`
- Create: `plugins/forge/skills/trace/references/1-links.md`, `2-table.md`, `3-provisional.md`

**Interfaces:**
- Produces: `<run>/trace.md`. Its sections are "Link inventory" (columns: Link / Kind / Opened / Why not opened / What was read), "Sources found in the repository", "Trace table" (columns: ID / Screen / State / Action / Permission / Transition / Source / Notes. The ID has the form `T-001`), "Shared code touched" (columns: Component / Used by / Covered by rows. G1), "Provisional decisions" (columns: ID / Conflict / Chosen / Order rule applied / Reason), and "Not found". Tasks 4, 5, 7, 10 and 11 read the names of these sections and the form of the ID.

- [ ] **Step 1: Write `SKILL.md`.** The frontmatter has `name: trace`, a `description` (say that it opens every link in the Issue and builds the trace table), and `argument-hint: "<issue number or URL>"`. What to write in the body:
  - How to tell whether it is called alone (whether `<run>/active` exists). When alone, ask on the spot. When called from develop, add it to `gate.md`.
  - Steps 1–6: as in design 9.1. Follow links inside linked documents only 1 level. For Figma, look at every page of the whole file. If only 1 page, the one the link points to, was seen, do not mark `Opened`.
  - In the state column, list at least these: empty, loading, success, save failure, no permission (403), not found (404), input error (422), rate limit (429), unknown result (the connection was cut), and discard confirmation.
  - The order for provisional decisions (Global Constraints).
  - Do not write "bug" without checking the basis.
  - Before the cross-check, read the repository's rules (the glossary, how numbers are counted and so on) (G8).
  - For a shared component that is likely to change, find every place that uses it and write them in "Shared code touched" (G1).
- [ ] **Step 2: Write the references** (1: how to collect links, and the kinds of reasons a link could not be opened / 2: how to build the trace table, and the list of states / 3: the rules for provisional decisions, and how to add to `gate.md`).
- [ ] **Step 3: Check** — Run: `node scripts/check-marketplace.mjs && claude plugin validate plugins/forge --strict && ! rg -n '[\p{Hiragana}\p{Katakana}\p{Han}]' plugins/forge/skills/trace` / Expected: all succeed (0 lines of Japanese)
- [ ] **Step 4: Commit** — `git add plugins/forge/skills/trace` → `git commit -m "feat(forge): add the trace skill"`

### Task 4: `forge:design`

**Files:** Create: `plugins/forge/skills/design/SKILL.md`, `references/1-questions.md`, `2-document.md`

**Interfaces:**
- Consumes: `<run>/trace.md` (Task 3). If it is missing, do `forge:trace` first.
- Produces: `docs/forge/specs/YYYY-MM-DD-<topic>-design.md`. The sections it must have are Approaches / Trace coverage (every ID of the trace table → where the design handles it) / Input limits and error responses.

- [ ] **Step 1: Write `SKILL.md` and the references.**
  - Handle only what the trace table does not settle.
  - Write down as far as "where and how it persists".
  - Change the length of the design document by the size of the change.
  - Write the combinations of data states (published state × save, delete × reference and so on) as a table that the design handles (G10).
  - After writing, call `/forge:review-design <path>`. When called from develop, call it with `--report-only` and fix the findings yourself.
  - Commit the design document.
- [ ] **Step 2: Check** — Run the same command as Task 3 Step 3, pointed at `skills/design`.
- [ ] **Step 3: Commit** — `git commit -m "feat(forge): add the design skill"`

### Task 5: `forge:plan`

**Files:** Create: `plugins/forge/skills/plan/SKILL.md`, `references/1-tasks.md`

**Interfaces:**
- Consumes: the design document (Task 4)
- Produces: `docs/forge/plans/YYYY-MM-DD-<topic>.md`. Each task has a line `Trace rows: T-001, T-004`. The top has the sections Global Constraints and Review Focus.

- [ ] **Step 1: Write.**
  - Write the steps that check that every ID of the trace table is in the `Trace rows` of some task. If one is missing, add a task.
  - If behavior changes, make the update of OpenAPI and the documents a task.
  - Show files by path only. Write commit messages in the style of that repository.
  - For a task that changes a shared component, write the screens that use it as the scope of verification (G1).
  - Check first whether the verification steps written in the plan can be run in this environment (G6).
  - After writing, call `/forge:review-design`.
- [ ] **Step 2: Check** (the same as Task 3 Step 3)
- [ ] **Step 3: Commit** — `git commit -m "feat(forge): add the plan skill"`

### Task 6: `forge:implement`

**Files:** Create: `plugins/forge/skills/implement/SKILL.md`, `references/1-setup.md`, `2-implementer-prompt.md`, `3-reviewer-prompt.md`, `4-final-review.md`

**Interfaces:**
- Consumes: the plan document (Task 5)
- Produces: the branch and commits, `<run>/progress.md` (columns: Task / Status / Commit / Trace rows), `<run>/rulings.md` (columns: ID / Decision / Reason / Task)

- [ ] **Step 1: Write.**
  - **1-setup**: if on `main` (the default branch), create a new branch. Check that the local commits are in the worktree. Build the local environment exactly as the setup steps say. For an operation that deletes a DB, ask when alone. In develop, take another way and add it to `gate.md`.
  - **2-implementer-prompt**: write the tests first. When done, write in the report the SHA of the commit on which the tests were run.
  - **3-reviewer-prompt**: receive the matching trace table rows and the Figma values (sizes, colors, wording). Check that the SHA of the implementer's test results is the same as the current HEAD. Run the tests tied to those rows yourself. Also read outside the diff where it concerns those rows. Do not follow SuperPowers' "do not rerun the tests". Write the reason too, in English (in StoreBuddy, read-only reviews all passed).
  - **Instructions to subagents**: before handing them over, check them against the files, values and spec.
  - **4-final-review**: review the whole branch with the most capable model, and do the fixes in 1 batch.
  - **G5**: the implementer records that the tests fail on the code before the fix. For a test of a protecting mechanism (a lock and so on), check that it fails when the mechanism is removed. The reviewer checks that this record exists.
  - **G1**: the reviewer searches for the places that call the functions or components that were deleted or changed.
  - **G7**: when data or containers are created or changed, write them in `ledger.md`.
  - **G11**: put the points that the earlier task's review corrected into "Lessons from earlier tasks" in the next task's instructions. When touching a file that is not in the instructions, write the reason in `rulings.md`.
  - **G8**: write a subagent's report (test results and so on) as fact only after rerunning it yourself or checking the record.
  - Write progress in `progress.md`, so that work can resume from it.
- [ ] **Step 2: Check** (the same as Task 3 Step 3)
- [ ] **Step 3: Commit** — `git commit -m "feat(forge): add the implement skill"`

### Task 7: `forge:verify`

**Files:** Create: `plugins/forge/skills/verify/SKILL.md`, `references/1-baseline.md`, `2-checks.md`, `3-targets.md`, `4-evidence.md`

**Interfaces:**
- Consumes: `trace.md`, the plan document, the PR. `forge-guard.mjs check-head` (Task 2)
- Produces:
  - `<run>/evidence/<sha>/result.json`: `{"sha","status":"success|failure|pending","limits":[…],"checks":[…],"screens":[{"id":"T-001","target","device","os","result":"pass|fail|unverified","reason"}],"unverified":n}`
  - `<run>/evidence/latest`
  - Commit status: `gh api repos/<o>/<r>/statuses/<sha> -f state=… -f context=forge/verify -f description=…`
  - The verification results section of the PR body (rewrite what is between `<!-- forge:verify:start -->` and `<!-- forge:verify:end -->`. A machine reads the markers)

- [ ] **Step 1: Write.**
  - **1-baseline**: decide the baseline commit. Compare the local HEAD with the latest commit of the PR using `check-head`, and pull in the new commits if they differ. If there is no PR, compare with the pushed remote branch. Do not push. If it is not pushed, write only the local record, without a commit status, and say so in the report.
  - **2-checks**: build the CI-equivalent checks from the CI definition and CLAUDE.md, and run all of them. Get coverage for the changed lines. Write the reason for any increase or decrease in the number of tests. Do not just rerun a failed test; find the cause.
  - **3-targets**: the table in design 9.5 (Web / iOS simulator / Android emulator / Android device / iOS device). At every run, look for devices and tools (`adb devices`, `xcrun devicectl list devices`, Appium). Use a real device only when the app's screen changed. Do not operate anything outside the app under test. Write the missing setup as the reason for "unverified". Put the state of any shared browser back as it was.
  - **G6**: for a failure or a mismatch, try to reproduce it in the environment where it happened (the browser type and so on). Write the limits of how the check was done in the `limits` of `result.json` and in the PR body.
  - **G7**: if main was merged in, rebuild the environment (migrations and so on) before checking.
  - **G4**: when the status becomes `success`, make the PR "ready for review" with `gh pr ready` (when it is `pending`, after approval at the gate).
  - **4-evidence**: take a screenshot of every screen × every state, and compare sizes with Figma part by part. Show the Figma nodes with links. The values of `forge/verify` are as in Global Constraints. At the end, run `check-head` once more, and if it is not `match`, treat the result as "unverified" and start over.
- [ ] **Step 2: Check** (the same as Task 3 Step 3, plus: `grep -n 'forge/verify' plugins/forge/skills/verify/references/4-evidence.md` must show a note saying what reads it)
- [ ] **Step 3: Commit** — `git commit -m "feat(forge): add the verify skill"`

### Task 8: Move `finalize` into a skill and fix it

**Files:**
- Move: `plugins/forge/commands/finalize.md` → `plugins/forge/skills/finalize/SKILL.md` (`git mv`). Split long sections into `references/`.
- Modify: its contents

**Interfaces:**
- Consumes: `trace.md` and the plan document (if they exist), `forge-guard.mjs`
- Produces: the pushed branch and the PR. The verification results section of the body gets Task 7's markers, left empty.

- [ ] **Step 1: Run `git mv` and add `name: finalize` to the frontmatter.** Check with `claude plugin validate plugins/forge --strict` that the way to call it, `/forge:finalize`, does not change.
- [ ] **Step 2: Fix it** (as in the table of design 10.3)
  - Drop `/commit-commands:commit-push-pr` in Step 0 and 1. forge itself commits the changed files by name, pushes, and creates the PR. Build the PR body from the trace table if `trace.md` exists. If not, build it from the diff.
  - **G4**: before the first push, run every CI-equivalent check locally (build them from the CI definition and CLAUDE.md. If one fails, fix it before pushing). Create the PR with `gh pr create --draft`.
  - **G9**: give the PR body the sections "Differences from the design" (including what was decided provisionally) and "Not touched by this PR" (migrations and so on).
  - **G1**: write the impact section of the PR body from "Shared code touched" in `trace.md`.
  - Change the `git add .` in 3-3 (now at line 711) to a form that names the files.
  - For Medium/Low findings of security-review, when `<run>/active` exists, add them to `gate.md` and do not stop.
  - After pushing a fix, if `<run>/active` exists, write that it goes back to `forge:verify`.
  - Keep today's flow when called alone (the code-review loop, the deferred comment and so on).
- [ ] **Step 3: Check** — Run: `claude plugin validate plugins/forge --strict && node scripts/check-marketplace.mjs && ! grep -n 'git add \.' -r plugins/forge/skills/finalize` / Expected: success, and 0 lines of `git add .`
- [ ] **Step 4: Commit** — `git commit -m "refactor(forge): move finalize into a skill and drop the commit-commands dependency"`

### Task 9: Move `watch` into a skill and fix it

**Files:** Move: `plugins/forge/commands/watch.md` → `plugins/forge/skills/watch/SKILL.md` (plus `references/` if needed)

- [ ] **Step 1: Run `git mv` and add `name: watch`.**
- [ ] **Step 2: Fix it** (as in design 10.4 and chapter 15 Q4)
  - Change the `git add .` (now at lines 527 and 542) to a form that names the files.
  - After a push, if `<run>/active` exists, go back to `forge:verify`.
  - Before ending, run `check-head`, and if it is not `match`, do not say "Ready to merge".
  - When `<run>/active` exists, add the things that wait for a person (CI waiting for approval, a human review, a review comment whose fix is unclear) to `gate.md`, and do not count them as problems. For a review comment whose fix is unclear, first reply in the thread with a question, and then add it.
  - Keep today's flow that replies to the thread and then resolves it.
  - **G12**: in the report when the watch times out or is set up again, write only what changed from last time.
- [ ] **Step 3: Check** (the same as Task 8 Step 3, pointed at `skills/watch`)
- [ ] **Step 4: Commit** — `git commit -m "refactor(forge): move watch into a skill and re-verify after each push"`

### Task 10: `forge:retro`

**Files:** Create: `plugins/forge/skills/retro/SKILL.md`, `references/1-collect.md`, `2-analyze.md`, `3-report.md`

**Interfaces:**
- Consumes: all the records of the run, the PR (commits, reviews, replies, the history of `forge/verify`: `gh api repos/<o>/<r>/commits/<sha>/statuses`), and the Claude Code conversation log (if there is one)
- Produces: `<run>/retro.md`, and a PR comment (marker `<!-- forge:retro -->`. Rewrite that 1 comment)

- [ ] **Step 1: Write.**
  - What to count is as in design 9.6. For each one, write what was counted and how.
  - For each problem that happened, write "in which step it could have been stopped" and "why it was not stopped".
  - Propose fixes (skills, CLAUDE.md, memory). Fix only after approval.
  - The PR comment holds only the numbers, and what can be learned from GitHub and the records. For what was picked up from the conversation log, give only the count, and do not quote the text.
  - When called alone, ask before commenting.
  - It works even on an AI that cannot read the conversation log.
  - **G12**: give the numbers only after reading all the records. Say what could not be read (a part where only a summary of the conversation log exists, and so on).
- [ ] **Step 2: Check** (the same as Task 3 Step 3)
- [ ] **Step 3: Commit** — `git commit -m "feat(forge): add the retro skill"`

### Task 11: `forge:develop`

**Files:** Create: `plugins/forge/skills/develop/SKILL.md`, `references/1-run.md`, `2-gate.md`, `3-resume.md`

**Interfaces:**
- Consumes: the skills of Tasks 3 to 10, `forge-guard.mjs`
- Produces: writes `<run>/active`, `stage`, `gate.md` and `approval`. The sections of `gate.md` are Provisional decisions / Links not opened / Unverified / Rulings / Waiting on people / Blocked actions.

- [ ] **Step 1: Write.**
  - **Top of the file**: treat the call of this skill as approval for commit, push, PR creation, replies, and putting `forge/verify` on a commit. Write back and merging are not included.
  - **1-run**: use `findActiveRuns` to see whether another run is active (if so, tell the person and stop). Create `.forge/.gitignore` and `active`. Call trace → design → plan → implement → finalize → verify → watch in order, and rewrite `stage`. If `check-head` after watch is not `match`, go back to verify.
  - **2-gate**: report what is handed over at the gate (the verified SHA, `gate.md`, the verification results and the screens) and end the turn. When approved, write `approval`, and set `forge/verify` to `success` if needed. After that, write back to Figma and Outline, and add the links that could not be opened to the PR body. Say "call `/forge:retro` after the merge", and remove `active`. If fixes are requested, redo from that row (put `stage` back to design). Merge only when told "merge it" in the conversation, and run retro right after.
  - **3-resume**: after a summary, or in another session, resume from `progress.md`, `stage` and `gate.md`.
  - Report progress before being asked. Add work stopped in auto mode to `gate.md`.
  - **G3** (the write back in 2-gate): before rewriting, make a list of the hits, split into "replace / same word but a different thing / quote of an old sentence". After writing, check the display on screen (a screenshot for Figma, and whether the embed is displayed for Outline). Also look for other documents that say the same thing.
  - **G2** (2-gate): for a difference or a bug outside the scope, hand over at the gate where to follow it up (a draft Issue). The Issue is created after approval.
  - **G7** (2-gate): show at the gate the data and containers that were created or changed in `ledger.md`, and ask whether to restore them or keep them.
- [ ] **Step 2: Check** (the same as Task 3 Step 3)
- [ ] **Step 3: Commit** — `git commit -m "feat(forge): add the develop skill"`

### Task 12: Fix `review-design`

**Files:**
- Modify: `plugins/forge/skills/review-design/SKILL.md` (the SuperPowers assumption at lines 3, 9 and 52), `references/2-review.md`
- Create: `plugins/forge/evals/13-forge-spec-trace/` (`case.yaml`, `fixture.sh`, `prompt.md`, `graders/`. Copy the shape of 01)

- [ ] **Step 1: Write the eval case.** The fixture puts in `docs/forge/specs/` a design document in which the trace table ID `T-002` appears nowhere in the design. The graders are "points out that `T-002` is missing" and "does not judge it Ready".
- [ ] **Step 2: Check** — Run: `node plugins/forge/evals/check-patterns.mjs` / Expected: PASS
- [ ] **Step 3: Fix it.**
  - Change the description and the examples so that it can read the design documents of both forge and SuperPowers.
  - Add things to check: whether every ID of the trace table is in the design and plan, the input limits and error responses, the tasks for updating OpenAPI and the documents, the combinations of data states (G10), and the impact scope of shared components (G1).
- [ ] **Step 4: Check** — Run: `node plugins/forge/evals/check-patterns.mjs && claude plugin validate plugins/forge --strict` / Expected: PASS
- [ ] **Step 5: Commit** — `git commit -m "feat(forge): review forge specs and check trace coverage"`

### Task 13: Fix `review-pr`

**Files:** Modify: `plugins/forge/skills/review-pr/SKILL.md`, `references/1-investigate.md` (1.3), `references/3-verify.md`

- [ ] **Step 1: Fix it.**
  - In 1.3, open every link in the Issue and build the link list (write the same rules as 1-links of `forge:trace` in this skill's own words. Do not create a shared file).
  - A real device is operated by the AI if the first-time setup is done (also fix the list of what is handed to a person at the top of `SKILL.md`).
  - If the PR has `forge/verify`, use it. But first check that the SHA it is attached to is the same as the latest commit of the PR.
- [ ] **Step 2: Check** — Run: `node plugins/forge/evals/check-patterns.mjs && claude plugin validate plugins/forge --strict`
- [ ] **Step 3: Commit** — `git commit -m "feat(forge): open every issue link and drive real devices in review-pr"`

### Task 14: The manifests and the READMEs

**Files:** Modify: the 3 manifests, `README.md`, `README.ja.md` and `README.zh-CN.md` (6 in all: at the root and in `plugins/forge/`)

- [ ] **Step 1: Fix them.**
  - Change the `description` and `keywords` of the manifests (add `develop`, `trace`, `verify` and `retro`) to the same values in all 3.
  - The READMEs (the same content in all 6):
    - The list of skills, how to call each alone, and how to call them chained
    - That it stops only before the merge
    - Where the outputs go
    - The first-time setup of real devices (Android and iOS), and the assumption that test devices are used
    - How to set up branch protection (`forge/verify` and a human review)
    - Source: SuperPowers v7.1.0 (MIT)
    - Remove `commit-commands` from the dependency table
  - In the root README's "What works where", add rows for the new skills and the hooks. Separate what was confirmed from what is unverified.
- [ ] **Step 2: Check** — Run: `node scripts/check-marketplace.mjs && node --test scripts/ && claude plugin validate . --strict` / Expected: all succeed
- [ ] **Step 3: Commit** — `git commit -m "docs(forge): document the develop skills in all three languages"`

### Task 15: Overall checks, and trying the skills for real

- [ ] **Step 1: Run all the automatic checks** — Run: `claude plugin validate . --strict && claude plugin validate plugins/forge --strict && node scripts/check-marketplace.mjs && node --test scripts/ plugins/forge/hooks/ && node plugins/forge/evals/check-patterns.mjs` / Expected: all succeed
- [ ] **Step 2: Raise `version` to the same value in the 3 manifests (2.2.0 → 3.0.0; because commands move to skills and a dependency is removed), then commit and push.**
- [ ] **Step 3: After `/reload-plugins`, check that what was loaded into the cache is the same as the local copy** — Run: `diff -r plugins/forge/skills ~/.claude/plugins/cache/trywith-dev/forge/3.0.0/skills` / Expected: no differences
- [ ] **Step 4: In a test repository, run `/forge:develop` on a small Issue.** What to check:
  - It goes on without stopping until the gate.
  - `forge/verify` is put on the latest commit of the PR.
  - If 1 commit is added before the gate, the verification is redone.
  - `gh pr merge` before approval is refused.
  - `/forge:retro` writes a comment on the PR.
  - Record the result together with the SHA of the commit.
  - List which section of which skill each of G1–G12 in [the coverage table](../specs/2026-12-21-forge-develop-coverage.md) went into, and add it to the table.
