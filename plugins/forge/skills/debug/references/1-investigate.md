# Steps 1 to 6: from the symptom to a confirmed cause

## 1.1 The symptom, and whether it is a defect (Step 1)

1. Write down what happens and what was expected, where (screen, endpoint, job, test), for whom (role, data),
   in which environment (browser, OS, device, version) and since when. Take it from the Issue with its comments
   and images, or from the failing check's own output. `<run>/trace.md`, when it exists, has the sources.
2. Read the whole error, from the first one, with its stack trace; the last line is often a consequence.
3. **Is it what a source asks for?** Look at the Issue, the design, Figma and the repository's documents and
   tests for the expected behaviour. A source asks for what happens now: the result is `as specified`. Say
   which source, write the `[decide]` line, and go to 1.6. No source either way: go on, and say so.

## 1.2 Reproduce it (Step 2)

1. Take the smallest thing that shows it: an existing test, a new test in the throwaway worktree (1.4), a
   request, then the screen itself. A symptom on a screen is seen once on the screen, in the environment where
   it was reported; another browser or a simulator is not a substitute for it: name the difference.
2. **The environment.** Use the commands of `<run>/environment.md` when it exists. Otherwise use what already
   runs here, or start the least the reproduction needs by the repository's own steps. Before a command that
   connects to anything, find out where it points as section 1.5 of `implement/references/1-setup.md` says (the
   `implement` folder next to this skill's): its two programs, and its rule for a shared target. A command that has no
   local way is not run; the `[blocked]` line is yours (`debug: cause Reproduction`). Write a ledger row for whatever you start.
3. Run it until you can say how often it fails: once is enough when it fails every time; otherwise count, for
   example 3 of 10. An intermittent failure is a failure: look for what differs between the runs (order, time,
   leftover data, two things at once).
4. Write the exact steps, the data, the command and the output that shows it.
5. **It does not happen here.** Compare your environment with the reported one (version, data, role, settings,
   time zone, build) and remove the differences you can. Still not: the result is `not reproduced`. Say what
   you tried and what is needed (an account, a data set, a device, a log), and go to 1.6. Do not name a cause.

## 1.3 Narrow it down (Step 3)

Use the ones that fit, and keep the output of each:

- **Follow the wrong value back.** From the place where it shows, find who passed the value, and who passed it
  to them, until the first place where it is wrong. That place is the candidate, not the place that shows it.
- **Split the path.** Browser, API, service, database, or workflow, build, test: look at what goes in and out
  at each border and find the first border where it is wrong.
- **What changed.** `git log` and `git blame` on the lines involved, new dependency versions, settings,
  migrations. A version known to be good: `git bisect`, in the throwaway worktree only.
- **Compare with one that works.** A similar screen, call or test in the same repository: list every
  difference, small ones too, and do not dismiss one before you tested it. A part that came from a library or a starter
  project (a component, a theme, a template): compare it with the original too, at the version it was taken from (the installed
  package, else its public source, read only; not readable: write `original not read` and why). A difference is a
  candidate for 1.4, no more. When it turns out to be the place to fix, write the original's value under Where to
  fix, so that the design can offer "as the original".

## 1.4 One hypothesis at a time (Step 4)

1. Write it before you test it: "`<cause>` at `<path:line>`, because `<evidence>`; if so, `<test>` gives
   `<result>`".
2. Test it with the smallest change, one thing only. Prefer looking (a log, a debugger, a query that reads) to
   changing. A change to code, or an added log line, goes into a throwaway worktree, never into the checkout:

   ```bash
   mktemp -d
   git worktree add --detach '<that directory>/debug' HEAD
   ```

   It holds only what is committed. Uncommitted work that the failure is in (a task that stopped half-way): copy
   those files from the checkout into it first. Files that git ignores are missing too, also the overrides that point
   the app at a local target: before a command there connects to anything, repeat the target check of 1.2 for that
   directory, and set the local target on the command line. Not known to be local: do not run it.

   When the app can only run from this checkout: change only files that `git status --porcelain` does not
   list, write each path with the lines before and after into `<run>/causes/edits.md` **before** the edit, and undo it
   by editing the same lines back, then mark it `undone` there; `git diff --
   '<path>'` must then print nothing.
3. **Confirmed** needs both: with that one change the failure is gone, and without it the failure is back. For
   a cause outside the code (a setting, data, a version), change that one thing instead.
4. Wrong: write the result in the table, take the change out, and form a new hypothesis from what you learned.
   Never put a second change on top of the first.
5. **After three wrong hypotheses, stop and step back.** Read the evidence again from 1.2; question what you
   took for granted (the right version runs, the right file is loaded, the test tests what it says) and
   whether the structure itself is the problem (each change moves the failure somewhere else). Three more at
   most. Then the result is `cause not found`: say what is ruled out, what is still possible, and what would
   decide it.

The Hypotheses table: `# | Hypothesis | How it was tested | What happened | Held?`

## 1.5 Elsewhere, and where to fix (Step 5)

1. Search the code for the same pattern and for the other users of the faulty part (the Grep tool, or the
   language server). List each place, whether it fails too (tried, or not tried), and how you searched. None
   found: say what you searched for.
2. **Where to fix**: the place where the value first goes wrong, not where it shows. Name `path:line`, what has
   to be true there, what else uses it, and the test that fails now and must pass then. More than one
   reasonable place: name each with what it gives up; the design chooses.

## 1.6 Write, clean up, report (Step 6)

1. Write the file (layout in `SKILL.md`). Every heading stays; one that does not apply says why. Evidence is a
   command with its output, a capture, or a `path:line` you opened.
2. Clean up: `git worktree remove --force '<that directory>/debug'` (only the one you made), stop what you
   started unless the caller needs it, restore the data (ledger). `git status --porcelain` must print what it
   printed before Step 1.
3. Look once for how you are wrong: does the cause explain **every** part of the symptom, also why it does not
   happen elsewhere? If not, it is not the whole cause: go back to 1.3 or say what is unexplained.
4. Add the `gate.md` lines, in the chain and alone.
5. Report: the result, the cause in one or two plain sentences, a small picture of the path with the place
   where it goes wrong, how it was proven, where to fix it, the other places, and what is not verified. In the
   chain return to the caller. Alone, name the next step and do not start it: `/forge:design <n>` for an Issue
   (it reads `cause.md`); otherwise the fix the person can ask for.
