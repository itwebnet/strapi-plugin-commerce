# Feature Specification: Commerce Brands

**Feature Branch**: `feature/008-commerce-brands`

**Created**: 2026-12-22

**Status**: Draft — SPECIFY only; Owner decisions listed for CLARIFY

**Input**: User description: "Add universal Commerce brand management independent of product categories and storefronts, with publication behavior, public brand and product-by-brand access, preserving existing catalog contracts and excluding ABS and frontend changes."

## User Scenarios & Testing

### User Story 1 - Manage brands and associate products (Priority: P1)

A Commerce administrator creates and maintains a brand with a name, slug, logo, and description using the standard Strapi administration experience. The administrator may associate a product with one brand or leave it without a brand. Products from different categories may share the same brand.

**Why this priority**: Brand identity and optional product association are the core information needed to organize and present brands across the universal catalog.

**Independent Test**: Create brands and products in more than one category; verify the brand information is manageable, each product has zero or one brand, and one brand can be associated with products from different categories.

**Acceptance Scenarios**:

1. **Given** a Commerce administrator, **When** they create or edit a brand, **Then** they can manage its name, slug, logo, and description in the standard administration experience.
2. **Given** a product with no brand, **When** an administrator associates one brand, **Then** the product has that brand; when the administrator removes the association, the product has no brand.
3. **Given** products in different categories, **When** an administrator associates them with the same brand, **Then** the brand is associated with products in both categories.
4. **Given** a product already associated with a brand, **When** an administrator associates a different brand, **Then** the product has no more than one brand.

---

### User Story 2 - Publish brands and control product visibility (Priority: P1)

A Commerce administrator publishes or unpublishes a brand and selects one of three mutually exclusive behaviors for when that brand is unpublished. The default behavior keeps otherwise-public products visible without showing the unpublished brand. The other behaviors either hide associated products while preserving their own publication status and associations, or remove associations while preserving the products.

**Why this priority**: Brand publication must support different catalog policies without making brand state implicitly change a product's own publication state.

**Independent Test**: For a published brand associated with otherwise-public products, exercise each unpublish behavior and republish the brand; verify product visibility, brand visibility, association retention/removal, and each product's own publication status against the selected behavior.

**Acceptance Scenarios**:

1. **Given** a brand with no separately chosen unpublish behavior, **When** the brand is unpublished, **Then** the default is Keep products visible: associations remain, otherwise-public products remain accessible, and the brand is not displayed to buyers.
2. **Given** a brand using Hide products, **When** it is unpublished, **Then** associated products are hidden, their brand associations remain, and their own publication status is unchanged.
3. **Given** a brand using Hide products, **When** it is published again, **Then** associated products can become accessible again if all other public-availability conditions are met.
4. **Given** a brand using Detach products, **When** it is unpublished, **Then** associations are removed and products remain; publishing the brand again does not restore those associations.
5. **Given** a published brand, **When** it is unpublished under any behavior, **Then** the unpublished brand itself is not displayed to buyers.

---

### User Story 3 - Discover published brands and their products (Priority: P1)

A buyer or consuming application can discover published brands, view a specific published brand, browse products associated with a selected brand, and see a published brand on a product. Products without a brand continue to behave as before.

**Why this priority**: Brand management provides buyer value only when published brand information and its product associations are available through the public Commerce experience.

**Independent Test**: Publish brands associated with products from different categories and query each public brand/product capability; verify only published brand information is exposed, published brands appear on associated products, and products without brands retain existing catalog behavior.

**Acceptance Scenarios**:

1. **Given** published and unpublished brands, **When** a buyer requests the public brand collection, **Then** only published brands are returned.
2. **Given** a published brand, **When** a buyer requests that brand, **Then** its public information is available; an unpublished brand is not displayed.
3. **Given** a published brand associated with otherwise-public products in multiple categories, **When** a buyer requests products for that brand, **Then** the eligible associated products are returned across those categories.
4. **Given** a product associated with a published brand, **When** the product is returned publicly, **Then** the published brand is displayed with it.
5. **Given** a product with no brand, **When** the product is returned publicly, **Then** it remains available according to its existing catalog behavior and no brand is required.

---

### Edge Cases

- An unpublished brand must not be shown to buyers, including when its unpublish behavior keeps its products visible.
- Hiding products through the brand's selected behavior must not change those products' own publication status.
- Republish must not restore associations removed by Detach products.
- Products without brands must remain valid and retain existing public behavior.
- Brand associations must work across category boundaries and must not change existing category, collection, variant, or media behavior.
- Physical deletion, uniqueness, required fields, edits to unpublished brands, association to unpublished brands, the scope of detach, and failure consistency are open Owner decisions listed below; no behavior is assumed for them in this specification.

## Requirements

### Functional Requirements

- **FR-001**: Commerce MUST provide Brand as an independent Commerce entity, not scoped to a product category or a particular storefront.
- **FR-002**: Administrators MUST be able to create and manage a brand's name, slug, logo, and description through the standard Strapi administration experience.
- **FR-003**: A product MUST be allowed to have no brand or one brand. One brand MUST be associable with products from different categories.
- **FR-004**: Administrators MUST be able to publish and unpublish a brand.
- **FR-005**: Each brand MUST have exactly one mutually exclusive behavior for brand unpublication: Keep products visible, Hide products, or Detach products. Keep products visible MUST be the default.
- **FR-006**: Under Keep products visible, unpublishing a brand MUST preserve its product associations, keep otherwise-public associated products available, and prevent the unpublished brand from being displayed to buyers.
- **FR-007**: Under Hide products, unpublishing a brand MUST preserve associations, hide associated products, and leave the products' own publication status unchanged. Republishing the brand MUST allow those products to become available again when all other public-availability conditions are met.
- **FR-008**: Under Detach products, unpublishing a brand MUST remove product associations while preserving products. Republishing the brand MUST NOT restore removed associations.
- **FR-009**: The public Commerce experience MUST support retrieving published brands, retrieving information for a specific brand, and retrieving eligible products associated with a selected brand.
- **FR-010**: Public product information MUST display an associated brand when that brand is published. An unpublished brand MUST NOT be displayed to buyers.
- **FR-011**: Products without a brand MUST remain valid and retain their existing behavior.
- **FR-012**: Brand capability MUST preserve existing catalog, category, collection, variant, and media contracts and behavior outside the brand-specific outcomes defined here.
- **FR-013**: ABS and frontend changes are outside this feature's scope; ABS is a future consumer of the public Commerce capability.

### Questions for CLARIFY

The following decisions are intentionally unresolved in SPECIFY and must be discussed during CLARIFY. They do not change the Owner-approved requirements above.

1. **Physical deletion**: What should happen when an administrator physically deletes a brand, including its product associations?
2. **Uniqueness**: Must brand name and slug be unique, and what scope and comparison rules apply?
3. **Required fields**: Are logo and description required when creating or publishing a brand?
4. **Mode edits**: May an administrator change the unpublish behavior while the brand is already unpublished, and when would the new behavior take effect?
5. **Unpublished assignment**: May an administrator associate a product with a brand that is unpublished?
6. **Detach scope**: When Detach products runs, does it remove associations from draft products, published products, or both?
7. **Failure consistency**: What consistency outcome is required if removal of associations fails partway through unpublishing a brand?

## Key Entities

- **Brand**: An independent Commerce entity with a name, slug, logo, description, publication state, and one unpublish behavior.
- **Product**: An existing Commerce catalog entity that may have zero or one associated brand and retains its own publication state.

## Success Criteria

### Measurable Outcomes

- **SC-001**: In all acceptance cases for brand administration, an administrator can create and maintain the four stated brand information fields through the standard administration experience.
- **SC-002**: In all association cases, a product has either zero or one brand, and one brand can be associated with products in at least two different categories.
- **SC-003**: In all three unpublication behavior cases, buyer visibility, association retention or removal, product preservation, and product publication state match the selected behavior; republishing follows the specified restoration rules.
- **SC-004**: In all public-access cases, published brands and eligible brand products are available, unpublished brands are not displayed, and a published brand is shown on an associated product.
- **SC-005**: In regression cases for products without brands and existing catalog, category, collection, variant, and media behavior, outcomes remain consistent with their pre-feature contracts.

## Assumptions

- Brand behavior is part of universal Commerce and does not depend on a storefront or category.
- A brand's unpublish behavior applies when that brand is unpublished; it does not redefine the independent publication status of a product.
- “Otherwise-public” and “eligible” products continue to be governed by all pre-existing public-availability rules.
- The public Commerce experience refers to the existing public Commerce capability; this specification does not choose endpoint paths, response shapes, or implementation mechanisms.
- No changes to ABS or frontend applications are included.
- The separate Feature 007 Owner validation task T025 and its deferred checks remain open and are not represented as passing by this feature.
