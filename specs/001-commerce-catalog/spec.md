# Feature Specification: Universal Commerce Catalog

**Feature Branch**: `001-commerce-catalog`

**Created**: 2026-12-20

**Status**: Draft

**Input**: User description: "Specify the first independently working universal commerce catalog module for the Strapi Commerce Plugin. Support installation in clean Strapi 5, category and product management, product variants with unique SKUs, configurable category/product/variant attributes, prices, currencies, inventory, a public catalog API, commercial data validation, and separation of public reading from administrative operations. The value is that an administrator can create two fundamentally different product categories without code changes and an external application can receive correct product, variant, price, and availability data. Exclude cart, checkout, orders, payments, Stripe, taxes, shipping, a full storefront, npm publication, and deployment. Use only synthetic data and do not disclose private project materials."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Set up a varied catalog (Priority: P1)

As a store administrator, I can install the plugin into a clean Strapi 5 application and create two fundamentally different product categories with their own category attributes, without changing application code. This gives the store a usable catalog foundation across different kinds of goods.

**Why this priority**: The agreed value depends on demonstrating that one catalog can describe materially different categories without custom code.

**Independent Test**: In a clean Strapi 5 application, an administrator creates two synthetic categories with different attribute needs and confirms both can be managed as catalog categories.

**Acceptance Scenarios**:

1. **Given** a clean Strapi 5 application, **When** the plugin is installed and made available to an administrator, **Then** the administrator can manage catalog categories and products.
2. **Given** an administrator with no existing catalog, **When** they create two categories with distinct synthetic category attributes, **Then** both categories can be saved and managed without application code changes.

---

### User Story 2 - Describe products, variants, and commercial data (Priority: P2)

As a store administrator, I can define category-specific product attributes, create products and their variants, assign configurable attributes to products and variants, and record prices, currencies, and stock. The catalog can represent different product types while keeping commercial data usable and internally consistent.

**Why this priority**: Categories alone do not provide the product, variant, and commercial information that an external application needs.

**Independent Test**: Create synthetic products in both categories, including products with multiple variants, and verify valid attributes, distinct SKUs, prices, currencies, and stock can be recorded and retrieved by an administrator.

**Acceptance Scenarios**:

1. **Given** two categories with different attribute needs, **When** an administrator creates products and variants for each, **Then** category-, product-, and variant-level attributes can be recorded and products can have one or more variants.
2. **Given** a product variant, **When** the administrator assigns its SKU, price, currency, and stock, **Then** the data is accepted when valid and retained with that variant.
3. **Given** a catalog entry with invalid submitted commercial data, **When** an administrator attempts to save it, **Then** the change is rejected with a clear explanation and existing values remain unchanged. An incomplete entry cannot be made publicly available.

---

### User Story 3 - Share reliable catalog data publicly (Priority: P3)

As an external application, I can read publicly available catalog data, including products, variants, prices, currencies, and availability, while administrative changes remain restricted to authorized administrators.

**Why this priority**: Public consumption makes the catalog useful to headless applications, while access separation protects catalog management.

**Independent Test**: Read the synthetic catalog as a public consumer and attempt administrative operations without administrator access; confirm the public data is usable and management operations are denied.

**Acceptance Scenarios**:

1. **Given** valid catalog entries made publicly available by an administrator, **When** an external application reads the catalog, **Then** it receives the applicable product, variant, attribute, price, currency, and availability information.
2. **Given** a catalog entry that is not public or has incomplete or invalid commercial data, **When** an external application reads the public catalog, **Then** the entry and its non-public data are not exposed.
3. **Given** a valid public variant with zero stock, **When** the external application reads the catalog, **Then** it can distinguish that the variant is out of stock rather than currently available, according to the provisional visibility rule below.
4. **Given** a consumer without authorization for an administrative operation, including an authenticated consumer lacking that permission, **When** it attempts to create, change, or delete catalog data, **Then** the operation is denied and catalog data remains unchanged.
5. **Given** public categories and products, **When** an external application requests a catalog listing or a particular public product using the documented read interface, **Then** it receives the applicable catalog data or an unambiguous indication that no matching public item exists.

### Edge Cases

- An administrator assigns a SKU that is already assigned to another variant; the duplicate is rejected and neither variant is silently overwritten.
- A price has no currency, a currency is malformed, a price is negative, or stock is negative; invalid commercial data is rejected with a clear explanation.
- A product has no variants, or a variant has no required commercial data; the catalog applies the configured product rules consistently and does not expose an incomplete offer as valid.
- A category, product, or variant attribute value does not match its configured attribute; the value is rejected rather than silently coerced.
- A product or variant has no stock; public readers must not receive it as available for purchase. Whether a public out-of-stock entry remains visible is tracked as a provisional assumption for CLARIFY.
- A product or variant is not public; accessing it through a listing, detail lookup, or an associated catalog entry must not expose its non-public data.
- Removing a category, product, variant, or attribute that is still referenced must not silently create invalid relationships or lose dependent data.
- A public request asks for an unknown catalog item; the response communicates that no matching public item is available and does not reveal administrative data.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The plugin MUST be installable and usable in a clean Strapi 5 application for the catalog capabilities in this specification, with documented installation and setup instructions.
- **FR-002**: Authorized administrators MUST be able to create, view, update, and remove catalog categories, products, and variants, subject to catalog integrity rules.
- **FR-003**: Administrators MUST be able to configure category-specific characteristics applicable to categories, products, and variants and record values conforming to their definitions, without changing application code.
- **FR-004**: A product MUST be representable with one or more variants, and each variant MUST have an SKU that is unique across the catalog.
- **FR-005**: Administrators MUST be able to record and update an authoritative price, its currency, and stock quantity for each variant.
- **FR-006**: The catalog MUST reject invalid submitted commercial data, including duplicate SKUs, invalid currency identifiers, negative prices, negative stock quantities, and attribute values that violate their definitions, without changing existing valid values. An incomplete offer MUST NOT be made publicly available.
- **FR-007**: Administrators MUST be able to control catalog visibility independently of whether a variant is currently in stock.
- **FR-008**: External applications MUST be able to use a documented, read-only public catalog interface to list public categories and products and retrieve individual public products, including applicable category, product and variant attributes, SKUs, prices, currencies, and availability.
- **FR-009**: Creating, modifying, or deleting catalog data MUST require authorization for the relevant administrative operation; anonymous and authenticated consumers lacking permission MUST be denied, with catalog state unchanged.
- **FR-010**: Public catalog reads MUST exclude incomplete, invalid, and non-public entries and MUST NOT expose their non-public data through related entries. A variant with zero stock MUST NOT be represented as available for purchase.
- **FR-011**: Validation failures MUST identify the invalid data sufficiently for an administrator to correct it, without silently discarding or changing submitted commercial values.
- **FR-012**: The catalog MUST preserve valid category, product, variant, and attribute relationships when entries or definitions are edited or removed. An operation that would leave invalid relationships or values MUST be rejected unless a supported, explicit operation resolves the affected data.
- **FR-013**: The public read interface MUST communicate an empty result or unavailable public item without disclosing non-public administrative data.

### Key Entities *(include if feature involves data)*

- **Category**: A grouping for products with configurable category-specific descriptive attributes.
- **Attribute**: A configured characteristic applicable to a category, product, or variant, with values constrained by its definition.
- **Product**: A catalog item assigned to a category, with descriptive attributes and one or more variants.
- **Variant**: A distinct purchasable form of a product, with its own unique SKU, attributes, price, currency, and stock.
- **Price**: The monetary amount for an offer and the currency in which that amount is stated.
- **Inventory**: The stock quantity associated with a variant and the information used to communicate its availability.
- **Public visibility**: Whether a complete, valid catalog entry may be read by an external application; distinct from the variant's stock availability.
- **Availability**: Whether a valid variant is currently available for purchase based on stock, independently of its public visibility.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Following the documented installation and setup instructions in a clean supported host application, an administrator can make all scoped catalog management capabilities usable without changing application code.
- **SC-002**: An administrator can create and manage at least two categories with different attribute needs and successfully save products in both.
- **SC-003**: For a synthetic catalog containing products in both categories, an external application can retrieve all public products and their applicable variants, prices, currencies, and availability with no missing required commercial fields.
- **SC-004**: Every tested duplicate SKU and invalid price, currency, stock, or configured attribute value is rejected, and valid catalog data remains unchanged by the rejected operation.
- **SC-005**: Across public listing, detail, and related-entry scenarios, no tested incomplete, invalid, or non-public entry is disclosed, and each tested valid, public zero-stock variant is visibly unavailable under the provisional visibility rule (to be ratified or updated in CLARIFY).
- **SC-006**: All tested anonymous and authenticated-but-unauthorized attempts to perform administrative operations are denied without changes to catalog data; authorized actions remain usable.
- **SC-007**: All tested edits or removals that would leave invalid catalog relationships or attribute values are rejected without unintended data loss.

## Assumptions

- Strapi 5 with PostgreSQL is the initial validation platform as established by the Constitution; other platform compatibility will not be claimed without validation.
- Administrators use the standard Strapi administration experience to manage the catalog.
- A product may have one or more variants; a product without any complete, valid variant is not exposed as a complete public product. Incomplete entries may be prepared without publication (provisional draft rule for CLARIFY).
- Each variant has one authoritative price and currency for this first catalog module (provisional pricing rule for CLARIFY); multiple price lists, promotions, and customer-specific pricing are outside the agreed scope.
- Currency values must belong to a documented set of accepted currency identifiers; supported currency and quantity semantics are to be confirmed in CLARIFY. Price and stock values cannot be negative.
- Public visibility is controlled by an administrator and requires complete, valid catalog data. Provisional default: valid public out-of-stock variants remain visible with an explicit unavailable status; unpublished entries are hidden. The Owner will confirm the visibility rule and its treatment of category/product/variant relationships during CLARIFY.
- The Owner will confirm lifecycle and removal behavior for incomplete and referenced entries in CLARIFY; the integrity and non-disclosure requirements are not deferred.
- The catalog uses synthetic data for examples and validation; no private project materials are required.
- Cart, checkout, orders, payments, taxes, shipping, full storefront behavior, npm publication, and deployment remain outside this feature.
