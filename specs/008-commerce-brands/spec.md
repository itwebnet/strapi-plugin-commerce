# Feature Specification: Commerce Brands

**Feature Branch**: `feature/008-commerce-brands`

**Created**: 2026-12-22

**Status**: CLARIFY complete — approved requirements; PLAN proposal pending Architect review

**Input**: User description: "Add universal Commerce brand management independent of product categories and storefronts, with publication behavior, public brand and product-by-brand access, preserving existing catalog contracts and excluding ABS and frontend changes."

## Clarifications

### Session 2026-12-22

- Q: What should happen when an administrator physically deletes a brand? → A: Clear its product associations regardless of its unpublish behavior; preserve products, product data, and each product's own publication status.
- Q: What uniqueness rules apply to brand names and slugs? → A: Both are globally unique within Commerce, ignoring letter case and leading or trailing whitespace.
- Q: Which brand fields are required? → A: Name and slug are required for publication; logo and description are optional.
- Q: May an administrator change the unpublish behavior of an unpublished brand? → A: Yes; the new behavior applies immediately, and associations removed earlier are not restored.
- Q: May products be associated with an unpublished brand? → A: Yes for Keep products visible and Hide products; products associated under Hide products remain hidden. No for Detach products until the brand is published.
- Q: Which product versions are affected by Detach products? → A: Remove associations from both draft and published product versions while preserving products, their data, and their publication statuses.
- Q: What happens if removing associations fails partway through unpublishing a brand? → A: Roll back the entire operation; the brand and all associations retain their original state.
- Q: Which versions participate in global name and slug uniqueness? → A: Compare against every draft and published version of every other logical brand. A value remains occupied while it exists in any version of another brand; versions belonging to the same brand do not conflict. Comparison ignores case and leading/trailing whitespace.
- Q: If a published brand has an saved draft-only change to its unpublish behavior, which value controls unpublishing? → A: Use the latest saved draft value at Unpublish; unsaved form edits are ignored.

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
5. **Given** two different logical brands whose values in any draft or published version differ only by letter case or leading/trailing whitespace, **When** an administrator tries to save or publish the second value, **Then** the globally unique value is rejected; draft and published versions of the same brand do not conflict with each other.
6. **Given** a brand with a name and slug, **When** it is published without a logo or description, **Then** publication is allowed; when either name or slug is absent, publication is not allowed.
7. **Given** an unpublished brand in Keep products visible or Hide products mode, **When** an administrator associates a product with it, **Then** the association is allowed and Hide products keeps the associated product hidden.
8. **Given** an unpublished brand in Detach products mode, **When** an administrator tries to associate a product, **Then** the association is not allowed until the brand is published.
9. **Given** a brand with associated products, **When** an administrator physically deletes the brand, **Then** all product associations are cleared and products, product data, and product publication statuses are preserved.
10. **Given** a published brand whose draft has a changed unpublish behavior, **When** an administrator unpublishes it, **Then** the current draft behavior controls the unpublish operation.
11. **Given** an unpublished brand with retained product associations, **When** an administrator changes its behavior to Detach products, **Then** the associations are removed immediately from draft and published product versions while products, data, and publication statuses remain unchanged; a failure leaves the prior mode and associations intact.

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
6. **Given** an unpublished brand, **When** an administrator changes its unpublish behavior, **Then** the new behavior applies immediately and no previously removed association is restored.
7. **Given** a brand in Detach products mode with draft and published product versions associated, **When** the brand is unpublished, **Then** associations are removed from both versions while products, data, and statuses remain.
8. **Given** removing one of several product associations fails during brand unpublication, **When** the operation finishes, **Then** the brand and every association remain in their original state.
9. **Given** an unpublished brand in Keep products visible or Hide products mode, **When** a buyer requests associated product information, **Then** only the selected mode's product visibility behavior applies and the unpublished brand is not displayed.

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
6. **Given** a published brand with associated products, **When** a buyer requests its products, **Then** eligible products from across categories are returned and reflect the selected brand visibility behavior.

---

### Edge Cases

- An unpublished brand must not be shown to buyers, including when its unpublish behavior keeps its products visible.
- Hiding products through the brand's selected behavior must not change those products' own publication status.
- Republish must not restore associations removed by Detach products.
- Products without brands must remain valid and retain existing public behavior.
- Brand associations must work across category boundaries and must not change existing category, collection, variant, or media behavior.
- Physical deletion clears brand associations without deleting or changing products or their own publication statuses.
- Name and slug comparisons for global uniqueness ignore case and leading/trailing whitespace.
- Publishing requires a name and slug; logo and description may be absent.
- Changing the mode of an unpublished brand applies immediately and never restores previously detached associations.
- Changing an unpublished brand to Detach products immediately removes remaining associations from both product versions.
- Association to an unpublished brand is allowed in Keep products visible and Hide products modes, but prohibited in Detach products mode.
- Detach products removes associations from draft and published product versions while preserving product data and publication statuses.
- Failed association removal during unpublication leaves the brand and all associations in their initial state.

## Requirements

### Functional Requirements

- **FR-001**: Commerce MUST provide Brand as an independent Commerce entity, not scoped to a product category or a particular storefront.
- **FR-002a**: Brand slug MUST be generated from name using native Strapi UID, remain manually editable, and follow the native UID publication format. Global uniqueness remains unchanged.
- **FR-002**: Administrators MUST be able to create and manage a brand's name, slug, logo, and description through the standard Strapi administration experience. Name and slug MUST be globally unique within Commerce across all draft and published versions of other logical brands, ignoring case and leading/trailing whitespace. A value remains occupied while present in any version of another brand. Versions belonging to the same logical brand MUST NOT conflict with each other. Name and slug MUST be present for publication; logo and description are optional.
- **FR-003**: A product MUST be allowed to have no brand or one brand. One brand MUST be associable with products from different categories.
- **FR-004**: Administrators MUST be able to publish and unpublish a brand.
- **FR-005**: Each brand MUST have exactly one mutually exclusive behavior for brand unpublication: Keep products visible, Hide products, or Detach products. Keep products visible MUST be the default. Administrators MAY change the behavior while the brand is unpublished; the new behavior MUST apply immediately and MUST NOT restore associations removed earlier. Changing an unpublished brand to Detach products MUST immediately remove its remaining associations from draft and published product versions. If a published brand has a draft behavior change when it is unpublished, the latest saved draft value MUST control that unpublish operation.
- **FR-006**: Under Keep products visible, unpublishing a brand MUST preserve its product associations, keep otherwise-public associated products available, and prevent the unpublished brand from being displayed to buyers. Products MAY be associated with an unpublished brand in this mode.
- **FR-007**: Under Hide products, unpublishing a brand MUST preserve associations, hide associated products, and leave the products' own publication status unchanged. Republishing the brand MUST allow those products to become available again when all other public-availability conditions are met. Products MAY be associated with an unpublished brand in this mode and MUST remain hidden while associated with it.
- **FR-008**: Under Detach products, unpublishing a brand MUST remove associations from both draft and published product versions while preserving products, their data, and publication statuses. Products MUST NOT be associated with an unpublished brand in this mode. Republishing the brand MUST NOT restore removed associations.
- **FR-009**: The public Commerce experience MUST support retrieving published brands, retrieving information for a specific brand, and retrieving eligible products associated with a selected brand.
- **FR-010**: Public product information MUST display an associated brand when that brand is published. An unpublished brand MUST NOT be displayed to buyers.
- **FR-011**: Products without a brand MUST remain valid and retain their existing behavior.
- **FR-012**: Brand capability MUST preserve existing catalog, category, collection, variant, and media contracts and behavior outside the brand-specific outcomes defined here.
- **FR-013**: ABS and frontend changes are outside this feature's scope; ABS is a future consumer of the public Commerce capability.
- **FR-014**: Physically deleting a brand MUST clear its product associations regardless of the brand's unpublish behavior while preserving products, their data, and their own publication statuses.
- **FR-015**: If removal of any association fails during brand unpublication, the entire operation MUST be rolled back so the brand and all associations retain their original state.

## Key Entities

- **Brand**: An independent Commerce entity with a globally unique name and slug, optional logo and description, publication state, and one unpublish behavior. Name and slug are required for publication.
- **Product**: An existing Commerce catalog entity that may have zero or one associated brand and retains its own publication state.

## Success Criteria

### Measurable Outcomes

- **SC-001**: In all brand administration acceptance cases, brand name and slug are required for publication, are unique across Commerce when compared without case or surrounding whitespace, and logo and description may be omitted.
- **SC-002**: In all association cases, each product has zero or one brand, one brand can be associated with products in at least two categories, and association to an unpublished brand follows the selected mode's rule.
- **SC-003**: In all three unpublication behavior cases, buyer visibility, association retention or removal across draft and published product versions, product preservation, and product publication status match the selected behavior; republishing follows the specified restoration rules.
- **SC-004**: In all public-access cases, published brands and eligible brand products are available, unpublished brands are not displayed, and a published brand is shown on an associated product.
- **SC-005**: In regression cases for products without brands and existing catalog, category, collection, variant, and media behavior, outcomes remain consistent with their pre-feature contracts.
- **SC-006**: In all physical deletion cases, all brand associations are cleared while products, their data, and their own publication statuses remain unchanged.
- **SC-007**: In every simulated association-removal failure during unpublication, the complete operation rolls back and the brand and every association retain their initial state.
- **SC-008**: In all uniqueness cases, each candidate name and slug is checked against every draft and published version of other logical brands; same-brand versions do not conflict, and a value remains occupied until no version of another brand contains it.
- **SC-009**: When a published brand has an saved draft-only behavior change, unpublication follows that draft value.

## Assumptions

- Brand behavior is part of universal Commerce and does not depend on a storefront or category.
- A brand's unpublish behavior applies when that brand is unpublished; it does not redefine the independent publication status of a product.
- “Otherwise-public” and “eligible” products continue to be governed by all pre-existing public-availability rules.
- The public Commerce experience refers to the existing public Commerce capability; this specification does not choose endpoint paths, response shapes, or implementation mechanisms.
- No changes to ABS or frontend applications are included.
- The separate Feature 007 Owner validation task T025 and its deferred checks remain open and are not represented as passing by this feature.
