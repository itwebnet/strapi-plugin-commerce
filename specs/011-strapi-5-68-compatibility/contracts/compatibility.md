# Strapi 5.68.0 Compatibility Contract

## Purpose and version boundary

This contract defines the unchanged Commerce API, functionality, authorization, and data-preservation requirements for the Owner-selected Strapi `5.68.0` target. It does not create new product behavior. Ordinary dependency resolution must succeed with normal peer enforcement. Runtime installation/startup and applicable functionality checks are performed in ABS F005; no separate Commerce runtime stand is used. Validation of upgrading an existing Commerce database from `5.67.0` is deferred.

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

No Commerce migration is planned because no Commerce data model or meaning changes and no required release migration was found. Strapi remains sole owner of its internal schema sync. The preservation requirement remains: no logical documents, physical versions, fields, commercial values, relations, media IDs/associations/bytes, operator settings, slug reservations, or Feature 009/010 markers may be unintentionally lost or changed. Validation of upgrading an existing Commerce database from 5.67.0 is deferred, so those preservation invariants and framework startup/schema activity are currently unverified. ABS F005 installation/startup and functionality checks do not constitute an existing-database upgrade test. Unexpected destructive schema changes, unsupported source states, failed/partial upgrades or uncertain migration outcomes require stopping and establishing actual state before any retry or recovery.

## Runtime validation placement and transfer gates

After Architect static review and successful mandatory unit/source gates for the exact F011 revision, the Owner may transfer the approved Commerce artifact to ABS F005 DEV/VALIDATE using the existing approved-SHA package synchronization procedure. Confirm the full Commerce source SHA, artifact provenance, target ABS environment/configuration, and ordinary peer dependency resolution before each transfer. In ABS F005, the Owner checks installation/startup and applicable Commerce functionality while implementing ABS, reusing existing contract/acceptance evidence and avoiding equivalent duplicate checks. Record both Commerce and ABS SHAs, environment identity, results, and evidence references. ABS VALIDATE remains subject to ABS's own stage gates. Stop if the approved SHA or environment identity cannot be verified.

## Evidence contract

Evidence is tied to the exact full source SHA and environment. Report separately: reviewed source/docs, executed isolated unit and static/source checks, Owner-executed runtime/integration checks, failed checks and pending checks. The recorded 170/170 unit PASS and typecheck PASS are associated with verified IMPLEMENT SHA `b58fa0be2885fde6f67083b9ee697028c32c46a4`; their execution was on `b9ee2a5a262e84583b92e0757a8a7ef6b8768653`, and the intervening changes through b58 were limited to `quickstart.md` and `tasks.md`, leaving source, tests, manifests, locks, and relevant configuration unchanged. These checks are not rerun absent relevant input changes. Static evidence alone cannot establish runtime compatibility or data preservation. The Owner performs runtime/integration acceptance only after Architect static review and required unit/source gates. Existing-Commerce-database upgrade checks remain pending and deferred; no unrun or deferred check may be reported as passed.
