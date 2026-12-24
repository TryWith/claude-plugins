# Step 5: Finish

Goal: say what is true of the PR now, tie "verified" to its head, and put the state away. This step is
reached when the loop ends (two clear checks, or the cap) and from every stop ("How a stop ends" in
`SKILL.md`).

`<owner>/<repo>`, `<n>`, `<run>` and `<state>` are as in Step 0. Step 5 never marks the PR
ready, never merges and never runs `/forge:verify`.

The **outcome** of this call is one of: `success` (two clear checks), `aborted` (the cap was reached) or
`stopped` (a stop ended the call; say what stopped). Read the file back and test it against the literals
`success` and `aborted`; a missing file counts as `aborted`:

```bash
WATCH_RESULT="$(cat '<state>/result.txt' 2>/dev/null || echo aborted)"
echo "result.txt: $WATCH_RESULT"
```

## 5.1 The evidence check

Once in this step:

1. **The two commits.** In the chain run `<guard> check-head --run '<run>'` and read
   `evidenceSha`, `prHeadSha` and `localHead` from the JSON on stdout. Alone (the guard cannot read the
   PR head without `active`), or with no JSON or a `null` `prHeadSha`: read the PR head yourself (the
   `gh pr view` command of 2.1 in `references/2-check.md`) and `evidenceSha` from
   `<run>/evidence/latest` with the Read tool (no `<run>` or no file: there is none).
2. **Compare them yourself**, not by the guard's `status` or its exit code. The head is `verified` only
   when `prHeadSha` and `evidenceSha` are both 40-hex SHAs and equal (case does not matter), **and**
   `<run>/evidence/<evidenceSha>/result.json` exists.
3. **Read the status.** When it is verified, read `status` and `unverified` in that
   `result.json` (`success`, `pending` or `failure`).

"Ready to merge" also needs a CI that ran: when CI has not run (2.2 in `references/2-check.md`), say that
instead, whatever the table allows.

| What you find | What you may say |
|---|---|
| verified, `status` `success` | alone: that forge verified this commit (give its first 7 characters) and, if CI and the threads are clear, that it is ready to merge; in the chain: the same facts without those words, because the gate comes next |
| verified, `status` `pending` or `failure` | the status and its count (`unverified`, or what failed). Not "ready" |
| not verified: no record (no `<run>`, no `evidence/latest`, no `result.json`) | alone: forge did not verify this PR. In the chain: `/forge:verify` has not run on it |
| not verified: `evidenceSha` is another commit | "the PR head is `<first 7 of prHeadSha>`, forge verified `<first 7 of evidenceSha>`". In the chain `/forge:develop` runs `/forge:verify` again; do not write it to `gate.md` |

Also compare `localHead` (or `git rev-parse HEAD`) with `prHeadSha`. They differ when a person
pushed since the last check, or when a push of yours was refused: say so, and do not say "done"
as if they were the same.

## 5.2 The `gate.md` lines (in the chain)

Read `<run>/gate.md`. Replace the lines that end `-- watch: ...` with the ones that are true
now, and touch no other skill's line:

- **Keep** a `[decide]` or `[follow-up]` line: it stays true until a person handles it.
- **Keep** a `[blocked]` line only while its cause still holds (the push is still refused,
  nothing has verified the pushed commit yet).
- **Rewrite every `[waiting]` line** from what the last check read: the blocked checks
  (`<state>/blocked.json`), the parked checks (`parked` in `<state>/ci.json`, with the reason you wrote
  when you parked them), the reviews not yet given, the standing reviews, and the asked threads and
  reviews. A condition that has cleared loses its line; a new one gets a line. If the loop ended on a
  stop before it read anything, keep the `[waiting]` lines that are there.
- **CI has not run** (every check was skipped, 2.2): one `[unverified]` line, `watch: PR
  #<n> CI`: that no CI check ran on `<sha7>`, how many were skipped, why (a draft, a path filter, or not known),
  and what starts it. Remove the line when that is no longer so.
- **Add** this call's `[blocked]` line for what stopped it, and, for the cap, the `[decide]`
  line of the table in `SKILL.md` (`watch: Step 2`).

Do not add a line whose text and `<where to look>` are already there. Write the file with the
file tools. Alone there is no `gate.md` to write: the same facts go in the report.

## 5.3 The notification (alone only)

Branch on the outcome, and write the title and body in the conversation's language (the example is
English). `<the clause of 5.1>` is "Verified by forge." when the head is verified, and otherwise "Not
verified by forge."; only when it is verified with `success` may the success body say it is ready to
merge. When CI has not run, the success body begins "Reviews are clear; CI has not run." and says nothing of
ready. Where there is no `osascript` the report carries the message:

```bash
if [ "<WATCH_RESULT>" = "success" ]; then
  command -v osascript >/dev/null 2>&1 && osascript -e "display notification \"All CI checks and reviews are clear. <the clause of 5.1>\" with title \"Forge: PR #<n> complete\" sound name \"Glass\""
else
  command -v osascript >/dev/null 2>&1 && osascript -e "display notification \"The watch ended before settling, and items remain. Inspect the PR.\" with title \"Forge: PR #<n> needs attention\" sound name \"Basso\""
fi
```

`<WATCH_RESULT>` is the outcome (`stopped` takes the second branch). Put no name from GitHub in these
strings: it could break out of the AppleScript literal.

## 5.4 The report

In the conversation's language, with the emoji and the table headings readable. Say only what changed
since the last report (`<state>/last-report.md`, read in 1.3), in this order: what is new, what
cleared, and in one line what is the same. With no earlier report say everything.

Always say: the PR number, title and address; the outcome; how many checks were made (and the
cap) and over how long (the times come from `date`); how many fix commits and pushes this call
made (count `git log '<START_HEAD>..HEAD' --oneline`, with `START_HEAD` of 2.1); how many threads were
replied to, how many resolved, and how many asked a question; the answer of 5.1 in words; every path
left out of a commit; what stopped the call, if it stopped; and the limits of what you read (the
review-thread query read the first 100 of `<total>` threads; a PR with no CI checks has nothing to wait
for).

**Success** (two clear checks). Write "All pass" only when no check was blocked, stuck,
parked or skipped. When CI has not run, the first line reads "Review threads are clear; CI has not run" with ⚠️
in place of ✅. Otherwise the report reads "clear except for ...", and names each one: the check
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
| CI checks          | ✅ <P> passed, <K> skipped; or ⚠️ CI has not run: <K> skipped (<why>); or: pass except <check> (waiting for approval), <check> (stuck <minutes> min), <check> (parked: <why>) |
| Review threads     | ✅ 0 open to act on (<A> asked a question and wait for a person: <path:line, ...>) |
| Changes Requested  | ✅ none active (<S> standing and wait for the reviewer: <logins>) |
| Verified by forge  | <the answer of 5.1: yes, `<sha7>`, status `<status>`; or no, and why> |
```

Then one closing line that depends on the answer of 5.1:

- CI has not run: that, and what starts it (marking the draft ready, if the workflow lists `ready_for_review`); then the line below without
  "ready to merge".
- verified, `status` `success`, **alone**: "🎉 Ready to merge." (a person merges)
- verified, `status` `success`, **in the chain**: that CI and the threads are clear and the head
  is verified, that what waits on a person is on `gate.md` (how many lines, by tag), and that
  control goes back to `/forge:develop`, whose gate comes next. No "ready to merge".
- verified, `status` `pending` or `failure`: the status and what it counts. Not "ready".
- not verified: alone, "forge did not verify this commit: `/forge:verify` checks every screen and
  state against its target and marks the draft ready when it succeeds"; and, if this call pushed
  fixes, that nothing verified them. In the chain, that the head `<sha7>` is not the commit
  verify checked (or that verify did not run, and why), and that `/forge:develop` runs
  `/forge:verify` again.

Alone, nothing is parked and the asked and standing counts are not shown.

**Aborted or stopped**:

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⛔ The watch ended before the PR settled: open items remain
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📋 PR #<number>: <title>
🔗 <URL>

| Item               | State |
|--------------------|-------|
| CI checks          | <the failing, pending, waiting-for-approval and parked check names; if none, <P> passed and <K> skipped, or that CI has not run> |
| Review threads     | <N> open |
| Changes Requested  | <the reviewers with an active one; "none"> |
| Verified by forge  | <the answer of 5.1> |

⚠️ <for the cap: the loop reached MAX_WATCH_ITER checks without settling. For a stop: what
   stopped it.> Do not trust this PR without a manual look.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

After the cap the numbers of the last check are one interval old. **Fill the State column by reading
again**: run the blocks of 2.2 to 2.4 (read-only; they also refresh `<state>/blocked.json` and
`<state>/ci.json`). Name the checks that wait for approval: from the cap alone they look like a hung CI.

## 5.5 Put the state away

Write to `<state>/last-report.md` what this report said. Use the file tools; one key and its value on
each line, in this order (this skill reads the keys on its next call: they stay in English):

```
time: <from date>
head: <the 40-hex PR head>
outcome: <success | aborted | stopped>
checks: <number of checks this call made>
ci: passed=<n>; skipped=<n>; failing=<names, or none>; pending=<names, or none>; waiting=<names, or none>
threads: open=<n>; asked=<n>
reviews: active=<logins, or none>; standing=<logins, or none>
pushes: <number of pushes this call made>
gate: <number of lines of this skill in gate.md, or alone>
verified: <yes <sha7> <status> | no <reason>>
```

Then remove what only this call needed. `asked.tsv` and `last-report.md` stay for a later call:

```bash
rm -f '<state>/streak.tsv' '<state>/streak.new' '<state>/notified.txt' '<state>/result.txt' '<state>/loop.txt' '<state>/blocked.json' '<state>/attempts.tsv' '<state>/status-before.txt' '<state>/status-before.sorted' '<state>/status-after.txt' '<state>/paths.txt' '<state>/paths.sorted' '<state>/add-paths.txt' '<state>/staged.txt' '<state>/committed.txt' '<state>/message.txt' '<state>/ci.json' '<state>/parked.tsv' '<state>/reply.md' '<state>/comment.md'
```

Alone, the call ends with the report. In the chain control goes back to `/forge:develop`.
