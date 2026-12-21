# Data Model: Configurable Attribute Editor

**Status**: proposed target model, no schema/data mutation in PLAN.
**Authority**: approved [SPEC](./spec.md), Feature 001 accepted baseline,
Constitution 1.0.0. Current/target changes are explicit below.

## Identity, storage and scope

Retain the four existing UIDs and collection names, documentId and physical row
IDs, existing native owning/inverse relations, category draft anchors and D&P
settings. No new content type, value table, join or versioned definition model.

```text
Category 1 ← N Product 1 ← N Variant
Category 1 ← N AttributeDefinition (immediately effective, non-D&P)
Category/Product/Variant.attributes = existing JSON map of typed scalar values
```

Category fields resolve from that saved readable category. Product fields resolve
from its candidate category; variant fields resolve from its candidate product's
saved draft category. Native relation IDs are only candidates; positively confirm
readable parent/category draft identity through native detail before querying scope. A missing/disconnected/unreadable parent is not an unrelated
or default category. Server parent validation stays mandatory even for drafts.

## AttributeDefinition — `plugin::commerce.attribute-definition`

| Field | Current | Proposed target / invariant |
| --- | --- | --- |
| documentId, id | Native identity | Unchanged; no re-creation |
| category | Required existing logical category relation | Same retained draft anchor |
| key | Existing technical string | Same grammar `[A-Za-z][A-Za-z0-9_]*`, unsafe keys rejected; JSON map key |
| level | category / product / variant | Same scope; no inheritance |
| valueType | string / integer / number / boolean | Same enum and scalar rules |
| required | Boolean, default false | Same incomplete-draft/publication and tightening rules |
| displayName | Absent | New optional nullable native string; absent/null/empty displays key; label only |
| allowedValues | Absent | New optional nullable JSON custom field; null/absent = no list; array = configured typed scalar choices |

Unique tuple category + level + key remains checked under the existing lock.
The separately configurable label never changes a key, ID, value or public
response. Existing permitted unreferenced identity edits retain Feature 001
validation; a referenced identity cannot be renamed/moved by changing a label.
Display fallback is computed, not a row backfill. Native field permissions may
hide the configured label, in which case only an otherwise readable key may be
used; never fetch a privileged label.

`allowedValues` is an array of values of valueType, not option IDs or objects.
Allowed examples: `['S', 'L']`, `[0, 12]`, `[0, 1.5]`, `[false, true]` (shown here
as notation, persisted as JSON). No mixed types, null elements, nested structures,
unsafe integers or non-finite numbers. Duplicates have no extra membership meaning;
no new uniqueness requirement. Native size limits apply; no arbitrary list cap.

An empty array is explicitly configured with no permitted supplied value; it is
not a legacy/no-list default. A required field with no selectable valid value
cannot publish until configuration is corrected. Empty strings remain strings;
a required supplied empty string is invalid under the existing rule even if it
appears in a configured list. UI feedback must explain that rule.

Membership uses strict typed scalar equality after type validation. No conversion
of `'0'` to `0`, `'false'` to `false` or stored scalar to a choice ID. Missing/null
metadata both disable membership checks, but a malformed supplied non-array
metadata value fails definition validation. JSON text from a native input may be
decoded once at its transport boundary, never recursively or by coercing elements.

## Existing value maps

Category/Product/Variant `attributes` retains its existing field and JSON column,
default `{}` and D&P ownership. Proposed source schema uses native `customField`
metadata with registration type `json`, normalized by Strapi before database
metadata creation. No per-definition physical schema generation.

| Meaning | Stored representation | UI behavior |
| --- | --- | --- |
| Absent | Key omitted | Explicit unset; required warning allowed in draft |
| Zero | JSON number `0` | Retained and satisfies numeric requiredness |
| False | JSON boolean `false` | Retained and satisfies boolean requiredness |
| Empty string | JSON string `""` | Retained; valid only when existing required-string rule allows |
| Present scalar | string / safe integer / finite number / boolean | Correct typed input or one choice |
| Null/nested/unknown key | Invalid supplied value | Rejected; existing valid state unchanged |

A transient invalid numeric string is not a stored scalar: the UI retains its
visible raw text and places null in the pending map key or option-array element
so native Save/Publish cannot persist the prior scalar or accidentally omit it.
Null at an individual supplied key/option is always rejected; this is distinct
from intentionally disabling the entire allowedValues list with null. Native
reset/discard removes the transient UI state.

UI data loading, permission changes and scope changes are not data mutations.
Retain all map entries until an explicit value edit/clear. If a parent candidate
makes an old readable key incompatible, show the key/value and repair reason
without dropping it. No saved/unsaved attribute is silently translated to a new
category, type or allowed choice. A definition unavailable to the user does not
make its stored key disposable. Native root `attributes` permission remains the
access boundary; there is no invented per-map-key role system.

## Server candidate transitions

All transitions below enter the existing transaction/lock/savepoint boundary.

| Transition | Required decision |
| --- | --- |
| Legacy row read | display fallback key, no list constraint; no writes |
| Name-only edit | Change metadata only; preserve identities/maps and existing incomplete drafts |
| No list → list, list replacement/removal | Validate definition and every affected saved draft/published map; reject incompatible supplied values; removing restriction preserves values |
| Type change | Validate options and all affected saved maps using proposed type; reject, never convert |
| Optional → required | Reject if any affected saved snapshot lacks value, including drafts; existing required-string rule retained |
| Key/category/level change | Reject if old identity referenced; otherwise existing prospective-scope checks and uniqueness apply |
| Definition removal | Reject while any saved snapshot references key; no value deletion |
| Product category change | Existing published-product unpublish prerequisite; validate candidate product map and every affected variant snapshot in new scope |
| Variant product change | Existing published-variant unpublish prerequisite; validate new category scope and retained complete-variant requirements for old/new products |
| Incomplete draft save | Absence allowed, invalid supplied values/list membership rejected; published snapshot unchanged |
| Publish / republish | Complete valid map and existing name/commercial/parent/variant requirements; explicit native authorization |
| Unpublish / discard / clone / delete / bulk | Existing graph/anchor/SKU/rollback invariants apply; no bypass of new membership checks |

Definitions remain immediately effective. Invalidating a published value is not
permitted simply because an administrator intends to repair its draft later.
Perform explicit compatible repairs in both relevant snapshots (unpublish where
required) before retrying the metadata/parent change.

## Internal conflict information (not persisted)

Validation can attach model, documentId, snapshot and key to an internal conflict.
This supports reporting all readable affected records, rather than a path without
an owner. No conflict table, history service or new endpoint. At native-admin
serialization, check the current actor's entity/field read conditions and sanitized
output; only safe record references and paths can appear in messages/details.
Hidden conflicts still block the mutation but yield a generic edited-field reason
without hidden IDs, fields, values or counts. See the administration contract.

## Compatible upgrade

1. Future implementation retains all table/field/collection/relation names and D&P
   options. Register custom fields before conversion; only two new nullable
   metadata columns differ in the normalized database model. Do not add a new
   not-null requirement, default empty list, uniqueness constraint or row rewrite.
2. Native Strapi schema synchronization handles the additive change on a stopped,
   Owner-controlled disposable host/copy retaining its schema history and a
   recoverable pre-upgrade snapshot. Preserve the existing Feature 001 validation
   environment unless its use is separately approved by Owner. No custom
   migration runner or bootstrap backfill is required for this model.
3. Legacy null metadata is interpreted without updating rows. Existing attributes,
   IDs, both snapshots, join rows/anchors, publication state and public DTOs must
   match before/after the upgrade. Existing labels fall back to key; unrestricted
   typed inputs work immediately.
4. Explicit later configuration uses normal guarded definition operations. Adding
   a list does not convert or clean legacy values; it fails if any stored value is
   incompatible. Name-only configuration cannot change stored attribute keys.
5. Owner validates clean install, upgrade with existing synthetic records and
   repeated startup. A second start must not rewrite definitions/maps or create
   duplicate rows/relations. Audit metadata from explicit subsequent edits is
   separate from the no-backfill upgrade comparison.

This is a forward-compatible source design, not proof of actual DDL execution or
migration success. Inspect the normalized source-schema delta before startup;
native startup applies its actual database diff automatically. Inspect resulting
schema/DDL evidence on the disposable copy. Re-created/renamed/dropped existing
commerce columns or tables block acceptance and require correction before any
further upgrade attempt. Do not claim a safe downgrade: an older schema may drop
new metadata. Use the Owner's disposable pre-upgrade snapshot for recovery,
never a production restore.
