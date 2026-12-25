# Step 5: Verify here, before the push

Goal: the commit that is about to be pushed has been run on this machine, on every screen and state of the
trace table, on the browser, simulator, emulator or real device each one needs, **before** a pull request
exists.

## 6.1 Whether it runs

Take the first row that matches:

| Case | What to do |
|---|---|
| `<run>/evidence/latest` is already the commit of `git rev-parse HEAD`, and the `status` in `<run>/evidence/<that sha>/result.json` is `success` or `pending` (a `failure` is tried again: the environment may have been repaired since) | an earlier call verified this commit: go to 6.3 |
| nothing to push (the branch's PR is already at `HEAD`) | skip it; 7.4 handles a PR head that nothing verified |
| in the chain | run it |
| alone, and `<run>/trace.md` exists | run it |
| alone, with no `trace.md` | do not run it (no list of screens and states to try). The Summary of the body and the report say so, and that `/forge:trace` followed by this skill does it |

## 6.2 Run it

Every change is committed by now. Call `/forge:verify` with the Skill tool and the argument `--local`,
followed by the Issue number when `<key>` is `issue-<n>` (`--local <n>`). It writes the evidence and its own
lines of `gate.md`, tells GitHub nothing, and leaves `stage` alone. Do not do its work yourself, and do not
push first "to have a PR to verify". When it returns, go on with 6.3 in the same turn, alone too.

If it cannot be started (the call is refused, the skill is not found): in the chain **stop**, with a
`[blocked]` line (`finalize: Step 5`: nothing verified the commit, so nothing was pushed). Alone, say so and
ask: push without it, which gives a draft PR whose screens nobody tried, or stop. "Push without it" holds for
this commit in this call: Step 6 then does not ask for evidence, 7.4 publishes nothing, and the Summary says
that no screen was tried.

## 6.3 Read the result

Read the files, not the report: `evidence/latest` must be the commit of `git rev-parse HEAD`, and
`evidence/<sha>/result.json` must be there. If not, verify stopped before it had a result: handle it as
"cannot be started" above, and name verify's own `[blocked]` lines.

Append one line to `<run>/finalize/rounds.md` (make it when it is missing): `verify: <sha> <status>`, unless
its last line is already about this SHA. The rounds of 6.4 are counted by these lines, also after a summary of
the conversation or in a call that resumes. Then:

- **`success`**: go to Step 6.
- **`pending`** (nothing failed, something could not be checked: a device is not connected, a login is
  missing): go to Step 6 without waiting. The Summary names what was not checked, the PR stays a draft, and
  the `[unverified]` lines carry it to the person.
- **`failure`**: 6.4.

## 6.4 Fix what is a defect, before the push

Decide for each entry of `result.json` whose `result` is `fail`:

| The entry | What to do |
|---|---|
| the cause was reproduced, it lies in what this branch changed, and the Issue, the trace, the design and Figma agree on what is right | **fix it** (below) |
| the sources disagree (the design says one thing, Figma another), or the fix would change what the design decided | do not fix it and do not choose: verify's `[decide]` line has both sides. Go on |
| the cause was not found | call `/forge:debug --run '<run>'` with the failure in your own words, once for each entry. `Result: confirmed`: decide again by this table. Otherwise do not guess: verify's line has it. Go on, except for a CI check (below) |
| the failure lies outside what this branch changed | verify's line has it. Go on, except for a CI check (below) |

**Fixing.** Write the test that shows the failure first when a test can show it, then the fix. A new test, when
`<run>/progress.md` exists, is a row of `<run>/testcases.md` (columns and IDs: `/forge:implement`, `Added by` `finalize`, `Why` starting with its viewpoint: `Usual`, `States`, `Limits`, `Errors`, `Rights`, `Repeats` or `Reach`; with no file, first its header:
`# Test cases added while building` and `| Case | Steps | Done when | Trace rows | Checked by | Environment | Tests | Added by | Why |`). Commit as the
auto-fix loop of `references/5-security.md` (4.3) does, with the paths you created, changed or deleted for the
fix. Do not use the snapshot blocks of 3.5 of `references/4-code-review.md`: their state files are gone, and the list would come out empty. No
push. Then go back to **Step 3**: Steps 3, 4 and 5 run again on the new commit, and verify checks everything
again. Fix everything that can be fixed in one round, not one entry a round.

**At most 2 rounds** of fixing before one push (three `verify:` lines in `rounds.md`). What still fails then
stays failed and goes on to Step 6 (a draft PR whose Summary names the failures; `forge/verify` becomes
`failure`, and the person decides), with one exception:

**A failed CI check stops the push.** When an entry that is still `fail` is one of the checks of
`<run>/finalize/checks.md`: **stop**. In the chain write a `[blocked]` line (`finalize: Step 5`: the check and
its cause, or `cause not found: <what was tried>`). Alone, ask, as 1.5 of `references/1-checks.md` does.
