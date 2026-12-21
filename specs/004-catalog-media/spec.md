# Feature Specification: Catalog Media

**Feature Branch**: `004-catalog-media`

**Created**: 2026-12-21

**Status**: Draft

**Input**: User-approved purpose and boundaries from Issue #6: extend the universal Commerce Plugin with category and product images, and product-variant images and video; manage media through the standard Strapi Media Library; expose media through the public Catalog API. Preserve existing catalog, collection, and Draft & Publish contracts and existing data. Do not modify ABS. Slugs, descriptions, category hierarchy, cart, orders, delivery, payments, custom file storage, and a custom media manager are out of scope.

## Clarifications

### Session 2026-12-21

- Q: Должно ли медиа быть необязательным для категорий, товаров и вариантов, с возможностью очистить связь в черновике и применить удаление публично только после публикации? → A: Медиа необязательно на всех уровнях. Добавление и удаление связей вступают в силу публично только после публикации соответствующей записи.
- Q: Если связанный медиафайл удалён, недоступен или скрыт от публичного чтения, должен ли Catalog API пропустить только этот файл, оставив саму публично доступную запись каталога в ответе? → A: Недоступный медиафайл исключается из ответа API, а сама запись каталога и остальные доступные медиа сохраняются.
- Q: Какой профиль медиа должен применяться к категориям, товарам и вариантам, включая количество, порядок и поля в публичном ответе? → A: Категории и товары поддерживают несколько изображений; варианты — несколько изображений и видео. Все медиа возвращаются единым упорядоченным списком `media`, позволяющим чередовать изображения и видео; элементы содержат тип и публичные данные медиафайла.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Add category and product images (Priority: P1)

As a catalog administrator, I can select media for a category and its products using the standard Strapi Media Library, so shoppers and external applications can recognize catalog entries visually.

**Why this priority**: Category and product imagery is the core visual catalog value and applies without requiring variant-specific assets.

**Independent Test**: In a synthetic catalog, an administrator assigns Media Library images to a category and product, saves them, and confirms that the associations persist in administration and appear for eligible public catalog entries.

**Acceptance Scenarios**:

1. **Given** a category or product and an image available in the standard Media Library, **When** an authorized administrator associates the image and saves the entry, **Then** the association is retained and can be viewed again in administration.
2. **Given** a category or product with associated media in a draft state, **When** an external consumer requests public catalog data, **Then** the draft media is not exposed.
3. **Given** a published category or product with associated images, **When** an external consumer requests the public catalog, **Then** its images are returned in the same relative order in the `media` list.

---

### User Story 2 - Add variant images and video (Priority: P2)

As a catalog administrator, I can associate images and video with a product variant using the standard Media Library, so an external application can present the selected variant accurately.

**Why this priority**: Variant-specific media communicates differences between purchasable forms while retaining the existing product and variant model.

**Independent Test**: Associate synthetic image and video assets with a variant, save it, and verify administration persistence and public availability only when the existing publication rules make that variant visible.

**Acceptance Scenarios**:

1. **Given** a variant and Media Library image and video assets, **When** an authorized administrator associates the assets and saves the variant, **Then** the saved associations can be viewed again in administration.
2. **Given** a variant with draft media, **When** the product is read through the public Catalog API, **Then** that draft media is not returned as public variant media.
3. **Given** a valid published category, product, and variant with images and video, **When** an external consumer reads the product, **Then** variant media is returned in one ordered `media` list with each item's type, preserving the saved order including image/video interleaving, without changing existing SKU, price, currency, stock, availability, or identity fields.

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
- An administrator removes an associated media asset from an entry; the change is saved in that entry's draft and becomes public only when that entry is published.
- An entry references media that is unavailable, deleted, or no longer readable to the public; omit that asset from the public response while retaining the public catalog entry and its other available media.
- A category or product is associated with video, or a variant is associated with a media type other than image or video; these associations are rejected.
- An ordered list contains images and video in mixed sequence; the public list preserves that sequence and identifies each item's type.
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
- **FR-012**: If an associated media asset is deleted, unavailable, or not readable publicly, the public Catalog API MUST omit that asset while retaining the otherwise eligible catalog entry and its other available media.
- **FR-013**: Categories and products MUST support multiple image associations; variants MUST support multiple image and video associations. Other media types MUST NOT be accepted for these catalog entries.
- **FR-014**: Public Catalog API responses MUST expose associated media as one ordered `media` list for each category, product, or variant with media. Each list item MUST identify whether it is an image or video and include public media data needed by external consumers.
- **FR-015**: The relative order of associated media items MUST be preserved in the public `media` list, including mixed image and video order for variants.

### Key Entities *(include if feature involves data)*

- **Catalog Media Association**: An ordered administrator-managed association between a category, product, or variant and one or more eligible image or video assets managed by the standard Strapi Media Library. Categories and products accept images; variants accept images and video.
- **Media Asset**: An image or video asset available through the standard Media Library and eligible for use by a supported catalog entry.
- **Category, Product, Variant, and Collection**: Existing catalog entities whose established identity, relations, membership, commercial fields, and publication rules remain authoritative.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Administrators can assign and later review multiple images for categories and products and multiple images and videos for variants using the standard media-management workflow, without a separate media-management interface.
- **SC-002**: For every publicly eligible synthetic category, product, and variant with published media associations, public catalog reads return every publicly available associated asset in its saved relative order, including mixed image/video order for variants; draft or unpublished associations appear in zero public responses.
- **SC-003**: All existing catalog entries without media remain readable and editable with no required manual data changes.
- **SC-004**: Existing catalog and collection responses retain all previously defined fields and publication behavior, and media-only changes leave collection membership and commercial values unchanged.
- **SC-005**: Unauthorized media-association changes are denied, and denied operations leave catalog and media associations unchanged.

## Assumptions

- The standard Strapi Media Library is the only supported source for catalog media assets; this feature does not create or operate a separate media repository.
- Media associations are owned by the category, product, or variant catalog entry and follow that entry's existing draft/publication boundary.
- Media is optional for categories, products, and variants. Adding or removing media becomes public only when the corresponding catalog entry is published.
- Existing public visibility, authorization, collection membership, and catalog integrity rules continue to apply.
- Synthetic data is used for examples and validation; ABS remains outside the feature.
- Categories and products accept images only; variants accept images and video. Public responses use one ordered `media` list whose items identify their type and carry public media data needed for use by external consumers.
