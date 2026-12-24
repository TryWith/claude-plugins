# When the head check does not pass

The table of "The head check" in `SKILL.md` sends you here.

## Changed tree

Once for each commit this call verifies. Do not revert, stash or reset the files:
they may be someone's work, and the stash is shared. Add to `<run>/verify.md` a line `tree: changed`
and one line `tree path: <path>` for each path, and write a `[decide]` line (`verify: tree`: the
paths, and the check that most likely rewrote them). Then try nothing more, and settle the results by
"After a changed tree" in 4.2 (`references/4-evidence.md`): at 2.4 (the usual case) do not start
Step 3, go to 4.2; at 4.3, 4.6 or Step 5 rewrite `result.json` as it says. Later head checks for this
commit skip the clean-tree test; the commit tests still apply.

## Restart

Nothing more goes to GitHub for `<sha>` (what is already there is not undone), and the
word "verified" is not said. In `<run>/verify.md` change the `restarts` line to one more, and remove
every line that starts with `tree`; keep every other line. At 3 or more, stop: write a `[blocked]`
line (`verify: Step <n>`: the PR head moved while verifying, `<k>` times, then exactly which of the
status, the PR section and the ready mark this call had written for `<sha>`, or that it had written
nothing), do 4.7 and report. Otherwise (two restarts at most) go back to Step 1 with the new head:
check everything again and carry over no result. The evidence of the old SHA stays.
