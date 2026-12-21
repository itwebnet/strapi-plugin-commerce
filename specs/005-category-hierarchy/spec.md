# Feature Specification: Category Hierarchy

**Feature Branch**: `005-category-hierarchy`

**Created**: 2026-12-22

**Status**: Draft — SPECIFY only

**Input**: Owner-approved purpose and boundaries from [Issue #7](https://github.com/itwebnet/strapi-plugin-commerce/issues/7): provide universal multi-level categories for headless commerce, let administrators manage nesting and order, prevent cycles, and let external applications retrieve category hierarchy and category products to build category pages dynamically. Preserve category attributes, media, commercial data, relationships, flat-category compatibility, and contracts from Features 001–004. Do not modify ABS. Slug, descriptions, SEO, attribute inheritance, CMS pages, menus, frontend styling, checkout, payments, release, and deployment are out of scope.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Organize categories into a hierarchy (Priority: P1)

As a catalog administrator, I can create root and nested categories, arrange their nesting and order, and keep the category structure valid. This lets a store organize products for its own domain without changing the plugin for each catalog.

**Why this priority**: A valid, manageable hierarchy is the foundation for both category administration and consumer navigation.

**Independent Test**: Using synthetic categories, create roots and descendants, save and reopen the structure, and verify that the intended parent-child relationships and sibling order are retained and that a cyclic change is rejected.

**Acceptance Scenarios**:

1. **Given** an authorized administrator and existing flat categories, **When** the administrator saves a category as a child of another category, **Then** the saved hierarchy contains that parent-child relationship and existing category data remains intact.
2. **Given** a category hierarchy, **When** the administrator creates root and nested categories and arranges siblings, **Then** the saved structure presents the configured nesting and order.
3. **Given** a proposed parent change that would make a category its own ancestor, **When** the administrator attempts to save it, **Then** the change is rejected and the previously valid hierarchy remains unchanged.
4. **Given** an administrator without permission for the relevant category operation, **When** they attempt to create or change hierarchy, **Then** the operation is denied without changing category data or relationships.

---

### User Story 2 - Build category pages from public catalog data (Priority: P1)

As an external application consuming the Commerce API, I can retrieve public category hierarchy and category products so that I can build category pages dynamically. A parent category page can show its child categories, and a terminal category page can show its products.

**Why this priority**: Public category data is the direct path from administrator-managed organization to useful headless navigation and product discovery.

**Independent Test**: With a synthetic multi-level catalog containing public and non-public categories and products, retrieve category hierarchy and products through the documented public read interface; verify the consumer can render parent and terminal category content without exposing ineligible data.

**Acceptance Scenarios**:

1. **Given** a public category with public child categories, **When** an external application retrieves the applicable public hierarchy, **Then** it can identify the category's child categories in their applicable order.
2. **Given** a public terminal category with public products, **When** an external application retrieves that category's products, **Then** it receives those products with the existing product, variant, commercial, attribute, and media data required by Features 001–004.
3. **Given** a category with child categories and products, **When** an external application retrieves category information, **Then** the response supports the parent-page scenario of showing child categories; whether products are also returned for that category remains subject to the open question on intermediate-category product placement.
4. **Given** draft or otherwise non-public category/product data, **When** an external application reads hierarchy or category products, **Then** it does not receive protected data, and existing publication and non-disclosure contracts remain in force.
5. **Given** an unknown or publicly unavailable category, **When** an external application requests its hierarchy or products, **Then** the response indicates unavailability without disclosing protected category data.

---

### User Story 3 - Preserve existing catalog behavior (Priority: P2)

As an existing plugin user, I can continue using flat categories and existing catalog records while hierarchy is introduced. Existing category attributes, media, product ownership, commercial data, and public contracts remain usable.

**Why this priority**: Hierarchy must extend the catalog without breaking stores and consumers already using Features 001–004.

**Independent Test**: Use synthetic pre-existing flat-category records and exercise established category, product, collection, and media reads and administration flows after adding hierarchy relationships; compare all unaffected data and contract behavior.

**Acceptance Scenarios**:

1. **Given** existing categories without parent relationships, **When** the hierarchy capability is available, **Then** those categories remain valid root categories and their existing data remains available according to current contracts.
2. **Given** a category with existing attributes and media and products with existing commercial data and relationships, **When** hierarchy is added or changed, **Then** those values and relationships remain unchanged unless an explicitly specified category move changes an applicable relationship.
3. **Given** an existing public catalog consumer, **When** it uses established Features 001–004 contracts, **Then** hierarchy does not silently change existing response fields or behavior; any additive hierarchy capability is documented.

### Edge Cases

- An administrator attempts to create a self-parent relationship or make a category a descendant of itself; the hierarchy change is rejected without partial updates.
- A category is moved between parents while it has descendants, products, or existing attribute definitions; the impact and valid outcome are unresolved and must be clarified before implementation.
- A category has no parent, no children, no products, or a mixture of children and products; public behavior must follow the resolved hierarchy and product-placement rules.
- A parent or descendant is draft, published, unpublished, or republished while related entries have different publication states; visibility behavior is unresolved and must be clarified.
- A parent category is deleted while descendants or products remain; deletion and reassignment behavior is unresolved and must be clarified.
- A consumer requests hierarchy or category products for an unknown, draft, unpublished, or otherwise unavailable category; no protected data is disclosed.
- Existing flat categories, including records with attributes and media, are read or edited after hierarchy becomes available; existing values and established contracts remain intact.
- The requested category structure is deeper than any eventual supported depth; the depth limit remains unresolved and must be clarified before implementation.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Authorized administrators MUST be able to manage root categories and nested child categories for a universal commerce catalog.
- **FR-002**: The category structure MUST support multiple levels of nesting. The maximum supported depth is an open decision and MUST be resolved before planning.
- **FR-003**: A category MUST NOT be related to itself as parent, directly or indirectly. A change that would create a cycle MUST be rejected without applying a partial hierarchy change.
- **FR-004**: Authorized administrators MUST be able to arrange the order of categories in the hierarchy. The meaning and scope of order (including sibling ordering and any ordering across retrieval contexts) are open decisions and MUST be resolved before planning.
- **FR-005**: External applications MUST be able to retrieve public category hierarchy through a documented, read-only Commerce API capability.
- **FR-006**: External applications MUST be able to retrieve products associated with a public category through a documented, read-only Commerce API capability.
- **FR-007**: Category-page consumers MUST be able to use returned category information to show child categories on a parent category page and products on a terminal category page. The handling of products assigned to intermediate categories is an open decision and MUST be resolved before planning.
- **FR-008**: Category hierarchy MUST preserve the existing category attributes, media, commercial data, and product/category relationships defined by Features 001–004, except for relationship changes explicitly approved and specified for category moves.
- **FR-009**: Existing categories without a parent MUST remain valid as root categories, and existing flat category records MUST remain compatible with the established catalog behavior.
- **FR-010**: Hierarchy administration and public reads MUST preserve established role-based access control, publication boundaries, public data eligibility, and non-disclosure requirements from Features 001–004.
- **FR-011**: Public hierarchy and category-product reads MUST exclude data that is not eligible for public reading under the applicable existing catalog contracts and the publication rules resolved for category ancestors and descendants.
- **FR-012**: Existing public category, product, collection, media, attribute, and commercial contracts from Features 001–004 MUST remain compatible. Any new public hierarchy information MUST be documented without silently changing existing contract behavior.
- **FR-013**: The plugin MUST NOT require category-specific application code or a specific consuming frontend for an administrator to manage the hierarchy or for a consumer to obtain category data.
- **FR-014**: This feature MUST NOT add slugs, descriptions, SEO behavior, inherited attributes, CMS pages, website menus, frontend presentation or styling, changes to ABS, checkout, payments, release, or deployment.
- **FR-015**: The permitted parent count for a category is unresolved and MUST be clarified before planning; no multiple-parent or single-parent policy is selected by this specification.
- **FR-016**: Category move semantics, including effects on descendants, products, attributes, and publication state, MUST be clarified before planning.
- **FR-017**: Deleting a parent category with descendants or associated products MUST follow a policy clarified before planning; this specification does not select cascading deletion, reassignment, or rejection.
- **FR-018**: Public visibility of descendants when an ancestor is draft or unpublished, and the effects of unpublishing or republishing a parent, MUST be clarified before planning.
- **FR-019**: Public retrieval semantics for full or partial hierarchy, an individual category, and a category's products MUST be clarified before planning, including behavior for unknown and unavailable categories.

### Key Entities *(include if feature involves data)*

- **Category**: A catalog grouping with existing category attributes and media, optionally related to a parent category and to child categories; product association remains subject to the existing catalog contract and the open product-placement decisions.
- **Category hierarchy**: The parent-child organization and order of catalog categories, constrained to contain no cycles.
- **Product**: The existing catalog product and its established category relationship, variants, attributes, media, and commercial data.
- **Public category view**: The category information and eligible related hierarchy or products an external application may retrieve under the established public access and publication boundaries.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a synthetic catalog, an administrator can create and retrieve root categories, at least one nested level, and at least two sibling categories at one level; any additional supported depth follows the final approved maximum.
- **SC-002**: Every tested direct or indirect cycle-forming category change is rejected, with the pre-existing hierarchy unchanged.
- **SC-003**: For every tested public parent category, a consumer can identify its eligible child categories; for every tested public terminal category, a consumer can retrieve its eligible products and their established Features 001–004 data.
- **SC-004**: Across tested hierarchy changes and reads, all existing category attributes and media, product relationships, variants, and commercial values remain unchanged except for explicitly approved relationship changes.
- **SC-005**: All tested anonymous and unauthorized administrative hierarchy operations are denied without changing category data or relationships.
- **SC-006**: Across tested public hierarchy and product reads, no draft, unpublished, or otherwise ineligible category or product data is exposed under the final approved publication rules.
- **SC-007**: Existing flat categories and consumers of established Features 001–004 public contracts continue to use their existing behavior in all applicable compatibility scenarios.

## Assumptions

- Features 001–004 are the source of truth for existing category, product, variant, attribute, media, commercial, RBAC, publication, and public-read contracts.
- Existing categories without a parent are treated as root categories unless the Owner decides otherwise during CLARIFY; this preserves the current flat-category model.
- Consumers build category pages in their own application using Commerce API data. This feature does not create CMS pages, menus, or frontend presentation.
- The exact depth limit, parent cardinality, intermediate-category product behavior, move and deletion rules, ordering semantics, publication propagation, and public retrieval semantics are deliberately not assumed; they are open decisions for CLARIFY.
- Release Gate Issue #4 remains open. This feature does not claim that its deferred validation has passed or authorize release or deployment.

## Open Questions for CLARIFY

1. What maximum depth, if any, is supported, and may a category have one parent, multiple parents, or a configurable number of parents?
2. Can intermediate categories contain products? What happens to descendants, products, existing attribute definitions, and publication state when a category is moved?
3. What exactly does category order govern: siblings only, returned hierarchy, products, or another view? Is ordering required to be stable when items are inserted, moved, or removed?
4. When a parent category is deleted, should deletion be rejected, require reassignment, or affect descendants/products in another explicitly chosen way?
5. How do Draft & Publish and public visibility work for descendants when ancestors are draft or unpublished? What should parent unpublish and republish do to descendants and their products?
6. Which public reads are required: full tree, subtree, one category, or category products; what depth/pagination boundaries apply; and how should empty, unknown, and unavailable categories be represented?

## Constraints and Boundaries

- Universal Commerce, headless first, and direct path first.
- Prefer native Strapi 5 capabilities; SPECIFY does not select or prescribe a technical implementation.
- Preserve existing category attributes, media, commercial data, relationships, RBAC, publication boundaries, and Features 001–004 contracts.
- Do not copy ABS architecture automatically or modify ABS.
- No slug, description, SEO, attribute inheritance, CMS pages, menus, frontend styling, checkout, payments, release, or deployment.
- SPECIFY validation is limited to static document and Git checks. No application code changes, tests, DEV, database, or container operations.
- Stop after SPECIFY delivery for independent Architect review and Owner approval. Do not proceed to CLARIFY, PLAN, TASKS, IMPLEMENT, or VALIDATE.
