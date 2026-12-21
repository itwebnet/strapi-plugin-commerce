# strapi-plugin-commerce

Universal headless commerce catalog plugin for Strapi 5. The package provides
native Category, Product, Variant and AttributeDefinition collections, guarded
catalog mutations, and a public read-only catalog API.

The implementation targets Strapi 5.67.0, `@strapi/sdk-plugin` 6.1.1,
TypeScript 5.9.3, Node.js 22 and PostgreSQL 17. Compatibility remains pending
clean-host and Owner runtime validation.

See [the catalog quickstart](specs/001-commerce-catalog/quickstart.md) for local
installation, the public API contract, and guarded validation responsibilities.

The configurable attribute editor uses the standard Strapi Content Manager.
Commerce collections open related entries on their own pages by default.
On an existing installation, use **Configure the view → Relation open behavior
→ Navigate to page** for Category, Product, Variant and Attribute Definition.
Edit characteristics on the full entry page, not in the relation modal; the
pinned Strapi context does not identify the modal's current document.

Categories and products support ordered image galleries; variants support an
ordered list of images and video. Manage these optional associations with the
standard Strapi Media Library and Content Manager. Changes follow the owning
entry's Draft & Publish lifecycle. Public catalog Category, Product and Variant
objects always include a `media` array, including `[]` when no associated file
is publicly available. Each item contains `type`, `url`, `mime`, `alternativeText`,
`caption`, `width` and `height`. Local Upload URLs are `/uploads/...` paths
relative to the configured Strapi base URL. Missing, private, unsupported or
unclassifiable files are omitted; the public API does not return signed private
URLs. See [the canonical Catalog API schema](specs/001-commerce-catalog/contracts/openapi.yaml)
and [collection response schema](specs/003-product-collections/contracts/openapi.yaml).
