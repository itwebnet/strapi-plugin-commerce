# Administration Contract: Configurable Attribute Editor

**Status**: PLAN proposal for standard Strapi 5.67.0 Content Manager. No new
commerce admin API, authentication scheme or standalone application. This extends
the editing experience while retaining Feature 001 lifecycle/access contracts.

## Native surfaces and registration

Server/admin register `commerce` custom fields with matching names:

| Identifier | Native underlying type | Placement |
| --- | --- | --- |
| `plugin::commerce.attributes-editor` | json | Existing Category/Product/Variant `attributes` |
| `plugin::commerce.allowed-values` | json | New AttributeDefinition `allowedValues` |

Register before Strapi converts custom-field schemas. Preserve `attributes`
field name/default and normalized database type. Use full-width inputs. Native
field read/edit checks, disabled/submitting state, errors and form value props
apply to the whole input, and must be propagated to all child controls.

Definitions are managed in the native Attribute Definition collection filtered
by category/level. Existing relation, key, level, type and requiredness controls
remain standard inputs; new displayName is an ordinary optional string. This
satisfies configuring definitions for a category without adding embedded CRUD
or an independent category management system.

Save, Publish, Unpublish, Discard, Clone and bulk actions remain native actions.
No custom Save button, alternate mutation endpoint, implicit publish or direct
browser Document Service access. New categories first save a private draft;
definitions can then reference the saved category.

## Read interfaces used by the editor

Use authenticated `useFetchClient` and native CM endpoints (model/ID path segments
must be encoded; these are pinned framework interfaces, not new public commerce
contracts):

| Native request | Purpose / response handling |
| --- | --- |
| `GET /content-manager/collection-types/plugin::commerce.attribute-definition` | Filter by category documentId and level; consume native `results`/`pagination` and finish permitted pages |
| `GET /content-manager/relations/:model/:documentId/:targetField` | Resolve saved owning relation (`category` or `product`), consuming native `results`/`pagination` |
| `GET /content-manager/collection-types/plugin::commerce.product/:documentId?status=draft` | Resolve a selected variant parent's readable draft context when needed; native relation read resolves its category |

Native relation selectors continue using CM available-relation endpoints. The
adapter must consume their real saved/delta shapes; no fabricated REST Content
API relation shape. Read only fields needed for definitions/scope. Keep native
query sanitation, record conditions and field output sanitation; do not broaden
permissions to make metadata queries succeed. Do not query public endpoints or
force privileged populate for protected data. The absence of a readable field
cannot be interpreted as a known empty value/definition.

A label/key/type/requiredness/list needed for a control must be readable before
that control is offered as editable. An unreadable label may fall back to an
otherwise readable key. A definition whose list field is unreadable cannot be
assumed to have no list. Missing permissions show a useful generic notice;
existing attributes and native access boundaries are preserved. No new
per-characteristic RBAC system is introduced: native `attributes` field access
covers its JSON map, with native definition-field/entity read access respected.

## Scope and request state

Use `unstable_useContentManagerContext`, `useForm` and `useField` exported by
`@strapi/strapi/admin`. Confine pinned context/relation assumptions to one adapter.
Resolve current form commands against saved native relations by logical documentId;
physical IDs may identify disconnects but never become public attribute keys.

| Entry/form state | Applicable scope / visible behavior |
| --- | --- |
| Unsaved category | Save draft first notice; empty initial map retained |
| Saved category | Own documentId, level category |
| New product without category | Parent-selection notice, no fields claimed applicable |
| Product category selected/changed | Candidate category, level product; never cached old category fields presented as new |
| New variant without product | Parent-selection notice, no unrelated fields |
| Variant product selected/changed | Candidate product's saved draft category, level variant |
| Saved child with no local delta | Resolve saved native owning relation |
| Saved child with connect/disconnect delta | Apply delta to saved relation, require one logical parent |
| Parent disconnect/conflicting targets | No valid scope; preserve map, native save still rejects invalid relationship |
| Scope/metadata loading or unavailable | Disable affected controls, show loading/error/permission notice, retain map |
| Known accessible scope with zero definitions | Empty characteristics state; no JSON input requirement |

New native to-one selections are typically in `connect`, with the old parent in
`disconnect`; unchanged saved relations need a separate native relation read.
Read the candidate parent on every relevant change. A selected product that is
not yet saved has no resolvable category; save it first. Do not infer fields from
its label or a previously edited product.

Associate each response with current model/document/parent/category/level; ignore
stale requests after a selection change. Failed reads do not clear fields. Refresh
metadata on opening/scope changes and after a rejected stale-definition save;
server validation handles concurrent metadata changes even if the form has older
definitions. No general cache invalidation service or polling system is needed.

## Value and definition controls

| Configured value type | No list | Configured list |
| --- | --- | --- |
| string | Text control; `""` distinct from unset | Single choice returning the original string |
| integer | Strict numeric text → safe integer | Single choice returning the original number |
| number | Strict numeric text → finite JSON number | Single choice returning the original number |
| boolean | Unset / true / false | Single choice returning original boolean; false never means unset |

Each field shows displayName (fallback key), technical key where useful, type,
requiredness and feedback. Missing required values are visible as incomplete on
a draft, with Save allowed; publication remains blocked. Never mark the outer
JSON field required or use browser required validation that prevents incomplete
draft saves. Supplied invalid values, including required `""`, fail even on Save.

The allowed-values input offers an enable/disable list control and ordinary typed
add/edit/remove rows; administrators never enter JSON. Null means disabled;
an array means configured. A type change retains existing option data visibly
until explicitly corrected; never casts/removes old options on type switch. A
list edit/removal is merely a pending form change until native Save succeeds.
No multiple selection, separate choice IDs or option-label contract.

Choice widgets may use opaque UI tokens/indexes mapped to the original typed
options. Token `0`, string `"0"` and boolean false are never converted into each
other. Provide an explicit unset action; an allowed empty string is distinct from
absence. Empty configured list offers no supplied value and explains why.

## Preservation and form writes

- Initializing/rendering, metadata refresh, parent selection, permissions and
  failures never replace a map with a map rebuilt only from visible definitions.
- Read a native object or legacy serialized object defensively; preserve scalar
  kinds. Do not repair malformed input by replacing it with `{}`. Server keeps
  its one-level transport decoder for compatibility.
- Explicit single-key edits copy the full current map; clear deletes only that
  key after administrator action. Untouched keys survive, including keys without
  currently readable definitions. Never use truthiness to decide presence.
- Numeric controls parse the whole entered representation and enforce finite/
  safe-integer rules. Keep invalid/transient text and feedback in form state;
  never truncate it with parseFloat or silently retain a different old number.
  A supplied invalid scalar must prevent a successful save, including if native
  Save/Publish is clicked while the control still has focus.
- Call native `onChange(name, completeMap)` or an equivalent explicit value call,
  avoiding generic number/checkbox/empty-string event conversions. New fields
  never inject a value merely because they have a listed first option or false.
- A parent change retains both compatible and incompatible entries. Show readable
  incompatible keys with explicit repair/clear controls; Save may be rejected.
  A rejection retains entered values and the prior persisted state. Reset/Discard
  uses native form/lifecycle state, without a second private saved-values store.

## Server and error interface

All supported writes enter existing guarded Document Service validation. Native
CM authorization remains authoritative for create/update/publish/delete and
field permissions; view-only users get read-only controls. Client permissions
are presentation, not security. Direct unauthorized requests do not change data.

Keep stable catalog reasons such as `ATTRIBUTE_VALUE_INVALID`,
`ATTRIBUTE_DEFINITION_CONFLICT`, `RELATIONSHIP_CONFLICT` and
`INCOMPLETE_PUBLICATION`. Internally dotted catalog paths remain usable by the
existing validators. Native-admin `details.errors[].path` is an array, so pinned
CM can map errors without `path.join` failures. Custom fields consume the nested
error tree as well as root errors; they must not display only a root string.

Example native-admin HTTP 400 fragment for an invalid supplied choice:

```json
{
  "error": {
    "status": 400,
    "name": "ValidationError",
    "message": "attributes.size: Choose a configured value.",
    "details": {
      "errors": [{
        "path": ["attributes", "size"],
        "message": "Choose a configured value.",
        "reason": "ATTRIBUTE_VALUE_INVALID"
      }]
    }
  }
}
```

For a definition/parent conflict attach feedback to an editable field such as
allowedValues, valueType, key, category or product, with the reason and readable
affected record/field identities in safe messages. Internal conflict references
contain model/documentId/snapshot/key only for server-side evaluation. Check the
current authenticated request context, native CM entity/field read conditions
and sanitized output before using any identity, key or label in HTTP feedback.
No permission context means generic safe feedback, never trust a client actor ID.

Report all permitted affected records/fields needed for explicit repair. When
some conflicts are protected, a generic additional-conflict notice can direct
the user to an authorized administrator; do not reveal hidden counts, IDs, labels,
values, links, paths, or raw reference metadata. Build the top-level message from
the same sanitized errors: sanitizing `details` alone is insufficient. No raw SQL,
stack trace or connection details. Errors do not change rollback behavior.

## Observable completion

Standard CM alone supports definition/list/name editing, correct parent-driven
fields, typed round trips, incomplete draft saves and explicit publication.
Rejected changes preserve server data and entered form state, readable conflicts
are actionable, hidden data stays hidden and the public catalog retains its
existing schema. Browser, permissions and native actions require the later
Owner scenarios in [quickstart.md](../quickstart.md), not unit-only proof.
