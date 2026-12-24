# Step 0: Set up

In this order. 0.1 is item 1 of this list, 0.2 item 2, and so on.

1. **Resolve the argument.** `--local` or `--publish` first, if it is there; after `--local` an
   Issue number (digits only) may follow, after `--publish` a PR number must. In the chain
   `/forge:develop` may pass the PR number, and `active` holds `pr`. Alone, the argument is
   optional: a PR number (digits only) or the URL of a PR
   (`https://github.com/<owner>/<repo>/pull/<n>`, with the shapes of the Rules in `SKILL.md`). Stop if it is neither.
   With no argument, the PR is the one of the current branch (1.1).
2. **Find out whether you are alone or in the chain.** List the `active` files of the
   worktree:

   ```bash
   TOP="$(git rev-parse --path-format=absolute --show-toplevel)"
   find "${TOP}/.forge/develop" -mindepth 4 -maxdepth 4 -name active -type f 2>/dev/null
   ```

   - Exactly one, and not for another PR (its `pr` is absent or equals the argument; with
     `--local`, which names no PR, its directory is `issue-<n>` for the number given, or no number
     was given): you are in the chain, and its directory is `<run>`.
   - One that is for another PR (another run), or two or more: name them and stop.
   - None: you are alone.
3. **Name the checkout's repository.** Ask `gh` from `<top>`; check the answer by
   shape (`<owner>/<repo>`, each part letters, digits, `.`, `_`, `-`, not starting with
   `-`). It is the `<owner>/<repo>` of every `-R` and of the status address. Do not
   take it from an Issue or a PR text.

   ```bash
   gh repo view --json nameWithOwner --jq .nameWithOwner
   ```

   If `gh` cannot say (not signed in, several remotes and no default), do not run
   `gh repo set-default` (it writes the user's git configuration). Alone, ask which repository it
   is. In the chain write a `[blocked]` line and stop. If the argument was a URL and its
   `<owner>/<repo>` is not this one (compared without regard to case), name both and stop.
4. **Find `<run>` (alone only; in the chain it is the directory of `active`).** The PR is
   the one the argument names or, with none, the open PR whose head is the current branch
   (the commands are in 1.1 of `references/1-baseline.md`). The key is `issue-<n>` for the
   Issue the PR closes, else `pr-<n>`, else, with no PR, the branch name with `/` written
   `-` (letters, digits, `.`, `_`, `-` only, else ask). With `--local <n>` the key is
   `issue-<n>` and nothing is asked. Otherwise ask GitHub which Issues the PR closes, and take the
   first address of the form `https://github.com/<owner>/<repo>/issues/<digits>` with this
   checkout's `<owner>/<repo>` (the digits are `<n>`; an Issue of another repository is not the
   key):

   ```bash
   gh pr view <n> -R '<owner>/<repo>' --json closingIssuesReferences --jq '.closingIssuesReferences[].url'
   ```

   When the directory is missing, make it with the ignore file, so that `git add` cannot sweep
   `.forge/` into a commit (never edit the repository's own ignore files):

   ```bash
   mkdir -p '<run>/evidence'
   [ -f '<top>/.forge/.gitignore' ] || printf '*\n' > '<top>/.forge/.gitignore'
   ```

   If the path of `<run>` holds a `'`, a `$`, a backtick or a `\`, the quotes in the
   commands here do not hold: use the file tools for those files and skip the commands
   that name them.
5. **In the chain, write the stage** (one word and a newline; the forge hooks read it).
   Alone, and with `--local`, write nothing:

   ```bash
   printf 'verify\n' > '<run>/stage'
   ```

6. **The trace.** Verify needs `<run>/trace.md`. Missing: alone, run `/forge:trace` with
   the Issue (or the PR, when there is no Issue) and let it finish. In the chain, write a
   `[blocked]` line (`verify: Step 0`) and stop. Never make the design or the plan here: without
   them, the checks that depend on them are reported as not done (2.1).
7. **Write `<run>/verify.md`** with the file tools: `restarts: 0` and `started: <time
   from date>`, one per line. Only here is the whole file written; a later change (a restart, a
   changed tree) edits its own lines with the Edit tool and keeps the others.

## `--publish`

It tries nothing again. Do 0.1 to 0.5 above and leave `<run>/verify.md` as it is.
Then all of these must hold: the head check passes with `<sha>` read from `<run>/evidence/latest`;
`<run>/evidence/<sha>/result.json` exists; `recount` (4.2) exits 0 on it. If they hold, do 4.4 to
4.7 (with the head check of 4.6), then the report. If not, say so and carry on as a plain call,
from 0.6. Never publish the result of one commit on another.
