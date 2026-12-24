# Data Model: Commerce Brands

**Status**: PLAN proposal; no schema or migration implemented.
**Authority**: [approved requirements](./spec.md), pending Architect review.

## Logical identities and relationships

Strapi `documentId` is the logical identity across Draft & Publish physical
versions. Physical row IDs and join rows are internal. No i18n or custom ID.

```text
Category 1 ← N Product 1 ← N Variant
                     N → 0..1 Brand
```

Product owns a native optional, unidirectional many-to-one Brand relation for
native Content Manager draft editing. Brand has no inverse Product field. A
private Product `brandDocumentId` is the logical association snapshot used to
preserve and resolve association when an unpublished Brand has no published row.
It is not a public field or caller write surface. Native relation and snapshot
are checked for consistency on supported lifecycle transitions. A Product may
have neither relation nor snapshot. Existing Products remain so after upgrade.

## Brand — `plugin::commerce.brand`

Native plugin collection type, Draft & Publish enabled, standard Content Manager.

| Field | Native representation | Rule |
| --- | --- | --- |
| `documentId` | Native Strapi identity | Stable logical Brand ID; public identifier |
| `name` | string | Draft may be incomplete; nonblank for publication; globally unique across every draft/published version of other Brands after trim and case-insensitive normalization |
| `slug` | UID (string storage), targetField `name` | Draft may be incomplete; nonblank for publication; same cross-version uniqueness rule as name |
| `logo` | optional single image media | No file is allowed; public only when Brand is published and media is public under existing media policy |
| `description` | optional text | No value is allowed; public only for a published Brand |
| `unpublishBehavior` | enum | `keep-products-visible` default; `hide-products`; `detach-products`; exactly one value |
| `publishedAt` | native Draft & Publish metadata | Published/unpublished Brand visibility |

Unique comparison enumerates both statuses and excludes all physical versions
with the candidate's own `documentId`. A normalized value used by any version of
another logical Brand remains occupied. Proposed normalization trims surrounding
whitespace and uses one pinned case-insensitive Unicode normalization in all
validation paths. Do not rely on physical-row database uniqueness or collation.

The latest saved draft `unpublishBehavior` controls an unpublish action, including a
draft-only change on a currently published Brand. While Brand is unpublished,
editing the draft behavior applies immediately to public Product visibility.

## Product addition — `plugin::commerce.product`

| Field | Native representation | Rule |
| --- | --- | --- |
| `brand` | optional unidirectional many-to-one Brand relation | At most one logical Brand; can be cleared; assignment to unpublished Brand allowed for Keep/Hide and rejected for Detach |
| `brandDocumentId` | private nullable string logical ID snapshot | Server-maintained; input discarded; draft value follows complete native draft relation; published value is public association authority |

Keep the existing Product category, variants, attributes, media, publication and
commercial fields unchanged. Brand association does not impose a new publication
requirement on Products. The public Product projection has optional `brand`,
omitted if no published Brand can be resolved. Existing product eligibility is
unchanged except where Hide intentionally filters a Product tied to an
unpublished Hide Brand.

## Lifecycle and status semantics

| Event | Association and visibility result |
| --- | --- |
| Product draft save/clone | Native relation is saved; server derives and stamps draft logical Brand ID. Published Product snapshot is unchanged. |
| Product publish | Draft ID snapshot is validated and copied to published Product. Native relation may not have a physical published target; logical association remains in snapshot. Product is otherwise governed by existing publication checks. |
| Brand publish | No Product write. Public Brand is eligible for Brand endpoints and Product brand projection. Retained logical associations resolve to its published row. |
| Brand unpublish / Keep | Keep draft and published Product logical IDs and draft native links; a physical published link may disappear. Products remain eligible by existing rules; Brand is omitted from all public output. |
| Brand unpublish / Hide | Keep links and Product own status. Suppress matching eligible Products from every public Product route while Brand remains unpublished and draft mode is Hide. |
| Brand unpublish / Detach | Atomically remove Brand logical ID and native relation from every affected Product draft and published physical row; preserve all other Product data/status. Republish never recreates it. |
| Change mode while unpublished | Use the current draft mode for public filtering immediately. Previously detached associations stay absent. |
| Change unpublished mode to Detach | Immediately atomically remove remaining association from Product draft and published physical rows; preserve Products, other fields and statuses. Failure retains previous mode and all associations. |
| Change draft mode while published, then unpublish | Current draft mode controls that unpublish action (Owner clarification). |
| Brand physical delete | Regardless of mode, atomically clear the Brand association from draft and published Product rows, preserve all Product data/status; native Brand delete precedes cleanup within the same transaction. |
| Failure during Detach | Roll back Brand unpublish and every relation/snapshot write. All prior Brand/Product state remains. |

## Global uniqueness algorithm contract

For each supplied/effective name and slug candidate, inspect all Brand draft and
published values under the shared exclusive catalog lock. Normalize by trim and
case-insensitive comparison. A match conflicts if it belongs to a different
logical `documentId`; same-Brand versions are ignored. Validate the candidate
draft on saves and the resulting published candidate on Publish. The all-version
rule means an old published value remains reserved even after another Brand's
draft changes, until that published value is replaced or removed.

## Schema and data migration impact

Additive native schema: Brand content type/table, Product relation storage, and
nullable Product logical Brand ID snapshot. No existing product receives an
inferred Brand; null or absent snapshot means no Brand. No backfill, custom DDL,
seed/reference migration or destructive schema change is proposed. Strapi native
schema sync is the sole schema owner. Owner must prove fresh install, upgrade of
recoverable existing data and repeat startup before final acceptance; this PLAN
contains no such proof.

## Public data invariants

- Never expose private Brand ID snapshot, physical IDs, draft fields, or hidden Brand data.
- Brand list/detail return only published Brand rows that satisfy required public fields.
- Public Product `brand` is emitted only from a published Brand row.
- Hide mode excludes the Product before pagination and across all product-returning routes.
- Keep mode leaves Product eligibility alone and suppresses only the unpublished Brand projection.
- Products without a Brand preserve existing public behavior and omit `brand`.
- Existing Product/category/collection/variant/media contract fields and filters remain unchanged.
