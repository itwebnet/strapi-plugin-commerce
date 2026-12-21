# Feature 002 Owner acceptance procedures (V2–V12)

**Status:** prepared only; all procedures are pending. Owner runs them only after
independent Architect static approval of the exact implementation SHA, passing
unit/source checks for that SHA, and approval to VALIDATE. Use the existing
Feature 001 disposable-host guide and `owner-host.ts` guards. Never use ABS or
production data. Set `APPROVED_SHA`, package artifact path and SHA-256, loopback
host, and disposable `commerce_validation_*` PostgreSQL database exactly as
required by that guide. The executable V2–V12 guard additionally requires
`COMMERCE_HOST_PID`; it verifies that the live process cwd resolves to the
guarded host, its executable is Node 22.23.4, its effective loopback PostgreSQL
database matches `COMMERCE_DATABASE_NAME`, the process itself owns the guarded
HTTP listener, the installed package files match the artifact hash, and
`/_health` responds. Export `DATABASE_CLIENT=postgres`, `DATABASE_NAME` equal to
`COMMERCE_DATABASE_NAME`, and `DATABASE_HOST` as a loopback address in the
running Strapi process. Database URL/connection-string overrides are rejected;
the guard does not fall back to a host `.env` file. Do not print credentials, tokens,
cookies, process environment, or `.env`.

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
| V10 | Exercise draft edit, publish, unpublish, discard, clone, delete and native bulk actions with listed values and requiredness. Remove an option used by a saved variant, then mix a list-invalid draft with a valid draft in native bulk publish. | Exact native reason/path is returned; list and variant data, relations, and every bulk member remain unchanged. Feature 001 lifecycle, snapshots, rollback and transaction ordering remain intact; no bulk bypass. |
| V11 | Against disposable PostgreSQL 17/READ COMMITTED, race a definition/list edit with a catalog write using independent connections; test a nested caught failure after a list update. | Existing advisory lock/savepoint serialization and rollback hold; committed map values belong to the committed list; list, values and relations restore after nested failure. Record exact DB/version and redacted command output. |
| V12 | Capture a synthetic public product DTO before compatible allowed-list/display-name changes, then compare the exact anonymous detail DTO after those changes and test list eligibility. | No displayName/list metadata or other public schema change; the unchanged scalar DTO matches exactly; eligibility hides invalid records; existing pricing/SKU/stock semantics remain. |

For `V2`, set `COMMERCE_ATTRIBUTE_DEFINITION_IDS` to comma-separated synthetic
definition documentIds. `V3` uses the existing product and variant IDs from the
Feature 001 guide. `V4`, `V6`, `V7`, and `V8` require
`COMMERCE_REJECTED_ENTITY_UID`, `COMMERCE_REJECTED_ENTITY_DOCUMENT_ID`, and the
matching `COMMERCE_V4_REJECTED_BODY_JSON`, `COMMERCE_V6_REJECTED_BODY_JSON`,
`COMMERCE_V7_REJECTED_BODY_JSON`, or `COMMERCE_V8_REJECTED_BODY_JSON`. Each body
must be a synthetic incompatible candidate for its scenario. Each negative
scenario also requires `COMMERCE_<scenario>_EXPECTED_REASON` and
`COMMERCE_<scenario>_EXPECTED_PATH_JSON`; the harness matches the native
ValidationError reason and path exactly and compares the complete permitted
entity plus requested relation endpoint results before and after rejection.
Set `COMMERCE_REJECTED_RELATION_FIELDS` to the relevant comma-separated native
relation fields (for example `category` or `product`). `V5` requires
`COMMERCE_INCOMPLETE_DRAFT_DOCUMENT_ID` and
`COMMERCE_V5_DRAFT_SAVE_BODY_JSON`, plus `COMMERCE_V5_PUBLISH_EXPECTED_REASON`
and `COMMERCE_V5_PUBLISH_EXPECTED_PATH_JSON`. `V9` requires
`COMMERCE_READONLY_ADMIN_TOKEN`, a separate write-capable restricted actor token
in `COMMERCE_V9_RESTRICTED_EDITOR_TOKEN`, `COMMERCE_V9_DENIED_BODY_JSON`,
`COMMERCE_V9_MIXED_CONFLICT_BODY_JSON`,
`COMMERCE_V9_CONFLICT_EXPECTED_REASON`, `COMMERCE_V9_CONFLICT_EXPECTED_PATH_JSON`, a
comma-separated `COMMERCE_V9_PROTECTED_TOKENS` list of hidden IDs/keys/values,
and a required `COMMERCE_V9_VISIBLE_DOCUMENT_ID`. It asserts the denied write and
mixed visible/hidden conflict both leave state unchanged, hidden tokens do not
appear in native error output, and a readable reference remains actionable.
`V10` requires `COMMERCE_V10_USED_LIST_DEFINITION_ID`,
`COMMERCE_V10_USED_RECORD_UID`, `COMMERCE_V10_USED_RECORD_DOCUMENT_ID`,
`COMMERCE_V10_REMOVE_IN_USE_OPTION_BODY_JSON`, `COMMERCE_V10_BULK_UID`, and
`COMMERCE_V10_BULK_DOCUMENT_IDS`. It requires separate exact reason/path pairs with the prefixes
`COMMERCE_V10_LIST` and `COMMERCE_V10_BULK`. `V11` requires definition/variant IDs,
specifically `COMMERCE_V11_LIST_DEFINITION_DOCUMENT_ID`,
`COMMERCE_V11_LIST_VARIANT_DOCUMENT_ID`, `COMMERCE_V11_LIST_ATTRIBUTE_KEY`,
`COMMERCE_V11_NEXT_ALLOWED_VALUES_JSON`, and `COMMERCE_V11_NEXT_ATTRIBUTE_VALUE_JSON`;
the original list must contain distinct current and value-write candidates, and
the candidate list must preserve the current value while excluding the value
candidate. Exactly one mutation must succeed; the loser may return the
authoritative definition conflict or value-invalid reason. Also set
`COMMERCE_V11_ROLLBACK_ALLOWED_VALUES_JSON` to a genuinely different list that
still contains the retained variant value; the harness changes that list inside
a nested transaction, injects a postcondition failure, then compares restored
definition, variant and relation state. `V12` requires
`COMMERCE_V12_EXPECTED_PUBLIC_PRODUCT_DTO_JSON` captured before changing only
compatible definition metadata.
Do not put credentials in any JSON body variable.

Run the guarded harness for each applicable scenario only after Architect supplies
the exact environment commands:

```bash
ATTRIBUTE_EDITOR_SCENARIO=V2 node tests/integration/dist/tests/integration/attribute-editor.acceptance.js
```

Repeat with V3–V12 individually. V1 is documented separately because its old
installation capture must happen before the new artifact is installed.
