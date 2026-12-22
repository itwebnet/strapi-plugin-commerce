# Category Parent Selector Validation Guide

**Status**: IMPLEMENT verification is recorded below. Owner VALIDATE commands and scenarios are prepared, not executed. Architect review of the exact implementation SHA and Owner stage approval are required before any Owner dynamic check.

## Responsibility and environment boundary

- Codex runs only isolated unit tests and inspected non-runtime source checks. It does not build, start Strapi, install into a host, or access a database for this feature.
- Owner alone runs integration, UI, host installation/upgrade, database, and runtime checks after Architect static approval and passing exact-revision unit/source checks.
- Use only an Owner-controlled disposable Strapi 5.67.0 host and synthetic categories. Never use ABS, its submodule, DEV, or PROD. Host/database setup and credentials must follow the project Runbook; never place secrets in command arguments, output, or this guide.
- Record full source SHA, package identity and artifact SHA-256, Node.js, Strapi, Design System and database versions, host/database identity, guarded commands, and actual output.

## Guard the source revision before Owner packaging

Architect supplies `APPROVED_SHA` after static review. Run this guard in the Commerce worktree before packaging. Stop on any mismatch or unexpected local change; do not reset, stash, clean, or rebase.

```bash
set -eu
repo=/mnt/build-ssd/Projects/strapi-plugin-commerce
: "${APPROVED_SHA:?Set the exact full SHA approved by Architect}"
cd "$repo"
test "$(git branch --show-current)" = 006-category-parent-selector
test "$(git remote get-url origin)" = https://github.com/itwebnet/strapi-plugin-commerce.git
test "$(git rev-parse HEAD)" = "$APPROVED_SHA"
test "$(git ls-remote origin refs/heads/006-category-parent-selector | cut -f1)" = "$APPROVED_SHA"
test -z "$(git status --porcelain)"
nvm use
test "$(node -v)" = v22.23.4
```

## Codex IMPLEMENT — isolated unit and source checks

The unit compile command only invokes the repository's TypeScript unit compiler. Execute only the listed compiled Node unit files; they use in-memory fixtures/mocks and no host, database, container, HTTP service, or Strapi runtime.

```bash
npm run unit:compile
node --test \
  tests/unit/dist/tests/unit/category-parent-options.test.js \
  tests/unit/dist/tests/unit/category-hierarchy.test.js \
  tests/unit/dist/tests/unit/category-tree-admin.test.js
npm run typecheck
git diff --check
```

Do not substitute aggregate runtime/integration commands. Record actual output and the exact source SHA. Unit/source success is not Owner VALIDATE evidence.

## Owner VALIDATE — disposable host package and upgrade

After the source guard above passes, Owner can produce the package for a disposable initialized host with the project's pinned toolchain:

```bash
cd /mnt/build-ssd/Projects/strapi-plugin-commerce
npm run build
validation_root=$(mktemp -d "${TMPDIR:-/tmp}/commerce-category-parent.XXXXXX")
artifact_dir="$validation_root/artifacts"
mkdir "$artifact_dir"
package_file=$(npm pack --ignore-scripts --pack-destination "$artifact_dir" --silent)
sha256sum "$artifact_dir/$package_file"
```

Use the established guarded host install/start and backup/restore procedures from the project Runbook and [`tests/integration/category-hierarchy-upgrade.acceptance.md`](../../tests/integration/category-hierarchy-upgrade.acceptance.md). Point them only at the disposable host/database. Do not copy host files or data into ABS, DEV, or PROD. Before and after synchronization, retain synthetic category records and parent values; verify startup schema synchronization preserves them without a migration or backfill. The package source SHA must match the guarded SHA and the recorded tarball SHA-256 must identify the installed artifact.

## Owner VALIDATE — editor and compatibility scenarios

Run all steps through the native Content Manager unless a step explicitly refers to the existing Category Tree:

1. In a role permitted by existing Category read/update and field permissions, open Category editing. Verify published and draft candidates appear with complete root-to-category paths and that searching any visible path selects the matching category. No technical ID is required as user input.
2. Verify the edited category and every descendant, including draft descendants, are absent. Submit a forged/stale self-parent or descendant-parent value through the normal Content Manager save boundary; confirm the existing server guard rejects it and the hierarchy remains unchanged.
3. Create a root category, assign a parent, save, change to another parent, save, then explicitly clear the parent and save. Verify `parentDocumentId` is the only parent value and the Category Tree reflects each saved placement; descendants stay attached when their ancestor moves.
4. Save a draft child under an unpublished parent and confirm draft save succeeds. Attempt publication before all ancestors are published and confirm the existing publication guard rejects it. Publish ancestors and then confirm native Publish succeeds.
5. Exercise the existing all-or-nothing Category Tree RBAC boundary with authorized, denied, and incomplete-read roles. On loading, denied, failed, malformed/incomplete, and unresolved-current-parent states, confirm the control is unavailable, no protected identifier or name is displayed, and no selector change is emitted. With an existing non-null parent, perform an otherwise permitted unrelated native edit/save and verify the parent is unchanged. Confirm only an explicit clear while the selector is available writes `null`.
6. Confirm Category Tree operations, category records, product/category and definition/category relations, and Feature 001–005 public response contracts remain unchanged apart from the explicitly requested parent placement.
7. Upgrade a disposable host containing existing categories using the guarded procedure above. Verify all existing parent values and records survive schema synchronization and a repeat startup. Follow the existing Category Hierarchy upgrade acceptance guide for baseline snapshots and evidence.

Owner records actual commands, results, full source SHA, artifact identity, environment identity, and any failures for Architect evaluation. These checks are pending until Owner executes them after the review gate.

## Architect correction — pending verification

The selector now follows the existing Commerce page-only custom-field pattern: relation dialogs retain the value and direct the administrator to the category page. Candidate state is bound to the current editor identity; previous options are unavailable immediately when that identity changes. Disabled form callbacks cannot write a parent. Owner VALIDATE must verify dialog value preservation and switching between category pages while a tree request is pending, including delayed responses. Repeat the listed isolated unit/source checks for the corrected SHA before dynamic validation.

## VALIDATE finding — unnamed draft

On source `7ae19704ec1c53d362f635dfb4ee7d61f9207167`, disposable host startup succeeded but the selector rejected the authorized tree because an existing draft had `name: null`. The client now accepts nullable names and uses `(Untitled)` for unnamed path segments, retaining structural validation and server guards. Regression unit and repeated host/UI checks are pending for the corrected revision. No database or server contract change.

## Owner reduced acceptance — 2026-12-22

- Tested source: `6a936803e0b4b0de02e5db5ed06a2a76d47b76fc`. Owner guarded typecheck, unit compile, three targeted isolated unit files and Git diff checks passed (`FEATURE 006 UNNAMED DRAFT FIX: PASS`).
- Package build and host admin build passed. Installed tarball SHA-256: `f62760a15308fbe3991651d2c728c70bfbbcfc31e90381889402bf3e9fc36a6e`. Disposable host Strapi 5.67.0, Node 22.23.4, PostgreSQL 17, database `commerce_validation_002_upgrade`, loopback port 1338. Pre-upgrade backup SHA-256: `44429ef3aa019c9588ecc226a5edf751a1054e874e864fad188f4dfab69f66f3`.
- Initial UI failure on nullable draft name corrected; rebuilt host started successfully. Owner screenshot confirms selector and existing parent display; Owner reports changed parent saves successfully.
- Remaining dynamic scenarios were not fully executed: comprehensive path search and draft candidates, root/clear, descendant exclusion and forged writes, RBAC and unavailable-value preservation, dialog/context transitions, publication rules, Category Tree/public API regression, and comprehensive upgrade data comparison/repeat startup. These are not PASS.
- Owner explicitly approved reduced acceptance with these limitations. No release, production deployment or ABS pin change authorized. Existing release gate #4 remains open. Next separately scoped work: simplify Commerce DEV and VALIDATE using Docker Compose. ABS Feature 001 remains paused pending Commerce integration and subsequent validation.
