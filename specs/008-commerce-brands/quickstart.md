# Commerce Brands PLAN Validation Guide

**Status**: Prepared scenarios only. No tests, builds, Strapi, database, Docker or
runtime checks were executed during PLAN. TASKS/IMPLEMENT must be approved first.

## Direct acceptance path for Owner (after Architect review and Owner approval)

1. On an isolated recoverable Commerce host, create Brands A and B and Products
   in two categories. Associate Products with Brand A using the standard
   Content Manager selector. Confirm one Product can have no Brand and each
   Product has at most one Brand.
2. Verify names and slugs reject case/trim-equivalent values found in any draft
   or published version of another Brand. Change Brand A's draft value while its
   published snapshot retains the old value; verify Brand B cannot claim the old
   value. Verify Brand A's own two versions do not conflict.
3. Exercise Keep, Hide and Detach from an otherwise eligible published Product.
   Query Product list/detail, category-products, collection nested Products,
   Brand list/detail and Brand products. Verify hidden Products are filtered
   before pagination everywhere, Brand data is never exposed while unpublished,
   Product own `publishedAt` is unchanged, and Detach clears both Product
   versions and never restores on republish.
4. With a published Brand, save only its draft mode (without publishing) and unpublish; verify unsaved form edits do not control the action. Confirm the
   current draft mode controls the operation. For an unpublished Brand, change
   mode and verify public visibility changes immediately; changing to Detach
   removes remaining associations from both Product versions, and prior detach
   is never restored.
5. Inject failures at each Detach and physical-delete Product cleanup stage.
   Confirm the full Brand operation and all Product relation/snapshot writes roll
   back, including inside the native bulk path.
6. Delete Brands in each configured mode. Confirm all Product draft/published
   associations clear and no other Product data or status changes.
7. Upgrade a disposable retained-data Commerce database using the project
   guarded procedure, repeat startup, and verify existing Products remain
   unbranded and all pre-feature catalog/media/admin state is retained.
8. Inspect native Content Manager draft and Published views when Product is
   associated with an unpublished Brand; confirm whether standard admin UX is
   acceptable without a custom editor.

Expected results are specified in [data-model.md](./data-model.md),
[lifecycle contract](./contracts/lifecycle.md), [administration contract](./contracts/administration.md),
and [OpenAPI proposal](./contracts/openapi.yaml). Existing Product eligibility,
variant rules, exact-price behavior, category/collection/media projections,
anonymous access, pagination and generic 404 behavior remain mandatory regression
checks.

## Codex evidence after implementation authorization

Run only the isolated unit groups listed in the approved TASKS, including Brand
normalization/all-version uniqueness, relation snapshot lifecycle, mode
orchestration/failure rollback, public mode filtering/projection and existing
catalog regressions. Run permitted typecheck and source/document checks as
assigned. Unit mocks prove algorithm/order/write set, not actual Strapi behavior.

## Owner-only dynamic evidence

Owner alone runs integration/contract/runtime/UI/RBAC/database tests after
Architect static approval and passing exact-revision unit/source checks. Dynamic
checks include actual Strapi 5.67.0 relation/D&P semantics, transaction/savepoint
rollback, Content Manager behavior, RBAC, native bulk paths, schema sync and
retained-data upgrade. Obtain actual outputs; no proposed command or test here is
evidence of success. Keep Feature 007 T025 and its deferred checks open.
