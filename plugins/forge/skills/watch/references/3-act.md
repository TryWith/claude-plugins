# Step 3: Act on the check

Goal: do what the verdict of 2.5 says, move the counters, and end the check. The branches are:
whatever waits on a person (3.1), clear (3.2), pending (3.3), problems (3.4). A push is
followed by 3.5. Every check ends with 3.6.

`<owner>/<repo>`, `<n>`, `<run>`, `<state>` and `<head>` are as in Step 2. A "stop" in this
file ends as "How a stop ends" in `SKILL.md` says.

## 3.1 Whatever waits on a person

Some things never clear on their own and have nothing to fix: a CI run held at an approval
gate, an environment rule waiting for a reviewer, a review that nobody has given, a "changes
requested" review that its author has not looked at again, a question you asked in a thread. A
watch that waits for them silently burns its checks to the cap. What this skill does with them
depends on where it runs.

**In the chain, in every check, whatever the verdict.** Never wait for them and never ask.
Make sure each one that is true now has its `[waiting]` line in `<run>/gate.md` (the table in
`SKILL.md`, "`gate.md`"): the blocked checks of 2.2 (read `<state>/blocked.json`), the stuck
checks of 3.3, the reviews not yet given and the standing "changes requested" reviews of 2.4,
and the asked threads and reviews of 2.3 and 2.4. Read `gate.md` first and add, with the file
tools, only a line that is not there yet (same text and same `<where to look>`). Put the
reason in your own words, on one line. None of these is counted as a problem, so they do not
stop the loop from reaching two clear checks. There is no desktop notification in the chain:
`/forge:develop` tells the person at the gate.

**Alone, in the 🔔 branch.** There is no gate to write to, and a person must be told once.
Tell the user in the conversation which checks wait (the name, the state, the link) and send
one desktop notification, again only when the set of waiting checks changes, so that a long
wait does not fire every 5 minutes. Then hold exactly like pending (3.3): leave
`CONSECUTIVE_CLEAR` as it is. When the person approves, the check resumes and the loop ends
by itself on a later check.

The names stay out of the notification text: only a number and the PR number go into the
AppleScript string, so that a job named with a quote cannot break it. The block prints data,
and you say the lines to the user in your reply. Write the notification title and body in the
conversation's language, with the emoji and the PR number as they are. It does nothing where
there is no `osascript` (the terminal and the conversation carry the message then):

```bash
BLOCKED_NAMES="$(jq -r '[.[].name] | sort | join(" ")' '<state>/blocked.json')"
PREV_NOTIFIED="$(cat '<state>/notified.txt' 2>/dev/null)"
if [ -n "$BLOCKED_NAMES" ] && [ "$BLOCKED_NAMES" != "$PREV_NOTIFIED" ]; then
  BLOCKED_COUNT="$(jq 'length' '<state>/blocked.json')"
  jq -r '.[] | "\(.name)\t\(.conclusion // .status)\t\(.link)"' '<state>/blocked.json'
  command -v osascript >/dev/null 2>&1 && osascript -e "display notification \"$BLOCKED_COUNT CI check(s) awaiting your approval. See the terminal for which; they will not proceed without you.\" with title \"Forge: PR #<n> needs approval\" sound name \"Funk\""
  jq -r '[.[].name] | sort | join(" ")' '<state>/blocked.json' > '<state>/notified.txt'
fi
```

Then go to 3.6.

## 3.2 ✅ Clear

Nothing is failing, no thread or review needs you, and nothing is still running (what waits on
a person is not part of this, 2.5). Add 1 to `CONSECUTIVE_CLEAR`. Say "clear `<k>`/2" with
the time from `date`, and, in the chain, what it is clear except for.

| `CONSECUTIVE_CLEAR` | Action |
|---|---|
| 1 | keep looping: 3.6, then back to 2.1 |
| 2 | **leave the loop**: record the outcome, then Step 5 |

The outcome is written so that Step 5 reads it back (`success` is a machine key; keep it in
English):

```bash
printf 'success\n' > '<state>/result.txt'
```

## 3.3 ⏳ Pending, and a stuck check

CI is still running, and threads and reviews are clear. The check says nothing either way: do
not touch `CONSECUTIVE_CLEAR`. Adding to it would claim success on evidence that has not come
in, and resetting it would throw away a streak just because CI has not finished. Say "CI
still running, holding at `<k>`/2".

A plain `pending` cannot tell a check that is moving from one that is hung or waits on
something the loop cannot see, so each pending check's streak is kept, and a check that
reaches `STUCK_THRESHOLD` is called out once, exactly when it crosses. A check that waits for a
person's approval is not in the streaks: it is already known to wait, and it was taken out in 2.2
(`<state>/blocked.json`). The streaks are in
`<state>/streak.tsv`, one `<count>`, a tab, `<name>` per line (the name is the whole second
field, so spaces and brackets survive). Each pass writes the file again from the checks that are
still pending, so a check that cleared drops out and its streak starts again. The name goes
through `ENVIRON`, because `awk -v` would read a backslash in it as an escape.
`<STUCK_THRESHOLD>` is the number from Step 1, written in.

```bash
PENDING_NOW="$(gh pr checks <n> -R '<owner>/<repo>' --json name,bucket \
  | jq -r --slurpfile blocked '<state>/blocked.json' '
      ($blocked[0] | map(.name)) as $b
      | [.[] | select(.bucket == "pending") | select(.name as $n | ($b | index($n)) | not) | .name]
      | unique | .[]')"
: > '<state>/streak.new'
while IFS= read -r name; do
  [ -z "$name" ] && continue
  prev="$(NAME="$name" awk -F'\t' '$2 == ENVIRON["NAME"] { print $1; exit }' '<state>/streak.tsv')"
  count=$(( ${prev:-0} + 1 ))
  printf '%s\t%s\n' "$count" "$name" >> '<state>/streak.new'
  if [ "$count" -eq <STUCK_THRESHOLD> ]; then
    printf 'STUCK\t%s\t%s\n' "$name" "$(( <STUCK_THRESHOLD> * 5 ))"
  fi
done <<< "$PENDING_NOW"
mv '<state>/streak.new' '<state>/streak.tsv'
```

A line `STUCK`, the name and the minutes means that check has stayed pending for
`<STUCK_THRESHOLD>` checks, about that many minutes. Tell the user, and say "possibly stuck:
inspect it". Alone, also send one desktop notification (the text carries only the number of
minutes, never the name, as in 3.1: "A CI check has been pending about `<minutes>` minutes and
may be stuck; see the terminal for which"). In the chain, write a `[waiting]` line for it
(3.1) and send no notification. Then go to 3.6.

## 3.4 ❌ Problems found

Set `CONSECUTIVE_CLEAR` to 0 and say that problems were found and that the counter was reset,
with the time from `date`. Then do Step 4 (`references/4-fix.md`) for everything that is
actionable in this check: the failing checks, the open threads and the active reviews that
count. When Step 4 comes back, go to 3.5 if it pushed, and to 3.6 if it did not.

## 3.5 After a push

A push has made the PR head a commit that nothing has checked.

- **In the chain**: run `/forge:verify` on the pushed commit, once, **before the next check**,
  with the Skill tool and the PR number `<n>` as its argument. It takes the PR's newest commit
  as its reference by itself, runs the checks and the screens, sets `forge/verify` and, only on
  `success`, marks the PR ready; this skill does none of that and never judges its result: the
  gate reads it. One run after the last push of a check, not one after each push: a run after
  each would check commits that the next fix replaces. Step 4 pushes once per check, so this is
  one run. When it comes back:
  1. Write the stage again, because verify wrote its own:

     ```bash
     printf 'watch\n' > '<run>/stage'
     ```

  2. The next check starts at once, with no 5-minute wait (2.1): the run took the time that
     the wait is for.
  3. If `/forge:verify` could not be started (the call was refused, the skill was not found),
     write a `[blocked]` line (`watch: Step 3`: nothing verified the pushed commit `<first 7
     characters of the head>`), and go on watching. The evidence check at the end will say
     that the head is not verified.
- **Alone**: nothing verifies the commit, and this skill does not run `/forge:verify` (that
  is for the forge chain). Wait 30 seconds so that CI starts, and say in the report that the
  pushed commit was not verified by forge, and that `/forge:verify` does that:

  ```bash
  sleep 30
  ```

## 3.6 End of the check

Write the counters down, with the two numbers as they are now (digits) and the head the call
started at (40 hex), so that a conversation that was summarised in the middle of the loop can
read them again:

```bash
printf 'iter=<WATCH_ITER> clear=<CONSECUTIVE_CLEAR> start=<START_HEAD>\n' > '<state>/loop.txt'
```

Then go back to 2.1 for the next check. (After 3.2 has left the loop, go to Step 5 instead.)

## 3.7 CI completion polling (a helper)

If CI stays pending for a long time, poll for it to end instead of waiting a full interval.
Key off `bucket`, as 2.2 does, so that the states 2.2 treats as pending (`QUEUED`, `WAITING`,
`REQUESTED`, `STALE`, `EXPECTED`) are honoured here too: a different filter would end the
poll while 2.2 still sees pending, and waste a whole interval. It is bounded to fit the Bash
tool's longest timeout (600000 ms, which you give this command), about 7 minutes:

```bash
for i in $(seq 1 40); do
  PENDING="$(gh pr checks <n> -R '<owner>/<repo>' --json bucket --jq '[.[] | select(.bucket == "pending")] | length')"
  [ "${PENDING:-1}" -eq 0 ] && break
  sleep 10
done
```

## 3.8 Example timelines

Alone, a pass with a hold for pending CI, then an approval gate:

```
00:00  Watch start (first check)
00:00  ❌ CI failure -> fix -> push -> counter = 0
05:00  ⏳ CI still running, nothing else open -> counter stays 0
10:00  ✅ clear -> counter = 1
15:00  ❌ a review comment -> fix, push, reply, resolve -> counter = 0
20:00  🔔 a workflow waits for "Approve and run" -> one notification, hold
25:00  🔔 the same set -> no new notification, hold
...    (the person approves on GitHub)
40:00  ⏳ CI now running -> hold
45:00  ✅ clear -> counter = 1
50:00  ✅ clear -> counter = 2 -> success, Step 5
```

In the chain, a push and a person who has not looked yet:

```
00:00  Watch start, stage = watch
00:00  ❌ a failing check -> fix -> commit by name -> push -> /forge:verify
12:00  ✅ clear except: review requested from a person (a [waiting] line) -> counter = 1
17:00  ✅ clear except the same -> counter = 2 -> success, Step 5, back to /forge:develop
```

And an abort, in either:

```
00:00  Watch start
00:00  ❌ a persistent CI failure -> fix -> push -> counter = 0
...
2:00:00  ⛔ MAX_WATCH_ITER reached -> leave the loop -> Step 5 (outcome: aborted)
```
