# Implementation Plan: Universal Commerce Catalog

**Branch**: `001-commerce-catalog` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

**Stage**: PLAN proposal for independent Architect Review and Owner approval.
**Approved input**: `1d2f1832887a81b4e523570849152f0b7d96e566`; Constitution v1.0.0.
**Continuity/evidence**: [Issue #2](https://github.com/itwebnet/strapi-plugin-commerce/issues/2), including Owner approval of CLARIFY → PLAN.

## Summary

One locally installable Strapi plugin lets an administrator describe two different
synthetic product categories, products and variants in standard Content Manager.
An external client reads their valid published attributes, prices and availability.
Use native plugin content-types, relations, JSON, Draft & Publish, administrator
RBAC, Document Service and transactions. Add only catalog validation and public
response projection necessary for FR-001–FR-016.

The direct delivery scenario is clean-host installation → configure two categories
and their attributes → save products/variants → explicitly publish → read the
catalog → reject invalid and unauthorized writes without changing valid data.
No storefront, cart, checkout, orders, payments, taxes, shipping, npm publication,
deployment, microservices or general commerce framework is included.

## Technical Context

**Language/Version**: TypeScript 5.9.3; Node.js 22 LTS validation target.

**Primary Dependencies**: Strapi 5.67.0, official `@strapi/sdk-plugin` 6.1.1,
native administrator/Content Manager capabilities and host PostgreSQL driver.
SDK major is independent of Strapi major. These are researched target versions,
not an already tested compatibility matrix. Implementation must pin exact
versions and commit a lockfile; it must not silently substitute `latest`.

**Storage**: PostgreSQL 17 initial validation target. Four native collection-types:
Category, Product, Variant, AttributeDefinition. Native D&P for the first three;
definitions are immediately effective administrative metadata. Exact decimal
price strings in native text, ISO 4217 currency strings, native integer stock.
No separate price, inventory, SKU registry or publication tables.

**Testing**: Later isolated unit tests for validators, candidate graph decisions,
eligibility and DTO projection using Node's test runner with compiled TypeScript.
Clean-host, PostgreSQL, concurrency, HTTP, Content Manager and RBAC checks are
non-unit, prepared by Codex and executed only by Owner after static approval.
No tests, builds, services, containers or package installations during PLAN.

**Target Platform**: Clean local Strapi 5.67.0 host, Node.js 22, PostgreSQL 17.
No compatibility claim for another database/version until validated. Ordinary
host configuration is setup; category configuration requires no application code.

**Project Type**: One SDK-built headless plugin; package `strapi-plugin-commerce`,
plugin ID `commerce`; local package installation, no registry publication.

**Performance Goals**: SPEC sets no latency, throughput or size target. Fixed-order
bounded public pages; eligibility precedes pagination. Candidate scanning is
sufficient for the initial scenario; no cache, search engine or benchmark gate.

**Constraints**: Standard Strapi administration, authoritative validation on all
supported mutation paths, atomic rejection, all-chain public visibility, exact
money round trips, global SKU ownership across drafts/published versions,
operation-specific administrator authorization, MIT provenance, synthetic data.

**Scale/Scope**: One catalog per host database, category → product → variant,
one category per product, one product per variant, one price/currency and stock
per complete variant. No category hierarchy, inheritance, i18n, price lists,
reservations, inventory movements or stock decrements.

## Constitution Check

Self-assessment against `.specify/memory/constitution.md`, not Architect approval.
Before Phase 0: approved SPEC/base and stage permission were recovered; no
implementation or related feature exists to reuse; research has no scope or
constitutional conflict. Rechecked after Phase 1:

| Principle/gate | Pre-research | Post-design |
| --- | --- | --- |
| I Universal Commerce | Pass: no category/store/provider assumptions | Pass: category/level definitions, two unrelated synthetic categories |
| II Native Strapi | Pass: Strapi 5, SDK, TS, PostgreSQL fixed | Pass in design: native models/admin/D&P/Document Service; bounded lock proposal below |
| III Headless First | Pass: documented public read required | Pass: three GETs, standard administration |
| IV Commercial Integrity | Pass: server authority required | Pass in design: exact money, serialized validation, relationship/definition guards, unified visibility; runtime proof pending |
| V Security/Open Source | Pass: MIT, synthetic inputs | Pass in design: standard admin RBAC, public allowlist, no private inputs/secrets |
| VI Simplicity/Compatibility | Pass: no extra infrastructure | Pass in design: four models, no custom editor/registry; target compatibility explicitly unvalidated |
| Stage/validation boundary | Pass: PLAN authorization | Pass: documentation only; TASKS/IMPLEMENT absent, dynamic execution reserved for Owner |

No unresolved research clarification or known constitutional exception. Material
technical choices, including the lock and decimal-string price contract, are
proposals requiring PLAN approval before TASKS; runtime guarantees are not proven.

## Design and necessary extensions

### Native models and standard administration

Register the four models in [data-model.md](./data-model.md) through the SDK server
entry; expose them in Content Manager. Use native relation, scalar, enumeration
and JSON inputs. Definitions specify category, level, stable key, type and
requiredness; JSON maps hold values. No runtime schema generation, custom editor
or business-specific fields. Use native bidirectional category/product and
product/variant relations so parent republication can reconstruct child links.
Administrators assign parents from the child. Inverse collections are read-only
through native Content Manager metadata, with caller-authored inverse changes
also rejected on the server. No custom relationship restoration is proposed.

### Authoritative mutation boundary

Register UID-scoped Document Service middleware. Each catalog mutation joins or
opens a native `strapi.db.transaction` and acquires the exclusive lock before
reading validation state. Within that transaction validate the merged candidate,
invoke the native operation and verify affected postconditions. If a transaction
already exists, enclose the entire guarded operation (not only the native write)
in `strapi.db.savepoint` after acquiring the lock: nested transactions do not roll
back independently, and the repository's own savepoint does not cover subsequent
middleware checks. Propagate any failure; keep the lock until the outermost
transaction ends. Use the same transaction connection for lock SQL and validation.

Cover create/update, clone, publish/unpublish, discardDraft and delete, including
publication through `update({status: 'published'})` and enabled bulk action paths.
Ordinary Category/Product/Variant creates yield drafts; reject a Document Service
create with published status. Native Content Manager's explicitly authorized
Publish action may create/save a draft then publish it in one request/transaction;
either the complete action succeeds or the transaction rolls back. Attribute
definitions are immediately effective, not draftable. Variant clone needs a new
SKU or is rejected. No mutating path may silently bypass the guard.

Validate supplied data even on drafts; only missing completeness fields are
permitted. Resolve native relation payloads (including connect/disconnect/set and
entry or document IDs) to prospective logical parent identities under the lock.
Reject conflicting targets rather than allowing native to-one normalization to
discard an input; unchanged inverse data from native UI is not a mutation.
AttributeDefinition.category must retain a draft-category anchor regardless of
the category's publication; any native links to both snapshots identify the same
logical category. Publication requires a published parent to avoid native
omission of an unpublished target. Product publication needs a complete stored variant,
which may be a draft; public visibility additionally needs a published variant.
Reject parent reassignment while the child has a published snapshot; use
unpublish → validated reassignment → explicit publication. Check affected draft
and published snapshots, including native inverse updates during parent publication.
Definition/reparent/delete validation uses the prospective graph. Reject any
operation that would remove the last complete stored variant of a retained
published product. Preserve native Content Manager bulk delete/publish/unpublish
transaction semantics: the selected operations run sequentially within one
transaction and a guarded failure rolls back the batch. Do not invent a partial
success protocol. Unsupported direct SQL/Query Engine writes, database restore
and arbitrary host plugins are outside this supported write boundary and must
not manage catalog data. Native transaction support is documented experimental:
pin and validate it.

### PostgreSQL transaction locking proposal

Transactions alone do not serialize validation followed by a write; native draft
unique validation does not reserve a SKU. Proposed minimum: one database-local
transaction advisory lock, reserved pair `(1668246893, 1)` for `commerce/catalog`.
Every supported catalog mutation obtains the exclusive lock before reading
validation state and holds it through outermost commit/rollback. Public multi-query
reads obtain the shared counterpart until the response is assembled. Use the
initial PostgreSQL READ COMMITTED isolation so validation reads taken after
waiting for the lock see the preceding commit. Plugin-owned nested work reuses
the transaction/connection and executes sequentially; retain native Strapi
behavior and validate its actual paths. Failure returns an error, never an
unchecked save.

This covers concurrent SKU ownership, definition/value edits and reference/delete
races across Strapi processes sharing the database. Shared read locking avoids a
response mixing parent and child states across an unpublish or definition change.
It is a cooperative protocol, not a database constraint against raw SQL bypasses.
Cost: serialized writes and waiting during scans/reads. With no throughput target,
this is the shortest proposed guarantee; Owner must approve it as part of PLAN.

Alternatives: native `unique` misses drafts/races; a plain SQL unique SKU column
conflicts with D&P snapshots; a registry adds persistent lifecycle and only solves
SKU; custom publication replaces native workflow; fine-grained locks increase
ordering/deadlock complexity. Removing the lock without a proven replacement
loses concurrent integrity. No custom lock service, scheduler or table is added.
Evidence and alternatives are in [research.md](./research.md).

### Public read boundary

Expose only the GETs in [contracts/openapi.yaml](./contracts/openapi.yaml). Force
published snapshots and apply one eligibility predicate everywhere, including
nested category and variant data. Products require a valid public variant;
zero stock means `availability: unavailable`, not omission. Parent unpublish hides
descendants through reads without changing their publication flags. Draft edits
leave the prior published snapshot intact until republication.

Project explicit public DTOs and apply model-appropriate Strapi output sanitization;
never return unrestricted Document Service results. Accept only pagination query
parameters, rejecting client status/populate/fields. No generic content API CRUD,
definition API or GraphQL exposure. If the optional Strapi GraphQL plugin is
already present, disable Shadow CRUD for all four commerce UIDs through its
native extension service before schema generation; absence of registered custom
GraphQL resolvers alone does not prevent generated ones. Do not add a GraphQL
dependency. Management uses standard Content Manager routes and operation-specific
RBAC; end-user authentication/API tokens confer no administrator authority. See [administration contract](./contracts/administration.md).

## Project Structure

### Documentation (this feature)

```text
specs/001-commerce-catalog/
├── spec.md                     # approved input, unchanged
├── checklists/requirements.md   # prior evidence, unchanged
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── contracts/
    ├── openapi.yaml
    └── administration.md
```

`tasks.md` is absent: it belongs to a separately authorized stage.

### Source Code (repository root; proposed, not created during PLAN)

```text
package.json                    # official SDK scripts/exports, local package
package-lock.json
server/src/
├── index.ts                    # native plugin entry
├── register.ts                 # Document Service middleware registration
├── content-types/              # category, product, variant, attribute-definition
├── services/                   # validation, mutation integrity, public catalog
├── controllers/                # public projection and errors
├── routes/                     # content-api GETs only
└── data/                       # versioned ISO 4217 alphabetic-code reference
admin/src/index.ts              # SDK entry, no bespoke management screens
tests/
├── unit/                       # isolated validators and graph/DTO decisions
└── integration/                # Owner-run PostgreSQL, host, HTTP/RBAC checks
```

**Structure Decision**: One SDK plugin at repository root; no host embedded in
the distributable plugin. Use a disposable external clean validation host.
Current repository has no package manifest, runtime or reusable implementation.

## Requirement and validation mapping

| Requirement | Design/artifact | Minimum later evidence |
| --- | --- | --- |
| FR-001 | SDK local package, quickstart | Owner: clean-host install and usable administration |
| FR-002 | native models/admin, deletion rules | Owner: authorized CRUD and safe removals |
| FR-003, FR-016 | definitions + JSON | Unit: typed values/candidate checks; Owner: two categories, definition edits across both snapshots |
| FR-004 | locked SKU owner check | Unit: owner comparison; Owner: drafts/published/clone and concurrent duplicate attempts |
| FR-005, FR-006, FR-011 | exact text price, ISO set, integer stock | Unit: value/error rules; Owner: round trip and unchanged DB on rejection |
| FR-007, FR-014 | native D&P with completeness guard | Unit: state rules; Owner: save/publish/unpublish/discard and bulk paths |
| FR-008, FR-013 | OpenAPI GETs and error envelope | Owner: list/detail/empty/404 contract checks |
| FR-009 | Content Manager RBAC, no content API mutations | Owner: anonymous, end-user and insufficient-admin denials |
| FR-010, FR-015 | unified eligibility, public projection/read transaction | Unit: predicates/DTOs; Owner: list/detail/relations, zero stock, parent unpublish, concurrent read/write |
| FR-012 | owning relations and prospective graph | Unit: delete/reparent decisions; Owner: atomic delete/reassignment races, native relation payloads and retained definition anchors |

Codex prepares later tests and may execute only isolated unit and permitted source
checks during IMPLEMENT. Architect independently reviews exact remote source
without running tests. After static approval and passing required unit/source
checks, Owner runs all database/HTTP/admin/E2E scenarios using Architect-guarded
commands and returns actual output. Pending checks are not successful checks.
[quickstart.md](./quickstart.md) defines scenarios, not observed runtime evidence.

## Complexity Tracking

No constitutional exception requested. The bounded transaction lock's necessity,
cost, alternatives and removal consequence are recorded for approval. Four ordinary
models, one validation boundary and three GET operations are sufficient. Custom
editors, import tools, SQL price queries, caching and extra infrastructure are deferred.

## PLAN delivery and stop condition

Run only documentation/source checks, inspect the complete staged diff, commit
and push PLAN artifacts to `001-commerce-catalog`, verify full local/actual remote
SHA equality, and record the checkpoint in Issue #2. The checkpoint binds artifacts
and executed checks to the delivery SHA. `.specify/extensions.yml` is absent at
setup; recheck it for post-plan hooks. Stop for Architect Review; delivery does
not authorize TASKS, IMPLEMENT, runtime checks, merge, npm publication or deployment.
