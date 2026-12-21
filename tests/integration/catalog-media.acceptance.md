# Catalog Media Acceptance (Owner-run VALIDATE)

**Status**: Prepared only. Codex must not execute these scenarios. Run after Architect static review and passing required unit/source checks for the exact accepted IMPLEMENT SHA. Use synthetic records only.

## Environment and provider guard

Use the existing guarded host procedure in `tests/integration/helpers/owner-host.ts`. Record source SHA, host path/identity, Strapi and Upload versions, selected database target, and synthetic/disposable status. Do not print or copy secrets. The inspected DEV configuration at `/mnt/build-ssd/Projects/.commerce-validation-f002.w9esmE/upgrade-host` has Strapi/Upload/local provider 5.67.0; provider evidence is documented in `specs/004-catalog-media/research.md`. Confirm the validation host still has that provider configuration. Stop if provider identity differs or is unknown; no non-local provider behavior is claimed by this feature.

## Scenarios and expected results

1. **Install and legacy records**: install/update on guarded synthetic legacy records without media. Existing Category, Product, Variant and Collection records remain readable/editable with no migration or backfill; public objects include `media: []`.
2. **Content Manager and Upload permissions**: through native Strapi Content Manager select multiple images for Category/Product and multiple images/videos for Variant. Verify Upload/Content Manager role checks are respected without changing permission grants. Attempt incompatible media through the picker; it must not be added.
3. **Order persistence**: save image/image order on Category and Product; save image/video/image on Variant; close/reopen and verify native order exactly. Public media order matches the saved sequence, including video interleaving.
4. **Draft & Publish**: start with a published list, add/remove/reorder in a draft, and confirm public API still returns the published list. Publish and verify the new list. Separately discard draft, unpublish and republish, confirming no draft-only media is exposed.
5. **Public DTO and API contracts**: read category list, product list/detail, and collection detail. Each Category, Product and Variant object has a `media` array; no-media and all-filtered cases use `[]`. Fields match Feature 001 OpenAPI; collection detail product projection matches Feature 003. Pagination, existing field values, visibility, collection membership and commercial values remain unchanged.
6. **Public/private URL guard**: on this local-provider DEV, verify public local Upload records with `/uploads/...` paths are returned as relative paths to the configured Strapi base URL. Verify API output has only the documented allowlist and contains no Upload IDs, provider metadata, private storage keys, `isUrlSigned`, or signature query. A synthetic row with a non-local provider, unexpected URL form or signed flag must be omitted. Do not configure or use a private provider for this scenario.
7. **Server-side MIME boundary**: through supported Content Manager and direct Document Service mutation paths, attempt category/product video and variant audio/PDF. Verify rejection and no association change; verify category/product images and variant images/video are accepted. Verify publish also rejects a pre-existing invalid association.
8. **Missing/deleted assets**: on disposable synthetic media only, test an unresolved/missing file reference and a Media Library file deletion. Verify only unavailable media is omitted, the eligible catalog entry and remaining files stay in the response, and an empty result is `[]`. Note that deleting an Upload file can sever draft and published relations immediately; unlinking from a catalog draft remains governed by D&P.

## Limits to record

- Provider availability after an API response is not probed. A later local file deletion or filesystem issue can invalidate a previously returned URL.
- The evidence and implementation support the installed local provider only. A host configured with another provider must stop and obtain a separately approved/researched provider policy before claiming support.
- No scenario result is implied by this preparation document. Owner records exact actions, source SHA, host/version, and actual output during VALIDATE.
