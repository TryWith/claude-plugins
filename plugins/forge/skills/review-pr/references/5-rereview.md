# Step 5: Re-review when the head moves

Goal: keep the package true for the commit that will be merged.

## 5.1 Detect

Compare the current head SHA with the SHA recorded in the package. Do this
at the start of any follow-up turn about the PR and always before
submitting a drafted review. Also read reviews and comments posted since
the last run — the author's replies may close questions.

## 5.2 Assess the delta

- `git diff <old-sha> <new-sha>`: summarise by area. Large squashed
  additions can widen the PR's scope (new closing issues, other apps,
  schema or data-format changes); read the PR body and the newly linked
  issues again.
- For every checklist item, decide: unaffected, needs re-check, or
  invalidated. Look for: changed files under an item's "Where", renamed
  identifiers or codes, new migrations or one-time rebuild instructions,
  changed contracts (status codes, accepted values), and claims in the old
  package or draft that are now false.
- Read the PR body, the Issues and their comments again for new or changed
  links (Step 1.3): keep the old inventory rows, add the new ones, and try
  the rows that did not open once more.
- Add items for new behaviour; keep old numbers.

## 5.3 Re-verify

Fetch again with the Step 1.1 command — its `+` lets a force-pushed head
replace the old `pr/<n>` — and confirm `pr/<n>` is the new head SHA before
anything else.

The earlier "yes" was for the old head; the new one is code the user has
not agreed to run. Before moving the checkout or running anything at the
new head, ask again the way Step 3.1 does: name the new SHA, the authors of
the new commits, and whether the old head is still its ancestor (if not,
it was a force-push), and show the delta's changes to setup
docs, scripts, dependency manifests and any rebuild notes as a diff. On
"no", or when no question tool is available, keep the checkout at the old
head and mark the affected checks "pending (new head not run)".

After a "yes", move the checkout to the new head — in a linked worktree
with Step 1.1's sub-steps 3 to 5 (clean-tree check, the list of files the
session acts on, checkout with hooks off), otherwise the verification
worktree — follow
the rebuild notes the question showed, re-run E2E and the affected checks,
read `forge/verify` again for the new head (Step 3.3: a result for the old
head is stale), and update the Status column with the new SHA prefix. Keep earlier human results but mark which
SHA they were done at; ask the human to redo a hands-on check only when
the delta touches it.

## 5.4 Update the files

Update the package and the draft in place, change the header SHA, and tell
the user in the chat what changed in the conclusions — in particular any
statement in a previously confirmed draft that is no longer true.
