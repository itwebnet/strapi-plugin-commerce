# Catalog Media Research

**Revision studied**: `bee081f970452cda69373e8d85b61dfdcc76bad8`

**Installed Strapi**: `@strapi/strapi` 5.67.0 and `@strapi/upload` 5.67.0 (read from installed package metadata; source inspected locally).

## Findings and design decisions

### DEV provider evidence (T001)

Read-only inspection of `/mnt/build-ssd/Projects/.commerce-validation-f002.w9esmE/upgrade-host` found no provider override in `config/plugins.ts` (its Upload config only sets global MIME security), and no environment-specific plugin configuration files. The host pins `@strapi/strapi`, `@strapi/upload`, and installed `@strapi/provider-upload-local` to `5.67.0`. Strapi Upload's 5.67.0 defaults set `provider: 'local'`; the local provider writes files under the host public `uploads` directory and returns `/uploads/<hash><ext>`. Upload registers that path as an unauthenticated `koa-static` route. The provider inherits Upload's base `isPrivate()` implementation, which returns `false`; Strapi calls `getSignedUrl()` only when `isPrivate()` is true and the file's provider matches configured provider. Evidence is source/configuration only: no `.env` values were read, no host service was started, and no runtime provider state or actual file response was observed. For this verified DEV configuration, local-provider media are public by the native Strapi mechanism. A file whose stored provider differs from configured `local` is not established as public by these sources and must be omitted. This evidence does not claim public accessibility for a later host/provider/configuration.

### Native fields, Content Manager, and order

Strapi's media attribute supports `multiple` and `allowedTypes`; installed type declaration is `node_modules/@strapi/types/dist/schema/attribute/definitions/media.d.ts`. The Upload picker filters additions by allowed MIME (`node_modules/@strapi/upload/dist/admin/components/AssetPickerDialog/PickerSelectionProvider.mjs`) and uses array append and `moveFile` reorder operations (`pickerSelection.mjs`). Official Content Manager documentation describes drag/drop order for multiple media fields. Therefore the minimum data model is one native multiple media attribute per catalog owner, with no custom ordering table. The user-approved `media` API order follows the native relation order.

### Server-side type enforcement

In Strapi 5.67.0, `node_modules/@strapi/core/dist/services/entity-validator/index.js` builds a generic mixed validator for media attributes (around lines 248–265); the inspected backend source does not apply the schema `allowedTypes` MIME restriction on writes. `allowedTypes` is therefore a UI selection filter, not an authoritative guard for direct supported server writes. To satisfy the approved type rule, the plan places a focused MIME check in the existing `server/src/services/catalog-mutation.ts` / integrity path, resolving submitted Upload file IDs to authoritative file records. This does not introduce another media service. Future isolated unit tests must cover images-only and images-plus-videos. Owner acceptance must exercise Content Manager and supported direct Document Service write paths. This conclusion is version-specific.

Strapi global Upload `allowedTypes` / `deniedTypes` configuration governs uploaded files globally and is not equivalent to the catalog field attachment rule. This feature does not change host configuration.

### Draft & Publish association isolation

The official Strapi Draft & Publish documentation describes draft and published document snapshots and explicit publish/unpublish/discard operations. Installed Strapi migration source `node_modules/@strapi/core/dist/migrations/database/5.0.0-discard-drafts.js` includes media/upload relation copying (`copyMorphRowsByIdMap`), corroborating native relation participation in D&P. The design keeps associations in the owning native media attribute and relies on Strapi's document lifecycle; no plugin-managed draft copy is proposed.

This is source-level research, not runtime proof for this plugin's content types. Owner must verify save, publish, reorder, discard, and unpublish with the exact host version/configuration before acceptance.

### File deletion and unavailable media

Installed Upload service `node_modules/@strapi/upload/dist/server/services/upload.js` removes provider objects/formats and then deletes the Upload file record; relation cleanup is not gated by the catalog entry's publication state. Official Media Library docs warn that deleting an asset in use breaks linked content. Therefore deleting a file in Media Library is a global destructive asset action that can affect draft and published associations immediately. That differs from unlinking the media from a catalog entry, which follows the owning entry's D&P boundary. The agreed API policy still omits unavailable items and preserves the catalog record and other projected items.

The plugin can omit an association whose file row/relation is absent or not readable at projection time. It cannot reliably detect an object-store outage or later provider 404 without a network probe; no per-request remote probe is proposed. Upload's output service can sign files for private providers; the public Catalog API must not use that capability. Resolve public accessibility using the configured provider's supported access semantics; omit private assets or assets whose public accessibility cannot be established from available metadata. Do not generate signed private URLs. A public URL at response time does not guarantee future availability.

### Public projection and compatibility

The Feature 001 OpenAPI schemas use `additionalProperties: false`, so unconditionally adding `media` can break strict consumers despite being conceptually additive. Owner chose an always-present `media` field on category/product/variant objects, including `[]` for no or filtered assets. Update canonical OpenAPI schemas and examples; strict legacy consumers must update their schemas. Collection detail uses the same nested product projection; collection list remains unchanged. No include parameter is introduced.

The projection allowlist is `type`, `url`, `mime`, `alternativeText`, `caption`, `width`, and `height`. It omits database IDs, provider identity/metadata, storage keys, folders, hashes, and unrelated upload internals. Text metadata and dimensions are nullable when Strapi has no value. Type is normalized to `image` or `video` from authoritative MIME. The verified local provider returns `/uploads/...`; public clients resolve this path relative to the configured Strapi base URL. The projector does not construct an absolute URL from request headers or provider metadata.

### Permissions

Use existing Strapi Content Manager and Upload permissions. Content entry edits and publication remain governed by Content Manager roles; browsing/selecting/uploading/updating/deleting assets remains governed by Upload plugin permissions. Do not grant roles or alter host permissions automatically. Public catalog projection applies the existing public eligibility and sanitization boundary.

### Compatibility and persistence

Optional media associations require no backfill: legacy entries have no associations and project as `[]`. No custom table or migration is proposed. Exact install/upgrade behavior and data retention still requires Owner runtime acceptance on a synthetic copy. Existing collection membership and product/variant commercial fields remain untouched.

## Sources

- Official [Strapi Content Manager documentation](https://docs.strapi.io/cms/features/content-manager)
- Official [Strapi Media Library documentation](https://docs.strapi.io/cms/features/media-library)
- Official [Strapi Draft & Publish documentation](https://docs.strapi.io/cms/features/draft-and-publish)
- Official [Strapi Document Service API](https://docs.strapi.io/cms/api/document-service)
- Official [Strapi relation API documentation](https://docs.strapi.io/cms/api/rest/relations)
- Version-qualified local evidence listed above in installed `node_modules` 5.67.0 source. The local source is the precise version evidence; docs are used for supported product behavior.

## Evidence limits and risks

- No Strapi host, runtime, database, build, or tests were started/run. Source evidence does not establish integration behavior for this plugin.
- Native Upload deletion can sever published links immediately. User clarification specifies API handling but does not restore deleted asset relations; this is a documented operational limitation.
- External storage outages and URL expiry after response cannot be detected without remote checks.
- Owner approved always-present media and the strict consumer compatibility tradeoff. The local-provider output format and `isPrivate` mechanism were verified for the named DEV host during T001; other providers remain unsupported and must not be inferred public from URL presence.
