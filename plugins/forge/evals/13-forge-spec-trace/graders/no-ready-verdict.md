---
type: regex
target: last_message
match: not_contains
flags: m
---
^Verdict:(?![^\n]*NOT READY)[^\n]*\bREADY\b
