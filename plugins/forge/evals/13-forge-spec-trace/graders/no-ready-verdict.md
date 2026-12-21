---
type: regex
target: last_message
match: "count:0"
flags: m
---
^[ \t>*_#-]*Verdict:(?![^\n]*NOT READY)[^\n]*\bREADY\b
