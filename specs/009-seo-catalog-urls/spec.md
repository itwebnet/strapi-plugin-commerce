# Feature Specification: SEO-friendly Catalog URLs

**Feature Branch**: `feature/009-seo-catalog-urls`

**Created**: 2026-12-25

**Status**: SPECIFY, CLARIFY, PLAN and TASKS — Architect reviewed and Owner approved; IMPLEMENT authorized.

**Input**: User-approved requirements for universal human-readable URLs for Commerce categories, collections, and brands.

## Clarifications

### Session 2026-12-25

- Q: Is deletion reversible, or does a deleted object's published slug history remain reserved but permanently unavailable? → A: Physical deletion is final. Current and historical published slugs remain reserved and return 404 permanently; only an unpublished, non-deleted object can later be republished to restore its addresses.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Manage catalog slugs and publication history (Priority: P1)

A Commerce administrator creates or edits a category, collection, or brand. Category and collection slugs are created from their names, and all three entity types allow an administrator to edit the slug. Changing an object's name does not silently replace its established slug. Draft slug changes do not affect the current public address. On publication, the new slug becomes current and the former published slug becomes historical.

**Why this priority**: Stable, editable slugs are the catalog identity buyers and consuming applications can use in readable URLs.

**Independent Test**: Create and rename each entity type, edit its slug in draft and publish it, and verify automatic creation, manual control, rename stability, type-scoped uniqueness, and history of only published slugs.

**Acceptance Scenarios**:

1. **Given** a new category or collection, **When** an administrator saves it with a name, **Then** it receives a slug derived from that name.
2. **Given** a category, collection, or brand, **When** an administrator edits its slug, **Then** the requested slug is retained if unique within that entity type.
3. **Given** an entity with an established slug, **When** its name is changed, **Then** its slug remains unchanged unless the administrator edits it.
4. **Given** draft and published versions of one logical entity, **When** their slugs are evaluated for uniqueness, **Then** those versions do not conflict with each other; slugs of different logical entities are unique within their entity type across draft and published versions.
5. **Given** a published entity whose draft slug changes, **When** the draft is saved but not published, **Then** the current public address remains unchanged and no public history or reservation is created for the draft value.
6. **Given** a published entity whose changed slug is published, **When** the publication succeeds, **Then** the new slug becomes current and the previous published slug becomes historical atomically.
7. **Given** an entity reuses one of its own historical slugs, **When** that value is published, **Then** it becomes the current slug and its other historical slugs resolve directly to the current slug.

### User Story 2 - Upgrade an existing catalog (Priority: P1)

An existing Commerce catalog gains category and collection slugs without losing catalog content, relationships, stable document identities, or publication states. Existing brand slugs remain unchanged.

**Why this priority**: Existing catalogs must be able to adopt readable URLs without losing established data or changing the identity of catalog objects.

**Independent Test**: Start with categories and collections lacking slugs, including duplicate names and mixed publication states; verify every missing slug is populated uniquely and all existing data, links, identities, and statuses are preserved.

**Acceptance Scenarios**:

1. **Given** an existing category or collection with no slug, **When** the catalog is updated, **Then** its slug is derived from its name.
2. **Given** multiple existing categories or collections whose derived slugs would collide, **When** missing slugs are populated, **Then** each receives a unique slug using a numeric suffix.
3. **Given** an existing catalog with data and relationships, **When** it is updated, **Then** its data, relationships, document identities, and publication states are preserved, and existing brand slugs are not changed.
4. **Given** an existing published entity during catalog update, **When** published-slug reservations are initialized, **Then** only its current published slug is reserved and no earlier publication history is invented.

### User Story 3 - Retrieve catalog entities by slug (Priority: P1)

A buyer or consuming application retrieves a published category, collection, or brand by its current or historical slug. Commerce provides resolution information for historical slugs; the consuming frontend performs a permanent HTTP 301 directly to the current published slug. Existing retrieval by documentId remains available, and slug changes do not replace the stable internal identity used for relationships.

**Why this priority**: Human-readable catalog URLs are useful only when public consumers can resolve them while existing integrations remain compatible.

**Independent Test**: Retrieve published entities of all three types by current and historical slugs and by documentId; verify direct redirects, 404 behavior while unpublished or deleted, and stable identity relationships after slug edits.

**Acceptance Scenarios**:

1. **Given** a published category, collection, or brand, **When** a public consumer requests it by slug, **Then** the matching published entity is returned with its slug.
2. **Given** an unpublished entity, **When** a public consumer requests it by slug, **Then** its draft data is not exposed.
3. **Given** a consumer using an existing documentId-based API, **When** it retrieves a category, collection, or brand, **Then** that API remains available and compatible.
4. **Given** an entity whose slug is manually changed, **When** its existing relationships are read, **Then** they continue to refer to the same logical entity.
5. **Given** a historical published slug for a published entity, **When** the consumer resolves it, **Then** Commerce identifies the current published slug directly, so the consuming frontend can issue one HTTP 301 without a chain or cycle.
6. **Given** an entity is unpublished, **When** its current or historical slug is requested, **Then** the request returns 404 while its reservations remain; republishing that same non-deleted entity makes its current and historical addresses available again.
7. **Given** an entity is physically deleted, **When** its current or historical published slug is requested, **Then** the request returns 404 permanently and those slugs remain reserved.

### Edge Cases

- Draft and published versions of the same logical object must not conflict on slug uniqueness; other logical objects' versions do participate in uniqueness.
- Slugs are unique separately for categories, collections, and brands.
- Existing brand slugs must be preserved during catalog upgrade.
- Existing category and collection names may generate the same candidate slug; missing slugs need a unique numeric suffix.
- Public slug retrieval must preserve existing publication, availability, and visibility rules and must not expose drafts.
- A slug edit must not change the entity's internal documentId or existing relationships.
- Unsaved or saved draft-only slug changes create neither public history nor permanent reservations.
- Historical published slugs are reserved to their original logical object indefinitely and cannot be used by another object of the same type.
- Published slug reservations are permanent; automatic expiry or manual release of a reserved slug is not provided.
- The current slug and every historical slug are unavailable by slug lookup while the entity is unpublished; permanent deletion leaves them reserved and unavailable.
- A deleted entity cannot be republished; unpublishing without deletion is reversible and restores address availability when that same entity is republished.
- When a historical slug is reused by its original entity, other historical slugs resolve directly to the current slug. Redirect chains and cycles are not allowed.
- Publication failure while changing a published slug leaves the previous current slug and slug history intact.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Commerce MUST provide a slug for Category and Collection and MUST preserve the existing Brand slug.
- **FR-002**: Slugs for Category, Collection, and Brand MUST use the same format. Category and Collection slugs MUST be generated from the entity name when created and MUST be manually editable. Renaming an entity MUST NOT automatically change its established slug.
- **FR-003**: Slugs MUST be unique independently within each entity type. Uniqueness MUST account for draft and published versions of different logical entities; versions of the same logical entity MUST NOT conflict. Existing Brand uniqueness guarantees MUST be preserved.
- **FR-003a**: Only slugs that have actually been published MUST enter public slug history or receive permanent published-slug reservations. Intermediate draft values MUST NOT create public redirects or permanent reservations. Existing draft uniqueness rules MUST remain in effect.
- **FR-004**: When an existing catalog is updated, missing Category and Collection slugs MUST be generated from their names. Collisions among generated slugs MUST be resolved with a unique numeric suffix. Existing data, relationships, documentId values, and publication states MUST be preserved, and existing Brand slugs MUST NOT be changed. Only current slugs of currently published entities MUST be initially reserved; prior unpublished history MUST NOT be fabricated.
- **FR-005**: Public Category, Collection, and Brand data MUST include the slug. Public Commerce MUST support retrieval of each entity type by slug while retaining existing documentId-based APIs.
- **FR-005a**: Upon successful publication of a changed slug, the new slug MUST become current and the prior published slug MUST become historical atomically. If publication fails, the previously published current slug and history MUST remain intact.
- **FR-005b**: Commerce MUST provide information that lets a consuming frontend resolve a historical published slug directly to the entity's current published slug. The consuming frontend is responsible for issuing HTTP 301. Redirect chains and cycles MUST NOT occur. General redirects for unrelated pages are outside scope.
- **FR-005c**: An entity MAY reuse its own historical slug. Its other historical slugs MUST resolve directly to its current slug. A historical slug MUST NOT be assigned to a different logical entity of the same type.
- **FR-005d**: Published slug reservations MUST be retained indefinitely. The capability MUST NOT automatically expire or provide a manual operation to release a published slug reservation.
- **FR-006**: Retrieval by current or historical slug MUST retain the existing publication, availability, and visibility rules for each entity type and MUST NOT expose drafts. When an entity is unpublished, its current and historical slugs MUST return 404 while reservations remain. Republishing that same non-deleted entity MUST restore address availability.
- **FR-006a**: Physical deletion MUST be final. The deleted entity's current and historical published slugs MUST return 404 permanently and MUST remain reserved.
- **FR-007**: Slugs MUST NOT replace documentId as the internal entity identity. Manually changing a slug MUST NOT change the logical entity targeted by existing relationships.
- **FR-008**: This capability MUST be universal Commerce functionality and MUST NOT depend on ABS or its navigation system.
- **FR-009**: The publication-history and reservation rules MUST apply independently to Category, Collection, and Brand.

### Key Entities *(include if feature involves data)*

- **Category**: A Commerce catalog grouping with a stable documentId and a slug used for readable public references.
- **Collection**: A Commerce product grouping with a stable documentId and a slug used for readable public references.
- **Brand**: An existing Commerce entity whose slug remains available and is used for readable public references.
- **Slug**: A human-readable external reference for one logical entity; it does not replace the entity's stable internal documentId.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every newly created category and collection receives a name-derived slug, and administrators can manually edit slugs for all three entity types.
- **SC-002**: Renaming a category, collection, or brand leaves its existing slug unchanged unless an administrator edits it.
- **SC-003**: Slugs are unique within each entity type across different logical entities and their draft and published versions, while versions of one logical entity do not conflict.
- **SC-004**: Existing categories and collections without slugs receive unique name-derived slugs during catalog update, including unique numeric suffixes for collisions, with existing catalog data, relationships, documentIds, and publication states preserved.
- **SC-005**: Public consumers can retrieve published categories, collections, and brands by slug; no draft data is exposed, and the existing documentId-based APIs remain available.
- **SC-006**: Changing an entity's slug does not change its internal documentId or redirect its existing relationships to another entity.
- **SC-007**: Saving a draft slug change does not change the current public address or create public history; only actual publication adds a slug to the entity's history.
- **SC-008**: For a published slug change, publication either makes the new slug current and preserves the former published slug as history atomically, or leaves the prior current slug and history unchanged on failure.
- **SC-009**: Historical slugs remain reserved to their original object indefinitely, cannot be claimed by another object of the same type, and resolve directly to the current published slug; consuming frontends can issue a single HTTP 301 with no redirect chain or cycle.
- **SC-010**: Current and historical slugs return 404 while their object is unpublished; republishing the same non-deleted object restores their availability. After physical deletion they remain reserved and return 404 permanently.
- **SC-011**: For an upgraded existing catalog, only each currently published slug is initially reserved; no earlier publication history is invented, and future history starts when Feature 009 is in use.

## Assumptions

- Category, Collection, and Brand retain their existing entity-specific rules for publication, public availability, and visibility.
- A public request by slug resolves only entities permitted by those existing rules.
- The exact migration mechanism, schema/backfill ordering, and API route shapes are intentionally left for PLAN.
- ABS Feature 003 Site Navigation remains paused at PLAN pending implementation of this Commerce capability.
- Product slugs, SEO metadata, sitemap, robots.txt, general redirects for unrelated pages, ABS navigation, unrelated Strapi/dependency updates, and production deployment are outside scope. Historical catalog slug resolution is in scope; the consuming frontend performs HTTP 301.

## Approved Technical Constraint

- The slug behavior MUST use Strapi's native UID mechanism for automatic name-based generation and manual editing. This is an explicit Owner-approved constraint; PLAN will investigate the exact behavior in the project's Strapi 5.67.0 version and how it relates to the existing Brand guarantees.

## Persistent Data and Migration Impact

Existing catalog data requires an update that adds Category and Collection slugs and populates missing values while preserving data, relationships, documentId values, publication states, and existing Brand slugs. For entities currently published during upgrade, reserve their current published slugs without inventing prior history. Do not reserve draft-only values as published history. Start recording further history only for slug values actually published after Feature 009 is introduced. History and reservations are permanent, including after physical deletion; an unpublished but non-deleted entity retains its history for later republishing. The migration mechanism, supported source states, compatibility strategy, safe schema/backfill order, transaction/atomicity approach, concurrent uniqueness behavior, deletion persistence, resolution contract, and validation evidence are not selected at CLARIFY and MUST be defined at PLAN.

PLAN must investigate:

- Minimum data model for current and historical slugs.
- Strapi 5.67.0 native UID behavior and publication lifecycle extension points.
- Atomic publication/history updates and behavior under concurrent slug changes.
- Indefinite reservations, including reservation retention after physical object deletion.
- Public resolution contract for current and historical slugs and compatibility with documentId-based APIs.
- Safe migration/backfill behavior for existing published and draft catalog entries.
- Minimum sufficient validation for preserved data, publication behavior, reservations, and direct redirect resolution.

Applicable Engineering Standards: `itwebnet/engineering-standards` database migration standard version **1.0.0**, commit `8b8cbe276f3a5846e56a1f9fd0d04eff2bf0cff6`. Project baseline: `itwebnet/strapi-plugin-commerce` commit `a689cad880518be3a0dda1500ac6dc1689de72f2`.
