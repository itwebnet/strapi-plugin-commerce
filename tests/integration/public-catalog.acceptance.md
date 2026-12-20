# Public catalog acceptance (Owner-run)

Use the isolated synthetic catalog from quickstart and execute
`public-catalog.acceptance.ts` plus the three GET operations from OpenAPI. The
HTTP harness checks allowlisted query keys, list envelope/pagination and physical
ID omission. Manually record category/product detail DTOs and verify exact money,
all required values, fixed documentId ordering, generic unknown/hidden 404, empty
lists, offset beyond end, `hasMore` after eligibility, and zero stock remaining
visible as `unavailable`.

Compile and run the prepared HTTP checks against the already-started Owner host:

```bash
npm run acceptance:compile
COMMERCE_BASE_URL=http://127.0.0.1:1337 node tests/integration/dist/tests/integration/public-catalog.acceptance.js
```

Unpublish category, product and last public variant in turn. Confirm descendants
disappear without changing their own publication flags or leaking through detail.
Republish the valid parent chain and confirm native relations reconstruct while
child drafts remain drafts. Read concurrently during definition and publication
changes using independent requests; no response may mix eligibility snapshots.
Try direct commerce content API/definition reads and, when GraphQL is installed,
inspect its generated schema for all four UIDs. Keep output sanitized and attach
the actual source SHA, versions and result to Issue #2.
