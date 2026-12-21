# Implementation Plan: Configurable Attribute Editor

**Branch**: `002-configurable-attribute-editor` | **Date**: 2026-12-21 |
**Spec**: [spec.md](./spec.md)

**Stage**: PLAN through Phase 1; proposal awaiting independent Architect Review
and explicit Owner approval. **Approved input**:
`841b7b113ab63e83cc97151cda015f1feca6a0b7` (SPECIFY/CLARIFY accepted).
**Record**: [Issue #3](https://github.com/itwebnet/strapi-plugin-commerce/issues/3).
Installed `$speckit-plan` 1.5.1; Constitution 1.0.0. No TASKS/IMPLEMENT authority.

## Summary

An administrator configures category-scoped definitions in standard Content
Manager, then edits category/product/variant values with typed controls instead
of JSON. Optional allowed lists provide single scalar selection; labels are
independent of stable keys. The direct scenario is existing catalog upgrade →
configure a name and optional list → select a product/variant parent → edit typed
values → native Save/Publish → unchanged public catalog contract.

Use two native JSON-backed custom fields: existing `attributes` maps get the
values input, and additive definition `allowedValues` gets a typed-list input.
`displayName` is an additive optional native string. Keep the four collections,
owning relations, native CM CRUD/RBAC/D&P and the existing server transaction/
validation/public-read boundary. No separate administration, category-generated
schemas, EAV data model, new route or replacement publication mechanism.

The necessary custom work is two inputs, a small pinned CM context/relation
adapter, list membership validation and permission-safe native errors. Research
and alternatives are in [research.md](./research.md). These are proposed technical
choices; this plan does not grant their approval.

## Technical Context

**Language/Version**: TypeScript 5.9.3, React 18 TSX for admin, Node.js 22.

**Primary Dependencies**: Strapi 5.67.0, official `@strapi/sdk-plugin` 6.1.1;
native `@strapi/strapi/admin` exports/custom fields, host design-system 2.6.0,
react-intl 6.6.2 and compatible React/react-dom/styled-components peers when
imported. Retain exact framework/SDK targets; add only needed package declarations,
JSX inclusion and lockfile entries during implementation. SDK source supports
React admin builds and externalizes peers. Static compatibility is researched;
new artifact installation/browser compatibility remains untested.

**Storage**: PostgreSQL 17, READ COMMITTED. Existing collection names, documentId,
physical IDs, JSON maps and relation tables retained. Add two nullable metadata
columns only. Native custom-field normalization keeps underlying JSON storage;
no row backfill, value/key conversion or extra migration infrastructure.

**Testing**: Isolated Node test runner/compiled TypeScript units later cover
codecs, definitions, membership, candidate integrity, preservation and safe errors.
Reuse valid existing server/public/transaction units. Codex may prepare non-unit
harnesses/guides but must not execute them. Owner alone runs migration, actual
SDK package/host/admin/HTTP/RBAC/D&P/PostgreSQL/concurrency acceptance after
Architect static approval and passing exact-revision unit/source checks. This
PLAN runs document/Git checks only: no tests, builds, services or databases.

**Target Platform**: Existing or clean disposable Strapi 5.67.0 host, Node 22,
PostgreSQL 17; standard browser-based Content Manager. No claims for other
versions, databases, production deployment or ABS.

**Project Type**: One distributable Strapi plugin, native server and admin entries.

**Performance Goals**: No new timing, catalog-size or load SLA is specified.
Use category/level-filtered paginated native metadata reads, discard stale parent
responses and avoid fetching unrelated definitions. Existing whole-catalog graph
validation/lock contention remains the accepted baseline; no new cache/index or
background processing is justified by this feature.

**Constraints**: Preserve scalar public API, saved values, existing identities,
RBAC/conditional field access, incomplete drafts, explicit publication and retained
published snapshots. Never trim incompatible values automatically. Invalidating
parent/definition changes fail atomically with actionable permission-safe feedback.
No services, tests, DB work, implementation or Feature 001 artifact changes now.

**Scale/Scope**: Four existing collections; all three attribute levels and four
existing value types; two distinct synthetic categories for validation. No new
stored value type, multi-select, option entity, inheritance, storefront, commercial
features, deployment or publication. See all 13 FR / 7 SC in the unchanged SPEC.

## Constitution Check

GATE evaluated before Phase 0 from the approved specification/current baseline,
and re-evaluated after Phase 1 against the proposed artifacts. PASS below means
Codex's planning self-check, not Architect or Owner approval and not runtime proof.

| Principle / constraint | Pre-research | Post-design evidence |
| --- | --- | --- |
| I Universal Commerce | PASS: generic category/level/type scope | PASS: data-driven JSON definitions, no category-specific code |
| II Native Strapi Architecture | PASS: Strapi/TypeScript/SDK/PostgreSQL targets | PASS: native custom fields, CM reads, Document Service/transaction reuse; SDK research R1/R6 |
| III Headless First | PASS: CM editing plus preserved external API | PASS: no extra admin or write endpoint; public contract linked unchanged |
| IV Commercial Integrity | PASS: server authority and existing lock mandatory | PASS: membership/affected-snapshot validation within existing lock/savepoint; Owner migration/race checks pending |
| V Security and Open Source | PASS: MIT/synthetic data/no secrets | PASS: native RBAC, permission-filtered metadata/errors; no private host assets |
| VI Simplicity and Compatibility | PASS: retain Feature 001 contracts/data | PASS: two nullable metadata fields, two native inputs; alternatives rejected with concrete tradeoffs; no extra framework |
| Supported platform constraint | PASS: only accepted target versions | PASS: source feasibility distinguished from future runtime proof |
| Development/validation responsibility | PASS: Owner authorized PLAN only | PASS: no tests/runtime; quickstart separates Codex units/source, Architect static review and Owner dynamics |
| Stage gate and delivery | PASS: clean local/remote approved input | PASS: Phase 0/1 artifacts only; commit/push/checkpoint then STOP for review/Owner |

No Constitution exception or unresolved clarification is proposed. Material choices
remain subject to PLAN review/approval. If implementation reveals that the pinned
extension APIs cannot satisfy these contracts, stop for Owner direction rather
than substitute a new admin/transport or change requirements.

## Phase 0 — Research decisions

[research.md](./research.md) records current state, prior valid evidence, sources,
selected decisions/rationale and alternatives. Resolved topics: native custom
fields, parent-driven form state, nullable upgrade, authoritative membership,
permission-safe native errors and SDK compatibility. Pinned upstream Strapi
source is gitHead `47370b27aabf7f809aabd8d1a98d76ef4f94cfb9`.
The workflow research-agent dispatches returned tool-access limitations; all
source investigation was completed by the primary agent. No independent review
or runtime verification is claimed from those dispatches.

## Phase 1 — Design

### Native editing and data flow

1. Register both custom fields in server/admin `register` before field conversion;
   identify them by plugin `commerce`. Preserve JSON defaults and field names.
2. Definitions stay in native Attribute Definition collection views. Configure
   category, level, stable key, type, requiredness, optional displayName and an
   optional typed list. Definition metadata is immediately effective, not D&P.
3. The values input resolves category/level from the live CM form, including
   unsaved owning-parent commands and separately loaded saved relations. Do not
   display stale or unrelated category fields while scope is unresolved.
4. Resolve parent IDs from native relations but confirm the selected product and
   applicable category through successful, identity-matched native draft detail
   reads before querying definitions. Relation responses can contain base IDs of
   unreadable targets. Fetch permitted definitions with native pagination; require
   each returned definition's readable category and level to match the requested
   scope, even if a query filter was sanitized away. Disable affected controls
   when scope or metadata cannot be proven; zero visible results mean no readable
   definitions, not proof that no protected definitions exist. No privileged fallback.
5. Render text, safe integer, finite number or unset/true/false controls; a list
   uses a single typed choice control with separate absence. Labels fall back to
   key. Explicit clear removes only that key; ordinary empty text remains `""`.
6. Write the entire retained map through native form `onChange(name, map)`, avoiding
   its lossy event conversions. Invalid numeric text is kept visible locally and
   represented in the native pending JSON map/list by an invalid null value/element
   that the server always rejects, not by the prior valid value or absent key. Preserve untouched/unknown/not-readable-definition
   keys. Loading, parent changes, stale responses, permissions and failed saves
   must never prune or coerce the map. Show readable conflicts for explicit repair.
7. Native Save/Publish reaches the existing guarded Document Service path.
   Membership/type/graph rules are authoritative on the server. Missing required
   values warn on drafts, block publication; invalid supplied values always fail.
   Inline native errors use validated array paths rooted at real fields, with
   unsafe/unreadable dynamic paths reduced to a safe root and safe messages/references.

Detailed user/form/error/read contracts: [administration.md](./contracts/administration.md).
Data and upgrade semantics: [data-model.md](./data-model.md).
Public and lifecycle compatibility: [compatibility.md](./contracts/compatibility.md).

### Server and transaction boundary

Extend existing validators and typed definition projections. Carry allowedValues
into mutation reads, graph/postcondition validation and public eligibility.
Revalidate every affected stored draft/published map for a definition/list edit;
reject incompatible changes without rewriting any value or relation. Keep the
referenced-key/category/level change/removal restrictions, requiredness transition
rules, published-child unpublish prerequisite and complete-variant guarantees.

Reuse `withCatalogTransaction`, lock `(1668246893, 1)`, READ COMMITTED and the
full-operation savepoint; never move validation outside the lock or swallow errors.
Native bulk/lifecycle operations retain their transaction behavior. Only error
projection gains access checks using native authenticated request context and
permission checker; internal conflicts do not become unrestricted HTTP payloads.
No new lock, retry/queue service, SQL-write path or preflight-mutation endpoint.

### Upgrade and validation strategy

Use native schema sync on an Owner-operated stopped disposable host or approved
copy, retaining a recoverable pre-upgrade snapshot and leaving the existing
Feature 001 validation environment untouched unless Owner explicitly approves its use; same tables,
identifiers/joins/maps, two nullable definition columns, no backfill or new required
constraint. Validate fresh installation and retained-data upgrade separately.
Compare pre/post IDs, snapshots, JSON scalar kinds, parent/draft anchors, permitted
public DTOs and repeated-start idempotence before configuring any new metadata.
Do not treat clean installation as migration proof.

[quickstart.md](./quickstart.md) defines U1–U7 isolated unit groups and V1–V12
Owner scenarios, maps every FR/SC, and covers real upgrade/transactions/browser
behavior. Preparation and execution are separate. Existing Owner harness guards
are bound to branch 001; later approved implementation must adapt them to exact
Feature 002 source/artifact identity before reuse, preserving all protections.

### Necessary work versus optional work

Necessary: the two fields and their native form adapter (no-JSON and parent scope),
nullable schema update (FR-011/013 compatibility), authoritative list propagation
and conflict checks (FR-005/009/011/012), safe native errors (FR-005/008/012), and
preparation of upgrade/admin/DB validation (cannot be proved by unit mocks).

Not proposed: inline definition CRUD on category forms, new admin routes,
per-attribute RBAC beyond native field permissions, multi-select/option labels,
caching, EAV, generated schemas, new form framework or transaction redesign.
No optional improvement is included for later implementation by default.

## Project Structure

### Documentation (this delivery)

```text
specs/002-configurable-attribute-editor/
├── spec.md                         # approved; unchanged
├── checklists/requirements.md      # approved; unchanged
├── plan.md
├── research.md
├── data-model.md
├── contracts/
│   ├── administration.md
│   └── compatibility.md
└── quickstart.md
```

`tasks.md` is produced only by a separately authorized TASKS stage; absent here.

### Source Code (planned later; no source changes in PLAN)

```text
admin/src/
├── index.ts                       # native custom-field registration
├── components/                    # attributes and allowed-values inputs (.tsx)
├── hooks/                         # pinned CM scope/metadata adapter
└── utils/                         # pure scalar/map/relation/error helpers
server/src/
├── register.ts                    # native server custom-field registration
├── content-types/                 # same four UIDs, additive definition metadata
└── services/                      # existing validation/definition/loaders/errors
                                   # existing transaction/public DTO boundaries
tests/
├── unit/                          # reuse server units; isolated editor regressions
└── integration/                   # prepared Owner-only migration/admin/DB checks
package.json                       # needed peer/dev declarations, scripts reviewed
package-lock.json                  # exact resolution during implementation
tsconfig.json                      # TSX/JSX inclusion during implementation
```

**Structure Decision**: Extend existing SDK server/admin layout. Components,
hooks and utilities are local to the plugin, not a second application/framework.
Pure UI helpers must not import Node-dependent server error modules. Later test
preparation can reuse native host helpers after correcting their feature guard;
Feature 001 historical artifacts/evidence remain intact.

## Complexity Tracking

No Constitution violations; no exception requested. The bounded version coupling
of the exported experimental CM context hook is documented in research R2 and
requires exact-version browser validation before claiming compatibility.

## Delivery boundary

Pre-flight: correct repository/authorized origin and branch, sole worktree owned
by `red`, clean baseline; local and actual remote equal the approved full input
SHA. Installed setup-plan produced the expected feature paths. No
`.specify/extensions.yml` exists, so before/after-plan hooks are absent (recheck
before delivery). Read-only research scratch files are outside the repository.

Delivery requires Constitution recheck, full artifact/diff inspection, coverage/
link/placeholder checks and `git diff --check`; commit/push only this feature's
new PLAN artifacts, verify full local/actual remote SHA and clean tree, record
checkpoint/evidence in Issue #3. No unit/dynamic checks are reported as executed.
STOP after PLAN, awaiting independent exact-remote Architect Review and Owner
approval. Do not create TASKS or begin IMPLEMENT/VALIDATE.
