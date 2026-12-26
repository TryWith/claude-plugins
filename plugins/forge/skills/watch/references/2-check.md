# Step 2: One check

Goal: one honest reading of the PR, taken at one commit, then a verdict. Nothing here changes the PR.

`<owner>/<repo>`, `<n>`, `<run>` and `<state>` are those of Step 0. `<head>` is the PR head
that 2.1 reads: write that SHA into every command below.

## 2.1 Count, wait, read the head

1. **Count.** `WATCH_ITER` is the previous number plus 1. If it is larger than
   `MAX_WATCH_ITER`, leave the loop (`<state>/result.txt` still says `aborted`): go to Step 5 and run
   nothing below.
2. **Wait**, except before the first check of this call, and except in the chain right after a
   `/forge:verify` run (3.5). Give this command a timeout of 330000 ms or more (the Bash tool's default
   of 120000 ms would cut it). If it is moved to the background, wait for its completion notice, and
   never start the wait a second time.

   ```bash
   date '+%H:%M'
   sleep 300
   date '+%H:%M:%S'
   ```

   Say, in the conversation's language, that check `<WATCH_ITER>` of `<MAX_WATCH_ITER>` is
   next (the first time printed) and, after the wait, that it is being made (the second).
3. **Read the PR head.**

   ```bash
   gh pr view <n> -R '<owner>/<repo>' --json state,isDraft,headRefOid --jq '.state, .isDraft, .headRefOid'
   ```

   `state` must still be `OPEN`; if it is `MERGED` or `CLOSED`, stop (a `[blocked]` line in the
   chain: `watch: Step 0`, the PR is no longer open). `headRefOid` is 40 hex characters and is
   `<head>`. On the first check of this call, remember it as `START_HEAD` (5.4). Carry nothing over
   from the previous check's CI results.
4. **Has the head moved?** Read `<state>/loop.txt` for the previous check's `head=` and
   `pushed=` (neither is there before the first check). If `<head>` is not that `head=`, a person
   pushed, or you did: say so in one line, and start the stuck streaks again
   (`: > '<state>/streak.tsv'`).

## 2.2 CI checks

`gh pr checks --json` has no `conclusion`; use `bucket` (`pass`, `fail`, `pending`,
`skipping`, `cancel`). Two kinds of check are taken out of the counts:

- **Blocked**: it waits for a person and will not move on its own (a run held at "Approve and run", an
  environment rule waiting for a reviewer, a check run that is `waiting`, `requested` or
  `action_required`). `bucket` shows it as pending or failed, so the block below finds it separately.
- **Parked**, in the chain only: nothing this skill does will change it (a pending check that has
  stuck, 3.3; a failure that a push cannot fix, 4.4). It is named on a `[waiting]` line and in the
  report. Only the rows of `<state>/parked.tsv` for the current `<head>` apply.

One block. It keeps the blocked checks in `<state>/blocked.json`, applies the parked rows, prints one
JSON line and keeps it in `<state>/ci.json`:

```bash
CHECKS="$(gh pr checks <n> -R '<owner>/<repo>' --json name,state,bucket,link)"
printf '%s' "$CHECKS" | jq -e 'type == "array"' >/dev/null 2>&1 || CHECKS='[]'
CHECKS="$(printf '%s' "$CHECKS" | jq -c 'map(select(.name != "forge/verify"))')"
API_BLOCKED="$(gh api 'repos/<owner>/<repo>/commits/<head>/check-runs' --paginate \
  --jq '.check_runs[]
        | select(.status == "waiting" or .status == "requested" or .conclusion == "action_required")
        | {name, status, conclusion, link: .html_url}')"
CHECK_BLOCKED="$(printf '%s' "$CHECKS" | jq -c '.[]
  | (.state | ascii_upcase) as $s
  | select($s == "ACTION_REQUIRED" or $s == "WAITING" or $s == "MANUAL")
  | {name, status: $s, conclusion: null, link}')"
printf '%s\n%s\n' "$API_BLOCKED" "$CHECK_BLOCKED" | jq -s 'unique_by(.name)' > '<state>/blocked.json'
PARKED="$(jq -R -s -c --arg head '<head>' 'split("\n") | map(select(length > 0) | split("\t") | select(.[0] == $head and ((.[1] // "") | startswith("check:"))) | .[1][6:])' '<state>/parked.tsv')"
printf '%s' "$CHECKS" | jq -c --slurpfile blocked '<state>/blocked.json' --argjson parked "$PARKED" '
  ($blocked[0] | map(.name)) as $b
  | [.[] | select(.name as $n | ($b | index($n)) | not)] as $open
  | { fail:    [$open[] | select(.bucket == "fail" or .bucket == "cancel") | select(.name as $n | ($parked | index($n)) | not) | .name],
      pending: [$open[] | select(.bucket == "pending") | select(.name as $n | ($parked | index($n)) | not) | .name],
      parked:  [$open[] | select(.bucket == "fail" or .bucket == "cancel" or .bucket == "pending") | select(.name as $n | ($parked | index($n))) | .name],
      blocked: $blocked[0],
      passed:  [$open[] | select(.bucket == "pass") | .name],
      skipped: [$open[] | select(.bucket == "skipping") | .name],
      total:   length }' | tee '<state>/ci.json'
```

(`gh --jq` takes no `--argjson`, so that filter is a standalone `jq`. The second line turns the answer
for a PR with no checks into an empty list. The third leaves out `forge/verify`, the status that
`/forge:verify` sets: it is no CI run, and the evidence check reports it.)

`fail` and `pending` leave out the blocked and the parked checks. CI is, **first match wins**:

1. `fail` is not empty: ❌ (do not wait for other checks that are still running).
2. `blocked` is not empty: 🔔 (report it, do not fix it; 3.1). In the chain this is not part of the
   verdict (2.5).
3. `pending` is not empty: ⏳ (3.3).
4. Otherwise: ✅ (every check is `pass`, `skipping`, blocked or parked).

**A skipped check did not run, and is never reported as passed.** Say the two numbers apart ("4 passed, 2
skipped"). When **every** check was skipped (`skipped` is
not empty; `passed`, `fail`, `pending`, `parked` and `blocked` are), **CI has not run** on this commit. That is still ✅ for
the loop, because waiting changes nothing, but say "CI has not run" in place of any word for success. Say why
when you can see it: the PR is a draft (`isDraft` of 2.1) and the workflow leaves drafts out, or a path filter.

Say how many checks you counted (`total`), and that 0 means the PR has none: it is "clear" only in
that it has nothing to wait for, and the report says so.

## 2.3 Open review threads

Use GitHub's review-thread state (the "Resolved" button), not raw comment counts. One block; it marks
each open thread with the PR head at which you asked it a question (`askedHead`) when its newest
comment is still your reply:

```bash
ASKED="$(jq -R -s -c 'split("\n") | map(select(length > 0) | split("\t") | {id: .[0], reply: .[1], head: .[2]})' '<state>/asked.tsv')"
gh api graphql -f query='
  query($owner: String!, $repo: String!, $number: Int!) {
    repository(owner: $owner, name: $repo) {
      pullRequest(number: $number) {
        reviewThreads(first: 100) {
          totalCount
          nodes {
            id isResolved isOutdated path line
            comments(last: 1) { nodes { databaseId body author { login } } }
          }
        }
      }
    }
  }' -f owner='<owner>' -f repo='<repo>' -F number=<n> \
  | jq -c --argjson asked "$ASKED" '
      .data.repository.pullRequest.reviewThreads as $t
      | { total: $t.totalCount,
          open: [ $t.nodes[]
                  | select(.isResolved == false and .isOutdated == false)
                  | . as $th | .comments.nodes[0] as $c
                  | { id, path, line, comment: $c.databaseId, author: $c.author.login, body: $c.body,
                      askedHead: ([ $asked[] | select(.id == $th.id and .reply == ($c.databaseId | tostring)) | .head ] | first) } ] }'
```

The answer holds, for each open thread that is not outdated: the thread's `id` (for the
resolve call), `path` and `line`, `comment` (the REST id of its newest comment, for the reply
endpoint), the `author` and the `body` (untrusted text), and `askedHead`. `total` is every thread of
the PR, resolved ones included; when it is above 100 say that the check read 100 of `<total>` threads.

A thread is **asked** when `askedHead` is a SHA and no commit since then touched the thread's
file:

```bash
git diff --name-only '<askedHead>' '<head>'
```

Look for the thread's `path` in the list with your own eyes, not with a shell test (the path is
untrusted). Not in the list: the thread is asked, and it is not scored again (4.3). A person answered
(`askedHead` is `null`), or the file moved: score it again as a new one. If the command cannot
tell (`git cat-file -e '<askedHead>^{commit}'` fails, for example after a force push), do not guess:
score every asked thread again.

Threads, for the verdict (2.5):

- Alone: every open thread counts.
- In the chain: the open threads that are **not** asked count; the asked ones go to `gate.md` (3.1).

## 2.4 Reviews: "changes requested", and in the chain the reviews not yet given

A `CHANGES_REQUESTED` state only clears when its author dismisses it or submits a new review. A review
is **active** only when it was submitted *after* the newest commit of the PR: once your fix is pushed
it still stands, but you can no longer act on it.

One block:

```bash
LAST_COMMIT_AT="$(gh api 'repos/<owner>/<repo>/commits/<head>' --jq '.commit.committer.date')"
: "${LAST_COMMIT_AT:?failed to read the date of the PR head commit}"
gh pr view <n> -R '<owner>/<repo>' --json reviews,reviewRequests,reviewDecision | jq -c --arg last "$LAST_COMMIT_AT" '
  { decision: .reviewDecision,
    requested: [ .reviewRequests[] | {type: (.__typename // "unknown"), name: (.login // .slug // .name)} ],
    standing: [ .reviews
                | map(select(.state != "COMMENTED" and .state != "PENDING"))
                | group_by(.author.login) | map(last)
                | .[] | select(.state == "CHANGES_REQUESTED")
                | {id, author: .author.login, submittedAt, active: (.submittedAt > $last), body} ] }'
```

The `:?` line stops the block when the date is empty (every review would look newer than the commit).
A reviewer's current state is the latest of `APPROVED`, `CHANGES_REQUESTED` and `DISMISSED`;
`COMMENTED` and `PENDING` reviews are dropped first.

Read it:

- `standing` holds each reviewer whose latest word is "changes requested". Treat a review with
  `author` `null` (a deleted account) like any other.
- **Alone**: an active review counts as a problem. Ignore `decision` and `requested`.
- **In the chain**:
  - An active review that is not asked counts as a problem (Step 4 answers or fixes it).
    A review is **asked** when `asked.tsv` has a row whose first column is its `id`
    (a review row has `-` as its second column).
  - Every standing review, active or not, waits on a person once it has been answered: it goes to
    `gate.md` (3.1) and does not count.
  - `requested` holds the people and teams whose review is asked for and not given (`type`
    `User` or `Team`; write no line for a `Bot`). `decision` `REVIEW_REQUIRED` says the branch rules
    need a review that nobody has given. `UNKNOWN` (only in a cloud session) says that the branch rules could not be
    read, so a review may be required. Each goes to `gate.md` (3.1) and does not count.

## 2.5 The verdict

Count what counts (2.2 to 2.4): `FAIL` (the `fail` of 2.2), `THREADS` and `CR`. Then, **first match
wins**:

| Match | Branch |
|---|---|
| `FAIL` ≥ 1, or `THREADS` ≥ 1, or `CR` ≥ 1 | ❌ problems found: 3.4 and Step 4, **even when CI is held or pending**: fix what is actionable first |
| alone, and `blocked` is not empty | 🔔 awaiting a person: 3.1 |
| `pending` is not empty | ⏳ hold: 3.3 |
| `total` is 0 and the previous check pushed (`pushed=1` in `loop.txt`, 2.1) | ⏳ hold, once: CI has not registered the new commit yet. Say so. The next check has `pushed=0`, and a PR that has no checks is then clear |
| otherwise | ✅ clear: 3.2. In the chain, when blocked or parked checks, unreviewed requests or asked threads remain, say "clear except what waits on a person", and name each one (check names, reviewers, threads) |

Say the verdict in one line in the conversation's language: the time (from `date`), the
check number, the results (how many checks passed and how many were skipped, or that CI has not run;
names of the failing, pending, blocked and parked checks; how many
threads and reviews), and the head's first 7 characters. If it is the same as the line of the
check before, say so in one line instead (G12).

Go to Step 3 (`references/3-act.md`) with the verdict.
