# Strapi 5.68.0 Compatibility Contract

## Purpose and version boundary

This contract defines preservation checks for Commerce's transition from Strapi `5.67.0` to `5.68.0`. It does not create new product behavior. The exact target is the Owner-selected `5.68.0`; ordinary dependency resolution must succeed with normal peer enforcement.

## Unchanged public contract

The authoritative route, request, response, visibility, pagination and error definitions remain in the current approved Commerce contracts, including `specs/001-commerce-catalog/contracts/openapi.yaml`, `specs/003-product-collections/contracts/`, `specs/005-category-hierarchy/contracts/`, and `specs/008-commerce-brands/contracts/`. Features 009 and 010 define slug/SEO URL behavior and migration invariants. This upgrade must not remove routes, fields, meanings, accepted inputs, status behavior, authorization rules or documented errors. Check for accidental raw internal database key exposure or omission after Strapi's query sanitization change; preserve documented DTOs.

## Admin and framework behavior requiring focused acceptance

| Surface | Required invariant |
|---|---|
| Content Manager relation picker/population | Available related records reflect the target content type's existing permissions; no denied target is revealed and permitted workflow remains usable |
| Category parent selector / custom admin service | Existing role boundaries remain effective; authorized users can select valid parents and unauthorized users cannot read or change protected relations |
| Document Service update/lifecycle | Existing create/update, draft/publish, relation, slug reservation and transactional outcomes remain valid; no extension depends on fields from Strapi's internal update-existence probe |
| Upload | Existing media references and file bytes remain available; Commerce's use of media fields is compatible with upload rules and current configured provider |
| Slug identity and URL behavior | Existing slug editing, uniqueness, publication visibility, route output and reservation ownership remain stable; no backfill or marker is replayed |

## Persistence and migration contract

Source state is a supported Commerce installation on Strapi `5.67.0`. The update must preserve each logical `documentId`, existing physical draft/published state, field values, commercial values, relations, media IDs/associations/bytes, admin/operator settings, Commerce slug reservations and Feature 009/010 completion markers. Zero unintended losses or changes are allowed.

No Commerce migration is planned because no Commerce data model or meaning changes and no required release migration was found. Strapi remains sole owner of its internal schema sync. Actual framework startup/schema activity must be inspected during Owner-run dynamic validation. Unexpected destructive schema changes, unsupported source states, failed/partial upgrades or uncertain migration outcomes require stopping and establishing actual state before any retry or recovery.

## Evidence contract

Evidence is tied to the exact full source SHA and environment. Report separately: reviewed source/docs, executed isolated unit and static/source checks, Owner-executed runtime/integration checks, failed checks and pending checks. Static evidence alone cannot establish runtime compatibility or data preservation. The Owner performs runtime/DB/integration acceptance only after Architect static review and required unit/source gates.
