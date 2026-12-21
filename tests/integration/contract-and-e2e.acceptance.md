# Final contract and end-to-end acceptance (Owner-run)

This is the final dynamic gate. Run only after T035 Architect Review and explicit
Owner approval at T036, using Architect's guarded SHA command from the quickstart.
Keep the clean-host package artifact separate from source and record its SHA-256.

## Guard and executable command sequence

Compile from the project checkout only. Set `APPROVED_SHA` to the exact full
revision Architect approved. The executable HTTP harnesses re-check the feature
branch, exact local and remote SHA, expected origin and clean worktree before
making requests. Use the same synthetic host/database and retain its exact
Node, Strapi, SDK and PostgreSQL versions and package artifact hash.

```bash
npm run acceptance:compile
export APPROVED_SHA='<40-character Architect-approved SHA>'
export COMMERCE_ARTIFACT_PATH='/absolute/path/to/commerce-plugin.tgz'
export COMMERCE_ARTIFACT_SHA256='<64-character tarball SHA-256>'
export COMMERCE_PRODUCT_DOCUMENT_ID='<published synthetic product documentId>'
export COMMERCE_VARIANT_DOCUMENT_ID='<synthetic variant documentId>'
export COMMERCE_CATEGORY_DOCUMENT_ID='<synthetic category documentId>'
export COMMERCE_DEFINITION_DOCUMENT_ID='<synthetic definition documentId>'
export COMMERCE_HIDDEN_PRODUCT_DOCUMENT_ID='<draft/unpublished synthetic product documentId>'
export COMMERCE_BULK_PUBLISH_VALID_CATEGORY_ID='<complete draft category documentId>'
export COMMERCE_BULK_PUBLISH_INVALID_CATEGORY_ID='<incomplete draft category documentId>'
export COMMERCE_BULK_DELETE_VARIANT_A_ID='<complete variant documentId>'
export COMMERCE_BULK_DELETE_VARIANT_B_ID='<only other complete stored variant of the same published product>'
export COMMERCE_BASE_URL=http://127.0.0.1:1337
node tests/integration/dist/tests/integration/public-catalog.acceptance.js
```

Then enter full-admin, read-only-admin and end-user JWTs interactively, run the
native Content Manager/RBAC check, and clear the shell variables afterward:

```bash
read -rs -p 'Admin JWT: ' COMMERCE_ADMIN_TOKEN; export COMMERCE_ADMIN_TOKEN; echo
read -rs -p 'Read-only admin JWT: ' COMMERCE_READONLY_ADMIN_TOKEN; export COMMERCE_READONLY_ADMIN_TOKEN; echo
read -rs -p 'End-user JWT: ' COMMERCE_END_USER_TOKEN; export COMMERCE_END_USER_TOKEN; echo
node tests/integration/dist/tests/integration/catalog-management.acceptance.js
unset COMMERCE_ADMIN_TOKEN COMMERCE_READONLY_ADMIN_TOKEN COMMERCE_END_USER_TOKEN
```

Run the PostgreSQL savepoint/lock harness after setting the disposable host
directory; it starts no HTTP server and prints no connection values:

```bash
# Stop the disposable HTTP host before running the standalone Strapi process.
export COMMERCE_HOST_DIR='/absolute/path/to/disposable/strapi-host'
export COMMERCE_DATABASE_NAME='commerce_validation_example'
node tests/integration/dist/tests/integration/postgres/catalog-transaction.acceptance.js
unset COMMERCE_HOST_DIR COMMERCE_DATABASE_NAME
```

These commands exercise real HTTP, native Content Manager and database runtime,
so only the Owner runs them after T035 and explicit T036 approval. Codex may
compile them without executing them.

1. Complete `tests/integration/postgres/catalog-transaction.acceptance.md` and
   capture real PostgreSQL 17 isolation, same-connection advisory lock,
   savepoint rollback and outer lock lifetime results.
2. Complete `tests/integration/clean-host-install.acceptance.md` and
   `catalog-management.acceptance.md`, recording actual SDK, Strapi, Node and
   package versions, installed package identity, native routes/RBAC, and all
   lifecycle and failure-state checks.
3. Complete `public-catalog.acceptance.md` against all three operations in
   `contracts/openapi.yaml`. Use the same synthetic fixture and compare exact
   allowlisted DTOs, hidden-chain behavior, pagination and errors.
4. Re-run the quickstart end-to-end flow with synthetic apparel and electronics,
   including invalid input rejection with unchanged stored state and zero-stock
   availability.

5. In standard Content Manager, capture (with secrets removed) the native create,
   update, clone, publish, unpublish, discard and bulk action requests/payloads.
   Keep this separate from the public endpoint DTO evidence above and verify all
   access decisions with the synthetic role matrix.

## Evidence fields

Record one sanitized line per executable check: exact source SHA, source branch
and origin, host package version, Node/SDK/TypeScript versions, PostgreSQL major
and `SHOW transaction_isolation`, package tarball SHA-256 when used, harness or
route/scenario, synthetic document IDs, expected and actual state summary,
exit/status, and sanitized output location. Never include a JWT, cookie,
authorization header, database URL/password, stack trace or raw SQL failure.

Do not use production services or credentials. Capture sanitized command,
environment/version facts, source SHA, artifact hash, outcome, and output for
each check in Issue #2. Preparation or static/unit success cannot close this
gate; report any failure for bounded correction and Architect re-review.
