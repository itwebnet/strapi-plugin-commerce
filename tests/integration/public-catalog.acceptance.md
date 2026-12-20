# Public catalog acceptance (Owner-run)

Use the isolated synthetic catalog from quickstart and execute
`public-catalog.acceptance.ts` plus the three GET operations from OpenAPI. The
HTTP harness requires nonempty synthetic categories and a configured published
product; it always checks list and detail (it cannot skip detail when the list is
empty). It asserts exact DTO key allowlists, nested price shape, physical/editor
field omission, a configured hidden/draft product 404, malformed pagination and
the detail/list DTO match. Set the expected product and hidden product IDs before
running.

Compile and run the prepared HTTP checks against the already-started Owner host:

```bash
npm run acceptance:compile
APPROVED_SHA='<40-character Architect-approved SHA>' \
COMMERCE_PRODUCT_DOCUMENT_ID='<published synthetic product documentId>' \
COMMERCE_HIDDEN_PRODUCT_DOCUMENT_ID='<draft/unpublished synthetic product documentId>' \
COMMERCE_ARTIFACT_PATH='/absolute/path/to/commerce-plugin.tgz' \
COMMERCE_ARTIFACT_SHA256='<64-character tarball SHA-256>' \
COMMERCE_BASE_URL=http://127.0.0.1:1337 \
node tests/integration/dist/tests/integration/public-catalog.acceptance.js
```

Unpublish category, product and last public variant in turn. Confirm descendants
disappear without changing their own publication flags or leaking through detail.
Republish the valid parent chain and confirm native relations reconstruct while
child drafts remain drafts. Read concurrently during definition and publication
changes using independent requests; no response may mix eligibility snapshots.
Try direct commerce content API/definition reads and, when GraphQL is installed,
inspect its generated schema for all four UIDs. Keep output sanitized and attach
the actual source SHA, versions and result to Issue #2.
