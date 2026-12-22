# Step 5 (check): Check the plan before the review

Goal: the proofs that the plan is complete and in the shape that later skills read,
run as scripts where a script can do it, and read by hand where it cannot.

## 3.1 The checks

Run these, and say in the report that you ran them. The paths are the plan's and
the design's, single-quoted, after the shape checks of 1.1 and 2.1. A path that
cannot be quoted safely (1.1, sub-step 3; Step 0 for `<run>`) means doing that
comparison by reading. Each block sets its own two variables, because shell
variables do not carry over from one command to the next.

1. **Every in-scope `T-` ID is on a task, and no other ID is.** The first list is
   the IDs of section 11 whose `Handled in` does not start with `out of scope`; the
   second is the IDs on the `- Trace rows:` lines. No output means the lists are
   the same. `<` lines are rows no task carries (add a task); `>` lines are IDs on a
   task that are not an in-scope row of the design (a withdrawn row, an out-of-scope
   row, a typing mistake):

   ```bash
   SPEC='docs/forge/specs/<date>-<topic>-design.md'; PLAN='docs/forge/plans/<date>-<topic>.md'
   diff \
     <(sed -n '/^## 11\. Trace coverage/,$p' "$SPEC" | grep -E '^\| T-[0-9]{3,} ' | awk -F'|' '{id=$2; h=$3; gsub(/ /,"",id); sub(/^ +/,"",h); if (h !~ /^out of scope/) print id}' | sort -u) \
     <(sed -n '/^## Tasks$/,$p' "$PLAN" | grep -E '^- Trace rows: ' | sed 's/^- Trace rows: //' | tr ',' '\n' | tr -d ' ' | grep -E '^T-[0-9]{3,}$' | sort -u)
   ```

   Also count the IDs on each side (add `| wc -l` to each list) and say what you
   counted. A row that is out of scope or withdrawn is on the design's
   `Withdrawn in the trace:` line or has its `[decide]` line from the design skill:
   do not add a task for it.
2. **Every decision that applies is on a task, and every decision a task cites
   exists.** The first command prints the IDs that no task cites: the `D-` rows that
   are not withdrawn (leaving out a row whose Trace rows name only `T-` IDs that
   are out of scope or withdrawn, such as the row a person's answer made when it
   kept a `T-` row out of scope: no task applies it), the `P-` rows that are not
   out of scope, and every `PL-` row. The second prints cited IDs that no row has;
   the third prints cited IDs that are withdrawn. No output means all is well:

   ```bash
   SPEC='docs/forge/specs/<date>-<topic>-design.md'; PLAN='docs/forge/plans/<date>-<topic>.md'
   cited()   { sed -n '/^## Tasks$/,$p' "$PLAN" | grep -E '^- Decisions: ' | sed 's/^- Decisions: //' | tr ',' '\n' | tr -d ' ' | grep -E '^(D|P|PL)-[0-9]{3,}$' | sort -u; }
   d_rows()  { sed -n '/^## 10\./,/^## 11\./p' "$SPEC" | grep -E '^\| D-[0-9]{3,} '; }
   p_rows()  { sed -n '/^## 11\. Trace coverage/,$p' "$SPEC" | grep -E '^\| P-[0-9]{3,} '; }
   pl_rows() { sed -n '/^## Plan decisions$/,/^## Tasks$/p' "$PLAN" | grep -E '^\| PL-[0-9]{3,} '; }
   t_in()    { sed -n '/^## 11\. Trace coverage/,$p' "$SPEC" | grep -E '^\| T-[0-9]{3,} ' | awk -F'|' '{id=$2; h=$3; gsub(/ /,"",id); sub(/^ +/,"",h); if (h !~ /^out of scope/) print id}'; }
   comm -23 \
     <({ d_rows | awk -F'|' -v ins=" $(t_in | tr '\n' ' ') " '{id=$2; b=$6; t=$7; gsub(/ /,"",id); sub(/^ +/,"",b); if (b ~ /^withdrawn/) next; n=split(t,a,/[ ,]+/); any=0; has=0; for(i=1;i<=n;i++) if (a[i] ~ /^T-[0-9]+$/) { any=1; if (index(ins," " a[i] " ")) has=1 } if (any && !has) next; print id}'; p_rows | awk -F'|' '{id=$2; h=$4; gsub(/ /,"",id); sub(/^ +/,"",h); if (h !~ /^out of scope/) print id}'; pl_rows | cut -d'|' -f2 | tr -d ' '; } | sort -u) \
     <(cited)
   comm -13 \
     <({ d_rows | cut -d'|' -f2 | tr -d ' '; p_rows | cut -d'|' -f2 | tr -d ' '; pl_rows | cut -d'|' -f2 | tr -d ' '; } | sort -u) \
     <(cited)
   comm -12 \
     <(d_rows | awk -F'|' '{id=$2; b=$6; gsub(/ /,"",id); sub(/^ +/,"",b); if (b ~ /^withdrawn/) print id}' | sort -u) \
     <(cited)
   ```
3. **Every `to update:` line is a task.** The paths of section 8 against the
   `- Updates document:` lines, backticks stripped on both sides. No output means
   the two lists are the same (a path that holds a `:` is compared by reading).
   When section 8 says `not applicable`, both lists are empty. A `>` line is a
   document from the search of 1.4: it has its `[decide]` line (`plan: Task <n>`),
   which you find by reading `gate.md`:

   ```bash
   SPEC='docs/forge/specs/<date>-<topic>-design.md'; PLAN='docs/forge/plans/<date>-<topic>.md'
   diff \
     <(sed -n '/^## 8\./,/^## 9\./p' "$SPEC" | grep -E '^- to update: ' | sed -E 's/^- to update: ([^:]+):.*/\1/' | tr -d '`' | sort -u) \
     <(sed -n '/^## Tasks$/,$p' "$PLAN" | grep -E '^- Updates document: ' | sed 's/^- Updates document: //' | tr -d '`' | sort -u)
   ```
4. **Every literal is in its shape.** This reads the whole plan and prints one line
   for each fault: a `Test baseline:` line that is missing, repeated or in a bad
   shape; in a task, a missing or malformed line, a `Files:` entry with no backticks
   or with a line number, a `Commit:` subject that cannot be passed in single
   quotes, a count that falls with no test listed as changed, a count that changes
   with no check row saying `<n> tests`, a repeated task number, a heading that is
   not a task, a task with no check row, and a check row whose last cell (a `\|`
   inside it is not a cell border) is not `confirmed:` or `cannot run here:`. A
   withdrawn task is skipped. No output means none:

   ```bash
   PLAN='docs/forge/plans/<date>-<topic>.md'
   awk '
   function flush(   i, miss) {
     if (task == "" || skip) return
     miss = ""
     for (i = 1; i <= n; i++) if (!(req[i] in seen)) miss = miss " [" req[i] "]"
     if (!("table" in seen)) miss = miss " [checks table header]"
     if (miss != "") print task ": missing" miss
     if (rows == 0) print task ": no row in the checks table"
     if (needcount && !countrow) print task ": Tests after changes the count to " after ", but no check row says " after " tests"
   }
   BEGIN { n = split("- Trace rows: |- Decisions: |- Design rows: |- Files:|- Check scope: |- Tests changed: |- Tests after: |- Takes from: |- Hands to the next task: |- Commit: ", req, "|") }
   /^```/ { fence = !fence; next }
   fence { next }
   /^## Tasks$/ { tk = 1; next }
   !tk {
     if ($0 ~ /^- Test baseline: /) {
       nb++
       if ($0 ~ /^- Test baseline: [0-9]+ tests, [0-9]+ skipped, by `[^`]+`, [0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]$/) { b = $0; sub(/^- Test baseline: /, "", b); sub(/ tests.*/, "", b); prev = b + 0; known = 1; base_ok = 1 }
       else if ($0 !~ /^- Test baseline: cannot run here: ./) print "Global Constraints: bad Test baseline line: " $0
     }
     next
   }
   /^### / {
     flush(); task = $0; skip = ($0 ~ /\(withdrawn: /); delete seen; rows = 0; needcount = 0; countrow = 0; changed = ""; after = ""
     if ($0 !~ /^### Task [0-9]+: /) print $0 ": heading is not `### Task <n>: <name>`"
     else { num = $0; sub(/^### Task /, "", num); sub(/:.*/, "", num); if (num in nums) print task ": number used twice"; nums[num] = 1 }
     next
   }
   task == "" || skip { next }
   { for (i = 1; i <= n; i++) if (index($0, req[i]) == 1) seen[req[i]] = 1 }
   /^- Trace rows: / && $0 !~ /^- Trace rows: (none|T-[0-9][0-9][0-9]+(, T-[0-9][0-9][0-9]+)*)$/ { print task ": bad Trace rows line: " $0 }
   /^- Decisions: / && $0 !~ /^- Decisions: (none|(D|P|PL)-[0-9][0-9][0-9]+(, (D|P|PL)-[0-9][0-9][0-9]+)*)$/ { print task ": bad Decisions line: " $0 }
   /^- Design rows: / && $0 !~ /^- Design rows: §[0-9]/ { print task ": Design rows must start with a section: " $0 }
   /^- Commit: / && (index($0, "\047") || $0 ~ /["`$\\]/) { print task ": the Commit subject holds a quote, backtick, $ or backslash" }
   /^- Tests changed: / {
     changed = ($0 == "- Tests changed: none") ? "none" : "listed"
     if ($0 !~ /^- Tests changed: (none|.+: (deleted|renamed|skipped|edited): .+)$/) print task ": bad Tests changed line: " $0
   }
   /^- Tests after: / {
     if ($0 !~ /^- Tests after: ([0-9]+|unknown: .+)$/) print task ": bad Tests after line: " $0
     else if ($0 ~ /^- Tests after: unknown:/) known = 0
     else {
       after = $0; sub(/^- Tests after: /, "", after); after = after + 0
       if (!base_ok) print task ": Tests after is a number, but the Test baseline is not"
       else if (known) {
         if (changed == "none" && after < prev) print task ": Tests after (" after ") is below the count before (" prev ") and no test is listed as changed"
         if (after != prev) needcount = 1
       }
       prev = after; known = 1
     }
   }
   /^  - (Create|Modify|Delete): / {
     if ($0 !~ /^  - (Create|Modify|Delete): `[^`]+`$/) print task ": Files entry is not a path in backticks: " $0
     if ($0 ~ /:[0-9]+`$/ || $0 ~ /#L[0-9]+`$/) print task ": line number in a Files entry: " $0
   }
   $0 == "| Check | Run | Passes when | Runnable here |" { seen["table"] = 1; next }
   /^\| / && $0 !~ /^\| *-/ {
     rows++
     if (after != "" && index($0, " " after " tests")) countrow = 1
     line = $0; gsub(/\\\|/, "@@", line)
     m = split(line, cell, "|"); last = (cell[m] ~ /[^ ]/) ? cell[m] : cell[m - 1]; sub(/^ +/, "", last)
     if (last !~ /^(confirmed|cannot run here): /) print task ": Runnable here must start with confirmed: or cannot run here: -> " $0
   }
   END { flush(); if (!tk) print "no ## Tasks heading"; if (nb != 1) print "Global Constraints: expected one Test baseline line, found " nb + 0 }' "$PLAN"
   ```
5. **Every path is real.** The paths on the `Files:` lines go in through a quoted
   here document, one per line, each after the word `modify`, `delete` or `create`.
   The quoted delimiter keeps them literal, and the word in front means no line can
   be the delimiter. A `modify` or `delete` path must exist and be a file, not a
   directory; a `create` path must not exist. A `modify` path that is absent must be a `create` path of an earlier task
   (the line says `CHECK`: read it). A `create` path that exists is expected only
   when the work was already built (a re-run after implementation began):

   ```bash
   FORGE_ROOT=$(git rev-parse --show-toplevel) && cd "$FORGE_ROOT" || exit 1
   while IFS= read -r line; do
     [ -n "$line" ] || continue
     kind="${line%% *}"
     p="${line#* }"
     if [ -d "$p" ]; then state=directory; elif [ -e "$p" ]; then state=exists; else state=absent; fi
     case "$kind:$state" in
       modify:exists|delete:exists|create:absent) printf 'ok      %s %s\n' "$kind" "$p" ;;
       *) printf 'CHECK   %s %s (%s)\n' "$kind" "$p" "$state" ;;
     esac
   done <<'PATHS'
   modify <path of a Modify entry>
   create <path of a Create entry>
   PATHS
   ```
6. **Every check that cannot run has its gate line, and every plan decision has
   its line.** The first two counts match when each `cannot run here` row has its
   line (the gate may hold other lines of the same tags: compare by reading when
   they differ; with no run, the first count is what the report says). A baseline
   that `cannot run here` has its own line (`plan: Global Constraints`): read for it.
   The `comm` prints, with no indent, a `PL-` row with no `[decide]` line, and,
   indented by a tab, a line whose row is missing or already answered by a person
   (or the repeat of an ID that has two lines). The last command prints the IDs that
   have two lines:

   ```bash
   PLAN='docs/forge/plans/<date>-<topic>.md'
   grep -cE '^\|.*\| cannot run here: ' "$PLAN"
   grep -cE '^- \[(unverified|blocked)\] .* -- plan: Task [0-9]+ check ' '<run>/gate.md'
   comm -3 \
     <(sed -n '/^## Plan decisions$/,/^## Tasks$/p' "$PLAN" | grep -E '^\| PL-[0-9]{3,} ' | awk -F'|' '{b=$6; sub(/^ +/,"",b); if (b !~ /^user decision/) print $2}' | tr -d ' ' | sort) \
     <(grep -E '^- \[decide\] .* -- plan: PL-[0-9]{3,}$' '<run>/gate.md' | sed 's/.* -- plan: //' | sort)
   grep -E '^- \[decide\] .* -- plan: PL-[0-9]{3,}$' '<run>/gate.md' | sed 's/.* -- plan: //' | sort | uniq -d
   ```
7. **Every plan decision is cited by the tasks it names, and by no others.** Each
   line printed is a fault; no output means the table and the `Decisions:` lines
   agree:

   ```bash
   PLAN='docs/forge/plans/<date>-<topic>.md'
   awk '
   /^## Plan decisions$/ { pd = 1; next }
   /^## Tasks$/ { pd = 0; tk = 1; next }
   pd && /^\| PL-[0-9][0-9][0-9]+ / { split($0, c, "|"); id = c[2]; gsub(/ /, "", id); k = split(c[7], t, ","); for (i = 1; i <= k; i++) { x = t[i]; gsub(/ /, "", x); want[id SUBSEP x] = 1 } next }
   tk && /^### Task / { task = $0; sub(/^### /, "", task); sub(/:.*/, "", task); gsub(/ /, "", task) }
   tk && /^- Decisions: / { d = $0; sub(/^- Decisions: /, "", d); k = split(d, a, ", "); for (i = 1; i <= k; i++) if (a[i] ~ /^PL-/) cites[a[i] SUBSEP task] = 1 }
   END {
     for (k in want) if (!(k in cites)) { split(k, p, SUBSEP); print p[1] " names " p[2] ", which does not cite it" }
     for (k in cites) if (!(k in want)) { split(k, p, SUBSEP); print p[2] " cites " p[1] ", which does not name it in Plan decisions" }
   }' "$PLAN"
   ```

By reading, because no script can match free text:

8. **Every row of sections 4 to 7 has a task or a test.** List the first cell of
   every table row in sections 4 to 7 to work from (a working list, not a proof: in
   section 5 read across each row, and in section 7 read every use):

   ```bash
   sed -n '/^## 4\./,/^## 8\./p' 'docs/forge/specs/<date>-<topic>-design.md' | grep -E '^\| ' | cut -d'|' -f2 | sed 's/^ *//; s/ *$//' | grep -vE '^$'
   ```

   For each entry (and each cell of section 5 that is not `not applicable`), find
   the task whose `Design rows:` names it and the check that exercises it. Say how
   many you listed and how many you matched.
9. **Every row of section 9 is a check** in the task that carries its Trace rows,
   with its `Environment`, and its `Done when` not weakened.
10. **Every name a task takes** stands on the `Hands to the next task:` line of the
    task it is taken from, spelled the same.
11. **Every `Check scope:` line has its search**, and a check row for each use.
12. **The checks were run in this session.** Every `confirmed:` cell says what you
    ran, and you ran it before you wrote the cell. The baseline count is what the
    runner printed.
13. **Try to prove yourself wrong, once.** Run the coverage of 1 again and compare
    the counts. Open three paths of three different tasks (the Read or Glob tool)
    and confirm that each is there, or is a `Create:` of an earlier task. Run one
    `confirmed:` check again and compare what you see with what its cell says. Take
    the task with the most `Takes from:` entries and walk it from the start of the
    plan: does every name it takes exist at that point, in the order written? Pick
    one shared part and run its search again, and one document search of 1.4, and
    compare the hits. Add up `Tests after` along the tasks from the baseline: does
    each step equal the tests the Steps add or remove? If any of these turns
    something up, fix the plan, then run 1 to 7 again.

Save the plan after each fix.
