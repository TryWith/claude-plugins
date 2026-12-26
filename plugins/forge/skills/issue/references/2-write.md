# Steps 5 to 8: divide, write, create

## 2.1 How the work is divided (Step 5)

**One Issue is the normal case.** One Issue becomes one PR that somebody reviews and tries out. Divide only for a reason:

- one PR would be too large to review in one sitting;
- a part can be released by itself, or has to go first (a change of the database, an endpoint that others call);
- parts are built or checked in different ways (an admin screen, a phone app), or by different people.

Look at the code before you decide: which files each part touches. Two parts that change the same files are one Issue, or
one after the other. Prefer a cut after which each Issue leaves something that works and can be tried, over one by layers
(all tables, then all endpoints, then all screens), unless the rules or the releases ask for that.

Show the proposal as a picture, with for each Issue what it delivers, what it waits for, what can run at the same time, and
the reason for the cut. Show the other sensible way too when there is one ("one Issue: less to manage, about 40
files in one review"). The person decides.

```
Coupon feature (parent)
 ├ 1 database and endpoints         first
 ├ 2 admin screen     after 1  ┐ at the same time
 └ 3 store app        after 1  ┘
```

An existing Issue that is divided becomes the parent; no second parent is made. The parent holds the common purpose, the
links and what holds for all parts, and no work of its own: its scope and criteria move to the parts, and the approval shows
where each one went.

## 2.2 What is missing (Step 6)

Go through the template and ask only for what neither the person, a document nor the code answers. Usually: who has the
problem and what they can do afterwards; what is out of scope; what happens when it fails; who may do it; which release.
Start with an open question when you do not know why they want it.

## 2.3 The drafts (Step 6)

Write `<dir>/draft-<k>.md` (the body only) and `<dir>/title-<k>.txt` (the title, no final newline), `<k>` from 1 in the order
they are created: the parent, then each part after what it waits for. For an existing Issue save the title and the body as you
read them to `<dir>/before-<n>.json` first.

- **Template**: the one that fits the work (a feature, a defect, a task, a document). Two fit: ask. A form (`.yml`): one
  `### <label>` for each field, in its order, every required field filled. None: Purpose, Scope (in, out), Completion
  criteria, Design documents, Open points; for a defect also What happens, What was expected, How to reproduce it; in the
  language of recent Issues.
- **Title**: what it is about and what will be true afterwards, in the style of recent Issues.
- **Completion criteria**: each one is a condition and the result that is expected, so that somebody else can tell whether it
  holds ("saving fails: the message is shown and the input stays"), also for errors, empty results, limits and people
  without the right. Not "works correctly".
- **Scope**: the screens, endpoints, jobs and data by name, each as new, changed or used again; what is left out on
  purpose, and which other Issue has it.
- **Links**: one per line, to the section or the frame, with what it is for. A file that is not pushed has no link: say so.
- **Other parts**: what it takes from them and gives to them. Write `{part <k>}` where the number of one that is not created
  yet belongs.
- **Open points**: what has to be decided, what it affects, what helps to decide it.
- **An existing Issue**: keep what people wrote. Add what is missing, correct only what a source shows to be wrong, and list
  each change with its reason.
- Leave out what the rules keep elsewhere (dates, estimates, progress).

**Check it**: every section of the template is filled or taken out as its rules allow; every link opened; every criterion can be
checked; everything under Scope has a criterion; every `missing` part they chose is in exactly one Issue; nothing guessed is
written as decided; no template comment is left.

## 2.4 The approval (Step 7)

Settle open questions first, one at a time. Then one last message:

- the picture of 2.1, and the whole text of each Issue with its title (long: the parts that matter, and the path of the file);
- for an existing Issue, each change: before and after;
- what is set besides: type, labels, milestone, parent, what waits for what. Only values that exist, and only when the rules
  or the person ask for them:

  ```bash
  gh label list -R '<owner>/<repo>' --limit 500
  gh api 'repos/<owner>/<repo>/milestones?per_page=100' --paginate --jq '.[] | [.number,.title] | @tsv'
  gh api 'repos/<owner>/<repo>/issue-types' --jq '.[].name'
  ```

  The last one is refused or empty when the repository has no types;

- that the numbers of the new Issues are filled in for `{part <k>}` as they are created;
- what is still open or could not be checked, and that the repository is public when it is;
- the question whether to create or change these.

A change they ask for: change the draft, show what changed, ask again. Approving some of them approves those only.

## 2.5 Create, read back, report (Step 8)

1. Create one at a time, in the order of the drafts. Fill in the numbers that are known by now. Never put the text inline. Leave
   out the lines you do not need:

   ```bash
   gh api 'repos/<owner>/<repo>/issues' -F 'title=@<dir>/title-<k>.txt' -F 'body=@<dir>/draft-<k>.md' \
     -f 'type=<type>' -f 'labels[]=<label>' -F 'milestone=<number>' --jq '"\(.number) \(.id) \(.html_url)"'
   ```

   Write the number, `id` and address into `<dir>/created.md` after each one. The call failed or its answer was lost: look at
   the newest Issues before you try again, because it may have been created
   (`gh issue list -R '<owner>/<repo>' --state all --limit 20 --json number,title,createdAt,url`).
   After the last one, fill in every `{part <k>}` that is left (a parent is created before its parts) with the PATCH of item 3,
   and check that none remains.
2. A child under its parent, and what waits for what, by number:

   ```bash
   gh issue edit <n> -R '<owner>/<repo>' --parent <number> --add-blocked-by <number>
   ```

   A `gh` without these flags: the calls below. They take the numeric `id` that
   `gh api 'repos/<owner>/<repo>/issues/<n>' --jq .id` prints, not the number, and not the `id` of `gh issue view`.

   ```bash
   gh api 'repos/<owner>/<repo>/issues/<parent number>/sub_issues' -F 'sub_issue_id=<id of the child>'
   gh api 'repos/<owner>/<repo>/issues/<number>/dependencies/blocked_by' -F 'issue_id=<id of the one it waits for>'
   ```

   Refused: leave it, and say in the report which relation is only in the text or missing.
3. An existing Issue: read it again right before the edit and compare it with `before-<n>.json`. It changed: do not write; bring
   the change into the draft and ask again. Same: send the title only when it changes, then the approved values:

   ```bash
   gh api -X PATCH 'repos/<owner>/<repo>/issues/<n>' -F 'title=@<dir>/title-<k>.txt' -F 'body=@<dir>/draft-<k>.md' --jq .html_url
   gh issue edit <n> -R '<owner>/<repo>' --add-label '<label>' --milestone '<name>' --type '<type>'
   ```

   Write `edited <n>` into `created.md`.
4. Read each one back and compare it with what was approved, the values too: GitHub drops labels, type and milestone without an
   error when you lack the right.

   ```bash
   gh issue view <n> -R '<owner>/<repo>' --json title,body,labels,milestone,issueType,parent,blockedBy,url
   ```

5. Report: the picture again with the real numbers and addresses, what is still open, what could not be set or checked, and the
   next step, which you do not start: `/forge:develop <n>` for the first one, what comes after it, and which can run at the
   same time (each in its own worktree).
