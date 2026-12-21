# Step 5: Finish

Goal: say what is true of the PR now, tie "verified" to its head, leave `gate.md` with what is
true, tell the person (alone), and put the state away. This step is reached when the loop ends
(two clear checks, or the cap) and from every stop (see "How a stop ends" in `SKILL.md`, which
also says which sub-steps a stop does).

`<owner>/<repo>`, `<n>`, `<run>` and `<state>` are as in Step 0. Step 5 never marks the PR
ready, never merges and never runs `/forge:verify`: in the chain `/forge:develop` does that
when this step finds that the head is not verified.

The **outcome** of this call is one of: `success` (two clear checks; 3.2 wrote it in
`<state>/result.txt`), `aborted` (the cap was reached; the file still says so) or `stopped` (a
stop ended the call; say what stopped). Read the file back and test it against those two
literals. A missing file counts as `aborted`: it means the loop never ran to its end or crashed,
and a success report in that case would be a false positive that could lead someone to trust a
broken PR:

```bash
WATCH_RESULT="$(cat '<state>/result.txt' 2>/dev/null || echo aborted)"
echo "result.txt: $WATCH_RESULT"
```

## 5.1 The evidence check

Run **The evidence check** of `SKILL.md` now, once. In the chain it starts with the guard's
`check-head`; alone, and with no answer from the guard, it reads both commits itself. Keep its
answer for 5.3 and 5.4: whether the head is verified, the first 7 characters of `prHeadSha` and
of `evidenceSha`, and, when verified, the `status` and `unverified` of `result.json`.

Also compare `localHead` (or `git rev-parse HEAD`) with `prHeadSha`. They differ when a person
pushed since the last check, or when a push of yours was refused: say so, and do not say "done"
as if they were the same. In the chain, a stale head (the verified commit is not the PR head)
is not written to `gate.md`: `/forge:develop` runs `check-head` after this skill and sends the
run back to `/forge:verify`. Say so in the report.

## 5.2 The `gate.md` lines (in the chain)

Read `<run>/gate.md`. Replace the lines that end `-- watch: ...` with the ones that are true
now, and touch no other skill's line:

- **Keep** a `[decide]` or `[follow-up]` line: it records something that was done (a thread
  that was explained and resolved, a path that was left out of a commit, a find outside this
  Issue) and stays true until a person handles it.
- **Keep** a `[blocked]` line only while its cause still holds (the push is still refused,
  nothing has verified the pushed commit yet).
- **Rewrite every `[waiting]` line** from what the last check read: the blocked checks
  (`<state>/blocked.json`), the parked checks (`parked` in `<state>/ci.json`: the stuck ones
  and the ones with no fix, with the reason you wrote when you parked them), the people not
  yet asked or answered, the standing reviews, and the asked threads and reviews. A condition
  that has cleared loses its line; a new one gets a line. If the loop ended on a stop before
  it read anything, keep the `[waiting]` lines that are there.
- **Add** this call's `[blocked]` line for what stopped it, and, for the cap, the `[decide]`
  line of the table in `SKILL.md` (`watch: Step 2`: what is still open and how many checks were
  made).

Do not add a line whose text and `<where to look>` are already there. Write the file with the
file tools. Alone there is no `gate.md` to write: the same facts go in the report.

## 5.3 The notification (alone only)

In the chain there is no desktop notification: control goes back to `/forge:develop`, which
tells the person at the gate. Alone, branch on the result read above, and write the title and
body in the conversation's language (the example is English). Put in the clause that the
evidence check of 5.1 allows: "Verified by forge." when the head is verified, and otherwise "Not
verified by forge." (when the head is verified with `success`, and only then, the success body
may say it is ready to merge, as the rule in `SKILL.md` allows). It does nothing where there is
no `osascript`; the terminal report carries the message then:

```bash
if [ "<WATCH_RESULT>" = "success" ]; then
  command -v osascript >/dev/null 2>&1 && osascript -e "display notification \"All CI checks and reviews are clear. <the clause of 5.1>\" with title \"Forge: PR #<n> complete\" sound name \"Glass\""
else
  command -v osascript >/dev/null 2>&1 && osascript -e "display notification \"The watch ended before settling, and items remain. Inspect the PR.\" with title \"Forge: PR #<n> needs attention\" sound name \"Basso\""
fi
```

`<WATCH_RESULT>` is the word read above (`success`, `aborted`; for a stop, `stopped` takes the
second branch). The clause and the texts are fixed strings with no name from GitHub in them,
so that nothing can break out of the AppleScript literal.

## 5.4 The report

Say it in the conversation's language, and keep the emoji and the table headings readable. It
says only what changed since the last report (`<state>/last-report.md`, read in 1.3), in this
order: what is new, what cleared, and in one line what is the same. With no earlier report it
says everything. A second report that repeats the first is the failure G12 names.

Always say: the PR number, title and address; the outcome; how many checks were made (and the
cap) and over how long (the times come from `date`); how many fix commits and pushes this call
made (count `git log '<START_HEAD>..HEAD' --oneline`, with `START_HEAD` of 2.1, rather than
your memory); how many threads were replied to and how many resolved, and how many were asked
a question; the evidence check's answer (5.1) in words; every path left out of a commit; what
stopped the call, if it stopped; and the limits of what you read (for example, that the
review-thread query read the first 100 of `<total>` threads, or that a PR with no CI checks
has nothing to wait for).

**Success** (two clear checks). "All pass" is written only when no check was blocked, stuck
or parked. Otherwise the report reads "clear except for ...", and names each one: the check
and why it is not counted (waiting for approval, stuck for `<minutes>` minutes, parked and
why), each asked thread by `<path>:<line>`, each standing review by its reviewer:

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
✅ CI and review threads are clear
   <only when something waits: "except for: <the names, as above>">
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📋 PR #<number>: <title>
🔗 <URL>

| Item               | Result |
|--------------------|--------|
| CI checks          | ✅ <N> checks; all pass, or: pass except <check> (waiting for approval), <check> (stuck <minutes> min), <check> (parked: <why>) |
| Review threads     | ✅ 0 open to act on (<A> asked a question and wait for a person: <path:line, ...>) |
| Changes Requested  | ✅ none active (<S> standing and wait for the reviewer: <logins>) |
| Verified by forge  | <the answer of 5.1: yes, `<sha7>`, status `<status>`; or no, and why> |
```

Then one closing line that depends on the answer of 5.1:

- verified, `status` `success`, **alone**: "🎉 Ready to merge." (a person merges)
- verified, `status` `success`, **in the chain**: that CI and the threads are clear and the head
  is verified, that what waits on a person is on `gate.md` (how many lines, by tag), and that
  control goes back to `/forge:develop`, whose gate comes next. No "ready to merge": the gate
  decides.
- verified, `status` `pending` or `failure`: the status and what it counts. Not "ready".
- not verified: alone, "forge did not verify this commit: `/forge:verify` checks every screen and
  state against its target and marks the draft ready when it succeeds"; and, if this call pushed
  fixes, that nothing verified them. In the chain, that the head `<sha7>` is not the commit
  verify checked (or that verify did not run, and why), and that `/forge:develop` runs
  `/forge:verify` again.

The rows are filled from the checks of this call. Alone, nothing is parked and the asked and
standing counts are not shown (alone counts them as problems until they clear).

**Aborted or stopped**:

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⛔ The watch ended before the PR settled: open items remain
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📋 PR #<number>: <title>
🔗 <URL>

| Item               | State |
|--------------------|-------|
| CI checks          | <the failing, pending, waiting-for-approval and parked check names; "all pass" if none> |
| Review threads     | <N> open |
| Changes Requested  | <the reviewers with an active one; "none"> |
| Verified by forge  | <the answer of 5.1> |

⚠️ <for the cap: the loop reached MAX_WATCH_ITER checks without settling. For a stop: what
   stopped it.> Do not trust this PR without a manual look.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

The cap ends the loop at 2.1, before that check read anything, so the numbers of the last
check can be one interval old. **Fill the State column by reading again**: run the blocks of
2.2 to 2.4 (read-only; they also refresh `<state>/blocked.json` and `<state>/ci.json`), so that
the report shows the present state. A PR
that waits on an approval gate looks exactly like a hung CI from the cap alone: name the
waiting checks.

## 5.5 Put the state away

Write what this report said, so that the next call can say only what changed. Use the file
tools; one key and its value on each line, in this order (the keys are read by this skill on
its next call and stay in English):

```
time: <from date>
head: <the 40-hex PR head>
outcome: <success | aborted | stopped>
checks: <number of checks this call made>
ci: failing=<names, or none>; pending=<names, or none>; waiting=<names, or none>
threads: open=<n>; asked=<n>
reviews: active=<logins, or none>; standing=<logins, or none>
pushes: <number of pushes this call made>
gate: <number of lines of this skill in gate.md, or alone>
verified: <yes <sha7> <status> | no <reason>>
```

Then remove what only this call needed. `asked.tsv` and `last-report.md` stay: they say what an
earlier call already asked and reported, and a later call on the same PR reads them. Leaving
the other files would let a later call read a stale streak or a stale outcome:

```bash
rm -f '<state>/streak.tsv' '<state>/streak.new' '<state>/notified.txt' '<state>/result.txt' '<state>/loop.txt' '<state>/blocked.json' '<state>/attempts.tsv' '<state>/status-before.txt' '<state>/status-before.sorted' '<state>/status-after.txt' '<state>/paths.txt' '<state>/paths.sorted' '<state>/add-paths.txt' '<state>/staged.txt' '<state>/committed.txt' '<state>/message.txt' '<state>/ci.json' '<state>/parked.tsv' '<state>/reply.md' '<state>/comment.md'
```

Alone, the call ends with the report. In the chain control goes back to `/forge:develop`.
