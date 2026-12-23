# The pictures in the PR body

Goal: a reviewer sees in the PR what was looked at, without this machine. 4.5 of `4-evidence.md` sends you
here after `pr-section.md` is written and before `splice`. The pictures are part of the section, so the next
run replaces them with it. A picture that cannot be attached never stops the publishing: the section goes
out without it and says so.

`<ev>` is `<run>/evidence/<sha>`.

## P.1 May they be attached?

```bash
gh repo view '<owner>/<repo>' --json visibility -q .visibility
gh pr edit --help | grep -c -- '--attach'
```

- `PRIVATE` or `INTERNAL`: yes. **`PUBLIC`, or no answer: only with the person's yes**, because anyone can then
  open the pictures. Alone, it is part of the question of 4.4. In the chain their yes is the file
  `<run>/pictures-allowed` (`/forge:develop` writes it, 2.4 of its `references/2-gate.md`); without it attach
  nothing and write one `[decide]` line: how many pictures stayed on this machine because the repository is
  public, and that they can say "attach the pictures"; `verify: pictures`.
- The second command prints `0`: this `gh` cannot attach files. Attach nothing. Do not upload them another way,
  and never commit them.

## P.2 Choose and look

Take the images of `<ev>/screens/` that belong to a row of the section: first the rows that failed or differ from
Figma, then those that show what the PR changes, then the rest. At most 25 rows (`gh` takes 50 files at a time);
say how many were left out.

**Open every image you will attach with the Read tool, the close-ups too.** An upload cannot be taken back: taking the
picture out of the body does not delete the file. Leave out, and name with the reason, an image that shows a
password, a key, a token, a code to sign in, a real person's name, address, e-mail, phone number or face, or
customer data. Data of the local seed is fine. Not sure: leave it out. Do not paint over it.

**A close-up** (`<T- ID>-<target>-part.png`, 3.4) comes first when what changed is small on the whole screen. None
was taken: cut it out of the whole image with an image tool this machine has, at its real pixels, with enough
around it to recognise the place; none here: attach the whole screen only. A
**picture from before** goes beside it only when `<run>/causes/` has one of the same screen and state; one of a
stand-in or of another screen is not a "before".

## P.3 Write them into the section

At the end of `pr-section.md`, in the conversation's language. The paths are relative to `<ev>`, where `pr-body.md`
is, and written exactly like this, because `gh` replaces them with the address of the uploaded file:

```
**Pictures** (<n> screens, <device>, `<first 7 of sha>`)

**T-002** <the screen and state, in a few words>

![T-002 <what to look at>](./screens/T-002-web-part.png)

<details>
<summary>Whole screens (<n>)</summary>

**T-002** <the screen>

![T-002 <the screen>](./screens/T-002-web.png)

</details>
```

Without close-ups there is only the `<details>` part. No `[`, `]` or line break in the text between the brackets.
Left out, not attached, or kept on this machine: one line that says how many and why.

**The same commit again** (`--publish` a second time): `<ev>/pictures.md` holds the address of each file that is
already uploaded. Write that address in place of the path, and do not attach the file again.

## P.4 Send and read back

In step 4 of 4.5 add one `--attach` for each file whose path is in the body, and run it **from `<ev>`**:

```bash
cd '<ev>' && gh pr edit <n> -R '<owner>/<repo>' --body-file './pr-body.md' --attach './screens/T-002-web-part.png' --attach './screens/T-002-web.png'
```

A non-zero exit can mean that some files went up and others did not; the body is changed all the same. So always
read it back (step 5 of 4.5):

- Each picture has an address that begins with `https://`: write `<ev>/pictures.md` with the file tools, one line for each
  file, `- <file name>: <address>`.
- A `](./screens/` is still in it: that file did not go up. Record the addresses that are there, take the others out
  of `pr-section.md`, say there how many are missing, then do steps 1, 3, 4 and 5 of 4.5 once more. Not a third time.
