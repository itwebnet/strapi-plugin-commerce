# Category Hierarchy Validation Guide

This guide separates Codex IMPLEMENT checks from Owner VALIDATE checks. Use
synthetic records only. Dynamic scenarios remain pending until Architect static
approval and exact-revision unit/source verification are complete.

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

## Codex unit/source checks (IMPLEMENT; Codex executes)

Prepare focused isolated unit coverage for:

1. Draft and published parent graphs validated independently; parent existence,
   self-parent, indirect cycle, missing ancestor and changed subtree cases.
2. Sibling ordering, deterministic tie break and append-on-move behavior.
3. Full ancestor visibility for category tree/detail, Product and Collection
   candidate reads; filtering before pagination and `hasMore`.
4. Tree/detail/product DTO allowlists and unchanged existing DTO shapes.

Activate and verify the project toolchain first:

```sh
nvm use
node -v
npm -v
```

Then, from the repository root, the individually allowed checks are:

```sh
npm run unit:compile
node --test \
  tests/unit/dist/tests/unit/category-hierarchy.test.js \
  tests/unit/dist/tests/unit/category-tree-admin.test.js \
  tests/unit/dist/tests/unit/public-catalog.test.js \
  tests/unit/dist/tests/unit/category-hierarchy-navigation.test.js
npm run typecheck
git diff --check
```

Inspect the command scripts and compiled test paths before use. The four
specified test files are isolated synthetic unit tests. Do not run aggregate
`npm test`, `npm run test:unit`, `acceptance:compile`, build, DEV, database,
container, Strapi lifecycle, HTTP, Admin UI or RBAC checks during IMPLEMENT.
Record exact SHA and actual output. Unit and static results do not prove Strapi
or PostgreSQL runtime behavior.

## Owner dynamic acceptance (VALIDATE; Owner executes)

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

1. Create synthetic categories in Content Manager → Category using native Create.
   Open **Manage hierarchy** on the Category list; arrange roots and multiple
   nested levels, expand/collapse, close and reopen. Confirm sibling order
   persists, the list refreshes after placement, node links open native editing,
   and the action appears neither on other content types nor as a sidebar item.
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

The Owner's required dynamic work includes guarded install/upgrade and retained
data, Strapi lifecycle, Admin tree/drag-and-drop, RBAC, transaction and rollback,
HTTP contract, integration and E2E scenarios. Detailed procedures are prepared
in [Admin acceptance](../../tests/integration/category-hierarchy.acceptance.md)
and [upgrade acceptance](../../tests/integration/category-hierarchy-upgrade.acceptance.md).
Codex does not execute or delegate these checks. Their results are not available
until the Owner runs them after the applicable approval gates.
