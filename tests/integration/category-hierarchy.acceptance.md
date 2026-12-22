# Category Hierarchy Owner Acceptance

**Owner-run during VALIDATE only.** Do not run until Architect static approval
and exact-revision unit/source verification. Use synthetic data on the guarded
Commerce DEV host, not ABS. Record the full tested SHA and host identity.

## Admin tree, permissions and lifecycle

1. With an authorized Admin, open Content Manager → Category → Manage hierarchy.
   Verify the modal shows readable category names, levels, order and own publication
   state; expand/collapse and follow a node link to native Category editing. Verify
   no separate sidebar entry and no action on other content-type lists. A read-only
   Category role must not drag; a role without read access must not see the action.
2. Create root and nested categories in Content Manager. Reopen the tree and
   verify saved order. Move a root under another category and verify its
   descendants remain attached. Reorder siblings, then move across parents and
   verify destination append behavior. Close after a placement, verify the native
   list refreshes at the same URL, and reopen to confirm saved order.
3. Attempt self-parent and descendant-parent cycles, a missing parent, and
   deletion of categories with children, assigned products or definitions.
   Each rejected operation must leave state unchanged.
4. Save a draft move for a published category. Verify public parent/order stays
   unchanged until that category is explicitly published. Verify no siblings or
   descendants become published as a side effect.
5. Save a draft child under an unpublished parent, then attempt publication.
   Draft save should succeed and publication should be rejected. Unpublish and
   republish an ancestor with a mix of published and draft descendants; only
   already-published, eligible descendants should reappear.
6. Exercise native Category create/update/clone/discard/delete, publish,
   unpublish and supported bulk paths. Include a batch with one invalid change
   and confirm the operation is atomic.
7. With restricted record and field permissions, test full-tree read, partial
   sibling visibility, parent/order update denial and direct endpoint calls.
   A denied request must not leak protected identifiers or change any sibling.
8. Cause a controlled later native write failure during a multi-sibling
   reorder, using the established project method. Confirm rollback restores all
   parent and rank values. Do not induce failures on a shared environment.

## Guarded setup and evidence

Use the project Runbook's guarded DEV synchronization, backup/recovery and
secret handling. Set only non-secret identifiers such as
`COMMERCE_BASE_URL` and `COMMERCE_CATEGORY_DOCUMENT_ID` in the shell. Do not
place credentials or secret values in command arguments, logs, Git or this
record. Capture pre/post synthetic Category, Product, definition and publication
state, request/response evidence, environment identity and exact commit SHA.
These checks are pending until Owner executes them.

## Public HTTP contract

After the above setup, use the configured REST prefix (normally `/api`) and
the exact path in the OpenAPI contract:

```sh
curl -i "$COMMERCE_BASE_URL/api/commerce/catalog/categories/tree"
curl -i "$COMMERCE_BASE_URL/api/commerce/catalog/categories/$COMMERCE_CATEGORY_DOCUMENT_ID"
curl -i "$COMMERCE_BASE_URL/api/commerce/catalog/categories/$COMMERCE_CATEGORY_DOCUMENT_ID/products?limit=1&offset=0"
```

Verify tree sibling order and nesting; category detail has immediate children
only; category products are directly assigned only. Create mixed eligible and
ineligible products around a page boundary and verify filtering precedes
`offset`, `limit` and `hasMore`. Verify unknown, draft, unpublished and
ancestor-hidden category requests return the same generic 404; malformed and
repeated pagination parameters follow existing 400 behavior. Check Feature 001
Product list/detail and Feature 003 Collection list/detail for descendants of
hidden ancestors and confirm they disclose no hidden category or product data.
