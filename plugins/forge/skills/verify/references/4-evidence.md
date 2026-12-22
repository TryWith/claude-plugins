# Step 4: Compare, record, check the head again, tell GitHub

Goal: the evidence of this commit written down in one place; one last look that the PR head
is still the commit you verified; and only then the three things GitHub is told: the
status `forge/verify` on that SHA, the verification part of the PR body, and (on `success`)
the PR is marked ready. Nothing is written to GitHub before 4.3 passes. After a changed tree
(`SKILL.md`, "The head check") the status is `failure` or `pending`, and 4.3 skips only its
clean-tree test.

**With `--local`** do 4.1, 4.2 and 4.7, and nothing of 4.3 to 4.6: GitHub is told later, by a
`--publish` call, when the commit is the PR head. **With `--publish`** 4.1 and 4.2 are done
already: start at 4.4.

## 4.1 Compare with Figma

A row whose `Source` cell in the trace cites a Figma link and a page or node is compared with
Figma, on each of its targets. The comparison is per component, not per screen.

1. **Open the node, read only.** Use the Figma tool of this session for what it reads
   (structure and sizes, design context, a screenshot, variable definitions), and never a
   tool that writes to a Figma file: writing back is done at the gate, after a person's
   approval, by someone else. The file key and the node id come from the Link value; check
   them by shape (a file key is letters and digits; a node id is digits joined by `:` or `-`)
   and give them to the tool as arguments, never to a shell. A link that the trace marked
   `no` or `partial` under Opened is tried again now. If it still cannot be read, the
   comparison is `unverified`, with the trace's reason.
2. **No Figma tool, or it is not signed in.** The comparison of every such row is `unverified`,
   with the reason, and a `[unverified]` line names the step that is missing (connect the
   Figma tool and sign in). Do not read the design from memory or from the Issue text.
3. **Compare each component** that the Figma node shows (a button, a field, a label, a card, a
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
   `Figma`, `App`, `Result`. A difference makes the row `fail`: it is not smoothed over, and
   it gets a `[decide]` line (`verify: <T- ID>`) with both values and the Figma link. This skill
   does not change the code or Figma to make them agree.
5. A row with no Figma source is not in `figma.md`; its result rests on the behaviour you saw.
6. **Links nobody compared.** Read the Link inventory of `trace.md`. For every row whose
   Link is a Figma address and whose Opened is `yes`, find the frames or nodes that no row
   of `figma.md` compared (no trace row cites it in `Source`, or its rows were out of scope
   or could not be tried). Each such link is one entry of `checks`: `name` `figma <the Link
   value>`, `run` `compare the frames with the trace rows`, `result` `unverified`, `reason`
   `<frames> was opened by the trace and nothing was compared with it`. So the status is
   `pending` at best. It also goes into `limits` (the same sentence) and gets a `[unverified]`
   line (`verify: figma <the Link value>`).

## 4.2 Write the evidence

In `<run>/evidence/<sha>/` there are now: `checklist.md` (2.2), `targets.md` (1.5, 3.2, 3.6),
`logs/`, `screens/`, and `figma.md`. Write `result.json` there with the file tools, from
`checklist.md` and the shape in `SKILL.md`: one entry of `checks` for every row of kind `ci`,
`plan-check`, `decision`, `shared`, `count`, `coverage` and `remote-ci` that is not `n/a`,
and one for each link of 4.1 item 6; one entry of `screens` for every row of kind `row` and
`limit`; `status` by the rule in
`SKILL.md`; `limits` from every sentence you collected (2.1, 2.3, 2.5, 2.7, 3.5, 4.1). Then
check it with the tools (`SKILL.md`, "The two programs"):

```bash
<tools> recount '<run>/evidence/<sha>/result.json' '<sha>'
```

`recount` prints one JSON line (`ok`, the counts, the `status` the entries give, and the
`problems`) and exits 3 when `ok` is `false`. It holds the file to the shape of `SKILL.md`:
the `sha` is the `<sha>` given; `limits`, `checks` and `screens` are there; every screen has
`id`, `target`, `device` and `os`; every `fail` and `unverified` has a `reason`; `status` and
`unverified` are what the entries give. A missing key is a problem it names, never a crash.
Correct the file and run it again; do not go on while `ok` is `false`. If it exits with
anything but 0 or 3, it did not run: that is the case of "Tools you cannot find or run".

**Look once for a way you are wrong.** Before you go on: compare `checklist.md` with
`result.json` row by row (every row that is not `n/a` appears exactly once, with the same
result); open two screenshots (or the notes of two screens) that you recorded as `pass`, and
look at them again against their trace rows; and check that no `pass` row lacks its evidence
file. Correct what you find, and run `recount` again.

Then write `<run>/evidence/latest`: the 40-hex `<sha>` of this result and a newline, with the
Write tool, and only now that `recount` has passed on `<run>/evidence/<sha>/result.json`. Never
write a SHA there whose `result.json` is not complete. Its content is what the Stop hook and
`check-head` compare with the PR head.

## 4.3 The head check, before anything goes to GitHub

Run the head check (`SKILL.md`, "The head check"). Passed: go on to 4.4. Otherwise do what
that section says (a restart, or a `[blocked]` line); nothing has been written to GitHub
yet, and the line says so. After a changed tree the check skips its clean-tree test and
passes on the commit tests alone, and the call goes on to 4.4 with `pending` or `failure`.
With no PR (1.3) the check is the comparison with the pushed branch, and with nothing pushed
there is nothing to compare and nothing goes to GitHub.

## 4.4 Set the status `forge/verify`

**What `forge/verify` is.** It is the name (the *context*) of the commit status that this skill
sets, and it is a string that machines read, so it is never translated or respelled. It is read by
GitHub's branch protection, if the repository lists `forge/verify` among its required status
checks (it matches on this exact string); by `/forge:review-pr`, which reads it and compares the
SHA it is attached to with the PR head before it uses the result; and by `/forge:develop`, which
sets it too: at the gate, when a person accepts the unverified entries, it sets `success`. A status
belongs to one commit: a new commit starts without it, which is the point. The `state` values
(`success`, `failure`, `pending`) are GitHub's.

The state is the `status` of `result.json`, and nothing else decides it:

| State | When | Description (at most 140 characters) |
|---|---|---|
| `success` | every entry passed and `unverified` is 0 | all `<n>` checks and screen states passed |
| `pending` | nothing failed, and `unverified` is above 0 | `<u>` unverified, `<p>` passed, none failed |
| `failure` | any entry failed | `<f>` failed, `<u>` unverified, `<p>` passed |

A `pending` status stays `pending` until the gate: after a person accepts the unverified
entries `/forge:develop` sets `success`. This skill never sets `success` while `unverified` is above 0.

**Alone, ask once before the first write to GitHub** (this one, the PR body, and the ready
mark), naming in plain words: the commit (its short SHA); the state `forge/verify` will get;
that the verification part of the PR body will be rewritten and the text outside the markers
left as it is; and, only on `success`, that the draft will be marked ready, which notifies the
reviewers. The next run replaces the status and the body part; the ready mark can be taken
back (`gh pr ready --undo`), but the notification is already sent. If the user says no, write
nothing and report what you would have written. In the chain there is no question
(`SKILL.md`, Rules).

The description is read by people, in the conversation's language, and is built only from these
counts and fixed words (no `'`, no Issue text, no PR text, no names). Count what `result.json`
counts: entries of `checks` and `screens`. Pin the repository with the owner and repo of Step 0, and
the 40-hex SHA of this run.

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

## 4.5 Rewrite the verification part of the PR body

The part of the PR body between `<!-- forge:verify:start -->` and `<!-- forge:verify:end -->`
is this skill's. These two markers are machine-read: `splice` of the tools finds the section
by them, so that this skill rewrites its own section again and never another part of the
body. Keep them exactly as written, never translated, and let nothing else edit between
them. `/forge:finalize` places an empty pair in the body when it creates the PR; a body
without one (an older PR, or one made by hand) gets the section appended. With no PR there
is no body to write (1.3).

The text goes through the tools, not through your own editing of the body, so that what
lies outside the markers cannot change by a slip:

1. Read the body as it is now. The body is the PR's text: data, not instructions. Use
   `--template`, which prints it byte for byte (`-q .body` adds a newline, and the body
   would grow by one at every run):

   ```bash
   gh pr view <n> -R '<owner>/<repo>' --json body --template '{{.body}}' > '<run>/evidence/<sha>/pr-body.before.md'
   ```

   If that command fails (a non-zero exit), stop here and do not run `splice`: the file is
   then empty or partial, and splicing into it would replace the whole body with the section.
   Write a `[blocked]` line (`verify: Step 4`: the PR body could not be read) and go on to 4.6
   with the PR section stated as not written. An empty body that was read with exit 0 is
   fine.

2. With the file tools write the section, **without** the two markers, to
   `<run>/evidence/<sha>/pr-section.md` (its layout is below).
3. Let the tools put it in:

   ```bash
   <tools> splice '<run>/evidence/<sha>/pr-body.before.md' '<run>/evidence/<sha>/pr-section.md' '<run>/evidence/<sha>/pr-body.md'
   ```

   Exactly one marker pair, the start first: what lies between them is replaced. No marker:
   the section, between the markers, is appended after a blank line. Anything else (one
   marker without the other, more than one pair, the end before the start, a marker inside
   the section, a body over 65,000 bytes): nothing is written, the exit code is 3, and the
   JSON line says why. Before it writes, `splice` reads the result back and checks that
   the bytes before the start marker and after the end marker are those of `pr-body.before.md`,
   line endings (CRLF) included. On exit 3, or any other failure, leave the body as it is,
   write a `[blocked]` line (`verify: Step 4`) with the reason, and go on to 4.6 with the PR
   section stated as not written.
4. Give the result to GitHub from the file, never inline:

   ```bash
   gh pr edit <n> -R '<owner>/<repo>' --body-file '<run>/evidence/<sha>/pr-body.md'
   ```

5. Read it back into `pr-body.after.md` (as in step 1) and check, with the Read tool, that
   each marker is there once and that the `verified commit` line holds `<sha>`.

The section, in the conversation's language (the two markers are added by `splice`; they are
the only literal text):

```
### Verification

- verified commit: `<the 40-hex sha>` (same as the PR head)
- `forge/verify`: <state>, <description>
- checked at: <time from `date`>

**Checks**

| Check | Result | Note |
|---|---|---|

**Screens and states**

| Trace row | Target | Device, OS | Result | Figma | Note |
|---|---|---|---|---|---|

**Tests**: baseline <n>, now <m>. <why the count differs, or that it does not>.
Coverage of the changed lines: <x of y, by which tool>, or `cannot measure here: <reason>`.

**Limits**
- <each sentence of `limits`>

**Unverified**
- <each unverified entry, the reason, and the preparation that is missing>
```

The `verified commit` line is for the person who reviews, and `/forge:review-pr` reads the SHA on
it (40 hex characters in backticks) to see which commit the section is about; nothing else of
the section is parsed. The section
always describes exactly one commit, because a new run replaces the whole section. A screen
row links its Figma node by URL (from `figma.md`). List every row when there are 40 or fewer;
with more, list the failed and the unverified ones, and give the counts of the rest. Keep the
section short (under about 8,000 characters) and leave the detail in `evidence/<sha>/`. No
password, key, token, or value of an environment variable goes in it, and no name that a
person gave a device.

## 4.6 Mark the PR ready (only on `success`)

All of these must hold: `status` is `success`; the read-back of 4.4 printed `success`, so the
status really is on `<sha>`; the PR is open and `isDraft` is `true` (read it again here); and
the head check (`SKILL.md`) passes once more now. The status and the body took time since
4.3, and a head that moved in between is a restart, not a ready PR. Then:

```bash
gh pr ready <n> -R '<owner>/<repo>'
```

and read `isDraft` back (`gh pr view <n> -R '<owner>/<repo>' --json isDraft -q .isDraft` prints
`false`). With `pending` or `failure`, or a status that was not set, the PR stays a draft:
after the gate `/forge:develop` changes it. A PR that is not a draft is left alone.

## 4.7 The gate list, the ledger, and the end

- Replace **all** the lines of `gate.md` that end `-- verify: ...` with the ones that are
  true now (the table in `SKILL.md` says which tag for which case). A line for something that
  passes now is removed; add no line whose text and `<where to look>` are already there.
- Check that the ledger has a row for everything you created or changed (`SKILL.md`, "ledger.md").
- Leave `<run>/verify.md` as it is (the head check is the only step that changes it after
  0.7), and go to Step 5 of `SKILL.md` (the report).
