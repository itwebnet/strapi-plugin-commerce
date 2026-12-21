# Product Collections Owner Acceptance (V1–V6)

Run only after Architect static review and exact-revision unit/source success.
All procedures use synthetic data in the approved disposable Strapi 5.67.0 /
PostgreSQL 17 loopback host, Node 22.23.4. Never use ABS or retained validation
environments. Record source SHA, artifact SHA-256, host/database identity, command,
actual output, and result in Issue #5. Do not infer native behavior from unit mocks.

## V1 — Fresh install and retained-data upgrade

Keep fresh install and upgrade as separate runs. For upgrade, create a separately
identified copy from the accepted Feature 002 artifact and capture recovery dump,
logical snapshots, schema history, physical rows/joins, product/variant links and
layouts before installing this artifact. Capture requires:

```bash
COMMERCE_BASELINE_SOURCE_SHA=e34a360e177d6de84ceb0343bd5f38dd540bc0a4
COMMERCE_BASELINE_ARTIFACT_SHA256=1366c3bbe3eb346726d481457554f04800eaebbf67b770db2759bcbf4e79677c
# Also set COMMERCE_F002_VALIDATION_HOST_DIR and
# COMMERCE_F002_VALIDATION_DATABASE_NAME to the retained Feature 002 environment.
# The upgrade host/database must be a separate disposable copy of that baseline.
```

Run `product-collections-upgrade.acceptance.js` after guarded install and native
startup sync, stop/start again, and compare capture. Require only native Collection
and join storage plus one nullable Product JSON column; no changes to old records,
parents, variants, attribute maps, schema history or public DTOs. Verify every
legacy Product snapshot has empty membership and repeated startup is idempotent.
Keep native layout observations; Configure the view can add `collections` if an
upgraded saved layout omits it. Stop on any mismatch; do not repair old data.

## V2 — Native curation and preservation

In Content Manager create two collections with the same name, one empty collection,
and a draft collection. On one existing synthetic Product with category and complete
variant select A+B, Save and reopen. Then add, remove and clear selections. Perform
omitted-field saves and edit typed product attributes in the same full Product form.
Require exact draft selection after each save; unchanged Product/category/variant,
SKU, `49.90` USD price, stock including zero, and unedited attributes remain intact.
Blank names are rejected even through a direct authorized native submission. Do not
expect a custom selector or inverse Collection editor.

## V3 — Publication isolation

Publish Product while a selected Collection is draft, then publish the Collection.
With published A+B, save draft removal of A/addition of C. Publish/unpublish/republish
the Collections both before and after Product republishing. Unpublish Product;
discard another draft after unpublishing a selected Collection; exercise permitted
native clone/bulk actions. Require public membership to change only on Product Publish,
to restore on Collection publication without Product republishing, and to stay isolated
from pending Product draft changes. Collection operations never publish Product content
or change Product publication. Observe the private JSON and note the documented native
Published-tab relation limitation.

## V4 — Public API

Compile, but do not execute as Codex, `product-collections.acceptance.js`. Owner runs it
with `COMMERCE_BASE_URL`, `COMMERCE_COLLECTION_DOCUMENT_ID`, and
`COMMERCE_HIDDEN_COLLECTION_DOCUMENT_ID` set to synthetic identities. Check `limit=1`
pages, beyond-end offset, empty/no-eligible collection, deterministic order, unknown /
unpublished / deleted generic 404, repeated/unsupported/malformed query 400, private
field exclusion, same Product DTO across multiple collections, and unchanged old
category/Product route behavior. Include draft Product, invalid parent/variant and
zero stock eligibility examples.

## V5 — Authorization and deletion

Using authorized, read-only, denied-field and conditional administrators plus anonymous,
end-user and token callers, try native create/update/delete/publish and direct private
field injection/relation writes. Compare persisted Product state and both membership
snapshots before/after every denial. Delete A where saved draft and published membership
sets differ. Require only A's IDs and joins removed; Product, Variant, other memberships,
content and publication states unchanged. Hidden and unknown public IDs must match.

## V6 — Focused PostgreSQL atomicity

Reuse existing guarded transaction harness protections. Race Product membership Save or
Publish against Collection Delete on separate connections; inject deletion-maintenance
and postcondition failures, including a caught nested failure; run a shared-lock public
collection read concurrently. Require coherent serialized result, no dangling IDs or
draft leakage, native plus maintenance rollback, preserved lock lifetime/release, and no
Product snapshot writes from Collection publication. Do not repeat unrelated races.

Every V1–V6 scenario is Owner-run and pending until actual output is recorded. Issue #4
remains open; this checklist does not authorize merge, release or deployment.
