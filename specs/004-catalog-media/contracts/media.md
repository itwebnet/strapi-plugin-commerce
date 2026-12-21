# Public Catalog Media Contract (Proposal)

This contract is an architecture proposal for review. The approved specification requires media and compatibility, but does not settle whether exposure is opt-in or define exact metadata names. Architect and Owner approval is required before TASKS.

## Opt-in and compatibility

Proposed query parameter: `include=media` on existing category list, product list/detail, and collection detail routes. The parameter adds media to relevant category, product, and variant objects in those responses. Collection detail's nested products use the same projection. Existing collection list remains unchanged.

If `include` is absent, existing response bodies and schemas remain unchanged. If present, its value must be exactly `media`; repeated or unsupported values are rejected using the API's existing validation/error convention. Existing pagination, filters, identity, and eligibility remain unchanged.

This explicit opt-in is intended to honor existing OpenAPI `additionalProperties: false` consumers. Architect/Owner may choose a different compatibility policy; do not silently implement one.

## Included response

Every relevant category, product, and variant object has a `media` array when requested. Empty or fully filtered lists are `[]`, never `null`. Preserve the native association order exactly; do not sort by file name, ID, or timestamp.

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
| `url` | string | Upload plugin output URL; can be provider-signed. |
| `mime` | string | Upload MIME type. |
| `alternativeText` | string or null | Accessible description maintained in Media Library. |
| `caption` | string or null | Optional asset caption. |
| `width` | integer or null | Image/video dimension when supplied by Strapi. |
| `height` | integer or null | Image/video dimension when supplied by Strapi. |

Do not expose Upload row IDs, provider, provider metadata, folder IDs, hashes, storage keys, or other internal fields. Category/product lists contain images only. Variant lists can interleave image and video.

## Unavailable media and publication

Resolve from the published catalog snapshot only. A missing relation, deleted file row, or file that cannot be projected is skipped; remaining items retain relative order, and the owning eligible catalog object remains present. If none remain, return `media: []`.

This is not a live storage health check. A provider outage, revoked URL, or object deleted after response generation may make a returned URL fail; the plugin does not make per-request provider probes. Deleting a Media Library file can remove its relations from draft and published content immediately, irrespective of entry D&P state.

## Authorization and errors

Existing Content Manager permissions control catalog edits and publication. Existing Upload plugin permissions control Media Library actions. Public reads remain subject to current catalog eligibility and sanitization. No new permission grants are introduced. Invalid include values use the existing public API query validation response; details must follow the actual controller error envelope when implemented.

## Compatibility matrix

| Request | Proposed behavior |
|---|---|
| Existing request without `include` | Exact established response shape, no added fields. |
| `include=media` | Established fields plus `media` on applicable catalog objects. |
| Published owner with no associated files | `media: []` |
| Draft association not in published snapshot | Not returned |
| One missing/unreadable file among valid files | Missing file omitted; valid order retained |
| Media-only update | No collection membership or commercial value changes |
