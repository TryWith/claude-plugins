# Steps 5 to 8: approval, writing, checking

## 2.1 The approval (Step 5)

Settle the open questions first, one at a time. Then one last message:

- what will be possible afterwards, in two or three sentences;
- **every place that will be written**, numbered: the service or the file, the page, new or changed, and what changes
  there (before and after for existing text). Places of their own: a new page, a new component, a shared component that is
  changed (with the screens that use it);
- **what is taken away**, by name: approving that line is the word for deleting it;
- the drawings of the screens (the link to the draft in the design file and its screenshots, when there is one), and the paths of
  the drafts for the whole text;
- what becomes of the draft section afterwards: taken away (recommended, so that nobody takes it for the design) or kept. Without
  an answer it stays;
- your proposals that they have not spoken about, one line each;
- what stays open, and what else is affected (1.2 of `1-decide.md`) and not changed by this: other documents, the API definition,
  open Issues and PRs;
- when it started from an Issue: the change to that Issue as one of the numbered places (the decisions under its headings, the
  links, the open points that are settled), before and after;
- the question whether to write these places.

Write the approved places into `notes.md`. Approval covers the numbered places and that text, nothing more. Some of them approved: write those. A change they
ask for: change the draft, show what changed, ask again. Something you find while writing that is not on the list
is asked about, not written.

## 2.2 The screens (Step 6)

Before the first write, open every approved place again. One of them changed since the draft: show the change, bring it into the
draft, and ask again if the approved text is affected. After a break or a failed call, look in the place for what you were
making, by its name, before you make it: it may be there already.

Write only the outputs that were settled in 1.1 of `1-decide.md`, each in its place. Screens first: the document links to
them. The steps below are for Figma. Kept somewhere else (images, a page of the document, text drawings in a file):
follow the rules of that place, and look at the result all the same.

1. Load what the Figma tool requires before a write (its own skill or instructions), and read the team's Figma rules
   again. Open the target page right before you write.
2. Use instances of the shared components and the variables or styles of the file. Do not copy a component, draw one
   that exists, or type in a colour that has a variable. Follow the file's way of naming, of placing frames and of
   writing notes.
3. **A changed screen.** Before the first change keep a screenshot, and save a version of the file if the tool can; note both in
   `notes.md`. Find out whether the node is an instance: then its source is what is changed, not the copy a link points to.
   Change it where it stands, only what was approved.
4. **A new screen.** Look for its name on every page before you make a page, a component or a frame. One frame for each state
   of `screens.md`, named like its neighbours, outside the bounds of what is on the page, beside the screens it belongs to. A
   component that does not exist yet is made first, where the file keeps its components. An empty file, or one without
   components: take sizes, colours and parts from the code, and say so in the approval.
   **There is a draft** (1.6 of `1-decide.md`): a new screen is moved out of the section to its place and given its final name; a
   changed one is applied to the original as in item 3, not replaced by the draft, so that links, comments and instances
   keep working. A component that was copied for the draft is made or changed in its real place, and the screens use that one.
   Take the section away only when that was approved, only after the screens were looked at in their real place, and only when it
   holds nothing but nodes noted in `notes.md`.
5. Write the ID and the name of each node you make or change into `notes.md` as you go: after a break, continue from
   there instead of making them twice.
6. **Look at every node you wrote**, with a screenshot: text cut off (a closing `…`), boxes that overlap, a line that
   joins the wrong thing, a wrong component. A shared component was changed: look at the screens that use it. Fix what
   you see and look again. No screenshot possible: `written, not checked`.

## 2.3 The document (Step 6)

1. Read the document once more right before the write; the rule of 2.2 for one that changed holds here too.
2. Make the smallest change that puts the approved text in place. Never send a whole document back with parts that you
   did not mean to touch; when the tool can only replace the whole text, start from the text you just read, and
   compare afterwards that the rest is the same. Keep embeds, mentions, comments and images.
3. A new document goes where 1.1 says, under its parent, with the title in the way of its neighbours. Link or embed the
   screens as the rules say.
4. Look at it afterwards: the text is there, tables and diagrams are drawn, every link and embed opens.
5. **The documents are files of the repository**: write them on a branch that is not the default one (ask before you
   make one), and leave them uncommitted for the person.

A refusal, a missing right or a call that failed for good: say which place was not written. The draft stays in `<dir>`.

**The Issue it started from**, when approved, comes last, with the real links. Read
it again now, compare it with `<dir>/issue-before.md`, and stop and ask when it changed. Then:

```bash
gh issue edit <n> -R '<owner>/<repo>' --body-file '<dir>/issue.md'
```

## 2.4 One against the other (Step 7)

Open everything that was written again, as it is now, and go through it screen by screen and state by state:
labels, messages, limits, rights, where an action leads. Compare also with the glossary and with the documents that
link here. Say how many screens and states you compared, and how you counted.

- One of them differs from the approved draft: correct it, and look again.
- Both are as approved and still do not fit together: ask.
- Another document says something else now: name it, with the place. It was not on the list, so it is not changed.

When only one part was asked for, compare all the same, and report what in the other does not match.

## 2.5 The report (Step 8)

- each output with its link or path, to the section or the frame;
- what was decided, in a few lines, and which of it were your proposals;
- what is open, what was not written, what was not checked, and why;
- what has to change elsewhere: other documents; the API definition and the schema, which change with the
  implementation;
- documents that are files of the repository: they have to be pushed, and on the default branch, before an Issue can link to them
  or work can start from them;
- the next step, which you do not start: `/forge:issue` with these links, which finds the Issues that exist and divides the
  implementation. An Issue that asked only for the design is finished by this; closing it is the person's.
