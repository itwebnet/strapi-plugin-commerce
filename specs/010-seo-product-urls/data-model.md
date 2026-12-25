# Feature 010 Data Model — Product Slugs

## Product document

Product remains the existing Strapi Draft & Publish content type and is logically identified by `documentId`. Add one optional native UID field:

| Field | Meaning | Rules |
|---|---|---|
| `slug` | Human-readable public reference for the logical Product | UID targets `name`; max length 255; optional so incomplete drafts remain valid; a valid supplied value follows Feature 009's UID path format and Product-wide normalized comparison. |

The slug does not replace `documentId`, Product category association, collection/brand membership, or Variant references. Product name, attributes, media, category, collection membership, Brand association, and all Variant/commercial data retain existing semantics.

### Product slug lifecycle

| State/action | Product slug behavior | Reservation behavior |
|---|---|---|
| New draft save with usable name and no slug | Generate a native name-derived UID. | No permanent reservation. |
| Incomplete draft with no usable name | May remain slugless under existing incomplete-draft rules. | None. |
| Manual slug edit or rename | Keep the explicit edit; name-only rename preserves an established slug. Draft edit does not affect public lookup. | No new history before successful Product publication. |
| Explicit successful publication | Published draft slug becomes current. The previously published slug, if any, remains historical. | Reserve current and prior published values atomically, permanently, to the Product documentId. |
| Unpublish or Product becomes ineligible under existing Product/Variant rules | Current and historical keys do not expose a Product and return generic 404. | Reservations stay owned. |
| Republish / restore public eligibility | Current and historical keys resolve to the current eligible Product DTO. | Existing reservations remain. |
| Delete | No slug key resolves to Product. | Keep every published key reserved indefinitely. |
| Clone | Clone receives a new documentId and is a different owner. A conflicting inherited/current/history slug cannot be claimed. | Existing owners retain their keys. |

Only Product slugs share the Product namespace; categories, collections, and brands remain in their independent entity-type namespaces. Product-wide key equality uses `normalizeCatalogSlug` (the established NFKC, trim, lowercase normalizer). Two distinct Product documentIds cannot own equal normalized values in current draft/published data or reservation history. Draft/published physical versions of one documentId may share a slug. Locale does not create a separate namespace; localized physical versions of the same logical Product share ownership.

## Shared slug reservation model

Reuse Feature 009's private Strapi database model. Do not add a Product-specific reservation model or Content Manager/API surface.

| Field | Meaning |
|---|---|
| `id` | Existing internal row identifier. |
| `entityType` | Existing slug namespace discriminator; Product adds value `product`. |
| `slugKey` | Normalized slug equality key. |
| `ownerDocumentId` | Logical owner retained even when the owner is unpublished or deleted. |

Existing unique composite key `(entityType, slugKey)` makes Product ownership independent from other entity types. Published history has no expiry and is not cascade-deleted. Reservation writes occur inside the existing exclusive catalog mutation transaction; the unique index remains the final race guard.

## Backfill marker and data transitions

- Keep Feature 009 marker `catalog-slug-backfill-v1` unchanged.
- Add Product-only Core Store marker `catalog-product-slug-backfill-v1`.
- Feature 009 backfill may complete first on a source state without its marker. Product completion is independent and cannot be inferred from the Feature 009 marker.
- For an unset Product marker: read physical Product draft/published rows; preserve existing nonblank slug values; create native UID candidates for missing values with usable names; allocate deterministically and add numeric suffixes only to generated candidates; leave incomplete drafts slugless; reserve actual current published Product values only.
- Write only the Product slug column on each physical row by physical row id. Do not update publication state, timestamps, identifiers, relations, media, or any non-slug field.
- Product backfill updates, Product reservation inserts, and Product marker are one transaction. Failure leaves Product rows, reservations and marker unchanged. A retry of the same revision can repeat the incomplete pass. A set marker makes later startup a no-op.
- Existing nonblank conflicting Product values owned by different documentIds are never silently changed. The pass fails transactionally for explicit resolution rather than assigning new values over existing values.

## Public identity

Current and historical normalized slug keys identify a Product owner. Public resolution returns the current Product DTO only if existing public eligibility succeeds, including eligible category, valid Product attributes, and at least one eligible published Variant. The DTO includes the current exact Product slug for direct canonicalization. Internal and relationship identity remains `documentId`.
