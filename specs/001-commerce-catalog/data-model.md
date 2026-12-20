# Data Model: Universal Commerce Catalog

**Status**: PLAN proposal, no schemas or migrations implemented.
**Authority**: [SPEC](./spec.md), Constitution v1.0.0.

## Identity and relationships

Native plugin collection-types; external identity is documentId, physical row IDs
are internal. Category/Product/Variant use native Draft & Publish, so their two
snapshots are one logical document/SKU owner. No i18n. AttributeDefinition has D&P
disabled and is administrative only. Timestamps/editor metadata are not public.

```text
Category 1 ← N Product 1 ← N Variant
Category 1 ← N AttributeDefinition
Category/Product/Variant → own JSON attribute map
```

Use native bidirectional Category.products (`mappedBy: category`) ↔
Product.category (`inversedBy: products`) and Product.variants (`mappedBy: product`)
↔ Variant.product (`inversedBy: variants`). Child parent selectors are writable;
inverse collections are read-only through native Content Manager metadata and
server rejection of caller-authored inverse changes (unchanged echoes are not
changes). AttributeDefinition.category is a unidirectional many-to-one and must
retain a link to the category draft. Normalize native relation commands and
physical/logical IDs to one intended logical parent before validation; reject
conflicting targets instead of silently choosing one. Since native non-D&P
relations may link to both category versions, deduplicate by documentId and
require the draft anchor after every affected operation. Find dependents through
owning relations, including retained drafts.

## Category — `plugin::commerce.category`

| Field | Native representation | Rule |
| --- | --- | --- |
| documentId | Strapi identity | Stable across snapshots |
| name | string | Nonblank when supplied, required to publish |
| attributes | JSON object, default `{}` | This category's category-level definitions |
| products | inverse one-to-many | Native relation synchronization; read-only to callers |
| publication metadata | native D&P | Draft default, explicit publish/unpublish |

A category may have no products. Public category listings return complete valid
published categories even without a public product. No hierarchy or inheritance.

## AttributeDefinition — `plugin::commerce.attribute-definition`

| Field | Native representation | Rule |
| --- | --- | --- |
| documentId | Strapi identity | Administrative identity |
| category | many-to-one Category | Required on save; existing logical category, retained draft anchor across unpublish/republish |
| key | string | Identifier matching `[A-Za-z][A-Za-z0-9_]*` |
| level | enumeration | `category`, `product`, `variant` |
| valueType | enumeration | `string`, `integer`, `number`, `boolean` |
| required | boolean | Default false, no coercion |

Unique category + level + key tuple, checked under the mutation lock. No public
endpoint, executable expressions, enum options, inheritance or schema generation.
Maps use definition keys; reject unknown keys, unsafe object keys (`__proto__`,
`prototype`, `constructor`), null, arrays and nested values. Omitted key means
absent value. Strings stay strings; a required string must be nonempty. Numbers
are finite JSON numbers; integers are safe JSON integers; booleans are booleans.
Zero/false satisfy requiredness. Never coerce `"true"`/`"12"`/`12` to another type.

New drafts may omit required values until publication. Definition creation/edits
must preserve all saved records: adding/tightening requiredness fails if any
affected draft/published record lacks the value. For a required category value on
an existing category: define it optional, fill the value, then require it. Product
and variant required definitions can be created before those records exist.

Key/category/level changes require no stored references to the old identity and
valid prospective records. Type/requiredness changes revalidate the affected set.
Delete fails while any stored value references the definition, even if optional.
No operation silently renames, discards or migrates values.

## Product — `plugin::commerce.product`

| Field | Native representation | Rule |
| --- | --- | --- |
| documentId | Strapi identity | Stable external identity |
| category | many-to-one Category | Exactly one existing logical category on every save |
| name | string | Nonblank when supplied, required to publish |
| attributes | JSON object, default `{}` | Product-level definitions of its snapshot's category |
| variants | inverse one-to-many | Native relation synchronization; read-only to callers |
| publication metadata | native D&P | Draft default |

Create the product draft before variants; it may temporarily have zero. Product
publication requires a published category and at least one complete valid stored
variant belonging to it; that variant may still be a draft. Public visibility
additionally requires a published variant. The direct sequence is category →
product → variant, without a circular product/variant publication prerequisite.

Parent reassignment is rejected while that child has a published snapshot;
unpublish it first, validate the prospective category/product and affected variant
values, then explicitly publish. Unchanged logical documentId assignments are
allowed. This keeps draft/published parent identity consistent for native inverse
reconstruction. No implicit translation or descendant reparenting.

## Variant — `plugin::commerce.variant`

| Field | Native representation | Rule |
| --- | --- | --- |
| documentId | Strapi identity | Logical SKU owner |
| product | many-to-one Product | Exactly one existing logical product on every save |
| sku | string, nullable in incomplete draft | Nonempty, no surrounding whitespace; globally unique exact string across other documents |
| attributes | JSON object, default `{}` | Variant-level definitions of its parent product's category |
| priceAmount | text, nullable | Exact nonnegative decimal string |
| currency | string, nullable | Uppercase ISO 4217 code in bundled current reference |
| stock | native integer, nullable | 0–2147483647, no string/fraction coercion |
| publication metadata | native D&P | Draft default |

SKU is case-sensitive, without normalization: `SYN-A` and `syn-a` differ. Another
document's `SYN-A` is rejected even across category/draft boundaries. If an owner's
draft/published SKUs differ, both stay occupied. Unpublish retains its draft SKU;
discard/republication frees a replaced snapshot's SKU only if no remaining
snapshot holds it. Delete frees it only after successful commit. Ownership checks
run under the exclusive lock in [plan.md](./plan.md), excluding documentId rather
than one physical row ID.

## Embedded Price and Inventory concepts

Fields on Variant, not extra persisted entities. Price grammar:
`^(0|[1-9][0-9]*)(\.[0-9]+)?$` in a JSON string. Valid: `"0"`, `"49.90"`,
`"0.001"`, `"9007199254740993.01"`. Reject negatives, signs, exponents, whitespace,
commas, empty/non-finite strings and JSON numbers. Preserve valid digits exactly;
no fixed minor-unit precision, rounding or arithmetic. Framework request-size
limits apply. Standard text input/storage avoids Strapi numeric conversion.

A draft may omit both amount and currency; either without the other is invalid.
The pair can be cleared on a draft, leaving it incomplete, while the published
snapshot stays unchanged. Missing stock/SKU may remain draft-incomplete; invalid
supplied data always fails. Publication requires all commercial fields and exactly
one amount/currency pair. Stock zero is valid: eligible public stock > 0 means
`availability: available`, zero means `availability: unavailable`. No stock
reservation, decrement or order behavior.

## Publication state transitions

| Operation | Validation | Result |
| --- | --- | --- |
| Create | Parent existence, supplied data; reject direct Document Service create with published status | Private draft (Category/Product/Variant); immediately effective AttributeDefinition |
| Save draft | Merged candidate, supplied values and affected graph | Draft saved, published snapshot retained |
| Publish | Complete entry, required attributes, published parent; product needs a complete stored variant | Native published snapshot created/replaced atomically |
| Unpublish | Authorized operation under mutation lock | Published snapshot removed, draft retained, descendants effectively hidden |
| Discard changes | Restored candidate and both-snapshot invariants | Native draft restored from published |
| Clone | New draft obeys rules; variant needs a different SKU | New private document or rejection |
| Delete | No invalid surviving relations/values | Whole logical document removed or rejected |

Variant publication requires its completeness and a published product/category
chain. Native publication can otherwise omit missing published parent relations,
so reject that case explicitly. Publishing a parent does not publish child content.
Unpublishing the last public variant hides the product without destroying data.
All lifecycle paths, including status-bearing updates and bulk native operations,
use the mutation boundary. An explicit authorized native Publish request may
create/update the draft and publish it in the same outer transaction; an ordinary
create/save does not publish. Errors preserve existing values through rollback,
including failure of a middleware postcondition inside an existing transaction.
A discard that would erase a retained logical parent while the parent is
unpublished must be rejected; do not reconstruct an invalid draft manually.

Native parent unpublish removes its published physical row and attached joins;
the draft's logical associations survive. Bidirectional inverse relations let
parent republication reconstruct links to already-published children. Validate
these affected associations before publication; do not copy draft child content
or automatically publish children. During parent unpublication an absent physical
published link is permitted only with its retained unchanged logical association;
it is never a public-read fallback to draft values. Deletion/reference checks
must still consider those retained associations. Owner must prove this native
unpublish/republish behavior on the target version.

## Deletion and relationship integrity

- Reject category deletion while any Product snapshot or AttributeDefinition refers
  to it; no cascade/detach.
- Reject product deletion while any Variant snapshot refers to it.
- Reject any mutation that would leave a retained published product without
  a complete stored variant, including deletion, reassignment, or clearing the
  last complete draft when there is no complete published variant. Unpublish the
  product first when removing its last complete stored variant.
- Reject definition deletion while any stored map references it. Required values
  cannot first be removed from a published entry: safely relax requiredness or
  unpublish/edit before removing values/definition.
- Reject disconnecting mandatory parent relations or reparenting that invalidates
  stored values. Reparent only after unpublishing the child, then explicitly
  republish. Validate all affected draft/published values and native inverse updates.
- Permitted unreferenced deletion changes only that logical document; no silent
  dependent loss. Native join cleanup alone is not business integrity.

## Public eligibility

Within the shared read lock, select published versions and current definitions:

1. Category is published, complete and valid.
2. Variant is published, complete and valid, with a valid published product and
   eligible published category through that product's published relation.
3. Product is published, complete and valid with an eligible category and at
   least one eligible variant. Return only eligible variants of that product.

The variant predicate validates product fields without recursively asking whether
that product has a public variant; product eligibility then checks variant
existence. Apply identically to list, detail and nested data. Unknown/hidden/invalid
products share the generic public 404. Exclude physical IDs, editor identities,
timestamps, definitions, draft snapshots and unrestricted relations. See
[OpenAPI](./contracts/openapi.yaml).
