# Membership and Compatibility Contract

**Status**: proposed bounded extension for explicit PLAN approval. The existing
Document Service-only caller interface remains. This contract proposes a narrow
internal native database maintenance exception; it is not permission for callers to
bypass guards. Native-only alternatives and necessity are in [research R2](../research.md#r2--publication-isolation-and-independent-publication).

## Authorities and invariants

1. Product draft `collections` is the native editing authority. The saved draft
   private JSON is its complete canonical set of logical collection IDs.
2. Published private JSON is public membership authority. It is changed only by
   successful Product Publish or explicit Collection Delete. Product Save,
   Collection Save/Publish/Unpublish and target-row replacement never replace it
   from Product draft data.
3. A public match requires a sanitized published Collection and the existing fully
   eligible published Product with that Collection ID in its published JSON.
   Physical published relation presence is neither required nor sufficient.
4. First collection publication and unpublish/republish restore public logical
   membership without Product Publish. This does not rebuild native published join
   rows; CM's native Published-tab relation list can omit an unpublished target or
   a target first published after the product. The supported public membership
   view is the new catalog API. Draft selection remains complete in native CM.
5. Every stored membership ID refers to a retained Collection draft anchor. A
   Collection can be unpublished without losing that anchor. Deletion removes the
   ID in both Product states and never deletes Products or other memberships.
6. No content/variant/price/SKU/category mutation follows from collection lifecycle.
   Existing catalog validation, parent anchoring, visibility, rollback and RBAC
   remain in force.

The native Published-tab limitation is an explicit design tradeoff for review,
not an assertion that the Owner approved it when rejecting product republication.
If complete native published inverse/selector restoration is required too, this
proposal needs revision before implementation; it must not be added silently.

## Atomic mutation protocol

All supported mutation entry points use existing `catalog-mutation.ts` middleware,
exclusive lock `(1668246893, 1)`, READ COMMITTED and the full-operation savepoint.
All reads/updates below are sequential and use its active transaction. Complete
existing graph validation before/after; include new snapshot postconditions before
return. Failure rolls back native mutation and maintenance together, even inside
an outer trusted transaction that catches the failure. No asynchronous follow-up.

| Action | Required processing inside that boundary |
| --- | --- |
| Product create/update | Discard caller private-field input; existing validators; native write; reread resulting draft by logical ID, with complete native collections; resolve retained Collection draft IDs; canonicalize IDs; stamp only that draft JSON; verify equality and unchanged published JSON |
| Product publish | Validate saved draft relation and snapshot equality before native publication; existing catalog completeness rules; native Publish copies JSON even when targets lack published rows; verify published JSON equals captured draft set; never infer it from resulting published joins |
| Product clone | Existing native clone/integrity rules; derive resulting new draft snapshot from resulting complete native draft relations; no new publication |
| Product discardDraft | Capture published JSON before native action; native discard; resolve those logical IDs to existing Collection drafts; restore only resulting draft collections and JSON; verify equality; do not derive restoration from incomplete published joins |
| Product unpublish/delete | Native version/link deletion; existing graph rules; no unrelated Product snapshot writes |
| Collection create/update/publish/unpublish/discard/clone | Explicit Collection validator/dispatch; native behavior; no product snapshot writes; native replacement may remap physical relations without affecting logical JSON |
| Collection delete | Identify affected Product physical rows in both states; native delete all Collection versions/links; remove only this ID from each captured JSON array; verify no remaining reference, no other field/membership/status change |

Native bulk actions call per-document operations within native transactions; retain
their authorization and atomicity. Do not introduce a second bulk write path.
Snapshot validation treats absent/null legacy values as []; malformed non-null
values fail closed. Caller-supplied snapshot values are removed before native persistence, including
any harmless native form echo; do not reject an otherwise valid native save merely
because such an echo was supplied. No client-supplied actor, physical ID or unpublished
Product data can become published membership evidence.

## Permitted internal maintenance proposal

One focused server helper may use native database primitives on Product by an
already-resolved physical `id` for exactly:

- Draft JSON stamping after create/update/clone.
- Draft relation `set` to already-resolved Collection draft physical IDs and JSON
  restoration after Discard. Omit every other Product field.
- JSON removal of a deleted Collection ID from affected draft/published rows.

Use the metadata-aware native query builder for JSON-only updates, with the
canonical array serialized as JSON using the pinned JSON-field storage format.
It maps the attribute to its column but does not invoke entity lifecycles or add
timestamps. For Discard's relation set use the native entity-manager relation
updater with the active transaction and only the collections relation; do not
call the entity update method. These are pinned lower-level native interfaces.
Ordinary Query Engine update invokes the timestamp subscriber and unconditionally
changes updatedAt, so it cannot satisfy this membership-only write set.

These calls join the active Strapi transaction; do not instantiate another Strapi
instance/connection or issue raw membership SQL. They are beneath the existing
Document Service guard, with no public export/endpoint or global skip flag. Scope
physical rows by UID/documentId/status and validate them before mutation. Verify
that maintenance preserves all other fields and native timestamps/audit data.
Do not disable global lifecycle subscribers or expand the write set. Native lifecycle audit/publication
behavior for the outer operation remains authoritative.

The helper must not call a guarded public `update(status: published)` to change
snapshots: that operation is already forbidden and could republish draft content.
No arbitrary callbacks to bypass the boundary. Unit fakes prove call ordering and
write sets only; real transaction/JSON/native-action proof belongs to Owner.

## Existing contracts preserved

- Category/Product/Variant and attribute-definition relationships/requiredness,
  native page-based typed editor, hidden-field preservation, safe native error paths.
- Published-parent chains, no public draft fallback, reparent restrictions,
  definition/list conflict rules, last-complete-variant/SKU ownership.
- Exact decimal price strings, ISO currency, stock and zero-stock availability.
- Existing category/product list/detail routes, query grammar, DTO keys and
  eligibility-before-pagination; no collection fields added to those DTOs.
- Existing shared/exclusive catalog lock, savepoint rollback and coherent reads;
  no added lock namespace, retries, queue, cache or partial-success fallback.
- No generated Content API CRUD; GraphQL Shadow CRUD suppression includes the
  new UID if optional GraphQL is enabled. No optional GraphQL runtime PASS claimed.
- Native schema sync only under Owner's approved stopped-host procedure; no ABS,
  production, secrets, deployment or npm publication changes.

Authority: [Feature 001 OpenAPI](../../001-commerce-catalog/contracts/openapi.yaml),
[Feature 001 administration](../../001-commerce-catalog/contracts/administration.md),
[Feature 002 compatibility](../../002-configurable-attribute-editor/contracts/compatibility.md).
Issue #4's release gates remain open.
