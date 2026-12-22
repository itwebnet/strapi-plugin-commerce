# Category Hierarchy Data Model

**Status**: PLAN design proposal; no schema or data changes made.
**Authority**: Feature 005 specification and Owner-approved architecture.

## Category — `plugin::commerce.category`

Retain the existing native Category content type, generated logical `documentId`,
existing fields, media and all existing relations. Add:

| Field | Type | Draft/published behavior | Rules |
|---|---|---|---|
| `parentDocumentId` | nullable string | Stored on each native D&P snapshot | Logical Category documentId; null means root; target must exist; cannot equal this Category or any descendant |
| `sortOrder` | integer | Stored on each native D&P snapshot | Nonnegative sibling position; unique ordering is not assumed; deterministic tie-break by `documentId`; absent legacy values compare as zero |

The logical parent field is the only parent source of truth. No native self-
relation, secondary hierarchy table or physical row identifier is introduced.

### Relationships

- A Category has zero or one parent Category, addressed by logical documentId.
- A Category may have any number of child Categories.
- Existing Product-to-Category and AttributeDefinition-to-Category relations are
  unchanged. Products may remain on a parent or child Category.
- The hierarchy field does not own, cascade, or rewrite Product or definition
  associations.

### Invariants

1. `parentDocumentId` is null or identifies an existing logical Category.
2. No Category is its own parent, directly or transitively.
3. Draft graph validation uses draft Category values; published graph validation
   uses published Category values. They are checked independently.
4. Publishing a changed Category validates the resulting published graph and
   requires every ancestor in the resulting chain to be published.
5. A draft child may point to a parent without a published snapshot. It remains
   non-public until publication requirements are satisfied.
6. Each snapshot's `sortOrder` orders only siblings sharing its parent. Existing
   flat records are roots and receive deterministic initial order by treating
   absent legacy values as zero, then comparing `documentId`; no backfill is
   needed to establish that order.
7. New/moved categories append to the destination sibling sequence. Manual
   reorder changes category sibling order only. Recompute affected draft sibling
   ranks atomically using the guarded Document Service under the existing lock;
   existing published ranks remain unchanged until each affected Category is
   explicitly published. For legacy null ranks, sort deterministically by
   documentId before assigning draft ranks.
8. Delete rejects any Category with children, associated Products, or attribute
   definitions. No cascade or reassignment occurs.
9. All supported writes preserve native D&P boundaries and execute through the
   existing catalog mutation lock/savepoint.

## Effective public category

A published Category is publicly eligible only when its own existing public
eligibility rules pass and every logical ancestor resolves to a published,
eligible Category. Missing, draft-only, unpublished or otherwise ineligible
ancestors make the descendant unavailable. The descendant is never treated as a
root in that case. Unpublishing an ancestor changes effective visibility only;
descendant snapshot status and data remain unchanged.

## Public projection

- Tree: all eligible published Categories, nested by `parentDocumentId`, ordered
  by `sortOrder`, then `documentId` for ties.
- Category detail: one eligible Category and its immediate eligible children.
- Category products: eligible products directly related to the requested
  Category; children do not implicitly contribute products.
- Existing product and collection outputs retain their existing fields and
  envelopes. Product eligibility additionally requires its Category's entire
  ancestor chain to be eligible.
- All filtering precedes page totals and page selection. Public projection never
  includes draft snapshot data or protected hierarchy identifiers.

## Existing records and upgrade

Existing Category rows have no parent and remain roots. On first hierarchy use,
derive stable initial sibling order by treating absent legacy order as zero and
comparing logical `documentId`; no relationship change or data backfill is
required to establish that order. Preserve existing categories, products, definitions,
media, publication state and response contracts. No custom data migration is
proposed. Owner must validate Strapi's native additive schema synchronization and
legacy-record preservation in an approved Commerce DEV environment.
