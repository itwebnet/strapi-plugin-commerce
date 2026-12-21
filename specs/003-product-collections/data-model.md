# Data Model: Product Collections

**Status**: Approved design for IMPLEMENT; native runtime validation pending.
Authoritative input: [spec.md](./spec.md), plus the Owner's PLAN decision recorded
in [research R2](./research.md#r2--publication-isolation-and-independent-publication).

## Collection

Native plugin collection-type `plugin::commerce.collection`, proposed table
`commerce_collections`, D&P enabled, no i18n or custom identifier generation.

| Field | Storage / constraints | Meaning |
| --- | --- | --- |
| documentId | Native system-generated opaque stable ID | Logical identity across draft/published rows; API and membership references |
| id | Native physical row identity | Internal only; may change during lifecycle actions |
| name | Native string, required; must contain a non-whitespace character on Save/Publish | Human label; duplicates allowed; never identity |
| publishedAt and native timestamps/creator fields | Native D&P/audit fields | Framework lifecycle and permissions |

No slug, category, attributes, product ownership, ordering field or inverse
products relation. An empty published collection remains publicly readable.
The name validator checks nonblank content without silently trimming/changing the
stored display name. No arbitrary uniqueness or feature-specific length limit.

## Product additions

Existing Category/Product/Variant/AttributeDefinition fields, IDs and relationships
are unchanged; a Product still has one category and its own existing variants.

| Field | Storage / constraints | Authority |
| --- | --- | --- |
| collections | Optional native unidirectional manyToMany to Collection; zero or more distinct logical targets | Native product draft selection; no inversedBy/mappedBy |
| collectionMembershipIds | Nullable native JSON with no database default; the guarded Product create/update path stamps a canonical array of distinct nonempty Collection documentIds sorted by stable identity (empty membership is `[]`) | Private server-derived membership set per Product snapshot |

`collectionMembershipIds` is private to the server, excluded from CM schema with native `visible: false`, hidden through
`config.attributes.<field>.hidden`, with Content API `private: true` and no user
input control. Do not rely on private/layout metadata alone: discard caller-supplied
values before persistence and always derive the field on the server. Do not set `writable: false` without establishing that
native publication still copies the stored value. The design instead permits
native internal copy while discarding caller-authored snapshot data at the outer boundary.

Native relation storage contains physical FKs and framework ordering metadata.
Do not hard-code generated table/index/FK names or treat join order as business
ordering. The JSON duplicates only IDs, never products, variants or commercial data.
It is necessary to retain membership when Collection published target rows are absent.

## Membership and state transitions

A logical membership is `(Product documentId, Collection documentId)` in the
appropriate Product JSON snapshot. Draft relation and draft JSON agree after each
successful product edit. Published JSON records the last successfully published
selection, independently of Collection's current publication state.

| Transition | Draft selection/snapshot | Published membership / visibility |
| --- | --- | --- |
| Product Save | Native relation changes; stamp complete derived draft set | Unchanged |
| Product Publish | Validate saved selection/snapshot; native D&P copies JSON | Replaced by that set, including currently unpublished collection IDs |
| Collection first Publish | No product mutation | Existing published membership becomes visible for eligible products |
| Collection Save | No product mutation | Existing collection name/snapshot remains public |
| Collection Unpublish → Publish | No product mutation | Hide, then restore same published memberships; never use pending Product draft changes |
| Product Unpublish | Retain native draft | No public product/membership |
| Product Discard | Restore draft selection and JSON from published set, resolving existing collection draft anchors | Unchanged |
| Product Clone | Native clone subject to old integrity rules; derive new draft JSON from resulting relations | New product remains private draft |
| Collection Delete | Native deletion removes its joins; remove only its ID from affected draft JSON | Also remove only its ID from published JSON; preserve every other product field/status/membership |

Native Product published join rows are not a complete logical-set ledger and may
be absent for unavailable targets. Public API restoration is derived from the
published JSON and publication gates, without repairing those rows. See
[membership contract](./contracts/membership.md) for invariants and internal writes.

## Public projection

Collection list item is `{documentId, name}`. Collection detail adds a paginated
`products` array using the unchanged Feature 001 Product DTO. Internal JSON,
physical IDs, relations, timestamps, admin fields and definitions are never returned.
Eligibility and stable documentId ordering precede pagination. No fallback from
published membership to draft relations or draft JSON.

## Compatible upgrade

Expected additive delta: new Collection content table, native relation storage and
one nullable Product JSON column. Keep all existing normalized fields, values,
IDs, both snapshots, parent links, attribute maps/scalar kinds and native layouts.
No content backfill, schema reset, custom DDL or old-record republishing.

Legacy absent/null JSON is interpreted as [] because no legacy collections exist;
Product Save stamps `[]` for new empty memberships without a database default or
upgrade backfill. Invalid non-null JSON is an
integrity failure, never a reason to use current draft membership. No public
collection match may be inferred from malformed state.

Owner runs native synchronization on a stopped disposable approved copy with a
recoverable snapshot, then compares schema/data/public output and repeats startup.
A clean install does not prove upgrade. A mismatch stops acceptance; do not clear
schema history or repair/drop existing data to obtain a passing comparison.
