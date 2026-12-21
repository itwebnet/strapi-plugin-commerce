# Research: Configurable Attribute Editor

**Date**: 2026-12-21. **Input**: approved SPEC/CLARIFY at
`841b7b113ab63e83cc97151cda015f1feca6a0b7`; Constitution 1.0.0.
**Status**: proposals for Architect Review and Owner approval; static research,
not implementation or new runtime evidence.

## Evidence and current state

Read Feature 001 SPEC, PLAN, research, data model, administration/OpenAPI
contracts, tasks/evidence, schemas, admin entry, mutation/transaction/validation/
public services and relevant unit/Owner harness sources. Feature 001 acceptance
is recorded in `specs/001-commerce-catalog/tasks.md` and Issue #2: runtime source
`6e26a2b9a2b8628c7f90677c978f7f14a8bfb742`, acceptance record revision
`281d7d9027edd9b0400b23314144b288efd6f529`, artifact
`bb764305f100f4653bcfc4a46e6074f712e3d3edcf7386483a744190b1f4c72d`.
Reuse that evidence for the baseline; it does not prove a new editor or upgrade.
Optional GraphQL runtime and host dependency advisory review retain their recorded
release-check status; this feature does not expand them.

Observed at this feature's baseline:

- `admin/src/index.ts` has empty register/bootstrap functions. Four native
  collections already appear in Content Manager; their server schemas own the data.
- `attributes` is native JSON, default `{}`, on category/product/variant. Definition
  rows contain category/key/level/valueType/required; no label or choices yet.
- `attribute-validation.ts` rejects unknown/unsafe keys, nulls, nested values,
  coercion, non-finite numbers and unsafe integers. It distinguishes absent/0/false.
  Required empty strings are invalid even in drafts; an absent required key can
  remain in an incomplete draft. The boundary decodes native JSON map text once.
- `catalog-mutation.ts` validates both snapshots, definitions and owning parent
  candidates, including descendants. Definition identity changes/deletion are
  blocked when referenced; tightening requiredness cannot invalidate saved drafts.
- `catalog-transaction.ts` already owns lock `(1668246893, 1)`, READ COMMITTED and
  the full-operation savepoint. Public reads use its shared mode.
- Definition loaders in both `catalog-mutation.ts` and `public-catalog.ts` explicitly
  project existing fields; new list metadata must be propagated to both.
- Existing errors carry dotted string paths. Pinned admin error consumers expect
  path arrays. Some existing definition messages embed a record ID without an
  actor read check. Feature 002 needs a bounded native-admin error adapter and
  permission-safe conflict projection, rather than copying these behaviors.
- `tests/integration/helpers/owner-host.ts` hard-codes branch 001. Future Feature
  002 acceptance must deliberately update its guarded branch binding; running it
  unchanged or removing its guard would be incorrect. No harness was run here.

Two research agents were dispatched as required by the installed workflow. Both
reported missing child-tool access and returned no findings; the primary agent
performed the source and upstream research directly. No independent review is
claimed from those dispatches. No packages installed, tests/builds executed,
services/DBs started or private host/secret directories inspected.

## Questions resolved

| Research question | Resolution |
| --- | --- |
| Native replacement for manual JSON in CM | R1: two JSON-backed custom fields |
| New and persisted parent selection | R2: form commands plus native relation reads |
| Compatible labels/choices upgrade | R3: nullable additive fields, no value backfill |
| Authoritative choices/integrity/transaction handling | R4: extend existing guards |
| Native field errors and safe conflict identities | R5: native-admin error serialization |
| SDK/admin dependency compatibility | R6: pinned exports and peer externalization |

## R1 — Native custom fields, not another administration surface

**Decision**: Register `plugin::commerce.attributes-editor` and
`plugin::commerce.allowed-values` in server register and admin register. Both have
underlying native type `json`. The first replaces the input for the existing
three `attributes` fields; the second edits a new definition `allowedValues`
field. Keep ordinary CM fields for category, key, level, valueType, required and
new `displayName`. Select the existing Attribute Definition collection to manage
category-scoped definitions; no separate navigation, inline definition system,
new CRUD endpoint or replacement Save/Publish action.

**Rationale**: The pinned custom-field registry explicitly accepts JSON, and core
converts schema `type: customField` to its registered JSON type before database
metadata creation, retaining customField metadata. Thus existing field/column
names, JSON values, D&P and `attributes` RBAC identity can remain unchanged.
CM InputRenderer selects the custom input only after native field read/edit checks
and supplies disabled/error/value/onChange. Native JSON form validation accepts
object values as well as serialized text. Field UI cannot enforce server rules.
Use full-width input registration/layout for these grouped controls.

**Alternatives considered**: Native JSON fails the approved no-JSON workflow;
per-category schemas/components or EAV tables require value migration and change
contracts. CM side panels/injection zones and document actions are real extension
points, but would duplicate input placement, permission handling or persistence
coordination. Globally replacing the `json` input affects unrelated host fields.
A separate admin app is expressly excluded. No custom transport is needed.

**Sources**: [custom-field API](https://docs.strapi.io/cms/features/custom-fields),
[pinned registry](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/core/src/registries/custom-fields.ts),
[type conversion](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/core/src/utils/convert-custom-field-type.ts),
[CM input/RBAC](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/content-manager/admin/src/pages/EditView/components/InputRenderer.tsx),
[JSON form validation](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/content-manager/admin/src/utils/validation.ts),
[alternative CM APIs](https://docs.strapi.io/cms/plugins-development/content-manager-apis).

## R2 — Parent-dependent fields and native form state

**Decision**: Use `useField`, `useForm`, `useFetchClient`, `useDocumentRBAC` and the
exported `unstable_useContentManagerContext` through `@strapi/strapi/admin`.
Keep the experimental hook/CM relation representation behind one small plugin
adapter, pinned to 5.67.0. Read candidate parent commands from current form state,
not only the persisted document. Saved relations are lazy-loaded separately by CM;
resolve them through its existing relation endpoint. A new to-one selection is
in `connect`, with an existing parent potentially listed in `disconnect`.

Resolve category editor scope from its saved readable documentId; product scope
from its candidate category; variant scope from its candidate product's saved
draft category. Confirm each selected parent/category using native draft detail
reads (`data.documentId` matches; 403/404/empty data means unresolved); mere
relation IDs or connect commands are not read permission, because pinned
`findExisting` deliberately returns base IDs even for targets denied by conditions.
Resolve no scope when parent/permission/loading is unresolved. A new
category saves a draft before definitions can reference it. Fetch paginated
category/level definitions through native CM reads with the admin fetch client.
Complete visible pagination, retain native filtering/conditions/sanitization, and
verify each result's readable category documentId and level match the scope.
Native query sanitation can remove forbidden filters; do not rely solely on
requested filter parameters. Treat zero visible results as no readable definitions
rather than evidence of absence of hidden definitions. Never query public catalog
data to infer private definitions. Do not fetch hidden
fields through a privileged endpoint or fallback to unrestricted Document Service.

**Rationale**: Pinned exports and source expose the necessary context. Relation
input state is a command delta, not the full saved relation. Ignoring either part
would show the wrong fields after parent selection/disconnection. `useForm`
event handling converts numeric values with parseFloat and empty strings to null;
the editor must instead call `onChange(name, completeMap)` with an explicitly
parsed typed value. This preserves false, zero, optional empty strings and absence.
For invalid numeric text, retain the raw text locally for correction and write a
null at the pending JSON map key or option-array element via the native form
explicit value path. Null is rejected for every supplied scalar/option element;
it cannot become valid under a concurrent type change or serialize as omission.
Only explicit unset/delete removes an entry. Native reset/discard clears temporary
input state. The outer JSON validation accepts the pending object/array; the
existing authoritative guard rejects its invalid element on Save/Publish.

**Alternatives considered**: Persisted parent alone fails unsaved reassignment;
URL parsing/deep private imports increase coupling; a new context API would
reimplement native RBAC. Form effects that trim values when definitions refresh
would violate data preservation. The detailed state contract is in
[administration.md](./contracts/administration.md).

**Sources**: [public admin exports](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/strapi/src/admin.ts),
[context hook](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/content-manager/admin/src/hooks/useDocument.ts),
[relation input and command shape](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/content-manager/admin/src/pages/EditView/components/FormInputs/Relations/Relations.tsx),
[form values/events](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/admin/admin/src/components/Form.tsx),
[native relation routes](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/content-manager/server/src/routes/admin.ts),
[relation permissions and ID-only union](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/content-manager/server/src/controllers/relations.ts),
[native collection detail and list permission handling](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/content-manager/server/src/controllers/collection-types.ts).

## R3 — Compatible definition metadata and native schema synchronization

**Decision**: Add optional nullable `displayName: string` and
`allowedValues: json` to the same definition collection/table. No new required
column/default/backfill. Missing/null displayName renders the existing key;
missing/null allowedValues means unrestricted values of the configured type.
A configured list is a typed scalar array, including an empty array (no supplied
value is then allowed). No enum value type, choice IDs, option labels, multiple
selection or changed public DTO. See [data-model.md](./data-model.md).

**Rationale**: All legacy definitions preserve their meaning without data writes.
JSON-backed custom-field metadata does not change the normalized attributes
column type. Strapi's native schema diff/sync adds the two nullable columns; no
plugin migration runner or bootstrap row rewrite is necessary. Stop the disposable
host for package/schema upgrade; preserve its schema history. Verify real diff,
IDs, both snapshots and join rows before/after; do not infer migration success
from the source schema alone. Removing the metadata later loses configuration;
never test downgrade via destructive old-schema synchronization. Recovery is an
Owner-controlled restore of the disposable pre-upgrade snapshot if needed.

**Alternatives considered**: Mandatory label backfill introduces unrelated writes;
empty list as the legacy default could invalidate all existing values; changing
keys or embedding definitions in each value alters public responses. An EAV or
parallel metadata store adds coordination without a current need.

**Sources**: [native schema synchronization](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/database/src/schema/index.ts),
[schema diff](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/database/src/schema/diff.ts),
[existing models](../001-commerce-catalog/data-model.md).

## R4 — Server membership and graph guarantees

**Decision**: Extend existing definition/map validators with list type and strict
membership checks. Pass allowedValues through every mutation and public-read
definition loader. Validate every affected saved draft/published map under the
existing exclusive transaction lock before saving a definition change. Never
rewrite values to satisfy options. Reuse parent, descendant, delete, publish,
unpublish, discard, clone and bulk guards. Keep current transaction helper,
lock pair, shared public-read lock and savepoint/outermost lifetime unchanged.

**Rationale**: Lists constrain a scalar, not its storage representation. Existing
validators and graph scans already enforce compatible changes. A client preview
cannot serialize a definition edit versus a value save; the existing lock does.
Public eligibility must use the same definitions as writes. Preserve complete
stored-variant, logical-parent/draft-anchor and explicit-publication invariants.
Name-only edits remain possible for incomplete drafts under existing rules.

**Alternatives considered**: UI-only membership is bypassable; filtering unknown
keys or replacing removed choices destroys data; a second transaction/lock system
would weaken one coherent catalog boundary. No new concurrency infrastructure.

**Sources**: repository services `attribute-validation.ts`,
`attribute-definition-service.ts`, `catalog-mutation.ts`, `catalog-transaction.ts`,
`public-catalog.ts`; prior [transaction research](../001-commerce-catalog/research.md#r5--coherent-integrity-and-rollback).
Existing isolated unit sources inform additional regression cases, but mocks do
not prove PostgreSQL rollback or concurrency.

## R5 — Native errors and permission-safe conflict feedback

**Decision**: Keep dotted internal catalog issue paths/reason codes; serialize
paths as arrays for native admin validation errors. Build paths from known root
fields and safe permitted attribute keys/option indexes, not arbitrary supplied
strings split on dots. Route unsafe or unreadable keys to the safe edited root
with a generic reason. Add structured internal
conflict references (model/documentId/snapshot/key), never IDs inside unchecked
messages. At the native-admin error boundary use the authenticated request's
`userAbility` and CM permission checker against each affected entity and field,
including conditional read permissions. Sanitize output before selecting labels
or links. Missing actor/read permission produces a generic reason on the edited
field, with no hidden ID, name, key, value, count or serialized internal reference.
The top-level message must be built from the same safe items. No new error
endpoint, controller replacement or permission system.

**Rationale**: Pinned `useAPIErrorHandler` and `normalizeAPIError` call
`path.join('.')`; preserving the baseline string on the wire would break useful
field feedback. Native request context supplies the actor without trusting client
input. The CM permission-checker supports entity/field checks, permission query
conditions and output sanitization. Document Service itself does not supply RBAC.
Resolve safe references sequentially within the existing mutation transaction.
Trusted backend calls without an admin actor still validate; return safe generic
errors. Public GET route behavior/DTOs remain under the existing contract.

**Alternatives considered**: Sending every conflict and hiding it client-side
leaks protected data; generic-only messages fail to identify readable affected
records; custom conflict APIs add a new surface unnecessarily. Read permission
can change between display and save, so the server always re-evaluates it.

**Sources**: [native error parser](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/admin/admin/src/hooks/useAPIErrorHandler.ts),
[error normalization](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/admin/admin/src/utils/normalizeAPIError.ts),
[CM permission checker](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/content-manager/server/src/services/permission-checker.ts),
[request context](https://github.com/strapi/strapi/blob/47370b27aabf7f809aabd8d1a98d76ef4f94cfb9/packages/core/core/src/services/request-context.ts).

## R6 — SDK 6.1.1 and package compatibility

**Decision**: Retain SDK 6.1.1, TypeScript 5.9.3, Strapi 5.67.0, Node 22 and
PostgreSQL 17. Use the existing SDK server/admin exports. Later implementation
adds `.tsx`/React JSX TypeScript inclusion and host-compatible React 18,
react-dom 18, styled-components 6, design-system 2.6.0 and react-intl 6.6.2 peer/
development declarations for imports actually used; resolve exact installed
versions in the lockfile. Import CM hooks through `@strapi/strapi/admin`; no extra
CM runtime copy, Strapi 4 helper-plugin, private deep imports or runtime schema
builder. Keep UI parsing utilities free of server Node modules.

**Rationale**: Read-only npm metadata confirms Strapi gitHead
`47370b27aabf7f809aabd8d1a98d76ef4f94cfb9` and accepted React/styled peers. SDK
6.1.1's published build configuration enables the React Vite plugin for admin,
handles JSX and externalizes package dependencies/peers, including subpaths.
Its major is independent of Strapi major. The current server error module imports
`node:module`/`node:path`; directly importing its validator dependency into browser
components would be wrong. Small pure admin codecs can provide UX checks while
server validators remain authoritative. No new form/test framework is required.

**Alternatives considered**: Bundling another React or CM instance risks broken
contexts; upgrading SDK/Strapi expands scope. A custom build pipeline is unnecessary.
This establishes source/package feasibility, not successful packing, admin build,
installation or interoperability. Those are later exact-artifact checks.

**Sources**: [SDK documentation](https://docs.strapi.io/cms/plugins-development/plugin-sdk),
[SDK exact metadata and distribution](https://registry.npmjs.org/@strapi/sdk-plugin/6.1.1),
[Strapi exact metadata](https://registry.npmjs.org/@strapi/strapi/5.67.0),
[CM exact metadata](https://registry.npmjs.org/@strapi/content-manager/5.67.0),
[admin exact metadata](https://registry.npmjs.org/@strapi/admin/5.67.0).

## Resolution and limits

All listed technical questions have a selected proposal. No approved requirements
were changed and no unresolved architecture contradiction was found. The two
custom inputs, pinned CM adapter and safe native error projection are necessary
extensions for FR-003/005/008/011/012, not approved implementation yet. Removing
them loses the no-JSON workflow, correct parent scope or safe actionable feedback.
Their cost is explicit CM version coupling plus focused unit and Owner acceptance
coverage. No optional infrastructure or product scope is added. Compatibility,
migration, browser behavior and PostgreSQL guarantees must be demonstrated for
the future implementation revision as described in quickstart.
