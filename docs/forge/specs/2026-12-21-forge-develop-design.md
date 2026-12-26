# forge: Design for the Skills That Take an Issue Through to a PR and a Retrospective

- Date: 2026-12-21
- Status: implemented in forge 3.0.0; run end to end on two Issues (2026-12-22 and 2026-12-24)
- Target: `plugins/forge` (the plugin stays named `forge`; the marketplace is `trywith-dev`)
- Diagrams: [forge-develop-flow.drawio](forge-develop-flow.drawio), page 1 the whole flow with `forge:spec` and `forge:issue`, page 2 `forge:develop` in detail
- Upstream used as reference: SuperPowers (obra/superpowers) **v7.1.0** (GitHub tag v7.1.0, MIT License). I read the v7.1.0 source, not the 7.0.2 in the local cache.

---

## 1. Purpose, and why we build it

We add skills to forge that take work from checking the Issue → design → plan → implementation → verification → PR → handling review comments → retrospective. There are 2 levels: one skill per step that can be called alone, and one skill, `forge:develop`, that chains them all in order.

The aim is not to automate the steps for their own sake. The aim is to stop the problems that really happened in 2 StoreBuddy PRs (#1166 and #1165 / Issue #490), inside the step where they happened. In the post-mortems at the end of the 2 sessions, #1166 had 47 problems and #1165 had 40 (I counted the rows of the post-mortem tables). These 4 problems kept coming back.

| What happened | In detail |
|---|---|
| Cross-checking was put off | The item-by-item cross-check against every page and state in Figma, and against Outline, OpenAPI and DBML, was not done before the design. It was redone only after a person asked 3 times. Only 1 Figma page was read, and the answer was "there is no 403 frame". 403/404 responses were called bugs without checking the spec |
| It is unclear which version "verified" refers to | Results checked on an old commit, or the fact that tests passed, were treated as if the latest version had been checked on screen. "OK to merge" was answered, and then unverified items turned up. Only 3 of 24 states were looked at. The drop in test count from 4,911 to 4,858 was not explained. 4 rounds of visual fixes followed after the PR |
| Subagent reviews only read | The reviewer was given neither the Figma values nor the design document, and was not made to run the tests. Every task passed with "no findings". The instructions given to a subagent contained factual errors |
| Handling of places that need human judgment | Fixing the documents and getting approval were put off. A PR was created before approval, pushed along by the Stop hook. Work that auto mode had refused was skipped silently. A PR was merged before the human review. A thread was resolved without a reply |

## 2. Goals, non-goals and anti-goals

**Goals**
- Make the skills general, so they work in any repository. What to cross-check against and how to verify are found at every run, from the Issue, CLAUDE.md, the docs and the CI definition.
- Work even when SuperPowers is not installed.
- Each skill can be called alone. When chained with `forge:develop`, development runs to the end with no human involved. It stops in only 1 place: before the merge.
- Stop the 4 problems above with mechanisms (GitHub's commit status and hooks), not only with written instructions.
- At the end, produce an analysis and retrospective based on the records.

**Non-goals**
- We do not create a settings file for each repository.
- forge does not merge.
- Showing the `forge/verify` commit status on hosts other than GitHub (GitLab and so on). It is enough that it works from the local records alone.

**Anti-goals (things that count as failures even if the flow runs)**
- The result checked on an earlier commit is treated as "verified" for a new commit.
- A merge, or a write back to Figma or Outline, happens before a human approves.
- A link that could not be opened, or a screen that could not be checked, is silently skipped (treated as "does not exist").
- SuperPowers' text is copied and kept (it then falls behind upstream updates).

## 3. Constraints

- Follow this repository's rules (`CLAUDE.md`).
  - There is no build.
  - Put skills at `plugins/forge/skills/<skill>/SKILL.md`, with the frontmatter `name` equal to the directory name. `references/` belongs to that skill alone. Do not create a shared library.
  - Write skill text in English and output in the conversation's language. Do not write Japanese strings directly in a skill. For a string that a machine reads (a marker, the name of a commit status and so on), say where it is defined what reads it.
  - There are 3 manifests. Keep them the same with `node scripts/check-marketplace.mjs`.
  - Change the READMEs in all 3 languages at the same time (`README.md`, `README.ja.md`, `README.zh-CN.md`).
  - Keep the license as Apache-2.0.
- SuperPowers is under the MIT License. Do not copy its text. Take in only the ideas and rewrite them in forge's own words. State the source (SuperPowers v7.1.0) in the README.
- Code that gets executed comes into forge for the first time (the hooks and a verification script). Add tests with `node --test`.

## 4. The approaches we considered, and the one we chose

| Option | What it is | Strength | Weakness |
|---|---|---|---|
| A. Instructions and a small script | The same build as SuperPowers. The rules are kept by written instructions | Simple. Works to some extent on any AI | In the 2 earlier PRs, failures happened even with instructions |
| **B. A plus mechanical safeguards (chosen)** | On top of A, GitHub's commit status and hooks stop 2 of the failures | Failures that kept repeating are stopped by a mechanism | Hooks work only in Claude Code. Code that gets executed needs tests |
| C. Fix the order with a Workflow | A script fixes the flow of subagents | The order does not break | It needs a check at every run, and costs a lot |

We chose B (the user chose it). So that it also works outside Claude Code, the main safeguard sits on the GitHub side, and the hooks are one more layer in Claude Code (chapter 7).

Among the options for handling SuperPowers (make it required / keep a copy / take in the ideas and rewrite), we chose "rewrite" (the user's instruction: "make it work without superpowers").

## 5. The whole flow

The order of the flow follows SuperPowers v7.1.0, and each step adds a countermeasure for the StoreBuddy problems. The diagram is page 2 of [forge-develop-flow.drawio](forge-develop-flow.drawio).

| Step | Skill | Based on this SuperPowers skill | What forge adds |
|---|---|---|---|
| — | `forge:spec`, `forge:issue` (new, 9.9) | brainstorming | Outside the chain, with a person: settle what to build and write the design documents; find the Issues on a subject and create the missing ones |
| 0 | `forge:trace` (new) | none | Open every link in the Issue. Build the link list and the trace table |
| — | `forge:debug` (new, 9.8) | systematic-debugging | Only for an Issue that reports a defect: reproduce it and prove the cause before the design |
| 1 | `forge:design` (new) → `forge:review-design` | brainstorming | Take the trace table as input. Write down input limits and error responses |
| 2 | `forge:plan` (new) → `forge:review-design` | writing-plans | In each task, write the trace table rows it satisfies |
| 3 | `forge:implement` (new) | subagent-driven-development, test-driven-development, using-git-worktrees | Give the reviewer the trace table rows and the Figma values, and make it run the tests |
| 4 | `forge:finalize` (existing, to be fixed) | finishing-a-development-branch | Run every CI-equivalent check, code-review and security-review on local commits. Run step 5 on this machine. Only then push and create a draft PR. Build the body from the trace table |
| 5 | `forge:verify` (new) | verification-before-completion | Called by finalize before the push (`--local`): every screen × every state on the commit of the checkout. After the push the result is put on the PR (`--publish`): `forge/verify` and the results in the PR body. After a later push, check the latest commit of the PR again |
| 6 | `forge:watch` (existing, to be fixed) | receiving-code-review | After a fix is pushed, verify again |
| — | Gate (before merge) | none | The only place it stops |
| 7 | `forge:retro` (new) | none | Analysis and retrospective based on the records |
| — | `forge:develop` (new) | none | Chains 0–7 in order |

`forge:review-pr` (existing) prepares for the human review and is not part of the chained flow. It still gets countermeasures for the same problems (chapter 10).

## 6. How it works alone and chained

### 6.1 Hand-offs go through files

Every skill reads files left by the previous step, and writes files that the next step reads. It does not depend on the contents of the conversation. So the same input can be read whether it is called alone or chained.

| Skill | Reads | Writes |
|---|---|---|
| trace | Issue number | `<run>/trace.md` (link list, trace table, provisional decisions) |
| design | `trace.md` | `docs/forge/specs/YYYY-MM-DD-<topic>-design.md` |
| review-design | A design or plan document | A verdict and fixes |
| plan | The design document | `docs/forge/plans/YYYY-MM-DD-<topic>.md` |
| implement | The plan document | Branch and commits, `<run>/progress.md`, `<run>/rulings.md` |
| finalize | `trace.md`, the plan document, the evidence of verify | The pushed branch and the PR |
| verify | The plan document, `trace.md`, the PR | `<run>/evidence/<SHA>/`, the `forge/verify` commit status, the verification results section of the PR body |
| watch | The PR | Handling of review comments (after a push, go back to verify) |
| retro | All the records, the PR | The retrospective report |

`<run>` is `.forge/develop/<owner>/<repo>/<key>/`. `<key>` is `issue-<number>`. With no Issue it is `pr-<number>`, and with no PR either it is the branch name (with `/` replaced by `-`). In 1 worktree, at most 1 run can be active at a time (chapter 15 Q7).

### 6.2 When the previous step's file is missing

When a skill is called alone and the previous step's file is missing, it does the missing steps first by itself. It does not stop and ask the person to "run trace first". For example, if `trace.md` is missing for `/forge:design 123`, it starts with the cross-check.

### 6.3 Called alone and called from a chain

| | Alone | From `forge:develop` |
|---|---|---|
| What to do when it needs to ask | Asks on the spot | Does not stop. Adds it to the gate list (`<run>/gate.md`) |
| How to tell | There is no `<run>/active` | There is a `<run>/active` (`forge:develop` creates it and removes it when it ends) |

`<run>/active` is a file that a machine reads. Its contents and format are defined inside `forge:develop`, which creates it, and that definition says the hooks and each skill read it.

### 6.4 Scope of approval

Calling `forge:develop` is itself treated as approval, within that run, for commit, push, PR creation and replies to review comments. The start of the skill says so. Write back to Figma or Outline, and merging, are not covered by this approval (chapter 8).

## 7. Safeguards (stopping the 2 failures)

### 7.1 Preventing "verified" on an old version

**The baseline is the latest commit of the PR on GitHub.** The local HEAD alone is not enough, so that commits pushed by other people or by watch are not missed.

- Before starting verification, check that the local HEAD and the latest commit of the PR are the same. If they differ, pull in the new commits and then check. Before the first push there is nothing on GitHub to compare: finalize verifies the local HEAD, pushes that same commit, and then checks that the latest commit of the PR is the one that was verified (chapter 15 Q5).
- When a new commit is pushed, do not carry over results from the earlier commit. Redo everything on the new commit: tests, the CI-equivalent checks, and the checks on screens and devices. This holds even when the fix is small. It also holds when main was merged in.
- Before each of the following 3 things, check again that the commit that was verified is the same as the latest commit of the PR. If it differs, treat the result as "unverified" and verify again.
  - Reporting "done"
  - Handing over the results at the gate
  - Writing the verification results in the PR body

**Stop it in 3 layers**

| Layer | Which AI it works on | What it is |
|---|---|---|
| Instructions | Any AI | The re-check above is written into the steps of each skill. The re-check calls a script (`check-head`) |
| GitHub | Any AI (if `gh` works) | `forge:verify` puts the commit status `forge/verify` on the SHA it verified. A commit status belongs to one commit, so a new commit goes back to having none |
| Hook | Claude Code | Stop hook: if `<run>/active` exists and the SHA in the record differs from the latest commit of the PR, the AI cannot end by reporting "done" (the conditions for stopping are in chapter 15 Q2) |

`forge/verify` is a name that a machine reads (branch protection conditions, and `review-pr`, read it). Say so where it is defined.

### 7.2 Preventing a merge before approval

| Layer | Which AI it works on | What it is |
|---|---|---|
| Instructions | Any AI | forge's skills have no step that merges. A human merges. The AI merges only when told "merge it" in the conversation |
| GitHub (optional) | Any AI | Branch protection can make "human approval" and "`forge/verify` succeeds" conditions for merging. forge does not change the settings. The README explains the steps |
| Hook | Claude Code | PreToolUse hook: while `<run>/active` exists, and there is no record of approval at the gate, `gh pr merge` is not allowed through |

The hooks act only while `<run>/active` exists. Work done when forge is not in use is not stopped. We will add Codex hooks (`PreToolUse`, `Stop`) once they are confirmed to work (unverified).

## 8. The gate (just 1 place, before the merge)

`forge:develop` does not ask people along the way. It decides provisionally what it would have asked, records it, and hands everything over at the end.

### 8.1 What is decided provisionally

| Kind | How it is decided | Where it is recorded |
|---|---|---|
| Spec conflicts (the Issue, Figma, documents and code disagree) | Take the one that comes first in this order: decisions in the Issue → Figma → documents → current code. Write the reason | `trace.md` and `gate.md` |
| Links that could not be opened | Write the reason (no permission, 404, no tool, and so on) and go on. Do not treat the link as "does not exist" | `trace.md` and `gate.md` |
| Small judgments inside the implementation | As with SuperPowers' Ruling, decide it yourself and record it | `rulings.md` and `gate.md` |
| Screens and states that could not be checked | Write "unverified" and the reason (including the missing setup) | `evidence/` and `gate.md` |
| Medium/Low findings of security-review | Do not ask on the spot | `gate.md` |
| Work stopped in auto mode | Do not skip it. Record it | `gate.md` |

### 8.2 What is handed over at the gate

- The SHA of the commit that was verified (it must be the same as the latest commit of the PR)
- The list in `gate.md` (everything in the table above)
- The verification results, and the screenshots taken (compared with Figma)

### 8.3 After the gate

- **Approved**: write back what was decided to Figma, Outline and so on. Leave the links that could not be opened in the PR body's "Unopened links" section. After that, a human merges.
- **The judgment is wrong, or fixes were requested**: redo the work from the rows that were wrong (go back to design). After the redo, come back to the gate again.

Approval is recorded in `<run>/approval`, together with the time of approval and the approved SHA (the PreToolUse hook reads it).

## 9. What each skill does (new ones)

### 9.1 `forge:trace` (cross-check)

- **Input**: an Issue number (or URL).
- **Steps**
  1. Collect every link in the body and comments of the Issue. Include attached images, parent and child Issues, and related PRs.
  2. Open the links one by one and build the link list. Its columns are "Link / Kind / Opened / Why not opened / What was read". Mark "opened" only when the content was really read. For Figma, look at every page of the whole file, and write the pages and nodes that were seen. If only 1 page, the one that the link points to, was seen, do not mark it "opened".
  3. Also follow, only 1 level, the links inside the linked documents that point to spec documents (my judgment: following several levels has no end).
  4. Also look in the repository's CLAUDE.md and docs for things to cross-check against (the API definition, the DB definition, the screen list and so on). Write "not found" for what could not be found.
  5. Build the trace table: 1 row for each screen × state × action × permission. In each row, write the document that is the basis (the link and the place). The states include empty, loading, save failure, 429, unknown result, and the discard confirmation (the states that were missed in StoreBuddy).
  6. Handle conflicts and links that could not be opened as in 8.1.
- **Output**: `<run>/trace.md`
- **Problems it prevents**: putting off the cross-check, looking at only 1 Figma page, and calling something a bug without checking the spec.

### 9.2 `forge:design` (design)

- **Input**: `trace.md` (if it is missing, do the trace first).
- **Steps** (taking in the ideas of SuperPowers brainstorming)
  - Think only about what the trace table does not settle. When called alone, ask the person on the spot. From develop, decide provisionally.
  - Write not only "whether it stays" but also "where and how it stays". Always write the input limits and the error responses (422 and so on).
  - Write the test cases in section 9, before any code (chapter 17, L17).
  - As in v7.1.0, change the weight by the size of the change. A small change gets a short design.
  - After writing, run `forge:review-design` and fix what it points out.
- **Output**: `docs/forge/specs/YYYY-MM-DD-<topic>-design.md` (committed)

### 9.3 `forge:plan` (plan)

- **Input**: the design document.
- **Steps** (taking in the ideas of writing-plans)
  - In each task, write the trace table rows it satisfies. Check that every row of the trace table is in some task.
  - Have the sections "Global Constraints" and "Review Focus". Put the state screens and the error responses in Review Focus.
  - If behavior changes, make the update of OpenAPI and the documents a task too.
  - Show files by path only (line numbers shift after an earlier task). Write commit messages in the style of that repository (do not add `feat:` on your own).
  - After writing, run `forge:review-design`.
- **Output**: `docs/forge/plans/YYYY-MM-DD-<topic>.md` (committed)

### 9.4 `forge:implement` (implementation)

- **Input**: the plan document.
- **Steps** (taking in the ideas of subagent-driven-development and test-driven-development)
  - Do not start work on main. Create a new branch. When using a worktree, check that the local commits are in it.
  - Build the local environment exactly as the repository's setup steps say. Do not delete a DB without asking (in develop, do not delete it; take another way and add it to `gate.md`).
  - For each task: implementer (writes the tests first) → reviewer → fixes.
  - **The reviewer is changed from SuperPowers.** `task-reviewer-prompt.md` in SuperPowers v7.1.0 tells the reviewer "do not rerun the tests" and "do not look outside the diff". The "read-only review" in StoreBuddy came from here. forge's reviewer:
    - receives the matching trace table rows and the Figma values (sizes, colors, wording).
    - checks that the implementer's test results were taken on the current commit.
    - runs, by itself, the tests tied to the trace table rows (it does not run all the tests).
  - Check the instructions given to a subagent against the facts (files, values, spec) before handing them over.
  - Write progress in `progress.md`, so that work can resume from where it stopped even if the conversation is summarized. Write small judgments in `rulings.md`.
  - At the end, review the whole branch with the most capable model (the same as the final review in v7.1.0).
- **Output**: the branch and commits, `progress.md`, `rulings.md`

### 9.5 `forge:verify` (verification)

- **Input**: the plan document and `trace.md`. The baseline is the latest commit of the PR (7.1) or, before the first push, the commit of the checkout (chapter 15 Q5).
- **Steps**
  1. Decide the baseline commit (7.1).
  2. Run every CI-equivalent check (build them from the CI definition and CLAUDE.md). Get coverage for the changed lines. If the number of tests changed from before, write the reason. Do not just rerun a failed test; find the cause.
  3. Work out what is being built, and decide where to verify.

     | Kind | Where it is checked | How the AI drives it | What a person does first |
     |---|---|---|---|
     | Web | Open the locally started server in a browser | Browser tools | Nothing |
     | iOS | Simulator | Claude Code's iOS Simulator tools | Set up Xcode |
     | Android | Emulator | `adb` | Set up the emulator |
     | Android device | A test device | `adb` (USB or wireless debugging) | Turn on USB debugging and allow the Mac |
     | iOS device | A test device | Appium's XCUITest driver (through WebDriverAgent) | Turn on Developer Mode and trust the Mac. Sign WebDriverAgent |

     - At the start of every run, look for connected devices and usable tools (`adb devices`, `xcrun devicectl list devices`, whether Appium is running), and write them in the record.
     - Use a real device only when the app's screen changed (my judgment). The AI operates only inside the app under test. The README states the assumption that test devices are used.
     - Why we did not choose Maestro for iOS devices: officially, Maestro supports only simulators on iOS.
  4. Check every screen × every state in the trace table. Take the screen, and compare sizes with Figma part by part. Show the Figma nodes that were used, with links.
  5. Mark screens and states that could not be checked as "unverified", and write the reason and the missing setup (add them to `gate.md`).
  6. Record the results in `<run>/evidence/<SHA>/` (including the device name, the OS version, and the limits of how the check was done). Put `forge/verify` on that SHA, and rewrite the verification results section of the PR body. The values of the commit status are as in chapter 15 Q3. When it becomes `success`, change the draft PR to "ready for review" (when it is `pending`, change it after approval at the gate).
  7. Put the state of any shared browser back as it was, once you finish using it.
- **Output**: `evidence/<SHA>/`, the `forge/verify` commit status

### 9.6 `forge:retro` (analysis and retrospective)

Added at the user's further request. It builds from the records the post-mortem table that a person made by hand at the end of the 2 StoreBuddy sessions.

- **Input**: a PR number (or Issue number). What it reads:
  - All the records in `<run>/` (`trace.md`, `gate.md`, `rulings.md`, `progress.md`, `evidence/`)
  - The PR's commit history, the reviews and comments, the replies, and the history of the `forge/verify` commit status
  - In Claude Code, the conversation log of that session (to pick up where a person corrected the AI). It is unverified whether other AIs can read it, so it must work without it.
- **Steps**
  1. Count (say what was counted and how): the number of redos, the number of re-verifications, the number of unverified items, the number of provisional decisions that were overturned at the gate, the number and kinds of review comments, the number of times a person corrected the AI, and the number of pieces of work stopped in auto mode.
  2. For each problem that happened, write "in which step it could have been stopped" and "why it was not stopped".
  3. Propose fixes: to that repository's CLAUDE.md, and to memory. Not to forge itself (L16). It only proposes; a person approves before anything is fixed.
- **Output**:
  - `<run>/retro.md`
  - The whole look-back in the conversation. Nothing is posted on the PR or the Issue (L15).
- **When to call it**:
  - develop stops at the gate, so it cannot act by itself after the merge. A person can call `/forge:retro` again after the merge.
  - When the AI merged because it was told "merge it" in the conversation, it runs retro right after.
  - It can also be called alone at any time (even before the merge).

### 9.7 `forge:develop` (the whole chain)

- **Input**: an Issue number.
- **Steps**: create `<run>/active` → call 0 to 6 in order (after 6, if the verified SHA differs from the latest commit of the PR, go back to 5) → hand over the results at the gate and end the turn → when approved, write back → remove `<run>/active`. How the gate works is in chapter 15 Q1.
- Report progress before being asked.
- Even if the conversation is summarized midway, resume from `progress.md`.

### 9.8 `forge:debug` (cause of a defect)

- **Input**: an Issue that reports a defect, or a failure in words. **Output**: `<run>/cause.md` (the Issue) or `<run>/causes/<k>.md` (a failure met on the way), with `- Result:` `confirmed`, `as specified`, `not reproduced` or `cause not found`.
- **Steps** (taking in the ideas of SuperPowers systematic-debugging): describe the symptom, reproduce it, narrow it down, test one hypothesis at a time, step back after three wrong ones.
- **What forge adds**: before calling it a defect, check that no source asks for it; reproduce in the environment where it was reported; local targets only; values changed to reproduce it are noted and put back; other places with the same cause are searched for.
- **It changes no code.** design fixes the cause where it starts, and the reproduction becomes a check. A changed line that a hypothesis needs lives in a throwaway worktree.
- **In the chain**: `/forge:develop` calls it after trace when the Issue reports a defect. Without a confirmed cause the run stops, because a fix would be a guess. finalize, watch and implement call it for a failure whose cause they did not find; it leaves `stage` alone.

### 9.9 `forge:spec` and `forge:issue` (before the Issue)

- **Two skills**: `forge:spec` settles the design, `forge:issue` settles how the implementation is divided into Issues. `/forge:develop` calls neither, because both need a person's answers; each names the next command and does not start it.
- **`forge:spec`** starts from an idea, from an Issue that asks for a design, or from an existing document. It settles screens, states, actions, rights, wording and rules with the person, shows what a change affects (documents, code, open Issues), writes, and compares the outputs with each other. When it started from an Issue it can bring the decisions into that Issue; it never closes it. `forge:design` stays the document on how to build it.
- **The outputs and their places are not fixed in the skill** (the user's decision, 2026-12-23). They differ from repository to repository: a rule of the repository is followed and named; otherwise the skill proposes the outputs and places from what it read, and the person decides. It offers once to record the answer in `CLAUDE.md`.
- **Screens have two drafts** (the user's decision, 2026-12-23): a text drawing settles the content, then a draft section in Figma shows the look. The section needs its own yes, leaves today's screens untouched, and does not replace the approval for the real places. A small change needs only the text drawing.
- **`forge:issue`** takes a subject (`/forge:issue menu`) and looks first (the user's decision, 2026-12-23): it finds the Issues that exist, compares them with the design and the code, and proposes to use, complete or divide them. Only when something is missing does it propose new Issues, and how to divide them. One Issue is the normal case. `forge:plan` divides one Issue into tasks; `forge:issue` divides a subject into Issues.
- **All titles are read, not only searched**: the text search takes several words in one argument as a phrase, and on a large repository it returns only the first hundred.
- **Both** write outside `.forge/` only after the person approved the text and the places in the same conversation, never delete unasked, and keep what is undecided as an open point.

### 9.10 External services go through MCP

Every skill that touches an outside service reads and writes it through the connected MCP server (the user's decision, 2026-12-23): Figma, Outline or another wiki, a browser, a simulator. A missing one is named, not worked around. GitHub stays on `gh` and `git`: the merge guard (chapter 7) reads shell commands and cannot see a merge made by an MCP tool. `forge:review-design` reads only local files and does not carry the rule.

## 10. Changes to existing skills

For the 4 existing skills, keep how they are used today when called alone, and fix them on top of that.

### 10.1 `forge:review-design`

- **Now**: the description says "review a superpowers design document", and the example path is also `docs/superpowers/specs/` (`SKILL.md` lines 3, 9 and 52).
- **Fix**:
  - Make `docs/forge/specs/` and `plans/` the main targets. SuperPowers design documents can still be read as before.
  - Add things to check: whether every row of the trace table is in the design and plan, whether the input limits and error responses are written, and whether the updates of OpenAPI and the documents are tasks.
  - Add eval cases (01–08 under `evals/`) so that forge's design documents pass too.

### 10.2 `forge:review-pr`

- **Now ①**: the Issue is read with `gh issue view` (body and comments), and the completion conditions are picked up (`references/1-investigate.md` 1.3). It does not say to open every link inside the Issue.
  - **Fix**: as in `forge:trace`, open every link, build the link list, and report the links that could not be opened.
- **Now ②**: checking on a real device is handed over as a human's job (the start of `SKILL.md`, 1.3).
  - **Fix**: if the first-time setup is done, the AI operates the real device.
- **Add**: if the PR has `forge/verify`, use its result. But first check that the SHA it is attached to is the same as the latest commit of the PR.

### 10.3 `forge:finalize`

| Now (where) | Problem | How to fix |
|---|---|---|
| The PR is created with the external `/commit-commands:commit-push-pr` (Step 0 and 1) | It does not work with forge alone. The PR body cannot be built from the trace table and the records | forge creates the PR itself. The body is built from the trace table and the records |
| code-review and security-review push their fixes (2-5 and 3-3) | It does not verify again after the push | After a push, run `forge:verify` again on the new commit |
| Everything is committed together with `git add .` (line 711) | Unrelated files get in. It warns against this itself at line 435 | Add the changed files by name |
| For Medium/Low findings of security-review, it stops and asks on the spot (3-3) | It does not fit the rule that develop stops in only 1 place | When called from develop, add them to `gate.md` |
| It lives in `commands/finalize.md` | Codex does not read `commands/` | Move it to `skills/finalize/` (the way to call it, `/forge:finalize`, does not change) |

### 10.4 `forge:watch`

| Now (where) | Problem | How to fix |
|---|---|---|
| It fixes CI failures and review comments and pushes (lines 527 and 542) | It does not verify again after the push. It uses `git add .` | After a push, redo verify. Add the files by name |
| When it ends, it reports "Ready to merge" (around line 113) | It does not compare the verified SHA with the latest commit of the PR | Compare before ending. When called from develop, hand it to the gate |
| It lives in `commands/watch.md` | Codex does not read it | Move it to `skills/watch/` |

The flow in watch that replies to the thread and then resolves it (lines 453 and 539) is still followed today, so keep it as it is.

## 11. Where the outputs go

| Kind | Where | Committed |
|---|---|---|
| Design and plan documents | `docs/forge/specs/`, `docs/forge/plans/` | Yes (they go into the PR), unless the repository keeps such documents out of git (chapter 17, L2) |
| Trace table, records, screenshots, progress, gate list, retrospective | `.forge/develop/<owner>/<repo>/<Issue>/` | No. `.forge/.gitignore` (whose content is `*`) keeps `git add` from picking them up (the same way as `review-pr`) |
| PR body, `forge/verify`, replies to review comments | GitHub | — |
| Writing back what was decided | Figma, Outline and so on | Only after the approval at the gate |

`.forge/` disappears together with the worktree. What the merge decision needs, "which SHA was verified", stays in GitHub's commit status and in the PR body. The screenshots go into the verification section of the PR body, close-ups first and whole screens folded (the user's decision, 2026-12-23, after a trial on a real PR). GitHub Actions artifacts were not chosen: they belong to a workflow run, cannot be uploaded from outside one, and expire. In a public repository a person has to agree first.

## 12. What works on each AI

| | Claude Code | Codex | Cursor | Grok |
|---|---|---|---|---|
| The skills themselves (instructions and scripts) | ✅ | ✅ | ✅ | ✅ |
| `forge/verify`, and forge does not merge | ✅ | ✅ (if `gh` works) | ✅ | ✅ |
| Safeguards by hooks | ✅ | To be added after checking (unverified) | Cannot be stopped by Stop (`stop` only notifies). Before a command, `beforeShellExecution` can refuse it (unverified) | Unverified |
| Subagent and simulator tools | ✅ | Unverified | Unverified | Unverified |

The columns other than Claude Code are only what I found by reading; I did not run them. The README's "What works where" separates what was confirmed from what is unverified.

## 13. Left to whoever builds it

- How to split each skill's `references/`, and the file names.
- Whether scripts such as `check-head` are written in bash or node. They should be in a form the hooks can share.
- The format inside `trace.md`, `gate.md` and `evidence/` (the table columns are as in this document).
- How far to add eval cases (`evals/`) for the new skills. At the least, `check-patterns.mjs` must pass.
- Raise `version` once, right before calling the skills for real to try them (the rule in CLAUDE.md).

## 14. List of what was decided

**What the user decided**
- Use it in any repository. Do not create settings for each repository; make the skills general.
- It works without SuperPowers. Use SuperPowers' GitHub as the reference. Refer to the latest version (v7.1.0).
- Follow SuperPowers' flow, and design it to solve the problems that happened in StoreBuddy.
- Open every link in the Issue, and report the links that could not be opened.
- Verification includes the local environment, simulators, emulators and real devices. The AI also drives the real devices, and a person does the first-time setup.
- Build it as B (instructions plus mechanical safeguards).
- Verification is based on the latest commit.
- Fix the existing skills too.
- Make every skill callable alone, and when they are chained, development proceeds with no human involved. It stops only before the merge (option A).
- Provide an analysis and retrospective skill at the end.

**What I decided (please read and correct)**
- Do not copy text from SuperPowers; rewrite it in forge's words. State the source in the README.
- The order for provisional decisions is: decisions in the Issue → Figma → documents → current code.
- Follow links inside linked documents only 1 level.
- Use a real device only when the app's screen changed.
- When a new commit is pushed, redo everything, even if the fix is small.
- Put design and plan documents in `docs/forge/`.
- Also leave the result of `forge:retro` in a PR comment (withdrawn on 2026-12-24, L15).
- This document was translated from the Japanese original.

## 15. Answers to the reviewer's questions (my judgment)

When I had a reviewer agent read the design document, it returned 8 points that need an answer before planning. I could derive every answer from what had already been decided, so I decided them. Please correct me if any is wrong.

**Q1. How does develop wait at the gate? Who records the approval?**
- develop hands over the results at the gate and ends the turn. It waits for your reply in the same conversation. If the conversation is cut off, calling `/forge:develop` again in another session returns to the gate from `progress.md` and `gate.md`.
- Approval, and "this is wrong", are received in the conversation. When it is approved, the AI writes to `<run>/approval` the text of the approval, the time, and the approved SHA.
- Because it is a file the AI writes, the PreToolUse hook can prevent only "merging before passing the gate". It cannot prevent the AI from faking an approval. The PR is created by your GitHub account, so GitHub's "Approve" cannot be put on your own PR and cannot be used. In a repository that must always get a human approval on the GitHub side, make a review by another person a branch protection condition (written in the README).

**Q2. What does the Stop hook do when there is nothing to compare yet?**
- It stops only when "there is a verification record, its SHA differs from the latest commit of the PR, and the AI is about to report done or report at the gate". While there is no record yet (from the trace to the implementation), it does not stop.
- If `gh` is not connected and the latest commit of the PR cannot be read, it does not stop. It makes the AI write in its report that the commit could not be read (this avoids stopping forever with no way out).
- When it is stopped in auto mode, or stops because a tool failed, it does not stop unless the conditions above are met.

**Q3. What does `forge/verify` set when there are unverified items?**
- Everything was verified: `success`
- It was checked and a mismatch or a failure was found: `failure`
- There is no failure, but unverified items remain: `pending` (the description says "N unverified"). If branch protection is used, the PR cannot be merged.
- If you approve at the gate knowing there are unverified items, set it to `success` (the description says "N unverified items approved").
- In a repository with no real device or simulator, it does not become `failure`. A human approval lets it go on.

**Q4. In develop, what does watch do where it would wait for a person?**
- It does not wait on the spot for CI that needs a human action (a workflow waiting for approval, for example), for a human review or a "request changes" review, or for a review comment whose fix is unclear. It adds them to `gate.md` and goes on to the gate. For a review comment whose fix is unclear, it first replies in the thread with a question, and then adds it.
- The current rule of ending with "2 clean rounds in a row" is used as it is. Items that wait for a person do not count as problems.
- When `/forge:watch` is called alone, it behaves as it does now (it waits for the person).

**Q5. The order of push and verification.**
- **Verification comes before the push and before the PR.** The order is "implement → checks and reviews on local commits → verify on this machine → push → draft PR → watch". Until 2026-12-22 the PR came first, because `forge/verify` can be put only on a pushed commit. In the first live run (StoreBuddy) the draft PR was then on GitHub about 19 minutes before anyone had tried a screen, and the user asked for the order to be changed.
- The two needs are met by splitting verify in two. `--local` tries everything on the commit of the checkout and writes only the local evidence. `--publish` puts that result on the PR once the pushed commit is the same commit; it does not try anything again. If the commit differs, it verifies the PR head in full.
- A defect that verify finds is fixed before the push (at most 2 rounds, each one reviewed and verified again). A CI check that still fails stops the push. What cannot be decided or checked here (the sources disagree, no device is connected) does not stop it: the PR is opened as a draft, its body says so, and the person decides at the gate.
- verify itself does not push and does not change code. When it is called alone and the branch is not pushed, it writes only the local record and puts no commit status. It says so in its report.
- After a fix pushed by watch, the PR already exists, so the latest commit of the PR is verified again as before.

**Q6. How far does "if a previous step is missing, do it yourself" go?**
- Do only the fewest earlier steps that each skill needs.
  - design needs trace. plan needs the design document. implement needs the plan document.
  - verify needs the trace table. If it is missing, do only the trace (if there is no Issue, build the trace table from the PR body and the diff). Do not create the design and plan documents.
  - finalize, watch and retro need no earlier step. If records exist, use them. If not, behave as they do now.
- This way, how finalize and watch are used when called alone does not change.

**Q7. How to tell the run when there is no Issue.**
- As in 6.1, decide in the order `issue-<number>` → `pr-<number>` → branch name.
- In 1 worktree, at most 1 run can be active at a time. If a 2nd one is about to start, tell the person which run is active and stop (when called alone).

**Q8. Does retro put what it picked up from the conversation log into the PR?**
- Withdrawn by L15: nothing goes into the PR. The earlier answer was: the PR comment holds only the numbers, and what can be learned from GitHub and the records. For "where a person corrected the AI", picked up from the conversation log, it puts only the count, and writes the content only in the local `retro.md`. It does not quote the conversation in the PR.
- (Withdrawn by L15) When it is called alone, it asks before commenting on the PR. When it runs on from develop, it is inside the scope of approval (6.4), so it posts as it is.

## 16. What was added after checking against the post-mortems (G1–G12)

We checked the 87 post-mortem items of the 2 StoreBuddy sessions against this design, one by one ([the coverage table](2026-12-21-forge-develop-coverage.md)). For the items that had no countermeasure or only a partial one, we add the following. This follows the user's instruction "add them, then implement".

| G | What it is | Skills responsible |
|---|---|---|
| G1 | When shared components or reused code are changed or deleted, find every place that uses them, and put them in the trace table, the scope of verification, and the impact section of the PR body. Do not answer about the impact before looking | trace, plan, implement (reviewer), verify, finalize |
| G2 | Do not dismiss a difference or a doubt yourself as "out of scope", "it was already like that" or "it is a shared component". Add all of them to `gate.md`. For things outside the scope, hand over at the gate where to follow them up (a draft Issue). The Issue is created after approval | All of them, the gate of develop |
| G3 | Writing back to documents: before rewriting, make a list of the hits, split into "replace / same word but a different thing / quote of an old sentence". After writing, check the display on screen (a screenshot for Figma, and whether the embed is displayed for Outline). Also look for other documents that say the same thing, and fix them | The write back in develop |
| G4 | Before the first push, run every CI-equivalent check locally. Create the PR as a draft. Change it to "ready for review" when verify is `success`, or after approval at the gate (also when a failure was accepted: chapter 17, L1). The whole verification also runs before that push (chapter 15 Q5) | finalize, verify, develop |
| G5 | Check that a test really fails. Write in the record that it fails on the code before the fix, and that it fails when the protecting mechanism (a lock and so on) is removed | implement (implementer and reviewer) |
| G6 | How to check: try to reproduce in the environment where it happened (the browser type and so on). Write the limits of how the check was done (replaced network calls, only the in-app browser, and so on) in the record and in the PR body. Check first whether the verification steps written in the plan can be executed | verify, plan |
| G7 | A ledger of the environment and data, `<run>/ledger.md`: when main is merged in, rebuild the environment (migrations and so on). Write the data and containers that were created, changed or deleted, together with the values before the change. When it ends, say at the gate whether to restore them or keep them | implement, verify, develop |
| G8 | Check before asserting: compare the checks named in a report with what was actually run. Get the time with `date`. Say the cause only after reproducing it. Check a subagent's report yourself before passing it on. Use the procedure's script if there is one. Do not skip a check with "no tool"; mark it unverified. Before the cross-check, read the repository's rules (a glossary and so on). Look over the conclusion once more with an eye to disproving it before giving it | All of them (a rule at the start of each skill) |
| G9 | Give the PR body the sections "Differences from the design" (including what was decided provisionally) and "Not touched by this PR" (migrations and so on) | finalize |
| G10 | Add a "transition" column to the trace table (screen × state × action × permission × transition). Make the combinations of data states (published state × save, delete × reference, and so on) items to check in the design and in review-design | trace, design, review-design |
| G11 | Put what was learned in the earlier task (the points the review corrected) into the next task's instructions. When touching a file that is not in the instructions, write the reason in `rulings.md` | implement |
| G12 | Rules for reports: when asking someone to choose, write out what each option means. When changing course, say that the earlier proposal is withdrawn. When a watch times out, do not repeat the same report; write only what changed. retro gives its numbers after reading all the records | All of them, watch, retro |

## 17. What was changed after the first live run (L1–L22)

The first run on a real Issue (StoreBuddy, 2026-12-22) went from the Issue to the gate without a question. Besides the order of verification and PR (chapter 15 Q5), it showed four things to change. The user asked for all four.

| L | What happened | What changed |
|---|---|---|
| L1 | One entry failed because the design and Figma disagree about an older display. The PR had to stay a draft on `failure`, and that repository runs no CI on a draft, so nothing could move the PR on | Approving a report that names failures accepts them. The PR becomes ready, `forge/verify` stays `failure`, and develop reads the CI that starts then before it does anything else. A CI that fails leads back to watch and to a new gate; nothing is merged on a CI that failed or is unfinished |
| L2 | The design and the plan were committed in a repository that keeps the same kind of document out of git | design looks at what git ignores and at the repository's rules first. Where such documents are kept out, they stay on the machine and `<run>/local-docs.md` holds their paths and versions. At the gate a person can also ask to take them out of the PR |
| L3 | 2 of the 7 "unverified" lines had been settled by verify, and 2 were the same item | The gate sorts the lines into open, settled (with the proof), repeated and out of date. None is dropped |
| L4 | The report was long, and the two decisions that mattered stood next to dozens of details | The conversation gets a short report: the result, at most five decisions with a recommendation, what was not checked, and a reply that can be sent as it is. Everything else is in `<run>/gate-report.md` |

The look-back of the same run (`/forge:retro`) proposed two more. The user asked for both on 2026-12-23. Its third proposal, about CI that does not run on a draft, is covered by L1.

| L | What happened | What changed |
|---|---|---|
| L5 | trace wrote today's text of an empty state under the address of a Figma node that says something else, so the difference was found only in implement and failed in verify | trace quotes the text of the source and today's text separately, and a difference the Issue does not ask about becomes a `P-` row |
| L6 | design chose a component without looking at the repository's rule for choosing components, and the review in implement found it | design searches for that rule before a `D-` row picks a component, and names the rule, or `no component rule found`, in the Basis |

On the same day the user asked that everything a person has to confirm comes one at a time, with a picture and an explanation.

| L | What happened | What changed |
|---|---|---|
| L7 | The gate gave up to five decisions in one message, as text. Skills called alone asked independent points together, and review-design put up to four questions on a card | Every skill asks one question at a time, with the choices, a recommendation and, where it shows the difference, a picture (a screen now and after, a flow, a table). The gate gives the result, then each decision, then one request for approval that lists the answers; only the reply to that last message approves. `<run>/develop/gate-questions.md` keeps the answers for a new session. This replaces the single short report of L4; the run still waits at the gate only |
| L8 | The skills were long: about 957,000 characters for the ten that `/forge:develop` uses, and the run was summarized 12 times over its sessions, after which skill files are read again | The ten were cut to about 770,000 characters (their `SKILL.md` files together from 244,000 to 181,000) by removing reasons, history and repeated rules, and by moving detail of one step out of `SKILL.md`. Each was compared with its old text by a reader who had not edited it. plan no longer asks for its check file to be read again in every round |

On 2026-12-23 the user asked for a skill that investigates bugs, as SuperPowers has, and for skills that write the design documents and the Issue.

| L | What happened | What changed |
|---|---|---|
| L9 | A defect Issue went straight from trace to design. Several skills said "state a cause only after you reproduced it", but none said how to find one | `/forge:debug` (9.8), a step between trace and design for a defect Issue, and a call from finalize, watch and implement when a cause is not found |
| L10 | forge began at an existing Issue. Nothing helped to settle the specification, to write it into Figma and Outline, or to write the Issue | `/forge:spec` and `/forge:issue` (9.9) |

The second Issue, a defect, ran from trace to the look-back on 2026-12-24. The user asked for four of the look-back's five proposals; the fifth, a CI that never ran reported as passed, was already covered in 3.0.0.

| L | What happened | What changed |
|---|---|---|
| L11 | After the approval, Figma was changed while the CI was still being awaited, and the log lines were written together afterwards, so the order could not be read from them | Each action after the approval ends, and is logged, before the next begins. A write-back first looks for the `ci` line after the last `approved` line |
| L12 | The log line of the approval holds the word `merge`. It was sent in one command with `gh`, and the hook refused both | That line is written in a command of its own, without `gh` |
| L13 | The reply suggested at the gate said "keep the rest", and the ledger rows were not listed | The suggested reply names the number of every ledger row that is not back yet, as restored or kept |
| L14 | The Issue named a value for a part that came from a starter project. At the gate the person asked for the original's value, and the design was done again | debug and design compare such a part with the original, and "as the original" is one of the options from the start. The Issue still decides |

On the same day the user asked for two changes to the look-back.

| L | What happened | What changed |
|---|---|---|
| L15 | The PR comment held only counts, and the analysis was in a file that goes with the worktree | retro gives the whole look-back in the conversation, and develop repeats it in its last report. It posts nothing on a PR or an Issue |
| L16 | Most proposals were about forge's own skills, which the people who work on the repository do not maintain | retro proposes changes to the repository's `CLAUDE.md` and to memory only. A problem that only a change to forge would stop is still listed, without a proposal |

On 2026-12-25 the user asked that the test cases come first, and at the design stage.

| L | What happened | What changed |
|---|---|---|
| L17 | Tests were written first inside each task, but nobody could see all the test cases before the code. A test found while building made the test count differ from the plan, which counted as a failure | Section 9 of the design is a list of test cases with `TC-` IDs (the user's decision, 2026-12-25: a part of design, not a command of its own). The plan puts each in a task, implement builds the tests from them and may add cases in `testcases.md`, never weaken one without a ruling, and verify gives each a result in the PR body |
| L18 | Whether the cases were enough rested on the AI that wrote the design: the commands showed only that each row had one case | A table of rows by seven viewpoints, each cell a case or a true reason, checked by a command. A second reader works out the cases from the sources before it reads the list. review-design has a check for it, and retro counts the cases added later by viewpoint |

The third Issue, a defect, was the first run with the test cases of L17 and L18. On 2026-12-26, while it waited at the gate, the user asked for four changes.

| L | What happened | What changed |
|---|---|---|
| L19 | A provisional decision rested on "that screen does not exist yet". The screen, and a rule to use it, reached the default branch before the first task. implement saw it and kept the decision, because it may not change one, so the person was offered a rebuild at the gate. The report also gave only the number of commits the PR lacked, although one file had changed on both sides | develop takes the default branch in once before implement and holds every decision against what came with it. One whose reason fell goes back to design and plan first (`base-changes.md`). The gate names the files that changed on both sides |
| L20 | Four rows failed over one shared part that the PR had not touched, two of the three differences in properties for which the repository says the code is right | verify reads the repository's rules for the comparison first. A difference that a rule settles is no failure, and differences with one cause are one line |
| L21 | One task needed three review rounds, and five of the six cases added while building were about the order of answers: a failure, a recovery and a retry; a reload that fails after a good load; an answer after the screen closed | The viewpoint `States` names these orders |
| L22 | A review of a task with screen tests took 16 to 29 minutes, and at least one reviewer installed the browser again | implement prepares once how to test another checkout and writes it into `environment.md`. A reviewer uses one worktree for all guards |
