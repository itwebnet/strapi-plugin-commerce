# Implementation Plan: Category Parent Selector

**Branch**: `006-category-parent-selector` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

**Stage**: PLAN proposal, pending independent Architect review and Owner approval. No TASKS or IMPLEMENT authority.
**Approved input**: Owner-approved SPECIFY/CLARIFY baseline `f32bae7cfd8ba9b1322e20138fb5e499de84f329`; Commerce Constitution 1.0.0; Spec Kit 1.5.1.

## Summary

Replace manual string entry for the existing Category `parentDocumentId` in the standard Content Manager with a Commerce custom-field input backed by Strapi's existing `string` value type. Use the existing authenticated Category Tree read to build human-readable full-path choices and the pinned Strapi Design System searchable Combobox to select or clear the parent. Keep native Content Manager Save/Publish and the existing server mutation/transaction/integrity boundary authoritative. No relation conversion, migration, route, dependency, public contract or ABS change is proposed.

The native Relation Picker is not applicable directly: the current field is a scalar string and Strapi's picker is built for actual relation schema fields and relation payloads. Turning the field into a native self-relation would exceed the approved scope and require separate storage/lifecycle approval. Evidence and alternatives are recorded in [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5.9.3, React 18.3.1, Node.js 22.23.4 (repository `.nvmrc`).

**Primary Dependencies**: Strapi `5.67.0`, `@strapi/sdk-plugin` `6.1.1`, `@strapi/design-system` `2.6.0`. No dependency addition proposed.

**Storage**: Existing nullable `Category.parentDocumentId: string`; no new or changed storage field. The Content Manager schema uses custom-field metadata over the existing string type only.

**Testing**: Later Codex IMPLEMENT work may run isolated unit tests and permitted non-runtime source checks only. Unit scope: pure candidate path/filter helper and existing hierarchy validation tests. Owner alone runs integration, UI, RBAC, native Save/Publish, upgrade/schema-sync and public compatibility checks after Architect static approval and passing exact-revision unit/source checks. This PLAN runs document/Git checks only.

**Target Platform**: Commerce plugin in a Strapi `5.67.0` host with the project's pinned Design System `2.6.0`, Node.js 22. No other Strapi version or host compatibility claim.

**Project Type**: Distributable Strapi plugin with existing `server/`, `admin/`, `tests/` code layout.

**Performance Goals**: No search latency, category-count or request-volume SLA is specified. Read the existing tree once per editor field mount and derive labels/filtered candidates in the admin; no cache, new search service or additional request is proposed.

**Constraints**: Preserve the single existing parent value, Feature 005 rules, Category Tree, native RBAC and Draft & Publish, existing records and Features 001–005 public contracts. Do not select or persist physical database IDs. Never rely on client filtering as integrity validation. Do not run tests, build, typecheck, host, DB, container, DEV, PROD or ABS checks during PLAN.

**Scale/Scope**: One existing Category scalar field in one existing Content Manager form. Candidate list is the readable existing category tree. No catalog expansion, manual ordering UI, new hierarchy behavior or public API surface.

## Constitution Check

Self-assessment only; it is not Architect approval, Owner architecture approval or runtime evidence.

| Principle / gate | Before research | Proposed design |
|---|---|---|
| I Universal Commerce | Pass: Commerce category editor request, no ABS dependency | Pass: generic category path and selection behavior |
| II Native Strapi Architecture | Pass: pinned Strapi 5.67.0 and plugin SDK | Pass: native custom-field lifecycle and Design System component; no new dependency or service |
| III Headless First | Pass: standard Content Manager, existing public APIs | Pass: admin-only UI; public contracts unchanged |
| IV Commercial Integrity | Pass: hierarchy integrity required | Pass: existing mutation middleware, transaction and server validation stay authoritative |
| V Security and Open Source | Pass: existing RBAC and synthetic validation data | Pass: authenticated tree read and existing Content Manager field permissions; client exclusion is not security |
| VI Simplicity and Compatibility | Pass: no storage/API changes; native means preferred | Pass: reuse one tree read, field, server guard and pinned Combobox; no new relation/dependency |
| Development/validation boundary | Pass: PLAN stage only | Pass: no runtime checks; isolated unit later by Codex and dynamic checks later by Owner |

No Constitution exception or unresolved specification clarification is proposed. The schema annotation change and all-or-nothing Category Tree read limitation require explicit review against the approved spec and later Owner runtime evidence.

## Architecture proposal

### Content Manager field

1. Register a `category-parent-selector` custom field in `server/src/register.ts` and `admin/src/index.ts`, backed by Strapi's existing `string` type, following the plugin's existing custom-field registration pattern.
2. Annotate the existing `parentDocumentId` attribute in `server/src/content-types/category/schema.ts` to render that custom input. Keep the same field name, nullable string, default and persisted value semantics.
3. Add a focused input in `admin/src/components/category-parent-selector.tsx`. Keep it controlled by the Content Manager field props and pass only the selected logical `documentId` or `null` to its supplied `onChange` callback. Use Design System `Combobox` / `ComboboxOption`, disabled/error/loading state from the form, and its clear behavior. Do not add a Save button or invoke a write endpoint.
4. Add a pure helper in `admin/src/utils/category-parent-options.ts` to flatten the existing nested tree into root-to-node name paths, filter the current category and all descendants, and create labels used for search. Do not persist the helper's path data.
5. Load the existing `GET /commerce/category-tree` response with `useFetchClient`, following existing Commerce custom-field read patterns. It already gives draft categories, publication indicators, and permission-sanitized fields. Render safe generic load/denial states. While loading, denied, failed, or unable to resolve the current non-null parent, disable selection and clearing, preserve the native form value exactly, and never write a fallback null or empty string. Only an explicit clear action on an available selector writes null. Do not expose protected IDs or labels; unrelated native edits remain subject to existing guards. No new route.
6. Leave `category-tree-admin.ts`, `category-service.ts`, `catalog-mutation.ts` and `catalog-transaction.ts` as the sole sources for server permissions, data integrity, append behavior and lifecycle. The native form's Save and Publish send the same `parentDocumentId` field through existing guards.

### User interaction result

- Root: no parent; clear action writes `null`.
- Nested: choose one readable category, displayed as e.g. `Women's clothing → Swimwear → Bikini`; persisted value is its logical `documentId`.
- Search: filter choices by the displayed human-readable path.
- Invalid: edited node and draft descendants do not appear; forged/stale values still fail existing server validation.
- Lifecycle: a draft can save under an unpublished parent; native Publish is rejected until all ancestors are published.

### Contract and data decisions

See [data-model.md](./data-model.md) and [contracts/administration.md](./contracts/administration.md). The selector reuses the established Category Tree read and changes no route response, public DTO, stored field or permission. Changing `parentDocumentId` remains an ordinary native Category form update; the existing middleware automatically appends a moved category to destination siblings and preserves Feature 005's snapshot rules.

## Alternatives

| Alternative | Decision | Tradeoff |
|---|---|---|
| Native Relation Picker | Rejected for this scope | Requires a real relation field; incompatible with current scalar-only storage and Owner restriction. Also labels/searches its configured main field, not the required full hierarchy path. |
| Content Manager side panel or injected tree action | Rejected | Adds a second editing surface/save workflow while the requested field already exists; risks duplicating Category Tree management and native form state. |
| New parent-search endpoint or UI dependency | Rejected | Duplicates secure hierarchy read/search behavior and expands route/dependency maintenance without a demonstrated scale need. |
| String-backed native custom field + Design System Combobox | Proposed | Small input/metadata addition; preserves native save and current field storage, composes full paths from existing tree data, and uses pinned native UI. |

## Validation ownership and scenarios

[quickstart.md](./quickstart.md) separates future checks by responsibility. During IMPLEMENT, Codex may add/run isolated unit tests for the pure option/path helper and use existing server hierarchy tests; Codex must not run integration/UI checks. Owner VALIDATE later confirms editor behavior, native save and publication, RBAC, upgrade/schema synchronization, Category Tree consistency and unchanged public contracts. No runtime, integration, non-unit, DB, container or UI validation was performed for PLAN.

## Risks and limitations

- **Permission boundary**: Existing `GET /commerce/category-tree` fails closed if the user cannot read every Category and required field in the complete tree. Reuse preserves Feature 005 security and avoids incomplete paths, but users without full-tree read access will see an unavailable selector rather than a partial candidate list. Changing this would need separate authorization/contract review.
- **Schema synchronization**: Custom-field annotation retains the underlying string, and no DB migration is proposed. Validate Strapi 5.67.0 host schema synchronization and preservation of old category values during Owner VALIDATE.
- **Rendering/build integration**: Source and installed declarations confirm custom-field and Combobox APIs, but this PLAN does not build the plugin or test in a real host. Owner must verify actual edit form, clear/root handling, search, errors, responsive behavior and save/publish.
- **Draft path**: Full labels are derived from the current draft tree, so paths reflect draft placement, not necessarily the last published placement. This matches the category editor's draft editing model; public placement stays governed by published snapshots.
- **Search scale**: The whole readable draft tree is fetched once. No category-volume target is specified; add server-side paginated search only if observed scale makes this unacceptable and obtain separate scope approval.

## Project Structure

### PLAN artifacts

```text
specs/006-category-parent-selector/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── contracts/
    └── administration.md
```

### Product source scope proposed for IMPLEMENT only

```text
server/src/content-types/category/schema.ts  # custom field metadata over same string field
server/src/register.ts                       # register matching server custom field
admin/src/index.ts                           # register Content Manager custom field
admin/src/components/category-parent-selector.tsx
admin/src/utils/category-parent-options.ts   # path labels and exclusion logic
```

Likely unit file: `tests/unit/category-parent-options.test.ts`. Existing mutation, category-tree service/routes and public DTOs are reused without change unless later approved evidence shows a contract gap. Product code is not changed in PLAN.
