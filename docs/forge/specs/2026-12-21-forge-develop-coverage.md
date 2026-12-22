# StoreBuddy post-mortem items checked against forge's design and plan

- Date: 2026-12-21
- Post-mortems checked:
  - The post-mortem table of the PR #1166 session (A-1 to A-47, 47 items)
  - The post-mortem table of the #490 (PR #1165) session (B-1 to B-40, 40 items)
- Checked against: [the design document](2026-12-21-forge-develop-design.md) (the version at `02d2176`) and [the plan](../plans/2026-12-21-forge-develop.md) (the version at `f1295e2`)
- Meaning of the marks:
  - ✅: the design or plan handles it (the place is given)
  - △: only partly handled
  - ❌: not handled

The G numbers in the "gap" column match "What is added" at the end.

## A: PR #1166

| # | What happened (summary) | Mark | Where it is handled / gap |
|---|---|---|---|
| A-1 | Answered "OK to merge" while differences from Figma remained. The differences were excused as "it is a shared component" | △ | The gate (design chapter 8) exists. There is no rule against dismissing a difference as "out of scope" yourself → G2 |
| A-2 | Fixed the shared error screen on only one of the screens | ❌ | → G1 |
| A-3 | Left a failure state in the shared browser | ✅ | Design 9.5 step 7, plan Task 7 |
| A-4 | The "100" was missing from the display-count options. The effect of changing a shared component was not checked in Figma or in the PR body | △ | Checking all states is covered. The impact scope of a shared component is missing → G1 |
| A-5 | Did not think about the combinations "published state × save" and "delete × reference" in the design | ❌ | The trace table has only screen × state × action × permission → G10 |
| A-6 | The test checked only "does it persist" and not "where does it persist" | ✅ | Design 9.2 |
| A-7 | Treated passing tests as the same as checking on screen | ✅ | Design 9.5, 7.1 |
| A-8 | Did not tie "verified" to a version | ✅ | Design 7.1, plan Tasks 1, 2 and 7 |
| A-9 | After main was merged in, the local DB stayed out of date | △ | Merging main in triggers re-verification (7.1). Rebuilding the environment is missing → G7 |
| A-10 | Handled a flaky test by just rerunning it | ✅ | Design 9.5 step 2 |
| A-11 | The vertical position of the 403 and 500 screens was off. The height was calculated, not measured | ✅ | Design 9.5 step 4 (compare sizes part by part) |
| A-12 | Wrote part of a reply in English | ✅ | Output in the conversation's language (design chapter 3) |
| A-13 | Decided the 403 screen from memory and did not look at the Figma frame | ✅ | Design 9.1 (all pages; 403 among the states) |
| A-14 | Put off the doubts that were found (risky, skipped) | ❌ | → G2 |
| A-15 | After a fix, said "passed" without rerunning all the tests | ✅ | Design 9.5 step 2 (run them all) |
| A-16 | Passed on a subagent's report as fact without checking it | △ | The reviewer's check exists. There is no rule that the parent checks the report → G8 |
| A-17 | Said an E2E failure "came from main" without checking. Did not use the script in the procedure document | △ | "Find the cause" exists (9.5). There is no rule to use the procedure document's script → G8 |
| A-18 | Did not set up the environment at the start of the work | ✅ | Design 9.4, plan Task 6 |
| A-19 | The test for a race passed even with the lock removed | △ | Only "write the tests first" (9.4). There is no rule to check "does it really fail" → G5 |
| A-20 | Of the 24 states in Figma, only 3 were looked at as images | ✅ | Design 9.5 step 4 |
| A-21 | Answered about the impact scope before looking at where it is used | ❌ | → G1 |
| A-22 | Pushed before approval, pushed along by the Stop hook. Repeated the same question 7 times | ✅ | Design 6.4 (scope of approval), chapter 8 (it stops in only 1 place) |
| A-23 | Created a PR before approval and wrote "the approved body" | ✅ | Design 6.4 |
| A-24 | Left work that needs human judgment (fixing the documents) until last | ✅ | Design chapter 8 (decide provisionally and list at the gate; option A) |
| A-25 | Checked the glossary only after deciding | △ | Look for things to cross-check against in CLAUDE.md and docs (9.1). There is no rule on the order "before deciding" → G8 |
| A-26 | Looked at only 1 Figma page and said "there is no frame". Said "matches" about things that were not looked at | ✅ | Design 9.1 |
| A-27 | A bulk rewrite in Figma changed even hidden layers | ❌ | There are no steps for writing back → G3 |
| A-28 | Missing input limits and 422 | ✅ | Design 9.2, plan Tasks 4 and 12 |
| A-29 | Wrote the test results of an earlier version as the latest results | ✅ | Design 7.1 |
| A-30 | The report on the impact scope of a shared component was wrong (withdrawn later) | ❌ | → G1 |
| A-31 | Changed the behavior but did not fix OpenAPI and Outline together | ✅ | Design 9.3 |
| A-32 | Did not explain the drop in the test count | ✅ | Design 9.5 step 2 |
| A-33 | Deleted DB data without approval | ✅ | Design 9.4 |
| A-34 | Asserted "there are no unrun checks", but it did not match the list, and the time was a guess | ❌ | → G8 |
| A-35 | Said something that happened in Firefox "does not happen" based on Chromium only | ❌ | → G6 |
| A-36 | Let minor review comments pile up and dropped them | ✅ | Design chapter 5 (watch), 9.4 (rulings) |
| A-37 | The reviewer only read and did not run the tests | ✅ | Design 9.4, plan Task 6 |
| A-38 | The instructions to a subagent had factual errors. Lessons from the earlier task were not passed to the next | △ | Checking the instructions against the facts (9.4) exists. There is no rule to pass lessons on → G11 |
| A-39 | Did not get coverage for the changed lines, saying "no tool" | △ | Get coverage (9.5). There is no rule against skipping with "no tool" → G8 |
| A-40 | Places that call the deleted code were left | ❌ | → G1 |
| A-41 | Did not set in the instructions which files may be touched | △ | Files are written in the plan (9.3). There is no rule for going outside the range → G11 |
| A-42 | A bug stayed in main because the comment was left as minor | ✅ | Same as A-36 |
| A-43 | Skipped, without asking, work that auto mode had refused | ✅ | Design 8.1 |
| A-44 | Wrote "found the cause" without having reproduced it | ❌ | → G8 |
| A-45 | Changed course without withdrawing the proposal | ❌ | → G12 |
| A-46 | Did not decide who cleans up (containers, data used for verification) | ❌ | → G7 |
| A-47 | Made the post-mortem table after reading only part of the records | ❌ | retro has no "read everything, then count" → G12 |

## B: #490 (PR #1165)

| # | What happened (summary) | Mark | Where it is handled / gap |
|---|---|---|---|
| B-1 | Did not match Figma against Outline before the design | ✅ | Design 9.1 |
| B-2 | Did not re-examine the conclusion with an eye to disproving it | △ | The trace table exists. There are no steps for the re-examination → G8 |
| B-3 | Did not start the item-by-item cross-check on its own | ✅ | Design 9.1 |
| B-4 | Noticed late a mismatch in the screen for choosing a store | ✅ | Design 9.1 (all pages), 8.1 |
| B-5 | Missed the edit screen in Figma | ✅ | Design 9.1 |
| B-6 | There were not enough check cases on real devices | ✅ | Design 9.5 |
| B-7 | Did not bring up on its own that the documents need fixing | ✅ | Design 8.3 (write back) |
| B-8 | Did not put running everything locally before the push into the plan | ❌ | **Because the order was changed to "PR → verify", the push comes before the local checks** → G4. Since 2026-12-22 the whole verification also comes before the push (design, chapter 15 Q5) |
| B-9 | Treated 403 and 404 responses that matched the spec as bugs | ✅ | Design 9.1 |
| B-10 | Did not cover screen × state × permission × transition | △ | The trace table is screen × state × action × permission. It has no transition column → G10 |
| B-11 | Broke a Figma embed in Outline and did not check the display after writing | ❌ | → G3 |
| B-12 | Wrongly wrote "Differences from the design: none" in the PR body | △ | The body is built from the trace table (around 9.5). There is no "Differences from the design" section → G9 |
| B-13 to B-16 | Did not compare with Figma part by part, so visual fixes continued after the PR. Missed the behavior in each state | ✅ | Design 9.5 step 4 |
| B-17 | Treated a check made on old code as still valid for the latest | ✅ | Design 7.1 |
| B-18 | The lint command in the PR body differed from the one actually run | ✅ | verify rewrites the verification results section of the PR body (plan Task 7) |
| B-19 | The test count in the PR body was left out of date | ✅ | Same as B-18 |
| B-20 | An unrelated test failed, and passed when rerun | ✅ | Design 9.5 step 2 |
| B-21 | Did not write the limits of how the check was done from the start | ❌ | → G6 |
| B-22 | Left a difference in a shared component, but did not decide who fixes it or create an Issue | ❌ | → G2 |
| B-23 | Found an existing bug outside the scope, but did not create a place to follow it up | ❌ | → G2 |
| B-24 | Did not bring the quality up before opening the PR, and kept fixing after it | ❌ | **As with B-8, the change of order makes this worse** → G4 |
| B-25, B-26 | Merged before the human review | ✅ | Design 7.2, chapter 8 |
| B-27 | Resolved a thread without replying | ✅ | Design 10.4 |
| B-28 | Wrote the options only as "A" and "B" | ❌ | → G12 |
| B-29 | Did not attach the Figma link that was the basis | ✅ | Design 9.5 step 4 |
| B-30 | Did not write "migrations are not touched" | ❌ | → G9 |
| B-31 | Did not fix a noticed difference, calling it "a difference from before" | ❌ | → G2 |
| B-32 | Did not look for other related Outline documents | ❌ | → G3 |
| B-33 | Did not get through starting the browser, logging in and opening the screen in one go | — | This is about a scene where a person operates. develop does not wait for a person, so it is out of scope |
| B-34 | Wrote verification steps in the plan without checking whether they can be run | ❌ | → G6 |
| B-35 | Did not give the Figma values to the reviewer | ✅ | Design 9.4 |
| B-36, B-37 | Did not report together the test data that was created and deleted | ❌ | → G7 |
| B-38 | Did not report progress on its own | ✅ | Design 9.7 |
| B-39 | Repeated the same report when the watch timed out | ❌ | → G12 |
| B-40 | Did not check the project's rule (page numbers start from 0) first | △ | Read CLAUDE.md and docs (9.1). There is no rule to read the rules before the cross-check → G8 |

## Counts

How I counted: I counted the rows of the 2 tables above, by mark. B-13 to B-16 count as 4 items, and B-25/B-26 and B-36/B-37 count as 2 items each. B-33 is out of scope and is in none of the marks.

| | ✅ | △ | ❌ | Out of scope | Total |
|---|---|---|---|---|---|
| A (#1166) | 24 | 10 | 13 | 0 | 47 |
| B (#490) | 21 | 4 | 14 | 1 | 40 |

## What is added (G1–G12)

| G | What it is | Where it goes | Post-mortem items covered |
|---|---|---|---|
| G1 | When shared components or reused code are changed or deleted, find every place that uses them, and put them in the trace table, the scope of verification, and the impact section of the PR body. Do not answer about the impact before looking | trace, plan, implement (reviewer), verify | A-2, 4, 21, 30, 40 |
| G2 | Do not dismiss a difference or a doubt yourself as "out of scope", "it was already like that" or "it is a shared component". Add all of them to `gate.md`, and for things outside the scope, hand over at the gate where to follow them up (a draft Issue) | All steps, the gate of develop | A-1, 14, B-22, 23, 31 |
| G3 | Steps for writing back to documents: before rewriting, make a list of the hits (replace / same word but a different thing / quote of an old sentence). After writing, check the display on screen. Also look for other related documents | The write back in develop | A-27, B-11, 32 |
| G4 | Before the first push, run every CI-equivalent check locally. Create the PR as a draft, and change it to "ready for review" when verify is `success`, or after approval at the gate | finalize, verify, develop | B-8, 24 |
| G5 | Check that a test "really fails". Record that it fails on the state before the fix, and that it fails when the protecting mechanism (a lock and so on) is removed | implement (implementer and reviewer) | A-19 |
| G6 | A record of how the check was done: try to reproduce in the environment where it happened (the browser type and so on). Write the limits of how the check was done (replaced network calls, only the in-app browser and so on) in the record. Check first whether the verification steps written in the plan can be executed | verify, plan | A-35, B-21, 34 |
| G7 | A ledger of the environment and data: when main is merged in, rebuild the environment (migrations and so on). Write the data and containers that were created, changed or deleted in `<run>/ledger.md`, and say at the gate when it ends whether to restore them or keep them | implement, verify, develop | A-9, 46, B-36, 37 |
| G8 | Check before asserting: compare the checks named in a report with what was actually run. Get the time with `date`. Say the cause only after reproducing it. Check a subagent's report yourself before passing it on. Use the procedure's script if there is one. Do not skip a check with "no tool"; mark it unverified. Before the cross-check, read the repository's rules (a glossary and so on). Look over the conclusion once with an eye to disproving it | All steps (a rule at the start of each skill) | A-16, 17, 25, 34, 39, 44, B-2, 40 |
| G9 | Give the PR body the sections "Differences from the design" and "Not touched by this PR" (migrations and so on) | finalize | B-12, 30 |
| G10 | Add a "transition" column to the trace table. Make the combinations of data states (published state × save, delete × reference and so on) items to check in the design | trace, design, review-design | A-5, B-10 |
| G11 | Put what was learned in the earlier task (the points that were corrected) into the next task's instructions. When touching a file outside what the instructions name, write the reason in `rulings.md` | implement | A-38, 41 |
| G12 | Rules for reports: when asking someone to choose, write out what each option means. When changing course, say that the earlier proposal is withdrawn. When a watch times out, do not repeat the same report; write only what changed. retro gives its numbers after reading all the records | All steps, watch, retro | A-45, 47, B-28, 39 |
