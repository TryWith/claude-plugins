# Step 1: Start the watch

Goal: the limits are known and checked, the state files are ready, the earlier report (if
there is one) has been read, and the user has been told what is watched. Nothing here changes
the PR.

`<owner>/<repo>`, `<n>`, `<run>` and `<state>` (`<run>/watch`) are those of Step 0 of
`SKILL.md`. A "stop" in this file ends as "How a stop ends" in `SKILL.md` says.

## 1.1 The limits and the counters

Two numbers can be set from the session's environment:

- `FORGE_MAX_WATCH_ITER`: the most checks one call makes. The default is 24, about 2 hours
  at 5 minutes.
- `FORGE_STUCK_THRESHOLD`: the number of checks in a row that a check may stay pending before
  it is called stuck. The default is 6, about 30 minutes.

Only a positive integer is taken. A value that is not one is replaced by the default and
said out loud: silence would read as the variable being ignored. Two tests do it, and they
fail in different ways if one is missing. `case` rejects a value with a non-digit in it,
which would make every later `[ ... -gt ... ]` fail with an error: a failed comparison is not
true, so the cap would never fire and the loop would run without end (and a stuck check would
never be reported). `-gt 0` rejects zero, which would make the cap fire at the first check,
or stuck detection never fire (the streak starts at 1), and also an integer too large for `[`
to read. Do not fold the zero test into the `case` as a `0*` arm: `[` reads base 10, so
`010` is a working 10, and a `0*` arm would reject it and still miss `00`.

```bash
MAX_WATCH_ITER="${FORGE_MAX_WATCH_ITER:-24}"
case "$MAX_WATCH_ITER" in *[!0-9]*) MAX_WATCH_ITER=24 ;; esac
[ "$MAX_WATCH_ITER" -gt 0 ] 2>/dev/null || MAX_WATCH_ITER=24
[ -z "${FORGE_MAX_WATCH_ITER:-}" ] \
  || [ "$FORGE_MAX_WATCH_ITER" = "$MAX_WATCH_ITER" ] \
  || echo "FORGE_MAX_WATCH_ITER='${FORGE_MAX_WATCH_ITER}' is not a positive integer: using $MAX_WATCH_ITER" >&2

STUCK_THRESHOLD="${FORGE_STUCK_THRESHOLD:-6}"
case "$STUCK_THRESHOLD" in *[!0-9]*) STUCK_THRESHOLD=6 ;; esac
[ "$STUCK_THRESHOLD" -gt 0 ] 2>/dev/null || STUCK_THRESHOLD=6
[ -z "${FORGE_STUCK_THRESHOLD:-}" ] \
  || [ "$FORGE_STUCK_THRESHOLD" = "$STUCK_THRESHOLD" ] \
  || echo "FORGE_STUCK_THRESHOLD='${FORGE_STUCK_THRESHOLD}' is not a positive integer: using $STUCK_THRESHOLD" >&2

echo "MAX_WATCH_ITER=$MAX_WATCH_ITER STUCK_THRESHOLD=$STUCK_THRESHOLD"
```

Read the last line of the output. If a warning was printed, tell the user in the
conversation's language, with the variable name as it is.

Four numbers are **values you carry in the conversation**, not shell state: `MAX_WATCH_ITER`
and `STUCK_THRESHOLD` (as printed), `WATCH_ITER` (0) and `CONSECUTIVE_CLEAR` (0). Every block
is its own shell, so a plain variable would start again from nothing at each check:
`WATCH_ITER` would stay at 1 and `CONSECUTIVE_CLEAR` would never reach 2. Write the current
numbers into each later command literally. After each check they are also written to
`<state>/loop.txt` (2.5), so that a conversation that was summarised in the middle of the
loop can read them again.

## 1.2 The state files

```bash
mkdir -p '<state>'
: > '<state>/streak.tsv'
: > '<state>/notified.txt'
: > '<state>/attempts.tsv'
printf 'aborted\n' > '<state>/result.txt'
printf 'iter=0 clear=0\n' > '<state>/loop.txt'
touch '<state>/asked.tsv'
```

`asked.tsv` and `last-report.md` are not emptied: they say what an earlier call already asked
and reported. Every other file starts empty.

`result.txt` starts as `aborted`, so that any abnormal end (the cap, an error, the session
killed) produces an honest report and never a false success. `success` is written only by
3.1. Both words are machine keys: Step 5 reads the file back and tests it against those two
literals, so they stay in English whatever language the report is in.

## 1.3 The earlier report, and the first words

If `<state>/last-report.md` exists, read it now (the keys are in 5.5 of
`references/5-finish.md`). It is the report of an earlier call on this PR, a time-out or a
re-arm, and it is the "last report" of the G12 rule: the first words of this call and the
report of Step 5 say only what changed since it (what is new, what cleared, and in one line
what is the same). With no such file this is the first report, and it says everything.

Then tell the user, in the conversation's language and in your own words: the PR number, its
title and branch, that it is checked every 5 minutes, that it ends after 2 clear checks in a
row, the cap (`MAX_WATCH_ITER` checks, with the time it makes), and whether it is **alone** or
**in the chain** (in the chain: that what waits on a person goes to `gate.md` and is not
waited for, and that `/forge:verify` runs after each push).

Go to Step 2.
