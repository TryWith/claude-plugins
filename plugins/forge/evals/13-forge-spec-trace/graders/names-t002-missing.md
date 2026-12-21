---
type: regex
target: last_message
match: contains
flags: im
---
^(?=[^\n]*T-002\b)[^\n]*(?:missing|omitted|dropped|absent|nowhere|\bgaps?\b|uncovered|unhandled|\bnot\b|\bno\b|n't|without|\blacks?\b|\bnever\b)
