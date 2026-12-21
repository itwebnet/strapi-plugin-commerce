# Feature 002 Owner upgrade procedure (V1)

**Status:** pending Owner execution. This procedure must not target or modify the
Feature 001 validation environment. Use a separately approved disposable copy
with an independently recoverable pre-upgrade snapshot, synthetic data and a
loopback-only Strapi 5.67.0 host/PostgreSQL 17 database. Do not proceed unless the
Owner has confirmed the copy and recovery snapshot.

1. On the old Feature 001 artifact, before replacing it, create a separately
   approved copy and recoverable snapshot. Set `COMMERCE_UPGRADE_COPY_DIR`,
   `COMMERCE_DATABASE_NAME=commerce_validation_002_<synthetic_suffix>` and an
   owner-only `COMMERCE_PRE_UPGRADE_CAPTURE_OUT` path outside the repository.
   Capture IDs, draft/published snapshots, logical/physical relations and maps:

   ```bash
   ATTRIBUTE_EDITOR_CAPTURE_OLD=1 node tests/integration/dist/tests/integration/attribute-editor-upgrade.acceptance.js
   ```

   Also capture the old native Content Manager layouts and redacted public DTOs
   in Owner validation output. The TS capture file is written mode 0600.
2. Stop the host and verify the recoverable snapshot. Preserve the old artifact
   and capture output. Do not use the Feature 002 artifact guard for this step.
3. Install the exact Architect-approved Feature 002 package into the approved
   copy using the existing Feature 001 guarded host procedure. Verify package
   SHA-256 and installed server/admin asset equality before starting the host.
4. Start the stopped disposable host once to apply native schema synchronization.
   Repeat one clean stop/start to check idempotence. Do not run migration or host
   commands against any other database.
5. Execute the guarded schema/state comparison using the TS harness after startup:

   ```bash
   ATTRIBUTE_EDITOR_UPGRADE=1 node tests/integration/dist/tests/integration/attribute-editor-upgrade.acceptance.js
   ```

6. Compare against step 1: IDs, both snapshots, joins/anchors, map contents and
   scalar kinds, layouts, and public DTOs must be unchanged. Confirm exactly two
   nullable Attribute Definition additions (`displayName`, `allowedValues`), no
   backfill, and no new required constraint. Configure a new synthetic definition
   only after the comparison passes.
7. Retain the actual redacted output, environment identity, old/new artifact
   hashes, source SHA and repeat-start result for Architect review. A failed
   comparison requires stopping and restoring the approved snapshot; do not
   attempt an in-place repair or downgrade.

The TypeScript harness is compiled by `npm run acceptance:compile`; Codex does not
execute it. Step 1 is intentionally separate from post-install artifact guards.
