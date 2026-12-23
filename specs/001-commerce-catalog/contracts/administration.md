# Administrative and lifecycle contract

**Status**: PLAN proposal. Management uses standard Strapi Content Manager, not
a new stable commerce administrative REST API. Native admin route payloads remain
Strapi-version-specific; public clients use only [OpenAPI](./openapi.yaml).

## Access and supported interfaces

| Caller | Public catalog GETs | Catalog management |
| --- | --- | --- |
| Anonymous | Eligible public DTOs | Denied |
| Authenticated Users & Permissions user / content API token | Same eligible DTOs | No administrator authority; denied |
| Admin lacking the relevant content-type/action permission | Same eligible DTOs | Denied for that action |
| Admin with relevant native RBAC permission | Same eligible DTOs | Permitted action, subject to integrity checks |

Use Content Manager's native create/read/update/delete and publish permissions
for each exposed model. Unpublish follows native publication authorization;
clone/discard/bulk operations must retain their native permission gates. A
read-only administrator cannot gain write rights by calling a native endpoint
directly. A save request cannot grant itself publication permission. Attribute
definitions are administrative content, with their own model permissions.
Do not grant end-user roles catalog mutation permissions or expose generic
content API CRUD. Do not expose commerce models through GraphQL: if the optional
host GraphQL plugin is enabled, explicitly disable Shadow CRUD for every Commerce UID
before schema generation via the native extension service. No GraphQL dependency
is required. Public routes are explicitly anonymous read-only handlers; tokens do
not widen their output.

The canonical public API contract includes the Feature 008 published Brand
collection, detail and products routes, and the optional published `Product.brand`
projection in [openapi.yaml](./openapi.yaml). Existing Product eligibility,
privacy and pagination rules apply consistently to those routes.

Direct raw SQL/Query Engine writes, imports/restores and arbitrary host plugins
are not supported commerce mutation interfaces. An application extending the
catalog must use guarded Document Service operations; a new write path requires
review of permission, validation, transaction and locking coverage.

## Save, publish and relation rules

The authoritative rules are in [data-model.md](../data-model.md). Content Manager
uses ordinary relation, scalar, enumeration and JSON inputs. Category-specific
configuration changes data/definitions, not application code. JSON input is the
minimum scoped editing experience; no custom attribute form is included. When
the native JSON editor submits serialized map text, decode it once at the
mutation boundary, validate the resulting object and persist it as a JSON
object. This does not coerce individual attribute values or permit non-object
roots, malformed JSON, or unknown keys.

Ordinary creates of Category, Product and Variant produce drafts; definitions
are immediately effective. Saving an incomplete draft is allowed, but invalid
supplied data is rejected. First publication requires explicit authorization and
complete merged values. Reject direct Document Service create with published
status. Native Content Manager may create or update a draft and publish it in
one explicitly authorized Publish request, with native permission checks and a
single transaction. Native ordinary create/update routes force draft status;
trusted backend Document Service publication is subject to the same completeness
guard and must not be exposed as an unauthorized administrative route. Draft
edits retain the old published snapshot. Unpublish changes public eligibility
immediately for requests observing the committed state.

Product.category and Variant.product are the owning parent selectors. Native
Category.products and Product.variants inverse fields are read-only in Content
Manager, and caller-authored inverse edits are rejected by the server. Reject
changing a parent's logical identity while the child has a published snapshot;
unpublish the child before a validated reassignment and explicit republication.
Missing or disconnected logical parents are invalid even in drafts. Resolve native
relation payloads to their logical target under the lock; unchanged inverse
echoes are permitted, conflicting targets or actual inverse edits are rejected.
Definitions must retain a draft-category anchor while remaining immediately
effective. Definition changes and all relationship operations validate affected
draft and published data; a failure cannot silently detach children, drop
attributes or alter retained values.
Use optional definition → fill existing values → require definition when adding
a required category attribute. Product/variant definitions may be configured
before their records exist. A product can be saved before its first variant.
After saving a complete variant, publish category → product → variant. Product
publication needs a complete stored variant, not an already published variant;
the product stays absent from public reads until one variant is published.
Child publication requires its published parent chain, preventing native omission
of unpublished target relations. Publishing an entry never publishes its parents
or sibling drafts. Parent unpublish preserves draft associations; native
bidirectional relations reconstruct already-published child links on parent
republication without publishing draft child content. Validate affected inverse
associations and values within the same transaction.

Clone, discard changes, delete and native bulk actions enter the same transaction
and integrity boundary as ordinary CRUD/publication. A copied variant cannot
reuse another logical variant's SKU. Reject discard if it would erase a retained
logical parent association. Keep native bulk delete/publish/unpublish atomicity:
the authorized selected operations execute sequentially within their existing
transaction; a guarded failure rolls back the batch, without partial success.

## Validation errors

Use Strapi's native validation error channel (HTTP 400) for invalid values and
integrity conflicts, with `details.errors` entries identifying field/path,
human-readable message and stable catalog reason code. Examples of reasons:
`SKU_CONFLICT`, `INVALID_PRICE`, `INVALID_CURRENCY`, `INVALID_STOCK`,
`ATTRIBUTE_VALUE_INVALID`, `ATTRIBUTE_DEFINITION_CONFLICT`,
`RELATIONSHIP_CONFLICT`, `INCOMPLETE_PUBLICATION`, `EXPLICIT_PUBLICATION_REQUIRED`.
Field paths include `priceAmount`, `currency`, `stock`, `sku`, `category`,
`product`, or `attributes.<key>`. Preserve valid supplied digits and values;
do not fix input by coercion, truncation or silent deletion.

An administrator should learn what to correct without receiving raw SQL,
connection details or secret values. Unauthorized calls receive native 401/403
(or a non-existent public route); no catalog mutation occurs. Lock/database
failure fails the operation and rolls back; it never falls back to unchecked writes.

## Atomicity and SKU ownership

Each supported mutation obtains the exclusive catalog advisory transaction lock
before validation reads. Check all snapshots of other logical documents for SKU
ownership. Check definition changes and deletion/reparent candidates against every
affected stored snapshot. Execute native operation and affected postcondition
checks in the same transaction. When already inside a transaction, use a savepoint around
the whole guarded operation after acquiring the lock; the native repository
savepoint alone does not undo middleware postcondition failures. Propagate errors,
keep the lock through outermost completion, and never permit a failed guarded
operation's changes to survive even if an enclosing trusted caller catches it.
Native transaction/middleware coverage must be demonstrated for every enabled
bulk/lifecycle path on the pinned version; unit mocks cannot establish it.

Public requests use the shared lock and force published reads. They return only
contract DTOs, with the same predicate for list/detail/nested data. Stock does not
control publication. Unknown, hidden and incomplete products use the same public
404, including when requested by an administrator. A response represents a
coherent committed state while its read transaction holds the lock; no promise
is made that later mutations cannot change availability.

## Compatibility and later acceptance

Target Strapi 5.67.0, SDK 6.1.1, TypeScript 5.9.3, Node.js 22, PostgreSQL 17;
none is yet validated together. The public OpenAPI v1 contract is versioned here;
breaking changes require review and documented compatibility handling. Native
admin internals are not a public commerce integration contract.

Owner acceptance must cover anonymous/end-user/read-only-admin denials, permitted
admin actions, JSON editing for two categories, every lifecycle/bulk path,
exact monetary round trips, concurrent conflicting mutations and public
non-disclosure. See [quickstart](../quickstart.md). No runtime proof during PLAN.
