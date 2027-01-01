# Feature 011 Data Model and Preservation Invariants

This upgrade proposes no Commerce data-model change. The entities below define the state whose meaning must remain stable across a 5.67.0→5.68.0 host update.

## Persisted state

| Entity/state | Owner and identity | Fields/relationships in preservation scope | Upgrade invariant |
|---|---|---|---|
| Commerce logical document | Strapi content type + Document Service; stable `documentId` | Type, documentId, locale where enabled, draft/published physical rows, fields, commercial values, timestamps/publication state as applicable | No logical document or physical version is lost, duplicated, or unintentionally re-keyed; draft/published state and values retain meaning |
| Catalog relation graph | Strapi content types and relation tables | Category, Product, Variant, Brand, Collection links and order/membership where contractually meaningful | Every established relation remains attached to the same logical targets; no unauthorized relation becomes visible through Admin |
| Upload file and media relation | Strapi Upload plugin/provider and content relations | File ID/identity, metadata, provider key, bytes and all Commerce associations | Existing bytes and associations remain retrievable and associated; no file is re-uploaded or detached by upgrade |
| Commerce slug reservation | Commerce private model registered with Strapi schema sync; `entityType + normalizedSlugKey` unique key and owning `ownerDocumentId` | Reservation rows, uniqueness, owner mapping and lifetime semantics | Rows and uniqueness semantics remain; no backfill runs again and no marker is altered |
| Migration completion markers | Strapi Core Store; Feature 009 and 010 keys | `catalog-slug-backfill-v1` and existing Product-specific marker | Preserve marker names and values; no new marker or replay is introduced |
| Admin/operator state | Strapi-managed users, roles, permissions and plugin/host settings | Existing operator accounts, role grants, settings and access boundary | Records/settings remain; 5.68 permission-aware relation reads may filter visible targets according to existing grants, without widening access |
| Seed/reference state | Existing host-owned baseline and operator-maintained reference rows | Any currently used roles/settings/reference entries | No seed or reference rewrite is introduced; existing values are retained |

## Non-persistent package state

The host manifests and lockfiles define the resolved plugin/Strapi environment. The intended package transition is root Strapi `5.67.0→5.68.0`, root Design System `2.6.0→2.7.0`, and validation-host Strapi `5.67.0→5.68.0`. React, router, styled-components, Node and npm pins remain unchanged unless approved evidence changes this scope.

## Migration conclusion and validation boundary

No Commerce-owned schema, record, seed, reference or marker transformation is planned. Strapi is the sole schema-sync owner. This is not a claim that framework startup cannot perform internal schema work. Validation of an existing Commerce database upgrade from Strapi 5.67.0 is deferred. Its before/after preservation and actual framework migration/startup evidence do not exist and must not be inferred from ABS F005 installation or functionality checks. The preservation invariants in this document remain requirements for any future separately authorized upgrade validation. Unknown source state, destructive schema behavior, data loss or unexpected marker changes are stop conditions; no blind retry or implicit recovery is allowed.

## Runtime validation placement

The Owner performs the target Strapi 5.68.0 install/start and applicable Commerce functionality validation in the existing ABS F005 implementation context; no separate Commerce runtime environment is created. Transfer of the approved Commerce artifact to ABS F005 DEV/VALIDATE is allowed only after Architect static review and successful mandatory unit/source gates for the exact F011 revision. Use the existing approved-SHA synchronization procedure and record both Commerce and ABS source SHAs, environment/config identity, and applicable evidence references. Reuse an ABS F005 result for a Commerce invariant only when that result explicitly exercises the invariant; otherwise leave it pending. These target-version checks do not prove preservation of an existing Commerce 5.67.0 database.

## Validation data handling

For current runtime acceptance, use only the ABS F005 DEV/VALIDATE environments under their existing Owner-controlled operating procedures. Record environment identity, exact ABS SHA, and exact Commerce implementation SHA. Any synthetic fixtures or uploaded objects created solely for an applicable check must have exact identities recorded and be removed after evidence capture; verify removal under the owning environment procedure. Never clear or prune persistent volumes, overwrite an existing data set, or delete unrelated operator data. Existing Commerce database upgrade validation is deferred; if separately authorized later, first establish a supported 5.67.0 baseline and use guarded procedures without resetting an uncertain environment.
