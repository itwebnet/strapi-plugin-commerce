# Quickstart and Validation: Product Collections

**Status**: PLAN guide; every unit/source implementation check and dynamic scenario
below is **not run** for Feature 003. PLAN executes documentation/Git checks only.
This guide does not authorize TASKS, IMPLEMENT, runtime, release or deployment.

## Responsibility and exact revision

Codex later prepares/executes only isolated units and non-runtime source checks,
and prepares Owner acceptance without executing it. Architect independently
reviews the exact remote revision. Owner executes dynamic checks only after static
approval, successful required unit/source evidence for that revision, and stage
authorization. Architect evaluates actual Owner output. A prepared procedure is
not a passed check; plan-review SHA is not an approved implementation SHA.

Before later verification, run this source identity guard in a shell that stops
on any failure. It does not synchronize branches or prove the installed artifact.
Architect supplies any guarded synchronization separately. Do not reset/stash/
clean/force-update user state.

```bash
cd /mnt/build-ssd/Projects/strapi-plugin-commerce
: "${APPROVED_SHA:?Set the exact Architect-approved implementation SHA}"
test "${#APPROVED_SHA}" -eq 40 || exit 1
case "$APPROVED_SHA" in *[!0-9a-f]*) exit 1 ;; esac
test "$(git rev-parse --show-toplevel)" = /mnt/build-ssd/Projects/strapi-plugin-commerce || exit 1
test "$(git branch --show-current)" = 003-product-collections || exit 1
test "$(git remote get-url origin)" = https://github.com/itwebnet/strapi-plugin-commerce.git || exit 1
test "$(git rev-parse HEAD)" = "$APPROVED_SHA" || exit 1
test -z "$(git status --porcelain)" || exit 1
collections_remote_sha=$(git ls-remote origin refs/heads/003-product-collections | cut -f1)
test "$collections_remote_sha" = "$APPROVED_SHA" || exit 1
```

During authorized implementation, Codex instead verifies approved starting SHA
and ownership of the candidate tree before mutation and binds results to the tree
subsequently committed. Reuse unchanged evidence; rerun affected checks after changes.

## Later Codex unit/source checks

Inspect scripts, hooks and imports before running. Existing commands are:

```bash
npm run typecheck
npm run test:unit
npm run acceptance:compile
git diff --check
```

`typecheck` and `acceptance:compile` are source compilation only. Never execute
emitted integration files as Codex. `test:unit` must remain compile + isolated Node
tests without network, Strapi boot, databases, containers or deployed runtime.
Preserve valid existing tests. No tests are added merely to mirror schema literals.

| Group | Minimum new/affected isolated evidence |
| --- | --- |
| U1 Collection/snapshot rules | Nonblank names, duplicate-name allowance, canonical distinct IDs, empty membership, legacy null/absent as empty, malformed snapshot rejection; deletion removes only the target ID |
| U2 Mutation orchestration | Fakes exercise actual guard/helper path: complete saved relation stamped after native Save; published JSON unchanged; Product Publish copies captured set; collection publication writes no Product snapshots; Discard restores from published JSON; deletion cleans both states; private caller input cannot persist; new UID avoids old variant/definition fallthrough; failure propagates within existing savepoint |
| U3 Public reads/controller | Membership from published JSON only, independently published collection gate, old eligibility/DTO projection, empty/unknown/hidden, duplicate names/IDs, strict query errors, before-pagination filtering/order/hasMore, beyond-one-native-page source fixtures, lock failure → generic unavailable; no private fields |
| U4 Existing regression | Reuse existing isolated catalog/attributes/SKU/commercial/publication/transaction tests; add assertions only at changed dispatch, private-field and shared-reader boundaries |

Unit mocks do not prove native D&P relation mapping, JSON internal copy, CM field
visibility, authorization, schema sync, or real transaction isolation/rollback.

## Later Owner setup and runnable entry points

Use Node 22, Strapi 5.67.0, SDK 6.1.1, TypeScript 5.9.3 and PostgreSQL 17,
READ COMMITTED, a disposable loopback host and `commerce_validation_*` database.
Only synthetic data. Do not touch ABS or inspect unrelated secret/host directories.
Use the existing [Feature 001 setup guide](../001-commerce-catalog/quickstart.md)
for package/host mechanics, replacing old branch/source/artifact bindings with
those for the approved Feature 003 implementation. Do not execute old checkout
or destructive setup steps against retained environments.

After the exact source guard, Architect may provide Owner with reviewed packaging
commands already supported by this repository:

```bash
npm run build
npm run verify
npm pack --ignore-scripts
```

Record tarball absolute path and SHA-256, full source SHA, and installed server/
admin package equality. Stop the approved host before replacing the package.
Host/database/origin/artifact identity must be checked before native schema sync
or any acceptance action. Architect supplies the actual guarded host startup
command after reviewing those identities; `npm run develop` in an unchecked host
is not an acceptable shortcut.

The existing `tests/integration/helpers/owner-host.ts` must be deliberately adapted
in IMPLEMENT to branch 003 and the actual Feature 002 baseline for upgrade capture;
never disable its guards. Reuse artifact/loopback/DB/recovery protections. It
currently pins branch 002, four model tables and a Feature 001 upgrade baseline.
Extend affected table capture for Collection/join storage and Product JSON, without
losing old captures. Capture pre-upgrade state on the old artifact before applying
new-artifact guards. Fresh installation and retained-data upgrade are separate runs.

Future IMPLEMENT prepares focused `tests/integration/product-collections.acceptance.ts`
and `tests/integration/product-collections-upgrade.acceptance.ts`, their guarded
manual/native-browser procedures, and necessary helper adaptations. These files
are planned, not present at PLAN. After later preparation/compilation and review,
Owner execution entry points will be:

```bash
node tests/integration/dist/tests/integration/product-collections.acceptance.js
node tests/integration/dist/tests/integration/product-collections-upgrade.acceptance.js
```

Architect must bind their modes/guards to the actual approved host/artifact before
execution. Do not run these commands now. Reuse existing public/catalog/postgres
harnesses where sufficient rather than duplicating their assertions.

## Direct native scenario and Owner acceptance

Use an existing synthetic Feature 002 category/product/complete-variant chain,
with retained typed attributes, exact price `"49.90"`, currency `"USD"`, stock 0
and positive-stock examples. Preserve the baseline; create separate new fixtures.
Create Collection A and B, an empty collection, two collections sharing a name,
and a draft-only collection. Use several eligible products plus draft/ineligible
ones to cross a small requested API page. No volume benchmark is required.

| ID | Owner action | Required observed result |
| --- | --- | --- |
| V1 Fresh install and retained-data upgrade | Fresh disposable host; separately capture accepted Feature 002 copy with recoverable snapshot, schema history, IDs/rows/joins, both snapshots, maps/scalar kinds, layouts and old public DTOs. Stop, install exact artifact, native startup sync, stop/start again; compare before configuring collections. | New native Collection/join storage and one nullable Product JSON column only; old normalized schema/data/parents/variants/DTOs preserved; legacy membership empty; repeated startup idempotent. Complete fresh native defaults; preserve upgraded layouts and add collections via Configure the view if needed. No reset/backfill. |
| V2 Native curation and preservation | Full Product page: choose A+B, Save/reopen, add/remove/clear, unchanged and omitted-field saves; enough choices for native paging; duplicate-name entries remain distinct identities. Edit attributes in same normal form. | Exact saved draft selection, one Product/category/variant chain, all unedited attributes/SKUs/prices/currency/stock retained; no clearing unloaded/untouched memberships; empty memberships and duplicate names allowed; blank names rejected on direct native submissions too. |
| V3 Publication isolation matrix | Product Publish while target collection draft, then Collection first Publish. With A+B public, save draft removal of A/addition of C, then Save/republish A/B/C; Unpublish → Publish collections both before and after Product republish. Product Unpublish; Discard with an unpublished collection; permitted Clone/native bulk paths. | No product republication needed for collection visibility restoration. Pending draft additions/removals stay private throughout collection cycles. Product Publish alone applies saved set; collection actions never publish product draft content or change product status. Discard restores published logical selection, not incomplete published joins. Existing clone/integrity restrictions remain. Observe private JSON copy/hidden fields without exposing them to unauthorized actors. |
| V4 Public contract | GET list/detail, limit=1/offset pages and beyond end; unknown/unpublished/deleted IDs; published empty/no-eligible-products collection; draft product, unpublished parent, missing/invalid variant, off-list attributes and zero stock. Retry unchanged data; invalid/repeated/unsupported query parameters. Compare old category/product endpoints. | Exact [OpenAPI](./contracts/openapi.yaml), same generic unknown/hidden 404, eligibility/membership before pagination/hasMore, stable documentId order, same Product identity/DTO across collections, no draft/private/definition data, exact money/availability, old API unchanged. |
| V5 Authorization and deletion | Authorized/read-only/denied-field/conditional admins, anonymous/end-user/token; direct native writes/publication/private-field injection and relation reads. Delete A with different saved draft/published memberships. Capture before/after. | Native applicable denials/sanitization, no persisted forbidden change or extra protected labels/IDs in errors. Deletion removes A joins/IDs from both states only; Products/Variants/other memberships, content and publication state unchanged. Collection unknown and unpublished responses indistinguishable. |
| V6 Focused PostgreSQL atomicity | Reuse existing transaction harness/protections: independent-connection Product membership Save/Publish versus Collection Delete; inject maintenance/postcondition failure including caught nested failure; concurrent shared-lock collection read. | Coherent committed result, no dangling IDs/partial deletion or draft leakage, complete native+maintenance rollback, lock lifetime/release preserved. Collection publication races do not mutate product snapshots. Extend changed-scope evidence only; do not repeat unrelated races. |

For every rejection compare relevant persisted state before/after, including both
snapshots. UI denial alone is insufficient for server authorization proof. Native
Save/Publish, private JSON copy, failed-write sets and public membership must be
observed against the real pinned host; do not infer them from unit mocks.

If upgrade or lifecycle/write-set comparison fails, stop and retain evidence.
Correct within approved scope, obtain independent static re-review and exact-revision
unit/source success before repeating affected dynamics. Do not repair/delete old
data to make a check pass; restore only through Owner's approved recovery procedure.

## Requirement coverage

| Requirement | Unit groups | Owner scenarios |
| --- | --- | --- |
| FR-001–002 native management/full selection | U1, U2 | V1, V2, V5 |
| FR-003–004 no copies/single category | U4 | V1, V2, V4, V5 |
| FR-005 draft Save/public Publish | U2, U3 | V3, V6 |
| FR-006 preservation/RBAC/independent D&P | U2, U4 | V2, V3, V5, V6 |
| FR-007 paginated public API/unchanged old reads | U3, U4 | V4 |
| FR-008 published-only eligibility/membership | U2, U3 | V3, V4 |
| FR-009 reference existing products | U2, U4 | V2, V4, V5 |
| FR-010–011 excluded scope | Static diff/scope review | No excluded systems touched |
| FR-012 identity/nonblank/duplicate names | U1, U3 | V2, V4, V5 |
| FR-013 empty/delete both states/preserve products | U1, U2, U3 | V4, V5, V6 |
| FR-014 deterministic identity order | U3 | V4 |
| FR-015 existing public/commercial contracts | U3, U4 | V1, V2, V4 |
| FR-016 no ABS | Static scope review | No ABS access/actions |
| SC-001–002 multiple selection/preservation | U1, U2, U4 | V2, V3, V5 |
| SC-003 pagination/unknown/hidden | U3 | V4 |
| SC-004 same catalog identity/commercial data | U3, U4 | V2, V4 |
| SC-005 denied operations | U2 | V5 |
| SC-006 empty/deletion | U1, U2, U3 | V4, V5, V6 |
| SC-007 stable order | U3 | V4 |
| SC-008 publication/visibility | U2, U3 | V3, V4 |
| SC-009 unpublished edits private | U2, U3 | V3, V6 |
| Owner PLAN decision: independent restoration without Product republish | U2, U3 | V3, V6 |

## Evidence record and stage stop

Use Issue #5 for exact source SHA, artifact SHA-256 if built, host/database/peer/
browser versions, relevant configuration, exact guarded commands/manual actions,
actual sanitized output and result. Distinguish inspected, prepared, executed,
passed, failed and not run. Reuse referenced baseline proof; no stale SHA substitution.
Record PLAN delivery in Issue #5 after commit/push and actual remote SHA verification.

Issue #4 remains open: prior deferred Feature 001–002/release validation is neither
passed nor waived. After PLAN, STOP for independent Architect Review and Owner
approval. Do not create TASKS or execute IMPLEMENT, tests, runtime, merge, npm
publication, deployment or any ABS change in this stage.
