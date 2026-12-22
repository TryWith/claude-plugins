# Step 3: Code-review auto-fix loop

Goal: run the built-in `/code-review --fix` until a run reports no findings and
leaves the tree as it found it; commit each batch of fixes, without pushing; give every
finding the review skipped one written outcome; write down the findings that were deferred
for the PR (and, in the chain, on `gate.md`), not only in this conversation.

There may be no PR yet: this step runs before the first push. It reviews what the branch adds to
`origin/<default>`. When Step 5 fixes a defect, the call comes back here, from 3.1.

`/code-review --fix` finds issues **and applies the fixes to the working tree
automatically**. Repeat until a run produces no further changes.

> **Always pass `--fix`.** Plain `/code-review` reports findings without
> touching the working tree, so the loop below would have nothing to converge
> on — the parent would have to re-derive and re-apply every finding by hand.
> `--fix` keeps the fixing inside the agent that already holds the review
> context.
>
> Call the **built-in** `code-review`. Never the plugin skill
> `code-review:code-review` — see the note at the end of this section — and
> never retry a refused built-in call against the plugin as a substitute.

> **Whether Claude may start this review is decided at runtime — attempt it,
> never predict it.**
> `/code-review` does not carry a static `disable-model-invocation` flag; the
> built-in resolves it through a **runtime feature gate**, so the very same
> Claude Code build permits model invocation in some sessions and refuses it in
> others. Never branch on the Claude Code version — it does not predict the
> gate. Step 3 makes the call and branches on the actual result.
>
> If the attempt **is** refused, that refusal is a deliberate guard, not a bug.
> Fall back to the manual prompt in 3.2; do **not** route around it via
> `claude -p "/code-review --fix"` from Bash (the permission classifier blocks
> that too, by design).
>
> Note `code-review:code-review` (the marketplace plugin) is always
> model-invocable, but it is a **different command** — it posts a review
> comment on the PR and never touches the working tree, so it cannot drive this
> loop. Do not substitute it.

## 3.1 Initialise loop state

Loop state lives in **files under the repository's git directory**
(`$(git rev-parse --absolute-git-dir)/forge/`): each Bash call runs in a fresh
shell, so plain shell variables would reset every iteration — silently defeating both the
cap and the stickiness rule in 3.2. That applies to the *paths* of those files
as much as to the state inside them, so the paths get re-derived in every Step 3
Bash block, never carried over from Step 2.

`.git/forge/` rather than `/tmp/forge-*` for two reasons, both load-bearing:

- **It is scoped to this repository by construction.** A `/tmp` path keyed on
  the run's key alone collides whenever two repositories run `/forge:finalize`
  on the same Issue number — one clobbers the other's baseline. `git rev-parse
  --absolute-git-dir` also resolves per *worktree* (a linked worktree gets
  `.git/worktrees/<name>`), which is exactly the right scope: one worktree, one
  branch, one PR. Use `--absolute-git-dir`, never plain `--git-dir`: the latter
  prints a *relative* `.git` when the shell's cwd happens to be the repository
  root, and that relative string is what gets baked into `FORGE_STATE_DIR` when
  the env file is sourced — so a block that `cd`s anywhere would then read and
  write a different set of state files.
- **`git status` cannot see it.** State kept anywhere inside the working tree
  would show up in `forge_snapshot` below and be mistaken for a change the
  review made. Everything under the git directory is invisible to
  `git status`, so the state and the change detection cannot interfere.

One buffer is not kept there: the list of deferred findings
(`<run>/finalize/deferred.md`, 3.4). It holds text that comes from the review's
report, so it is written with the file tools, which cannot write under `.git/`.
`<run>/` is inside `.forge/`, which `.forge/.gitignore` hides from `git status`,
so it cannot disturb `forge_snapshot` either (Step 0 made sure that file exists).

In the blocks of 3.1 to 3.7 and 3.9, `<key>` is the key of the run directory (Step 0; letters,
digits, `.`, `_` and `-` only), because there may be no PR yet. In 3.8 `<n>` is the PR number that
Step 6 read back (2.6, sub-step 1), written out as digits, and `<owner>/<repo>` is the repository
of Step 0: no block asks `gh` which PR the current branch has, because the answer could be another
PR, and every `gh` call that names the PR also carries `-R '<owner>/<repo>'`.

Run this block **once**, at the start of Step 3. It writes a small sourceable
env file holding everything the later blocks need:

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

`REVIEW_MODE` (`""` undecided → `auto` or `manual`) is the one piece of state
that is *not* a shell value — it is a decision Claude carries in the
conversation. 3.2 is the only place that sets it, and only the
model-invocation-declined branch makes it stick.

## 3.2 Start the review

Check the cap **before** starting anything: if `REVIEW_LOOP` has already reached
`MAX_REVIEW_LOOP`, do not start another review — go to **3.7**. Otherwise
increment it, snapshot the working tree so 3.3 can tell what this review
changed, and start the review:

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

Then, unless `REVIEW_MODE` is already `manual`, start the review yourself by
calling the **`Skill` tool** (not by printing a slash command) with skill
`code-review` — the unprefixed built-in, never `code-review:code-review` — and
args `--fix`.

Branch on what comes back:

- **It starts** → set `REVIEW_MODE=auto`, tell the user the review is running,
  and continue to the completion wait below. Nothing is asked of the user this
  iteration.

  ```
  🔭 Step 3: code review running automatically — <branch> · iteration <REVIEW_LOOP>/<MAX_REVIEW_LOOP>
  ```

  (Translate to the conversation's language; keep the command name and emoji as-is.)

- **Model invocation is declined** — the tool result refuses on
  invocation-policy grounds (e.g. a `disable-model-invocation` rejection) and
  tells you to ask the user to run the command instead → set
  `REVIEW_MODE=manual`. Alone: print the prompt below, and **pause and wait**.
  In the chain: do not print it and do not wait (nothing is asked of anyone
  before the gate): skip the review loop, leave Step 3 through 3.9, and
  write a `[blocked]` line (`finalize: Step 3`: this session does not let Claude
  start `/code-review`, so this change has had no review pass from here; a person
  can run `/code-review --fix` by hand) in `gate.md`.

  This is the **only** branch that makes `manual` sticky: the gate is fixed for
  the session, so every later attempt is refused identically and re-trying just
  adds noise. Later iterations go straight to the prompt (alone) or to that
  skip (in the chain).

- **The command does not exist** — skill not found, or disabled by the user →
  the manual route cannot help either, because the user typing
  `/code-review --fix` hits the same missing command. Do **not** prompt. Warn
  and **skip the review loop, then leave Step 3 through 3.9** (it is
  the exit path, not part of the loop) and proceed to Step 4 — exactly as Step 4
  does for a missing `/security-review`:

  ```
  ⚠️ Step 3 skipped — /code-review is not available in this session (not found or disabled).
  ```

  (Translate to the conversation's language; keep the command name and emoji as-is.)

- **Anything else goes wrong** — a transient tool error, a launch failure →
  alone, fall back to the manual prompt for *this* iteration only; in the chain,
  try the call once more at once, and if it fails again, treat it as the declined
  case above for this iteration (skip, `[blocked]` line) without setting
  `REVIEW_MODE`. Do **not** set `REVIEW_MODE=manual`; a blip must not permanently
  downgrade a session whose gate would have allowed the automatic route on the
  next pass.

Manual prompt (alone only; used by the declined branch and the transient-error
branch):

```
⏳ Step 3 needs you — this session does not let Claude start a code review.

    Type:  /code-review --fix

I'll pick the workflow back up automatically once it finishes.
(<branch> · iteration <REVIEW_LOOP>/<MAX_REVIEW_LOOP>)
```

(Translate to the conversation's language; keep the command name and emoji as-is.)

**Waiting for completion.** `/code-review --fix` usually runs as a **background
subagent** that hands control back to the conversation before it has finished.
Whenever the run is backgrounded — in either mode — wait for its completion
notification before inspecting the working tree; reading `git diff` mid-run
sees a half-applied state. If instead the review completes inline and returns
its result in the same turn, that returned result **is** the completion signal
— go straight to 3.3. This applies to both modes: never sit waiting for a
notification that will never arrive.

**Keep the review's report.** 3.3 and 3.4 both need the findings it returned,
not just the edits it made. Do not discard the completion result after reading
whether it succeeded.

**Confirm the review actually ran.** A review that errored, was cancelled, or
hit a limit leaves the tree untouched — indistinguishable in 3.3 from a genuine
convergence, which would silently advance unreviewed work toward merge. If the
completion signal reports failure or cancellation rather than a finished
review, or the report says that it found no diff to review although the branch has commits
that `origin/<default>` lacks, treat it as the transient-error branch above (re-prompt / retry, and do
not count it as convergence).

`--fix` applies fixes directly to the working tree. It does **not** commit or
push: 3.5 commits, and nothing is pushed before Step 6.

If the user (alone) declines to run it in `manual` mode, **skip the review loop,
leave Step 3 through 3.9, and proceed to Step 4**, stating plainly that
the code review was skipped at their request. 3.9 is not part of the loop:
skipping it would leave stale state files for the next run to read as a baseline.

## 3.3 Judge the outcome

Convergence is a property of what the review **found**, not of what it changed.
Read both signals before deciding:

1. **The review's own report** — the findings it returned with its completion
   signal, and which of them it says it applied. An empty findings list is the
   only thing that means "nothing left to fix".
2. **The tree delta** — the baseline comparison below.

`--fix` is instructed to skip findings it judges wrong or not worth fixing, so a
review can report real findings and still leave the tree untouched. Treating
that as convergence discards them silently; it is the case this step exists to
catch.

Compare against the baseline 3.2 took **before** this review ran. Comparing
against a baseline — rather than testing whether the tree is dirty — is what
keeps a pre-existing untracked scratch file from being mistaken for a review
fix, committed under a "fixes from the code review" message, and looping
forever because it never goes away:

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

Substitute the `<count …>` placeholder with the actual number before running
this block — exactly as you do for `<summarize…>` in 3.5. Left verbatim it
writes the placeholder text into the trend file and 3.6's check reads garbage.

Then act on the pair:

| Findings | Tree delta | Do this |
|----------|-----------|---------|
| empty | none | **Converged.** → 3.7 |
| non-empty | some | Triage the unapplied ones in 3.4, then commit in 3.5 |
| non-empty | none | Triage in 3.4. If nothing comes out as *Fix now*, → 3.7 — **never re-run the review hoping for a different answer**; it already declined to apply them |
| empty | some | Something outside the review touched the tree. Commit in 3.5, and say so — but **not** under a subject that credits the review (3.5): the review found nothing, so use a subject that describes what actually changed |

If the completion signal carries no findings list you can read, fall back to the
tree delta alone and **state that you did**. Never infer an empty findings list
from an unchanged tree — that is the exact inversion this step removes.

## 3.4 Triage what the review did not apply

`--fix` routinely leaves findings alone — in a converged run and a normal one
alike. They are not noise to discard: the reviewer skipped them on its own
narrow view of the diff, without the repo's conventions, the user's intent, or
this conversation. You have all three.

Give **every** unapplied finding exactly one outcome, in writing:

- **Fix now** — a correctness or data-loss defect in this change set, or a
  violation of a convention this repo documents (`CLAUDE.md`, an established
  pattern in a sibling command). Apply it yourself.
- **Defer** — real, but out of this PR's scope: it needs a decision, spans files
  this PR does not touch, or would half-change a convention shared with another
  command. Record it — deferring is not dropping.
- **Reject** — wrong, or a false positive. One line of reason.

`Fix now`, `Defer` and `Reject` are the keys this triage is read back on: the
*stays classified* rule below names `Defer` and `Reject` by word, 3.3's outcome
table and 3.7's exit conditions both turn on "nothing came out as *Fix now*",
and a finding you classified keeps that word across every later iteration. They
stay English however the finding beside them is written.

Default to the reviewer's judgment. Override it to **Fix now** only for the two
categories named above; "it would read a bit nicer" is a **Defer**. Silently
agreeing with a skip is not an outcome — each finding gets one of the three.

**Append every Defer to `<run>/finalize/deferred.md`** with the file tools
(Write for the first one, Edit after that), one bullet each:

```
- `<file>:<line>` — <one-line summary of the finding>
```

The durable copy is the PR comment posted in 3.8, once the PR exists; this file has to survive
until then. A list that an earlier call left (it ended before it had a PR) is kept and added to. The summary comes from the review's report, which holds text from
the diff and from other people: it goes into the file through the file tools,
never through `echo`, `printf` or a here document, where a backtick or a `$(`
inside it would run. In the chain each Defer also becomes a line of `gate.md`
(see "What the files look like" in `SKILL.md`: `[decide]` when it needs a
person's decision, `[follow-up]` with a draft Issue title when it lies outside
this Issue), written at the same time.

A finding you classified **Defer** or **Reject** stays classified. If a later
iteration reports it again, restate the recorded outcome and move on — do not
re-litigate it, and do **not** add a second bullet for it (nothing
deduplicates the file, so a repeat becomes a duplicate bullet in the 3.8
comment). Without this rule the loop can ping-pong on one contested finding
until the cap fires.

Anything in **Fix now** is applied and folded into the same commit as the
review's own fixes, then goes back through 3.2 so the next review sees your
edits too. **Step 3 must never exit with a self-applied fix that no review has
looked at**: 3.5 commits it, but 3.6 then re-reviews that commit, so a
*Fix now* always costs one more iteration — never take the 3.7 exit directly
after applying one.

## 3.5 Commit the applied fixes

Commit exactly the paths this review (and your 3.4 fixes) touched — never a
whole-tree stage (`git add -A`, `git add` with the path `.`, or `git commit -a`),
which would sweep unrelated dirt into the commit. Do not push.

First, list what changed. This block only reads:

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

Write two lists with the file tools, as 2.2 of `references/2-pull-request.md` says: the
**commit list** `<run>/finalize/paths.txt` holds those paths (one on each line and nothing
else), and the **add list** `<run>/finalize/add-paths.txt` holds the same paths **without**
the ones that have a line whose first status character is `D` (`git rm`, `git rm --cached`, or
the old side of `git mv`), even when the same path also has a `??` line (a file removed with
`git rm --cached` and still on disk). Git cannot add a path that is already gone from the index
and the disk, and it fails on it with "did not match any files"; a file still on disk would be
tracked again. Only the paths this review created or changed are on either list. Leave out of both the paths that `references/2-pull-request.md`
(2.1, Part B) says are never staged (an environment file; a path with a `"`, a backslash or
a line break), name each of them in the report, and in the chain write a `[decide]` line too,
as 2.1 says. Write the commit message to `<run>/finalize/message.txt` with the file tools: a
subject that says what the fixes did, in your own words and in the repository's style (2.2 of
the same file), a body that lists the fixes the review applied and, apart, anything you
applied yourself in 3.4, and the attribution line if the session's instructions require one.
Use the review's returned report for the list; if it came back without one, read the staged
change (`git diff --cached`) and describe that. Never invent a summary. An empty commit list
means there is nothing to commit: skip to 3.6. An empty add list is never given to git: then
skip the `git add` only; the check and the commit still run, as in 2.2.

Before the commit, run again the checks of Step 1 that these fixes can affect
(at least format, lint and type check, and the tests of the changed files;
`references/1-checks.md`, 1.5). A fix that breaks one is corrected first, under
the same cap.

Then stage, check the index and commit, as 2.2 (step 3) of
`references/2-pull-request.md` does: the paths reach git through the files, not through the
command line, and `git commit` gets no pathspec, so that it takes the index and nothing else.
Skip the `git add` when the add list is empty:

```bash
git --literal-pathspecs add --pathspec-from-file='<run>/finalize/add-paths.txt'
git -c core.quotepath=false diff --cached --no-renames --name-only -z | tr '\0' '\n' | LC_ALL=C sort > '<run>/finalize/staged.txt'
LC_ALL=C sort '<run>/finalize/paths.txt' > '<run>/finalize/paths.sorted'
diff '<run>/finalize/paths.sorted' '<run>/finalize/staged.txt'
```

`diff` must print nothing. If it prints anything, **stop** without committing, unstaging or
adding anything, as 2.2 says; in the chain write its `[blocked]` line (`finalize: Step 2`:
the index differs from the commit list, and which paths). `/forge:develop` reads
`finalize: Step 2` as a stop of finalize. If it prints nothing:

```bash
git commit -F '<run>/finalize/message.txt'
```

(`<run>` is single-quoted and made only of characters that hold in single
quotes; see Step 0.) A deletion is committed like any other change: it is in the index,
whether it was staged before or by the `add`. If the `add` or the `commit` fails (a hook, a
path git does not know), read the error and correct the cause, then go through the check
again; never use `--no-verify`.

> Note: a Conventional Commits type in the subject (`fix:` and the like) stays in
> English whatever the conversation's language: it is language-neutral, and it is
> read by the repository's own tooling. Translate only the body.

## 3.6 Re-review

**First, check that the loop is actually converging** — do this *before*
returning to 3.2, not after. Each fix commit enlarges the diff the next review
reads, so the findings count can climb rather than fall:

```bash
REVIEW_KEY='<key>'
. "${FORGE_REVIEW_ENV_FILE:-$(git rev-parse --absolute-git-dir)/forge/review-env-$REVIEW_KEY.sh}"

tail -3 "$REVIEW_TREND_FILE"
```

If the count has not decreased across three consecutive iterations, say so,
show the trend, and ask the user whether to continue (alone). In the chain, do
not ask: stop the loop here, go to 3.7 as if the cap had been reached, and write
a `[decide]` line (`finalize: code review`: the findings count did not fall in
three iterations, the trend, and what is left open). The cap will stop it
eventually, but silently burning the remaining iterations is not a useful
default. Fewer than three lines means the loop is too young to judge — proceed
without asking.

Then **return to 3.2 and run `/code-review --fix` again** — via `Skill` in
`auto` mode, via the prompt in `manual` mode. 3.2 takes a fresh baseline each
pass, so the convergence signal is a review that leaves the tree identical to
the baseline it started from *and* reports no findings.

In `manual` mode each iteration costs the user one keystroke, so keep the
re-prompt terse — it already carries the iteration counter — and never pad it
with a recap of what was just fixed.

## 3.7 Loop exit conditions

```
Maximum $MAX_REVIEW_LOOP review iterations (default 10, override with FORGE_MAX_REVIEW_LOOP).
If /code-review --fix still applies changes after that many iterations, report
to the user, run 3.9, then proceed to Step 4 — do not abort the run.
```

Hitting the cap means the review is not converging, which is worth reporting —
but the commits are sound as far as they were checked, and abandoning the run here
would leave them with no security pass and no verification. Degrade to Step 4,
the same way the user-declines path in 3.2 does. In the chain, also write a
`[decide]` line (`finalize: code review`: the review still applied changes after
that many iterations, and what it last reported) so that a person sees at the
gate that this pass did not converge.

**This section exits *through* 3.9, never around it.** Every arrow
pointing at 3.7 — convergence, cap, "nothing came out as Fix now" — continues
into 3.9 (drop the state files) before Step 4 begins. 3.8 waits for the PR: 2.7 of
`references/2-pull-request.md` runs it in Step 6.

The counter itself is initialised once in **3.1** and incremented in 3.2 — this
section is a loop-*exit* target only, so re-entering it must never re-run 3.1's
init block.

## 3.8 Record deferred findings on the PR (run from Step 6, once the PR exists)

Deferred findings are **decisions with a lifetime longer than this
run**: someone reviewing the PR later is the audience. They therefore live on
the PR itself, not in local state, which does not survive an interrupted run or a different machine.

Post them as a **single comment, updated in place** rather than one comment per
iteration. Find a previous forge comment by its marker and edit it; create it
only if none exists.

If `<run>/finalize/deferred.md` does not exist or is empty, nothing was deferred:
post nothing. Otherwise write the comment to
`<run>/finalize/deferred-comment.md` with the file tools: the marker line, a
blank line, a heading, a blank line, and then the bullets of `deferred.md`.

```
<!-- forge:deferred-findings -->

### ⏳ Deferred code-review findings

- `<file>:<line>` — <summary>
```

The first line is a machine key, NOT a user-facing string. READ BY this step on
a later call (`/forge:finalize` finds its own comment by it, among the
comments of its own login whose body starts with it, and edits that comment
instead of posting a second one). It must stay byte-for-byte identical
across runs and languages, or the next run cannot find the comment and posts a
duplicate: never translate it. The heading *is* user-facing: translate it to
the conversation's language, emoji unchanged.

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

When more than one comment of yours carries the marker, the oldest is edited; name the others
in the report and delete none.

Also tell the user directly, in the conversation's language — a comment they have to go looking
for is not a report:

```
⏳ The code review deferred <N> finding(s) — posted to PR #<PR_NUMBER> for review.
```

(Translate to the conversation's language; keep the emoji and the PR reference as-is.)

Carry the count **and the `$COMMENT_URL` the block printed** forward yourself —
like `REVIEW_MODE`, they are values you hold in the conversation, not files. Step 7 restates both, so a run that deferred anything never
reports as unqualified success.

When the comment is on the PR, delete the two files, so that a later call does not post the same
findings as new:

```bash
rm -f '<run>/finalize/deferred.md' '<run>/finalize/deferred-comment.md'
```

If the comment could not be written (no `gh` login, comment API error), say so, **keep the
files**, and repeat the deferred list in Step 7, since nothing durable was written.

## 3.9 Cleanup

Whichever way Step 3 ends, drop the state files before moving on, mirroring
the cleanup of `/forge:watch` (5.5 in its `references/5-finish.md`). Leaving them behind lets a later run
for the same Issue read a stale baseline. The list of deferred findings is not one of them: it
stays until 3.8 has posted it:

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

Once `/code-review --fix` converges (a review that reports no findings and
changes nothing relative to its pre-review baseline), proceed to **Step 4**.
