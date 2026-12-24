# Step 3: Report

`<owner>/<repo>`, `<n>`, `<run>` and `<state>` are those of Step 0. Write every file here with
the file tools (Write, Edit).

## 3.1 `retro.md`

If `<run>/retro.md` exists, move it aside first, never delete it (the time is from `date`):

```bash
mv '<run>/retro.md' '<run>/retro.<YYYYMMDD-HHMMSS>.md'
```

Then write `<run>/retro.md`, in the conversation's language. The headings, the IDs and the fixed
words are read by this skill on a later call and stay exactly as written:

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
(what the records suggest and is not a proposal: a check of the repository that looks too strict, a difference
that only a person can settle)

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

1. **Credentials.** The shapes of 1.4, in `retro.md` here, and in `gate.md` (3.3) when it exists. Any hit is replaced by `<redacted>` in the file, and the command is run
   again until it prints nothing:

   ```bash
   grep -n -i -E -f '<state>/credential-patterns.txt' '<run>/retro.md'
   ```

2. **Look once for a way you are wrong.** Do each, and write what you found in `Not readable` or
   `Questions` when it changes a number:
   - Pick two counts and make them again from the raw files a second way (the rows of
     `statuses.tsv` against the commits that have a status; the thread states against the total;
     the `unverified` key of a `result.json` against its entries).
   - C5.4: for each file where the headings and the tagged lines differ, both numbers are in `retro.md` and
     the difference is said.
   - For each `Why it did not`, reopen the step's text and check that the sentence is there (or,
     for `no rule`, that you searched for the words you say).
   - For each problem, check that the Issue, the design or Figma does not ask for what you call a
     defect (G2).
   - Every number comes from a row of `sources.md` that is `read` or `listed`, and every 0 is a counted
     zero (a file that its writer defines as "none", said so in the rule), not an unread source.
   - Look at 2.2 once more for a signal you did not write down.
   - A number given from a stretch of the session record that was summarised says that it is of
     the rest only.
3. **A second call.** Read the moved-aside `retro.md` and, for each earlier proposal, write
   `kept`, `changed` or `withdrawn` under `Earlier call` (G12). A proposal that you drop is said to
   be withdrawn, not left out; so is an earlier one for a forge skill (2.4).

## 3.3 The `gate.md` lines (in the chain)

Read `<run>/gate.md` (make it when it is missing and you have a line to add). Replace the lines that end
`-- retro: ...` with the ones that are true now, in the format of `SKILL.md` (`gate.md`), and touch no other
skill's line:

| When | Tag | What goes on the line, and where |
|---|---|---|
| each proposal (`F-<n>` of `retro.md`) | `[decide]` | where, what to change and why, in plain words; it was not applied; `retro: F-<n>` |
| the records disagree with each other or with GitHub, and you could not settle it | `[decide]` | both sides in plain words; `retro: Step 2` |
| something found that lies outside this Issue (a defect of the repository that no comment asked about) | `[follow-up]` | a draft title for a new Issue and one sentence why; `retro: <X- ID>` |
| a refused call, or a stop after the run was known | `[blocked]` | what was stopped and why; it was recorded, not worked around; `retro: Step 3` |

Then run the command of 3.2 step 1 on `<run>/gate.md`, for your own lines.

Alone there is no `gate.md` to write: the same facts are in the report.

## 3.4 The report

**Give the look-back itself, not a summary that points to a file.** From `retro.md`, in the conversation's
language, in this order:

1. What was read: the line of 1.6, and what could not be read, with the numbers that became `not counted`.
2. **Counts**: a table (the count, the number, what one is). The counts that are 0 go on one line together.
3. **Problems**: every one, with its title, what happened, the step that could have stopped it and why it did not.
   None: which signals were looked at.
4. **Proposals**: every one, with where, the sentence to add, why, and what it costs. Say that none was applied. None:
   say so.
5. **Questions**, when there are any.
6. That nothing was posted on GitHub; that `<run>/retro.md` holds the same text, is not in git and goes with the
   worktree.

The rules of 3.1 hold here too: no secret, no name of a person, no quotation of the session. When there was an earlier
look-back, begin with what changed since it (G12), then give the rest.

In the chain control goes back to `/forge:develop`. Alone, when there is a proposal, end with one question: which ones,
if any, does the user want carried out? Each is a separate change that the user asks for next; this skill makes none.
