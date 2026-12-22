# Category Parent Selector Administration Contract

**Status**: PLAN proposal; no external/public contract change.

## Content Manager field

The existing Category `parentDocumentId` field remains the sole parent value. The proposed field input is a native Commerce custom field backed by the existing nullable string value.

- Show a clear/root option and one choice per eligible Category in the authenticated draft tree.
- Display and search choices by full root-to-category human-readable path (`Root → Child → Category`). Do not require manual technical ID entry.
- Include accessible published and draft categories; exclude the edited Category and its descendants.
- Selection writes the chosen logical `documentId`; clearing writes `null`.
- Save, Publish, Unpublish, Discard and other document actions remain native Content Manager actions.
- Do not send a category mutation from the selector component or write directly to storage.
- While loading, denied, failed, or unable to resolve the current non-null parent, disable selection and clearing, show a generic unavailable state, and preserve the existing native form value exactly. Do not emit an onChange or substitute null/empty string because options are absent. Only explicit clearing on an available selector writes null. Do not expose protected identifiers or labels.

## Existing internal Admin read

Reuse `GET /commerce/category-tree` as defined in Feature 005 [`contracts/administration.md`](../../005-category-hierarchy/contracts/administration.md). It is authenticated, uses Content Manager Category read and field permissions, returns draft hierarchy and publication status, and fails closed if the complete safe tree cannot be read. The selector creates paths from that response; it does not add fields to the response or expose it through the public catalog API.

## Save and integrity contract

The normal Category Content Manager save submits `parentDocumentId` through the existing guarded native mutation path. Existing middleware remains responsible for target validity, RBAC, cycle rejection, append-to-sibling placement, draft/published snapshot behavior, and publication's published-ancestor requirement. The selector's exclusion filter is not treated as server-side validation.

## Unchanged contracts

- Feature 005 Category Tree read and placement routes and response semantics.
- Feature 001–004 public category/product/collection/media/attribute/commercial contracts.
- Existing stored category data and Product-to-Category / definition-to-Category relations.

No new route, request/response contract, permission, public API field or storage field is proposed.
