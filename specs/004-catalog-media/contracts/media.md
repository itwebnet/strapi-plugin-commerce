# Public Catalog Media Contract (Proposal)

This contract is an architecture proposal for review. Owner approved always-present media and accepted the strict consumer schema update. Exact metadata fields remain subject to PLAN approval before TASKS.

## Response compatibility

Always return `media` on category, product and variant objects in existing category list, product list/detail and collection detail routes. Collection detail's nested products use the same projection. Collection list remains unchanged. No new query parameter is introduced.

Preserve existing fields, pagination, filters, identity and eligibility. Update canonical OpenAPI schemas and examples to require the additive `media` field. Strict consumers of the previous `additionalProperties: false` schemas must update those schemas; this compatibility tradeoff is explicitly accepted by Owner.

## Included response

Every relevant category, product, and variant object has a `media` array in every response. Empty or fully filtered lists are `[]`, never `null`. Preserve the native association order exactly; do not sort by file name, ID, or timestamp.

```json
{
  "media": [
    {
      "type": "image",
      "url": "https://media.example.test/catalog/item.webp",
      "mime": "image/webp",
      "alternativeText": "Blue product viewed from the front",
      "caption": null,
      "width": 1200,
      "height": 1200
    },
    {
      "type": "video",
      "url": "https://media.example.test/catalog/demo.mp4",
      "mime": "video/mp4",
      "alternativeText": null,
      "caption": "Product demonstration",
      "width": null,
      "height": null
    }
  ]
}
```

### `MediaItem`

| Field | Type | Meaning |
|---|---|---|
| `type` | `image` or `video` | Normalized from authoritative Upload MIME. |
| `url` | string | Publicly accessible Upload asset URL; never a signed private URL. |
| `mime` | string | Upload MIME type. |
| `alternativeText` | string or null | Accessible description maintained in Media Library. |
| `caption` | string or null | Optional asset caption. |
| `width` | integer or null | Image/video dimension when supplied by Strapi. |
| `height` | integer or null | Image/video dimension when supplied by Strapi. |

Do not expose Upload row IDs, provider, provider metadata, folder IDs, hashes, storage keys, or other internal fields. Category/product lists contain images only. Variant lists can interleave image and video.

## Unavailable media and publication

Resolve from the published catalog snapshot only. A missing relation, deleted file row, private asset, asset whose public access cannot be established, or file that cannot be projected is skipped; remaining items retain relative order, and the owning eligible catalog object remains present. If none remain, return `media: []`.

Use supported provider access semantics and available authoritative metadata to determine public accessibility; URL presence alone is insufficient. Never sign private files for public catalog reads. This is not a live storage health check. A provider outage, revoked URL, or object deleted after response generation may make a returned URL fail; the plugin does not make per-request provider probes. Deleting a Media Library file can remove its relations from draft and published content immediately, irrespective of entry D&P state.

## Authorization and errors

Existing Content Manager permissions control catalog edits and publication. Existing Upload plugin permissions control Media Library actions. Public reads remain subject to current catalog eligibility and sanitization. No new permission grants are introduced. Existing query validation and error behavior remain unchanged.

## Compatibility matrix

| Request | Proposed behavior |
|---|---|
| Existing catalog request | Established fields plus required `media` on applicable catalog objects. |
| Published owner with no associated files | `media: []` |
| Draft association not in published snapshot | Not returned |
| One missing/unreadable/private file among valid files | Missing file omitted; valid order retained |
| Media-only update | No collection membership or commercial value changes |
