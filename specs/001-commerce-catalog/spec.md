# Feature Specification: Universal Commerce Catalog

**Feature Branch**: `001-commerce-catalog`

**Created**: 2026-12-20

**Status**: Draft

**Input**: User description: "Specify the first independently working universal commerce catalog module for the Strapi Commerce Plugin. Support installation in clean Strapi 5, category and product management, product variants with unique SKUs, configurable category/product/variant attributes, prices, currencies, inventory, a public catalog API, commercial data validation, and separation of public reading from administrative operations. The value is that an administrator can create two fundamentally different product categories without code changes and an external application can receive correct product, variant, price, and availability data. Exclude cart, checkout, orders, payments, Stripe, taxes, shipping, a full storefront, npm publication, and deployment. Use only synthetic data and do not disclose private project materials."

## Clarifications

### Session 2026-12-20

- Q: Должна ли у каждого варианта быть одна цена в одной валюте, заданной кодом ISO 4217? → A: Да: одна цена на вариант в валюте ISO 4217; мультивалютные прайс-листы вне первой версии.
- Q: Какие значения остатка должен принимать вариант товара? → A: Только целые неотрицательные количества; весовые и мерные товары вне первой версии.
- Q: Как должны работать черновики, публикация и удаление категорий, товаров и вариантов? → A: Новые записи приватны; публикация явная после проверки; снятие с публикации скрывает запись; удаление, нарушающее связи или целостность данных, отклоняется.
- Q: Когда категория, товар и вариант должны быть видны в публичном каталоге, включая вариант с нулевым остатком? → A: Запись видна только при публикации всей цепочки; товар показывается при наличии публичного варианта; вариант с нулевым остатком виден как недоступный.
- Q: Как должны задаваться и проверяться настраиваемые атрибуты категорий, товаров и вариантов? → A: Атрибуты задаются по категории и уровню с настраиваемыми типом и обязательностью; значения проверяются по определениям, изменения определений, делающие сохранённые значения недопустимыми, отклоняются.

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
4. **Given** a newly created category, product, or variant, **When** an administrator saves it without publishing, **Then** it remains a private draft; explicit publication succeeds only for complete, valid data, including required configured attributes.

---

### User Story 3 - Share reliable catalog data publicly (Priority: P3)

As an external application, I can read publicly available catalog data, including products, variants, prices, currencies, and availability, while administrative changes remain restricted to authorized administrators.

**Why this priority**: Public consumption makes the catalog useful to headless applications, while access separation protects catalog management.

**Independent Test**: Read the synthetic catalog as a public consumer and attempt administrative operations without administrator access; confirm the public data is usable and management operations are denied.

**Acceptance Scenarios**:

1. **Given** valid catalog entries made publicly available by an administrator, **When** an external application reads the catalog, **Then** it receives the applicable product, variant, attribute, price, currency, and availability information.
2. **Given** a catalog entry that is not public or has incomplete or invalid commercial data, **When** an external application reads the public catalog, **Then** the entry and its non-public data are not exposed.
3. **Given** a valid public variant with zero stock, **When** the external application reads the catalog, **Then** it can distinguish that the variant is out of stock rather than currently available, with an explicit unavailable status.
4. **Given** a consumer without authorization for an administrative operation, including an authenticated consumer lacking that permission, **When** it attempts to create, change, or delete catalog data, **Then** the operation is denied and catalog data remains unchanged.
5. **Given** public categories and products, **When** an external application requests a catalog listing or a particular public product using the documented read interface, **Then** it receives the applicable catalog data or an unambiguous indication that no matching public item exists.
6. **Given** a published catalog chain, **When** an administrator unpublishes a category, product, or variant, **Then** the affected entry and its descendants are hidden from public reads, and a product with no remaining public variant is omitted.

### Edge Cases

- An administrator assigns a SKU that is already assigned to another variant; the duplicate is rejected and neither variant is silently overwritten.
- A submitted price has no currency, a currency code is not valid under ISO 4217, a price is negative, or stock is negative or fractional; invalid commercial data is rejected with a clear explanation.
- A product has no publicly visible variants, or a variant lacks required commercial data; the product without a publicly visible variant is omitted and an incomplete offer is never exposed as valid.
- A category, product, or variant attribute value does not match its configured attribute; the value is rejected rather than silently coerced.
- A product or variant has no stock; a public zero-stock variant remains visible with an explicit unavailable status and is never represented as available for purchase.
- A product or variant is not public; accessing it through a listing, detail lookup, or an associated catalog entry must not expose its non-public data.
- Removing a category, product, variant, or attribute that is still referenced must not silently create invalid relationships or lose dependent data.
- A public request asks for an unknown catalog item; the response communicates that no matching public item is available and does not reveal administrative data.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The plugin MUST be installable and usable in a clean Strapi 5 application for the catalog capabilities in this specification, with documented installation and setup instructions.
- **FR-002**: Authorized administrators MUST be able to create, view, update, and remove catalog categories, products, and variants, subject to catalog integrity rules.
- **FR-003**: Administrators MUST be able to configure category-specific characteristics applicable to categories, products, and variants, including each attribute’s type and whether it is required, and record values conforming to their definitions, without changing application code.
- **FR-004**: A product MUST be representable with one or more variants, and each variant MUST have an SKU that is unique across the catalog.
- **FR-005**: Administrators MUST be able to record and update exactly one authoritative nonnegative price in one valid ISO 4217 currency and a nonnegative integer stock quantity for each complete variant.
- **FR-006**: The catalog MUST reject invalid submitted commercial data, including duplicate SKUs, invalid ISO 4217 currency codes, negative prices, negative or fractional stock quantities, and attribute values that violate their definitions, without changing existing valid values. An incomplete offer MUST NOT be made publicly available.
- **FR-007**: Administrators MUST be able to control catalog visibility independently of whether a variant is currently in stock.
- **FR-008**: External applications MUST be able to use a documented, read-only public catalog interface to list public categories and products and retrieve individual public products, including applicable category, product and variant attributes, SKUs, prices, currencies, and availability.
- **FR-009**: Creating, modifying, or deleting catalog data MUST require authorization for the relevant administrative operation; anonymous and authenticated consumers lacking permission MUST be denied, with catalog state unchanged.
- **FR-010**: Public catalog reads MUST exclude incomplete, invalid, and non-public entries and MUST NOT expose their non-public data through related entries. A variant with zero stock MUST NOT be represented as available for purchase.
- **FR-011**: Validation failures MUST identify the invalid data sufficiently for an administrator to correct it, without silently discarding or changing submitted commercial values.
- **FR-012**: The catalog MUST preserve valid category, product, variant, and attribute relationships when entries or definitions are edited or removed. An operation that would leave invalid relationships or values MUST be rejected.
- **FR-013**: The public read interface MUST communicate an empty result or unavailable public item without disclosing non-public administrative data.
- **FR-014**: New categories, products, and variants MUST remain private drafts until explicitly published by an authorized administrator. Publication MUST be rejected unless the entry is complete and valid, including all required configured attributes. Administrators MUST be able to unpublish entries. Deletion MUST be rejected when it would leave invalid relationships or data.
- **FR-015**: A category, product, or variant MUST be publicly visible only when it and every applicable parent entry are published and valid. A product MUST be included in public reads only when it has at least one publicly visible variant. A public zero-stock variant MUST remain visible with an unavailable status.
- **FR-016**: Attribute definitions MUST be configurable for a category and catalog level (category, product, or variant), including value type and requiredness. Values MUST conform to their definitions, and changes to definitions that would invalidate existing stored values MUST be rejected.

### Key Entities *(include if feature involves data)*

- **Category**: A grouping for products with configurable category-specific descriptive attributes.
- **Attribute**: A category-specific configured characteristic for the category, product, or variant level, with a configured value type and requiredness and values constrained by its definition.
- **Product**: A catalog item assigned to a category, with descriptive attributes and one or more variants.
- **Variant**: A distinct purchasable form of a product, with its own unique SKU, attributes, price, currency, and stock.
- **Price**: The single authoritative nonnegative monetary amount for a complete variant, in one valid ISO 4217 currency.
- **Inventory**: The nonnegative integer stock quantity associated with a variant and the information used to communicate its availability.
- **Public visibility**: Whether a complete, valid catalog entry may be read by an external application; distinct from the variant's stock availability.
- **Availability**: Whether a valid variant is currently available for purchase based on stock, independently of its public visibility.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Following the documented installation and setup instructions in a clean supported host application, an administrator can make all scoped catalog management capabilities usable without changing application code.
- **SC-002**: An administrator can create and manage at least two categories with different attribute needs and successfully save products in both.
- **SC-003**: For a synthetic catalog containing products in both categories, an external application can retrieve all public products and their applicable variants, prices, currencies, and availability with no missing required commercial fields.
- **SC-004**: Every tested duplicate SKU, negative price, invalid ISO 4217 currency code, negative or fractional stock quantity, or invalid configured attribute value is rejected, and valid catalog data remains unchanged by the rejected operation.
- **SC-005**: Across public listing, detail, and related-entry scenarios, no tested incomplete, invalid, or non-public entry is disclosed; public visibility requires the entry and its applicable parents to be published, products without a public variant are omitted, and each valid public zero-stock variant is visible as unavailable.
- **SC-006**: All tested anonymous and authenticated-but-unauthorized attempts to perform administrative operations are denied without changes to catalog data; authorized actions remain usable.
- **SC-007**: All tested edits or removals that would leave invalid catalog relationships or attribute values are rejected without unintended data loss.
- **SC-008**: All tested new categories, products, and variants remain private until explicit valid publication; all tested attempts to publish incomplete or invalid entries are rejected, and unpublishing hides the affected entry and its descendants from public reads.

## Assumptions

- Strapi 5 with PostgreSQL is the initial validation platform as established by the Constitution; other platform compatibility will not be claimed without validation.
- Administrators use the standard Strapi administration experience to manage the catalog.
- A product may have one or more variants; a product without any complete, valid variant is not exposed as a complete public product. New entries remain private drafts until explicitly published after validation; administrators can unpublish them.
- Each variant has one authoritative price in one ISO 4217 currency for this first catalog module; multiple currency price lists, promotions, and customer-specific pricing are outside the agreed scope.
- Currency values must use ISO 4217 identifiers. Stock quantity must be a nonnegative integer; fractional quantities for goods sold by weight or measure are outside this feature. Price and stock values cannot be negative.
- Public visibility is controlled by explicit publication by an administrator and requires complete, valid data throughout the applicable parent chain. Unpublished entries and their descendants are hidden. Products without a publicly visible variant are omitted. Valid public zero-stock variants remain visible with an explicit unavailable status.
- Deletion is rejected if it would leave invalid relationships or data; integrity and non-disclosure requirements apply to all lifecycle operations.
- The catalog uses synthetic data for examples and validation; no private project materials are required.
- Cart, checkout, orders, payments, taxes, shipping, full storefront behavior, npm publication, and deployment remain outside this feature.
