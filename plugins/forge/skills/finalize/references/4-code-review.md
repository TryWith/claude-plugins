# Step 3: Code-review auto-fix loop

Goal: run the built-in `/code-review --fix` until a run reports no findings and leaves the tree as it found it;
commit each batch of fixes, without pushing; give every finding the review skipped one written outcome. It
reviews what the branch adds to `origin/<default>`; there may be no PR yet. When Step 5 fixes a defect, the call
comes back here, from 3.1.

- **Always pass `--fix`.** Plain `/code-review` only reports, and the loop would have nothing to converge on.
- Call the **built-in** `code-review`, never the plugin skill `code-review:code-review`: that one posts a comment
  on the PR and never touches the working tree.
- **Whether Claude may start this review is decided at runtime: attempt it, never predict it**, and never branch on
  the Claude Code version. A refusal is a deliberate guard: use the fallback of 3.2, not the plugin and not
  `claude -p "/code-review --fix"` from Bash.

(The messages to the user in this file are translated to the conversation's language; command names, emoji and the
PR reference stay as they are.)

## 3.1 Initialise loop state

Loop state lives in files under the repository's git directory (`$(git rev-parse --absolute-git-dir)/forge/`; always
`--absolute-git-dir`, never plain `--git-dir`), where `git status` and so `forge_snapshot` cannot see it. Shell
variables do not survive from one Bash call to the next: every block derives the paths again. Only the list of
deferred findings is in `<run>/finalize/deferred.md` (3.4), since the file tools cannot write under `.git/`.

In the blocks of 3.1 to 3.7 and 3.9, `<key>` is the key of the run directory (Step 0; letters, digits, `.`, `_` and
`-` only). In 3.8 `<n>` is the PR number that 2.6 read back, in digits, and `<owner>/<repo>` is the repository of
Step 0.

Run this block **once**, at the start of Step 3:

```bash
REVIEW_KEY='<key>'
mkdir -p "$(git rev-parse --absolute-git-dir)/forge"
REVIEW_ENV_FILE="${FORGE_REVIEW_ENV_FILE:-$(git rev-parse --absolute-git-dir)/forge/review-env-$REVIEW_KEY.sh}"

# Quoted heredoc: nothing below is expanded now — it resolves when sourced,
# against the $REVIEW_KEY the sourcing block set for itself.
cat > "$REVIEW_ENV_FILE" <<'FORGE_ENV'
FORGE_STATE_DIR="$(git rev-parse --absolute-git-dir)/forge"
# Override with FORGE_MAX_REVIEW_LOOP. Only a positive integer is taken, and
# the rejected shapes fail two different ways: a non-numeric override makes
# 3.2's `[ "$REVIEW_LOOP" -ge "$MAX_REVIEW_LOOP" ]` error, and a failed
# comparison returns non-zero — the cap would never fire; a zero-valued one
# makes that same test true on the first pass, so no review ever starts. The
# `case` rejects the first, `-ge`'s companion test `-gt 0` the second, and that
# test also catches an integer too large for `[` to parse.
#
# Do NOT fold the zero test into the `case` as a `0*` arm. A leading zero is
# **not** read as octal here: `[` parses base 10, so `[ 010 -ge 8 ]` is true.
# Octal belongs to arithmetic expansion (`$((010))` is 8), a different context.
# A `0*` arm rejects `010`, which works, and still would not cover `00`.
MAX_REVIEW_LOOP="${FORGE_MAX_REVIEW_LOOP:-10}"
case "$MAX_REVIEW_LOOP" in *[!0-9]*) MAX_REVIEW_LOOP=10 ;; esac
[ "$MAX_REVIEW_LOOP" -gt 0 ] 2>/dev/null || MAX_REVIEW_LOOP=10
REVIEW_LOOP_FILE="${FORGE_REVIEW_LOOP_FILE:-$FORGE_STATE_DIR/review-loop-$REVIEW_KEY}"
REVIEW_TREE_FILE="${FORGE_REVIEW_TREE_FILE:-$FORGE_STATE_DIR/review-tree-$REVIEW_KEY}"
REVIEW_TREND_FILE="${FORGE_REVIEW_TREND_FILE:-$FORGE_STATE_DIR/review-trend-$REVIEW_KEY}"

# Snapshot the working tree as one sorted "<path><TAB><content-hash>" line per
# dirty-or-untracked path. Three details matter:
#   -z            git C-quotes paths with spaces or non-ASCII bytes under plain
#                 --porcelain ("\346\227\245...") and `git add` cannot consume
#                 that form; -z emits raw paths.
#   -uall         without it an untracked directory collapses to one "?? dir/"
#                 entry, hiding new files added inside it.
#   --no-renames  keeps every entry a single path, never "old -> new".
# The content hash is what makes an edit to an *already dirty* path visible:
# the porcelain status line alone is byte-identical before and after such an
# edit, which would otherwise read as convergence and drop the fix on the floor.
# An environment file is listed but never read, not even to hash it: this skill
# neither opens nor stages one.
forge_snapshot() {
  git status --porcelain -z -uall --no-renames \
    | tr '\0' '\n' | cut -c4- \
    | while IFS= read -r p; do
        [ -n "$p" ] || continue
        case "${p##*/}" in
          .env|.env.*) printf '%s\t%s\n' "$p" "env-file" ;;
          *) printf '%s\t%s\n' "$p" "$(git hash-object -- "$p" 2>/dev/null || echo absent)" ;;
        esac
      done \
    | LC_ALL=C sort -u
}
FORGE_ENV

. "$REVIEW_ENV_FILE"
# Say so out loud when an explicit override was rejected — silence leaves the
# user reading the clamped runs as the variable being ignored outright. Emitted
# here, once, rather than inside the env file: that file is sourced by every
# later Step 3 block and would repeat the warning on each one.
# User-facing: translate it, keeping the emoji and the variable name as-is.
[ -z "${FORGE_MAX_REVIEW_LOOP:-}" ] \
  || [ "$FORGE_MAX_REVIEW_LOOP" = "$MAX_REVIEW_LOOP" ] \
  || echo "⚠️ FORGE_MAX_REVIEW_LOOP='${FORGE_MAX_REVIEW_LOOP}' is not a positive integer — using $MAX_REVIEW_LOOP" >&2
echo 0 > "$REVIEW_LOOP_FILE"
```

Every later Step 3 Bash block opens with the same two-line preamble:

```bash
REVIEW_KEY='<key>'
. "${FORGE_REVIEW_ENV_FILE:-$(git rev-parse --absolute-git-dir)/forge/review-env-$REVIEW_KEY.sh}"
```

`REVIEW_MODE` (`""` undecided → `auto` or `manual`) is not a shell value: you carry it in the conversation. Only 3.2
sets it.

## 3.2 Start the review

This block checks the cap, counts the iteration and takes the baseline. On `cap-reached` do not start another
review: go to **3.7**.

```bash
REVIEW_KEY='<key>'
. "${FORGE_REVIEW_ENV_FILE:-$(git rev-parse --absolute-git-dir)/forge/review-env-$REVIEW_KEY.sh}"

# Default to the cap, not to 0: an unreadable counter must fail *closed*.
# `$(( $(cat missing) + 1 ))` evaluates to 1 without erroring, which would pin
# the counter at 1 forever and let the loop run unbounded.
REVIEW_LOOP=$(cat "$REVIEW_LOOP_FILE" 2>/dev/null) || REVIEW_LOOP=""
case "$REVIEW_LOOP" in ''|*[!0-9]*) REVIEW_LOOP="$MAX_REVIEW_LOOP" ;; esac

if [ "$REVIEW_LOOP" -ge "$MAX_REVIEW_LOOP" ]; then
  echo "cap-reached"        # → 3.7 exit handling; do NOT start another review
else
  REVIEW_LOOP=$((REVIEW_LOOP + 1))
  echo "$REVIEW_LOOP" > "$REVIEW_LOOP_FILE"
  forge_snapshot > "$REVIEW_TREE_FILE"   # pre-review baseline
  echo "iteration $REVIEW_LOOP/$MAX_REVIEW_LOOP"
fi
```

Then, unless `REVIEW_MODE` is already `manual`, start the review yourself by calling the **`Skill` tool** (not by
printing a slash command) with skill `code-review` and args `--fix`. Branch on what comes back:

- **It starts** → set `REVIEW_MODE=auto`, tell the user, and go on to the completion wait below:

  ```
  🔭 Step 3: code review running automatically — <branch> · iteration <REVIEW_LOOP>/<MAX_REVIEW_LOOP>
  ```

- **Model invocation is declined** (the tool result refuses on invocation-policy grounds, e.g. a
  `disable-model-invocation` rejection, and tells you to ask the user to run the command) → set
  `REVIEW_MODE=manual`. This is the **only** branch that makes `manual` sticky: later iterations do not try again.
  - Alone: print the manual prompt below, and **pause and wait**.
  - In the chain: do not print it and do not wait. Skip the review loop, leave Step 3 through 3.9, and write a
    `[blocked]` line (`finalize: Step 3`: this session does not let Claude start `/code-review`, so this change
    has had no review pass from here; a person can run `/code-review --fix` by hand).

- **The command does not exist** (skill not found, or disabled by the user) → do **not** prompt: the user would hit
  the same missing command. Warn, **skip the review loop, leave Step 3 through 3.9**, and go to Step 4 (in the chain
  also with a `[blocked]` line, `finalize: Step 3`):

  ```
  ⚠️ Step 3 skipped — /code-review is not available in this session (not found or disabled).
  ```

- **Anything else goes wrong** (a transient tool error, a launch failure) → do **not** set `REVIEW_MODE=manual`.
  Alone, use the manual prompt for *this* iteration only. In the chain, try the call once more at once; if it fails
  again, treat it as the declined case above for this iteration (skip, `[blocked]` line).

Manual prompt (alone only), kept terse at every iteration, with no recap of what was just fixed:

```
⏳ Step 3 needs you — this session does not let Claude start a code review.

    Type:  /code-review --fix

I'll pick the workflow back up automatically once it finishes.
(<branch> · iteration <REVIEW_LOOP>/<MAX_REVIEW_LOOP>)
```

If the user declines to run it, **skip the review loop, leave Step 3 through 3.9, and go to Step 4**, saying
plainly that the code review was skipped at their request.

**Waiting for completion.** `/code-review --fix` usually runs as a **background subagent**. When it is
backgrounded, in either mode, wait for its completion notification before you look at the working tree: mid-run it
is half-applied. If the review returns its result in the same turn, that result **is** the completion signal: go
straight to 3.3.

**Keep the review's report.** 3.3 and 3.4 need the findings it returned, not just the edits it made.

**Confirm the review actually ran.** A review that errored, was cancelled or hit a limit leaves the tree untouched,
like a real convergence. If the completion signal reports failure or cancellation, or the report says that it found
no diff to review although the branch has commits that `origin/<default>` lacks, treat it as the transient-error
branch above, not as convergence.

## 3.3 Judge the outcome

Convergence is a property of what the review **found**, not of what it changed: `--fix` skips findings it judges
wrong or not worth fixing, so it can report real findings and leave the tree untouched. Read both signals: the
review's own report (its findings, and which of them it says it applied) and the tree delta against the baseline of
3.2. Replace the `<count …>` placeholder with the actual number before you run this block:

```bash
REVIEW_KEY='<key>'
. "${FORGE_REVIEW_ENV_FILE:-$(git rev-parse --absolute-git-dir)/forge/review-env-$REVIEW_KEY.sh}"

forge_snapshot > "$REVIEW_TREE_FILE.after"
cmp -s "$REVIEW_TREE_FILE" "$REVIEW_TREE_FILE.after" && echo "no-tree-delta"

# Record the findings count for the non-convergence check in 3.6. Read the
# iteration back from its file — 3.2's $REVIEW_LOOP was a shell value in a
# different shell, so referencing it here would just write a blank column.
REVIEW_LOOP=$(cat "$REVIEW_LOOP_FILE" 2>/dev/null || echo "?")
echo "$REVIEW_LOOP <count of findings this review reported>" >> "$REVIEW_TREND_FILE"
```

Then act on the pair:

| Findings | Tree delta | Do this |
|----------|-----------|---------|
| empty | none | **Converged.** → 3.7 |
| non-empty | some | Triage the unapplied ones in 3.4, then commit in 3.5 |
| non-empty | none | Triage in 3.4. If nothing comes out as *Fix now*, → 3.7: **never re-run the review hoping for a different answer** |
| empty | some | Something outside the review touched the tree. Commit in 3.5, and say so, under a subject that describes what changed and does **not** credit the review |

If the completion signal carries no findings list you can read, fall back to the tree delta alone and **state that
you did**. Never infer an empty findings list from an unchanged tree.

## 3.4 Triage what the review did not apply

The reviewer skipped findings on its narrow view of the diff; you also have the repo's conventions, the user's
intent and this conversation. Give **every** unapplied finding exactly one outcome, in writing:

- **Fix now**: a correctness or data-loss defect in this change set, or a violation of a convention this repo
  documents (`CLAUDE.md`, an established pattern in a sibling command). Apply it yourself.
- **Defer**: real, but out of this PR's scope: it needs a decision, spans files this PR does not touch, or would
  half-change a convention shared with another command. Record it.
- **Reject**: wrong, or a false positive. One line of reason.

`Fix now`, `Defer` and `Reject` stay English in every language: this triage is read back by those words in later
iterations. Default to the reviewer's judgment; override it to **Fix now** only for the two categories named above
("it would read a bit nicer" is a **Defer**).

**Append every Defer to `<run>/finalize/deferred.md`** with the file tools (Write for the first one, Edit after
that; never `echo`, `printf` or a here document), one bullet each. Keep a list that an earlier call left, and add to
it:

```
- `<file>:<line>` — <one-line summary of the finding>
```

In the chain each Defer also becomes a line of `gate.md` at the same time (`finalize: <file>:<line>`): `[decide]`
with what and why deferred when it needs a person's decision, `[follow-up]` with a draft Issue title and one
sentence why when it lies outside this Issue.

A finding you classified **Defer** or **Reject** stays classified. If a later iteration reports it again, restate the
recorded outcome and move on: do not re-litigate it, and do **not** add a second bullet for it.

A **Fix now** goes into the same commit as the review's own fixes and always costs one more iteration: **Step 3 must
never exit with a self-applied fix that no review has looked at**, so never take the 3.7 exit directly after
applying one.

## 3.5 Commit the applied fixes

Commit exactly the paths this review (and your 3.4 fixes) touched. First, list what changed. This block only reads:

```bash
REVIEW_KEY='<key>'
. "${FORGE_REVIEW_ENV_FILE:-$(git rev-parse --absolute-git-dir)/forge/review-env-$REVIEW_KEY.sh}"

# Re-take the after-snapshot: 3.3 wrote it *before* 3.4 applied any Fix now
# edits, so the copy on disk is stale here and would miss exactly those paths.
# (The preamble above is what makes `forge_snapshot` and $REVIEW_TREE_FILE
# exist at all — without it this block sees nothing and drops every fix.)
forge_snapshot > "$REVIEW_TREE_FILE.after"

# Lines present in the after-snapshot but not the baseline = paths this review
# created or whose content it changed. Paths that only *disappeared* from the
# snapshot (the review reverted pre-existing dirt) are already back at HEAD —
# nothing to stage for them, which is why only the added side is read.
LC_ALL=C comm -13 "$REVIEW_TREE_FILE" "$REVIEW_TREE_FILE.after" | cut -f1

# The snapshot keeps no status, so read it again: its first character, the index
# column, says which of those paths are deletions that are already staged.
git -c core.quotepath=false status --porcelain -z -uall --no-renames | tr '\0' '\n'
```

Then commit as 2.2 of `references/2-pull-request.md` says, with these points:

- **The lists.** The commit list `<run>/finalize/paths.txt` holds the paths that the `comm` line printed, without
  those that 2.1 Part B says are never staged (name each in the report; in the chain with its `[decide]` line). The
  add list `<run>/finalize/add-paths.txt` leaves out the staged deletions, from the status lines. An empty commit
  list means there is nothing to commit: skip to 3.6.
- **The message.** The subject says what the fixes did; the body lists the fixes the review applied (from its report)
  and, apart, anything you applied yourself in 3.4. If the review came back without a report, read
  `git diff --cached` once the paths are staged and describe that. Never invent a summary.
- **Before the commit**, run again the checks of Step 1 that these fixes can affect (`references/1-checks.md`, 1.5). A
  fix that breaks one is corrected first, under the same cap.
- Stage and check the index with the first block of 2.2, step 3. A difference is a **stop** as there
  (`finalize: Step 2`). If `diff` prints nothing, commit (a failure is handled as in 2.2; do not push):

```bash
git commit -F '<run>/finalize/message.txt'
```

## 3.6 Re-review

**First, check that the loop is converging**, before you return to 3.2:

```bash
REVIEW_KEY='<key>'
. "${FORGE_REVIEW_ENV_FILE:-$(git rev-parse --absolute-git-dir)/forge/review-env-$REVIEW_KEY.sh}"

tail -3 "$REVIEW_TREND_FILE"
```

If the count has not decreased across three consecutive iterations: alone, say so, show the trend, and ask the user
whether to continue. In the chain, stop the loop here, go to 3.7 as if the cap had been reached, and write a
`[decide]` line (`finalize: code review`: the findings count did not fall in three iterations, the trend, and what
is left open). Fewer than three lines: go on without asking.

Then **return to 3.2 and run `/code-review --fix` again**, via `Skill` in `auto` mode, via the prompt in `manual`
mode.

## 3.7 Loop exit conditions

```
Maximum $MAX_REVIEW_LOOP review iterations (default 10, override with FORGE_MAX_REVIEW_LOOP).
If /code-review --fix still applies changes after that many iterations, report
to the user, run 3.9, then proceed to Step 4 — do not abort the run.
```

In the chain, hitting the cap also writes a `[decide]` line (`finalize: code review`: the review still applied changes
after that many iterations, and what it last reported).

**Every exit (convergence, cap, "nothing came out as Fix now") goes through 3.9** before Step 4 begins. 3.8 waits for
the PR: 2.7 of `references/2-pull-request.md` runs it in Step 6. Never re-run 3.1's block from here.

## 3.8 Record deferred findings on the PR (run from Step 6, once the PR exists)

If `<run>/finalize/deferred.md` does not exist or is empty, post nothing. Otherwise post one **single comment, updated
in place**. Write it to `<run>/finalize/deferred-comment.md` with the file tools: the marker line, a blank line, a
heading, a blank line, and then the bullets of `deferred.md`.

```
<!-- forge:deferred-findings -->

### ⏳ Deferred code-review findings

- `<file>:<line>` — <summary>
```

The first line is a machine key, READ BY this step on a later call (and by `/forge:retro`): byte-for-byte identical in
every run and language, never translated. The heading is translated, emoji unchanged.

The comment goes to GitHub from the file, never inline:

```bash
PR_NUMBER='<n>'
MARKER='<!-- forge:deferred-findings -->'

# Find the comment by its author and its marker, the way /forge:retro finds its
# own: never by "my last comment", which may be retro's or watch's, and editing
# that would overwrite it. Only a comment whose body starts with the marker is
# this one (a reply that quotes it further down is not). Stop if the login
# cannot be read: an empty one matches no comment and would post a duplicate.
ME=$(gh api user --jq '.login') || ME=""
case "$ME" in
  ''|*[!A-Za-z0-9-]*) echo "cannot resolve gh login — skipping the deferred comment" >&2; exit 1 ;;
esac
# `gh --jq` takes one expression and has no `--arg`; the login and the marker
# pass through the environment. The ids come oldest first.
IDS=$(ME="$ME" MARKER="$MARKER" gh api "repos/<owner>/<repo>/issues/$PR_NUMBER/comments" --paginate \
  --jq '.[] | select(.user.login == env.ME and (.body | startswith(env.MARKER))) | .id') || exit 1
ID=$(printf '%s\n' "$IDS" | grep -E '^[0-9]+$' | head -n 1)

if [ -n "$ID" ]; then
  COMMENT_URL=$(gh api -X PATCH "repos/<owner>/<repo>/issues/comments/$ID" -F 'body=@<run>/finalize/deferred-comment.md' --jq .html_url)
else
  COMMENT_URL=$(gh pr comment "$PR_NUMBER" -R '<owner>/<repo>' --body-file '<run>/finalize/deferred-comment.md')
fi
echo "$COMMENT_URL"   # Step 7 restates this link — keep it
```

When more than one comment of yours carries the marker, the oldest is edited; name the others in the report and
delete none. Also tell the user directly:

```
⏳ The code review deferred <N> finding(s) — posted to PR #<PR_NUMBER> for review.
```

Carry the count **and the `$COMMENT_URL` the block printed** forward in the conversation: Step 7 restates both.

When the comment is on the PR, delete the two files, so that a later call does not post the same findings as new:

```bash
rm -f '<run>/finalize/deferred.md' '<run>/finalize/deferred-comment.md'
```

If the comment could not be written (no `gh` login, comment API error), say so, **keep the files**, and repeat the
deferred list in Step 7.

## 3.9 Cleanup

Whichever way Step 3 ends, drop the state files before moving on, or a later run reads a stale baseline.
`deferred.md` is not one of them: it stays until 3.8 has posted it.

```bash
REVIEW_KEY='<key>'
FORGE_STATE_DIR="$(git rev-parse --absolute-git-dir)/forge"
REVIEW_ENV_FILE="${FORGE_REVIEW_ENV_FILE:-$FORGE_STATE_DIR/review-env-$REVIEW_KEY.sh}"
# Source it when it exists, but do not depend on it: a run interrupted before
# 3.1 finished leaves the env file missing, and `rm -f ""` would silently clean
# nothing while the stale loop counter and baseline stay behind.
[ -f "$REVIEW_ENV_FILE" ] && . "$REVIEW_ENV_FILE"
REVIEW_LOOP_FILE="${REVIEW_LOOP_FILE:-${FORGE_REVIEW_LOOP_FILE:-$FORGE_STATE_DIR/review-loop-$REVIEW_KEY}}"
REVIEW_TREE_FILE="${REVIEW_TREE_FILE:-${FORGE_REVIEW_TREE_FILE:-$FORGE_STATE_DIR/review-tree-$REVIEW_KEY}}"
REVIEW_TREND_FILE="${REVIEW_TREND_FILE:-${FORGE_REVIEW_TREND_FILE:-$FORGE_STATE_DIR/review-trend-$REVIEW_KEY}}"

rm -f "$REVIEW_LOOP_FILE" "$REVIEW_TREE_FILE" "$REVIEW_TREE_FILE.after" \
      "$REVIEW_TREND_FILE" "$REVIEW_ENV_FILE"
```

Then go to **Step 4**.
