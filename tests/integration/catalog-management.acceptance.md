# Catalog management acceptance (Owner-run)

Run against the guarded disposable Strapi 5.67.0/PostgreSQL 17 host only after
Architect static approval. The HTTP function in
`catalog-management.acceptance.ts` checks anonymous public access, pagination
shape, query allowlisting, generic hidden 404, and no anonymous generic category
CRUD. It does not replace the required authenticated role and Content Manager
checks below.

Compile from the source checkout, then run against the already-started disposable
Owner host (the script sends HTTP requests and does not start any service):

```bash
npm run acceptance:compile
COMMERCE_BASE_URL=http://127.0.0.1:1337 node tests/integration/dist/tests/integration/catalog-management.acceptance.js
```

## Native route payloads

Content Manager route names are Strapi-version-specific and must be captured from
the pinned host rather than guessed. For direct native Document Service probes,
the equivalent payloads under test are:

```json
{"data":{"name":"Synthetic Apparel","attributes":{"department":"synthetic_apparel"}},"status":"draft"}
```

```json
{"data":{"category":{"connect":[{"documentId":"<category-documentId>"}]},"name":"Synthetic Shirt","attributes":{"material":"synthetic_cotton"}},"status":"draft"}
```

```json
{"data":{"product":{"connect":[{"documentId":"<product-documentId>"}]},"sku":"SYN-APPAREL-M","attributes":{"size":"M"},"priceAmount":"49.90","currency":"USD","stock":8},"status":"draft"}
```

The payloads above are test inputs, not public commerce routes. Parent selectors
are assigned on Product and Variant. Never edit inverse collections. Capture
native Content Manager RBAC permission names and request paths from this exact
host as part of the evidence.

## Required manual lifecycle and permission coverage

1. As an authorized administrator create both categories and their typed
   definitions. Confirm inverse collections are read-only and direct inverse
   edits return native validation errors.
2. Exercise anonymous, Users & Permissions user, content API token, and
   read-only-admin create/update/delete/publish/definition actions. Confirm
   denied requests leave state unchanged.
3. Use authorized Content Manager create/update/publish/unpublish/discard/clone
   and bulk routes. Test ordinary draft create, explicit save-and-publish,
   incomplete publish, status-bearing update, duplicate-SKU clone, and mixed
   bulk failure. A failed operation/batch must preserve prior values.
4. Test category/product/variant relation connect/set/disconnect forms using
   documentId and physical entry IDs, conflicting targets, unchanged inverse
   echoes, delete/reparent, retained definition anchors, and last complete
   stored-variant protection in both snapshots.
5. Test definitions changing type/key/level/category/requiredness and deletion
   against all affected drafts and published snapshots.
6. Save and read `9007199254740993.01`, `0.001`, and `0` exactly. Reject JSON
   numbers, unmatched amount/currency, invalid currency, invalid stock and
   duplicate logical SKU without modifying previously valid state.

Reuse the PostgreSQL transaction harness at `postgres/catalog-transaction.acceptance.md`.
Record sanitized before/after identifiers and outputs in Issue #2; never record
credentials, cookies, headers or secret values.
