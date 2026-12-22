# Category Hierarchy Install and Upgrade Acceptance

**Owner-run during VALIDATE only.** Run only on an isolated guarded Commerce
DEV environment after Architect static approval and exact-revision unit/source
verification. Never run against ABS. Record the full source SHA, host identity
and actual output.

1. Using the established guarded baseline procedure, capture synthetic existing
   Category fields/relations, Product.category assignments, AttributeDefinition
   relations, media links and Draft & Publish states. Include representative
   legacy categories without `parentDocumentId` or `sortOrder` values.
2. Back up or snapshot the disposable environment using the project Runbook.
   Synchronize and install the approved revision using its guarded commands;
   restart Strapi through the existing Owner procedure.
3. Verify legacy categories remain roots and retain content, relations, media,
   draft/published state and public DTO fields. Verify no separate hierarchy
   records or duplicate data appeared.
4. Repeat startup once. Confirm hierarchy fields remain stable and all retained
   data and Feature 001–004 response envelopes remain unchanged.
5. Create and publish a synthetic nested category through native Content
   Manager, then verify the new tree/detail/product endpoints and existing
   Product/Collection reads. Confirm ancestor visibility and explicit
   publication behavior.
6. Record pre/post snapshots, exact requests and responses, guarded commands,
   rollback result if applicable, full tested SHA, environment identity and
   observed output. Do not infer success from compilation or unit tests.

Commands and credentials must come from the project Runbook and Owner's guarded
environment. Never copy secret values into this document, shell history, logs,
or Git. This is preparation only; no install, upgrade, startup or database check
has been run by Codex.
