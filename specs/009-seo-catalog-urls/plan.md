# Implementation Plan: SEO-friendly Catalog URLs

**Branch**: `feature/009-seo-catalog-urls` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

Add Strapi native UID fields for Category and Collection, retain the existing Brand UID, and expose slug lookup alongside unchanged `documentId` APIs. Keep a permanent ownership record for every slug actually published, keyed by entity type and slug and mapped directly to the owning `documentId`. Resolve that record only against the owner's current published object; return 404 when it is unpublished or physically deleted. A slug response contains the current DTO and its current slug, allowing the consuming frontend to issue one direct 301.

Recommended migration path for Architect review: allow Strapi 5.67.0 schema synchronization to add the UID fields and private reservation content type, then run an idempotent backfill in the Commerce plugin bootstrap, which Strapi invokes after schema synchronization and before listen. Run it under the existing exclusive catalog transaction lock; abort startup on an incomplete backfill. This sequencing avoids a host-owned pre-schema migration writing columns that do not yet exist. Treat this as a proposed plan decision pending independent Architect review and Owner approval, not as approved implementation architecture.

## Technical Context

**Language/Version**: TypeScript; Node.js 22.23.4 (`.nvmrc`), npm 10.9.9.
**Primary Dependencies**: Strapi 5.67.0; existing Commerce catalog services and PostgreSQL advisory-lock transaction helper.
**Storage**: PostgreSQL (project's validated initial target); Strapi-managed content-type tables plus a private reservation table.
**Testing**: Codex may prepare and execute isolated unit tests and non-runtime source checks during IMPLEMENT. Codex does not execute integration, upgrade, database, Docker, Strapi, or runtime acceptance checks. Owner executes those only after Architect static review and required unit/source checks.
**Target Platform**: Strapi 5 plugin, PostgreSQL 14+ (project target currently PostgreSQL 17).
**Project Type**: Strapi plugin with admin-managed catalog and public REST API.
**Performance Goals**: No new numeric SLA approved. Slug lookup should use a unique indexed reservation key and reuse the current public projection path.
**Constraints**: Keep native UID behavior, existing documentId APIs, publication/visibility rules, and permanent ownership after physical deletion. No dependency or platform upgrades. History writes must share publication transaction and catalog lock.
**Scale/Scope**: Category, Collection, Brand only; no product slugs or general redirect system.

Source and standards baselines:

- Source/code baseline: `a689cad880518be3a0dda1500ac6dc1689de72f2`.
- Approved SPECIFY/CLARIFY artifact baseline: `ea82144b9a62fbe6c412808e0aa5de420580bf16`.
- Shared Engineering Standards `database-migrations.md` and `README.md`: version 1.0.0, commit `8b8cbe276f3a5846e56a1f9fd0d04eff2bf0cff6`.
- Exact Strapi package version in the lockfile and installed local source: 5.67.0.

### Constitution Check (before and after design)

- **Pass** — native Strapi/TypeScript extension; no unrelated dependency or platform update.
- **Pass** — preserve stable `documentId` identity and existing public contracts; new routes are additive.
- **Pass, with migration review required** — persistent catalog data changes are explicitly planned with source-state, preservation, idempotency, and evidence requirements below. No migration mechanism is implied by standards alone.
- **Pass** — reuse Commerce's transaction-scoped shared/exclusive advisory lock rather than add another lock domain.
- **Pass** — frontend owns HTTP 301; Commerce supplies current published DTO/slug resolution only.
- **Pass** — no ABS dependency; Feature 003 remains paused. Existing Feature 007/open checks remain open.

### Project Structure

```text
specs/009-seo-catalog-urls/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── contracts/
    └── openapi.yaml

server/src/
├── content-types/{category,collection,brand}/schema.ts
├── content-types/slug-reservation/schema.ts       # proposed private type
├── services/catalog-mutation.ts                   # existing guarded write boundary
├── services/catalog-transaction.ts                # existing shared/exclusive lock
├── services/public-catalog.ts                     # existing DTO projection/read boundary
├── controllers/catalog.ts
└── routes/catalog.ts
```

**Structure Decision**: Extend existing plugin-owned catalog schemas, mutation guard, read service, controller, and routes. Add one private persistence model for durable slug ownership. Exact source paths are proposed targets; no source files are changed at PLAN.

## Proposed Design and Required Guarantees

1. Category and Collection use Strapi `uid` targeting `name`; Brand retains its existing `uid` definition. Use the same native UID field options and content-manager behavior. On create, missing values are generated from the name; an established UID is not recomputed on rename. Ensure supported programmatic writes receive equivalent missing-slug behavior and validation.
2. Add a private, non-Draft-and-Publish reservation record with `entityType`, `slug`, and owner `documentId`. Require database uniqueness on `(entityType, slug)`. Do not add a foreign key to the catalog entity: reservations must survive physical deletion. The mapping is direct and immutable in ownership; it does not store redirect-to-redirect targets.
3. Current and historical published slugs share that ownership record. Draft-only slug values do not enter it. A logical object's draft and published physical rows may have different slug values without conflicting with each other, but a value cannot be claimed by another logical object, including a permanent reservation. Same-owner reuse is allowed.
4. Extend the existing guarded mutation path to make the entity publication write and reservation update one transaction. Reuse `withCatalogTransaction(..., 'exclusive', ...)`; uniqueness is enforced by the database constraint as well as the existing serialized catalog write path. Failure rolls back both entity publication and reservation. Verify native admin, supported programmatic create/update, publish, unpublish, discard, and delete paths are guarded; no lifecycle-only bypass is accepted without proof.
5. Public slug lookup first resolves `(entityType, slug)` to the logical owner, then returns that owner's current published and otherwise publicly eligible DTO. The DTO's slug is always the current published slug. Unpublished, deleted, unavailable, or invisible objects return the existing generic 404 behavior. Historical ownership never yields a redirect chain.
6. Existing-catalog backfill fills only absent Category/Collection UID values, preserves all existing Brand slugs, and reserves only current published slug values. It does not create historical values. Collision suffixes must be deterministic and unique under the same entity-type and document-identity rules; draft and published versions of one object are treated as one logical owner for ownership but each stored version keeps its appropriate UID.

## Migration and Compatibility Plan

**Supported source state**: Existing Strapi 5.67.0 Commerce installation at code baseline `a689cad880518be3a0dda1500ac6dc1689de72f2`, with the current Category/Collection Draft & Publish schemas, existing Brand UID data, existing relations, and Commerce catalog transaction behavior. Fresh installation is also supported and must complete with an empty ledger and no backfill errors.

**Proposed order**:

1. Additive schema definitions declare Category/Collection UID fields and the private reservation type/index. Strapi database schema sync creates these before plugin bootstrap.
2. In bootstrap, under the exclusive shared catalog lock and transaction, enumerate logical catalog documents and their relevant draft/published versions. Fill only missing UID values, resolve generated collisions by a unique numeric suffix, reserve the current published slug for each currently published logical entity, and leave existing Brand slug values unchanged.
3. Verify preservation invariants and fail bootstrap if any record cannot be migrated safely; do not start serving traffic on partial or ambiguous state. A later startup retries idempotently.
4. Only after the backfill is complete does the process listen and serve public lookups.

**Reason this mechanism is proposed**: Strapi 5.67.0 custom database migrations execute before content-type schema synchronization, while its plugin bootstrap lifecycle executes after schema sync and before server listen. A pre-sync migration cannot safely assume newly declared slug fields/tables exist. The package is a distributable plugin and the repository has no established host-owned migration runner. The proposed post-sync bootstrap avoids adding a separate migration framework and handles fresh installs. It must still be validated against exact D&P row behavior, Strapi plugin lifecycle support, repeated/multi-instance startup, and standards evidence before implementation.

**Data preservation**: Keep `documentId`, all category hierarchy and product/collection/brand relations, attributes, media references, content, locale, publish/unpublish status, visibility settings, and existing Brand slugs. Do not delete/recreate catalog documents. Initial reservation only represents a currently published slug, never an inferred prior slug.

**Compatibility**: Existing documentId routes and response semantics remain. Category and Collection DTOs add `slug`; Brand DTO retains its existing `slug`. New lookup routes are additive. Existing rules for publication, availability, visibility, and 404 handling remain authoritative.

**Failure and repeat**: Schema sync may have added nullable UID columns/table before backfill. Backfill is idempotent: already-populated fields and matching owner reservations are preserved; conflicting ownership or unresolvable ambiguity aborts rather than overwrites. Reservation inserts and slug fills are transactionally committed as one migration unit. A database/startup failure leaves the prior catalog values and reservation set unchanged; startup does not serve partial slug state. Confirm at PLAN review that a single transaction is acceptable for actual catalog size and that Strapi D&P writes can preserve both physical versions without changing publication status.

**Engineering Standards application**: Treat schema definition and data backfill as separate concerns. Document exact supported source state and compatibility. Future tasks must include implementation plus Owner-run retained-data upgrade evidence; no migration validation is marked performed at PLAN. Strapi's native migration facility is a possible alternative only if post-sync plugin bootstrap proves unsuitable; it is not selected by the standard and its pre-sync ordering/package ownership must be resolved first.

## Validation Responsibilities

- **Codex during IMPLEMENT**: prepare and run only isolated unit tests and non-runtime source/document checks. Cover slug generation/preservation, ownership and suffix policy, direct resolution, publication transaction rollback, and DTO compatibility with mocks or pure unit fixtures. Do not run any database-dependent test.
- **Owner after Architect static approval**: run guarded clean-install and retained-data upgrade checks in the project-approved isolated environment. Capture exact before/after document identities, publish statuses, slug values, relations, attributes/media references, Brand slugs, and settings; exercise idempotent second startup; validate collisions, draft isolation, publish failure atomicity, unpublish/republish, permanent delete, and published current/historical lookup/404 behavior. Run public API compatibility and frontend 301 contract checks.
- Reuse Feature 002 retained-upgrade proof shape and existing Feature 007 isolation/acceptance rules. This plan does not close earlier open checks.

## Open review gates

Before TASKS, Architect and Owner must confirm: (a) plugin bootstrap backfill is valid for this distributed plugin and all supported deployment topologies; (b) exact writes preserve draft/published versions; (c) route response contract lets frontend distinguish historical from current requested path; (d) reservation unique-index behavior and lock coverage close concurrent races; and (e) catalog size makes one atomic backfill transaction operationally acceptable. These are review points, not requests to broaden scope.

## Complexity Tracking

| Added mechanism | Why required | Simpler option considered and concrete gap |
|---|---|---|
| Permanent slug ownership table | Ownership must remain after entity deletion and must prevent reuse forever. | Entity-only history is deleted with the entity and cannot retain reservations. |
| Exclusive lock participation | Publish and ownership must commit atomically and concurrent writers must not claim one value. | Strapi UID admin availability checks are draft-scoped and advisory; they do not prove publish-time/race-safe uniqueness. |
