# Implementation Plan: Product Collections

**Branch**: `003-product-collections` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

**Stage**: PLAN proposal for independent Architect Review and Owner approval.
**Approved input**: `69cec83c87ee2f1a0dbedaf37e257d6525b76a9b`;
Spec Kit / `speckit-plan` 1.5.1; Constitution 1.0.0.
**Record**: [Issue #5](https://github.com/itwebnet/strapi-plugin-commerce/issues/5).
During PLAN the Owner additionally required collection publication to restore
public membership without republishing products. The approved spec is unchanged;
this decision resolves the native publication tradeoff in research R2.

## Summary

Add a native Collection content-type with Draft & Publish and a native multi-select
relation on Product. Add two read-only public routes: a paginated collection list
and collection detail with paginated eligible existing Product DTOs. Preserve
Features 001–002, single category ownership, commercial data and attribute editing.

Direct scenario: create two collections → select both on one existing product →
Save draft → Publish product and collections in either order → read the same
product in both collections. A later draft membership edit stays private across
collection publication cycles; product Publish applies it. Collection deletion
removes only its membership from both states.

Native relations alone do not satisfy both publication isolation and independent
collection publication in Strapi 5.67.0. Propose a native unidirectional relation
for editing plus one private server-maintained JSON membership snapshot on Product,
copied by native D&P. This retains logical IDs while target published rows are
absent. See [research R2](./research.md#r2--publication-isolation-and-independent-publication)
and the exact [membership contract](./contracts/membership.md).
**PLAN approval must explicitly cover this custom mechanism and its bounded
internal native database maintenance.** This delivery does not authorize implementation.

## Technical Context

**Language/Version**: TypeScript 5.9.3; Node.js 22; existing package/lock unchanged.

**Primary Dependencies**: Strapi 5.67.0, official Plugin SDK 6.1.1, existing
React 18.3.1 / Design System 2.6.0; no new dependencies.

**Storage**: PostgreSQL 17 initial validation platform. One native Collection
table, native product/collection join storage, one nullable JSON Product column.
Native D&P owns version rows. No membership entity or new service deployment.

**Testing**: Later Codex isolated Node/TypeScript units and source checks only;
Owner runs CM/HTTP/RBAC/D&P, schema sync and PostgreSQL acceptance after gates.
No tests, builds, typechecks, services, databases or installations during PLAN.

**Target Platform**: Existing pinned Strapi plugin host and native admin UI,
PostgreSQL 17. Other Strapi/database versions are not claimed compatible.

**Project Type**: Existing SDK-built headless plugin `strapi-plugin-commerce`,
plugin ID `commerce`; additive catalog read API.

**Performance Goals**: No latency/throughput/volume target in the spec. Reuse
coherent candidate scanning, stable identity order, eligibility before pagination;
default limit 25, maximum 100. No cache, queue, search engine or benchmark gate.

**Constraints**: Product Save changes draft membership only; independent collection
publication must not publish product content or require product republication.
Preserve native RBAC, catalog graph/transactions, public DTOs and synthetic-data rules.
No ABS, consuming-app, deployment or package publication changes.

**Scale/Scope**: Manual optional many-collection membership; one owning category,
existing variants. Empty/duplicate-name collections allowed. No collection attributes,
slug, navigation, rule engine or manual ordering.

## Constitution Check

Self-assessment, not Architect approval. Before Phase 0: exact approved base,
branch/remote, clean worktree and PLAN authorization verified; relevant Features
001–002 artifacts/source/evidence studied. Owner resolved the native-mechanism
tradeoff before design selection. Re-evaluated after Phase 1:

| Principle/gate | Pre-research | Post-design |
| --- | --- | --- |
| I Universal Commerce | Pass: independent assortments | Pass: no storefront/provider/category-specific logic |
| II Native Strapi | Pass: native mechanisms first | Pass as proposal: native model/admin/D&P/sync; one justified private snapshot |
| III Headless First | Pass: native CM and documented API | Pass: two GETs, no custom admin/write endpoint |
| IV Commercial Integrity | Pass: preserve accepted guarantees | Pass in design: same lock/savepoint/DTO eligibility; targeted runtime proof pending |
| V Security/Open Source | Pass: MIT/synthetic data | Pass in design: native action/field/entity RBAC; private snapshot and public allowlist |
| VI Simplicity/Compatibility | Pass: research alternatives first | Pass as proposal: one JSON column, no general synchronization system or changed old DTOs |
| Stage/approval | Pass: PLAN only | Pass: documents only; custom exception awaits explicit approval |
| Validation boundary | Pass: no runtime authorization | Pass: units/source separated from Owner dynamics; Issue #4 stays open |

No unresolved requirement clarification or constitutional amendment. The bounded
internal write exception below needs explicit implementation approval through PLAN.

## Design and necessary extensions

### Native administration

Register `plugin::commerce.collection`, `draftAndPublish: true`, generated documentId
and required nonblank `name`; duplicate names allowed. Use native CM permissions,
CRUD and publication actions. Provide complete native default view settings including
`relationOpenMode: page`, following the corrected Feature 002 pattern.

Product `collections` is an optional unidirectional `manyToMany` targeting Collection,
without `mappedBy`/`inversedBy`. Collection has no inverse products field. The native
selector handles search, paging, additions/removals and native relation commands.
Saved native relations, not the first page of choices, represent the full set.
Preserve saved layouts and Feature 002 page navigation. On upgrade, Owner adds
`collections` through Configure the view if the saved layout omits it. No custom
selector, form, Save button or automatic role grant.

### Product-owned membership

Add private native JSON `collectionMembershipIds`, hidden from CM editing and
caller writes. Native draft relations are editing authority. After native product
create/update/clone, read the complete persisted draft relation and stamp distinct,
sorted logical collection IDs into that draft field, inside the existing locked
savepoint before postconditions/return. No custom CM delta parser is needed.

Product Publish validates draft relation/snapshot equality, allows native D&P to
copy the JSON, and verifies the published copy. Public reads intersect the published
product's logical set with separately published collections and existing eligible
products. First publication and unpublish/republish of a collection affect only
this visibility gate, without product writes or draft fallback.

Native published join rows may be absent while targets are unpublished or were
draft at product Publish. The new API's membership authority is the private
published logical snapshot; published native joins are not reconstructed. The
Owner's required restoration is public logical membership, without republishing
products. This distinction and native Published-tab limitations are explicit in
[membership.md](./contracts/membership.md).

Product Discard restores its draft selector from the published logical snapshot,
using Collection draft anchors, even when collections are unpublished. Clone derives
the new draft snapshot from resulting native relations; existing clone/SKU rules
remain. Collection Delete uses native document deletion for both versions/physical
links and removes its ID from affected JSON snapshots in both states. Product
content, parents, variants, SKU and publication state remain unchanged.

A small internal adapter uses the native metadata-aware query builder for JSON
stamping/cleanup and native relation manager for discarded draft selector restoration,
by server-resolved physical row ID. Ordinary Query Engine entity updates would
also change updatedAt; they are unsuitable for membership-only maintenance.
The adapter runs inside the existing guarded operation and lock/savepoint;
no route, raw membership SQL, general bypass, background repair or core patch.
All errors roll back the native operation too. Full protocol: [membership.md](./contracts/membership.md).

### Existing server boundary and API

Extend UID registration, explicit collection mutation dispatch/graph classification
and UID-driven optional GraphQL suppression. Current fallback branches assume
AttributeDefinition or Variant; never send Collection through them. Validate a
nonblank collection name on Save as well as Publish: native D&P allows incomplete
required draft fields. Discard caller snapshot input before persistence; reuse existing safe errors.

Reuse lock `(1668246893, 1)`, READ COMMITTED, sequential queries and the full-operation
savepoint. Include membership maintenance before existing/new postconditions;
preserve caught-nested-failure and native bulk rollback. Reuse old graph checks,
adding only membership/deletion preservation checks required by this contract.

Add `/catalog/collections` and `/catalog/collections/:documentId`. Under one shared
lock, sanitize/project published collections and eligible products, use the raw
private published snapshot only internally, and reuse existing Product projection.
Factor read internals to avoid nested read transactions or filtering an already
paginated global product list. Keep old routes and DTO shapes unchanged.
[OpenAPI](./contracts/openapi.yaml) is additive to Feature 001.

### Upgrade and validation

Use native startup schema synchronization on an Owner-approved stopped disposable
host/copy with recoverable baseline. Preserve schema history, IDs/maps/snapshots,
parent joins and CM layouts. No custom DDL/backfill: Feature 002 has no collections;
absent/null legacy JSON means empty membership. Prove additive upgrade and repeated
startup separately from fresh install.

[Quickstart](./quickstart.md) separates four focused unit groups from six Owner
scenarios and maps every FR/SC. Real native/PostgreSQL evidence is needed for the
new lifecycle/write boundary. Reuse unchanged Feature 001–002 evidence. Issue #4's
deferred breadth remains pending, separately; this PLAN does not claim it passed.

## Project Structure

### Documentation (this feature)

```text
specs/003-product-collections/
├── spec.md                         # Approved, unchanged
├── checklists/requirements.md      # Existing, unchanged
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── contracts/
    ├── openapi.yaml
    ├── administration.md
    └── membership.md
```

No `tasks.md` is produced at PLAN.

### Source Code (planned later; no source changes now)

```text
server/src/
├── content-types/collection/schema.ts    # New native type
├── content-types/product/schema.ts       # Relation + private JSON
├── content-types/index.ts
├── uids.ts
├── controllers/catalog.ts
├── routes/catalog.ts
└── services/
    ├── collection-service.ts             # Focused name/snapshot maintenance
    ├── catalog-mutation.ts               # Existing guarded boundary
    ├── public-catalog.ts                 # Additive reads, existing DTOs
    ├── graphql.ts                        # Existing UID-driven suppression
    └── catalog-transaction.ts            # Reuse unchanged mechanism
tests/
├── unit/                               # Focused units + existing regression
└── integration/                        # Prepared Owner-only acceptance
```

**Structure Decision**: Extend existing files plus one focused service. No new
admin component, endpoint for writes, repository layer, persistent job or dependency.

## Complexity Tracking

No constitutional violation proposed. One exception to the existing
Document-Service-only mutation path requires explicit PLAN approval:

| Mechanism | Necessity | Alternatives, cost and removal consequence |
| --- | --- | --- |
| Private JSON product membership; bounded internal native database maintenance under existing lock/savepoint | Native bidirectional publication risks draft propagation; unidirectional links alone require product republication, rejected by Owner | One nullable column and lifecycle/cleanup code plus focused native acceptance. Removing it loses independent publication/retention or requires a separately approved migration. No general relation synchronization infrastructure. |

## PLAN delivery and stop

Initial repository/branch/local/actual remote base verified at approved SHA; tree
clean. Installed `setup-plan.sh --json` used. No extension hook file installed.
Research subagent had no tools; primary-agent inspection supplies findings and
is not independent Architect Review.

Delivery checks: document/link/OpenAPI-reference checks, full Git diff inspection,
`git diff --cached --check`; tests/builds/typechecks/dynamics not run in PLAN.
Commit/push only the seven new PLAN artifacts, verify full local/actual remote SHA,
and record checkpoint plus Owner decision in Issue #5. Issue #4 stays open.
STOP for independent Architect Review and Owner approval; no TASKS, IMPLEMENT,
merge, release, deployment or ABS changes.
