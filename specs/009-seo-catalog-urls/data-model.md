# Feature 009 Data Model

## Existing entities

### Category, Collection, Brand

Each remains a Strapi Draft & Publish logical document identified internally by `documentId`. Category and Collection gain a native UID `slug` targeting `name`; Brand retains its current native UID. Existing relations continue to reference logical documents and must not be rewritten when slug changes.

Draft and published physical versions may hold distinct UID values for one `documentId`. Those versions are not competing logical owners. Values on different logical documents remain unique within each type across both states and against all permanent published reservations.

## Proposed persistent entity: Slug Reservation

A private, non-Draft-and-Publish Commerce content type (or equivalent Strapi-managed table) with these fields:

| Field | Type/constraint | Meaning |
|---|---|---|
| `entityType` | required enum: `category`, `collection`, `brand` | Scopes uniqueness independently per catalog type. |
| `slug` | required string, same max length and canonical format as the matching UID | Actually published current or historical address. |
| `ownerDocumentId` | required string | Stable logical owner; deliberately not a foreign key. |

Required database constraint: unique composite key `(entityType, slug)`. Query index/unique index supports direct lookup. No foreign key to the entity table: rows survive final deletion. No timestamp, redirect target, chain pointer, or synthetic “previous value” is necessary to satisfy the approved behavior.

### Invariants

1. A reservation is created only when a slug is first successfully published, or by upgrade for the current slug of an entity that is currently published.
2. The `(entityType, slug)` owner never changes. Reusing an old slug by the same `ownerDocumentId` is valid; another owner is rejected.
3. Current and old published slugs all remain in the reservation set indefinitely. Draft-only values do not enter it.
4. A reservation resolves only by loading its owner `documentId` in the current published state and applying existing availability/visibility rules. Missing, unpublished, deleted, unavailable, or invisible owner returns 404.
5. The public DTO's slug is the owner's current published slug. Historical slug lookup therefore maps directly to current; no redirect history graph exists.
6. Entity publish and all required reservation writes commit or roll back together under the existing exclusive catalog lock. Database unique constraint is the final cross-writer guard.
7. Physically deleting a catalog document never deletes its reservations. There is no release or expiry operation.

## State transitions

| Event | Entity UID state | Reservation state | Public lookup |
|---|---|---|---|
| Create/save draft | native UID populated or manually set | unchanged | not public |
| Edit draft slug | draft changes; published version stays as-is | unchanged | old published address remains current |
| Publish new object | published UID becomes current | reserve current published UID | current slug returns DTO |
| Publish changed slug | published UID becomes new current | add new slug; retain previous reservation | both return DTO with current slug |
| Reuse own historical slug | current becomes reused value | existing ownership retained; no duplicate owner | reused and other old slugs return current DTO |
| Unpublish | no published version | retain all ownership | all owner slugs return 404 |
| Republish same non-deleted object | published version restored | retain/add its published UID | its reservations resolve again |
| Physical delete | document versions removed | retain all ownership permanently | all owner's slugs return 404 permanently |
| Upgrade/backfill | fill only missing Category/Collection values; preserve existing Brand values | add only current published values | published values resolve; draft-only values remain unreserved |

## Backfill identity/version rules

Backfill enumerates logical entities by stable `documentId`, examines draft and published versions separately, and does not recreate documents. It generates values only where absent. If a collision requires a numeric suffix, it chooses an unused value for that entity type and logical owner, accounting for all draft/published values of other owners and all reservations. Existing Brand slugs are not normalized or changed. For a currently published document, reserve the actual current published slug, not an unsaved draft value. For a draft-only document, do not create a published reservation.

The exact Strapi API/SQL operation for preserving both D&P physical rows is a PLAN review gate; see [research.md](research.md). Migration must fail closed on ambiguous ownership or an unsafe collision rather than overwrite existing values.
