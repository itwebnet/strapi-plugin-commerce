# Feature 007 Data and State Model

**Status**: PLAN proposal. These are environment/provenance records, not Commerce domain model changes.

## Entities

| Entity | Fields / contents | Owner and persistence |
|---|---|---|
| DEV environment | Compose project identity; Strapi host and PostgreSQL services; loopback endpoint; own environment configuration; PostgreSQL data; Upload/media files; Commerce package built into DEV image | Compose-managed development services. DB and media persist in DEV-only named volumes. Source remains the checked-out Commerce working tree. |
| VALIDATE environment | Compose project identity; Strapi host and PostgreSQL services; loopback endpoint; own environment configuration; PostgreSQL data; Upload/media files; installed Commerce package | Compose-managed validation services. DB and media persist in VALIDATE-only named volumes. Installed package comes from the approved-SHA tarball. |
| Built Commerce package | npm package name/version; files from `npm pack`; package tarball SHA-256; source commit SHA; build Node/npm/SDK versions | Created from an exported committed source tree. Artifact and non-secret provenance record live outside Git and are distinct from environment data. |
| Installed package identity | Installed package name/version; hashes/equality of package metadata and Strapi server/admin entrypoints against the tarball; source SHA and tarball SHA associated with the update | Stored in VALIDATE host dependency state and the non-secret update record. It is replaced by a later explicit update, not by DEV activity. |
| Environment configuration | Compose project and service variables, DB credentials, Strapi secrets, bind ports and non-secret runtime options | Separate DEV and VALIDATE owner-only files outside Git. Never copied between environments or into artifacts/logs. |
| Synthetic validation marker | Unique synthetic record/document identifier and an uploaded test file with checksum | Created by Owner in each environment for dynamic persistence/isolation checks. Never imported from legacy hosts, ABS, or PROD. |

## Relationships and invariants

- One environment owns one PostgreSQL database volume and one uploads volume. DEV and VALIDATE never share either volume, service network, configuration file, or host port.
- DEV's installed package is built into the image from the active source tree by Compose Watch rebuild. VALIDATE's installed package is identified by exactly one approved full source SHA and one tarball SHA-256.
- An update changes package/runtime state only. It does not initialize, migrate from another environment, or remove database/media state.
- `stop`, `start`, `restart`, `up`, and normal package update preserve both data volumes. Cleanup is a separate destructive transition requiring explicit Owner permission; no normal operation exposes it.
- Source changes may advance DEV package/runtime state. They cannot change VALIDATE package identity or runtime state.
- A failed package build/install/restart/readiness check is recorded as failed/incomplete, never as validated. Existing VALIDATE database/media state remains attached and available for investigation/retry.
- A provenance record identifies the requested source SHA, artifact digest and package identity. Readiness plus a matching installed artifact is required before the update command returns success.

## Lifecycle

```text
DEV:       stopped --Compose up--> starting --DB healthy + Strapi ready--> running
running --Commerce source edit--> successful DEV image build --> Compose recreates Strapi --> running
running --Compose stop/down--> stopped (data retained)

VALIDATE:  stopped/running --explicit approved-SHA update--> building
building --pack/hash/install/host build--> starting
starting --installed artifact matches + Strapi/plugin ready--> running at recorded SHA
any update failure --> failed/incomplete (data retained; no success claim)
running --Compose stop/down--> stopped at recorded SHA (data retained)
```

DEV image build failure must not replace the running Strapi service. VALIDATE first activation requires an explicit approved-SHA update; subsequent starts require the retained successfully installed artifact, including after down/up.

An invalid/unapproved SHA fails before package installation or VALIDATE service mutation. A missing required secret or port collision blocks startup. No lifecycle state implies a cleanup or data transfer.
