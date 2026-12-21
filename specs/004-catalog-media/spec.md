# Feature Specification: Catalog Media

**Feature Branch**: `004-catalog-media`

**Created**: 2026-12-21

**Status**: Draft

**Input**: User-approved purpose and boundaries from Issue #6: extend the universal Commerce Plugin with category and product images, and product-variant images and video; manage media through the standard Strapi Media Library; expose media through the public Catalog API. Preserve existing catalog, collection, and Draft & Publish contracts and existing data. Do not modify ABS. Slugs, descriptions, category hierarchy, cart, orders, delivery, payments, custom file storage, and a custom media manager are out of scope.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Add category and product images (Priority: P1)

As a catalog administrator, I can select media for a category and its products using the standard Strapi Media Library, so shoppers and external applications can recognize catalog entries visually.

**Why this priority**: Category and product imagery is the core visual catalog value and applies without requiring variant-specific assets.

**Independent Test**: In a synthetic catalog, an administrator assigns Media Library images to a category and product, saves them, and confirms that the associations persist in administration and appear for eligible public catalog entries.

**Acceptance Scenarios**:

1. **Given** a category or product and an image available in the standard Media Library, **When** an authorized administrator associates the image and saves the entry, **Then** the association is retained and can be viewed again in administration.
2. **Given** a category or product with associated media in a draft state, **When** an external consumer requests public catalog data, **Then** the draft media is not exposed.
3. **Given** a published category or product with associated media, **When** an external consumer requests the public catalog, **Then** the media is included according to the agreed public media representation.

---

### User Story 2 - Add variant images and video (Priority: P2)

As a catalog administrator, I can associate images and video with a product variant using the standard Media Library, so an external application can present the selected variant accurately.

**Why this priority**: Variant-specific media communicates differences between purchasable forms while retaining the existing product and variant model.

**Independent Test**: Associate synthetic image and video assets with a variant, save it, and verify administration persistence and public availability only when the existing publication rules make that variant visible.

**Acceptance Scenarios**:

1. **Given** a variant and Media Library image and video assets, **When** an authorized administrator associates the assets and saves the variant, **Then** the saved associations can be viewed again in administration.
2. **Given** a variant with draft media, **When** the product is read through the public Catalog API, **Then** that draft media is not returned as public variant media.
3. **Given** a valid published category, product, and variant with media, **When** an external consumer reads the product, **Then** the variant's media is included without changing its existing SKU, price, currency, stock, availability, or identity fields.

---

### User Story 3 - Preserve catalog and collection behavior (Priority: P3)

As a store operator and public catalog consumer, I can continue using existing catalog and collection workflows while media is added, so previously valid catalog data and integrations remain compatible.

**Why this priority**: Media is additive and must not break established catalog, collection, authorization, or publication behavior.

**Independent Test**: Compare legacy records without media and existing category, product, variant, and collection public behavior before and after the feature; confirm records remain usable and existing contract fields and visibility rules are retained.

**Acceptance Scenarios**:

1. **Given** a valid existing catalog entry with no media association, **When** it is read or edited after the feature is available, **Then** it remains valid and is handled as an entry with no media.
2. **Given** a product included in one or more published collections, **When** its media is added or changed, **Then** existing collection membership and product/variant commercial data are unchanged.
3. **Given** a category, product, or variant that is not publicly eligible under existing publication rules, **When** a public catalog or collection request is made, **Then** its media is not disclosed through that response.

### Edge Cases

- An entry has no media; it remains valid and existing behavior remains available.
- An administrator removes an associated media asset from an entry; the intended behavior for the now-empty association is [NEEDS CLARIFICATION: Should media be optional and removable independently at every catalog level, including published entries?].
- An entry references media that is unavailable, deleted, or no longer readable to the public; the public response must not expose private media information. [NEEDS CLARIFICATION: Should an unavailable asset be omitted while keeping the catalog entry public, or should that entry be omitted from public catalog results?]
- A product variant has images and video together. [NEEDS CLARIFICATION: May each catalog level have one asset or multiple assets, and when multiple assets are allowed, must their order be preserved in the public response?]
- A media association is saved in draft, then the catalog entry is published, unpublished, discarded, or republished; only media belonging to the applicable public snapshot may be returned.
- A legacy category, product, or variant has no media data; it must not require a migration or manual repair merely to remain readable.
- Media changes must not modify collection membership, catalog identity, attributes, price, currency, stock, or availability.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Authorized catalog administrators MUST be able to associate category images, product images, and variant images and video using the standard Strapi Media Library.
- **FR-002**: Administrators MUST be able to review and change the media associations for each supported catalog entry through the standard Strapi administration experience.
- **FR-003**: The public Catalog API MUST return media for publicly eligible categories, products, and variants according to the approved public media representation.
- **FR-004**: Public Catalog API responses MUST NOT expose media associations belonging only to draft, unpublished, incomplete, or otherwise ineligible catalog snapshots.
- **FR-005**: Media associations MUST follow the existing Draft & Publish boundary of their owning catalog entry. Saving draft associations MUST NOT change the currently published public media until publication succeeds.
- **FR-006**: Adding, changing, or removing media MUST NOT change existing catalog identity, category/product/variant relationships, collection membership, attribute values, SKU, price, currency, stock, or availability.
- **FR-007**: Existing catalog records with no media MUST remain readable, editable, and valid without requiring media values to be backfilled.
- **FR-008**: Existing public Catalog API and collection contracts MUST retain their current behavior and established fields; media exposure MUST be additive and documented.
- **FR-009**: Unauthorized callers MUST NOT be able to change catalog media associations, and public reads MUST continue to apply existing public eligibility and sanitization rules.
- **FR-010**: This feature MUST NOT modify ABS or its data, configuration, or integrations.
- **FR-011**: The feature MUST NOT introduce a custom file storage system or custom media manager.

### Key Entities *(include if feature involves data)*

- **Catalog Media Association**: An administrator-managed association between a category, product, or variant and media managed by the standard Strapi Media Library.
- **Media Asset**: An image or video asset available through the standard Media Library and eligible for use by a supported catalog entry.
- **Category, Product, Variant, and Collection**: Existing catalog entities whose established identity, relations, membership, commercial fields, and publication rules remain authoritative.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Administrators can assign and later review image associations for categories and products and image/video associations for variants using the standard media-management workflow, without a separate media-management interface.
- **SC-002**: For every publicly eligible synthetic category, product, and variant with published media associations, public catalog reads return the approved media representation; draft or unpublished associations appear in zero public responses.
- **SC-003**: All existing catalog entries without media remain readable and editable with no required manual data changes.
- **SC-004**: Existing catalog and collection responses retain all previously defined fields and publication behavior, and media-only changes leave collection membership and commercial values unchanged.
- **SC-005**: Unauthorized media-association changes are denied, and denied operations leave catalog and media associations unchanged.

## Assumptions

- The standard Strapi Media Library is the only supported source for catalog media assets; this feature does not create or operate a separate media repository.
- Media associations are owned by the category, product, or variant catalog entry and follow that entry's existing draft/publication boundary.
- Existing catalog entries without media remain valid; whether media is optional for newly managed entries is an open Owner decision.
- Existing public visibility, authorization, collection membership, and catalog integrity rules continue to apply.
- Synthetic data is used for examples and validation; ABS remains outside the feature.
- Product decisions about cardinality, asset type by level, ordering, and public response shape are intentionally deferred to CLARIFY.
