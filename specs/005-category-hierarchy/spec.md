# Feature Specification: Category Hierarchy

**Feature Branch**: `005-category-hierarchy`

**Created**: 2026-12-22

**Status**: Draft — CLARIFY complete, pending review

**Input**: Owner-approved purpose and boundaries from [Issue #7](https://github.com/itwebnet/strapi-plugin-commerce/issues/7): provide universal multi-level categories for headless commerce, let administrators manage nesting and order, prevent cycles, and let external applications retrieve category hierarchy and category products to build category pages dynamically. Preserve category attributes, media, commercial data, relationships, flat-category compatibility, and contracts from Features 001–004. Do not modify ABS. Slug, descriptions, SEO, attribute inheritance, CMS pages, menus, frontend styling, checkout, payments, release, and deployment are out of scope.

## Clarifications

### Session 2026-12-22

- Q: What category structure rules apply to depth, parents, and product placement? → A: There is no artificial maximum depth; each category has at most one parent; products may belong to any category, including categories with children.
- Q: How do category moves and ordering work? → A: Moving a category moves its whole subtree and preserves data and relationships. A published category retains its prior public placement until it is published after the move; publishing then moves the whole subtree without changing descendants' publication statuses. New and moved categories are appended to the destination sibling list. Administrators can manually order siblings, including root categories; category order does not change product order.
- Q: When may a category be deleted? → A: Deletion is rejected while the category has child categories, products, or attribute definitions. Deletion never cascades or automatically transfers those records.
- Q: How do publication transitions affect descendants and products? → A: A draft category may be saved below an unpublished parent, but it can be published only when every ancestor is published. Unpublishing a parent hides its whole subtree and its products from public reads without changing descendants' own publication statuses. Republishing restores visibility only for previously published and still-eligible descendants and products; it does not publish draft changes.
- Q: Which public category reads are required, and how do they preserve existing contracts? → A: Consumers can retrieve the full tree, one category with its immediate children, and the products directly assigned to a category with pagination. Ancestor visibility rules apply to every public read, including collection reads. Existing response formats remain unchanged; hierarchy reads are separate additive capabilities.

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
5. **Given** an administrator moves a category that has descendants, **When** the move is saved, **Then** the entire subtree moves with its existing data and relationships, and the moved category is appended to the destination parent's sibling list.
6. **Given** a category is moved, **When** the administrator manually reorders its siblings, **Then** only the sibling category order changes and product order remains unchanged.

---

### User Story 2 - Build category pages from public catalog data (Priority: P1)

As an external application consuming the Commerce API, I can retrieve public category hierarchy and category products so that I can build category pages dynamically. A parent category page can show its child categories, and a terminal category page can show its products.

**Why this priority**: Public category data is the direct path from administrator-managed organization to useful headless navigation and product discovery.

**Independent Test**: With a synthetic multi-level catalog containing public and non-public categories and products, retrieve category hierarchy and products through the documented public read interface; verify the consumer can render parent and terminal category content without exposing ineligible data.

**Acceptance Scenarios**:

1. **Given** a public category with public child categories, **When** an external application retrieves the applicable public hierarchy, **Then** it can identify the category's child categories in their applicable order.
2. **Given** a public terminal category with public products, **When** an external application retrieves that category's products, **Then** it receives those products with the existing product, variant, commercial, attribute, and media data required by Features 001–004.
3. **Given** a category with child categories and products, **When** an external application retrieves that category and its products, **Then** it can show the immediate child categories and retrieve the products directly assigned to the category, including when that category has children.
4. **Given** draft or otherwise non-public category/product data, **When** an external application reads hierarchy or category products, **Then** it does not receive protected data, and existing publication and non-disclosure contracts remain in force.
5. **Given** an unknown or publicly unavailable category, **When** an external application requests its hierarchy or products, **Then** the response indicates unavailability without disclosing protected category data.
6. **Given** a public category with more directly assigned products than fit on one page, **When** a consumer requests its products, **Then** the consumer can retrieve the eligible products through pagination.
7. **Given** an unpublished ancestor of a category or product, **When** any public category, product, or collection read would otherwise include that descendant or product, **Then** it is omitted while its own publication status remains unchanged.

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
- A category is moved while it has descendants, products, or attribute definitions; the whole subtree moves and its data and relationships are preserved, while the existing category associations remain attached to their records.
- A category has no parent, no children, no products, or both child categories and directly assigned products; each remains a valid structure, and products may be assigned at any level.
- A draft category is beneath an unpublished parent; saving the draft is allowed, but publishing it is rejected until every ancestor is published.
- A parent is unpublished or republished while descendants or products have mixed publication states; effective public visibility changes with the ancestor while each descendant's own state is retained.
- A parent category is deleted while it has any child category, product, or attribute definition; deletion is rejected without cascade or automatic reassignment.
- A published category is moved; its public placement remains unchanged until that category is published after the move, at which point the whole subtree moves without changing descendants' publication states.
- A new or moved category is inserted among siblings; it is appended to the destination sibling list and can then be manually reordered.
- A consumer requests hierarchy or category products for an unknown, draft, unpublished, or otherwise unavailable category; no protected data is disclosed.
- Existing flat categories, including records with attributes and media, are read or edited after hierarchy becomes available; existing values and established contracts remain intact.
- A hierarchy exceeds any depth commonly shown in a consumer interface; category structure itself has no artificial maximum depth, and consumers may retrieve the full tree or one category with its immediate children.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Authorized administrators MUST be able to manage root categories and nested child categories for a universal commerce catalog.
- **FR-002**: The category structure MUST NOT impose an artificial maximum number of parent-child levels.
- **FR-003**: A category MUST NOT be related to itself as parent, directly or indirectly. A change that would create a cycle MUST be rejected without applying a partial hierarchy change.
- **FR-004**: Authorized administrators MUST be able to manually order categories that share a parent, including root categories. A new or moved category MUST be placed at the end of its destination sibling list. Category ordering MUST NOT change product ordering.
- **FR-005**: External applications MUST be able to retrieve public category hierarchy through a documented, read-only Commerce API capability.
- **FR-006**: External applications MUST be able to retrieve products associated with a public category through a documented, read-only Commerce API capability.
- **FR-007**: Category-page consumers MUST be able to show a category's immediate child categories and retrieve products directly assigned to that category, whether or not the category has child categories.
- **FR-008**: Category hierarchy MUST preserve the existing category attributes, media, commercial data, and product/category relationships defined by Features 001–004, except for relationship changes explicitly approved and specified for category moves.
- **FR-009**: Existing categories without a parent MUST remain valid as root categories, and existing flat category records MUST remain compatible with the established catalog behavior.
- **FR-010**: Hierarchy administration and public reads MUST preserve established role-based access control, publication boundaries, public data eligibility, and non-disclosure requirements from Features 001–004.
- **FR-011**: Every public read MUST exclude categories and products whose category or any ancestor is unpublished or otherwise ineligible, including reads of the full tree, an individual category, category products, and product collections.
- **FR-012**: Existing public category, product, collection, media, attribute, and commercial contracts from Features 001–004 MUST remain compatible. Any new public hierarchy information MUST be documented without silently changing existing contract behavior.
- **FR-013**: The plugin MUST NOT require category-specific application code or a specific consuming frontend for an administrator to manage the hierarchy or for a consumer to obtain category data.
- **FR-014**: This feature MUST NOT add slugs, descriptions, SEO behavior, inherited attributes, CMS pages, website menus, frontend presentation or styling, changes to ABS, checkout, payments, release, or deployment.
- **FR-015**: Each category MUST have no more than one parent category. A category without a parent MUST be a root category.
- **FR-016**: Moving a category MUST move its entire subtree and preserve all existing category and product data and relationships. For a published category, its prior public placement MUST remain effective until the moved category is published; publication MUST then apply the move to the whole subtree without changing descendants' publication statuses.
- **FR-017**: Deleting a category MUST be rejected if it has any child categories, associated products, or attribute definitions. Deletion MUST NOT cascade to or automatically reassign those records.
- **FR-018**: A draft category MAY be saved beneath an unpublished parent. Publishing a category MUST require every ancestor in its parent chain to be published. Unpublishing a parent MUST hide its entire subtree and its products from every public read without changing descendants' publication statuses. Republishing a parent MUST restore public visibility only to previously published and otherwise eligible descendants and products and MUST NOT publish draft changes.
- **FR-019**: Public category reads MUST support retrieval of the full category tree and retrieval of one category with its immediate child categories. Public category-product reads MUST return products directly assigned to the requested category with pagination. Ancestor visibility rules MUST apply to all public outputs, including product collections. These capabilities MUST be additive and MUST preserve existing public response formats.

### Key Entities *(include if feature involves data)*

- **Category**: A catalog grouping with existing category attributes and media, with zero or one parent, any number of child categories, and directly assigned products at any level.
- **Category hierarchy**: The parent-child organization and order of catalog categories, constrained to contain no cycles.
- **Product**: The existing catalog product and its established category relationship, variants, attributes, media, and commercial data.
- **Public category view**: The category information and eligible related hierarchy or products an external application may retrieve under the established public access and publication boundaries.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a synthetic catalog, an administrator can create and retrieve category hierarchies with multiple levels and no feature-imposed depth cap, with each category having at most one parent.
- **SC-002**: Every tested direct or indirect cycle-forming category change is rejected, with the pre-existing hierarchy unchanged.
- **SC-003**: For every tested public category, a consumer can retrieve its immediate eligible children and paginated directly assigned eligible products, including products of categories that also have children.
- **SC-004**: Across tested hierarchy changes and reads, all existing category attributes and media, product relationships, variants, and commercial values remain unchanged except for explicitly approved relationship changes.
- **SC-005**: All tested anonymous and unauthorized administrative hierarchy operations are denied without changing category data or relationships.
- **SC-006**: Across tested public tree, category, product, and collection reads, no category or product beneath an unpublished ancestor, or otherwise ineligible, is exposed; unpublishing and republishing ancestors does not change descendants' own publication states or publish draft changes.
- **SC-007**: Existing flat categories and consumers of established Features 001–004 public contracts continue to use their existing behavior in all applicable compatibility scenarios.
- **SC-008**: All tested deletion attempts for categories with child categories, products, or attribute definitions are rejected without cascading deletion or automatic reassignment.
- **SC-009**: All tested new or moved categories are appended to the destination sibling list, can be manually reordered among siblings including roots, and do not change product order.
- **SC-010**: For a tested published category move, public reads retain its prior placement until publication; afterward the whole subtree appears at the new placement with descendant publication states unchanged.

## Assumptions

- Features 001–004 are the source of truth for existing category, product, variant, attribute, media, commercial, RBAC, publication, and public-read contracts.
- Existing categories without a parent are root categories; this preserves the current flat-category model.
- Consumers build category pages in their own application using Commerce API data. This feature does not create CMS pages, menus, or frontend presentation.
- The Owner requested that PLAN evaluate convenient hierarchy administration, including native Content Manager capabilities and ready-made drag-and-drop tree editors, for Strapi 5.67.0 compatibility, Draft & Publish, RBAC, and ongoing maintenance cost. No editor or technical architecture is selected by this specification.
- Release Gate Issue #4 remains open. This feature does not claim that its deferred validation has passed or authorize release or deployment.

## Constraints and Boundaries

- Universal Commerce, headless first, and direct path first.
- Prefer native Strapi 5 capabilities; this specification does not select or prescribe a technical implementation.
- Preserve existing category attributes, media, commercial data, relationships, RBAC, publication boundaries, and Features 001–004 contracts.
- Do not copy ABS architecture automatically or modify ABS.
- No slug, description, SEO, attribute inheritance, CMS pages, menus, frontend styling, checkout, payments, release, or deployment.
- SPECIFY validation is limited to static document and Git checks. No application code changes, tests, DEV, database, or container operations.
- Stop after SPECIFY delivery for independent Architect review and Owner approval. Do not proceed to CLARIFY, PLAN, TASKS, IMPLEMENT, or VALIDATE.
