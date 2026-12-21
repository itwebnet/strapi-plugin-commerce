# Product Collections retained-data upgrade (Owner V1)

This procedure is prepared only. Run after Architect static approval and exact
revision unit/source success. It requires the separately identified disposable
Feature 002 copy and recovery snapshot described in `../../specs/003-product-collections/quickstart.md`.

1. On the old Feature 002 package and Node 22.23.4, capture baseline using
   `captureOwnerUpgradeBaseline()` before installing the Feature 003 artifact.
   Keep the source/artifact, host/database/copy identity and recovery digest.
2. Stop the host, install the exact package artifact, verify package equality and
   identity guards, then start native Strapi schema synchronization. Run
   `verifyProductCollectionsUpgrade()` against that exact source and artifact.
3. Stop/start once more and compare physical table/column state and logical records.
   Require old Product/category/variant/definition schema and values, parent/variant
   links, IDs, attribute maps, timestamps and public DTOs to remain unchanged; legacy
   Product membership is empty. New Collection and join storage plus the nullable
   Product JSON field are additive, and Product membership has no default/backfill.
4. Inspect the native full Product edit view and saved layout. A missing `collections`
   field on an upgraded saved layout is added only through Configure the view. Preserve
   existing attributes editor and all prior layout settings.

Do not reset schema history, repair old rows, use ABS or the retained validation host,
or combine this upgrade with a fresh-install run. Stop and retain evidence on mismatch.
