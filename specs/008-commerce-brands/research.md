# Research: Commerce Brands

**Date**: 2026-12-23. **Baseline**: `693dee2c1b2670d192cfd3acc8b51c59f3f2f8d7`.
**Status**: PLAN evidence/proposal only; no runtime behavior claimed.
**Pinned source**: Strapi `5.67.0`, upstream source commit
`47370b27aabf7f809aabd8d1a98d76ef4f94cfb9`; repository lockfiles and installed
package manifests agree. Constitution `1.0.0`. Engineering Standards v1.0.0,
checkout SHA `8b8cbe276f3a5846e56a1f9fd0d04eff2bf0cff6`.

## Scope and evidence

Read approved Feature 008 spec/checklist and current Commerce source/contracts;
reviewed the relevant approved Feature 003 Product Collections plan, research,
data model, API and membership contract. Inspected Product, Category and
Collection schemas; UIDs/type registration; `catalog-mutation.ts`,
`catalog-integrity.ts`, `catalog-transaction.ts`, `public-catalog.ts`, routes,
controllers and existing unit-test sources. Read pinned installed Strapi package
versions and relevant source maps without importing or booting Strapi. Consulted
official Strapi documentation and pinned upstream source links below.

No test, build, typecheck, installation, service, database, Docker, Strapi or
runtime command was executed. Static source analysis does not prove runtime
transaction or Content Manager behavior. No ABS, production data or secrets were
inspected.

## Decisions and evidence

### R1 — Native Brand and Product association

**Proposal**: Add native D&P Brand with `name`, `slug`, optional image `logo`,
optional `description`, and enum unpublish behavior. Add a Product-side optional
many-to-one Brand relation, without a Brand inverse field, for standard native
Content Manager selection.

**Rationale**: Existing Product, Category and Collection are native content types
managed through standard Content Manager. Product relation gives the required
zero-or-one cardinality and does not scope brands to categories. Feature 003
demonstrates native Product-side relation editing and explicit UID integration.

**Alternative considered**: A Brand-owned inverse collection, custom selector or
membership content type would add write paths and/or create publication
propagation. No approved need justifies them.

### R2 — Logical relation across D&P versions

**Pinned source facts**: Strapi Document Service relation transformation for two
D&P types maps target relation status from source status. Publication builds the
published source from its draft and resolves logical target IDs to the target
status. An unpublished Brand has no published target row to link to. Unpublish
removes the published row. A native physical relation is consequently not a
complete durable logical association across every required Brand/Product
publication sequence.

**Proposal**: Retain native `Product.brand` for draft editing and add private,
server-maintained Product `brandDocumentId` nullable string snapshot. Stamp the
complete logical relation after Product save/clone, have native Product publish
copy it, and treat its published value as the public logical association. Resolve
the ID only against a published Brand for DTO display; do not use draft Brand
fields in public output. This mirrors Feature 003's accepted design shape while
keeping this feature's one-brand cardinality.

**Alternatives considered**: Native-only relation loses physical published links
to unpublished Brand rows. Requiring product republish after Brand publish
contradicts independent lifecycle requirements. Bidirectional relation risks
cross-version reconstruction and draft propagation (Feature 003 research R2).
A membership entity or custom publication ledger is larger. A private snapshot
is the smallest identified mechanism, but is a material architecture proposal
for review, not Owner authorization to implement.

**Content Manager concern**: The native Published-tab relation may not display an
unpublished target. Standard draft editing remains native; Owner must inspect the
real pinned UI before acceptance. No custom admin UI is proposed.

### R3 — Global name/slug uniqueness

**Owner clarification**: Compare all draft and published versions belonging to
all other logical Brands; a value remains occupied while any such version
contains it. Ignore case and surrounding whitespace. Draft/published rows for the
same `documentId` are exempt from conflicting with each other.

**Proposal**: Under the existing exclusive catalog lock, enumerate both statuses,
normalize each present candidate and existing value by surrounding whitespace
trim and case-insensitive normalization, and compare by logical `documentId`.
This gives one serialized write boundary without a physical-row unique index
that would also reject a Brand's own two versions. On a field update validate the
prospective current draft value against all rows of other Brands; on Publish
validate the value being published too. Exact Unicode normalization behavior
must be pinned identically in tests and implementation; database collation is
not the authority.

**Alternatives considered**: A database unique constraint on each physical row
does not implement the all-version logical rule and can reject a same-Brand pair.
Checking only draft or published rows directly contradicts Owner's clarification.

### R4 — Unpublish modes and deletion

**Owner clarifications**: Keep is default; mode is one of three values. A mode
change while unpublished applies immediately. An unpublished Brand accepts
Product assignment in Keep/Hide and rejects it in Detach. Detach removes both
Product versions. Brand deletion clears all Product links regardless of mode.
Any failure during Detach rolls back Brand and association changes. A published
Brand's current draft mode controls its unpublish operation.

**Proposal**: Use the existing guarded Document Service middleware and full
transaction savepoint. For Hide, public Product availability is evaluated from
the published private logical ID and current Brand publication; suppress products
associated with an unpublished Brand configured Hide. For Keep, retain product
eligibility and omit the unpublished Brand DTO. For Detach, capture all affected
draft/published Product physical rows and remove only this Brand's native relation
and private logical reference before the transaction commits. For deletion,
perform equivalent cleanup regardless of mode. Verify native Brand state,
Product status/data, remaining references and error rollback in postconditions.

**Alternative considered**: Changing Product `publishedAt`, hiding through
Product publication changes, deleting Products or asynchronous cleanup violates
approved preservation and atomicity. A second unguarded write API is unnecessary.

### R5 — Public API compatibility

Current public catalog is an anonymous read-only allowlist. It forces published
reads, sanitizes content, validates category/Product/Variant eligibility before
pagination, uses stable document identity ordering and executes under a shared
catalog lock. Product projection is reused across product/category/collection
responses.

**Proposal**: Add Brand list/detail and Brand-products GETs. Add optional Product
`brand` DTO field only when a published Brand is resolvable. Keep absent for
unbranded Products and Products associated with an unpublished Keep Brand. Hide
mode applies before pagination in every Product surface, including Product list
and detail, category products, nested collection products and Brand products.
Detail lookups for hidden/unpublished records use existing generic 404 behavior.
No public write, generated CRUD, broad filter, query or pagination redesign.

**Alternatives considered**: Generated Content API CRUD/populate does not enforce
the existing public DTO and eligibility contract. A new endpoint-only Hide filter
would leak products through existing routes.

### R6 — Schema and migration

Engineering Standards v1.0.0 (`8b8cbe276f3a5846e56a1f9fd0d04eff2bf0cff6`)
and the approved project pattern assign Strapi-owned schema to native Strapi
startup synchronization. Proposed schema is additive: Brand content type,
Product relation storage and nullable Product snapshot. Existing Products remain
unbranded, so no reference/seed backfill is required. No bespoke migration, data
rewrite or destructive change is proposed. Owner must prove fresh install,
retained-data upgrade and repeat startup on an isolated recoverable host under
the project guarded procedure; this PLAN does not execute it or claim safety.

### R7 — Tests and acceptance

Existing unit sources cover mutation integrity/transactions, publication rules,
collection lifecycle/snapshot, public Product and collection projection. Extend
these boundaries with isolated Brand normalization/snapshot/mode/projection units
and regress existing catalog units. Unit mocks cannot establish pinned native
relation mapping, RBAC, physical row cleanup, native bulk atomicity, schema sync,
Content Manager UX or transaction rollback. Owner-only acceptance is listed in
[quickstart.md](./quickstart.md); no such dynamic test ran here.

## Primary sources

- [Strapi Document Service API](https://docs.strapi.io/cms/api/document-service) — logical document identity, relation commands and status-aware relation behavior.
- [Strapi Draft & Publish](https://docs.strapi.io/cms/features/draft-and-publish) — draft/published lifecycle.
- [Strapi Content Manager](https://docs.strapi.io/cms/features/content-manager) and [RBAC](https://docs.strapi.io/cms/features/rbac) — standard admin relation editing and native permissions.
- [Strapi database migrations/schema management](https://docs.strapi.io/cms/database-migrations) — Strapi schema ownership and experimental migration mechanism.
- [Pinned relation D&P transformation](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/core/src/services/document-service/transform/relations/utils/dp.ts).
- [Pinned Document Service publish/unpublish repository](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/core/src/services/document-service/repository.ts).
- [Pinned relation synchronization](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/core/src/services/document-service/utils/unidirectional-relations.ts) and [inverse synchronization](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/core/src/services/document-service/utils/bidirectional-relations.ts).
- [Feature 003 publication research](../003-product-collections/research.md) and [membership contract](../003-product-collections/contracts/membership.md) — approved local precedent, not automatic Feature 008 approval.
- Existing Commerce contracts: [Feature 001 OpenAPI](../001-commerce-catalog/contracts/openapi.yaml), [administration](../001-commerce-catalog/contracts/administration.md), [transaction service](../../server/src/services/catalog-transaction.ts), [mutation boundary](../../server/src/services/catalog-mutation.ts), [public reader](../../server/src/services/public-catalog.ts).
