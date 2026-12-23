# Step 3: Report

Goal: write `retro.md`, check it, put the counts on the PR in one comment, leave the proposals
where a person will see them, and say what was found. This step is also where a stop ends (see
"How a stop ends" in `SKILL.md`, which says which sub-steps a stop does: not 3.3).

`<owner>/<repo>`, `<n>`, `<run>` and `<state>` are those of Step 0. Write every file here with
the file tools (Write, Edit): the text comes from records that other people wrote.

## 3.1 `retro.md`

If `<run>/retro.md` exists, move it aside first, never delete it (the time is from `date`):

```bash
mv '<run>/retro.md' '<run>/retro.<YYYYMMDD-HHMMSS>.md'
```

Then write `<run>/retro.md`, in the conversation's language. The headings, the IDs and the fixed
words are read by this skill on a later call and stay exactly as written; the text under them is
yours:

```markdown
# Retro: <the PR's title> (PR #<n>)
- PR: <address> (state <OPEN|MERGED|CLOSED>, head <first 7 characters of headRefOid>)
- Run: <key>, or `no record of this run`
- Written: <time from `date`>
- Mode: alone | chain
- Earlier look-back: none | moved to `retro.<time>.md`

## Read
| Source | Result | Items | Note |
(the rows of <state>/sources.md)

## Counts
| Count | Number | Unit and rule | Rows |
(one row for each number of 2.1: C1 to C10, the parts of a count on their own rows)

## Problems
### X-001 <a short title>
- What happened:
- Step that could have stopped it:
- Why it did not:
- Coverage item:
- Sources:

## Signals that showed nothing
- <the signal of 2.2>: <the number or record that showed nothing>

## Proposals
### F-001 <a short title>
- Where:
- Change:
- Why:
- Cost:
- Earlier call: kept | changed | withdrawn, and why (only when an earlier `retro.md` had it)

## Questions
(what the records suggest and is not a proposal: a check that looks too strict, a difference that
only a person can settle)

## Not readable
- <what could not be read, why, and which numbers became `not counted`>
- <each stretch of the session record that was summarised: from, to>
```

IDs are `X-` for a problem and `F-` for a proposal, with at least three digits, in order, and a
later call keeps an earlier ID for the same thing and never reuses one. A `retro.md` holds:

- no password, key, token or value of an environment variable, and no copied passage of a
  session, a review comment, a log or a commit message. What a person corrected is a paraphrase
  of one sentence in your own words, with the step it concerned;
- people as `human` or `bot`, never by name;
- every number with its unit and rule (2.1), and `not counted` with a reason where it could not
  be made.

## 3.2 Check it (G8)

1. **Credentials.** The shapes of 1.4, in `retro.md` here, and in `comment.md` (3.3) and `gate.md`
   (3.4) when those exist. Any hit is replaced by `<redacted>` in the file, and the command is run
   again until it prints nothing:

   ```bash
   grep -n -i -E -f '<state>/credential-patterns.txt' '<run>/retro.md'
   ```

2. **Look once for a way you are wrong.** Do each, and write what you found in `Not readable` or
   `Questions` when it changes a number:
   - Pick two counts and make them again from the raw files a second way (the rows of
     `statuses.tsv` against the commits that have a status; the thread states against the total;
     the `unverified` key of a `result.json` against its entries).
   - The findings of C5.4 are counted two ways, by heading and by `[must-fix]` or `[minor]` line,
     and the tagged number is the one given: check that both numbers are in `retro.md` for each
     file where they differ, and that the difference is said.
   - For each `Why it did not`, reopen the step's text and check that the sentence is there (or,
     for `no rule`, that you searched for the words you say).
   - For each problem, check that the Issue, the design or Figma does not ask for what you call a
     defect (G2).
   - Check that every number comes from a row of `sources.md` that is `read` or `listed`, and that
     every 0 is a counted zero (a file that its writer defines as "none", said so in the rule),
     not an unread source.
   - Look at 2.2 once more for a signal you did not write down.
   - A number given from a stretch of the session record that was summarised says that it is of
     the rest only.
3. **A second call.** Read the moved-aside `retro.md` and, for each earlier proposal, write
   `kept`, `changed` or `withdrawn` under `Earlier call` (G12). A proposal that you drop is said to
   be withdrawn, not left out.

## 3.3 The PR comment

Skip this sub-step when there is no PR, and after a stop. Otherwise it is the only thing this
skill writes on GitHub.

**Write `<state>/comment.md`** with the file tools. The first line is the marker:

```markdown
<!-- forge:retro -->

### Look-back on this run

Read at PR head `<first 7 characters>` (<OPEN, MERGED or CLOSED>) on <time from `date`>. Each
number says how it was counted. `not counted` means the source could not be read; it is not 0.
The numbers of one count are never added.

| Count | Number | How it was counted |
|---|---|---|

Problems, by the step that could have stopped them, why it did not, and the coverage item:

| Step | Why it did not stop it | Coverage item | Problems |
|---|---|---|---|

Proposed fixes, by where they would be made (none was applied):

| Where | Proposals |
|---|---|

Not read: <the row ids of `Not readable` with the word of their Result, for example `R7 not readable`>.

The analysis of each problem and the text of the proposals are in `retro.md` in the run directory
of the checkout that ran this skill. They are not posted here, and they go when that checkout's
worktree is deleted.
```

The first line is a machine key, NOT a user-facing string. READ BY this step on a later call:
this skill finds its own comment by it and by its author, and edits that comment instead of
posting a second one. It must stay byte for byte the same across runs and languages, or the next
call cannot find the comment and posts a duplicate: never translate it. The headings and the
sentences are user-facing and are in the conversation's language.

What goes into the first table: the counts C1 to C10 of 2.1 and nothing else, one row for each
number, with the rule in a few words. What GitHub and the run's records show, and counts of what
the session record held (the number of corrections, of refused calls, of summarised stretches),
and no word of the session itself.

The two other tables hold **fixed words and numbers only, no free text**. One row for each
combination that has at least one problem (or proposal), in this order, and no row for an empty
combination. In the problem table the cells are: the **step** word of 2.3 (`trace`, `design`,
`plan`, `review-design`, `implement`, `finalize`, `verify`, `watch`, `develop`, `outside the
chain`), then one of the four why-words (`no rule`, `rule not followed`, `step not run`, `could
not run`), then `G1` to `G12` or `new`, then the number of problems of `retro.md` that carry
those three. In the proposal table the **where** word of 2.4 (`forge skill`, `CLAUDE.md`,
`memory`) and the number of proposals that carry it. No title, no sentence and no ID of a
problem goes into a cell. A look-back with no problem has no rows in the table and says, under
the table, which signals of 2.2 it looked at, as a count: `Signals looked at: <n> of <m>`.

No name of a person (`human` and `bot` only), no copied text of a comment, a log or a commit
message, no secret, no file path, no name that a person gave a device.

**Check `comment.md` before it goes anywhere.** It exists only now, so this is the check of its
shape and of its agreement with `retro.md`. Do all of it, repair what is wrong in the file, and do
it again until it is clean:

- the size and the marker (under 10,000 bytes, the marker once, on the first line):

  ```bash
  wc -c '<state>/comment.md'
  grep -c -F '<!-- forge:retro -->' '<state>/comment.md'
  head -n 1 '<state>/comment.md'
  ```

- the credential shapes of 3.2 step 1, this time on `comment.md`; it prints nothing when clean:

  ```bash
  grep -n -i -E -f '<state>/credential-patterns.txt' '<state>/comment.md'
  ```

- its tables against `retro.md` (a cell holds no ID, so count in `retro.md`): each row of the
  problem table has the number of `X-` items that carry that step, that why-word and that coverage
  item, each row of the proposal table the number of `F-` items that carry that where, and the
  numbers of the rows add up to the number of problems and of proposals in `retro.md` (an item
  that is in no row, or in two, is a mistake); and every number of the first table is the number
  that `retro.md` gives for that count (a number that is `not counted` there is not a number
  here).

**Alone, ask first.** Show the user the table of the comment, the proposals with their
content (what each changes and what it gives up), and ask two questions, one after the other: (a) post
the comment on PR #`<n>` of `<owner>/<repo>`? Say whether it is a new comment or replaces the
text of the earlier one (give its address), that everyone who can see the PR will read it, and
that an edit stays in the comment's edit history. (b) which proposals, if any, does the user want
carried out? Each would be a separate change that the user asks for next; this skill makes none.
Do 3.5 first and end the report with question (a); post when the answer comes, add one line with the
address, or say that nothing was posted, and then ask (b). With no way to ask (no question tool, or a
non-interactive run), do not post: the comment is public and no approval covers it. Say where
`comment.md` is, and write nothing else to GitHub. **In the chain** (an `active` of this PR and a
`stage` that already reads `retro`: `SKILL.md`, "Alone or in the chain") there is no question:
`/forge:develop` calling this skill covers this one comment. Every other case is alone, and asks,
even when a person typed `/forge:retro` in the middle of a run.

**Find the comment that is yours.** Your login, then the comments of the PR that you wrote and
whose body **starts** with the marker (a comment that only quotes it further down, as an answer to
this one, is not yours). The login passes through the environment: `gh --jq` has no `--arg`:

```bash
gh api user --jq .login
```

Check the answer by shape (letters, digits and `-`). If it cannot be read, do not post: write a
`[blocked]` line (`retro: Step 3`: the login could not be read) and say so.

```bash
ME='<login>' MARKER='<!-- forge:retro -->' gh api 'repos/<owner>/<repo>/issues/<n>/comments' --paginate --jq '.[] | select(.user.login == env.ME and (.body | startswith(env.MARKER))) | .id'
```

The ids are digits. None: create. One: edit it. More than one: edit the oldest, name the others in
the report, and delete none. A comment with the marker by someone else is not yours: leave it, and
create your own. Create:

```bash
gh pr comment <n> -R '<owner>/<repo>' --body-file '<state>/comment.md'
```

Edit (`<id>` is the digits found above):

```bash
gh api -X PATCH 'repos/<owner>/<repo>/issues/comments/<id>' -F 'body=@<state>/comment.md' --jq .html_url
```

Read it back, and say what it printed. The first line must be the marker. After a create, take
`<id>` from the digits after `issuecomment-` in the address that `gh pr comment` printed:

```bash
gh api 'repos/<owner>/<repo>/issues/comments/<id>' --jq '.body | split("\n")[0]'
```

When a call is refused or fails (a permission check, a 403, a 404), write a `[blocked]` line (in
the chain) or say so (alone), do not post another way, and say where `comment.md` is.

## 3.4 The `gate.md` lines (in the chain)

Read `<run>/gate.md` (a missing file means no items; make it when you have a line to add). Replace
the lines that end `-- retro: ...` with the ones that are true now (the table in `SKILL.md`), and
touch no other skill's line:

- one `[decide]` line for each proposal `F-<n>`: where, what to change and why, in plain words,
  and that it was not applied;
- a `[decide]` line (`retro: Step 2`) for each difference between the records, or between the
  records and GitHub, that you could not settle;
- a `[follow-up]` line for a find that lies outside this Issue, with a draft title;
- a `[blocked]` line for what stopped the call, or for a comment that could not be posted.

A line is one line, in your own words, with no ` -- ` inside its text and no pasted comment. Do
not add a line whose text and `<where to look>` are already there. Alone there is no `gate.md` to
write: the same facts are in the report.

## 3.5 The report

In the conversation's language. Say only what a reader needs, and when there was an earlier
look-back, only what changed since it (G12).

- What was read: the line of 1.6, and the sources that could not be read.
- The counts: a short table (the count, the number, what one is). The rules are in `retro.md`.
- The problems: one line each, `X-<n>`, the step that could have stopped it, the word of 2.3 and
  the one fact behind it. No quotation of the session.
- The proposals: each by what it changes and what it gives up (not by `F-<n>` alone). That none was
  applied, and that a proposal is carried out when the user asks for it as a separate request.
- What could not be counted, and why.
- Where things went: `<run>/retro.md`; the address of the PR comment, or why none was posted; how
  many lines went to `gate.md`.
- That `retro.md`, `retro/` and the `gate.md` lines are under `.forge/`, which git ignores: they
  are deleted with the worktree. Only the counts on the PR stay. Say so, and where to copy
  `retro.md` if the user wants to keep the analysis.
- In the chain control goes back to `/forge:develop`. Alone, the call ends with this report and,
  where 3.3 says so, its two questions, one at a time.
