# Research: Product Collections

**Date**: 2026-12-21. **Approved base**:
`69cec83c87ee2f1a0dbedaf37e257d6525b76a9b`. Spec Kit 1.5.1;
Constitution 1.0.0. **Status**: static findings and PLAN proposals, not runtime proof.

## Evidence and current state

Read the full approved Feature 003 spec/checklist and Issue #5 stage approvals;
relevant Features 001–002 specifications/plans/research/data/contracts/task evidence;
current schemas, UID/entry registration, mutation/graph/transaction/public-reader/
error/GraphQL paths, unit sources and Owner harness guards.

Observed baseline: four UIDs, no Collection or membership; Product has one category,
existing variants, native D&P and full-page attribute editing. Public readers use
published roots, physical published parent links, anonymous sanitation, allowlisted
DTOs and eligibility before pagination. Mutations use the accepted PostgreSQL lock
and full-operation savepoint. Several mutation dispatch fallbacks assume a Variant
or AttributeDefinition; adding a UID alone would misclassify Collection. GraphQL
suppression already iterates the UID registry.

Reuse evidence in Features 001–002 task records. Feature 002 records focused
upgrade/public-compatibility/native-editor acceptance and explicitly partial or
unrun broader validation. It does not prove Feature 003. Issue #4 was independently
confirmed open and is unchanged. The Owner helper pins branch 002 and its old
upgrade path pins Feature 001; it cannot run unchanged for Feature 003.

Installed packages were read without importing/booting Strapi. Cross-checked
relevant behavior against official `v5.67.0` sources, upstream commit
`47370b27aabf7f809aabd8d1a98d76ef4f94cfb9`, already recorded in Feature 002 research.
Pinned links below support version-specific conclusions; current docs explain
concepts only. A research agent was dispatched per the skill but reported no
file/web tools and supplied no findings; the primary agent researched directly.
This is not independent review. No tests/builds/installations/services/databases
were run; no secrets or ABS were inspected.

## Resolved questions

| Question | Resolution |
| --- | --- |
| Native administration/multiple selection | R1: native type and product-side relation |
| Save privacy plus independent publication | R2: private JSON snapshot after Owner rejects native-only limitation |
| RBAC and output | R3: native CM permissions and existing public allowlist |
| Public API/compatibility | R4: additive collection list/detail, reused Product projection |
| Schema synchronization/deletion | R5: native additive sync; derived JSON cleanup |
| Minimum evidence | R6: focused Codex units/source vs Owner native acceptance |

## R1 — Native collection and selector

**Decision**: Native Collection with D&P, generated documentId, required nonblank
name; duplicate names allowed. Product.collections is unidirectional `manyToMany`,
no inverse products field. Use native CM relation selection and saved relations
plus native form deltas. Preserve layouts and page navigation.

**Rationale**: Multiple existing entries can be selected without copying catalog
records. Native metadata creates join storage/FKs. There is no inverse editing
requirement. A disabled inverse field would still participate in backend publication.

**Alternatives considered**: Owning categories cannot represent several collections.
A membership entity/custom selector adds unnecessary management/persistence work.
No collection-specific ordering: framework join ordering is not a public order.

**Sources**: [CM relation controls](https://docs.strapi.io/cms/features/content-manager),
[pinned relation metadata](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/database/src/metadata/relations.ts),
[native view settings/preservation](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/content-manager/server/src/services/utils/configuration/settings.ts).

## R2 — Publication isolation and independent publication

**Observed source facts**: `repository.publish` deep-populates draft relations,
replaces published rows and invokes synchronization. `getDeepPopulate` includes
ordinary inverse relations. `entries.publish` maps linked logical IDs to published
rows. When both types use D&P, target-status mapping uses the source status;
explicit target status does not override that branch.

**Inference**: With bidirectional Product.collections / Collection.products, a
product draft addition also appears on the Collection draft inverse. Publishing
Collection can map that product identity to an existing published Product and
create a public link without Product Publish. Unpublished removals can also affect
inverse reconstruction. CM editable:false does not change this backend path.
This is static analysis, not a reproduced native runtime failure.

**Unidirectional finding**: Native synchronization preserves incoming links to
replaced target rows. First-publication propagation from draft links is conditional
on a non-D&P source; Product has D&P. Product publication cannot link an absent
published Collection; Collection Unpublish removes its published row/links. A
unidirectional relation alone therefore loses logical membership across some
independent publication sequences.

**Owner decision (2026-12-21)**: Asked whether native-only unidirectional relations
were acceptable with possible product republication after first Collection Publish
or Unpublish → Publish. Owner answered:
“Нет: связи должны восстанавливаться при публикации коллекции без повторного Publish товаров”.
This establishes retention necessity, not approval of a particular mechanism.

**Decision / proposal**: Keep native unidirectional editing; add private Product
JSON `collectionMembershipIds`. Derive the draft value from complete saved native
relations; native Product Publish copies it. Public reads intersect the published
logical set with separately published Collections and Feature 001-eligible Products.
Collection first publication/republishing reveals that set without product writes.
Explicit deletion removes its ID in both states; Discard restores the draft
selector from the published set. See [membership.md](./contracts/membership.md).
Physical published joins are not authoritative for this new API; the private
snapshot does not become an alternative public Product DTO field.

**Cost and approval**: One nullable JSON column, maintenance at the existing
lifecycle boundary, narrowly scoped native database maintenance, and focused
native/rollback acceptance. No copied products or commercial data. Explicit PLAN
approval of this custom mechanism is required before implementation. Removing it
loses retention/isolation guarantees or requires a separately approved migration.

**Alternatives considered**: Native-only unidirectional is cheaper but its tradeoff
was rejected. Native bidirectional alone risks draft propagation. Rebuilding from
product drafts repeats that defect. A membership entity, second publication
service/ledger, core patch, custom form or background relation-repair engine is
larger. Disabling either D&P violates the approved lifecycle. No supported native
configuration was found that excludes only the inverse publication behavior.

**Sources**: [publication repository](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/core/src/services/document-service/repository.ts),
[deep populate](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/core/src/services/document-service/utils/populate.ts),
[entry publication](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/core/src/services/document-service/entries.ts),
[target-status mapping](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/core/src/services/document-service/transform/relations/utils/dp.ts),
[unidirectional synchronization](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/core/src/services/document-service/utils/unidirectional-relations.ts),
[bidirectional synchronization](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/core/src/services/document-service/utils/bidirectional-relations.ts).

## R3 — Native RBAC and private maintenance

**Decision**: Use CM create/read/update/delete and publish actions, field rights
on Product.collections/name and entity conditions. Product Publish controls
membership publication; Collection Publish controls collection visibility. No
automatic grants. End users/tokens/anonymous callers retain public-read-only access.
Hide private snapshot input and discard any caller-supplied value server-side. Reuse safe native errors.

**Rationale**: Pinned CM mutations check action/entity rights and sanitize input.
Relation reads sanitize target queries/labels; conditional existing-relation reads
can contain ID-only entries. Those are not permission to expose labels/private
snapshots. Internal maintenance runs only inside an existing guarded authorized
operation, deriving physical targets server-side; it is not a new write endpoint.

**Alternatives considered**: Separate collection roles, privileged CRUD, broader
GraphQL exposure or client-only checks add risk without a new required guarantee.
Trusted Document Service callers remain responsible for their caller authorization,
as before; SQL/Query Engine is not a supported external catalog mutation interface.

**Sources**: [RBAC](https://docs.strapi.io/cms/features/rbac),
[pinned checker](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/content-manager/server/src/services/permission-checker.ts),
[CM mutation controller](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/content-manager/server/src/controllers/collection-types.ts),
[relation controller](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/content-manager/server/src/controllers/relations.ts).

## R4 — Additive API and preserved consistency

**Decision**: Two GETs under the existing catalog prefix. Existing strict limit/
offset grammar for both; detail pages its eligible products. Collection DTO is
only documentId/name; embedded Product exactly reuses Feature 001. Stable identity
ordering and eligibility precede pagination. Same hidden/unknown 404 and shared lock.

**Rationale**: `public-catalog.ts` already implements accepted parent/variant/
definition eligibility, sanitization and exact-money DTOs. Factor internal
assembly under one read lock; never filter an already paginated global product list.
Raw private IDs supply internal membership evidence only, not public output.

**Alternatives considered**: Generated CRUD/populate/filter does not enforce the
catalog contract. Cursor paging, totals, new global Product filters/fields, caches
and performance infrastructure are unnecessary for this requirement.

**Evidence**: Current `catalog.ts`, `public-catalog.ts`, `catalog-transaction.ts`,
[Feature 001 OpenAPI](../001-commerce-catalog/contracts/openapi.yaml),
[Feature 002 compatibility](../002-configurable-attribute-editor/contracts/compatibility.md).

## R5 — Native schema sync and deletion

**Decision**: Native startup synchronization adds Collection/join storage and a
nullable Product JSON column. No custom migration/backfill: legacy membership is
empty. Preserve schema history and pre-upgrade data/layout snapshots. Native
collection document deletion removes both versions/physical links; derived JSON
cleanup occurs in the same locked savepoint.

**Rationale**: Pinned synchronization compares database/previous/new model schemas;
matching schema hashes skip changes. Native deletion iterates D&P rows and removes
associations without deleting target Products. Native FKs cannot remove IDs from
JSON, so explicit snapshot cleanup is necessary.

**Alternatives considered**: Custom join DDL, FK naming, destructive rebuild,
rewriting old catalog data or deleting migration history has no demonstrated need.
Static code predicts additive behavior but cannot prove retained-data upgrade.

**Sources**: [schema sync](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/database/src/schema/index.ts),
[schema builder](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/database/src/schema/builder.ts),
[entity manager](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/database/src/entity-manager/index.ts).

**Internal write selection**: Source inspection also found that ordinary Query
Engine entity updates unconditionally stamp updatedAt through the native timestamp
subscriber. Therefore use the metadata-aware native query builder for JSON-only
maintenance (explicit canonical JSON serialization; no entity lifecycles), and the
native relation updater only for Discard's draft selector. Both join the active
transaction and preserve other fields. This is a pinned internal exception, not
a new supported caller API. No disabling lifecycle subscribers or raw membership
SQL. Real write-set/rollback proof remains necessary.

**Sources**: [timestamp subscriber](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/database/src/lifecycles/subscribers/timestamps.ts),
[query builder](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/database/src/query/query-builder.ts),
[JSON storage format](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/database/src/fields/json.ts).

## R6 — Minimum sufficient evidence

**Decision**: Four unit groups cover name/snapshot invariants, lifecycle orchestration
with fakes, public filtering/pagination/errors and baseline regression. Owner alone
executes six focused native scenarios in [quickstart.md](./quickstart.md).

**Rationale**: Native relation/version mapping, JSON copy/privacy, real RBAC, schema
sync and rollback need dynamic evidence. Reuse sufficient unchanged catalog
proof; Issue #4's broader deferred matrix stays separately pending. Mocks and
prepared harnesses do not prove native runtime behavior.

**Alternatives considered**: Unit-only approval misses the researched publication
boundary. Repeating every old dynamic scenario adds cost without evidence for
changed behavior. Only documentation/Git checks are executed in this PLAN.
