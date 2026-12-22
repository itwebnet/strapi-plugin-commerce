# Implementation Plan: Category Hierarchy

**Branch**: `005-category-hierarchy` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

**Stage**: PLAN only; submitted for independent Architect review and Owner approval.
**Approved input**: baseline `29511f8152631e9b61d0c6f0ea98c7c663e353b1`, approved
SPECIFY/CLARIFY and architecture; Constitution 1.0.0; Spec Kit 1.5.1.
**Record**: [Issue #7](https://github.com/itwebnet/strapi-plugin-commerce/issues/7).

## Summary

Extend the existing Category with nullable logical `parentDocumentId` and integer
`sortOrder`, each stored in native draft/published snapshots. Keep the existing
Category data model, document identity and all category/product relationships.
Reuse the catalog transaction, mutation, integrity, category and public-read
services. Provide one embedded Strapi Admin tree manager and additive public tree,
category-detail and category-products reads. Preserve native explicit publication
and enforce ancestor visibility on every public response.

Direct scenario: retain current flat categories as ordered roots → nest and order
categories in the embedded tree → explicitly publish a changed structure → retrieve
the public tree and a category's paginated direct products. Published placement
stays unchanged until the moved category is explicitly published. No automatic
publication of descendants or unrelated product/category content.

The sole parent authority is a logical documentId field on each native snapshot.
This avoids native self-relation lifecycle coupling identified for Strapi 5.67.0.
The approved admin tree dependency is `@minoru/react-dnd-treeview` 3.5.4. Its exact
host build and peer compatibility remain runtime acceptance items; no dependency
is installed or changed in PLAN.

## Technical Context

**Language/Version**: TypeScript 5.9.3; React 18.3.1; Node.js 22.

**Primary Dependencies**: Strapi 5.67.0; `@strapi/sdk-plugin` 6.1.1;
`@strapi/design-system` 2.6.0; approved `@minoru/react-dnd-treeview` 3.5.4.
The tree package is absent from the current manifest and lockfile. Compatibility,
peer dependency resolution, MIT provenance and plugin-admin bundle integration
must be verified during Owner validation after implementation; do not raise host
minimum versions without a separate Owner decision.

**Storage**: Existing native Category content type with two scalar fields,
`parentDocumentId: string | null` and `sortOrder: integer`. Draft & Publish stores
the values per snapshot. No new table, relation, lifecycle store or migration
mechanism is proposed. Existing records remain roots and receive deterministic
initial sibling order.

**Testing**: Later Codex work may run isolated unit tests and permitted static
source checks only. Codex prepares non-unit cases but does not execute them. Owner
runs guarded Commerce DEV, upgrade, Strapi lifecycle, PostgreSQL, Admin, HTTP,
RBAC and end-to-end acceptance after Architect static approval and exact-revision
unit/source checks. During this PLAN, run document/Git checks only; no tests,
builds, typecheck, DEV, database, container or package installation.

**Target Platform**: Existing Strapi 5.67.0 plugin host, Node 22, PostgreSQL 17
initial validation target. Other host versions/databases are not claimed.

**Project Type**: SDK-built Strapi plugin (`server/`, `admin/`, `tests/`),
headless catalog API.

**Performance Goals**: No latency, tree-size or throughput target is specified.
Use the direct records and a single coherent read/mutation boundary; no cache,
background work, tree engine or benchmark infrastructure.

**Constraints**: Preserve Features 001–004 fields, relationships, DTOs and
authorization. Parent and order values follow native D&P. Validate draft and
published trees independently and their resulting state at Publish. Enforce
ancestor eligibility before all public pagination totals. Native RBAC applies to
every affected record and field. No direct published-snapshot writes or lock
bypass. Preserve mandatory Issue #4 gate; Release Gate #4 remains open.

**Scale/Scope**: One logical parent per category, no artificial maximum depth,
products can remain directly attached at any depth. The work includes category
admin nesting/order, lifecycle safety, and three additive public read operations;
no slugs, descriptions, SEO, inherited attributes, ABS, storefront or commerce
checkout/payment changes.

## Constitution Check

Self-assessment, not Architect approval. Before research, the approved base,
branch, remote, clean worktree, Feature 005 specification and PLAN-only authority
were verified. Relevant Features 001–004 plans and existing server seams were
reviewed. The supplied architecture resolves the model direction; research below
records evidence and limits rather than reopening that Owner-approved decision.

| Principle/gate | Pre-research | Post-design |
|---|---|---|
| I Universal Commerce | Pass: domain-neutral categories | Pass: no storefront-specific behavior |
| II Native Strapi | Pass: existing plugin and Category | Pass: native fields/D&P/Document Service; no alternate persistence |
| III Headless First | Pass: API and standard Admin | Pass: embedded administration and additive documented reads |
| IV Commercial Integrity | Pass: preserve catalog transaction/integrity contracts | Pass by design: mutations stay in existing boundary; runtime proof pending |
| V Security/Open Source | Pass: MIT project and existing RBAC | Pass by design: native auth, record/field authorization, sanitized outputs; dynamic proof pending |
| VI Simplicity/Compatibility | Pass: direct parent scalar and order | Pass: no tree engine/storage/cache; one approved UI dependency, compatibility pending |
| Stage and validation | Pass: PLAN only | Pass: documents only; unit checks later, dynamic checks Owner-only |

No unresolved spec clarification or identified constitutional violation. The
approved UI package is a dependency addition during a later authorized stage;
the plan does not claim installed or runtime compatibility. PLAN does not close
Release Gate #4 or provide runtime evidence.

## Design and necessary extensions

### Category persistence and lifecycle

Add nullable `parentDocumentId` and `sortOrder` to the existing Category schema.
Use logical documentId, never a physical snapshot row ID, for the parent. No native
self-relation is added. Existing roots receive deterministic order based on a
stable existing identity (documentId ascending) without changing public legacy
response fields. New/moved categories append to the target sibling list; manual
reordering changes only sibling order. The server computes changed sibling draft
ranks under the existing lock, without touching published ranks. For a manual
reorder involving multiple categories, public order changes only as each affected
category is explicitly published; no implicit publication of sibling drafts.

Draft writes affect only draft values. Publish validates the complete resulting
published tree, including parent existence, no self/indirect cycles, and published
ancestor chain, then native D&P copies the publishing category's parent/order.
Published descendants retain their own lifecycle state; a published move changes
public subtree placement only when the moved category is published. Unpublishing
a parent makes all descendants effectively private through ancestor checks but
does not alter their snapshots; republishing restores only still-eligible,
previously published descendants. Do not copy draft-only child links into public
state. Delete rejects categories with children, products or attribute definitions.

All supported writes, including native create/update/delete, clone, discard,
publish/unpublish and bulk actions, pass through `catalog-mutation.ts`, existing
validation and `catalog-transaction.ts`. Extend `catalog-integrity.ts` and
`category-service.ts` for snapshot-aware cycle/parent/delete/order validation.
Keep the existing transaction lock and full-operation savepoint. Never write a
published snapshot directly or mutate child records as an implicit cascade.

### Embedded Admin tree and RBAC

The Owner-approved UX correction during VALIDATE (Issue #7, comment 7941058636)
replaces the standalone Commerce menu page with a **Manage hierarchy** action in
the native Category list via `listView.actions`. It opens a Strapi Design System
modal. Native read permission gates the action and update permission gates drag;
the server remains authoritative. Closing after an attempted placement refreshes
the native list at its existing URL. Use the approved controlled `@minoru/react-dnd-treeview` 3.5.4 component with manual
ordering. It displays publication status, expands/collapses branches, permits
category and subtree drag/drop, and appends a moved item to the destination's
sibling list. Structure saves update draft snapshots only. Publication remains
the explicit native Category action. Category content, attributes, media and
lifecycle editing stay in Content Manager; the tree links there rather than
replicating its editor.

Use native Strapi Admin authorization. The server checks action, record and field
permissions for each changed category, parent, sibling whose order changes, and
returned field. Apply native record conditions and output sanitation. A partially
visible sibling set cannot be reordered or moved in a way that changes hidden
records; return only authorized information and reject unsafe operations without
revealing hidden IDs, names or relations. UI permissions are not a security
boundary. Use one narrowly scoped, authenticated internal Admin tree read and placement
command, defined in [contracts/administration.md](contracts/administration.md).
A placement changes one category's draft parent and the draft ranks of affected
source/destination siblings in a single existing catalog transaction. All writes
call guarded native Document Service operations, not direct Query Engine or
published-row updates. The server derives complete sibling lists, checks native
record/field/action permissions and conditions for every affected entry, and
rejects incomplete authorization or stale/invalid placement atomically. No
second role system or general write API is added.

### Public API and visibility

Add GET `/catalog/categories/tree`, GET `/catalog/categories/{documentId}`, and
GET `/catalog/categories/{documentId}/products`. The tree returns the complete
publicly eligible hierarchy with stable sibling order. Category detail returns
the requested eligible category and immediate eligible children. Category
products returns only products directly assigned to that category, in the
existing Product DTO and pagination envelope. Reuse the current public projection,
pagination and errors. Existing routes and response formats stay unchanged.

Resolve the complete logical ancestor chain against published category snapshots
for every public read, including existing product list/detail and collection
reads. A missing, unpublished or otherwise ineligible ancestor hides the
descendant; never promote it to a root. Apply visibility filtering before totals,
offset and page decisions. Do not expose drafts or protected identities. Reuse
the existing public catalog service and transaction read lock rather than nesting
transactions or paginating before eligibility.

### Validation ownership and gates

Codex implementation stage (only after approval): focused isolated unit coverage
for tree validation, ordering, ancestor eligibility and DTO/pagination behavior;
permitted source checks/typecheck after inspecting commands. Prepare Owner scenarios
but do not execute them. Owner later validates install/upgrade retention, native
CRUD/clone/discard/bulk coverage, draft/publish/unpublish/republish, tree UI and
drag/drop, cycles/deletion, public routes/pagination, products/collections,
RBAC/non-disclosure, and conflicting operation atomicity. Reuse existing checks;
do not treat static research as runtime proof. Release Gate #4 remains open.

## Project Structure

### Documentation (this feature)

```text
specs/005-category-hierarchy/
├── plan.md
├── research.md
├── data-model.md
├── contracts/
│   ├── openapi.yaml
│   └── administration.md
└── quickstart.md
```

`tasks.md` is Phase 2 and is deliberately not created. Existing relevant source:

```text
server/src/content-types/category/schema.ts
server/src/services/catalog-mutation.ts
server/src/services/catalog-integrity.ts
server/src/services/catalog-transaction.ts
server/src/services/category-service.ts
server/src/services/public-catalog.ts
server/src/controllers/catalog.ts
server/src/routes/catalog.ts
admin/src/index.ts
tests/unit/
tests/integration/
```

**Structure Decision**: Extend existing Category, server mutation/read seams and
Admin plugin. No separate app, persistence model or general abstraction.

## Complexity Tracking

No constitutional violation identified. The only approved dependency addition is
the tree UI package, which provides the requested controlled accessible tree and
drag/drop interaction in the existing Admin. Its exact compatibility is an open
validation item, not an asserted guarantee. Logical parent scalar snapshots are
the approved minimum mechanism for independent D&P behavior.
