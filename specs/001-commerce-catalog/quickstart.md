# Quickstart and validation guide: Universal Commerce Catalog

**Stage**: IMPLEMENT delivered for Architect Review at the source SHA recorded in
Issue #2. The commands below are Owner-run acceptance checks and were prepared,
not executed, by Codex. Architect must supply the exact approved implementation
SHA in the guard before Owner validation.

## Responsibilities and prerequisites

- Codex prepares isolated unit tests and non-unit scenarios; it executes
  only isolated unit tests and permitted source checks. A test loading Strapi,
  PostgreSQL, HTTP or real admin is non-unit regardless of its suite name.
- Architect independently reviews the exact remote implementation without tests.
  After static approval and passing required unit/source checks, Owner executes
  the clean-host, database, HTTP, admin and concurrency checks and returns output.
- Target Node.js 22, Strapi/create-strapi-app 5.67.0, SDK 6.1.1, TypeScript 5.9.3,
  PostgreSQL 17 and the implementation's committed lockfile. Record exact patch
  versions, OS, source SHA and local package identity with validation results.
- Owner provisions a disposable loopback PostgreSQL database named
  `commerce_validation_*` and synthetic admin accounts. Use explicit database
  host/name fields rather than a connection URL; the initialized-host acceptance
  harness checks this identity before loading Strapi. No production database, real customers, private materials or deployment.
  No container is required. Native Strapi setup/configuration is permitted; creating
  category-specific application code is not part of this scenario.
- Keep credentials out of argv, logs, Git and chat. On Kali, local secret material
  belongs under `~/.local/share/itwebnet/secrets/<project>/<env>/`, directories 0700,
  files 0600 owned by the operator. Provisioning must use the project's approved
  Runbook identifiers/environment; do not invent or borrow another project's
  secrets. This guide does not provision secrets or authorize production access.
  Until a persistent secret-file runbook exists, supply disposable validation
  connection values through Owner-controlled interactive setup/process environment.

## Guard the source revision

Architect supplies the full implementation SHA after review, not the PLAN SHA.
Run the following guard before source verification or packaging, stopping on any
mismatch/unexpected changes. Do not reset/stash/clean/rebase local work.

```bash
set -eu
repo=/mnt/build-ssd/Projects/strapi-plugin-commerce
: "${APPROVED_SHA:?Architect must supply the full approved implementation SHA}"
cd "$repo"
test "$(git branch --show-current)" = 001-commerce-catalog
test "$(git remote get-url origin)" = https://github.com/itwebnet/strapi-plugin-commerce.git
test "$(git rev-parse HEAD)" = "$APPROVED_SHA"
test "$(git ls-remote origin refs/heads/001-commerce-catalog | cut -f1)" = "$APPROVED_SHA"
test -z "$(git status --porcelain)"
```

## Later unit/source verification

These narrowly scoped scripts were prepared for implementation. Inspect actual
scripts and lifecycle hooks first. Do not
run an aggregate `test`, `check` or install command that also starts services,
runs non-unit tests or performs external operations. After the approved dependency
setup, Codex may run:

```bash
npm run typecheck
npm run test:unit
git diff --check
```

`typecheck` must only check source types. `test:unit` must select isolated tests
with no Strapi boot/database/containers/network/deployed runtime. Expected:
validator, SKU-owner comparison, definition/relation candidate decisions and
visibility/projection unit cases pass. This does not prove SQL rollback, locks,
native middleware coverage or HTTP/admin behavior. Record actual output and SHA;
do not mark unexecuted tests complete.

## Later Owner clean-host installation

Only after the prerequisites/gates above, inspect the approved SDK build script,
build a local package and create a fresh external host. The CLI flags below were
checked in the published create-strapi-app 5.67.0 package. Omit all database
CLI flags to enable interactive configuration (a partial `--dbclient` invocation
requires all database flags, including a password). Decline the default SQLite,
choose PostgreSQL, and enter the isolated loopback host, port, database, role and
password interactively; disable SSL for the local disposable cluster. Never pass
the password on the command line.
Do not select SQLite or a cloud deployment. `--no-run` prevents automatic startup.

```bash
cd "$repo"
npm run build
validation_root=$(mktemp -d "${TMPDIR:-/tmp}/commerce-validation.XXXXXX")
artifact_dir="$validation_root/artifacts"
mkdir "$artifact_dir"
package_file=$(npm pack --ignore-scripts --pack-destination "$artifact_dir" --silent)
sha256sum "$artifact_dir/$package_file"
npx create-strapi-app@5.67.0 "$validation_root/host" --typescript --use-npm --no-run --no-example --no-git-init
cd "$validation_root/host"
npm install "$artifact_dir/$package_file"
```

The host must discover the plugin through its SDK package metadata/exports. Before
startup, verify the actual installed Strapi version is exactly 5.67.0 and record
the PostgreSQL version and READ COMMITTED isolation target; stop on mismatch.
No category-specific code or copied server models should be needed. Protect generated
host secrets and exclude them from evidence/commits; do not print `.env`. Record
tarball hash, source SHA and installed package versions, not secret values.

Owner then runs the host in this disposable environment:

```bash
npm run develop
```

Expected: host starts against PostgreSQL; ordinary Strapi admin opens; Commerce
Category, Product, Variant and AttributeDefinition collections are manageable in
Content Manager. Installation/metadata failure is a defect to report, not a reason
to patch around the package by creating host-specific commerce code.

## Synthetic fixture and direct scenario — SC-001–SC-003

Create categories and definitions in standard Content Manager, then enter JSON
values using its native input. This is data configuration, with no custom editor.

| Record | Category attributes | Product attributes | Variant attributes/commercial data |
| --- | --- | --- | --- |
| Synthetic apparel | `department: "synthetic_apparel"` (string) | `material: "synthetic_cotton"` (string) | `size: "M"`, `SYN-APPAREL-M`, `49.90` USD, stock 8 |
| Second apparel variant | same category/product | same product | `size: "L"`, `SYN-APPAREL-L`, `49.90` USD, stock 0 |
| Synthetic electronics | `warrantyMonths: 12` (integer) | `powerWatts: 65` (number) | `wireless: false` (boolean), `SYN-ELECTRONICS-01`, `129.001` USD, stock 3 |

Definitions are scoped to their category and level; make these attributes required.
For category-level attributes, define optional → fill category value → set required.
Create product/variant definitions before their records. Amounts are entered as
strings in native text fields, stock as integer. Save each draft first. Verify all
remain hidden. Complete the variants, then publish categories → products → variants.
A complete stored draft variant permits product publication; the product remains
absent from public reads until at least one variant is published. This direct
sequence must work without circular prerequisites. Parent unpublish/republish
scenarios below verify that native relation handling preserves the catalog chain.
Inverse product/variant collections must be read-only; assign parents from the
child. Publishing a child before its parent chain is published must fail clearly.
Reparenting a published child must require unpublish → validated reassignment →
explicit publication, preserving stored attributes and the former parent graph.

With Owner's host running on localhost, public requests need no credentials:

```bash
catalog_url=http://localhost:1337/api/commerce/catalog
curl --fail-with-body --silent --show-error "$catalog_url/categories"
curl --fail-with-body --silent --show-error "$catalog_url/products?limit=1&offset=0"
curl --fail-with-body --silent --show-error "$catalog_url/products?limit=1&offset=1"
```

Use the returned documentId for detail (set `PRODUCT_DOCUMENT_ID` to that synthetic
product ID). Never substitute a physical row ID or SKU:

```bash
: "${PRODUCT_DOCUMENT_ID:?Set the returned synthetic product documentId}"
curl --fail-with-body --silent --show-error "$catalog_url/products/$PRODUCT_DOCUMENT_ID"
curl --silent --show-error --include "$catalog_url/products/no-such-public-item"
curl --silent --show-error --include "$catalog_url/products?status=draft"
```

Expected: [OpenAPI](./contracts/openapi.yaml) shapes; all applicable attributes;
exact string amounts; zero-stock L variant present with `unavailable`; products
have at least one public variant. Unknown/hidden detail is generic 404, unsupported
status query is 400. Pagination applies after eligibility, and hasMore concerns
eligible records only. Empty catalogs/out-of-range offsets return data `[]`.

## Later Owner validation scenarios — SC-004–SC-008

Use the native UI and prepared non-unit checks to exercise the same server paths,
including direct native administrative requests where UI controls would hide
invalid actions. Never record authorization headers, cookies or secret values.
Capture the relevant synthetic state before and after each rejected operation.

| Check | Action | Expected evidence |
| --- | --- | --- |
| Commercial values | Duplicate SKU across categories/drafts; negative price, JSON numeric amount, missing currency, `ZZZ` currency, negative/fractional stock | Clear field error; complete prior data unchanged, no partial write |
| Exact money | Save/publish/read `9007199254740993.01`, `0.001` and `0` | Exact digits retained through admin, storage and public API; no rounding |
| Attribute types | Wrong type/unknown key/missing required publication value; zero/false required values | Invalid values rejected, zero/false accepted, no coercion |
| Definition integrity | Change type/key/level/category/requiredness or remove referenced definition while values exist in either snapshot | Invalidating operation rejected atomically; safe optional unreferenced edit/delete accepted |
| Relations/deletion | Delete referenced category/product, disconnect mandatory parent, send conflicting to-one targets, edit inverse collections, reparent a published child, remove or clear last complete stored variant of retained published product | Rejected with valid graph unchanged; unchanged inverse echoes, unpublish/reparent/republish with conforming values and unreferenced removals work |
| Publication | Ordinary draft create; explicit native create/save-and-publish; direct published-status create; incomplete publish, draft edit after publication, republish/discard/clone, status-bearing update, mixed valid/invalid native bulk actions | Correct state transitions; ordinary creates stay draft; explicit authorized native Publish is atomic, direct published-status create rejected; cloned duplicate SKU rejected; guard failure rolls back native transaction/batch |
| Whole-chain visibility | Create/edit definitions against draft and published categories; unpublish category/product/last variant; attempt discard that would erase a retained parent; republish valid parent; keep sibling drafts and unpublished child edits; query list/detail/nested data | Definition draft anchor retained; invalid discard rejected; descendants hidden while parent unpublished; native links restored to previously published children on parent republish without publishing child draft content; no leaks |
| Zero stock | Change a published variant to stock zero through explicit valid republication | Still public, unavailable; visibility independent of stock |
| Permissions | Anonymous, authenticated end-user and read-only admin attempt create/update/delete/publish/definition edits | Denied, unchanged state; authorized operation still usable |
| Public surface | Try arbitrary populate/fields/filter/status, generic content API CRUD and direct variant/definition reads; if optional GraphQL is installed, inspect generated schema | No hidden data/write route or generated commerce GraphQL exposure; invalid public query is 400 |
| SKU snapshots | Different draft/published SKU, competing variant reuse, unpublish/discard/republish/delete | Logical owner rule from data model, no premature release |
| Concurrent mutations | Two requests save same absent SKU; definition edit vs value save; parent delete vs child create/reparent | At most one conflicting state commits; loser rolls back with useful error |
| Concurrent public read | Read during unpublish/definition mutation using separate requests/connections | Coherent eligible response; no mixed-snapshot leakage or unchecked fallback |
| Failure rollback | Prepared check causes native persistence/postcondition failure in a mutation, including a nested operation whose failure is caught by a trusted outer transaction | Prior valid values/relations retained even if the outer caller commits after catching the guard error; lock retained until outermost end, then released and subsequent operation usable |

Concurrent/rollback checks require a real PostgreSQL host and prepared harness;
Codex must not execute them. Runnable Owner harnesses and lifecycle payloads are
prepared under `tests/integration/`; Architect must inspect them and supply exact
SHA guards before Owner execution. This guide and the prepared harnesses define
acceptance scenarios, not observed runtime evidence.

## Evidence and stop

In Issue #2 record exact source SHA, tarball hash, environment/package versions,
command/scenario, actual outcome and sanitized output. Distinguish executed,
passed, failed and pending. Do not equate unit/static checks with runtime proof.
On a defect, follow bounded correction/static re-review before repeating affected
dynamic checks. Final acceptance and any later delivery action require the
appropriate Owner decision. Nothing here authorizes merge, release or deployment.
