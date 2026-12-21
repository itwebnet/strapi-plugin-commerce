# Compatibility Contract: Feature 001 Preservation

**Status**: PLAN proposal. Existing public authority:
[Feature 001 OpenAPI v1](../../001-commerce-catalog/contracts/openapi.yaml),
[administration contract](../../001-commerce-catalog/contracts/administration.md),
[data model](../../001-commerce-catalog/data-model.md), accepted implementation
and evidence recorded in Issue #2. Historical documents are not rewritten.

## Public API

No route, method, parameter, response property, scalar kind or public visibility
change. Retain the three anonymous GET routes under the host's configured REST
prefix (default `/api/commerce/catalog`): categories, products, products/:documentId.
Lists accept only limit/offset; detail accepts no query parameters. Preserve
eligibility-before-pagination, documentId ordering, generic hidden/unknown 404,
invalid-query 400 and coherent shared-lock reads regardless of caller privilege.

Attribute maps retain existing keys and scalar string/integer/number/boolean
values. A selected allowed value is that same scalar, never an array, option ID
or `{label,value}` object. displayName/allowedValues/definition entities do not
appear in public responses. Exact decimal price strings, ISO currency, stock,
SKU ownership and availability semantics stay unchanged. Zero stock remains
public but unavailable. No public catalog writes, generated commerce Content API
CRUD or unrestricted relation/definition endpoints are added. Existing optional
GraphQL Shadow CRUD suppression remains intact.

Public-read definition projections must carry allowedValues internally into the
same validator used for eligibility; do not expose that metadata in DTOs or weaken
eligibility to make invalid data visible. Legacy no-list definitions continue to
produce identical responses after upgrade and label-only changes.

## Lifecycle and relation matrix

| Existing guarantee | Required preservation |
| --- | --- |
| New category/product/variant is draft | No implicit publication from list/name/value editing |
| Missing required values in incomplete draft | Save allowed, missing fields identified; publish denied |
| Invalid supplied value | Save and publish denied, including off-list scalar and required empty string |
| Draft after publication | Previously published snapshot remains unchanged until explicit valid publication |
| Parent chain publication | Child publication requires valid published parents; product needs complete stored variant |
| Public eligibility | Full published chain, product has public variant, no draft fallback/definition disclosure |
| Parent unpublish/republish | Retain logical draft anchors, native inverse reconstruction, do not publish child draft content |
| Published-child reparent | Unpublish child before reassignment; same logical parent echo allowed |
| Product category reassignment | Validate own candidate and all affected variant draft/published maps in new scope |
| Variant reassignment | Validate new scope and old/new product complete-variant guarantees |
| Definition identity/removal | Referenced key/category/level change or deletion remains blocked |
| Requiredness tightening | Cannot invalidate existing saved drafts or published snapshots |
| Clone/discard/delete/bulk | Existing UID guards, SKU/graph/postconditions, atomic native batches and rollback |
| Native administrator RBAC | Existing action/field/entity conditions and protected output; no widened grants |

## Transaction guarantees

Keep the accepted native PostgreSQL transaction boundary and advisory lock
namespace/resource `(1668246893, 1)`. Mutations acquire exclusive mode before all
validation reads, retain READ COMMITTED and execute prevalidation/native write/
postconditions in the same full-operation savepoint. Nested failures roll back
the guarded operation even when an outer trusted caller catches the exception.
Lock lifetime remains outermost; plugin queries remain sequential. Public reads
use shared mode for coherent eligible DTOs. No membership check outside the lock,
second lock scheme, bypass path or unchecked fallback is allowed.

Extend graph validation/list metadata propagation, rather than reimplementing
transaction infrastructure. Direct raw SQL/Query Engine writes and arbitrary
host import/plugins remain unsupported commerce mutation interfaces. Native
schema sync is an Owner-operated stopped-host upgrade, not a bypass for editing
values at runtime. Real PostgreSQL races and nested rollback remain mandatory
Owner proof for the modified implementation.

## Upgrade contract

Two optional nullable definition fields are additive; no rewrite of existing
keys/scalars/IDs/joins/snapshots or mandatory metadata backfill. Absent/null names
fall back to existing keys, absent/null lists preserve unrestricted typed controls.
Native custom-field metadata changes the editor while keeping normalized JSON
storage and root field permission identity. Fresh installation and retained-data
upgrade both require proof. See [data-model.md](../data-model.md#compatible-upgrade).

Native-admin validation errors require array wire paths and permission-safe
messages for the new editor; internal dotted issue paths/reasons remain. This is
a pinned CM compatibility adaptation, not a change to public catalog DTOs or an
unrestricted conflict endpoint. Check both native parser behavior and no hidden
record leakage in later acceptance.

## Evidence responsibility

Codex prepares and later runs only isolated units and permitted source checks;
prepares Owner harnesses without running them. Architect independently reviews
the exact remote artifacts/source. Owner performs actual upgrade, native browser/
HTTP/RBAC/D&P and PostgreSQL checks only after the required gates. Baseline
acceptance is reused, while changed-scope evidence must identify the exact new
source SHA, installed artifact and environment. No plan, unit mock or static
source conclusion is a successful runtime result.
