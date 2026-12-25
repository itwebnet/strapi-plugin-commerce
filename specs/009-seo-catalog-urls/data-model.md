# Feature 009 Data Model

## Catalog documents

Category, Collection and Brand remain native Strapi Draft & Publish content types identified logically by `documentId`. Category and Collection gain optional native UID `slug` attributes with `targetField: name`, maxLength 255. Brand keeps its existing UID. Draft and published physical rows may each hold a value; the same logical document's versions do not conflict. Relations continue to use documentId/physical-version mapping and are not changed by slug operations.

A draft with no name can have `slug = null`. It is not assigned a synthetic slug based on model name. When a nonblank name is later saved without a slug, the guarded write path calls Strapi's native UID generator. A published document that has no usable name and no slug is not made public by the migration; existing publication state is preserved and the current public projection continues to reject its invalid data.

## Internal Slug Reservation database model

Register one Strapi `Model` before `db.init` through the core model registry. It is not a content type and has no ordinary Content Manager or Content API CRUD surface. Strapi schema sync owns the table and index.

| Field | Database meaning |
|---|---|
| `id` | Strapi-managed physical primary key. |
| `entityType` | `category`, `collection`, or `brand`; scopes keys independently. |
| `slugKey` | `normalizeBrandValue(publishedSlug)`: NFKC, trim, lowercase, NFKC. This is the unique lookup/equivalence key. |
| `ownerDocumentId` | Logical document owner, not a physical row id. No foreign key. |

**Required index**: named unique composite index `(entityType, slugKey)` using Strapi model metadata `indexes`. It is the database race guard for published reservations. The published DTO provides the exact current slug text; history rows need only reserve its normalized equivalence key. This preserves Brand's accepted case/whitespace uniqueness equivalence and lets case-only path variants resolve to the current exact slug.

No entity FK, expiry, delete cleanup, redirect target, chain pointer, manual release operation, or draft-only reservation is present. Rows survive physical catalog deletion indefinitely.

## Invariants

1. One `(entityType, slugKey)` belongs to one `ownerDocumentId` forever.
2. A value is reserved on first successful publication; upgrade reserves only each current published UID. Intermediate draft values are never stored as published history.
3. Current and historical values for an owner are represented by their reservation keys. Same-owner insert/reuse is idempotent; another owner is rejected.
4. All draft and published physical UID values on different documentIds are checked against each other under the exclusive lock. Values on versions of one documentId are exempt. Existing Brand's name validation and slug normalizer remain authoritative.
5. A reservation is public only while the owner has a currently published version and passes existing type-specific visibility/eligibility checks. Otherwise lookup returns generic 404, while the key remains reserved.
6. A slug lookup returns the current public DTO with the current exact slug. Historical keys map directly to documentId; there is no history graph and no chain/cycle.
7. Publish and reservation changes commit or roll back together. Unpublish, discardDraft and delete never remove reservation rows.

## Backfill algorithm

After schema sync, inspect all physical rows from the Strapi Query Engine for Category, Collection and Brand, selecting `id`, `documentId`, `locale`, `name`, `slug`, and `publishedAt`. Query Engine returns physical rows; do not use Document Service status projection for this enumeration.

Preserve every existing UID. For each missing Category/Collection UID with a usable name, generate a native UID candidate. Read existing stored slug keys and current published reservations before assigning any generated values. Process missing candidates in deterministic order `(entityType, normalized candidate, documentId, locale, draft/published state, physical id)`. Allocate the first available base or `-N` key not owned by another documentId; same-document draft/published rows may reuse a key. This order and preloaded occupied set prevent a generated suffix from overwriting or taking a later existing value. If a candidate cannot be generated because there is no usable name, leave the field null. Do not edit Brand UID values.

For each current published row with a nonblank slug, ensure a reservation exists for its normalized key and documentId. Do not reserve a draft-only value or invent an earlier slug. Process all row edits, reservations and the version marker in one transaction.

## State transitions

| Event | UID values | Reservation keys | Public result |
|---|---|---|---|
| Create draft with name and absent slug | Native UID service generates candidate; Commerce allocator resolves conflicts. | None. | No public result. |
| Create/update incomplete draft without a usable name | Preserve supplied existing UID or leave absent. | None for a draft-only value. | No public result. |
| Edit draft slug on published document | Draft changes; published row stays unchanged. | No new key. | Old published slug remains current. |
| Publish changed slug | Published version adopts draft UID. | Add new key; retain old key. | Both keys return current published DTO. |
| Reuse own old key | Current published UID becomes reused value. | Existing key still owned by same documentId. | All owner keys return DTO with the current UID. |
| Unpublish | Published row disappears per native D&P. | No keys removed. | All owner keys return generic 404. |
| Republish same non-deleted document | Native D&P recreates published row. | Keep old keys and reserve current key. | Owner keys resolve again. |
| Physical delete | Native D&P rows are removed. | No cleanup. | Owner keys return generic 404 forever. |
| Initial backfill | Fill only missing Category/Collection physical UID values. | Reserve only current published slug keys, never draft-only values. | Existing eligible published items resolve. |
