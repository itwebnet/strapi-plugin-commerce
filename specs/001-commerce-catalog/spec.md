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
3. **Given** a catalog entry with missing or inconsistent required commercial data, **When** an administrator attempts to save it, **Then** the entry is rejected with a clear explanation and is not exposed as valid catalog data.

---

### User Story 3 - Share reliable catalog data publicly (Priority: P3)

As an external application, I can read publicly available catalog data, including products, variants, prices, currencies, and availability, while administrative changes remain restricted to authorized administrators.

**Why this priority**: Public consumption makes the catalog useful to headless applications, while access separation protects catalog management.

**Independent Test**: Read the synthetic catalog as a public consumer and attempt administrative operations without administrator access; confirm the public data is usable and management operations are denied.

**Acceptance Scenarios**:

1. **Given** valid catalog entries made publicly available by an administrator, **When** an external application reads the catalog, **Then** it receives the applicable product, variant, attribute, price, currency, and availability information.
2. **Given** a catalog entry that is not publicly available or has invalid commercial data, **When** an external application reads the catalog, **Then** the entry is not represented as a valid public offer.
3. **Given** a public consumer without administrative access, **When** it attempts to create, change, or delete catalog data, **Then** the operation is denied and catalog data remains unchanged.

### Edge Cases

- An administrator assigns a SKU that is already assigned to another variant; the duplicate is rejected and neither variant is silently overwritten.
- A price has no currency, a currency is malformed, a price is negative, or stock is negative; invalid commercial data is rejected with a clear explanation.
- A product has no variants, or a variant has no required commercial data; the catalog applies the configured product rules consistently and does not expose an incomplete offer as valid.
- A category, product, or variant attribute value does not match its configured attribute; the value is rejected rather than silently coerced.
- A product or variant is unavailable, has no stock, or is not made public; public readers do not receive it as an available offer.
- A public request asks for an unknown catalog item; the response communicates that no matching public item is available and does not reveal administrative data.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The plugin MUST be installable and usable in a clean Strapi 5 application for the catalog capabilities in this specification.
- **FR-002**: Administrators MUST be able to create, view, update, and remove catalog categories and products.
- **FR-003**: Administrators MUST be able to configure attributes for categories, products, and product variants and provide values that conform to those attributes.
- **FR-004**: A product MUST be representable with one or more variants, and each variant MUST have an SKU that is unique across the catalog.
- **FR-005**: Administrators MUST be able to record a price and its currency for a product offer and manage stock for variants.
- **FR-006**: The catalog MUST validate commercial data, including SKU uniqueness, price and currency completeness, and non-negative price and stock values, before accepting an offer as valid.
- **FR-007**: Administrators MUST be able to control whether a catalog entry is publicly available.
- **FR-008**: External applications MUST be able to read publicly available, valid catalog data, including applicable product attributes, variants, prices, currencies, and availability.
- **FR-009**: Public catalog access MUST NOT permit catalog creation, modification, or deletion; those operations MUST require administrative authorization.
- **FR-010**: Invalid or non-public entries MUST NOT be presented by the public catalog as valid available offers.
- **FR-011**: Validation failures MUST identify the invalid data sufficiently for an administrator to correct it, without silently discarding or changing the submitted commercial values.

### Key Entities *(include if feature involves data)*

- **Category**: A grouping for products with configurable category-specific descriptive attributes.
- **Attribute**: A configured characteristic applicable to a category, product, or variant, with values constrained by its definition.
- **Product**: A catalog item assigned to a category, with descriptive attributes and one or more variants.
- **Variant**: A distinct purchasable form of a product, with its own unique SKU, attributes, price, currency, and stock.
- **Price**: The monetary amount for an offer and the currency in which that amount is stated.
- **Inventory**: The stock quantity associated with a variant and the information used to communicate its availability.
- **Public availability**: Whether a valid catalog entry may be read as an offer by an external application.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a clean Strapi 5 application, an administrator can make the catalog usable without changing application code.
- **SC-002**: An administrator can create and manage at least two categories with different attribute needs and successfully save products in both.
- **SC-003**: For a synthetic catalog containing products in both categories, an external application can retrieve all public products and their applicable variants, prices, currencies, and availability with no missing required commercial fields.
- **SC-004**: Every tested duplicate SKU and invalid price, currency, or stock value is rejected, and valid catalog data remains unchanged by the rejected operation.
- **SC-005**: All tested public read operations return only valid, publicly available catalog data, and all tested public attempts to perform administrative operations are denied.

## Assumptions

- The first supported Strapi version is Strapi 5; claims about other Strapi versions or database platforms are outside this specification.
- Administrators use the standard Strapi administration experience to manage the catalog.
- A product may have one or more variants; a product without a valid purchasable variant is not exposed as a valid public offer.
- Each variant has one authoritative price and currency for this first catalog module; multiple price lists, promotions, and customer-specific pricing are outside the agreed scope.
- Currency values use recognizable currency identifiers, and prices and stock quantities cannot be negative.
- Public availability is controlled by an administrator and additionally requires valid commercial data and availability of stock.
- The catalog uses synthetic data for examples and validation; no private project materials are required.
- Cart, checkout, orders, payments, taxes, shipping, full storefront behavior, npm publication, and deployment remain outside this feature.
