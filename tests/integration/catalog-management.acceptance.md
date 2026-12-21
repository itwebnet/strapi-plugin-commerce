# Native Content Manager and RBAC acceptance (Owner-run)

Run only against the guarded disposable Strapi 5.67.0/PostgreSQL 17 host after
Architect static approval. `catalog-management.acceptance.ts` exercises the
native Content Manager collection routes with synthetic document IDs and admin
JWTs supplied through process environment variables. It never writes token
values to output.

## Native route and payload surface

The pinned Content Manager collection controller accepts these routes:

| Operation | Native route |
| --- | --- |
| Create draft | `POST /content-manager/collection-types/:model` |
| Read | `GET /content-manager/collection-types/:model/:documentId?status=draft` |
| Existing relations | `GET /content-manager/relations/:model/:documentId/:targetField` |
| Save draft | `PUT /content-manager/collection-types/:model/:documentId` |
| Publish or save-and-publish | `POST /content-manager/collection-types/:model/:documentId/actions/publish` |
| Unpublish | `POST /content-manager/collection-types/:model/:documentId/actions/unpublish` |
| Discard changes | `POST /content-manager/collection-types/:model/:documentId/actions/discard` |
| Clone | `POST /content-manager/collection-types/:model/clone/:sourceId` |
| Bulk publish | `POST /content-manager/collection-types/:model/actions/bulkPublish` |
| Bulk unpublish | `POST /content-manager/collection-types/:model/actions/bulkUnpublish` |
| Bulk delete | `POST /content-manager/collection-types/:model/actions/bulkDelete` |
| Delete | `DELETE /content-manager/collection-types/:model/:documentId` |

Collection models are the plugin UIDs: `plugin::commerce.category`,
`plugin::commerce.attribute-definition`, `plugin::commerce.product`, and
`plugin::commerce.variant`. Body data is the native Content Manager document
input (fields at the top level, not wrapped in a custom commerce envelope).
Representative calls:

```http
POST /content-manager/collection-types/plugin::commerce.category
Content-Type: application/json

{"name":"Synthetic Apparel","attributes":{"department":"synthetic_apparel"}}
```

```http
POST /content-manager/collection-types/plugin::commerce.product
Content-Type: application/json

{"category":{"connect":[{"documentId":"<category-documentId>"}]},"name":"Synthetic Shirt","attributes":{"material":"synthetic_cotton"}}
```

```http
POST /content-manager/collection-types/plugin::commerce.variant
Content-Type: application/json

{"product":{"connect":[{"documentId":"<product-documentId>"}]},"sku":"SYN-APPAREL-M","attributes":{"size":"M"},"priceAmount":"49.90","currency":"USD","stock":8}
```

Bulk action bodies use the native `documentIds` array and, where required, the
native locale field, for example `{"documentIds":["<doc-a>","<doc-b>"]}`. Clone
uses the native source ID after `/clone/`; Content Manager auto-clone uses
`/auto-clone/:sourceId`. The `publish` endpoint supports saving and publishing in a
single Content Manager request. Ordinary native create/save forces draft even if the body contains
`status: "published"`. Direct **Document Service** create with published status
must fail closed; the initialized-host PostgreSQL harness exercises that path.
For a missing published version, the native detail endpoint may return HTTP 200
with empty `data` rather than HTTP 404. Native detail responses represent relations
as counts, not populated document identities. To verify the definition's retained
category anchor, use the existing-relations endpoint: exactly one linked result
must have the expected logical `documentId` and `publishedAt: null` before and
after parent unpublication. Its display `status` may be `published` while the
linked physical row is the draft.

## Executable HTTP/RBAC checks

Before running, create isolated synthetic records through standard Content
Manager and configure three admin identities: full catalog admin, read-only
admin, and an authenticated Users & Permissions end-user. Set process variables
without echoing them; tokens should come from the approved local secret handling
for this disposable project environment.

```bash
npm run acceptance:compile
read -rs -p 'Admin JWT: ' COMMERCE_ADMIN_TOKEN; export COMMERCE_ADMIN_TOKEN; echo
read -rs -p 'Read-only admin JWT: ' COMMERCE_READONLY_ADMIN_TOKEN; export COMMERCE_READONLY_ADMIN_TOKEN; echo
read -rs -p 'End-user JWT: ' COMMERCE_END_USER_TOKEN; export COMMERCE_END_USER_TOKEN; echo
export APPROVED_SHA='<40-character Architect-approved SHA>'
export COMMERCE_PRODUCT_DOCUMENT_ID='<published synthetic product documentId>'
export COMMERCE_VARIANT_DOCUMENT_ID='<synthetic variant documentId>'
export COMMERCE_CATEGORY_DOCUMENT_ID='<synthetic category documentId>'
export COMMERCE_DEFINITION_DOCUMENT_ID='<synthetic definition documentId>'
export COMMERCE_BULK_PUBLISH_VALID_CATEGORY_ID='<complete draft category documentId>'
export COMMERCE_BULK_PUBLISH_INVALID_CATEGORY_ID='<incomplete draft category documentId>'
export COMMERCE_BULK_DELETE_VARIANT_A_ID='<complete variant documentId>'
export COMMERCE_BULK_DELETE_VARIANT_B_ID='<only other complete stored variant of the same published product>'
export COMMERCE_ARTIFACT_PATH='/absolute/path/to/commerce-plugin.tgz'
export COMMERCE_ARTIFACT_SHA256='<64-character tarball SHA-256>'
COMMERCE_BASE_URL=http://127.0.0.1:1337 node tests/integration/dist/tests/integration/catalog-management.acceptance.js
unset COMMERCE_ADMIN_TOKEN COMMERCE_READONLY_ADMIN_TOKEN COMMERCE_END_USER_TOKEN
```

The executable checks anonymous public reads, invalid query and hidden detail
responses, absence of generic category CRUD, native Content Manager read of a
synthetic variant, native `ValidationError` field/reason payloads, and unchanged
variant fields after rejected price/stock edits. It exercises duplicate-SKU
native clone rejection, mixed valid/incomplete native bulk publication rollback,
and bulk delete rejection when the selection removes every complete stored
variant from a retained published product. It checks ordinary status-bearing create/save remains draft-only, authorized
save-and-publish, concurrent HTTP read/write snapshot coherence, exact decimal
round trip, zero-stock availability, discard, unpublish and republish. It
also verifies that read-only admins and end-users cannot create/update/delete/
publish/unpublish or change definitions. The full admin must be able to read the
same Content Manager records.

## Native UI lifecycle and transaction checks

Use the standard Content Manager, retaining native permissions. Exercise create,
save-and-publish, clone, discard, unpublish and the three bulk actions listed
above. In browser network capture verify each request body and response while
keeping cookies/JWTs out of evidence. Include duplicate-SKU clone, an invalid
member in a mixed bulk publish/delete selection, and a multi-document operation
that removes the last complete variant of a retained published product. For
each rejection, capture synthetic before/after state and prove no selected
member partially committed. Repeat with definition type/key/level/category/
requiredness edits, parent relations by both documentId and physical row ID,
conflicting relation commands, unchanged inverse echoes, and parent
unpublish/republish. Use existing-relations reads to show retained draft anchors
and public detail reads to show no published descendant fallback.

Use `postgres/catalog-transaction.acceptance.md` for lock, nested savepoint,
outer transaction, and independent connection evidence. Do not copy credentials,
headers, cookies, database connection strings or SQL diagnostics into Issue #2.
Report route, synthetic IDs, state summary, exact source SHA and sanitized
result only.
