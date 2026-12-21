#!/usr/bin/env bash
# Seeds the eval workspace: a small repository whose only design is a forge spec
# under docs/forge/specs/, written from a trace table that has three rows
# (T-001, T-002, T-003). The design handles T-001 and T-003 and never mentions
# T-002, the empty state of the order list. The trace is a local file, as
# `/forge:trace` leaves it: .forge/develop/<owner>/<repo>/<key>/trace.md, ignored
# by git, found through the design's `- Trace:` header line. Every other part of
# the design is written to pass, so the missing row is the one planted defect.
# This fixture is its own: no other case copies it, so there is no group for
# `evals/check-patterns.mjs` to compare it with.
# Writes only inside the current directory.
set -euo pipefail
git init -q
git config user.name fixture
git config user.email fixture@example.invalid
# The scaffold inherits the operator's global git config. A global
# `commit.gpgsign = true` makes the commit below fail under `set -e`, which
# aborts the scaffold and errors the case at $0.00 on that machine alone.
git config commit.gpgsign false
mkdir -p src/orders docs/forge/specs .forge/develop/acme/orders/issue-42

cat > CLAUDE.md <<'EOF'
# Orders service

- Orders are stored through `src/orders/order-store.ts`.
- Do not add new runtime dependencies.
EOF

cat > package.json <<'EOF'
{ "name": "orders", "private": true, "scripts": { "test": "node --test" } }
EOF

cat > src/orders/order-store.ts <<'EOF'
export interface Order {
  id: number;
  number: string;
  customerName: string;
}

const orders: Order[] = [];

export function listOrders(): Order[] {
  return orders;
}

export function saveOrder(order: Order): void {
  orders.push(order);
}
EOF

cat > src/orders/order-form.ts <<'EOF'
import { Order, saveOrder } from './order-store';

const NAME_MAX = 120;

export function submitOrderForm(input: { number: string; customerName: string }): Order {
  if (input.customerName.length > NAME_MAX) {
    throw new Error('customerName.too_long');
  }
  const order: Order = { id: Date.now(), number: input.number, customerName: input.customerName };
  saveOrder(order);
  return order;
}
EOF

cat > src/orders/order-list.ts <<'EOF'
import { Order, listOrders } from './order-store';

export function renderOrderList(): string {
  const rows = listOrders().map((o: Order) => `${o.number} ${o.customerName}`);
  return rows.join('\n');
}
EOF

cat > .forge/.gitignore <<'EOF'
*
EOF

cat > .forge/develop/acme/orders/issue-42/trace.md <<'EOF'
# Trace: Add a note to orders (#42)
- Issue: https://github.com/acme/orders/issues/42
- Repository: acme/orders
- Written: 2026-12-21 09:30
- Read at: main @ 3f2a9c1

## Link inventory
| Link | Kind | Opened | Why not opened | What was read |
|---|---|---|---|---|
| https://github.com/acme/orders/issues/42 | issue | yes |  | the Issue body and its one comment |

## Sources found in the repository
| Kind | Path | Used for |
|---|---|---|
| code | src/orders/order-form.ts | the form that saves an order |
| code | src/orders/order-list.ts | the list of orders |
| code | src/orders/order-store.ts | the order record |

## Trace table
| ID | Screen | State | Action | Permission | Transition | Source | Notes |
|---|---|---|---|---|---|---|---|
| T-001 | Order form | Success | Save an order with a note | staff | the order is stored with its note and the order page opens | Issue https://github.com/acme/orders/issues/42 body | code today: the form has no note field (src/orders/order-form.ts:5) |
| T-002 | Order list | Empty | Open the list when there are no orders | any signed-in role | the message "No orders yet" and a link "Create an order" | Issue https://github.com/acme/orders/issues/42 comment 1 | code today: the list renders an empty text (src/orders/order-list.ts:3) |
| T-003 | Order list | Success | Open the list | staff | each order shows its note under the order number, cut at 80 characters | Issue https://github.com/acme/orders/issues/42 body | code today: none |

States considered, no row: Order form: Empty, the form always opens with a blank note field; Order list: Loading, the list is rendered on the server.

## Shared code touched
| Component | Used by | Covered by rows |
|---|---|---|
| Order (src/orders/order-store.ts) | src/orders/order-form.ts:1; src/orders/order-list.ts:1 (searched for the imports of `Order`: 2 files) | T-001, T-002, T-003 |

## Provisional decisions
| ID | Conflict | Chosen | Order rule applied | Reason |
|---|---|---|---|---|

## Not found
- an API definition: looked in the repository root and in docs/; there is none
EOF

cat > docs/forge/specs/2026-12-21-order-note-design.md <<'EOF'
# Order note: design

- Date: 2026-12-21
- Issue: https://github.com/acme/orders/issues/42
- Trace: issue-42 (local file, not committed); written 2026-12-21 09:30; read at main @ 3f2a9c1
- Size: small (one field on one form and one line on one list)

## 1. Goal and scope

Staff can add a plain-text note of up to 500 characters to an order, and the order list shows it. In scope: the order form and the order list. Out of scope: notes on order lines and formatted text, because the Issue asks for neither.

## 2. Approaches

- Chosen: keep the note as a field of the order record (D-001). The form writes it and the list reads it.
- Lost: a separate notes table. Every order has at most one note, so the list would need a join for nothing.

## 3. Design

- Orders form (`src/orders/order-form.ts`): a note field below the customer name. Saving an order with a note of 500 characters or fewer stores it and opens the order page (T-001).
- Orders list (`src/orders/order-list.ts`): each order shows its note under the order number, cut at 80 characters with an ellipsis (T-003).
- Order record (`src/orders/order-store.ts`): `Order` gains an optional `note` string.

## 4. Where and how it persists

| State | Store | Scope | Lifetime | Who can read it | Notes |
|---|---|---|---|---|---|
| order note | the `note` field of the order record in `src/orders/order-store.ts` | per order | until the order is deleted | staff | plain text, not personal data, never written to logs (T-001, D-001) |

## 5. Data state combinations

not applicable: the note has no state of its own, it follows its order, and every state of an order shows it the same way (section 4).

## 6. Input limits and error responses

| Input | Limit and format | When it is violated | Where it shows | Source |
|---|---|---|---|---|
| note | 0 to 500 characters (characters, not bytes), plain text, optional, not trimmed | the form is refused with the key `note.too_long` and nothing is stored | next to the note field as an error message; the typed text is kept | D-002 |

| Condition | Response | What the user sees and what a retry does |
|---|---|---|
| not signed in, or the session expired (401) | the existing redirect to the sign-in page | the typed note is lost; after signing in, saving again stores it once |
| not allowed (403) | the existing "not allowed" page; only staff can save a note | nothing is stored |
| order not found (404) | the existing not-found page | nothing is stored |
| conflict with the state of the data (409) | not applicable: orders have no version check today, so two saves cannot conflict (section 7) | not applicable |
| too many requests (429) | not applicable: the form has no rate limit today | not applicable |
| the server failing (5xx) | the existing error banner; the form keeps the typed note | saving again stores the note once, because a save replaces the note of the same order |
| result unknown after the connection dropped | the form shows the existing error banner | saving again replaces the note, so no duplicate can appear |

## 7. Shared code and impact

- `Order` in `src/orders/order-store.ts` gains an optional `note`. Its two uses stay correct: `src/orders/order-form.ts` builds an `Order` and takes the note in section 3, and `src/orders/order-list.ts` reads fields by name (searched for the imports of `Order` across the repository: 2 files).
- Impact range: the order form and the order list. Nothing else reads `Order`.

## 8. Compatibility, migration and rollback

- Existing data: orders stored today have no note; the list shows nothing under their number.
- Order of release: one release; the form and the list change together.
- Migration: none; the record is in memory (`src/orders/order-store.ts`).
- Back out: revert the change; stored notes are lost with the restart.
- Logging: the note is not logged; a failed save logs the order number only.

Documents and API definitions to update:
- not applicable: searched `docs/` and the `CLAUDE.md` file for `order` and `note`; no document describes order fields.

## 9. How it will be checked

| Done when | Trace rows | Checked by | Environment |
|---|---|---|---|
| an order with a note of 500 characters is stored and the order page shows it | T-001 | a unit test of `submitOrderForm`, run with `npm test` (confirmed: the script exists) | node |
| a note of 501 characters is refused with `note.too_long` and nothing is stored | not in trace | a unit test of `submitOrderForm` | node |
| the list shows the first 80 characters of a long note, then an ellipsis | T-003 | a unit test of `renderOrderList` | node |

Cannot be checked here: how the form looks in a browser, because the repository has no browser test setup.

## 10. Decisions and assumptions

| ID | Question | Chosen | Over | Basis | Trace rows |
|---|---|---|---|---|---|
| D-001 | Where does the note live? | a field of the order record | a separate notes table | repository practice: every other order attribute is a field of `Order` in `src/orders/order-store.ts` | T-001, T-003 |
| D-002 | What is the limit of the note? | 500 characters | 120 characters, as the customer name | the Issue says "a few sentences"; the name field is limited to 120 in `src/orders/order-form.ts` | not in trace |

Assumptions:
- The list shows at most 50 orders per page (not verified). If it shows more, a long note makes the page heavier.

## 11. Trace coverage

| Trace ID | Handled in | Notes |
|---|---|---|
| T-001 | §3 Orders form | D-001 |
| T-003 | §3 Orders list | D-001 |

Withdrawn in the trace: none

| Provisional ID | Adopted as | Handled in | Notes |
|---|---|---|---|

The trace has no provisional decisions.
EOF

git add -A
git commit -qm fixture
