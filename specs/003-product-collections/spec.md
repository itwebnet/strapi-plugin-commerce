# Feature Specification: Product Collections

**Feature Branch**: `003-product-collections`

**Created**: 2026-12-21

**Status**: Approved for IMPLEMENT

**Input**: User-approved purpose and boundaries from Issue #5: add reusable, manually curated product collections, selectable while editing a product in the standard Strapi Content Manager. A product can belong to multiple collections without duplicating the product, its variants, SKU, price, or stock. Collections are independent of the product's single owning category and of website navigation. External applications consume collections and their products through a documented headless catalog API. Preserve Features 001–002 contracts; do not modify ABS. Menus, site pages, automatic collections, brands, promotions, orders, cart, checkout, payments, shipping, deployment, and publication are outside scope. Release gate Issue #4 remains open.

## Clarifications

### Session 2026-12-21

- Q: What should identify a collection, and what naming rules should apply? → A: Use a stable system-generated ID as identity and require a non-empty display name; duplicate names are allowed.
- Q: How should an administrator change a product’s collection memberships? → A: In the product form, select the full membership set; adding or clearing selections adds or removes only those memberships when the product is saved.
- Q: How should collection publication affect public visibility of a collection and its products? → A: Collections follow explicit Draft & Publish; a collection is publicly readable only when published, and its response includes only products that are public under Feature 001.
- Q: What should happen when a collection is empty or deleted? → A: Empty collections are allowed; deleting a collection removes only its membership links and never deletes products.
- Q: Should administrators control product order within a collection? → A: No manual ordering; return eligible products in a deterministic order by stable product identity.
- Q: How should external applications list collections and retrieve their products? → A: Provide a paginated published-collection list and collection detail by stable ID with paginated eligible products; leave existing product list and detail behavior unchanged.
- Q: When do saved product membership changes affect public collection results? → A: Save changes only the product draft; public collection reads use the published product's membership state. Publishing the product applies its saved membership changes publicly. Explicit collection deletion removes its links from both states.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Curate product collections (Priority: P1)

As a catalog administrator, I can create and manage reusable collections and select one or more collections while editing a product in the standard Strapi Content Manager. This lets me reuse the same catalog product in several assortments without copying its catalog or commercial data.

**Why this priority**: Manual curation in the existing product workflow is the primary purpose of the feature.

**Independent Test**: Using synthetic catalog data, create collections, assign one product to multiple collections in the product editing workflow, and verify that the product remains one catalog record with its existing category, variants, SKUs, prices, and stock.

**Acceptance Scenarios**:

1. **Given** an authorized administrator editing a product, **When** they select the full set of desired collections and save, **Then** the product is associated with those collections and remains assigned to its existing single owning category.
2. **Given** a product belongs to multiple collections, **When** an administrator reads or edits the product, **Then** its variants and commercial data remain attached to that one product and are not duplicated by collection membership.
3. **Given** a product in one or more collections, **When** an authorized administrator adds or clears collection selections and saves the product, **Then** only the selected membership changes are applied and other product data remains intact.
4. **Given** an administrator without the applicable permission, **When** they attempt to create, change, or remove a collection or its product memberships, **Then** the operation is denied and catalog state remains unchanged.
5. **Given** a published product in published collections, **When** an authorized administrator saves different memberships in its draft, **Then** public collection results retain the previously published memberships until the product is republished; after successful publication they reflect the newly published memberships.

---

### User Story 2 - Discover collections and their products (Priority: P2)

As an external application, I can retrieve public collection information and the products belonging to a collection through the documented headless catalog API. This lets a consuming application present reusable assortments while keeping navigation and site-page behavior in that application.

**Why this priority**: Collections provide value to external applications only when their curated products can be consumed without coupling Commerce to a storefront or menu system.

**Independent Test**: With synthetic collections and products, use the documented public read interface to retrieve collection data and associated products, and verify that no draft or otherwise non-public data is exposed.

**Acceptance Scenarios**:

1. **Given** published collections and products eligible for public reading under Feature 001, **When** an external application lists collections or requests a collection by stable ID, **Then** it receives a paginated collection list or collection detail with paginated eligible products.
2. **Given** collection-related data that is not eligible for public reading, **When** an external application requests collections or their products, **Then** the response does not expose that non-public data.
3. **Given** a product belongs to more than one publicly readable collection, **When** an external application reads each collection, **Then** the same catalog product can appear in both without presenting it as a different product or duplicating its variants, SKUs, prices, or stock.
4. **Given** an unknown or unpublished collection, **When** an external application requests it by stable ID, **Then** the interface returns the same generic unavailable response without disclosing whether a draft collection exists.
5. **Given** a published collection with no publicly eligible products, **When** an external application reads it, **Then** the collection remains readable with an empty product result.

### Edge Cases

- A product has no collection memberships, or an administrator clears all collection selections; the product's category and catalog lifecycle remain governed by Features 001–002.
- A published collection contains no publicly eligible products, or its last membership is removed; the collection remains publicly readable with an empty product result.
- An administrator deletes a collection with memberships; its membership links are removed and the products and their other collection memberships remain unchanged.
- A product's owning category or its collection membership changes; collection membership MUST NOT replace or multiply the single owning category.
- A product is in several collections while one of its variants has a particular SKU, price, currency, and stock; collection reads MUST refer to the same product and variant data.
- A collection is a draft or is unpublished; it is not publicly readable. A product in a published collection is included only while it meets Feature 001 public visibility rules and its published membership includes that collection. Draft-only additions and removals do not affect public results.
- An unauthorized user attempts to change membership or collection details; no protected data is disclosed and no state is changed.
- A public request addresses an unknown or unpublished collection or asks for products not eligible for public reading; no private data is disclosed, and unknown and unpublished collections receive the same generic unavailable response.
- Collections may share the same display name; external and administrative references use the stable collection identity to distinguish them.
- Products in a collection are returned in deterministic stable product identity order; administrators do not configure collection-specific ordering.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Authorized administrators MUST be able to manage product collections for manual product curation in the standard Strapi administration experience.
- **FR-002**: While editing a product in the standard Strapi Content Manager, an authorized administrator MUST be able to select the full set of collections to which that product belongs; saving MUST add and remove only the memberships represented by that selection.
- **FR-003**: A product MUST be able to belong to more than one collection without duplicating the product, its variants, SKU, price, currency, or stock.
- **FR-004**: Collection membership MUST be independent of the product's single owning category and MUST NOT alter the existing category, product, or variant relationships defined by Features 001–002.
- **FR-005**: Saving a product's full collection selection MUST add newly selected memberships and remove cleared memberships in its draft without unintentionally changing the product's other catalog data. Public membership MUST remain unchanged until successful product publication.
- **FR-006**: Collection and membership operations MUST preserve the existing authorization, data-integrity, product/variant, and commercial-data contracts of Features 001–002. Collections MUST remain private drafts until explicit publication by an authorized administrator; unpublishing a collection MUST hide it from public collection reads without changing the publication state of its products.
- **FR-007**: External applications MUST be able to list published collections through a documented, read-only, paginated headless interface and retrieve a collection by stable ID with its eligible products in paginated form. Unknown and unpublished collection requests MUST return the same generic unavailable response. Existing public product listing and detail behavior MUST remain unchanged.
- **FR-008**: Public collection reads MUST include only published collections and products eligible for public reading under Feature 001 whose published product membership includes the collection. Unpublished product membership changes MUST NOT affect public reads. Unpublishing a product MUST remove it from public collection results; unpublishing a collection MUST hide that collection without unpublishing its products.
- **FR-009**: Collection membership MUST refer to existing catalog products; collection handling MUST NOT create copies of products, variants, SKUs, prices, or inventory.
- **FR-010**: Website menus, navigation trees, site pages, storefront-specific behavior, and changes to any consuming application MUST remain outside this feature.
- **FR-011**: Automatically populated or rule-based collections, brand management, promotions or discount pricing, orders, cart, checkout, payments, shipping, deployment, and package publication MUST remain outside this feature.
- **FR-012**: Each collection MUST have a stable system-generated identity and a required, non-empty human-readable name. Display names MUST NOT be required to be unique; collection references MUST use the stable identity.
- **FR-013**: Empty collections MUST be allowed. A published empty collection MUST remain publicly readable with an empty product result. Deleting a collection MUST remove its membership links from both draft and published product states without deleting or changing the products or their other collection memberships.
- **FR-014**: Collection products MUST be returned in deterministic order by stable product identity. Administrators MUST NOT need to configure a separate collection-specific product order.
- **FR-015**: The public collection API MUST preserve established public catalog behavior for categories, products, variants, and commercial data. It MUST NOT change the established single-category product model or existing product read contracts except for the explicitly approved additive collection capability.
- **FR-016**: This feature MUST NOT modify ABS or its data, configuration, or integrations.

### Key Entities *(include if feature involves data)*

- **Product collection**: A manually curated, reusable assortment of catalog products, independent of category classification and website navigation. It has a stable system-generated identity, a required non-empty display name (which may repeat), and an explicit draft/published state.
- **Collection membership**: The association that records that a product belongs to a collection. Administrators select the product's full membership set in its edit form; saving adds or removes only memberships represented by that selection. It refers to the existing product and does not duplicate product, variant, or commercial data.
- **Product**: The existing catalog product, retaining one owning category and its established variant relationships and commercial data.
- **Variant**: The existing product variant, retaining its SKU, price, currency, and stock under Features 001–002.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a synthetic catalog, an administrator can save one product as a member of at least two collections using the standard product editing experience while retaining one product record and its original category, variants, SKUs, prices, currencies, and stock.
- **SC-002**: For every tested membership change, the intended collections reflect the saved membership and all unchanged product data and memberships remain intact.
- **SC-003**: An external application can retrieve a paginated list of published collections and a collection by stable identity with paginated eligible products, while unknown and unpublished collections receive the same generic unavailable response.
- **SC-004**: Across tested collection reads, the same product in multiple collections retains one catalog identity and the same existing variant and commercial information.
- **SC-005**: All tested unauthorized collection and membership operations are denied without changing catalog state or disclosing protected data.
- **SC-006**: Every tested published empty collection remains readable with an empty product result; deleting a populated collection removes its memberships while leaving products and their other memberships unchanged.
- **SC-007**: Repeated reads of the same collection with unchanged eligible products return those products in the same deterministic stable-identity order.
- **SC-008**: All tested drafts and unpublished collections remain unavailable publicly; published collections expose only products meeting Feature 001 public visibility rules, and unpublishing a collection does not change the publication state of its products.
- **SC-009**: Saving draft-only membership additions or removals on a published product leaves public collection results unchanged, while successful product publication makes the new membership set publicly effective for eligible products.

## Assumptions

- Feature 001 is the accepted baseline for categories, products, variants, public catalog reads, permissions, commercial data, and publication behavior. Feature 002 is the accepted development baseline for standard Content Manager attribute editing and preservation of those contracts.
- Administrators curate collection membership manually; automated membership rules are out of scope.
- A collection is a separate catalog concept and does not own products or replace a product's one owning category.
- Standard Strapi administration is the required administrator experience; collection assignment is available during product editing.
- Public use of collections is headless and documented. Site menus, pages, storefront presentation, and consuming applications are outside this feature.
- Examples and later validation use synthetic data only. ABS is not changed.
- Issue #4 remains an open release gate; this specification does not treat its pending validation as passed or authorize release or deployment.
