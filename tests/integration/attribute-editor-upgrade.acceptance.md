# Feature 002 Owner upgrade procedure (V1)

**Status:** pending Owner execution. This procedure must not target or modify the
Feature 001 validation environment. Use a separately approved disposable copy
with an independently recoverable pre-upgrade snapshot, synthetic data and a
loopback-only Strapi 5.67.0 host/PostgreSQL 17 database. Do not proceed unless the
Owner has confirmed the copy and recovery snapshot.

1. On the accepted Feature 001 artifact, before replacing it, create a separately
   approved copy and recoverable snapshot. The baseline guard pins source
   `6e26a2b9a2b8628c7f90677c978f7f14a8bfb742` and artifact SHA-256
   `bb764305f100f4653bcfc4a46e6074f712e3d3edcf7386483a744190b1f4c72d` from the
   accepted F001 record in `specs/001-commerce-catalog/tasks.md`. Set
   `COMMERCE_BASELINE_SOURCE_SHA`, `COMMERCE_BASELINE_ARTIFACT_PATH`,
   `COMMERCE_BASELINE_ARTIFACT_SHA256`, `COMMERCE_UPGRADE_COPY_DIR`,
   `COMMERCE_UPGRADE_COPY_ID`, `COMMERCE_DATABASE_NAME=commerce_validation_002_<synthetic_suffix>`,
   `COMMERCE_F001_VALIDATION_HOST_DIR`, `COMMERCE_F001_VALIDATION_DATABASE_NAME`,
   `COMMERCE_RECOVERY_SNAPSHOT_PATH` and an
   owner-only `COMMERCE_PRE_UPGRADE_CAPTURE_OUT` path outside the repository.
   The guard resolves and compares both host paths/database names, then verifies
   the recovery snapshot is nonempty and owner-only before loading Strapi. It
   records the snapshot path and SHA-256 in the baseline for post-install
   identity comparison. Keep the existing Feature 001 validation environment
   untouched.
   The guard verifies Node 22.23.4, Strapi 5.67.0, installed package content
   equality with the accepted tarball and a loopback PostgreSQL database before
   capture. It records source/artifact/host/database/copy identity without
   recording credentials. Capture logical snapshots plus physical rows, every
   plugin content table, relation/join table, DDL column type/nullability/default,
   draft/publication anchors and retained maps:

   ```bash
   ATTRIBUTE_EDITOR_CAPTURE_OLD=1 node tests/integration/dist/tests/integration/attribute-editor-upgrade.acceptance.js
   ```

   Before the initial V1 Strapi load, verify the baseline file's copy ID, host,
   database and recovery snapshot identity against the current guarded inputs.
   After schema sync, explicitly confirm `displayName` and `allowedValues` are
   null on every retained legacy definition until Owner configuration.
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

6. Compare against step 1: IDs, both snapshots, physical rows and relation/join
   rows, draft anchors, map contents and scalar kinds, layouts, and public DTOs
   must be unchanged. The executable comparison performs a second native host
   load and requires identical physical schema and rows. Confirm exactly two
   nullable Attribute Definition additions (`displayName`, `allowedValues`), no
   backfill, and no new required constraint. Configure a new synthetic definition
   only after the comparison passes.
7. Retain the actual redacted output, environment identity, old/new artifact
   hashes, source SHA and repeat-start result for Architect review. A failed
   comparison requires stopping and restoring the approved snapshot; do not
   attempt an in-place repair or downgrade.

The TypeScript harness is compiled by `npm run acceptance:compile`; Codex does not
execute it. Step 1 is intentionally separate from post-install artifact guards.
