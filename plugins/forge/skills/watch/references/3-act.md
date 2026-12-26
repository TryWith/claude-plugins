# Step 3: Act on the check

Goal: do what the verdict of 2.5 says, move the counters, and end the check. In the chain do the first
part of 3.1 in every check. Every check ends with 3.6.

`<owner>/<repo>`, `<n>`, `<run>`, `<state>` and `<head>` are as in Step 2.

## 3.1 Whatever waits on a person

**In the chain, in every check, whatever the verdict.** Never wait for a person and never ask; send no
desktop notification. Make sure each of these that is true now has its `[waiting]` line in
`<run>/gate.md` (the table in `SKILL.md`, "`gate.md`"): the blocked and the parked checks of 2.2
(`<state>/ci.json`), the reviews not yet given, a `decision` of `UNKNOWN`, and the standing "changes requested" reviews of 2.4, and
the asked threads and reviews of 2.3 and 2.4. Read `gate.md` first and add, with the file tools, only a
line that is not there yet (same text and same `<where to look>`). None of these counts as a problem.
Then do the branch of the verdict (3.2 to 3.4).

**Alone, in the 🔔 branch.** Tell the user in the conversation which checks wait (the name, the state,
the link: the block prints them) and send one desktop notification, again only when the set of waiting
checks changes. Then hold exactly like pending (3.3): leave `CONSECUTIVE_CLEAR` as it is.

Only a number and the PR number go into the AppleScript string, never a name (a quote in it would break
out). Write the notification title and body in the conversation's language, with the emoji and the PR
number as they are. Where there is no `osascript` the conversation carries the message:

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

Add 1 to `CONSECUTIVE_CLEAR`. Say "clear `<k>`/2" with the time from `date`, that CI has not run when that
is so (2.2), and, in the chain, what it is clear except for.

| `CONSECUTIVE_CLEAR` | Action |
|---|---|
| 1 | keep looping: 3.6, then back to 2.1 |
| 2 | **leave the loop**: record the outcome, then Step 5 |

```bash
printf 'success\n' > '<state>/result.txt'
```

## 3.3 ⏳ Pending, and a stuck check

CI is still running, and threads and reviews are clear. Leave `CONSECUTIVE_CLEAR` as it is: neither add
to it nor reset it. Say "CI still running, holding at `<k>`/2".

The block keeps each pending check's streak and calls out a check once, when it reaches
`STUCK_THRESHOLD`. `<STUCK_THRESHOLD>` is the number from Step 1, written in; `<PARK>` is `1` in the
chain and `0` alone.

```bash
PENDING_NOW="$(jq -r '.pending[]' '<state>/ci.json')"
: > '<state>/streak.new'
while IFS= read -r name; do
  [ -z "$name" ] && continue
  prev="$(NAME="$name" awk -F'\t' '$2 == ENVIRON["NAME"] { print $1; exit }' '<state>/streak.tsv')"
  count=$(( ${prev:-0} + 1 ))
  printf '%s\t%s\n' "$count" "$name" >> '<state>/streak.new'
  if [ "$count" -eq <STUCK_THRESHOLD> ]; then
    printf 'STUCK\t%s\t%s\n' "$name" "$(( <STUCK_THRESHOLD> * 5 ))"
    if [ '<PARK>' = 1 ]; then printf '%s\tcheck:%s\n' '<head>' "$name" >> '<state>/parked.tsv'; fi
  fi
done <<< "$PENDING_NOW"
mv '<state>/streak.new' '<state>/streak.tsv'
```

A line `STUCK`, the name and the minutes means that check has stayed pending for
`<STUCK_THRESHOLD>` checks, about that many minutes. Tell the user, and say "possibly stuck:
inspect it".

- **Alone**: also send one desktop notification (only the number of minutes, never the name, as in
  3.1: "A CI check has been pending about `<minutes>` minutes and may be stuck; see the terminal for
  which"). The check stays pending, and the loop holds.
- **In the chain**: the block has **parked** it for this commit. Write its `[waiting]` line (the check
  and how long) and send no notification. From the next check it no longer holds the loop, and the
  report says "clear except the stuck check `<name>`".

Then go to 3.6.

## 3.4 ❌ Problems found

Set `CONSECUTIVE_CLEAR` to 0 and say that problems were found and that the counter was reset,
with the time from `date`. Only what counts in this check (2.5) resets it.

Then do Step 4 (`references/4-fix.md`) for the failing checks, the open threads and the active reviews
that count. When Step 4 comes back, go to 3.5 if it pushed, and to 3.6 if it did not.

## 3.5 After a push

- **In the chain**: run `/forge:verify` on the pushed commit, once, **before the next check**,
  with the Skill tool and the PR number `<n>` as its argument. Do not judge its result: the gate reads
  it. When it comes back:
  1. Write the stage again, because verify wrote its own:

     ```bash
     printf 'watch\n' > '<run>/stage'
     ```

  2. The next check starts at once, with no 5-minute wait (2.1).
  3. If `/forge:verify` could not be started (the call was refused, the skill was not found),
     write a `[blocked]` line (`watch: Step 3`: nothing verified the pushed commit `<first 7
     characters of the head>`), and go on watching.
- **Alone**: do not run `/forge:verify`. Wait 30 seconds so that CI starts, and say in the report that
  the pushed commit was not verified by forge, and that `/forge:verify` does that:

  ```bash
  sleep 30
  ```

## 3.6 End of the check

Write the counters down: the two numbers as they are now (digits), the head the call started at, the
head this check read (both 40 hex) and whether Step 4 pushed in this check (`<PUSHED>` is `1` or `0`):

```bash
printf 'iter=<WATCH_ITER> clear=<CONSECUTIVE_CLEAR> start=<START_HEAD> head=<head> pushed=<PUSHED>\n' > '<state>/loop.txt'
```

Then go back to 2.1 for the next check. (After 3.2 has left the loop, go to Step 5 instead.)
