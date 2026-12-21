# Catalog Media Data Model

## Ownership and persistence

Media remains native Strapi Upload file data, associated through a native multiple media attribute on the owning catalog content type. The plugin does not own file bytes, duplicate file metadata, or create a second association table.

| Owner | Proposed native attribute | Cardinality | Eligible media |
|---|---|---:|---|
| Category | `media` | 0..n | images |
| Product | `media` | 0..n | images |
| Variant | `media` | 0..n | images, videos |

The same attribute name maps directly to the approved public ordered list. No explicit position field is proposed: native multiple media selection order is the source of order and the API preserves it without sorting.

## State and lifecycle

The association is part of the owning category/product/variant document. Saving association edits changes that document's draft. Public reads resolve only the published snapshot selected by existing catalog eligibility rules. Publication makes the corresponding media association change public; discard/unpublish follow existing Strapi and plugin lifecycle behavior. There is no independent media publication state.

An empty optional association is valid and needs no backfill. On public projection it is represented by `media: []`. An absent/deleted/unreadable or private Upload record is omitted from the projected list. A physical Media Library deletion can immediately remove the Upload record and its relations across draft and published sides, so it is not equivalent to clearing an association in a catalog draft.

## File typing and metadata

`allowedTypes` is configured for the native picker. Because Strapi 5.67.0 core does not apply this restriction to server-side media writes, the plan adds a narrow check at the existing catalog mutation/integrity boundary against the authoritative Upload record MIME. Type mapping is image MIME prefix → `image`; video MIME prefix → `video`. Reject unsupported or missing MIME. The variant permits either mapped type; category/product only `image`.

The public item allowlist is intentionally independent from the persistence model. For the verified local provider, `url` is the native `/uploads/...` path relative to the configured Strapi base URL:

```text
MediaItem
  type: "image" | "video"
  url: string
  mime: string
  alternativeText: string | null
  caption: string | null
  width: integer | null
  height: integer | null
```

Provider-specific fields and file IDs are not exposed by this proposal. Image/video dimensions can be unavailable and are nullable. Private or unclassifiable assets are omitted; no private signed URL is generated or returned.

## Invariants

- A media association belongs to exactly the owning catalog entry's content snapshot; no duplicate plugin-owned link is maintained.
- Media is optional for every owner type.
- Category/product entries may reference only images; variants may reference images and videos.
- Relative association order is stable through save and public projection, including mixed variant media.
- Catalog identity, category/product/variant relationships, collection membership, attributes, and commercial values are not part of this model and remain unchanged.
