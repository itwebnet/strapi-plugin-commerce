# Category Parent Selector Data Model

**Status**: PLAN proposal; no storage change proposed.
**Authority**: Feature 006 specification and Feature 005 category hierarchy contract.

## Existing Category parent value

| Property | Existing value | Feature 006 treatment |
|---|---|---|
| Field | `parentDocumentId` | Keep same field name and single authority |
| Stored type | Nullable string | Keep same persisted type and null semantics |
| Non-null value | Logical Category `documentId` | UI holds the selected ID internally; administrator sees and searches the full human-readable path |
| Null value | Root category | A clear/root option writes `null` using the native Content Manager form |
| Draft/published lifecycle | Per existing Feature 005 contracts and native Draft & Publish | No alternate persistence or publication path |

No entity, relation, column, table, snapshot, public DTO or migration is introduced. The proposed schema change only registers the existing string field as a Commerce custom-field input so the Content Manager can render a controlled selector. Confirm host schema synchronization and existing-record preservation during Owner VALIDATE; PLAN does not execute runtime checks.

## Selector view model (not persisted)

Each option is derived from one readable Category node in the existing authenticated draft Category Tree response:

- `documentId`: internal selection value; never shown as a required manual input.
- `name`: human-readable segment.
- `path`: ancestor names joined root-to-node with ` → `, used as the display and search label.
- `published`: existing node status indicator; drafts remain selectable.

Filter the edited category and its draft descendants from choices. This view model is transient admin state only and does not create another parent source of truth.

## Invariants

- At most one parent is selected; no parent (`null`) means root.
- A category cannot choose itself or a descendant; existing server cycle validation remains authoritative.
- A draft child may point to a draft/unpublished parent. Publication still requires every ancestor to be published.
- The value change is saved with the native Content Manager form and existing transaction/mutation guard.
- Existing category, product and definition relationships remain unchanged except the explicitly chosen parent value; Category Tree continues to show the same hierarchy.
