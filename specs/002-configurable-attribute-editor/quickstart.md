# Quickstart and Validation: Configurable Attribute Editor

**Status**: future validation guide, no tests, builds, host/DB commands or runtime
scenarios executed during PLAN. All dynamic scenarios below are PENDING.
**Authority**: approved [SPEC](./spec.md), proposed [plan](./plan.md),
[administration contract](./contracts/administration.md),
[compatibility contract](./contracts/compatibility.md),
[data model](./data-model.md). Preparation is not execution or acceptance.

## Roles and gates

| Work | Prepared by | Executed / evaluated by |
| --- | --- | --- |
| Isolated unit groups U1–U7; permitted non-runtime source checks | Codex during authorized IMPLEMENT | Codex; exact source/diff evidence delivered |
| Native host/HTTP/admin/DB/migration harnesses and this guide | Codex during authorized IMPLEMENT | Not run by Codex, including through subagents/aggregate scripts |
| Independent exact-remote source/artifact review | Architect | Architect, statically; resolve required findings |
| Guarded source/unit synchronization after Architect corrections | Architect supplies commands | Owner returns actual output |
| V1–V12 upgrade/installation/browser/RBAC/D&P/DB acceptance | Codex prepares; Architect reviews exact commands/guards | Owner only after static approval, required unit/source success and explicit stage approval |
| Dynamic result assessment / final acceptance | Architect assesses | Owner accepts; no automatic release/deployment |

PLAN ends before TASKS. Future command examples are not authority to execute
IMPLEMENT or VALIDATE. For this delivery only document/Git checks are allowed.
No database/host environment, secrets or production assets are needed now.

## Future source and artifact guard

For Owner verification after Architect corrections and for Owner dynamics,
Architect supplies the approved full implementation SHA. Run from this repository;
stop on any guard failure without resetting, cleaning, stashing or force-updating
anything. Initial Codex implementation checks use the authorized work-in-progress
procedure below; they do not require approval of a not-yet-delivered commit.

```bash
cd /mnt/build-ssd/Projects/strapi-plugin-commerce
: "${APPROVED_SHA:?Set the exact 40-character Architect-approved implementation SHA}"
test "${#APPROVED_SHA}" -eq 40 || exit 1
case "$APPROVED_SHA" in *[!0-9a-f]*) exit 1 ;; esac
test "$(git rev-parse --show-toplevel)" = /mnt/build-ssd/Projects/strapi-plugin-commerce || exit 1
test "$(git branch --show-current)" = 002-configurable-attribute-editor || exit 1
test "$(git remote get-url origin)" = https://github.com/itwebnet/strapi-plugin-commerce.git || exit 1
test "$(git rev-parse HEAD)" = "$APPROVED_SHA" || exit 1
test -z "$(git status --porcelain)" || exit 1
remote_sha=$(git ls-remote origin refs/heads/002-configurable-attribute-editor | cut -f1)
test "$remote_sha" = "$APPROVED_SHA" || exit 1
```

This guard checks identity only; it does not synchronize branches or prove the
installed package. Any synchronization commands come separately from Architect.
Record source SHA, source-tree status, Node/TypeScript/SDK versions and the
actual executed command/results in Issue #3. Plan-review SHA is not automatically
an approved implementation SHA.

For Owner dynamics, also require a disposable loopback Strapi 5.67.0 host,
PostgreSQL 17 database named `commerce_validation_*`, Node 22, READ COMMITTED,
artifact absolute path and SHA-256, and the installed package's equality with
that artifact. Preserve the existing `tests/integration/helpers/owner-host.ts`
guards for source/remote, host, artifact, database and loopback origin. Its current
hard-coded 001 branch must be deliberately adapted in the authorized Feature
002 implementation; do not run it unchanged or disable the guard.
Record the host's resolved peer versions and browser. Do not log .env, cookies,
admin tokens, connection strings or passwords. Use synthetic data exclusively.

## Later Codex isolated unit and source checks

Before implementation mutation, verify the approved starting revision, repository,
origin/branch, instructions and ownership of existing changes. During the authorized
IMPLEMENT stage, check only the task-owned candidate tree, preserve unrelated
state, and bind check results to the exact tree subsequently committed/delivered.
Review package scripts and their pre/post hooks and actual suite imports before
running them. Existing direct commands for that candidate tree are:

```bash
npm run typecheck
npm run test:unit
npm run acceptance:compile
git diff --check
```

`typecheck` and `acceptance:compile` are TypeScript source compilation only;
never execute emitted integration files as Codex. `test:unit` must remain a
compile plus isolated Node tests with no Strapi boot, network, real DB, containers
or deployed runtime. Add TSX inclusion/JSX mode for source checks and pure editor
utility imports for units during implementation, not PLAN. Any UI test needing
an actual CM host belongs to Owner. Existing valid tests are preserved.

| Unit group | Minimum isolated evidence |
| --- | --- |
| U1 Scalar/choice rules | All four types, safe integers/finite numbers, absent/0/false/empty string, null/nested/wrong-type rejection, strict membership, null versus empty list; legacy metadata |
| U2 Typed form codecs | Whole numeric parse, no parseFloat truncation/unsafe integer acceptance, typed choice tokens, unset versus false/0/empty string; invalid numeric text sets a pending invalid null map/option element, never old value/omission/list disable; reset and explicit unset are distinct |
| U3 Parent scope adapter | Saved relation plus connect/disconnect delta, new entry without parent, variant product category, same-ID echoes, conflicts, stale response ignored; ID-only relations and denied/empty/mismatched detail fail closed, sanitized-away filters cannot produce wrong-category fields |
| U4 Map preservation | Unchanged round trip, edit/clear one key only, hidden/unavailable definitions, category/type/list refresh, loading/error/permission transitions retain all untouched keys |
| U5 Definition/graph candidates | Legacy label fallback/name-only edit, list/type/requiredness changes over saved draft and published maps, referenced identity/removal, compatible/incompatible reparent/descendants |
| U6 Safe native errors | Safe internal path → native-admin array, nested field errors, malformed/dotted/prototype keys reduced to safe root, permitted references, conditional/entity/field deny, missing actor and mixed visible/hidden conflicts; both top-level/details redacted |
| U7 Baseline regression | Existing SKU/price/currency/stock/public DTO/eligibility/lifecycle/transaction ordering units, new list propagation in mutation and public readers; no new fields in public projection |

Unit mocks establish decisions and data conversion only. They do not prove native
RBAC filtering, browser bindings, schema upgrades, physical relations, D&P atomicity
or PostgreSQL isolation/rollback.

## Owner preparation and runnable entry points (later)

Reuse [Feature 001 setup guide](../001-commerce-catalog/quickstart.md) for the
pinned clean disposable host/package installation, with new source/branch guards
and artifact identity. Do not reuse its old feature-branch checkout commands.
Existing accepted host configuration is sufficient; do not inspect ABS or unrelated
local environments. Fresh installation and retained-data upgrade are separate runs. Use an approved
retained-data disposable copy and recoverable pre-upgrade snapshot; do not alter
or delete the existing Feature 001 environment without explicit Owner approval.

After the approved source guard, Architect may provide Owner with reviewed
package preparation commands already defined by the project:

```bash
npm run build
npm run verify
npm pack --ignore-scripts
```

These are later Owner steps here, not commands run for PLAN. Record the produced
tarball's exact SHA-256 and bind it to the approved source. Install only that
artifact into the guarded disposable host using the existing installation guide.
If the build produces additional admin assets, artifact equality checks must
cover those assets too. Inspect hooks before any package/host command; do not use
an aggregate task that starts unauthorized checks.

Owner host start after guarded installation/upgrade, from COMMERCE_HOST_DIR:

```bash
: "${COMMERCE_HOST_DIR:?Set the approved disposable host directory}"
cd "$COMMERCE_HOST_DIR"
npm run develop
```

Architect must bind this command to actual reviewed host/database identity before
execution. Native startup applies schema sync; this is a real DB operation.
Stop the disposable host before replacing its plugin package. Never point it at
production, run old-schema downgrades or substitute secrets from another project.

Existing runnable harness paths after compilation are:

```bash
node tests/integration/dist/tests/integration/catalog-management.acceptance.js
node tests/integration/dist/tests/integration/public-catalog.acceptance.js
node tests/integration/dist/tests/integration/postgres/catalog-transaction.acceptance.js
```

Run only as Owner after Architect supplies exact environment/guards and reviews
the adapted Feature 002 helper. Their present existence does not cover the new
editor/upgrade. Future IMPLEMENT must prepare a focused additional
`tests/integration/attribute-editor.acceptance.ts` for native HTTP/server checks
and `tests/integration/attribute-editor-upgrade.acceptance.ts` for guarded
pre/post-upgrade snapshots and schema comparison, plus browser instructions.
These future files do not exist at PLAN. Do not attempt their execution now.
The upgrade harness must separate pre-upgrade capture from new-artifact checks;
a helper requiring the new artifact cannot be used to certify the old installation.

## Synthetic fixture and direct native CM scenario

For the pinned Strapi 5.67.0, use full entry pages for attribute editing.
On an upgraded host, preserve saved layouts and set **Relation open behavior →
Navigate to page** via Configure the view for the four Commerce collections.
Verify a relation click navigates to the target entry page and the correct
attributes are shown. If an old modal setting is still active, the attributes
input must show the full-page instruction without loading or editing the map.
Fresh Commerce collection configurations default to page navigation.


Use distinct new test records, with no production content:

- Category A: synthetic apparel; category `department` string, product `material`
  string and `count` integer, variant `size` string and `active` boolean.
- Category B: synthetic devices; category `segment` string, product `power`
  number, variant `wireless` boolean. Add definitions as needed so every type is
  exercised at every level (12 type/level combinations); vary required/optional.
- Keep an optional empty string, a numeric zero, boolean false and an absent key.
  Include incomplete drafts and records with different valid draft/published maps.
- Give complete variants distinct synthetic SKUs, price string `"49.90"`, currency
  `"USD"`, stock 0 or 2. Use optional category definitions → fill → require when
  needed, respecting Feature 001 tightening checks over all stored snapshots.

In Content Manager, create category drafts → configure definitions in the native
Attribute Definition collection → reopen category/product/variant editors →
select owning parents → enter typed values → Save → reopen → explicitly publish
category, product, variant with the existing complete-variant prerequisites.
Configure display names and optional allowed lists through controls, not JSON.
Capture browser observations and sanitized responses for the scenarios below.

## Owner dynamic scenarios and acceptance criteria

For rejected operations capture relevant permitted state before/after, including
both snapshots and relations where applicable. A rejected UI attempt alone is
insufficient server proof: use reviewed native HTTP requests/harnesses to submit
invalid data directly without recording credentials. No scenario is marked passed
until Owner returns actual output for Architect evaluation.

| ID | Action / variation | Expected result and evidence |
| --- | --- | --- |
| V1 Upgrade retained data | Capture legacy synthetic definitions, document/physical IDs, raw maps/scalar kinds, draft/published rows, join rows/draft anchors, D&P state and public DTOs on accepted Feature 001. Stop host; retain schema history; install new artifact; inspect normalized source delta and start native sync. Compare before any explicit metadata edit; restart again. | Only two nullable definition columns added; normalized attributes remain JSON. IDs/maps/joins/snapshots/public responses retained; label fallback key and unrestricted inputs work, new metadata inputs are available through native layout configuration without resetting saved layouts; no backfill/duplicate rows; repeated start idempotent. Inspect resulting DDL/schema; mismatch blocks acceptance. Retain the disposable pre-upgrade snapshot for recovery. |
| V2 Fresh native install/configure | New disposable host/artifact, two categories, configure all four types at all three levels through native definition forms; use names, optional lists and ordinary fields without lists. | Both custom fields load with no console/module/context failure, definitions stay category/level-specific; no code or JSON needed; existing collection actions available. Record exact package/peer versions. |
| V3 Entry and parent scope | New category before definitions; product/variant with no parent; select/change/disconnect parent; saved entry with no delta and with native connect/disconnect; rapidly switch parents; empty-definition category. | Correct fields follow live candidate; variant uses selected product's saved category; no wrong-category/stale fields; missing parents cannot save; new category draft can save; valid empty scope usable. |
| V4 Typed preservation | Exercise 12 type/level combinations, listed and free values; Save/reopen unchanged; edit one key; explicit unset, optional empty string, 0, false. Invalid numeric transient input in a map or typed allowed-values row then click Save/Publish while focused; reset/discard and explicit unset separately. | All valid scalar kinds/meanings remain, no default first choice/false injection, no loss of untouched keys. Unset differs from empty string/0/false. Invalid input must not persist, be truncated, disable the list, become absent or silently save the prior valid value; pending invalid element is rejected and text stays available for correction. |
| V5 Validation and drafts | Direct wrong-type, unknown/unsafe key, null/nested value, unsafe integer, non-finite numeric input or malformed map; required absent versus required empty string; edit a published entry's draft. | Invalid supplied data rejected even in drafts; inline useful field errors without parser crashes. Missing required keys identified, draft Save succeeds, Publish fails until complete. Existing published snapshot/public response remains unchanged. |
| V6 Allowed lists | Configure each typed list; choose one/clear; submit unlisted and stringified numeric/boolean values directly; null/no list and empty configured list; change list while another editor is open. | At most one typed scalar, authoritative membership rejection, absence follows lifecycle/requiredness; free controls without list; empty list permits no supplied value. A stale form uses current authoritative definitions at save: compatible values remain valid, incompatible values are rejected; no persisted data conversion. |
| V7 Definition/name integrity | Rename displayName only on legacy and incomplete draft data. Change list/type/requiredness/key/category/level; remove option in use or referenced definition; cover values only in draft and only in retained published snapshot, including unpublished parent. | Name/key fallback works; labels update without key/value/public changes. Compatible edits keep data; incompatible edits/removal rejected atomically with readable affected records/fields and reason. Existing tightening/identity rules retained. |
| V8 Reparent and repair | Published-child parent change; after unpublish try compatible and incompatible category/product changes; include product descendants and last-complete-variant case. Explicitly repair readable conflicting keys, retry valid operation. | Existing unpublish prerequisite and graph guarantees apply. Compatible values retained; incompatible changes fail without loss/detach. Explicit repair works; no automatic dropping/conversion. |
| V9 Permissions/non-disclosure | Authorized admin, read-only admin, denied action/field, denied definition metadata, conditional record read, missing parent-category access, anonymous and end-user calls. Include an ID-only saved relation to a target denied by record conditions, 403/404/empty parent detail and a definition result whose category/level cannot be verified after query sanitation. Include a definition change affecting both readable and hidden records. | Native denials/read-only controls, unchanged data; no privileged fallback or scoped metadata lookup based only on native ID-only relations; no unrelated definition fields. The editor must not expand disclosure beyond existing native CM relation behavior. Plugin-generated errors (including top-level text/paths/details) omit protected IDs, names, keys, values and counts, while readable conflicts remain actionable. Hidden metadata loading preserves maps. |
| V10 Lifecycle/bulk regression | Explicit publish/unpublish/republish, draft privacy, parent unpublish/link restoration, discard, clone/SKU conflict, delete restrictions, status-bearing save and native mixed valid/invalid bulk actions. | Feature 001 lifecycle/anchors/SKU/publication/complete-variant and batch rollback guarantees remain. No descendant draft publication or lost relations; new list checks apply on all enabled mutation paths. |
| V11 PostgreSQL transactions | Existing guarded race/savepoint checks plus definition-list edit versus value save and parent change versus conflicting value/definition change on independent connections; caught nested failure, postcondition failure and shared-lock public read. | Coherent committed state; at most compatible writes commit, failed operation rolls back completely, lock lasts to outermost completion and releases afterward; no fallback or partially committed list/value/graph change. |
| V12 Public compatibility | Reuse existing public list/detail/pagination/query/visibility checks before/after upgrade, label rename and listed selection; test hidden/unknown products and stock zero. | Same OpenAPI v1 routes/shapes/keys/scalar types, exact money and availability; no displayName/options/definition disclosure; preserved draft/parent/variant eligibility and generic 404/400 behavior. |

If upgrade schema/data comparison fails, stop and retain evidence; do not clear or
repair data to make the check pass. Corrections require bounded implementation,
permitted unit/source checks and independent static re-review before repeating
affected dynamic scenarios. Cleanup is limited to the approved disposable
synthetic fixtures under the reviewed Owner procedure.

## Complete FR / SC coverage

| Approved requirement | Isolated unit groups | Owner scenarios |
| --- | --- | --- |
| FR-001 category/level definitions | U1, U5 | V2, V3, V7 |
| FR-002 existing types/requiredness | U1, U5 | V2, V4, V5 |
| FR-003 live applicable fields/no JSON | U3, U4 | V2, V3, V9 |
| FR-004 typed controls/requiredness | U1, U2 | V2, V4, V5 |
| FR-005 server validation/draft completeness | U1, U5, U6 | V5, V6, V10 |
| FR-006 preserve values/absence/0/false | U2, U4 | V1, V4, V8 |
| FR-007 draft/publication/privacy | U5, U7 | V5, V10, V12 |
| FR-008 permissions/non-disclosure | U4, U6 | V9 |
| FR-009 Feature 001 contracts | U5, U7 | V1, V10, V11, V12 |
| FR-010 no category-specific code/JSON | U2, U3 | V2, V3, V4 |
| FR-011 optional lists/single scalar/server membership | U1, U2, U5, U7 | V1, V4, V6, V11, V12 |
| FR-012 compatible changes/safe conflicts/integrity | U4, U5, U6 | V7, V8, V9, V10, V11 |
| FR-013 stable key/display name/legacy fallback | U4, U5, U7 | V1, V2, V7, V12 |
| SC-001 all types/all levels/no JSON | U1, U2, U3 | V2, V3, V4 |
| SC-002 correct fields/requiredness/round trips | U2, U3, U4 | V3, V4, V5 |
| SC-003 invalid rejection/incomplete drafts | U1, U5, U6 | V5, V6 |
| SC-004 existing values/absence preserved | U2, U4 | V1, V4 |
| SC-005 Feature 001 lifecycle/access/reads | U5, U6, U7 | V9, V10, V11, V12 |
| SC-006 every typed choice scenario/legacy definitions | U1, U2, U5 | V1, V4, V6 |
| SC-007 compatible changes/feedback/names | U4, U5, U6, U7 | V7, V8, V9, V12 |

## Evidence record and stop

Use Issue #3, referencing existing Feature 001 evidence rather than copying all
history. For each U/V check record full source SHA, artifact SHA-256/identity if
built, host/DB/peer/browser versions, relevant configuration, exact guarded
command or manual scenario, observed result and sanitized output. Mark executed,
passed, failed and not-run separately; a prepared harness is still not-run.

At PLAN delivery all U/V executions remain pending. Only artifact/document/Git
checks belong to this delivery. After commit/push and checkpoint, STOP for
independent Architect Review and explicit Owner approval. No TASKS, IMPLEMENT,
VALIDATE, merge, npm publication, deployment or ABS changes are authorized here.
