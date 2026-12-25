# Feature Specification: SEO-friendly Catalog URLs

**Feature Branch**: `feature/009-seo-catalog-urls`

**Created**: 2026-12-25

**Status**: SPECIFY complete — pending independent Architect review and Owner approval

**Input**: User-approved requirements for universal human-readable URLs for Commerce categories, collections, and brands.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Manage catalog slugs (Priority: P1)

A Commerce administrator creates or edits a category, collection, or brand. Category and collection slugs are created from their names, and all three entity types allow an administrator to edit the slug. Changing an object's name does not silently replace its established slug.

**Why this priority**: Stable, editable slugs are the catalog identity buyers and consuming applications can use in readable URLs.

**Independent Test**: Create and rename each entity type, edit its slug, and verify automatic creation, manual control, rename stability, and type-scoped uniqueness.

**Acceptance Scenarios**:

1. **Given** a new category or collection, **When** an administrator saves it with a name, **Then** it receives a slug derived from that name.
2. **Given** a category, collection, or brand, **When** an administrator edits its slug, **Then** the requested slug is retained if unique within that entity type.
3. **Given** an entity with an established slug, **When** its name is changed, **Then** its slug remains unchanged unless the administrator edits it.
4. **Given** draft and published versions of one logical entity, **When** their slugs are evaluated for uniqueness, **Then** those versions do not conflict with each other; slugs of different logical entities are unique within their entity type across draft and published versions.

### User Story 2 - Upgrade an existing catalog (Priority: P1)

An existing Commerce catalog gains category and collection slugs without losing catalog content, relationships, stable document identities, or publication states. Existing brand slugs remain unchanged.

**Why this priority**: Existing catalogs must be able to adopt readable URLs without losing established data or changing the identity of catalog objects.

**Independent Test**: Start with categories and collections lacking slugs, including duplicate names and mixed publication states; verify every missing slug is populated uniquely and all existing data, links, identities, and statuses are preserved.

**Acceptance Scenarios**:

1. **Given** an existing category or collection with no slug, **When** the catalog is updated, **Then** its slug is derived from its name.
2. **Given** multiple existing categories or collections whose derived slugs would collide, **When** missing slugs are populated, **Then** each receives a unique slug using a numeric suffix.
3. **Given** an existing catalog with data and relationships, **When** it is updated, **Then** its data, relationships, document identities, and publication states are preserved, and existing brand slugs are not changed.

### User Story 3 - Retrieve catalog entities by slug (Priority: P1)

A buyer or consuming application retrieves a published category, collection, or brand by its slug. Existing retrieval by documentId remains available, and slug changes do not replace the stable internal identity used for relationships.

**Why this priority**: Human-readable catalog URLs are useful only when public consumers can resolve them while existing integrations remain compatible.

**Independent Test**: Retrieve published entities of all three types by slug and by documentId; verify unpublished entities are not exposed and existing identity relationships remain stable after a slug edit.

**Acceptance Scenarios**:

1. **Given** a published category, collection, or brand, **When** a public consumer requests it by slug, **Then** the matching published entity is returned with its slug.
2. **Given** an unpublished entity, **When** a public consumer requests it by slug, **Then** its draft data is not exposed.
3. **Given** a consumer using an existing documentId-based API, **When** it retrieves a category, collection, or brand, **Then** that API remains available and compatible.
4. **Given** an entity whose slug is manually changed, **When** its existing relationships are read, **Then** they continue to refer to the same logical entity.

### Edge Cases

- Draft and published versions of the same logical object must not conflict on slug uniqueness; other logical objects' versions do participate in uniqueness.
- Slugs are unique separately for categories, collections, and brands.
- Existing brand slugs must be preserved during catalog upgrade.
- Existing category and collection names may generate the same candidate slug; missing slugs need a unique numeric suffix.
- Public slug retrieval must preserve existing publication, availability, and visibility rules and must not expose drafts.
- A slug edit must not change the entity's internal documentId or existing relationships.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Commerce MUST provide a slug for Category and Collection and MUST preserve the existing Brand slug.
- **FR-002**: Slugs for Category, Collection, and Brand MUST use the same format. Category and Collection slugs MUST be generated from the entity name when created and MUST be manually editable. Renaming an entity MUST NOT automatically change its established slug.
- **FR-003**: Slugs MUST be unique independently within each entity type. Uniqueness MUST account for draft and published versions of different logical entities; versions of the same logical entity MUST NOT conflict. Existing Brand uniqueness guarantees MUST be preserved.
- **FR-004**: When an existing catalog is updated, missing Category and Collection slugs MUST be generated from their names. Collisions among generated slugs MUST be resolved with a unique numeric suffix. Existing data, relationships, documentId values, and publication states MUST be preserved, and existing Brand slugs MUST NOT be changed.
- **FR-005**: Public Category, Collection, and Brand data MUST include the slug. Public Commerce MUST support retrieval of each entity type by slug while retaining existing documentId-based APIs.
- **FR-006**: Retrieval by slug MUST retain the existing publication, availability, and visibility rules for each entity type and MUST NOT expose drafts.
- **FR-007**: Slugs MUST NOT replace documentId as the internal entity identity. Manually changing a slug MUST NOT change the logical entity targeted by existing relationships.
- **FR-008**: This capability MUST be universal Commerce functionality and MUST NOT depend on ABS or its navigation system.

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

## Assumptions

- Category, Collection, and Brand retain their existing entity-specific rules for publication, public availability, and visibility.
- A public request by slug resolves only entities permitted by those existing rules.
- The exact migration mechanism, schema/backfill ordering, and API route shapes are intentionally left for PLAN.
- ABS Feature 003 Site Navigation remains paused at PLAN pending implementation of this Commerce capability.
- Product slugs, SEO metadata, sitemap, robots.txt, redirects, ABS navigation, unrelated Strapi/dependency updates, and production deployment are outside scope.

## Approved Technical Constraint

- The slug behavior MUST use Strapi's native UID mechanism for automatic name-based generation and manual editing. This is an explicit Owner-approved constraint; PLAN will investigate the exact behavior in the project's Strapi 5.67.0 version and how it relates to the existing Brand guarantees.

## Persistent Data and Migration Impact

Existing catalog data requires an update that adds Category and Collection slugs and populates missing values while preserving data, relationships, documentId values, publication states, and existing Brand slugs. The migration mechanism, supported source states, compatibility strategy, safe schema/backfill order, and validation evidence are not selected at SPECIFY and MUST be defined at PLAN.

Applicable Engineering Standards: `itwebnet/engineering-standards` database migration standard version **1.0.0**, commit `8b8cbe276f3a5846e56a1f9fd0d04eff2bf0cff6`. Project baseline: `itwebnet/strapi-plugin-commerce` commit `a689cad880518be3a0dda1500ac6dc1689de72f2`.
