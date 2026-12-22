# Step 2: Count and analyze

Goal: the numbers, each with the rule it was counted by; the problems, each with the step that
could have stopped it and why it did not; and the proposals. Nothing here changes the PR.

`<owner>/<repo>`, `<n>`, `<run>` and `<state>` are those of Step 0 of `SKILL.md`. Work from
`<state>/sources.md` and the files of Step 1, not from memory of them. `<sha>` is a 40-hex
commit name taken from a file name or a record, checked by shape before it goes into a command.

## 2.1 The counts

Every number is written with: its **unit** (what one is), its **rule** (what makes one count and
what does not), and the **rows** of `sources.md` it came from. A number whose source is `not
there` or `not readable` is `not counted: <why>`, never 0. The one exception is a record that its
writer leaves out when there is nothing to record (the last column of 1.2 says "none"): that is a
real 0, and the rule says that the file was not there. A call that failed, or an empty answer
where 1.3 says that empty is not a zero, is `not counted` too. A count that the API cut (250
commits, 50 comments in a thread) says so. The numbers of one count are of different things (a
thread, a review, a comment, a finding, a line): they are **never added**, and no total is given
unless the rule says so. The ten counts below are the ones the look-back gives; the first seven
are the ones the design asks for.

**C1. Rework** (R4, R7, R9, H1). Six numbers, never added, because they are different things:
1. fix rounds: the files `task-*-findings-*.md`, one for each round of must-fix findings that
   went back to the implementer, plus one if `final-findings.md` exists (the fix wave after the
   review of the whole branch). The findings in them are counted in C5, not here;
2. send-backs: the lines that start `send-back:` in every `task-*-sendbacks.md` (a message to the
   implementer before any review, because its report or record was incomplete; not a fix
   round);
3. re-sends: the lines that start `re-send:` in the same files (a review that was sent again,
   because it was of an old commit or was not whole; not a fix round, not a send-back):

   ```bash
   find '<run>/tasks' -maxdepth 1 -name 'task-*-sendbacks.md' -exec grep -h -c '^send-back:' {} + | awk '{n+=$1} END{print n+0}'
   find '<run>/tasks' -maxdepth 1 -name 'task-*-sendbacks.md' -exec grep -h -c '^re-send:' {} + | awk '{n+=$1} END{print n+0}'
   find '<run>/tasks' -maxdepth 1 -name 'task-*-sendbacks.md' -exec grep -h -c -v -E '^(send-back|re-send):' {} + | awk '{n+=$1} END{print n+0}'
   ```

   The third command counts the lines that start with neither prefix (a blank line is one):
   when it is not 0, say how many and that they are in neither number. `grep -c` prints 0 and
   exits with status 1 when nothing matches: the 0 is the number, not a failure (here and in the
   commands below). The commands use `find`, not a shell pattern: a pattern with no match is an
   error in some shells;
4. tasks withdrawn after a commit: the rows of `progress.md` whose `Status` is `withdrawn` and
   whose `Commit` is not `none`;
5. answers recorded at the gate: the lines of `answers.md`, by the kind of the ID (`T-`, `P-`,
   `D-`, `PL-`). Each can have sent a row back to the design or the plan, and the file does not
   say which did: this is not a count of rebuilds;
6. commits after the PR was opened: the rows of `commits.tsv` whose date is later than the PR's
   `createdAt`. Dates, not pushes: a rebase rewrites dates. Both are UTC `...Z` strings and compare
   as text:

   ```bash
   awk -F '\t' -v c='<createdAt>' '$2 > c' '<state>/commits.tsv' | wc -l
   ```

**C2. Re-verification** (H1, H6, R11). `statuses.tsv` has one row for each time the status
`forge/verify` was set on a commit. H6 asks for the commits that H1 listed, so every number here
that comes from `statuses.tsv` is `not counted` when H1 or H6 is `not readable` (a commit that H1
did not list has no status in the file). A row is a status setting, not a run of `/forge:verify`:
one run can set it more than once on a head:

```bash
wc -l < '<state>/statuses.tsv'
cut -f1 '<state>/statuses.tsv' | sort -u | wc -l
```

1. status settings: the rows;
2. commits verified: the different SHAs;
3. re-verifications: commits verified minus 1, not below 0 (every later commit had to be verified
   again);
4. settings on a commit that already had one: settings minus commits verified;
5. evidence directories: the directories of `evidence/` named by 40 hex characters (when this is
   not the number of commits verified, say so: a verification that set no status, or a status
   that has no record, is a find. Not a find: a directory whose `targets.md` says `local, before
   the push` and whose commit has no status. That was a round of fixing before the push; count these
   apart, as "rounds before the push");
6. restarts: the `restarts:` line of `verify.md` (how many times the PR head moved under the
   last call);
7. the final head: whether the PR's `headRefOid` is the SHA in `evidence/latest` with a
   `result.json`, and the newest status on the head (its first row in `statuses.tsv`) and the
   `status` of its `result.json`.

**C3. Unverified** (R11, R8, R10). The entries of a `result.json` whose `result` is `unverified`,
for the commit of `evidence/latest`, and for every other `<sha>` that has one (so that the trend
shows). Check the number against the `unverified` key of the same file: they must agree, and when
they do not, say so:

```bash
jq '[.checks[], .screens[] | select(.result == "unverified")] | length' '<run>/evidence/<sha>/result.json'
jq -r '.status, .unverified' '<run>/evidence/<sha>/result.json'
```

Also: the `[unverified]` lines of `gate.md` by skill (below), and `unverifiedAccepted` and `failuresAccepted` of `approval`
(whether the person approved with unverified items).

**C4. Provisional decisions that the gate overturned** (R1, R2, R3, R5, R9; H2 when those are
gone). Four numbers:
1. made: the `P-` rows of the trace whose `Order rule applied` does not start with `user
   decision`; the `D-` rows of the design's section 10 whose `Basis` starts with neither `user
   decision` nor `withdrawn`; the `PL-` rows of the plan whose `Basis` does not start with `user
   decision`; every `R-` row of `rulings.md`. By kind, and in all;
2. answered at the gate: the lines of `answers.md` whose ID is `P-`, `D-` or `PL-` (a `T-` line is
   about a trace row, not a decision);
3. overturned: of those, the ones whose answer names another value than the row's earlier
   choice. A `D-` or `PL-` row keeps its earlier choice under `Over`; for a `P-` row, the earlier
   choice is in `Chosen` of the trace if the row was not rewritten. Where the earlier choice cannot
   be seen, the line is `answered, cannot tell`, and is not counted as overturned;
4. with no recorded answer: made minus answered. The records cannot tell a decision that a person
   looked at and left as it was from one that nobody looked at: do not call these "confirmed".

Without the run's records, the second source is the table `Differences from the design` of the PR
body (H2): its rows whose `Status` starts `provisional` (made) and `user decision` (answered).
Name it as the source, and say that its rows are the finalize skill's selection, not all
decisions.

**C5. Review findings, and their kinds** (H3, H4, H5, R7, R8, R12). Each line says its unit. The
lines count different things and are never added: a finding that a reviewer raised and the
thread that holds it are two rows.
1. review threads (H4): in all, resolved, open, outdated; by the type of the author of the first
   comment (`first_by_bot`, `first_by_human`, and `first_by_unknown`, which holds a deleted
   account and any other type); resolved with no reply (`isResolved` true and `comments.totalCount`
   1):

   ```bash
   jq -s '[.[].data.repository.pullRequest.reviewThreads.nodes[]] | {total: length, resolved: (map(select(.isResolved)) | length), open: (map(select(.isResolved | not)) | length), outdated: (map(select(.isOutdated)) | length), resolved_no_reply: (map(select(.isResolved and .comments.totalCount == 1)) | length), first_by_bot: (map(select(.comments.nodes[0].author.__typename == "Bot")) | length), first_by_human: (map(select(.comments.nodes[0].author.__typename == "User")) | length), first_by_unknown: (map(select((.comments.nodes[0].author.__typename // "") | IN("Bot", "User") | not)) | length)}' '<state>/threads.jsonl'
   ```

2. reviews (H3): by `state` and by `type` (a null `type` is `unknown`):

   ```bash
   jq -s 'group_by([.state, (.type // "unknown")]) | map({state: .[0].state, type: (.[0].type // "unknown"), n: length})' '<state>/reviews.jsonl'
   ```

3. comments in the conversation of the PR (H5), by `type` (a null `type` is `unknown`), without the
   comment of this skill and the deferred-findings comment of `/forge:finalize` (their bodies
   start with `<!-- forge:retro -->` and `<!-- forge:deferred-findings -->`):

   ```bash
   jq -s '[.[] | select(((.body // "") | startswith("<!-- forge:retro -->") or startswith("<!-- forge:deferred-findings -->")) | not)] | group_by(.type // "unknown") | map({type: (.[0].type // "unknown"), n: length})' '<state>/comments.jsonl'
   ```

4. findings of the task reviews and of the final review (R7). The reviewer reports one finding to
   a line that starts `[must-fix]` or `[minor]` (`/forge:implement`, `references/3-reviewer-prompt.md`
   3.3), and the writer copies those lines into the findings files, one finding to a heading. A
   heading count is not safe alone: a heading can be a title, a `#` line inside a fenced block,
   or a minor finding that the final wave took in ("cheap and safe",
   `references/4-final-review.md` 4.4). So both are counted for each file, and **the tagged
   count is the number**:
   - **must-fix**: the lines that hold `[must-fix]` in `task-*-findings-*.md` and
     `final-findings.md`;
   - **minor**: the lines that hold `[minor]` in `minor.md`. A `[minor]` line in
     `final-findings.md` is a minor finding that the final wave took in: write it apart, and do
     not add it to the first;
   - the headings (lines that start with `#`) of each file, and in `minor.md` the non-blank
     lines under the `Task <n>` headings, are written beside them. Write both numbers whenever
     they differ, and name the file. Only when a file has headings or lines and no tag at all is
     its second number the one to use, and the Note says that the file is untagged.

   `minor.md` is written when the first task is approved with a minor finding. When `tasks/`
   exists and `minor.md` does not, no minor finding was made: the count is a real 0, and the
   command prints it:

   ```bash
   find '<run>/tasks' -maxdepth 1 \( -name 'task-*-findings-*.md' -o -name 'final-findings.md' \) | sort | while IFS= read -r f; do printf '%s\t%s\t%s\t%s\n' "$(basename "$f")" "$(grep -c -E '^#+ ' "$f")" "$(grep -c -F '[must-fix]' "$f")" "$(grep -c -F '[minor]' "$f")"; done
   if [ -f '<run>/tasks/minor.md' ]; then awk '/^#+ /{next} NF{n++} END{print n+0}' '<run>/tasks/minor.md'; grep -c -F '[minor]' '<run>/tasks/minor.md'; else echo 0; echo 0; fi
   ```

   The first command prints, for each findings file, its name, its headings, its `[must-fix]`
   lines and its `[minor]` lines; no line at all means that no findings file exists (a counted 0
   when `tasks/` exists). The second prints the non-blank lines and the `[minor]` lines of
   `minor.md`, or 0 and 0. The must-fix number is the sum of the third column; the headings number
   is the sum of the second, written only beside it when it differs; the `[minor]` lines of the
   row `final-findings.md` are the minor findings that the final wave took in;

5. findings that `/forge:finalize` set aside: the bullets of its deferred-findings comment (H5),
   and the lines of `gate.md` that end `-- finalize: <file>:<line>`; its security findings: the
   lines that end `-- finalize: security ...`, by the bracket that starts the text (`[Critical]`,
   `[High]`, `[Medium]`, `[Low]`) (R8);
6. questions that `/forge:watch` put to a thread or a review of the PR: the rows of `asked.tsv`
   (R12); a row with `-` in its second column is a review, the others are threads;
7. kinds: read the first comment of every thread (H4) and the body of every review that has one
   (H3), and put each under one word: `defect` (the code does not do what it should), `spec
   difference` (the Issue, the design, the trace or Figma says otherwise), `test gap`, `style or
   naming`, `question`, `other`. A comment that asks for more than one thing goes under the first.
   Say how many are under each word, and that the word is your reading of the comment, not the
   reviewer's label.

**C6. Corrected by a person** (S1 only). From the lines of `session.txt` that start with
`message`: count a message when it says that a result, a claim or a step of the agent was wrong,
or tells the agent to do again or differently something that it did or said. A message that
approves, answers a question that the agent asked, or gives a new task is not counted. Say how
many messages you read (the first number of 1.5 step 4), how many counted, and which stretch was
summarised and so left out. A message that only calls a forge skill (its text starts with
`/forge:`, or it is a `<command-name>` wrapper that names one, with its arguments) is not a
correction, wherever it stands in the window. Without a session record: `not counted: no session
record`. It is not added to C5: a person's review comment on GitHub is a finding there, a
correction in the conversation is counted here.

**C7. Actions that were stopped** (R8, S1). Three numbers, never added:
1. recorded in `gate.md`: the `[blocked]` lines, by the skill that wrote them, without this skill's
   own (`-- retro: ...`: they are its earlier output). This includes a tool that failed, which is
   not a refusal;
2. refused in the session record: the `refused` lines of `session.txt` that you judge, by
   reading, to be a call that a permission check, a hook or the auto-mode review denied (not a
   tool that failed);
3. the times the Stop hook stopped the agent from ending its turn (1.5 step 4).

**C8. Commits and CI** (H1, H7, R10). Commits in all; after the PR was opened (C1); after the
approval, when `approval` has a time `at` (convert it to the `...Z` form first, and compare as
text); commits on which a check run failed, timed out or was cancelled, and the names of those
checks (the different SHAs of `checks.tsv`, and the third and second columns).

**C9. Links that were not opened** (R1, R8, H2). The rows of the trace's Link inventory whose
`Opened` is `partial` or `no`, out of all rows; the `[unopened]` lines of `gate.md`; what the
`Unopened links` section of the PR body says.

**C10. The gate list and the ledger at the time of the look-back** (R8, R6). A snapshot, not a
history (a line may have been handled since): the lines of `gate.md` by tag, and by skill, without
this skill's own (`-- retro: ...`); the rows of `ledger.md` by `Change`, and how many say `keep:`
in `Restore by` (data or a container that the run left behind):

```bash
grep -v -F ' -- retro:' '<run>/gate.md' | grep -o '^- \[[a-z-]*\]' | sort | uniq -c
grep -v -F ' -- retro:' '<run>/gate.md' | grep -E '^- \[blocked\]' | sed 's/.* -- //; s/:.*//' | sort | uniq -c
```

## 2.2 The problems

A problem is something that the records show happened and that cost something: a fix after the
review, a check that ran too late, a decision that a person had to reverse, a result that belonged
to another commit. Go through every signal below, **one by one, and write down what each showed,
including "nothing"**: a look-back that lists no problem has to say which signals it looked at.
Each signal that shows something becomes one problem `X-<n>` (several, when the causes differ).
Before you call it a defect, check that the Issue, the design, the trace or Figma does not ask
for it (G2): until then it is a difference.

| Signal | Read from | The step that usually stops it |
|---|---|---|
| the PR head at the end is not the commit that verify checked, or it has no `forge/verify` status | C2 | verify (its head check), watch (verify again after a push), develop |
| a commit after the approval, or the PR was integrated with no approval record or before its time | C8, R10, `mergedAt` | the gate; the hook that refuses an integration before approval |
| a commit that failed CI after it was pushed | C8 | finalize (the checks before the first push) |
| a thread or finding of kind `defect` or `spec difference`: find the trace row, design item or plan task that covers it, or none | C5, R1, R2, R3 | trace (no row), design, plan, implement (the review), verify (a state not tried) |
| several findings about one shared component, state or file | C5 | trace (Shared code touched), plan (check scope), implement (the reviewer) |
| a thread resolved with no reply | C5 | watch (it answers a thread before it resolves it) |
| a provisional decision that the gate overturned | C4 | the step that made it: trace (the order rule), design, plan, implement (rulings) |
| a task with more than one fix round, a blocked task, a send-back or a re-send; the same kind of mistake in two tasks (read `lessons.md`) | C1, R7 | implement (the brief lacked a fact; the lesson was not carried to the next brief) |
| unverified items that were still there at the approval | C3 | verify (what it could not try, and the preparation that was missing) |
| a `[blocked]` line, a refused call, or a refused call with no line in `gate.md` | C7 | the skill that was stopped; every skill (the stopped action is recorded, not skipped) |
| a link that was not opened | C9 | trace |
| a correction by a person | C6 | the step whose result or claim was corrected |
| data or a container that the run left behind | C10 | implement, verify (the ledger) |
| a `[waiting]` line left at the end | R8 | watch (it waits on a person and does not count it) |
| the Stop hook stopped the turn | C7 | verify, watch (an end without evidence) |

## 2.3 For each problem: the step, and why it did not stop it

Write each problem with these fields. The words in code are fixed: they are the words of the
table in the PR comment (3.3), and `retro.md` is read by people and by this skill on a later call:

- **What happened**: one or two sentences, with the record it comes from (a file of the run, a
  thread, a commit, a status). A `file:line` only after you opened that file in this call.
- **Step that could have stopped it**: `trace`, `design`, `plan`, `review-design`, `implement`,
  `finalize`, `verify`, `watch`, `develop` (the gate), or `outside the chain` (the repository's
  own CI, a person, the environment). Open that step's text, in the folder of the same name next to
  this skill's folder (its `SKILL.md` and `references/`), and name the section whose sentence
  should have stopped it.
- **Why it did not**, one of these four words, then the one fact from a record that decided it:
  - `no rule`: the step's text has no sentence that asks for the check that would have stopped it.
    Say which words you searched its files for.
  - `rule not followed`: the text asks for it (name the section), and the record shows it was
    not done, or done differently.
  - `step not run`: the step did not run in this run (it has no record, or the run was started
    in the middle). Name the record that is missing.
  - `could not run`: the step tried and could not (a missing tool, device, login or permission),
    and the record says so.
  When the text and the record disagree and you cannot tell which is right, do not choose: it is
  a difference to put in front of a person (`SKILL.md`, G2).
- **Coverage item**: `G1` to `G12` of the list below when the problem is the one it describes,
  else `new`. One item for one problem: the one it is the best example of. The list is the one
  that the design of the forge skills was checked against; a `new` problem is the one a proposal
  is most needed for.
- **Sources**: the rows of `sources.md` it comes from.

| Item | What it asks |
|---|---|
| G1 | when shared code is changed or deleted, find every use before saying what the change reaches, and put the uses in the trace, the checks and the PR body |
| G2 | a difference found is never settled alone as out of scope, as already so, or as shared code: it goes to the gate list; a find outside the Issue gets a draft Issue title |
| G3 | writing back to a document: list the hits (replace / same word, other thing / quotation of old text) before changing, and check the display afterwards; look for other documents that say the same |
| G4 | run the CI's checks locally before the first push; the PR is a draft until verify succeeds or the gate approves |
| G5 | a test is shown to fail before the change and, for a guard such as a lock, without the guard |
| G6 | try it in the environment where it happened; write the limits of the way it was checked; check that a step of the plan can be run |
| G7 | the ledger of data and containers; rebuild the environment after the default branch is brought in; say at the end what to restore or keep |
| G8 | check before saying: the list of checks against what ran, times from `date`, a cause only after it was reproduced, a helper's report is a claim, a missing tool is "unverified", read the repository's rules first, look once for a way you are wrong |
| G9 | the PR body has `Differences from the design` and `Not touched by this PR` |
| G10 | the trace table has a transition column; combinations of data states are in the design |
| G11 | what an earlier task's review found goes into the next task's brief; touching a file outside the brief needs a ruling |
| G12 | reporting: options with their content, a withdrawn proposal is said to be withdrawn, no repeated report, and this skill reads every record before it counts |

## 2.4 The proposals

A proposal is a change that would have stopped a problem, or made it cheaper. Write each as `F-<n>`
with these fields:

- **Where**: one of the words `forge skill` (name the file and the section), `CLAUDE.md` (the one
  of the repository of the PR) or `memory`. A forge skill is changed in the plugin's own
  repository, with its own checks: say so. The word is counted in the PR comment (3.3).
- **Change**: the sentence to add, or the sentence and what replaces it, in plain words. A sentence
  for a forge skill file is written in English (those files are the English source); the rest of
  the proposal is in the conversation's language. For a memory: one short note that would let a
  later session avoid the problem, with the reason, and no secret and no private detail of a person.
- **Why**: the `X-` problems it answers, and the coverage item.
- **Cost**: what it adds to the run, or gives up.

Rules for what to propose:

- One proposal for one cause. A problem whose reason is `rule not followed` seldom needs a new
  rule: propose how the existing one is made harder to skip (a command that checks it, a place
  nearer the step's start), or say that no change is proposed and why.
- A proposal never removes or weakens a check, a hook, the gate or an approval. If the records
  suggest that one is too strict, write it in `retro.md` under `Questions`, for a person.
- Never propose what a skill already says: open the text first.
- A proposal this skill wrote in an earlier call is kept, changed or withdrawn (`SKILL.md`, G12):
  say which, and why.
