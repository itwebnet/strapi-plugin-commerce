# Brand Lifecycle and Association Contract

**Status**: PLAN proposal. It narrows the [approved feature requirements](../spec.md); it is not implementation approval.

## Authoritative state

- Product native draft `brand` relation is the administrative selector.
- Product draft `brandDocumentId` is the complete server-derived logical draft association.
- Product published `brandDocumentId` is the public logical association. Physical joins are not sufficient evidence when a Brand has no published row.
- Brand `documentId` identifies both D&P rows. Public Brand content always comes from a published row.
- Brand `unpublishBehavior` in the latest saved draft controls unpublication and, while unpublished, the Hide/Keep decision.
- Caller-supplied private snapshots and physical row IDs are never accepted as association authority.

## Mutation protocol proposal

Every supported Product/Brand mutation enters the existing guarded Document Service boundary and exclusive catalog transaction: lock `(1668246893, 1)`, READ COMMITTED, sequential work and a full-operation savepoint. Keep native permissions and bulk authorization. No asynchronous cleanup or second write endpoint.

| Action | Required operation within the existing boundary |
| --- | --- |
| Product create/update | Discard caller snapshot input; validate the proposed Brand logical target and unpublished-mode rule; perform native write; reread saved draft relation; stamp only draft snapshot; verify published snapshot and other Product fields/status unchanged. |
| Product clone | Preserve existing clone rules; derive snapshot from resulting complete draft relation; remain draft. |
| Product publish | Validate draft relation/snapshot equality and target logical Brand existence; native Publish; verify published snapshot equals captured draft ID. Do not require a published Brand row for association retention in Keep/Hide. Detach mode rejects assignment while Brand is unpublished. |
| Product discard | Capture published logical Brand ID; run native discard; restore draft relation to its Brand draft anchor and snapshot if the Brand still exists; otherwise reject/roll back if restoration cannot preserve the required relation. The exact native selector behavior is Owner acceptance. |
| Brand create/update | Validate supplied/current values, required-on-publish fields and uniqueness against all draft/published rows of other logical Brands. Do not write Products for ordinary Brand saves. |
| Change mode on unpublished Brand | Apply Keep/Hide to public reads immediately. Changing to Detach immediately clears remaining Product relation/snapshot references from both statuses in the same full-operation savepoint; a failure rolls back the mode change and all cleanup. Switching away from Detach never reconstructs prior references. |
| Brand publish | Validate complete name/slug and all-version name/slug uniqueness; native Publish; verify published Brand data. No implicit Product write. |
| Brand unpublish / Keep or Hide | Capture draft mode before native action, use the captured current draft mode, then native unpublish. Do not explicitly write Product rows; native removal of a physical published join is permitted while logical IDs and draft links remain. Shared public reads evaluate published Product snapshots against the now-unpublished Brand and current draft mode. |
| Brand unpublish / Detach | Capture all Product draft/published rows whose logical snapshot names this Brand; execute native Brand unpublish; sequentially clear only this Brand's native relation and private snapshot in captured physical Product rows; verify no reference remains, other Product fields/statuses unchanged, and Brand is unpublished. Any failure propagates through the full savepoint and rolls everything back. |
| Brand delete | Capture every Product physical version with this logical relation/snapshot; run native Brand delete; clear only matching Product relations/snapshots in both statuses; verify no references and preserved Product contents/status. Same transaction/savepoint. |
| Brand bulk lifecycle | Preserve native bulk authorization/atomicity; process each document through the guarded per-document operation. A failure rolls back the outer batch. |

The exact native database interface for relation/snapshot-only maintenance must be
confirmed against pinned Strapi source and proven not to alter Product
`updatedAt`, creator/editor metadata, unrelated fields or publication state. If
the required write set cannot be met through supported internal Strapi
transaction primitives, stop for architecture review rather than widening it.

## Public projection rules

The public reader holds the existing shared catalog lock and uses published rows for public DTOs. Read internal saved draft Brand mode for unpublished logical Brand IDs under the same lock, without projecting draft fields. A non-null snapshot with missing Brand or invalid mode is an integrity failure and returns generic unavailable (503). Reuse existing Product eligibility, sanitization and DTO projection.

| Brand state/mode | Product eligibility | Product `brand` field |
| --- | --- | --- |
| No logical Brand | Existing behavior | Omitted |
| Published Brand, any mode | Existing behavior | Published Brand DTO |
| Unpublished Brand, Keep | Existing behavior | Omitted |
| Unpublished Brand, Hide | Excluded from all product-returning routes | Not returned |
| Unpublished Brand, Detach | Association should already be absent atomically | Omitted if no association |

Apply the exact same Hide predicate in product list/detail, category-product,
collection nested Product, and brand-product reads. Eligibility, mode filtering,
deduplication and stable identity ordering precede pagination and `hasMore`.
Unpublished Brand list/detail return generic unavailable 404/not-present behavior.

## Global uniqueness contract

Name and slug are checked separately over all Brand draft and published rows.
Comparison trims leading/trailing whitespace and ignores letter case. Exclude
both statuses for the same logical `documentId`; any match in any status of
another logical Brand is a conflict. Enforce for save and publish under the
existing exclusive catalog lock. This design assumes supported catalog mutations
use the guarded boundary; direct database/import writes are outside that
interface.

## RBAC and privacy

Use native Content Manager content-type/action, field and entity permissions for
Brand and Product. Do not automatically grant new privileges. Product private
snapshot is hidden and non-editable in Content Manager and stripped from caller
input. Public controllers remain anonymous read-only handlers returning strict
allowlisted DTOs only. No generated CRUD or GraphQL exposure; add Brand to the
existing optional GraphQL Shadow CRUD suppression registry.

## Compatibility and failure invariants

- Existing unbranded Product routes and DTO keys remain unchanged; `brand` is absent.
- A published Product associated to an unpublished Keep Brand remains eligible but reveals no Brand.
- Hide filters consistently across every route and does not change `publishedAt`.
- Detach/delete change only the relevant Brand association in both Product statuses.
- Republishing a Detach Brand cannot restore cleared IDs.
- Failed detach/delete leaves Brand and every association in pre-operation state.
- No Brand action changes Product name, category, attributes, variants, SKU, price, stock, media or own status.
