# Feature 002 Owner acceptance procedures (V2–V12)

**Status:** prepared only; all procedures are pending. Owner runs them only after
independent Architect static approval of the exact implementation SHA, passing
unit/source checks for that SHA, and approval to VALIDATE. Use the existing
Feature 001 disposable-host guide and `owner-host.ts` guards. Never use ABS or
production data. Set `APPROVED_SHA`, package artifact path and SHA-256, loopback
host, and disposable `commerce_validation_*` PostgreSQL database exactly as
required by that guide. Do not print credentials, tokens, cookies, or `.env`.

Compile without executing these files:

```bash
npm run acceptance:compile
```

The compiled native harness accepts one scenario selector. Browser actions below
are manual Owner checks in the same guarded disposable host; they are not
represented as covered by the smoke harness. Use only synthetic records and
retain before/after screenshots or redacted response assertions without secrets.

| Scenario | Owner procedure | Required evidence |
|---|---|---|
| V2 | In Attribute Definitions create two synthetic categories' category/product/variant definitions covering string, integer, number and boolean, optional/required, display names, null/no-list, populated and empty lists. Reopen each definition. | Native layout retains key/type/required/name/list; list values retain scalar kind; native permissions still apply. |
| V3 | Create a category, product and variant. Select/change product category and variant product, including an unsaved child and a disconnected parent. | Only fields for positively readable current scope appear; stale responses do not replace current fields; no parent gives a notice. |
| V4 | Enter text, integer, finite number, true/false, zero, empty optional text and listed values. Enter malformed/unsafe numeric text, keep focus, Save, repair, Save and reopen. | Invalid value is rejected; old value/absence is not substituted; zero/false/empty string remain distinct; untouched/unknown keys survive. |
| V5 | Save an incomplete draft missing a required value, then attempt Publish. Supply it and publish. Separately submit a wrong type, empty required string and off-list scalar through native HTTP. | Draft save allowed only for absence; invalid supplied values fail; publication fails until complete; native errors are useful and prior state remains. |
| V6 | Test no-list, populated and empty allowed lists for each supported type. Directly submit mixed type, nested, null and non-member values. | UI is single-select with explicit unset; strict scalar types remain; server rejects every invalid value and empty list accepts no supplied value. |
| V7 | Change only displayName, then attempt referenced key/type/list/requiredness changes and definition removal with compatible and incompatible stored draft/published values. | Name-only edit preserves keys/maps/public DTO; compatible changes retain values; incompatible changes reject without mutation. |
| V8 | Reassign a product category and variant product with compatible and incompatible descendant draft/published values. Try published-child reparent before and after unpublish. | Existing unpublish prerequisite and last-complete-variant rules hold; incompatible candidates roll back and retain all values/relations. |
| V9 | Use roles with definition/entity/field read and edit permissions, including conditional read access. Attempt parent detail, list, edit and direct HTTP operations. | Denied writes remain unchanged; hidden rows/fields/labels/conflict details and counts are not disclosed; accessible errors are actionable. |
| V10 | Exercise draft edit, publish, unpublish, discard, clone, delete and native bulk actions with listed values and requiredness. | Feature 001 lifecycle, snapshots, rollback and transaction ordering remain intact; no bulk bypass. |
| V11 | Against disposable PostgreSQL 17/READ COMMITTED, race a definition/list edit with a catalog write using independent connections; test a nested caught failure. | Existing advisory lock/savepoint serialization and rollback hold; record exact DB/version and redacted command output. |
| V12 | Compare anonymous public category/product/detail DTOs before and after compatible definition/list/name changes, then test invalid published values. | No displayName/list metadata or other public schema change; eligibility hides invalid records; existing pricing/SKU/stock semantics remain. |

For `V2`, set `COMMERCE_ATTRIBUTE_DEFINITION_IDS` to comma-separated synthetic
definition documentIds. `V3` uses the existing product and variant IDs from the
Feature 001 guide. `V4`, `V6`, `V7`, and `V8` require
`COMMERCE_REJECTED_ENTITY_UID`, `COMMERCE_REJECTED_ENTITY_DOCUMENT_ID`, and the
matching `COMMERCE_V4_REJECTED_BODY_JSON`, `COMMERCE_V6_REJECTED_BODY_JSON`,
`COMMERCE_V7_REJECTED_BODY_JSON`, or `COMMERCE_V8_REJECTED_BODY_JSON`. Each body
must be a synthetic incompatible candidate for its scenario. `V5` requires
`COMMERCE_INCOMPLETE_DRAFT_DOCUMENT_ID` and
`COMMERCE_V5_DRAFT_SAVE_BODY_JSON`. `V9` requires
`COMMERCE_READONLY_ADMIN_TOKEN` and `COMMERCE_V9_DENIED_BODY_JSON`. Do not put
credentials in any JSON body variable.

Run the guarded harness for each applicable scenario only after Architect supplies
the exact environment commands:

```bash
ATTRIBUTE_EDITOR_SCENARIO=V2 node tests/integration/dist/tests/integration/attribute-editor.acceptance.js
```

Repeat with V3–V12 individually. V1 is documented separately because its old
installation capture must happen before the new artifact is installed.
