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
