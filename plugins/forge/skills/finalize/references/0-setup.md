# Step 0: Set up

In this order. 0.1 is item 1 of this list, 0.2 item 2, and so on.

1. **Look for `active` files** (this only reads). List them, and read each with the Read tool:

   ```bash
   TOP="$(git rev-parse --path-format=absolute --show-toplevel)"
   find "${TOP}/.forge/develop" -mindepth 4 -maxdepth 4 -name active -type f 2>/dev/null
   git branch --show-current
   ```

   Until 0.5 has decided, a stop writes its `[blocked]` line (`finalize: Step 0`) only when the list
   has exactly one `active` file and its `pr` is null or absent; the line goes into the `gate.md` next
   to it. In any other case report the stop in the conversation only: the run may be another one's.
2. **Resolve the argument.** Optional: an Issue number (digits only) or an Issue URL
   (`https://github.com/<owner>/<repo>/issues/<digits>`, owner and repo in the shape of the Rules in `SKILL.md`). Stop if it
   is neither. In the chain it may be the number that `/forge:develop` used for `<key>`: nothing more
   to resolve.
3. **Pre-flight: the tools**, before anything that calls `gh`. `/code-review` and `/security-review`
   are not checked here: Steps 3 and 4 try them.

   ```bash
   git rev-parse --is-inside-work-tree
   command -v gh
   gh auth status
   ```

   If any fails, report exactly what is missing (translated; command names as they are), then stop
   (with a `[blocked]` line, `finalize: Step 0`, where 0.1 allows one):

   ```
   ⚠️ /forge:finalize cannot run — missing:
     • git  →  run it inside a git checkout
     • gh   →  install the GitHub CLI, then run `gh auth login`
               (in a cloud session: what `gh auth status` printed)
   ```

4. **Name the checkout's repository.** Ask `gh` from `<top>` and check the shape of the answer. It is
   the `<owner>/<repo>` of every `-R`; never take it from an Issue or a PR text.

   ```bash
   gh repo view --json nameWithOwner --jq .nameWithOwner
   ```

   If `gh` cannot say (not signed in, several remotes and no default), do not run `gh repo
   set-default`: changing the git configuration is the user's decision. Alone, ask which repository
   it is, and stop without an answer. In the chain stop (a `[blocked]` line where 0.1 allows one). An
   argument URL of another repository (compared without regard to case) is allowed (the body then says
   `Related:` and does not close it), but say so.
5. **Decide: alone or in the chain, and that no other run is live.** Decide by the PR, never by the
   `branch` key of `active` (a run can change branch):
   - No `active` file: you are **alone**.
   - Two or more: name their paths and stop. Write no line: none is known to be yours.
   - Exactly one, `pr` null or absent: you are **in the chain**, and its directory is `<run>`.
   - Exactly one, `pr` a number (an integer, or a string of digits): ask for the open PRs of the
     current branch:

     ```bash
     gh pr list -R '<owner>/<repo>' --head '<branch>' --state open --json number --jq '.[].number'
     ```

     `<branch>` is the answer of `git branch --show-current`, must be `A-Za-z0-9._/-` and not start with
     `-`. If `pr` is one of the numbers printed, you are **in the chain**. If it is not, another run is
     live: name its path and its `pr`, and stop, writing no line to it. If the PR cannot be looked up
     (no branch, a bad name, `gh` cannot answer), stop in the same way and say that.
6. **Find or make `<run>` (alone only; in the chain it is the directory of `active`).** The key is the
   first that applies:
   - `issue-<n>` for the Issue of the argument;
   - `issue-<n>` for the first Issue address of this checkout's `<owner>/<repo>` that the branch's open
     PR closes (`gh pr list -R '<owner>/<repo>' --head '<branch>' --state open --json
     number,closingIssuesReferences`);
   - the directory of this branch's earlier run (`progress.md` has the line `- Branch: <branch>`; Grep
     tool in `<top>/.forge/develop/<owner>/<repo>/`; exactly one match);
   - `pr-<n>` for that PR;
   - the branch name with `/` written `-` (letters, digits, `.`, `_`, `-` only, else ask).

   Make the directory, `<run>/finalize/`, and the ignore file that keeps `.forge/` out of every commit
   (never edit the repository's own ignore files):

   ```bash
   mkdir -p '<run>/finalize'
   [ -f '<top>/.forge/.gitignore' ] || printf '*\n' > '<top>/.forge/.gitignore'
   ```

   In the chain, make `<run>/finalize/` only. If the path of `<run>` holds a `'`, a `$`, a backtick or a
   `\`, use the file tools for those files and skip the commands that name them.
7. **In the chain, write the stage** (the forge hooks read it). Alone, write nothing:

   ```bash
   printf 'finalize\n' > '<run>/stage'
   ```

8. **Find the design and the plan** (each may be missing; say so, never guess). When
   `<run>/local-docs.md` exists, its `- Design:` and `- Plan:` lines are the paths, and these files are
   never committed. Otherwise search by the Issue address: the `- Issue:` line of `<run>/trace.md` (Read
   tool), or with no trace the Issue of the argument or of the PR (0.6). Use it only if it has nothing
   but `A-Za-z0-9._:/-` and starts with `https://`; with no address look for neither. The design is the
   file under `docs/forge/specs/` (glob `*-design.md`) with the line `- Issue: <address>` (match the
   whole line, so that `/issues/1` does not match `/issues/12`; write the address's `.` as `\.`;
   several files: the latest date in the name). The plan is the file under `docs/forge/plans/` with the line ``**Spec:** `<the design's path>` ``.
9. **Check what the push needs, then record the starting tree.** Read Part A of 2.1 in
   `references/2-pull-request.md` now and do it: the branch, the default branch, the remote, the fetch
   and the count. Then, before any check runs, record the tree, so that Step 2 can tell what the checks
   changed:

   ```bash
   git -c core.quotepath=false status --porcelain -z -uall --no-renames | tr '\0' '\n' > '<run>/finalize/status-before.txt'
   ```
