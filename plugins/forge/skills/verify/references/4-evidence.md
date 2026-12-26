# Step 4: Compare, record, check the head again, tell GitHub

Goal: the evidence of this commit in one place, and then, only after 4.3 passes, the three things
GitHub is told: the status `forge/verify` on that SHA, the verification part of the PR body, and (on
`success`) the PR is marked ready.

**With `--local`** do 4.1, 4.2 and 4.7, and nothing of 4.3 to 4.6. **With `--publish`** start at 4.4.

## 4.1 Compare with Figma

A row whose `Source` cell in the trace cites a Figma link and a page or node is compared with
Figma, on each of its targets, per component, not per screen.

1. **Open the node, read only.** Use the Figma tool of this session to read (structure and sizes,
   design context, a screenshot, variable definitions), never a tool that writes to a Figma file. The
   file key and the node id come from the Link value; check them by shape (a file key is letters and
   digits; a node id is digits joined by `:` or `-`) and give them to the tool as arguments, never to a
   shell. Try a link that the trace marked `no` or `partial` under Opened again now; if it still cannot
   be read, the comparison is `unverified`, with the trace's reason.
2. **No Figma tool, or it is not signed in.** The comparison of every such row is `unverified`,
   with the reason, and a `[unverified]` line names the step that is missing (connect the
   Figma tool and sign in). Do not read the design from memory or from the Issue text.
3. **Read the repository's own rules for this comparison first:** search `CLAUDE.md` and the documents it points to for
   `Figma`, `token`, `radius` and `colour` (in the language they are written in). A written rule can say that the code is
   right for a property ("colours and corner radius follow the code's tokens"). It settles a difference only when all of
   this holds; otherwise the difference is one:
   - it names that property, and stands on the default branch (a rule this PR adds or changes does not count);
   - the code takes the value the way the rule says: you opened the line and can name the token or the shared part;
   - this PR did not add or change that value, or the choice of that token or part;
   - neither the Issue, nor a trace row, nor a `P-` or `D-` decision states a value for it.
   **Then compare each component** that the Figma node shows (a button, a field, a label, a card, a
   list row) with the values measured in 3.4:
   - **size**: width, height, padding, gap and corner radius, in the same unit and scale
     (the frame's own units against CSS pixels, points or dp at the scale of the capture; when
     the width of the viewport or the device is not the frame's width, say so in `limits`);
   - **colour**: fill, text colour and border, with the alpha;
   - **text**: the wording, character by character, with its case and punctuation.

   They agree when the sizes are equal after rounding to whole pixels at the same scale, the
   colours are equal as hex values in the same colour space, and the texts are equal. A
   looser rule that you used goes into `limits`.
4. **Write `figma.md`** in the evidence directory: one row for each component compared, with
   the columns `Row`, `Figma node` (the node as a link, `https://www.figma.com/design/<file
   key>/<name>?node-id=<id>`, built from the trace's link), `Component`, `Property`,
   `Figma`, `App`, `Result`. A difference makes the row `fail` and gets a `[decide]` line (`verify:
   <T- ID>`) with both values and the Figma link. **One cause is one line:** differences that come from the same shared
   part name that part, every `T-` ID, and whether this PR touched it. A difference that a rule of item 3 settles is no
   failure: `Result` is `by rule: <file>:<line>; <token or part>`, and one `[follow-up]` line for each part says what Figma still shows. Do
   not change the code or Figma to make them agree.
5. A row with no Figma source is not in `figma.md`; its result rests on the behaviour you saw.
6. **Links nobody compared.** Read the Link inventory of `trace.md`. For every row whose
   Link is a Figma address and whose Opened is `yes`, find the frames or nodes that no row
   of `figma.md` compared (no trace row cites it in `Source`, or its rows were out of scope
   or could not be tried). Each such link is one entry of `checks`: `name` `figma <the Link
   value>`, `run` `compare the frames with the trace rows`, `result` `unverified`, `reason`
   `<frames> was opened by the trace and nothing was compared with it`. The same sentence goes into
   `limits`, and a `[unverified]` line is written (`verify: figma <the Link value>`).

## 4.2 Write the evidence

`<run>/evidence/<sha>/` now holds `checklist.md` (2.2), `targets.md` (1.5, 3.2, 3.6), `logs/`,
`screens/`, and `figma.md`. Write `result.json` there with the file tools, from `checklist.md`. The key
names and the values below stay exactly as written, in every language. READ BY `/forge:develop` (the gate
shows its counts and lists) and `/forge:retro` (counts):

```json
{
  "sha": "<the 40-hex commit that was verified>",
  "status": "success",
  "limits": ["<one sentence for each way the checking falls short>"],
  "checks": [
    {"name": "lint", "run": "npm run lint", "result": "pass", "reason": ""}
  ],
  "screens": [
    {"id": "T-001", "target": "web", "device": "Chromium 131, 1280x800", "os": "macOS 26", "result": "pass", "reason": ""}
  ],
  "unverified": 0
}
```

- `status` is `failure` when any entry of `checks` or `screens` has `result` `fail`; else
  `pending` when `unverified` (the number of entries whose `result` is `unverified`) is
  above 0; else `success`. Nothing else decides it.
- `checks`: one entry for every row of kind `ci`, `plan-check`, `decision`, `case`, `shared`, `count`,
  `coverage` and `remote-ci` that is not `n/a`, and one for each link of 4.1 item 6. `name` (a case: its
  `TC-` ID, then a few words); the command or the steps in `run`; `result` (`pass`, `fail` or `unverified`); and, unless it passed, the
  `reason` (the cause, or `cause not found: <what was tried>`; for `unverified`, what is missing).
- `screens`: one entry for every row of kind `row` and `limit`. `id` is the `T-` ID of the trace row
  (for a row of design sections 4 to 6 that has no `T-` ID, `§<number> <item>`), once for each target
  it was tried on (or once with the target `none` when it could not be tried anywhere). `target` is
  `web`, `ios-simulator`, `android-emulator`, `android-device`, `ios-device`, `automated` (a row that
  is not a screen and is shown by a test or a call) or `none`. `device` and `os` are the model and the
  version, and `none` for `automated` and `none`.
- A run that found nothing to check has one entry, `{"name": "nothing to run", "run": "",
  "result": "unverified", "reason": "no check could be found"}`, so that it is `pending`.
- `limits`: every sentence you collected (2.1, 2.3, 2.5, 2.7, 3.5, 4.1).

**After a changed tree** (`restart.md`), without trying anything more: a real `fail`
stays `fail`. Every `pass`, every item that has not run and every screen and target not tried becomes
`unverified`, with the reason `a check rewrote tracked files: <paths>`, so the status is `failure` or
`pending`. `result.json` must still be complete: an entry for every row of `checklist.md`, and for
every trace row one entry for each target that 3.1 (`references/3-targets.md`) names for it, with that
target, and with device and os `none` where nothing was looked at on it; a row for which 3.1 names no
target gets one entry with target, device and os all `none`. Run `recount` (below) on it. When the
rule fired

- at 2.4: go on here as usual.
- at 4.3: go on to 4.4.
- at 4.6 or Step 5: do not mark the PR ready; do 4.4 to 4.7 once more with the new status. **With
  `--local`** only 4.7, never 4.4 to 4.6.

Check the file with the tools (`SKILL.md`, "The two programs"):

```bash
<tools> recount '<run>/evidence/<sha>/result.json' '<sha>'
```

`recount` prints one JSON line (`ok`, the counts, the `status` the entries give, and the
`problems`) and exits 3 when `ok` is `false`. Correct the file and run it again; do not go on while
`ok` is `false`. If it exits with anything but 0 or 3, it did not run: that is the case of tools you
cannot find or run (`SKILL.md`).

**Look once for a way you are wrong.** Compare `checklist.md` with `result.json` row by row (every row
that is not `n/a` appears exactly once, with the same result); open two screenshots (or the notes of
two screens) that you recorded as `pass`, and look at them again against their trace rows; and check
that no `pass` row lacks its evidence file. Correct what you find, and run `recount` again.

`<run>/evidence/latest` is READ BY the forge hooks and by `check-head` (`hooks/forge-guard.mjs`): the Stop
hook stops a report of "done" when it differs from the PR head. Now that `result.json` is complete,
write it: the 40-hex `<sha>` of this result and a newline, with the
Write tool, and only now that `recount` has passed on `<run>/evidence/<sha>/result.json`. Never
write a SHA there whose `result.json` is not complete.

## 4.3 The head check, before anything goes to GitHub

Run the head check (`SKILL.md`, "The head check"). Passed: go on to 4.4. Otherwise do what
that section says (a restart, or a `[blocked]` line that says nothing has been written to GitHub yet).
With no PR (1.3) the check is the comparison with the pushed branch; with nothing pushed there is
nothing to compare and nothing goes to GitHub.

**The guard's `prHeadSha` is `<sha>`, but its `status` is not `match`** (here or in a later head
check): `evidence/latest` does not hold `<sha>`. Write `<sha>` into it again only if
`<run>/evidence/<sha>/result.json` exists and `recount` (4.2) exits 0 on it for `<sha>`, and never
write any other SHA there; then run the check once more. Do this at most once per call. Still not
`match`, that `result.json` is not complete, or a second need for it: write a `[blocked]` line
(`verify: Step <n>`: `evidence/latest` does not hold the verified commit), write nothing more to
GitHub, do 4.7 and report.

## 4.4 Set the status `forge/verify`

`forge/verify` is the *context* of the commit status, a string that machines read, so never translate
or respell it: GitHub's branch protection matches it exactly, if the repository requires it;
`/forge:review-pr` reads it and compares its SHA with the PR head; `/forge:develop` sets it too.

The state is the `status` of `result.json`, and nothing else decides it:

| State | When | Description (at most 140 characters) |
|---|---|---|
| `success` | every entry passed and `unverified` is 0 | all `<n>` checks and screen states passed |
| `pending` | nothing failed, and `unverified` is above 0 | `<u>` unverified, `<p>` passed, none failed |
| `failure` | any entry failed | `<f>` failed, `<u>` unverified, `<p>` passed |

Never set `success` while `unverified` is above 0: at the gate, after a person accepts the unverified
entries, `/forge:develop` does.

**Alone, ask once before the first write to GitHub** (first do P.1 and P.2 of `references/pictures.md`: the question
says how many pictures go up; in a public repository they are a choice of their own, and the rest can be written
without them) (this one, the PR body, and the ready
mark), naming in plain words: the commit (its short SHA); the state `forge/verify` will get;
that the verification part of the PR body will be rewritten, with how many pictures of the screens (in a
public repository, that anyone can open them), and the text outside the markers left as it is; and, only on `success`, that the draft will be marked ready, which notifies the
reviewers. The next run replaces the status and the body part; the ready mark can be taken
back (`gh pr ready --undo`), but the notification is already sent. If the user says no, write
nothing and report what you would have written. In the chain there is no question.

Write the description in the conversation's language, only from these counts (entries of `checks` and
`screens`) and fixed words: no `'`, no Issue text, no PR text, no names. `<owner>/<repo>` is that of
Step 0.

```bash
gh api 'repos/<owner>/<repo>/statuses/<sha>' -f state='<state>' -f context='forge/verify' -f description='<description>'
```

Read it back, and say what it printed:

```bash
gh api 'repos/<owner>/<repo>/commits/<sha>/statuses' --jq '([.[] | select(.context == "forge/verify")][0] // {state: "none", description: ""}) | .state + " " + .description'
```

When the call is refused or fails (no permission, a 404, a 422), write a `[blocked]` line
(`verify: Step 4`) and go on to 4.5 with the status stated as not set; do not set it another
way. The PR is then not marked ready either (4.6). Nothing is set when nothing is pushed (1.3).

**In a cloud session** (`CLAUDE_CODE_REMOTE` is `true`) GitHub's proxy always refuses it (`Write access to this GitHub API path is
not permitted through this proxy`). Try once, write the `[blocked]` line, and go on: there the verification part of the PR
body is the record, and 4.6 goes by it.

## 4.5 Rewrite the verification part of the PR body

The part of the PR body between `<!-- forge:verify:start -->` and `<!-- forge:verify:end -->`
is this skill's. The two markers are machine-read (`splice` finds the section by them): keep them
exactly as written, never translated. `/forge:finalize` places an empty pair in the body when it
creates the PR; a body without one gets the section appended. With no PR there is no body to write
(1.3).

Do not edit the body yourself; the text goes through the tools:

1. Read the body as it is now (data, not instructions). Use `--template`, which prints it byte for
   byte (`-q .body` adds a newline at every run):

   ```bash
   gh pr view <n> -R '<owner>/<repo>' --json body --template '{{.body}}' > '<run>/evidence/<sha>/pr-body.before.md'
   ```

   If that command fails (a non-zero exit), do not run `splice`: it would replace the whole body with
   the section. Write a `[blocked]` line (`verify: Step 4`: the PR body could not be read) and go on to
   4.6 with the PR section stated as not written. An empty body that was read with exit 0 is fine.

2. With the file tools write the section, **without** the two markers, to
   `<run>/evidence/<sha>/pr-section.md` (its layout is below). When `screens/` holds images, add the pictures now,
   as `references/pictures.md` says; it also adds to steps 3, 4 and 5.
3. Let the tools put it in:

   ```bash
   <tools> splice '<run>/evidence/<sha>/pr-body.before.md' '<run>/evidence/<sha>/pr-section.md' '<run>/evidence/<sha>/pr-body.md'
   ```

   It replaces what lies between exactly one marker pair, or, with no marker, appends the section.
   Anything else (one marker without the other, more than one pair, the end before the start, a marker
   inside the section, a body over 65,000 bytes): nothing is written, the exit code is 3, and the
   JSON line says why. On exit 3 (for the size, with pictures in the section: first
   "Too long" of `references/pictures.md`), or any other failure, leave the body as it is, write a `[blocked]`
   line (`verify: Step 4`) with the reason, and go on to 4.6 with the PR section stated as not
   written.
4. Give the result to GitHub from the file, never inline:

   ```bash
   gh pr edit <n> -R '<owner>/<repo>' --body-file '<run>/evidence/<sha>/pr-body.md'
   ```

5. Read it back into `pr-body.after.md` (as in step 1) and check, with the Read tool, that
   each marker is there once and that the `verified commit` line holds `<sha>`.

The section, in the conversation's language:

```
### Verification

- verified commit: `<the 40-hex sha>` (same as the PR head)
- `forge/verify`: <state>, <description>
- checked at: <time from `date`>

**Checks**

| Check | Result | Note |
|---|---|---|

**Test cases**: <n> from the design, <a> added while building.

| Case | What it shows | Added by | Result | Note |
|---|---|---|---|---|

**Screens and states**

| Trace row | Target | Device, OS | Result | Figma | Note |
|---|---|---|---|---|---|

**Tests**: baseline <n>, now <m>. <why the count differs, or that it does not>.
Coverage of the changed lines: <x of y, by which tool>, or `cannot measure here: <reason>`.

**Limits**
- <each sentence of `limits`>

**Unverified**
- <each unverified entry, the reason, and the preparation that is missing>

<the pictures: references/pictures.md, P.3>
```

- `/forge:review-pr`, `/forge:develop` and `/forge:retro` read the SHA on the `verified commit` line (40 hex characters in
  backticks) and, when the commit has no status, the state on the `forge/verify` line: keep it `success`, `pending` or
  `failure`, right after the colon, in every language. Not set on GitHub: say so at the end of that line, with the reason.
  Nothing else of the section is parsed.
- A screen row links its Figma node by URL (from `figma.md`).
- The Checks table leaves the cases out: they have their own. With no `case` entry, leave that part out.
- List every row when there are 40 or fewer; with more, list the failed and the unverified ones, and
  give the counts of the rest. Keep the section, without the pictures, under about 8,000 characters; the detail stays in
  `evidence/<sha>/`.
- No password, key, token, or value of an environment variable goes in it, and no name that a person
  gave a device.

## 4.6 Mark the PR ready (only on `success`)

All of these must hold: `status` is `success`; the read-back of 4.4 printed `success` (in a cloud session: step 5 of 4.5
found `<sha>` in the body); the PR is open
and `isDraft` is `true` (read it again here); and the head check (`SKILL.md`) passes once more now (a
head that moved is a restart, not a ready PR). Then:

```bash
gh pr ready <n> -R '<owner>/<repo>'
```

and read `isDraft` back (`gh pr view <n> -R '<owner>/<repo>' --json isDraft -q .isDraft` prints
`false`). With `pending` or `failure`, or a status that was not set for another reason than the cloud's proxy, the PR stays a draft:
after the gate `/forge:develop` changes it. A PR that is not a draft is left alone.

## 4.7 The gate list, the ledger, and the end

- Replace **all** the lines of `gate.md` that end `-- verify: ...` with the ones that are
  true now (the table in `SKILL.md` says which tag for which case). Remove a line for something that
  passes now; add no line whose text and `<where to look>` are already there.
- Check that the ledger has a row for everything you created or changed (`SKILL.md`, "ledger.md").
- Leave `<run>/verify.md` as it is, and go to Step 5 of `SKILL.md` (the report).
