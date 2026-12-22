# Category Hierarchy Validation Guide

This guide prepares checks for a later authorized implementation. No checks below
were run during PLAN. Use synthetic records only. Do not execute dynamic scenarios
until Architect static approval and exact-revision unit/source checks are complete.

## Prerequisites

- Owner-approved exact implementation revision installed in the existing Commerce
  DEV host running Strapi 5.67.0, Node 22 and PostgreSQL 17.
- Owner's normal guarded backup/recovery and synchronization procedure for that
  DEV environment. Do not substitute or inspect unrelated secret locations.
- One authorized Admin account with Category and related Product/definition
  permissions, plus a restricted account for RBAC checks.
- HTTP client pointed at the host's configured Strapi base URL. Default REST
  prefix is `/api`; use the host's documented override if configured otherwise.
- Synthetic categories, products and attribute definitions only; no ABS data.

## Codex unit/source checks (later IMPLEMENT; Codex executes)

Prepare focused isolated unit coverage for:

1. Draft and published parent graphs validated independently; parent existence,
   self-parent, indirect cycle, missing ancestor and changed subtree cases.
2. Sibling ordering, deterministic tie break and append-on-move behavior.
3. Full ancestor visibility for category tree/detail, Product and Collection
   candidate reads; filtering before pagination and `hasMore`.
4. Tree/detail/product DTO allowlists and unchanged existing DTO shapes.

After Architect approval and implementation, inspect every command and run only
these isolated groups plus permitted source/type checks. Do not run aggregate
commands that can start a host or non-unit suite. Record exact SHA and actual
output. Tests should use synthetic in-memory fixtures with no live services,
database, container or deployed runtime.

## Owner dynamic acceptance (later VALIDATE; Owner executes)

Run against the guarded Commerce DEV host after required static approval and
exact-revision unit/source success.

### A. Upgrade and existing data

1. Capture the existing synthetic Category, Product, AttributeDefinition and
   media state using the project's guarded baseline procedure.
2. Synchronize/install the approved revision and restart the host using the
   existing Owner-runbook commands.
3. Confirm existing categories remain roots, all existing data/relations and
   publication states remain intact, and Feature 001–004 endpoints retain their
   established fields and envelopes.
4. Repeat startup once and confirm no duplicate hierarchy records or data changes.

### B. Admin hierarchy and native lifecycle

1. In Commerce Category Tree, create roots and multiple nested levels; expand and
   collapse branches; save and reopen. Confirm sibling order persists.
2. Drag a category with descendants to another parent. Confirm the whole subtree
   moves, existing products/definitions remain attached, and the moved category
   is appended to the destination siblings. Manually reorder roots and children;
   confirm affected drafts change together or not at all. Verify a same-parent
   reorder does not change public sibling order before explicit publication of
   the affected categories.
3. Verify a proposed self-parent and descendant-parent cycle fail with no partial
   state change. Verify missing parent and deletion of a category with children,
   products or definitions are rejected.
4. Save a draft move on a published category and confirm its public placement is
   unchanged. Explicitly publish that category and confirm the published subtree
   moves without changing descendant publication statuses or publishing their
   draft content.
5. Save a draft child under an unpublished parent; confirm draft save succeeds
   while publish is rejected. Unpublish a parent with mixed descendant states;
   confirm effective subtree/product hiding without state changes. Republish and
   confirm only previously published, still-eligible descendants return.
6. Exercise native Category create/update/clone/discard/delete, publish/unpublish
   and supported bulk actions. Confirm each follows the same invariants and an
   invalid batch is atomic.

### C. Public API and pagination

Use the OpenAPI contract in [contracts/openapi.yaml](contracts/openapi.yaml).

```sh
curl -i "$COMMERCE_BASE_URL/api/commerce/catalog/categories/tree"
curl -i "$COMMERCE_BASE_URL/api/commerce/catalog/categories/$COMMERCE_CATEGORY_DOCUMENT_ID"
curl -i "$COMMERCE_BASE_URL/api/commerce/catalog/categories/$COMMERCE_CATEGORY_DOCUMENT_ID/products?limit=1&offset=0"
```

Verify tree nesting and sibling order; detail returns only immediate children;
category products are direct assignments even when children exist. Test a page
boundary with mixed eligible/ineligible products and confirm totals/`hasMore`
are based on eligible results. Unknown, draft and hidden category requests must
share the generic unavailable response. Malformed/repeated query parameters must
follow existing 400 behavior. Check Feature 001 product list/detail and Feature
003 collection list/detail under a hidden ancestor; none may expose descendant
categories/products or leak their IDs, names or counts.

### D. RBAC, failures and concurrency

1. Use a restricted account to attempt read, move, reorder, publish and delete
   operations across records/fields it cannot access. Verify server denial and no
   protected data or identifiers in responses/errors. Call the internal tree
   placement endpoint directly without rights to a sibling, destination or
   parent/order field: reject the entire operation, leaving all draft ranks and
   parents unchanged.
2. Apply record conditions that hide part of a sibling list. Verify the UI does
   not offer unsafe ordering and server operations reject moves that would alter
   hidden siblings.
3. Attempt conflicting tree changes through supported Admin paths. Verify
   transaction lock/savepoint behavior leaves either the complete valid change
   or the previous state, never a partial subtree or order.

Record exact tested commit SHA, host/config identity, guarded commands, and actual
outputs in the project record. Keep unexecuted checks marked pending; this guide
does not close Release Gate #4.
