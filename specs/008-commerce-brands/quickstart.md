# Commerce Brands Owner Validation Guide

**Status**: IMPLEMENT acceptance preparation. No integration/contract/E2E/UI,
Strapi, database, Docker or runtime checks were executed by Codex. Owner execution
remains pending Architect static approval of the exact implementation SHA.

## Direct acceptance path for Owner (after Architect review and Owner approval)

Owner-approved UID amendment (2026-12-24): verify automatic slug from name, manual override, save/publish and republish of the same Brand, and rejection of a slug reserved by another Brand's published version. Previous unit proof is for the pre-amendment SHA; repeat affected checks.

1. On an isolated recoverable Commerce host, create Brands A and B and Products
   in two categories. Associate Products with Brand A using the standard
   Content Manager selector. Confirm one Product can have no Brand and each
   Product has at most one Brand.
2. Verify names and slugs reject case/trim-equivalent values found in any draft
   or published version of another Brand. Change Brand A's draft value while its
   published snapshot retains the old value; verify Brand B cannot claim the old
   value. Verify Brand A's own two versions do not conflict.
3. Exercise Keep, Hide and Detach from an otherwise eligible published Product.
   Query Product list/detail, category-products, collection nested Products,
   Brand list/detail and Brand products. Verify hidden Products are filtered
   before pagination everywhere, Brand data is never exposed while unpublished,
   Product own `publishedAt` is unchanged, and Detach clears both Product
   versions and never restores on republish.
4. With a published Brand, save only its draft mode (without publishing) and
   unpublish; verify the latest saved draft mode controls the action and unsaved
   form edits do not. For an unpublished Brand, change mode and verify public
   visibility changes immediately; changing to Detach removes remaining
   associations from both Product versions, and prior detach is never restored.
5. Inject failures during Product relation cleanup and private snapshot cleanup.
   Confirm the whole Brand operation and every Product relation/snapshot write
   roll back, including inside the native bulk path.
6. Delete Brands in each configured mode. Confirm all Product draft/published
   associations clear and no other Product data, publication status or audit
   metadata changes.
7. Verify native Brand create/read/update/publish/delete/discard/clone and
   Product Brand selector permissions with full-admin, read-only-admin and
   end-user identities. Confirm `brandDocumentId` is hidden, non-editable and
   ignored when supplied by a caller.
8. Inspect Content Manager draft and Published views when Product is associated
   with an unpublished Brand; confirm whether standard admin UX is acceptable
   without a custom editor.
9. Upgrade a disposable retained-data Commerce database using the project
   guarded procedure, repeat startup, and verify existing Products remain
   unbranded and pre-feature catalog/media/admin state is retained.

Expected results are specified in [data-model.md](./data-model.md),
[lifecycle contract](./contracts/lifecycle.md),
[administration contract](./contracts/administration.md), and
[canonical OpenAPI](../001-commerce-catalog/contracts/openapi.yaml). Existing
Product eligibility, variant rules, exact-price behavior, category/collection/
media projections, anonymous access, pagination and generic 404 behavior remain
mandatory regression checks.

## Codex evidence after implementation

Evidence recorded on the implementation tree based on approved TASKS SHA `1e1f1ff88c5c214830577f9f1c850d51fdfe8b13`; source checks below ran after the Feature 008 source and test changes were complete:

- `npm run test:unit` — passed, 135 tests, 0 failures. This ran isolated unit tests only.
- `npm run typecheck` — passed (`tsc --noEmit`).
- `npm run acceptance:compile` — passed (`tsc -p tests/integration/tsconfig.json`); this compiled Owner-only acceptance fixtures and did not execute them.
- Node YAML parse and internal `$ref` resolution for `specs/001-commerce-catalog/contracts/openapi.yaml` and `specs/008-commerce-brands/contracts/openapi.yaml` — passed.
- Local Markdown link-target check for this quickstart, Feature 008 tasks and Feature 001 administration contract — passed.
- `git diff --cached --check` — passed against the full staged delivery diff, including the final task/evidence edits.

No integration/contract/E2E/UI/runtime, Strapi, Docker or database checks were run. T030–T031 remain Owner-only and open. Unit mocks prove algorithm/order/write set, not actual Strapi behavior.

## Architect static correction — 2026-12-24

Reviewed the initial IMPLEMENT delivery `5d8354f484b38c70a1d173d29d6a8ec9359c16b3`.
Corrected the Product graph postconditions for native unpublish/delete and
restricted association changes to the expected target version; ensured public
Product Brand projection cannot inherit a native draft relation; enforced a
non-null Brand mode and rejected invalid persisted modes rather than treating
them as Keep. Cleanup verification also reads non-Brand Product associations.
Added isolated regression coverage for these corrections.
The original Codex results above apply only to the initial delivery. The
corrected tree requires a fresh unit/typecheck/acceptance-compile run; these
checks and dynamic T030–T031 remain unexecuted for the correction.

## Guarded Owner commands (T030–T031; do not run before static approval)

Use the Feature 007 VALIDATE procedure to install a package built from the full
Architect-approved implementation SHA on its isolated, recoverable Owner host.
Keep the host and database in the `commerce_validation_*` namespace and use the
Feature 007 secret paths and isolation rules. Do not copy data from ABS, PROD or
legacy test hosts. Each acceptance program verifies branch, local/remote SHA,
clean worktree, artifact digest, Strapi 5.67.0, Node 22.23.4, host process and
disposable database before HTTP checks.

After static approval, use the pinned toolchain and compile (compile only):

```bash
nvm use
npm run acceptance:compile
```

Prepare guarded host identity and synthetic document IDs as environment
variables without printing secrets. Admin tokens must follow the project local
secret procedure. Run the three Owner programs against loopback only:

```bash
export APPROVED_SHA='<full Architect-approved implementation SHA>'
export COMMERCE_ARTIFACT_PATH='<absolute path to the exact package tarball>'
export COMMERCE_ARTIFACT_SHA256='<64-character tarball SHA-256>'
export COMMERCE_HOST_DIR='<guarded VALIDATE host directory>'
export COMMERCE_DATABASE_NAME='commerce_validation_<disposable-name>'
export COMMERCE_HOST_PID='<running guarded Strapi PID>'
export COMMERCE_BASE_URL='http://127.0.0.1:13478'
export COMMERCE_BRAND_DOCUMENT_ID='<published synthetic Brand documentId>'
export COMMERCE_UNPUBLISHED_BRAND_DOCUMENT_ID='<unpublished synthetic Brand documentId>'
export COMMERCE_BRANDED_PRODUCT_DOCUMENT_ID='<eligible associated Product documentId>'
export COMMERCE_UNBRANDED_PRODUCT_DOCUMENT_ID='<eligible unbranded Product documentId>'
export COMMERCE_KEEP_PRODUCT_DOCUMENT_ID='<otherwise-eligible Keep Product documentId>'
export COMMERCE_HIDE_PRODUCT_DOCUMENT_ID='<otherwise-eligible Hide Product documentId>'
export COMMERCE_DETACHED_PRODUCT_DOCUMENT_ID='<otherwise-eligible detached Product documentId>'
node tests/integration/dist/tests/integration/brand-administration.test.js
node tests/integration/dist/tests/integration/brand-lifecycle.test.js
node tests/integration/dist/tests/integration/brand-public-api.test.js
```

Unset all tokens and host variables after acceptance. Return actual output,
host/package identities, fixture IDs and before/after status evidence to the
Architect. A prepared command or scenario is not passing evidence.

## Additive schema validation (T031; Owner-only)

On a fresh disposable host, confirm startup creates the Brand content type,
Product relation storage and nullable private `brandDocumentId`. On a retained
data copy from the approved Commerce baseline, apply only the exact-SHA package
update procedure; capture existing Product/Category/Variant/Collection/media
counts and representative synthetic IDs before and after. Confirm existing
Products remain unbranded, no existing data/layout is lost, and a second startup
is idempotent. Strapi native schema sync remains the only schema owner: no SQL
migration, backfill, seed change or manual DDL is part of Feature 008. Stop and
report any schema drift, count loss or startup error.

## Cleanup failure injection (T030; Owner-only)

In a disposable copy only, create a temporary PostgreSQL fault injector that
rejects one targeted Product relation cleanup and another that rejects the
private Brand snapshot clear after relation cleanup. Use one Brand with multiple
draft and published associated Product rows so failure occurs after an earlier
cleanup step. Repeat for Brand unpublish Detach, unpublished mode change to
Detach, physical delete in each configured mode, and a native bulk operation.
Compare Brand publication/mode and every Product relation, private snapshot,
`publishedAt`, business field and audit timestamp before/after. Remove the
temporary injector only on that disposable DB. Every injected failure must leave
all original data and statuses unchanged; never use ABS/PROD.

## Dynamic check ownership

Owner alone runs integration/contract/runtime/UI/RBAC/database tests after
Architect static approval and passing exact-revision unit/source checks. Dynamic
checks include actual Strapi 5.67.0 relation/D&P semantics, transaction/savepoint
rollback, Content Manager behavior, RBAC, native bulk paths, schema sync and
retained-data upgrade. Obtain actual outputs; no proposed command here is proof
of success. Feature 007 T025 and its deferred checks remain open. Codex did not
execute T030–T031.

## Owner reduced acceptance — 2026-12-24

Owner approved reduced acceptance for integration into main and ABS DEV use only. Full VALIDATE is not complete; no release or PROD approval. Source SHA `f0873d864168f6a1a18f6eb99a49281e298e9441`: Owner unit and typecheck PASS; Docker VALIDATE startup healthy, Strapi 5.67.0, package SHA-256 `68eba81cc5f529813a98bdfb0c63a09fdde0336714a7484e8895b6c305e0437d`. Native Brand form, automatic slug, manual override, save/publish and republish confirmed by Owner. All remaining dynamic checks above (including cross-version collision, Product association, lifecycle, rollback, public API, RBAC and retained catalog upgrade) remain open; T030–T031 and Feature 007 T025 remain unchecked. Docker VALIDATE uses `commerce_validate`; the older host/PID acceptance guard requires reconciliation before executing those programs. Continue practical verification in ABS DEV, correcting defects in Commerce. Release gate #4 remains open.
