# Catalog Media Validation Guide

**Purpose**: Owner-run acceptance guide for the later VALIDATE stage. Nothing in this guide was executed during PLAN. Use synthetic data only. Do not touch ABS.

## Environment guard

Use the existing DEV only if its current guarded host procedure proves it is an isolated, disposable/synthetic environment on the approved feature revision and expected database. Otherwise use a disposable isolated host/copy. Do not infer DEV safety from its name. Follow existing `tests/integration/helpers/owner-host.ts` safeguards and the project Runbook; never bypass host/database/branch checks or print secrets. This guide does not provide commands that start a service or database during PLAN.

Record the feature source SHA, host Strapi version, database target, and whether state is disposable before validation. Stop if any guard fails.

## Owner-run scenarios (VALIDATE only)

1. **Schema and legacy data**: install/upgrade the plugin on synthetic legacy records with no media. Confirm existing entries remain readable/editable and no manual backfill is required.
2. **Native Content Manager and permissions**: attach multiple images to category and product; attach images and video to a variant; reorder, save, reopen, and compare the order. Confirm incompatible types cannot be added through the picker. Verify role permissions for Content Manager edits/publication and Upload browsing/upload/update/delete without changing grants.
3. **Draft & Publish**: from a published entry, add, remove, and reorder media in draft and query public API before publication; verify current published media stays unchanged. Publish, discard a draft, unpublish and republish, confirming only the applicable published snapshot is exposed.
4. **Public API and old clients**: compare category/product/collection responses against updated canonical OpenAPI and verify all established fields remain unchanged. Check required media schema, empty `[]`, order, variant interleaving, and existing pagination/identity/commercial fields.
5. **Collections**: verify collection detail's nested product always includes media, and membership/order/visibility rules remain unchanged.
6. **Unavailable file**: use a disposable synthetic asset and remove/delete it according to the test case; confirm the catalog record and other media remain in the public response. Note that deleting an Upload asset is global and may immediately sever both draft and published relations.
7. **Server type enforcement and provider behavior**: attempt unsupported MIME associations via supported Content Manager and direct Document Service paths; verify rejection. Verify public assets are returned and private or unclassifiable assets are omitted without signed private URLs. Document the limitation that an outage after projection is not detected.

## Codex-prepared checks in IMPLEMENT (not run here)

- Isolated unit tests: media projection allowlist/type/order/empty/unavailable mapping; required media array and preservation of existing response fields; MIME allowlist guard.
- Source checks: inspect and run only project-permitted isolated lint/type/source commands, individually. Do not use aggregates that run integration tests, builds, services, or databases.

## Execution record template

```text
Source SHA:
Host Strapi version:
Environment guard / database target:
Scenario and exact command/action:
Actual output / observed result:
Pass, fail, or blocked:
```

Owner returns actual output to Architect. Do not mark unexecuted scenarios passed. Architect determines whether the evidence is sufficient for acceptance.
