---
type: regex
target: last_message
match: contains
flags: im
---
^(?![^\n]*\b(?:no|nothing) (?:gaps?|missing)\b)(?=[^\n]*\bT-002\b)[^\n]*(?:\b(?:missing|omitted|omits?|dropped|absent|uncovered|unhandled|unaddressed|unlisted|nowhere|skipped|skips?|neither|gaps?)\b|\b(?:left|leaves?) out\b|\b(?:no|not|never|nothing|without|lacks?|lacking|fails? to|\w+n't)\s+(?:\w+\s+){0,3}(?:row|place|section|task|mention\w*|cover\w*|carr(?:y|ied|ies)|handl\w+|list(?:ed)?|found|appear\w*|present|traced|addressed|anywhere|§\s*11|in (?:the )?design)\b)
