# Feature Specification: Product Collections

**Feature Branch**: `003-product-collections`

**Created**: 2026-12-21

**Status**: Draft

**Input**: User-approved purpose and boundaries from Issue #5: add reusable, manually curated product collections, selectable while editing a product in the standard Strapi Content Manager. A product can belong to multiple collections without duplicating the product, its variants, SKU, price, or stock. Collections are independent of the product's single owning category and of website navigation. External applications consume collections and their products through a documented headless catalog API. Preserve Features 001–002 contracts; do not modify ABS. Menus, site pages, automatic collections, brands, promotions, orders, cart, checkout, payments, shipping, deployment, and publication are outside scope. Release gate Issue #4 remains open.

## Open Decisions for CLARIFY

- **Collection identity and name**: [NEEDS CLARIFICATION: What identifies a collection, what human-readable name is required, and which naming/uniqueness rules apply?]
- **Lifecycle and membership behavior**: [NEEDS CLARIFICATION: How do collection and membership draft/publication states affect visibility; what exact add/remove workflow is required when editing a product; and what should happen for empty collections, collection removal, and deletion?]
- **Ordering and public retrieval**: [NEEDS CLARIFICATION: Is product order within a collection meaningful and, if so, how is it controlled; and which public listing, detail, filtering, and pagination scenarios must the API support?]

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Curate product collections (Priority: P1)

As a catalog administrator, I can create and manage reusable collections and select one or more collections while editing a product in the standard Strapi Content Manager. This lets me reuse the same catalog product in several assortments without copying its catalog or commercial data.

**Why this priority**: Manual curation in the existing product workflow is the primary purpose of the feature.

**Independent Test**: Using synthetic catalog data, create collections, assign one product to multiple collections in the product editing workflow, and verify that the product remains one catalog record with its existing category, variants, SKUs, prices, and stock.

**Acceptance Scenarios**:

1. **Given** an authorized administrator editing a product, **When** they select multiple collections and save, **Then** the product is associated with each selected collection and remains assigned to its existing single owning category.
2. **Given** a product belongs to multiple collections, **When** an administrator reads or edits the product, **Then** its variants and commercial data remain attached to that one product and are not duplicated by collection membership.
3. **Given** a product in one or more collections, **When** an authorized administrator changes its collection membership, **Then** other product data and memberships not changed by that operation remain intact.
4. **Given** an administrator without the applicable permission, **When** they attempt to create, change, or remove a collection or its product memberships, **Then** the operation is denied and catalog state remains unchanged.

---

### User Story 2 - Discover collections and their products (Priority: P2)

As an external application, I can retrieve public collection information and the products belonging to a collection through the documented headless catalog API. This lets a consuming application present reusable assortments while keeping navigation and site-page behavior in that application.

**Why this priority**: Collections provide value to external applications only when their curated products can be consumed without coupling Commerce to a storefront or menu system.

**Independent Test**: With synthetic collections and products, use the documented public read interface to retrieve collection data and associated products, and verify that no draft or otherwise non-public data is exposed.

**Acceptance Scenarios**:

1. **Given** a collection and products eligible for public reading, **When** an external application uses the documented collection read interface, **Then** it receives the applicable collection and product data according to the agreed public retrieval rules.
2. **Given** collection-related data that is not eligible for public reading, **When** an external application requests collections or their products, **Then** the response does not expose that non-public data.
3. **Given** a product belongs to more than one publicly readable collection, **When** an external application reads each collection, **Then** the same catalog product can appear in both without presenting it as a different product or duplicating its variants, SKUs, prices, or stock.
4. **Given** an unknown or unavailable public collection, **When** an external application requests it, **Then** the interface communicates that no matching public collection is available without disclosing administrative data.

### Edge Cases

- A product has no collection memberships, or an administrator removes its last membership; the product's category and catalog lifecycle remain governed by Features 001–002.
- A collection contains no products, or its last product is removed; public visibility and retrieval behavior remain subject to the unresolved collection lifecycle decision.
- A product's owning category or its collection membership changes; collection membership MUST NOT replace or multiply the single owning category.
- A product is in several collections while one of its variants has a particular SKU, price, currency, and stock; collection reads MUST refer to the same product and variant data.
- A product or collection has draft and published data; public exposure follows Feature 001 product visibility and the collection lifecycle decision to be resolved in CLARIFY.
- An unauthorized user attempts to change membership or collection details; no protected data is disclosed and no state is changed.
- A public request addresses an unknown collection or asks for products not eligible for public reading; no private data is disclosed.
- Two products or collections have names or identifiers that may conflict; uniqueness and conflict behavior remain subject to the identity decision to be resolved in CLARIFY.
- A collection has an intended product order or is reordered; whether order exists and how it is controlled remain subject to the ordering decision to be resolved in CLARIFY.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Authorized administrators MUST be able to manage product collections for manual product curation in the standard Strapi administration experience.
- **FR-002**: While editing a product in the standard Strapi Content Manager, an authorized administrator MUST be able to select the collections to which that product belongs.
- **FR-003**: A product MUST be able to belong to more than one collection without duplicating the product, its variants, SKU, price, currency, or stock.
- **FR-004**: Collection membership MUST be independent of the product's single owning category and MUST NOT alter the existing category, product, or variant relationships defined by Features 001–002.
- **FR-005**: Administrators MUST be able to change a product's collection membership without unintentionally changing the product's other catalog data or unaffected memberships.
- **FR-006**: Collection and membership operations MUST preserve the existing authorization, data-integrity, draft/publication, product/variant, and commercial-data contracts of Features 001–002, as applicable to the clarified collection lifecycle.
- **FR-007**: External applications MUST be able to consume collections and their products using a documented, read-only headless catalog interface. Public lookup and listing behavior, including product selection, pagination, and unknown or unavailable collection responses, MUST follow the public retrieval decision recorded during CLARIFY.
- **FR-008**: Public collection reads MUST NOT expose products or collection data that are not eligible for public reading under the established catalog visibility rules and the clarified collection lifecycle.
- **FR-009**: Collection membership MUST refer to existing catalog products; collection handling MUST NOT create copies of products, variants, SKUs, prices, or inventory.
- **FR-010**: Website menus, navigation trees, site pages, storefront-specific behavior, and changes to any consuming application MUST remain outside this feature.
- **FR-011**: Automatically populated or rule-based collections, brand management, promotions or discount pricing, orders, cart, checkout, payments, shipping, deployment, and package publication MUST remain outside this feature.
- **FR-012**: The collection's stable identity, required naming information, and uniqueness rules MUST follow the identity and naming decision recorded during CLARIFY.
- **FR-013**: Collection and membership draft/publication behavior, empty-collection behavior, and collection removal or deletion behavior MUST follow the lifecycle decision recorded during CLARIFY and preserve established data-integrity contracts.
- **FR-014**: Whether collection product order is supported, how an administrator controls it, and its public meaning MUST follow the ordering decision recorded during CLARIFY.
- **FR-015**: The public collection API MUST preserve established public catalog behavior for categories, products, variants, and commercial data. It MUST NOT change the established single-category product model or existing product read contracts except for the explicitly approved additive collection capability.
- **FR-016**: This feature MUST NOT modify ABS or its data, configuration, or integrations.

### Key Entities *(include if feature involves data)*

- **Product collection**: A manually curated, reusable assortment of catalog products, independent of category classification and website navigation. Its identity, naming, and lifecycle details require CLARIFY.
- **Collection membership**: The association that records that a product belongs to a collection. It refers to the existing product and does not duplicate product, variant, or commercial data. Membership management details require CLARIFY.
- **Product**: The existing catalog product, retaining one owning category and its established variant relationships and commercial data.
- **Variant**: The existing product variant, retaining its SKU, price, currency, and stock under Features 001–002.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a synthetic catalog, an administrator can save one product as a member of at least two collections using the standard product editing experience while retaining one product record and its original category, variants, SKUs, prices, currencies, and stock.
- **SC-002**: For every tested membership change, the intended collections reflect the saved membership and all unchanged product data and memberships remain intact.
- **SC-003**: An external application can use the documented public interface to retrieve collection information and associated eligible products according to the public scenarios approved during CLARIFY, without exposing non-public collection or product data.
- **SC-004**: Across tested collection reads, the same product in multiple collections retains one catalog identity and the same existing variant and commercial information.
- **SC-005**: All tested unauthorized collection and membership operations are denied without changing catalog state or disclosing protected data.
- **SC-006**: Tested collection lifecycle, empty-state, deletion, and ordering behavior meets the requirements recorded after CLARIFY while preserving Features 001–002 contracts.

## Assumptions

- Feature 001 is the accepted baseline for categories, products, variants, public catalog reads, permissions, commercial data, and publication behavior. Feature 002 is the accepted development baseline for standard Content Manager attribute editing and preservation of those contracts.
- Administrators curate collection membership manually; automated membership rules are out of scope.
- A collection is a separate catalog concept and does not own products or replace a product's one owning category.
- Standard Strapi administration is the required administrator experience; collection assignment is available during product editing.
- Public use of collections is headless and documented. Site menus, pages, storefront presentation, and consuming applications are outside this feature.
- Examples and later validation use synthetic data only. ABS is not changed.
- Issue #4 remains an open release gate; this specification does not treat its pending validation as passed or authorize release or deployment.
