# Step 5: Verify here, before the push

Goal: the commit that is about to be pushed has been run on this machine, on every screen and
state of the trace table, on the browser, simulator, emulator or real device each one needs,
**before** a pull request exists. A person who opens the PR then sees work that was already
tried, and a defect that can be seen by using the app is fixed before anyone is asked to look.

## 6.1 Whether it runs

Take the first row that matches:

| Case | What to do |
|---|---|
| `<run>/evidence/latest` is already the commit of `git rev-parse HEAD`, and the `status` in `<run>/evidence/<that sha>/result.json` is `success` or `pending` (a `failure` is tried again: its cause may have been the environment, repaired since) | this commit was verified by an earlier call that ended before it finished: do not repeat it, go to 6.3 |
| nothing to push (the branch's PR is already at `HEAD`) | skip it; 7.4 says what happens to a PR head that nothing verified |
| in the chain | run it |
| alone, and `<run>/trace.md` exists | run it |
| alone, with no `trace.md` | do not run it (there is no list of screens and states to try). The Summary of the body and the report say so, and that `/forge:trace` followed by this skill does it |

## 6.2 Run it

Every change is committed by now (Steps 2 to 4). Call `/forge:verify` with the Skill tool and
the argument `--local`, followed by the Issue number when `<key>` is `issue-<n>`
(`--local <n>`). In that mode it verifies the commit of the checkout, writes the evidence and
its lines of `gate.md`, tells GitHub nothing, and leaves `stage` alone. Do not do its work
yourself, and do not push first "to have a PR to verify". When it returns, go on with 6.3 in the same
turn, alone too: this skill is not finished.

If it cannot be started (the call is refused, the skill is not found): in the chain **stop**, with a
`[blocked]` line (`finalize: Step 5`: nothing verified the commit, so nothing was pushed).
Alone, say so and ask: push without it, which gives a draft PR whose screens nobody tried, or
stop. "Push without it" holds for this commit in this call: Step 6 then does not ask for evidence,
7.4 publishes nothing, and the Summary says that no screen was tried.

## 6.3 Read the result

Read the files, not the report: `evidence/latest` must be the commit of `git rev-parse HEAD`, and
`evidence/<sha>/result.json` must be there. If not, verify stopped before it had a result: handle
it as "cannot be started" above, and name verify's own `[blocked]` lines.

Append one line to `<run>/finalize/rounds.md` (make it when it is missing): `verify: <sha> <status>`,
unless its last line is already about this SHA. These lines are how the rounds of 6.4 are counted,
also after a summary of the conversation or in a call that resumes. The file is deleted once the push
is on GitHub (2.6) and when the call ends in a stop (7.3), so the next call starts a count of its own. Then:

- **`success`**: go to Step 6.
- **`pending`** (nothing failed, something could not be checked: a device is not connected, a
  login is missing): go to Step 6. Nothing is waited for. The Summary names what was not
  checked, the PR stays a draft, and the `[unverified]` lines carry it to the person.
- **`failure`**: 6.4.

## 6.4 Fix what is a defect, before the push

Decide for each entry of `result.json` whose `result` is `fail`:

| The entry | What to do |
|---|---|
| the cause was reproduced, it lies in what this branch changed, and the Issue, the trace, the design and Figma agree on what is right | **fix it** (below) |
| the sources disagree (the design says one thing, Figma another), or the fix would change what the design decided | do not fix it and do not choose: verify's `[decide]` line has both sides. Go on |
| the cause was not found, or the failure lies outside what this branch changed | do not guess: verify's line has it. Go on, except for a CI check (below) |

**Fixing.** Write the test that shows the failure first when a test can show it, then the fix.
Commit as the auto-fix loop of `references/5-security.md` (4.3) does: the commit list is the paths
that you created, changed or deleted for the fix, written by you. Do not use the snapshot blocks of
3.5: their state files are gone when Step 3 has ended, and the list would come out empty. No push. Then go back to **Step 3**: the fix is code that no review has seen. Steps 3, 4
and 5 run again on the new commit, and verify checks everything again, since a result belongs to
one commit. Fix everything that can be fixed in one round, not one entry a round.

**At most 2 rounds** of fixing before one push (three `verify:` lines in `rounds.md`). What still fails then stays
failed and goes on to Step 6, with one exception:

**A failed CI check stops the push.** When an entry that is still `fail` is one of the checks of
`<run>/finalize/checks.md` (what the CI runs), the CI would reject the push: **stop**. In the
chain write a `[blocked]` line (`finalize: Step 5`: the check and its cause, or `cause not found:
<what was tried>`). Alone, ask, as 1.5 of `references/1-checks.md` does.

Any other failure that is left does not stop: Step 6 opens the PR as a draft, its Summary names the
failures, `forge/verify` becomes `failure`, and the person decides.
