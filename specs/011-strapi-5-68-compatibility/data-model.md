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

## Migration conclusion

No Commerce-owned schema, record, seed, reference or marker transformation is planned. Strapi is the sole schema-sync owner. This is not a claim that framework startup cannot perform internal schema work. The Owner-run upgrade records before/after state and the actual framework migration/startup result. Unknown source state, destructive schema behavior, data loss or unexpected marker changes are stop conditions; no blind retry or implicit recovery is allowed.

## Validation data handling

Use only the isolated Feature 007 DEV and VALIDATE environments. Record environment identity and the exact implementation SHA. Capture a bounded baseline of records, IDs, values, relations, publication states, media identities/associations, role grants, slug reservations and markers before upgrade. Any synthetic fixtures created solely for this run must have their exact IDs and owned files recorded and be removed after evidence capture; verify removal. Never clear or prune persistent volumes, overwrite an existing data set, or delete unrelated operator data. If a valid 5.67.0 baseline cannot be established in the approved isolated environment, stop and get Owner direction rather than resetting it.
