# Step 1: Start the watch

Goal: the limits are checked, the state files are ready, the earlier report has been read, and the
user has been told what is watched. Nothing here changes the PR.

`<owner>/<repo>`, `<n>`, `<run>` and `<state>` (`<run>/watch`) are those of Step 0 (`0-setup.md`).

## 1.1 The limits and the counters

Two numbers can be set from the session's environment:

- `FORGE_MAX_WATCH_ITER`: the most checks one call makes. The default is 24, about 2 hours
  at 5 minutes.
- `FORGE_STUCK_THRESHOLD`: the number of checks in a row that a check may stay pending before
  it is called stuck. The default is 6, about 30 minutes.

Only a positive integer is taken (in base 10: `010` is 10); anything else is replaced by the default:

```bash
MAX_WATCH_ITER=24
RAW="${FORGE_MAX_WATCH_ITER:-24}"
case "$RAW" in *[!0-9]*) RAW=bad ;; esac
if [ "$RAW" != bad ] && [ "$RAW" -gt 0 ] 2>/dev/null; then
  MAX_WATCH_ITER=$((10#$RAW))
else
  echo "FORGE_MAX_WATCH_ITER='${FORGE_MAX_WATCH_ITER}' is not a positive integer: using 24" >&2
fi

STUCK_THRESHOLD=6
RAW="${FORGE_STUCK_THRESHOLD:-6}"
case "$RAW" in *[!0-9]*) RAW=bad ;; esac
if [ "$RAW" != bad ] && [ "$RAW" -gt 0 ] 2>/dev/null; then
  STUCK_THRESHOLD=$((10#$RAW))
else
  echo "FORGE_STUCK_THRESHOLD='${FORGE_STUCK_THRESHOLD}' is not a positive integer: using 6" >&2
fi

echo "MAX_WATCH_ITER=$MAX_WATCH_ITER STUCK_THRESHOLD=$STUCK_THRESHOLD"
```

Read the last line of the output. If a warning was printed, tell the user in the
conversation's language, with the variable name as it is.

Four numbers are **values you carry in the conversation**, not shell state (every block is its own
shell): `MAX_WATCH_ITER` and `STUCK_THRESHOLD` (as printed), `WATCH_ITER` (0) and `CONSECUTIVE_CLEAR`
(0). Write the current numbers into each later command literally. After a summarised conversation,
read the last two from `<state>/loop.txt` (3.6) and run the block above again for the limits.

## 1.2 The state files

```bash
mkdir -p '<state>'
: > '<state>/streak.tsv'
: > '<state>/notified.txt'
: > '<state>/attempts.tsv'
: > '<state>/parked.tsv'
printf 'aborted\n' > '<state>/result.txt'
printf 'iter=0 clear=0\n' > '<state>/loop.txt'
touch '<state>/asked.tsv'
```

`asked.tsv` and `last-report.md` are not emptied: an earlier call wrote them. `result.txt` starts as
`aborted`, so that any abnormal end is reported as one; only 3.2 writes `success`. Both words are
machine keys.

| File in `<state>` | Holds | Used by |
|---|---|---|
| `loop.txt` | `iter=<n> clear=<k> start=<the PR head the call started at> head=<the head this check read> pushed=<0 or 1>`, written after each check (3.6) | 2.1, 2.5, and a summarised conversation |
| `streak.tsv` | for each check that is pending, `<count>`, a tab, `<name>` | 3.3 |
| `blocked.json`, `ci.json` | the checks that wait for a person, and the line 2.2 printed (`fail`, `pending`, `parked`, `blocked`, `passed`, `skipped`, `total`) | 3.1, 3.3, 5.2 and 5.4 |
| `parked.tsv` | in the chain, one row for each parked check: the head, a tab, `check:<name>`. Only the rows of the current head apply | 2.2; written by 3.3 and 4.4 |
| `notified.txt` | the awaiting-approval set that was last notified (alone) | 3.1 |
| `result.txt` | `success` or `aborted` | Step 5 |
| `asked.tsv` | a thread or a review that was asked a question: `<id>`, a tab, `<id of your reply>` (`-` for a review), a tab, `<PR head then>` | 2.3, 2.4 and 4.3; `/forge:retro`, so the layout stays as written |
| `attempts.tsv` | in the chain, `<number of pushes made for it>`, a tab, `check:<name>`, `thread:<id>` or `review:<id>` | written by 4.6, read by 4.4 |
| `last-report.md` | the facts of the last report (5.5) | 1.3 of the next call |
| `status-before.txt`, `status-after.txt`, `paths.txt`, `add-paths.txt`, `message.txt`, `paths.sorted`, `staged.txt`, `committed.txt` | the work files of a fix commit | 4.5 |
| `reply.md`, `comment.md` | the body of a reply in a thread, and of a comment on the PR | 4.4, 4.6 |

## 1.3 The earlier report, and the first words

If `<state>/last-report.md` exists, read it now (the keys are in 5.5 of
`references/5-finish.md`). It is the "last report" of the G12 rule: the first words of this call and
the report of Step 5 say only what changed since it. With no such file this is the first report, and
it says everything.

Then tell the user, in the conversation's language and in your own words: the PR number, its
title and branch, that it is checked every 5 minutes, that it ends after 2 clear checks in a
row, the cap (`MAX_WATCH_ITER` checks, with the time it makes), and whether it is **alone** or
**in the chain** (in the chain: that what waits on a person goes to `gate.md` and is not
waited for, and that `/forge:verify` runs after each push).

Go to Step 2.
