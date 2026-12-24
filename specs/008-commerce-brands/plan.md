# Implementation Plan: Commerce Brands

**Branch**: `feature/008-commerce-brands` | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

**Stage**: PLAN proposal for independent Architect review. No implementation or TASKS are authorized by this artifact.
**Approved base**: `693dee2c1b2670d192cfd3acc8b51c59f3f2f8d7`
**Toolchain evidence**: Node.js `.nvmrc`, npm lockfiles; Strapi `5.67.0`, Plugin SDK `6.1.1`, TypeScript `5.9.3`; initial database validation target PostgreSQL `17`.
**Applicable Engineering Standards**: approved bundle v1.0.0, checkout SHA `8b8cbe276f3a5846e56a1f9fd0d04eff2bf0cff6`; read README and `database-migrations.md`.

## Summary

Add a native Draft & Publish Brand content type, optional single-brand Product association, and additive public brand reads. Keep one logical Product-to-Brand identity in a private Product snapshot so publication of either entity does not depend on a matching physical published relation row. Use the existing catalog mutation lock/savepoint for lifecycle changes and uniqueness checks, and the shared read lock plus existing Product eligibility/projection for every public route. The three unpublish modes affect public availability or association state without changing Product publication status.

## Technical Context

**Language/Version**: TypeScript `5.9.3`; Node.js project version from `.nvmrc`; npm.
**Primary Dependencies**: Strapi `5.67.0`, official Plugin SDK `6.1.1`; no new dependency proposed.
**Storage**: Strapi-managed PostgreSQL schema, PostgreSQL `17` validation target. Add Brand content-type storage plus Product relation and private logical Brand ID snapshot.
**Testing**: Later Codex: isolated unit tests and permitted source checks only. Owner: integration, native Content Manager/RBAC, PostgreSQL upgrade/lifecycle, API contract and UI/runtime checks after static review. No tests or runtime commands are run in PLAN.
**Target Platform**: Existing Strapi plugin host and standard Content Manager, PostgreSQL `17`; no claim for other Strapi/database versions.
**Project Type**: Existing headless Strapi plugin `strapi-plugin-commerce`.
**Performance Goals**: No workload or latency target in the approved spec. Reuse existing catalog locks, allowlisted projections, stable `documentId` ordering and eligibility-before-pagination. No caching, queues or benchmark infrastructure.
**Constraints**: Preserve Features 001–004 contracts except the explicitly additive optional Product `brand` property and new brand routes. Keep Brand universal, optional on Product, standard-admin managed, public read-only. No ABS/frontend changes. Keep Feature 007 T025 and its deferred checks open.
**Scale/Scope**: One optional Brand per Product; Brands span categories. No storefront scope, brand ordering, search/filter expansion, automatic grants or custom administration UI.

## Constitution Check

Self-assessment for review; not Architect approval.

| Principle/gate | PLAN assessment |
| --- | --- |
| I Universal Commerce | Pass: Brand and Product association are category/storefront independent. |
| II Native Strapi | Proposal uses native content type, D&P, Content Manager, Document Service and schema sync; one private logical ID snapshot is proposed because native physical relation rows do not retain all approved publication states. |
| III Headless First | Pass: standard Strapi administration and documented anonymous read-only Commerce API; no consumer/frontend scope. |
| IV Commercial Integrity | Pass by design: existing Product eligibility remains authoritative; modes do not alter Product publication or commercial fields; mutations share the catalog transaction. Runtime proof remains pending. |
| V Security/Open Source | Pass by design: native RBAC, private snapshot, anonymous allowlisted DTOs, no secret/test data. |
| VI Simplicity/Compatibility | Proposal is additive and uses one snapshot field; public legacy fields remain as-is, with absent `brand` omitted for unbranded products. Custom maintenance remains bounded and needs review. |
| Persistent data | Additive schema only; no backfill required for existing products. Native Strapi sync is proposed, subject to Owner-controlled retained-data upgrade evidence before acceptance. |
| Validation boundary | PLAN is document/source research only. Codex and Owner evidence are separated; Architect independently reviews this exact remote revision before TASKS. |

## Architecture proposal

### Data and administration

Add `plugin::commerce.brand` with Draft & Publish and fields `name`, `slug`, optional single image `logo`, optional `description`, and `unpublishBehavior` (`keep-products-visible` default, `hide-products`, `detach-products`). Name and slug may be incomplete on a draft but must be nonblank on publication. Use standard Content Manager and native per-content-type/action/field/entity RBAC; do not grant roles automatically.

Add optional Product-side unidirectional many-to-one relation `brand` targeting Brand, with no inverse Brand field, and a private Product `brandDocumentId` snapshot. The native relation is the draft editor input. After Product create/update/clone, derive the full logical Brand ID from the saved relation and stamp only the draft snapshot. Product Publish copies and verifies the snapshot. Public association identity comes from the Product's published snapshot; resolve it against published Brand rows for display. This retains a logical association when Strapi cannot persist a physical relation to a missing published Brand row. Existing Product records map to no Brand; do not backfill or infer associations.

Brand mode used by an unpublish is the latest saved draft mode, including a saved draft-only change on a currently published Brand; unsaved form edits are ignored, as Owner clarified in CLARIFY. On Hide, public readers suppress eligible Product identities associated with that unpublished Brand without changing Product status or deleting the association. On Keep, return an otherwise-eligible Product without exposing the unpublished Brand object. On Detach, invoke native Brand unpublish and atomically clear native Product brand relation and snapshot in both draft and published physical Product rows before commit. Changing an already-unpublished Brand to Detach also immediately performs this cleanup; changing away from Detach never reconstructs prior links. Any failure rolls back the entire guarded operation. Physical Brand delete performs the same cleanup regardless of mode, preserving all other Product fields and statuses.

### Native slug generation

Owner approved native UID with `targetField: name`, manual editing and native publication format on 2026-12-24. Retain the guarded cross-version uniqueness check; native generation checks drafts only. UID retains string storage. Verify native generation, manual edit and repeated publication in VALIDATE.

### Global uniqueness

Check name and slug independently under the existing exclusive catalog lock against **all draft and published rows** belonging to other logical Brand `documentId`s. Normalize by trimming surrounding whitespace and case-folding with a stable application normalization before comparison. Exclude both physical versions of the candidate's own logical Brand. A value remains occupied while any version of another Brand contains its normalized value. Do not rely on a simple per-row unique index: D&P intentionally stores two versions of one logical Brand and the approved rule spans both versions.

### Mutation and transaction boundary

Extend the existing `catalog-mutation.ts` UID dispatch, graph classification, validation and postconditions for Brand, plus focused Brand lifecycle maintenance. All Product/Brand create, update, publish, unpublish, discard, clone, delete and native bulk per-document paths continue through the existing exclusive advisory lock `(1668246893, 1)`, READ COMMITTED transaction and full-operation savepoint in `catalog-transaction.ts`. Use sequential reads/writes. Do not add a second write API, background job, retry loop, cache, lock namespace or unchecked Query Engine caller path.

Product save/clone stamps the logical Brand ID after native relation persistence. Product discard restores the draft relation selector from the published logical ID when an existing Brand draft anchor is available; Product publication validates and copies the draft snapshot. Brand unpublish resolves behavior from its current draft, captures all affected Product physical versions, invokes native unpublish, then for Detach performs relation/snapshot cleanup in the same active transaction. Brand delete performs equivalent cleanup for every mode. Postconditions verify Brand publication result, relation/snapshot consistency, preserved Product data/status and no remaining detached/deleted logical reference. Bulk calls retain native authorization and outer atomicity.

### Public API and consistency

Extend the existing anonymous read-only `/api/commerce/catalog` surface with:

- `GET /brands` — published Brand DTO page.
- `GET /brands/{documentId}` — published Brand DTO or generic 404.
- `GET /brands/{documentId}/products` — eligible Products associated with that published Brand, across categories.

Add an optional `brand` object to Product DTOs only when the associated Brand has a published row. Leave it absent when the Product has no Brand or its Brand is unpublished. Product eligibility is identical in Product list/detail, category-product routes, collection detail nested products and brand-product results. Hide mode filters the Product before pagination and across every route. Keep mode preserves the Product but never includes unpublished Brand data. Public Brand list/detail always require a published Brand. Read the internal saved draft mode for unpublished logical Brand IDs under the same shared lock; never project draft data. A non-null snapshot with missing Brand or invalid mode is an integrity failure: return generic unavailable (503), not unchecked products. Use the existing strict pagination grammar, generic unavailable 404s, sanitization and stable identity order. Apply eligibility and mode filtering before pagination and `hasMore`; do not filter a previously paginated list.

Product publication invariants remain unchanged, including published category and existing valid variant rules. Brand publication does not publish or unpublish Products. Product without Brand remains eligible according to existing rules and is projected without a `brand` key.

### Schema and migration impact

Feature 008 adds a native Brand table and additive Product-side relation storage and nullable private string `brandDocumentId` snapshot. Existing data requires no backfill: null/absent snapshots represent unbranded Products. No custom migration, destructive DDL, seed/reference-data migration or ABS migration is proposed. Use Strapi's native schema synchronization, with Strapi as the sole schema owner. Owner must prove fresh install, retained-data upgrade and repeated startup on an isolated recoverable copy before final validation. Preserve existing rows, schema history and saved layouts. If Strapi's additive sync cannot produce the planned state safely, stop for architecture review; do not add bespoke DDL silently.

## Evidence plan

### Codex isolated unit/source checks (later IMPLEMENT only)

- Brand validation and normalization: same logical ID draft/published exemption; cross-version and cross-Brand normalized collisions; empty draft vs required-on-publish behavior; concurrency-safe lock contract by service orchestration.
- Product Brand snapshot lifecycle: save/clone stamp, caller private-field stripping, publish copy, discard restoration, missing Brand physical published row, and no-brand compatibility.
- Brand unpublish/delete service: all three modes; current draft mode selection; both Product statuses; preserve all non-target fields/statuses; atomic error propagation.
- Public projection and controllers: Brand list/detail/products; published Brand only; every product route applies Hide consistently; Keep hides Brand projection only; eligibility/mode before pagination; legacy DTO compatibility.
- Mutation boundary and transaction units: explicit UID dispatch, bulk per-document path, ordering and complete savepoint rollback. Fakes prove orchestration only, not Strapi semantics.
- Run existing isolated catalog regression units as required by the approved TASKS; no integration/runtime test in Codex.

### Owner-only integration/contract/runtime/UI checks (prepared, not executed)

- Native Content Manager create/edit/publish/unpublish/delete/discard/clone and normal relation selector, role/field/entity permissions, published-tab behavior when a Brand is unpublished.
- D&P relation behavior: published Product to unpublished Brand; keep logical association; brand first publish/republish; draft and published Brand fields; unpublish using changed current draft mode.
- All modes via list, detail, category products, collection nested Product and brand products; product status unchanged, detach both Product versions, republish never restores detached IDs.
- Fault injection at each detach/delete relation/snapshot write to prove all-or-nothing transaction and preservation of product fields/status/audit metadata.
- Global uniqueness under sequential and concurrent saves/publishes across all draft/published rows and same-Brand versions.
- Fresh install, retained-data upgrade from the approved Commerce baseline, repeated startup and no-brand compatibility; verify additive schema/data and existing admin layouts.
- OpenAPI/HTTP contract validation, anonymous/end-user/admin RBAC, strict query errors, generic hidden/unknown responses, stable ordering, pagination and no private/unsigned media leakage.
- Existing catalog/category/collection/variant/media regression. Feature 007 T025 and its deferred checks remain separate and open.

## Project Structure

### Documentation

```text
specs/008-commerce-brands/
├── spec.md
├── checklists/requirements.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── contracts/
    ├── administration.md
    ├── lifecycle.md
    └── openapi.yaml
```

### Source locations planned for later implementation only

```text
server/src/content-types/brand/schema.ts
server/src/content-types/product/schema.ts
server/src/content-types/index.ts
server/src/uids.ts
server/src/routes/catalog.ts
server/src/controllers/catalog.ts
server/src/services/catalog-mutation.ts
server/src/services/catalog-integrity.ts
server/src/services/public-catalog.ts
server/src/services/brand-service.ts
server/src/services/product-service.ts
tests/unit/brand-*.test.ts
tests/integration/brand-*.test.ts  # Owner-only execution
```

**Structure Decision**: Extend existing content-type registry, guarded mutation and public-catalog modules. Add one narrowly scoped Brand service. Do not create a repository layer, custom admin UI, new service or generic relationship framework.

## Risks and review points

1. **Native D&P rows vs logical association**: Strapi maps D&P relation rows by source status; an unpublished target has no published physical row. The private snapshot is therefore necessary for retention and public projection. This is a proposed exception requiring Architect and Owner approval.
2. **Content Manager published view**: Native Published-tab relation rendering may omit an unpublished target even while the draft selector and public logical snapshot retain the association. Confirm actual UX during Owner validation. If standard administration cannot manage the approved lifecycle without unacceptable loss of visibility, stop before implementation and revise architecture with Owner.
3. **Atomic Brand-wide cleanup**: Detach/delete may touch many Product draft/published rows. Existing transaction/savepoint bounds the operation; no partial success is allowed. Test with injected failures and Owner-approved representative data volume.
4. **Uniqueness relies on guarded writes**: The all-version comparison is globally serialized only for supported guarded Commerce mutations. Raw database/import writes are outside the supported Commerce mutation interface, consistent with existing contracts.
5. **Status normalization**: Plan proposes trimmed, case-insensitive application comparison. Verify chosen normalization is stable for Unicode names/slugs and identical across unit/integration paths before implementation; do not let database collation silently change the contract.
6. **Schema sync**: Native additive sync is static expectation, not proof. Retained-data upgrade remains a mandatory Owner check.

## PLAN boundary and delivery

This PLAN records proposals, not implementation authorization. No TASKS or source changes are included. Codex ran no tests, builds, typechecks, Docker, Strapi, database or runtime checks. Only document, schema-reference, source-inspection and Git checks are eligible in this stage. Feature 007 T025 and deferred checks remain open. After commit/push, stop for independent Architect review of the exact full SHA; do not begin TASKS until required review findings are resolved and Owner approves advancement.
