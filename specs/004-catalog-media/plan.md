# Implementation Plan: Catalog Media

**Branch**: `004-catalog-media` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

## Summary

Add optional native Strapi multiple-media attributes to categories, products, and variants and project them through the existing public Catalog API. Categories/products accept images; variants accept images and video. Preserve editor order and owning entry Draft & Publish semantics. The Owner-approved API policy in [contracts/media.md](./contracts/media.md) always returns `media` on category, product and variant objects, including empty arrays. Update the canonical OpenAPI schemas; strict old consumers must update their schemas. Use Strapi's native Media Library and existing catalog mutation/read boundaries. No new media persistence, service, routes, or file store.

## Technical Context

**Language/Version**: TypeScript 5.9; Node.js 22; Strapi 5.67.0
**Primary Dependencies**: `@strapi/strapi` 5.67.0, `@strapi/upload` 5.67.0, Plugin SDK 6.1.1
**Storage**: Existing Strapi content types and Upload plugin file records; PostgreSQL is the initial validation platform. No custom tables or migration proposed.
**Testing**: Existing Vitest unit suite. Codex may execute only isolated unit tests and permitted source/document checks during implementation; Owner runs non-unit validation during VALIDATE.
**Target Platform**: Strapi 5 plugin host, initially PostgreSQL
**Project Type**: Strapi plugin (`server/`, `admin/`, `tests/`)
**Performance Goals**: No new service or remote storage probes; media projection adds only the reads needed to resolve associations for public catalog responses.
**Constraints**: Preserve existing fields and semantics; update strict response schemas for the approved additive field; native D&P; omit unavailable media; no ABS changes; no runtime/build/test during PLAN.
**Scale/Scope**: Category, product, and variant media plus existing category/product/collection public read paths; no separate media endpoints.

## Constitution Check

| Principle/gate | PLAN assessment |
|---|---|
| Universal Commerce | Pass: media is presentation data and does not encode a vertical or provider. |
| Native Strapi Architecture | Pass: native media attributes, Content Manager and Upload plugin; existing TypeScript service boundaries. |
| Headless First | Pass: explicitly documented public Catalog API projection. |
| Commercial Integrity | Pass: no commercial or collection state changes; existing integrity boundary retained. |
| Security and Open Source | Pass: explicit public metadata allowlist; synthetic validation; no secrets or ABS data. |
| Simplicity and Compatibility | Pass: native relation, no custom storage, always-present media; strict consumer schema update accepted by Owner. |
| Stage/validation gates | Pass: this plan prepares checks only. No tests, build, DB, services, TASKS, or implementation run here. |

**Post-design gate**: Subject to final PLAN approval. Owner accepted the additive response field and strict consumer schema update. The narrow MIME guard addresses the inspected Strapi 5.67.0 picker-only restriction. Private media must be excluded before projection; never sign private URLs for anonymous catalog consumers.

## Proposed Design

1. Define optional, multiple native media attributes on existing Category, Product, and Variant content types, with allowed types `images` for Category/Product and `images` plus `videos` for Variant. The native Content Manager retains order.
2. Keep association ownership on each existing content entry. Rely on Strapi's native Draft & Publish relation handling. Do not copy IDs into JSON or a shadow association table.
3. Enforce eligible MIME types in the existing catalog mutation/integrity boundary for supported write paths, using Upload file records as authority. Native picker filtering improves the editor but is not a server-side guarantee in the inspected Strapi version.
4. Project media in the existing public read service. Always return an ordered `media` array on each applicable object, `[]` if empty/filtered, with an allowlisted item projection. Update canonical OpenAPI schemas and examples. Do not sort.
5. Treat missing file rows/relations, private assets, unknown public access status, or records that cannot be projected as unavailable and omit the item. Never generate signed private URLs. Do not probe provider URLs; provider object failures after projection are outside what the plugin can reliably detect.

See [research.md](./research.md), [data-model.md](./data-model.md), and [contracts/media.md](./contracts/media.md). These are plan proposals, not implementation authorization.

## Validation Responsibilities

| Check | Prepared by | Executed by | Stage |
|---|---|---|---|
| Projection ordering, empty list, type and public-field allowlist; required array and preservation of existing fields; MIME guard unit cases | Codex | Codex, isolated unit tests only | IMPLEMENT, after approval |
| TypeScript/lint/source checks, inspected individually to exclude runtime/test/build behavior | Codex | Codex | IMPLEMENT, after approval |
| Native Content Manager field/order/role flows; save/reopen; Draft/Publish/Discard/Unpublish isolation | Codex documents guarded steps | Owner | VALIDATE, after Architect static review and required unit/source checks |
| Clean install/legacy data retention, public API contract, collections, unavailable/deleted assets, MIME enforcement through supported writes, provider behavior | Codex documents guarded steps | Owner | VALIDATE |
| Full review of exact remote revision | Architect | Architect | PLAN gate |

No check above has been run as part of this PLAN.

## Project Structure

### Documentation (this feature)

```text
specs/004-catalog-media/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/media.md
└── checklists/requirements.md
```

### Relevant existing source layout

```text
server/src/
├── content-types/          # existing category, product and variant schemas
├── services/catalog-mutation.ts
├── services/catalog-integrity.ts
├── services/public-catalog.ts
├── controllers/catalog.ts
└── routes/catalog.ts
admin/src/
tests/unit/                 # focused isolated tests to be prepared in IMPLEMENT
tests/integration/          # Owner-run acceptance definitions; not run by Codex
```

**Structure Decision**: Extend existing content types and catalog service seams. No new source module is justified by current evidence. Add only feature documentation in PLAN.

## Complexity Tracking

No Constitution violation identified. The focused MIME check is a narrow guard within the existing mutation integrity path, justified because Strapi 5.67.0 does not enforce the field `allowedTypes` on server writes. No separate abstraction or service is proposed.
