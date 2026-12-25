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
