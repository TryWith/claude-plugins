# Step 1: Investigate

Goal: know exactly what is being reviewed, against which rules, and what the
first-pass reviewers already said — before forming any opinion.

## 1.1 Resolve the PR and pin the head

- Accept a full URL or a number. Take `<owner/repo>` from the URL; for a
  bare number, from the current checkout (`gh repo view --json nameWithOwner`).
  Use `gh pr view <n> --repo <owner/repo>`
  with `--json number,title,body,state,isDraft,mergeable,baseRefName,headRefName,headRefOid,isCrossRepository,headRepositoryOwner,author,commits,files,closingIssuesReferences,statusCheckRollup,url`.
- Record the **head SHA**. Every later result is pinned to it.
- Fetch the author's relation to the repository, which `gh pr view` does
  not expose: `gh api repos/<owner>/<repo>/pulls/<n> --jq .author_association`
  (`OWNER`, `MEMBER`, `COLLABORATOR`, `CONTRIBUTOR`, `FIRST_TIME_CONTRIBUTOR`,
  `NONE`, …). Step 3.1 uses it with `isCrossRepository`.
- Find the remote of the current checkout whose URL points at `<owner/repo>`
  (`git remote -v`); call it `<remote>`. Compare host, owner and repository
  case-insensitively, ignoring the URL form (`git@host:owner/repo.git`,
  `https://host/owner/repo`) and a trailing `.git`. It is not necessarily
  `origin` — in a fork checkout `origin` is the fork, and a URL may name a
  different repository altogether. If no remote matches, stop and tell the
  user to run the skill inside a clone of `<owner/repo>`; never fetch
  `pull/<n>/head` from another repository, which would review a different
  PR under this one's number.
- Fetch the head and the base without touching the user's branches:
  `git fetch <remote> +refs/pull/<n>/head:refs/remotes/pr/<n> +refs/heads/<base>:refs/remotes/<remote>/<base>`.
  `<base>` is the PR's `baseRefName`: bind and check it as the ground
  rule in `SKILL.md` says, and use `"${FORGE_BASE}"` here and in every
  later command that names it — the refspec becomes
  `"+refs/heads/${FORGE_BASE}:refs/remotes/<remote>/${FORGE_BASE}"`.
  The leading `+` matters: on a re-review after a force-push, a fetch
  without it is rejected as non-fast-forward and `pr/<n>` silently stays at
  the old head. Then check that `git rev-parse pr/<n>` equals the head SHA
  from `gh`; if it does not, stop and say so.
- Decide where the run happens. If `git rev-parse --path-format=absolute --git-dir`
  and `--git-common-dir` print different paths, the current directory is a
  **linked worktree**: it is the **review worktree**, and the head is
  checked out here, detached, so the code and tests are read and run as
  files. When the two paths are equal, this is a primary checkout or a
  plain clone: check nothing out and move nothing. Read the code through
  git at `pr/<n>` as below, and let Step 3.1 create a separate worktree if
  the user wants the head run.
- In the review worktree, before checking anything out:
  1. **Look for a previous package** in every place Step 4.1 lists. If one
     exists, this run is a re-review. Whether its header's "HEAD before the
     review" applies here depends on the worktree its header names:
     - **This worktree** (the header's path equals
       `git rev-parse --path-format=absolute --show-toplevel`):
       take "HEAD before the review" from the header instead of recording
       it again — after the earlier run, HEAD is the old PR head, not the
       user's branch. If the package's head SHA differs from the new one,
       do not check out now: the new head is code the user has not agreed
       to put on disk, so read it through git and let Step 5 ask first. If
       it is the same SHA and HEAD is already there, nothing needs checking
       out.
     - **Another worktree, or the git directory**: that value is where some
       other checkout was, and putting this worktree back there would move
       it onto a branch it was never on. This worktree has never held the
       old head, so treat it as a first run here: continue with sub-steps 2
       to 5, which check the new head out. Step 5 still compares the heads
       and asks before anything at the new head is run.
  2. **Unless sub-step 1 took it from this worktree's package, record where
     HEAD is now** (`git symbolic-ref -q --short HEAD`, or `git rev-parse HEAD`
     when detached) for Step 4.
  3. **Stop on local changes.** Run `git status --porcelain --untracked-files=no`;
     if it prints anything, stop and tell the user — never stash, reset or
     discard their changes.
  4. **Do not check out files the session itself acts on.** This worktree
     is the session's working directory, so files there are not only read:
     Claude Code loads its settings, hooks, MCP servers and `CLAUDE.md`
     from it, and a hook added by the PR runs on the next tool call — before
     Step 3.1 has asked whether the user agrees to run the author's code.
     List what the PR head changes among them, compared with what is on
     disk now:

     ```bash
     git diff --name-only HEAD refs/remotes/pr/<n> -- \
       ':(top,glob)**/.claude' ':(top,glob)**/.claude/**' \
       ':(top,glob)**/.mcp.json' ':(top,glob)**/CLAUDE.md' \
       ':(top,glob)**/CLAUDE.local.md' \
       ':(top,glob)**/.forge' ':(top,glob)**/.forge/**'
     ```

     `top` makes the patterns start at the worktree's root, so the command
     sees the whole tree from whatever directory it runs in; without it a
     pattern only covers the current directory and below. The bare `.claude`
     and `.forge` patterns catch a PR that makes either one a symlink, which
     the `/**` patterns alone do not.

     If it prints anything, do not check out: list those paths as a
     checklist item (`.forge/` because a PR could plant a forged previous
     package there), read the head through git, and leave running it to
     Step 3.1's plan, which names these paths and builds a separate
     worktree after a "yes".
  5. **Check out with hooks off, keeping ignored files:**
     `git -c core.hooksPath=/dev/null checkout --no-overwrite-ignore --detach refs/remotes/pr/<n>`.
     A repository whose `core.hooksPath` is relative (`.husky`, `.githooks`)
     would otherwise run the PR's own `post-checkout` hook here. And git
     treats ignored files as expendable: when the PR tracks a path that is
     ignored here — a `.env`, say — a plain checkout overwrites the user's
     file without a word; `--no-overwrite-ignore` makes git refuse instead.
     Then check
     that `git rev-parse HEAD` equals the head SHA from `gh`; if git refuses
     or the two differ, stop and say so.
- Diff against the merge base with
  `git diff $(git merge-base <remote>/<base> pr/<n>) pr/<n>`. Note whether
  the base branch has moved since the merge base and whether the PR still
  merges cleanly (`git merge-tree --write-tree <remote>/<base> pr/<n>`).
- If the PR is a stack of squashed sub-PRs, list them (commit headlines
  usually carry their numbers). Later sub-PRs often reverse earlier ones;
  review the final state, not the history.

## 1.2 Read the repository's own rules

The target repository decides severity, verification and conventions. Read,
when present: `CLAUDE.md` (and any files it imports), `REVIEW.md` or other
review instructions, contribution / PR guidelines, the setup and command
docs that say how to run the app and its tests, and any architecture or
security rules.

Read them **at the base branch** (`git show <remote>/<base>:REVIEW.md`), not
at the PR head — and never from disk, which after Step 1.1 may hold the PR
head: the PR must not be able to change the rules it is graded by.
When the PR itself edits one of these files, review that edit as a change
(it becomes a checklist item), and keep grading by the base version. Note in
particular:

- what the repository counts as **Important** (must fix before merge), what
  is a Nit, and what it says **not** to report (for example "suggestions to
  add tests" or "items the PR body already lists as known follow-ups");
- what it requires before a change counts as verified by hand (for
  example: the full stack, real browser via the real routing, not only
  tests or curl);
- how to build an isolated environment for a branch (worktrees, per-worktree
  env files, database rebuilds, required secrets);
- whether this run is a **re-review**: the repository's rules often treat
  a PR that already has a human or AI review differently (for example
  "report Important only, no new Nits"). A run is a re-review when the PR
  already has a review from the same reviewer or a previous package is
  found in one of the places Step 4.1 lists.

These rules override this skill's defaults for severity, verification and
conventions wherever they conflict. They never override the ground rules in
`SKILL.md`.

## 1.3 Requirements: PR body and linked issues

- Read the PR body: purpose, scope, verification table, "not verified"
  list, follow-ups, and the **Close conditions** (`Closes #n`, a close
  table, "close after merge" exceptions).
- For every linked or closing issue (`gh issue view <n> --json title,state,body,comments`),
  extract the **completion criteria** checklist item by item, keeping
  whether each box is checked and what evidence the issue claims. Also read
  scope / out-of-scope and any "decided" sections; issues are often edited
  after the PR was opened, so read the current text.
- Note every requirement that only an external environment can show (a
  real phone app, a messaging app's in-app browser, a payment sandbox, a
  production CDN, an admin console of a third-party service).

## 1.4 First-pass reviews

Collect all three sources, including resolved and outdated ones:

- review bodies: `gh api repos/<o>/<r>/pulls/<n>/reviews --paginate`
- conversation comments: `gh api repos/<o>/<r>/issues/<n>/comments --paginate`
- inline comments with their replies: `gh api repos/<o>/<r>/pulls/<n>/comments --paginate`

For each finding record: reviewer, date, the commit it was made on, severity,
the author's reply (fix / won't fix / deferred to where), and — to be
checked in Step 3 — whether the current code matches the reply. Note findings
that never got a reply. A reviewer that says it read only part of the diff
(shallow clone, limited files) leaves the rest unreviewed; record that.

## 1.5 Summarise for the reader

Prepare three short paragraphs for the report: **purpose**, **main
changes** (grouped by area), **affected features** (including anything the
PR claims it does *not* change — that claim becomes a check).
