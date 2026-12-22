# strapi-plugin-commerce

Universal headless commerce catalog plugin for Strapi 5. The package provides
native Category, Product, Variant and AttributeDefinition collections, guarded
catalog mutations, and a public read-only catalog API.

The implementation targets Strapi 5.67.0, `@strapi/sdk-plugin` 6.1.1,
TypeScript 5.9.3, Node.js 22 and PostgreSQL 17. Compatibility remains pending
clean-host and Owner runtime validation.

See [the catalog quickstart](specs/001-commerce-catalog/quickstart.md) for local
installation, the public API contract, and guarded validation responsibilities.

## Local Docker Compose development and validation

Feature 007 provides separate DEV and VALIDATE Compose projects. DEV uses
Compose Watch `action: rebuild` (Compose 2.22.0 or later) to build the Commerce
package, install it into the Strapi host, build the admin, and then replace the
Strapi service. Run Watch in a foreground terminal and stop it with Ctrl-C.
VALIDATE accepts packages only through the explicit approved-SHA update command.
Both projects use distinct databases, media volumes and loopback ports; local
secrets stay outside Git. See the [Feature 007 operations and validation guide]
(specs/007-docker-compose-development-validation/quickstart.md) for commands,
stop/start behavior and validation ownership. Docker/runtime acceptance remains
Owner-run after independent Architect review.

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

## Category hierarchy

In **Content Manager → Category**, select **Manage hierarchy** to arrange draft
Category placement and sibling order in a Strapi modal. Category creation,
content and publication remain in the native Content Manager. Moving a category relocates its descendants without
changing their individual publication state; publish each changed category
explicitly to update its public snapshot.

The public API adds three read-only operations under
`/api/commerce/catalog`:

- `GET /categories/tree` returns the eligible published tree.
- `GET /categories/{documentId}` returns one category and its immediate
  children.
- `GET /categories/{documentId}/products?limit=25&offset=0` returns products
  directly assigned to that category using the existing Product DTO and page
  envelope.

Every public category, product and collection read requires the complete
category ancestor chain to be eligible. A hidden or unpublished ancestor hides
its descendant branch and assigned products. Existing Feature 001–004 response
shapes remain in effect; see
[`specs/005-category-hierarchy/contracts/openapi.yaml`](specs/005-category-hierarchy/contracts/openapi.yaml).
Install/upgrade, Strapi lifecycle, Admin UI, RBAC and HTTP acceptance remain
Owner-run validation gates.
