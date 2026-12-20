# Research: Universal Commerce Catalog

**Date**: 2026-12-21 | **Approved input**:
`1d2f1832887a81b4e523570849152f0b7d96e566`, Constitution v1.0.0.
**Status**: technical proposals for PLAN review; no runtime validation.

## Current state and method

Repository evidence: governance, Spec Kit 1.5.1, approved SPEC and its checklist;
no application source, package manifest, runner or earlier implemented feature.
Issue #2 contains prior review/approval evidence. No implementation can be reused;
native Strapi mechanisms are the baseline. Two read-only agents investigated
money/SKU and native catalog/admin. Official documentation, npm metadata and
pinned upstream source were inspected; no package installation, tests or runtime.

## R1 — SDK, versions and native administration

**Decision**: Strapi 5.67.0, official SDK 6.1.1, TypeScript 5.9.3, Node.js 22,
PostgreSQL 17; one external plugin installed locally into a clean host, ordinary
plugin collection-types visible in Content Manager.

**Rationale**: SDK provides scaffolding/build/linking; its major is independent
of Strapi major. Read-only registry metadata identifies exact targets: Strapi
gitHead `47370b27aabf7f809aabd8d1a98d76ef4f94cfb9`, Node engine accepts 22;
SDK 6.1.1 uses TypeScript 5.9.3. Strapi documents PostgreSQL 17 as recommended.
This is a researched validation target, not a tested compatibility claim.

**Alternatives considered**: Host-specific code loses standalone plugin value;
registry publication is excluded; a separate admin duplicates native UI.

**Sources**: [SDK](https://docs.strapi.io/cms/plugins-development/plugin-sdk),
[plugin data/visibility](https://docs.strapi.io/cms/plugins-development/guides/store-and-access-data),
[database targets](https://docs.strapi.io/cms/configurations/database),
[Strapi metadata](https://registry.npmjs.org/@strapi/strapi/5.67.0),
[SDK metadata](https://registry.npmjs.org/@strapi/sdk-plugin/6.1.1),
[create-strapi-app metadata](https://registry.npmjs.org/create-strapi-app/5.67.0).
The published CLI package was read in memory to confirm quickstart flags; it was
not installed or executed.

## R2 — Exact money

**Decision**: Native text field `priceAmount` with strictly validated unsigned
plain decimal string; public `price.amount` is a string. Never convert prices
through Number/parseFloat or silently round. Currency is separate.

**Rationale**: PostgreSQL numeric is exact, but inspected Strapi decimal maps to
NumberField, which converts string inputs and DB outputs through JavaScript
numbers. Exact SQL storage alone does not ensure an exact round trip. Text works
in standard admin without a custom field adapter. No calculation, numeric price
filtering or sorting is required here.

**Alternatives considered**: Float is inexact; native decimal retains conversion
risk; minor units require a scale/amount-bound policy not in SPEC; a custom exact
decimal adapter adds server/admin code for absent requirements. Text cannot supply
native numeric sorting/aggregation: that limitation is explicit. No arbitrary
two/four decimal or precision cap is added.

**Sources**: [PostgreSQL numbers](https://www.postgresql.org/docs/17/datatype-numeric.html),
pinned [number conversion](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/database/src/fields/number.ts)
and [field mapping](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/database/src/fields/index.ts).

## R3 — ISO currency and inventory

**Decision**: Uppercase alphabetic currency code membership in a bundled,
versioned current ISO 4217 currency/funds code set sourced from SIX. Record date
and provenance in implementation; reviewed data updates, no live request-time
lookup. Native integer stock: 0–2147483647; public availability derives from stock.

**Rationale**: SIX is the ISO 4217 maintenance agency; a regex alone accepts
invented codes. Membership adds no legal-tender, payment or rounding policy.
Stock bound is the native PostgreSQL integer limit, not a business sales limit.
Zero is complete valid stock and does not change publication.

**Alternatives considered**: Regex-only currency validation; a live currency
service; currency-specific scales, multiple stocks and inventory ledgers. None
satisfies the requirements more directly than the selected representation.

**Sources**: [SIX code lists](https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html),
[integer range](https://www.postgresql.org/docs/17/datatype-numeric.html).

## R4 — Global SKU with native Draft & Publish

**Decision**: A SKU is owned by a logical variant documentId across all draft and
published snapshots. Under the exclusive transaction lock, reject another owner's
same exact, case-sensitive SKU. No automatic trimming/case conversion. Same-owner
snapshots may repeat the SKU. If draft/published SKUs differ, both stay occupied
until those snapshots are replaced/removed. Missing SKU can remain draft-incomplete;
a supplied duplicate is always invalid.

**Rationale**: Native unique validation skips drafts and queries published values;
it does not serialize competing saves. Plain column uniqueness conflicts with
legitimate D&P duplicates. Compare logical documentId, not a physical row ID.
Do not treat the documentation's general database-guarantee wording as proof of
a generated concurrent catalog-wide constraint.

**Alternatives considered**: unique alone; column.unique; published-only index;
SKU registry. The first three fail logical ownership across drafts. A registry
adds reservation/cleanup state and does not solve definition/delete races.

**Sources**: [D&P unique caveat](https://docs.strapi.io/cms/backend-customization/models),
pinned [validator](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/core/src/services/entity-validator/validators.ts)
and [SQL schema builder](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/database/src/schema/schema.ts).

## R5 — Coherent integrity and rollback

**Decision**: One outer native transaction around validation/mutation, with one
catalog PostgreSQL transaction advisory lock: exclusive for mutations, shared
for multi-query public reads. Nested operations reuse the transaction; plugin-owned queries execute
sequentially. Acquire the lock on the transaction connection and use PostgreSQL
READ COMMITTED for fresh validation reads after lock acquisition. Where a caller
already opened a transaction, use a savepoint around the full guarded operation,
including its postcondition checks, after acquiring the lock. Native validation
stays in place; business guarantees do not depend on UI checks or post-commit
events.

**Rationale**: Transactions group rollback but ordinary isolation still permits
check-then-write races. One lock covers absent-SKU ownership, definitions/values
and references/deletion without a persistent coordination entity. Native context
propagates into Document Service/Query Engine. The pinned database implementation
joins existing transactions without an independent rollback; the repository
write savepoint covers only the core write, not middleware postconditions. A
guard failure must undo its own changes even if a trusted enclosing caller
catches the error. The native Content Manager bulk manager wraps delete, publish
and unpublish batches in a single transaction; preserve this rollback boundary.
Transaction locks release at the outermost end; advisory locking is cooperative,
not protection against unsupported raw SQL.

**Alternatives considered**: Checks outside the write transaction are insufficient;
fine-grained locks add ordering/absent-key complexity; serializable transactions
add isolation/retry coordination; a registry addresses only SKU. Single-lock cost
is contention during writes/scans/reads. Owner must approve this bounded extension
in PLAN. Removing it requires a proven replacement for the same guarantee.

**Sources**: [experimental Strapi transactions](https://docs.strapi.io/cms/database-transactions),
[PostgreSQL advisory locks](https://www.postgresql.org/docs/17/explicit-locking.html#ADVISORY-LOCKS),
pinned [transaction wrapper](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/core/src/services/document-service/common.ts),
[database transaction/savepoint implementation](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/database/src/index.ts),
[Content Manager document manager](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/content-manager/server/src/services/document-manager.ts).
Middleware/transaction/bulk coverage and concurrency require later Owner DB checks.

## R6 — Configurable attributes

**Decision**: One administrative AttributeDefinition collection, unique by category,
level and key; JSON maps on categories/products/variants. Types: string, integer,
number, boolean. No coercion; reject unknown keys and mismatched values. Definitions
are immediately effective and edits must preserve all affected stored draft and
published values. Publication enforces required values.

**Rationale**: Native JSON/enumeration inputs permit no-code category configuration.
Unversioned definitions avoid category schema snapshots disagreeing with
independently published products/variants. Four primitive types suffice without
a rule language or custom UI. Native JSON editing usability remains acceptance work.

**Alternatives considered**: Per-category content-types require schema changes;
definitions embedded in D&P category JSON add version coordination; EAV value
tables add joins/editing workflow; a custom editor is optional and excluded.

**Sources**: [model fields](https://docs.strapi.io/cms/backend-customization/models),
[Content Manager JSON input](https://docs.strapi.io/cms/features/content-manager).

## R7 — Publication, relationships and visibility

**Decision**: Native D&P on the three catalog types, with bidirectional
category/product and product/variant relations. Edit parent assignment only from
the child; inverse collections are read-only in native Content Manager and server
validation rejects caller-authored inverse edits. Reject reparenting while the
child has a published snapshot: unpublish → validated reassignment → publish.
Child publication requires published parents. Product publication needs a complete
stored variant (draft allowed), avoiding a circular publish dependency. Direct
Document Service create-and-publish is rejected; the native explicit Publish
action can save a draft and publish it atomically under its native permissions.
Attribute definitions are non-D&P and retain a relation to the draft category
even when the category is unpublished. Product public visibility additionally
needs a published variant; zero stock remains unavailable.
Draft content edits preserve the published version. Guard all affected snapshots.

**Rationale**: Document Service defaults to draft; reads must explicitly select
published. Root status controls populated relations; nested status is unsupported.
Native publication alone does not prove catalog completeness or ancestor visibility.
Pinned source shows publication can omit missing published relation targets;
unpublish deletes published physical rows while preserving drafts. Unidirectional
D&P child links are not reconstructed simply by republishing their parent.
Native bidirectional inverse relations are included in parent publication and
mapped to existing published children, allowing native relation reconstruction.
Read-only inverse fields and reparent guards avoid silently rebinding a published
child from a differently assigned draft. No custom restoration table/service. The native relation transform can expand a
non-D&P-to-D&P relation to both physical versions or select a specific version.
Validate relation commands using logical IDs before native normalization and
ensure definitions always retain the same category's draft association; deduplicate
native sibling links by documentId. Native UI save/publish and bulk actions retain
their actual transaction boundary, not a bespoke administrative protocol.

**Alternatives considered**: Custom publication boolean; stock-based hiding;
unfiltered populate; cascade unpublish; unidirectional catalog relations. These
replace native behavior, violate SPEC, risk disclosure, alter descendant intent,
or fail to retain the native inverse reconstruction path.

**Sources**: [status and D&P methods](https://docs.strapi.io/cms/api/document-service/status),
[document identity](https://docs.strapi.io/cms/api/document-service),
[middleware](https://docs.strapi.io/cms/api/document-service/middlewares), pinned
[publication repository](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/core/src/services/document-service/repository.ts),
[relation population](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/core/src/services/document-service/utils/populate.ts),
[publication transformation](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/core/src/services/document-service/entries.ts),
[relation attachment](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/database/src/entity-manager/index.ts),
[native editable metadata](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/content-manager/server/src/services/utils/configuration/metadatas.ts),
[native administrative publish controller](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/content-manager/server/src/controllers/collection-types.ts),
[relation target status](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/core/src/services/document-service/transform/relations/utils/dp.ts),
[to-one normalization](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/core/src/services/document-service/transform/relations/utils/xto-one.ts).
Reconstruction is source-derived, not runtime proof; Owner validation is mandatory.

## R8 — Authorization and public API

**Decision**: Native Content Manager operation-specific administrator RBAC. Only
three public GET handlers; no generated content API CRUD or GraphQL exposure.
If GraphQL is already installed in the host, disable Shadow CRUD for all four
commerce UIDs before schema generation using its native extension service; no
new GraphQL dependency or endpoint. Return eligible allowlisted DTOs regardless
of caller privilege, with appropriate
model-aware Strapi sanitization. Hidden/unknown products have the same generic 404.
Allow only pagination query keys, never caller status/populate/fields.

**Rationale**: Admin RBAC differs from end-user permissions. Document Service is
not a permission-aware public response. Schema sanitization also does not compute
catalog visibility. Both projection/eligibility and native sanitation are needed. Pinned GraphQL
source enumerates plugin content-types automatically when Shadow CRUD is enabled;
not registering custom resolvers is insufficient to exclude commerce models.

**Alternatives considered**: Generic CRUD/client population expands exposure;
custom authentication duplicates Strapi; GraphQL/custom admin API adds unnecessary
interfaces.

**Sources**: [RBAC](https://docs.strapi.io/cms/features/rbac),
[Users & Permissions](https://docs.strapi.io/cms/features/users-permissions),
[Document Service warning](https://docs.strapi.io/cms/api/document-service),
[controller sanitization](https://docs.strapi.io/cms/backend-customization/controllers),
[GraphQL Shadow CRUD controls](https://docs.strapi.io/cms/plugins/graphql),
[pinned GraphQL generation](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/plugins/graphql/server/src/services/content-api/index.ts).

## Closure and evidence limits

Every research question has a selected proposal, rationale and alternatives;
SPEC is unchanged and no proposal is treated as approved. Exact currency snapshot and
package lockfile belong to implementation and do not yet exist. Installation,
compatibility, concurrency, lifecycle coverage, standard-admin usability and
non-disclosure remain unproven until Owner validation after static approval.
