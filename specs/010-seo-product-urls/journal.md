# Feature 010 Journal — SEO-friendly Product URLs

## 2026-12-25 — SPECIFY preparation and delivery

### Scope and authority

- Owner-authorized stage: SPECIFY only. Do not start CLARIFY or PLAN until Architect review and Owner approval of this stage.
- Scope: Product slug WHAT/WHY requirements and questions for CLARIFY. No code, schema, dependency, runtime, Docker, database, BUILD, or DEPLOY changes.
- Explicit exclusions: Category, Collection, and Brand contracts; ABS changes; Commerce HTTP 301; broader commercial functionality.

### Baseline and instructions

- Repository: `itwebnet/strapi-plugin-commerce`; authorized remote: `https://github.com/itwebnet/strapi-plugin-commerce.git`.
- Baseline: `ce71985ade913919c485f173eaf6eea490247d11` (`main` and `origin/main` at inspection).
- Initial branch: `main`; initial worktree clean. Feature branch created: `feature/010-seo-product-urls`.
- Read root `AGENTS.md`, `.agents/skills/speckit-specify/SKILL.md`, `.specify/templates/spec-template.md`, and `.specify/memory/constitution.md`.
- `.specify/init-options.json` sets sequential feature numbering; Feature 010 is the next requested feature. `.specify/extensions.yml` is absent, so no SPECIFY hooks are registered.
- No existing journal/handoff record for Feature 010 was found; this journal is the feature record.
- Shared Engineering Standards migration/release/deployment documents are not required for SPECIFY: no migration design, release, or deployment is being performed. PLAN must assess persistent-data migration impact explicitly.

### Evidence reviewed

- Read all Feature 009 SPECIFY artifacts, including approved spec, plan, data model, research, checklist, tasks, quickstart, and public contracts where present.
- Read Feature 001 Product lifecycle/admin contract and Product public API schema. Product uses draft saves and explicit authorized publication; Product public visibility also depends on existing published Variant eligibility.
- Feature 009's slug behavior was treated as precedent only. Product-specific uniqueness, history/lifecycle, and backfill policy remain unresolved rather than being silently inherited.

### SPECIFY outcome

- Created `spec.md`, `checklists/requirements.md`, and this journal.
- Recorded three CLARIFY decisions: uniqueness namespace/comparison/version participation; history and reservation behavior over Product lifecycle; existing-catalog backfill population and collision/incomplete-name handling.
- Recorded persistent-data impact for PLAN: existing Product records may need slugs; PLAN must define supported states, preservation, compatibility, migration requirements, and validation evidence.
- `.specify/feature.json` points to `specs/010-seo-product-urls` for downstream Spec Kit discovery.

### Validation and delivery

- SPECIFY quality review: sections and scope complete; checklist intentionally has unresolved items pending CLARIFY.
- Document-only checks: `git diff --cached --check` passed; `.specify/feature.json` parsed as valid JSON and pointed to `specs/010-seo-product-urls`.
- No tests, Docker, database, BUILD, DEPLOY, or runtime checks were run, as required by the stage boundary.
- Initial SPECIFY delivery commit `f482b0f5b15891c635ebaae5e9cd41be438033cc` was pushed to `origin/feature/010-seo-product-urls`; this journal update is also delivered on that branch.
- Stop after delivery for independent Architect review and Owner approval.

## 2026-12-25 — Architect SPECIFY correction

Owner explicitly required native Strapi UID targeting `name`, as in Feature 009. FR-002 corrected in `52cb614dec39b1f36627aaf2f9425627e45e4bd0`; no code or runtime changes. Three CLARIFY questions remain open. Owner approval of SPECIFY pending.

## 2026-12-25 — CLARIFY

Owner approved SPECIFY at `a6f8754e4501eebf911d4855ef44b56e43b772bc` and authorized CLARIFY. Owner approved all three decisions: Product-wide uniqueness using Feature 009 equivalence and D&P ownership rules; permanent published slug history and lifecycle rules; deterministic retained-catalog backfill preserving non-slug data. Spec and checklist updated in `2b796184d6ecf3d22cbffd34d682dd314e7a2de9`, `98b09a6007ef9f6289bbffa6bb85f6902d8f9486`, and punctuation correction `9aef2b0463ef8a0904d4d711b4055fe69062a3e4`. No runtime or code changes. PLAN authorization pending.

## 2026-12-25 — PLAN

### Authority and baseline

- Owner handoff authorizes PLAN only. TASKS, IMPLEMENT, and VALIDATE remain unauthorized. Do not execute tests, Strapi, database, Docker, migration, BUILD, or DEPLOY work.
- Handoff's approved SPECIFY/CLARIFY HEAD `0b45ef99620e8359229cbfcf1262da514c686662` matched local HEAD and `origin/feature/010-seo-product-urls` before planning. Worktree was clean; branch and remote were the authorized Feature 010 branch and repository.
- Read current project `AGENTS.md`, Constitution, Feature 010 approved requirements/checklist, Feature 009 spec/plan/research/data model/contracts/quickstart, Spec Kit PLAN skill and plan template. `.specify/extensions.yml` is absent; no PLAN hooks are registered.

### Engineering Standards and research

- Read `../engineering-standards/README.md`, `database-migrations.md`, `release-management.md`, and `deployment.md` at approved commit `8b8cbe276f3a5846e56a1f9fd0d04eff2bf0cff6`, version 1.0.0. Local checkout HEAD matched exactly.
- Confirmed Product currently has Draft & Publish, a name field, no slug, and a public projection that requires an eligible published Variant.
- Confirmed `.nvmrc` pins Node.js 22.23.4; package manifest pins Strapi 5.67.0 and TypeScript 5.9.3.
- Confirmed shared Feature 009 slug normalizer, type-scoped unique reservation model, exclusive mutation boundary, native UID generation entry, public read lock, and bootstrap backfill are reusable for Product.
- Confirmed `catalog-slug-backfill-v1` returns early when set, so it cannot certify Product completion on a Feature 009-upgraded database. Product requires a separate marker and Product-only pass; preserve v1 and existing reservations.
- Inspected Strapi 5.67.0 Core Store and database transaction source. Core Store get/set uses `db.query`; the database query builder binds operations to the active AsyncLocalStorage transaction. This supports the existing atomic marker pattern statically; Owner-run rollback evidence remains required.
- Reused Feature 009 mechanisms only as architecture precedent. No Feature 009 test or runtime result is claimed as Product validation; Feature 009 release gate #4 remains open.

### PLAN outcome

- Added `plan.md`, `research.md`, `data-model.md`, `quickstart.md`, and `contracts/openapi.yaml`.
- Chosen design: extend existing type-scoped ledger/mutation/read paths; add Product UID targeting `name`; provide `GET /products/by-slug/{slug}`; add current Product slug to the shared public Product DTO; add Product-only backfill marker `catalog-product-slug-backfill-v1` after the unchanged Feature 009 pass.
- Migration scope and preservation, supported source states, single-leader upgrade, compatibility, atomic rollback/retry, exact Product API, proof responsibilities, and direct alternatives are recorded in the artifacts.
- Persistent-data backfill is required. No migration or source change was performed. No tests or runtime checks were run.
- Document-only checks passed: `git diff --check`; OpenAPI parsed with PyYAML as OpenAPI 3.0.3 and contained `/products/by-slug/{slug}`; referenced Feature 001/007/008/009 contract and operations files exist.
- Applicable standards revision is pinned in the plan. Required next process gate is Architect review and Owner approval of PLAN. Do not proceed to TASKS.

## Architect PLAN correction — 2026-12-25

Owner authorized correction of closed existing Product OpenAPI schemas. PLAN now requires synchronization during IMPLEMENT of Features 001, 008, 009 and inspection of other Product-returning contracts, retaining existing fields and strict schema validation. Correction commit `ffc70e6533f3d910549748081b89e4d438274051`. No implementation or runtime changes. PLAN approval pending.

## 2026-12-25 — TASKS

### Authority and baseline

- Owner handoff authorizes TASKS only; IMPLEMENT and VALIDATE are not authorized. The handoff states that PLAN is approved and TASKS is authorized at baseline `85e612bc3e183a4d89bc98d53202a09d8984a097`.
- Confirmed repository `itwebnet/strapi-plugin-commerce`, branch `feature/010-seo-product-urls`, local HEAD and `origin/feature/010-seo-product-urls` SHA all equal the handoff baseline. Worktree was clean before TASKS edits.
- Read current root `AGENTS.md`, `.specify/memory/constitution.md`, Feature 010 approved design artifacts, and the directly relevant Feature 009 plan/tasks/contracts. Ran `.specify/scripts/bash/setup-tasks.sh --json` and used its Feature directory and required task template. `.specify/extensions.yml` is absent; no TASKS hooks are registered.
- The `spec.md` header still says `CLARIFY — ... awaiting stage approval`, while the handoff explicitly confirms approved PLAN and authorized TASKS. This stale stage label was left untouched because the authorized change set is limited to `tasks.md` and this journal; this entry records the handoff's stage authority.

### TASKS outcome

- Added `tasks.md` with 24 sequential tasks: two foundational tasks; US3 retained-catalog upgrade (T003–T008); US1 slug lifecycle (T009–T014); US2 public lookup and contracts (T015–T021); and cross-cutting traceability and evidence (T022–T024).
- Kept story IDs from `spec.md` and ordered the story phases by the approved plan's dependency chain: backfill, write lifecycle, public resolution. Tasks trace to FR-001–FR-013 and SC-001–SC-007.
- Explicitly separated Codex isolated unit and permitted source/type checks from Architect static review and Owner-run dynamic acceptance. Owner procedures remain preparation only; no dynamic check is marked executed. Feature 009 release gate #4 remains open.
- Changes are limited to `tasks.md` and this journal. No source, schema, dependency, contract, quickstart, runtime, or test files were changed; no tests, Docker, Strapi, database, or migration commands were run.
- Document-only validation performed: task checklist/ID/story-label/path format and requirement traceability review; full diff review; `git diff --check` passed. Task artifact delivery commit `e2553d95ca59725aaddc7b8a2a4bc9a765316e7e` was pushed to `origin/feature/010-seo-product-urls`; local and remote branch SHA matched at verification, and the worktree was clean. This journal evidence update is delivered in the follow-up commit.

## 2026-12-25 — IMPLEMENT

### Authority and baseline

- Owner handoff authorizes IMPLEMENT for approved tasks T001–T024 on `feature/010-seo-product-urls`; VALIDATE is not authorized. The handoff baseline is `6d168948120e2df027e75b4c2733d767fa68139e`. Before edits, local HEAD and `origin/feature/010-seo-product-urls` matched that SHA and the worktree was clean.
- Re-read effective repository instructions, Constitution, approved Feature 010 spec/plan/data model/contracts/tasks, Feature 007 operations guidance, and relevant Feature 009 implementation/artifacts. The approved requirements were preserved; only the stale `spec.md` stage label changed.
- The `.nvmrc` toolchain was activated from `/home/red/.nvm/nvm.sh`: Node.js `v22.23.4`, npm `10.9.9`. `test:unit` expands to the entire compiled unit suite, so it was inspected and intentionally not run.

### Implementation

- Added optional native Product UID `slug` targeting `name`; registered Product in the existing type-scoped reservation helper. Existing generic mutation code already handles Product create/update/clone, normalized ownership, explicit publication reservations, rollback, and permanent history once Product is registered. No separate Product mutation boundary, ledger, index, or dependency was added.
- Reused the Feature 009 deterministic backfill implementation for a Product-only pass with its own `catalog-product-slug-backfill-v1` marker, after the unchanged Feature 009 pass. Product slug writes, published Product reservations, and marker remain in the existing exclusive transaction. The old marker and other entity passes are preserved.
- Added Product current/history public lookup using the existing reservation owner and read-lock path, the ordered by-slug route/controller handling, and current slug in all shared Product projections.
- Added the required slug to the closed Product schemas in Features 001, 008, and 009. Inspected all six repository OpenAPI contracts: Features 003 and 005-category-hierarchy reference Feature 001 Product and contain no local Product schema. Feature 010 route/list/detail remains closed and declares required slug.
- Added isolated reservation, backfill, mutation, route/controller, canonical projection, and nested Product DTO unit cases. Prepared guarded Owner terminal procedures for clean/retained upgrade, preservation, rollback/retry/idempotence, lifecycle, concurrency, eligibility, current/history API, error behavior, and documentId compatibility. No Owner procedure was run.

### Verification and pending work

- `npm run unit:compile`: passed.
- Targeted `node --test` for `catalog-slug-reservation`, `catalog-slug-backfill`, `catalog-slug-mutation`, and `public-catalog`: 36 passed, 0 failed.
- `npm run typecheck`: passed. `git diff --check`: passed.
- Static PyYAML check parsed all six OpenAPI files; asserted required string slug/maxLength 255 and closed schemas in Features 001/008/009/010; confirmed Feature 003 and Feature 005-category-hierarchy Product references point to Feature 001. No contract or runtime server was started.
- Implementation source commit `85403564ef3a874b4c412f42ca4eb9e230bee368` was committed on the authorized feature branch; the permitted unit/source checks above were rerun against that exact source revision. The final delivery SHA is verified against the authorized remote after the evidence-only follow-up is pushed.
- Codex did not run Docker, Compose, Strapi, database, migrations, integration/non-unit contract/E2E/runtime checks, aggregate suites, BUILD, or DEPLOY. Owner retained-data and runtime acceptance is NOT RUN. Architect static review and Owner approval are pending. Feature 009 release gate #4 remains open.
- T001–T024 are marked complete as implementation/preparation tasks; this does not mark Owner-run validation successful. Exact delivered commit/local/remote SHA and final worktree state are recorded here after delivery.

## Architect correction — 2026-12-25

Owner authorized direct connector correction after confirming clean local HEAD `c6f19a785f414fbda7b554a5999e30d4c9d5ea8e`. Static finding: Product backfill could mark completion with missing or invalid published slug. Product-only validity guard added inside the existing transaction in `241a192ab4d03d684afcd095164087efdbd5787c`; isolated rollback regressions for missing and invalid published values added in `5ce383ea8dd566f863ac36a08a30bd65f0c3ef06`. Feature 009 behavior unchanged. Corrected unit/source evidence pending Owner execution; VALIDATE not authorized. Architect ran no tests.

## 2026-12-25 — Owner VALIDATE evidence and outstanding acceptance

- Tested source: `5eb240baf85938ff58b88dad696f31b29ff8beba`. Architect static review passed; Owner returned FEATURE 010 CORRECTION: PASS for targeted isolated unit/source checks and authorized VALIDATE. Exact corrected unit count was not supplied. Architect executed no tests.
- Main isolated VALIDATE: commerce-validate, PostgreSQL 17.12-alpine3.24, Strapi 5.67.0, port 13478. Guarded package update PASS; package SHA-256 `23b4b34bef8b36b276276622bef80580a5ef374df0f814d21356131b43b710ea`, image ID `sha256:4f47e8996a9d18043bfbb7b2849a81e358309b61beb46b9be80ebeb8f6740291`. Before/after backups retained outside Git under Owner-only feature010-evidence. Main database initially contained no Products; its backfill inspection alone is not retained-Product proof.
- Owner-run lifecycle PASS: generated UID, duplicate suffix, incomplete draft, stable rename, explicit slug change, current/history identical detail DTO, variant eligibility, unpublish/republish, permanent ownership after deletion, exact/case concurrent draft conflicts, draft winners without ledger, explicit conflicting clone rejected without additional document. HTTP malformed/unsupported query 400 and draft/deleted/ineligible 404 observed. Consumer redirect not implemented in Commerce.
- Retained migration lab PASS: genuine Feature 009 image at `ce71985ade913919c485f173eaf6eea490247d11`, stopped old writer before new startup. Two logical Products (three physical rows), duplicate names, published Variant (two physical rows), category link, SKU/price/currency/stock preserved. All 12 Commerce table COPY blocks compared excluding only new Product slug and Product reservation; restart idempotence PASS. Before dump SHA-256 `ef9763daa3e6a77994313c56be0d7a323d495ae2cbe9c6be9090ceb7ff852d3b`; after `8085c9f657ee9675391cf5b090eaa9cc660584da1baee049fcc174d6bb9f4e87`. Lab cleaned.
- Clean install lab PASS using verified same prebuilt package/image, fresh isolated DB, empty initial Product/Variant/reservation tables, new slug column, synthetic publication and detail/by-slug equality. Lab cleaned. This used a disposable lab rather than repeating the standard package-build/update procedure.
- Fault lab commerce-f010-fault restored the verified synthetic Feature 009 backup. Test-only trigger on Core Store marker checked three populated Product slug rows and one Product reservation inside the transaction before raising F010_INJECTED_MARKER_FAILURE. Startup failed as intended; all Product slug values and reservations rolled back, Product marker absent, original category reservation and Feature 009 marker retained. Removed only test trigger/function, retried same image: PASS, both markers true, two distinct slugs, API recovered. Stopped only lab PostgreSQL: detail and by-slug returned generic HTTP 503 with empty details; restarted PostgreSQL: both HTTP 200. Owner reported PRODUCT BACKFILL ATOMIC ROLLBACK, PRODUCT BACKFILL RETRY, PRODUCT API DATABASE FAILURE AND RECOVERY, and FAULT LAB CLEANUP all PASS. Logs/recovered dump/checksums retained in Owner-only feature010-evidence/fault; both containers, both volumes, network and temporary lab directory removed. No DEV/PROD changes.
- Outstanding or partial dynamic proof: occupied -1 during retained backfill, pre-existing nonblank Product slug and different-owner normalized existing collisions (not native Feature 009 Product schema states; do not fabricate them), retained blank-name draft, populated media/collection/Brand relation preservation, inherited clone without explicit slug override, explicit manual slug followed by rename, full list/detail/by-slug DTO equality, exact generic 400/404 bodies, initial publication without eligible Variant where allowed, consumer direct 301 demonstration. Some behaviors have unit/static evidence or related runtime evidence, not the exact quickstart scenario. No claim of complete dynamic coverage.
- Procedure deviation: earlier lifecycle console commands used an additional console process while ordinary Strapi was running after markers were set, rather than stopping the ordinary writer as quickstart requires. Retained migration itself used stopped old writer and single new leader; no evidence of concurrent migration. Record deviation, do not claim procedural compliance.
- VALIDATE remains open pending Owner decision on remaining checks or explicit reduced acceptance with recorded limitations. Feature 009 release gate #4 remains open. No merge, release or deployment authorized.

## 2026-12-25 — VALIDATE closure (Owner-approved reduced acceptance)

- Tested source remains `5eb240baf85938ff58b88dad696f31b29ff8beba`; subsequent changes are journal-only. Owner synchronized to `7db8319bd4f293e73b09d750310618f6ce22e37c` with clean worktree before further checks.
- Owner-run additional checks PASS: manual slug stability after rename; inherited clone collision without override; publication without any stored Variant correctly rejected and no published Product created; subsequent Product and Variant publication succeeded. List/detail/by-slug DTO equality and generic HTTP 400/404 bodies with empty details PASS. Historical slug consumer demonstration returned direct HTTP 301 to current slug, then HTTP 200 without another redirect; no Commerce or ABS source changes. Ordinary Strapi stopped before each additional console session and restored healthy afterward. Earlier procedural deviation remains recorded.
- Owner explicitly directed termination of further testing and confirmed closure with residual risks accepted. Remaining retained-migration fixture gaps (occupied suffix, blank-name draft, populated media/Collection/Brand links) and unsupported native Feature 009 pre-existing Product slug states are not claimed PASS. Initial published Product with only a complete draft Variant was not separately checked for HTTP visibility before Variant publication; related eligibility checks already passed. No further dynamic checks requested.
- VALIDATE CLOSED — reduced acceptance, Owner approved. Prior temporary labs cleaned; synthetic records in standard VALIDATE retained. Feature 009 release gate #4 remains open. No merge, release or deployment authorization granted.
