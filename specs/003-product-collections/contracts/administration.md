# Administration Contract: Product Collections

**Status**: Approved design; native Strapi 5.67.0 CM interfaces are version-specific,
not a new stable management REST API.

## Administrator workflow

Create a Collection in standard CM: enter a nonblank name, Save a private draft,
then explicitly Publish when desired. Duplicate names are allowed; every entry
retains its native stable documentId. Empty published collections are valid.

On the full Product edit page, use the native `collections` multiple-relation
input to select the desired membership set. Add/remove/clear using ordinary native
controls. Save applies only the represented membership edits to the draft; omitted
relation fields and unloaded relation pages are not instructions to clear data.
Other fields follow existing Features 001–002 behavior. Publish uses native product
publication permissions and commercial completeness rules, publishing that saved
membership set. No collection needs to be published first; later Collection
Publish makes eligible published membership publicly visible.

No custom Save button, automatic product publication, collection inverse editor,
manual collection order or new custom field is introduced. Feature 002 typed
attributes still require full entry pages. Keep complete native default view
settings and `relationOpenMode: page`; preserve saved layouts. Owner adds the new
field through native Configure the view on upgraded hosts if necessary.

## Lifecycle

Collection Save never updates published name or product memberships. Collection
Unpublish hides that collection without unpublishing products. Publish/republish
restores public membership from Product published snapshots, including when a
Product draft now has different selections. Collection Delete removes its links
and derived IDs in both states, retaining products/variants/other memberships.

Product Discard restores the published logical membership selection in its draft,
including currently unpublished collections. Clone retains existing native
integrity rules and remains draft; it does not duplicate products merely because
several collections refer to them. Publication/deletion implementation and the
explicit native Published-tab limitation: [membership.md](./membership.md).

## Authorization and errors

| Operation | Required native authority |
| --- | --- |
| Read/manage collection | Collection read/create/update/delete as applicable, native entity/field conditions |
| Edit draft membership | Product create/update and collections field rights, native record conditions/relation target rules |
| Publish product membership | Product publish plus existing native operation checks; no new implicit grant |
| Publish/unpublish collection | Collection publish action and native entity checks |
| Read public collections | Anonymous read-only DTOs; privileged callers receive the same public projection |

Native relation endpoints/search remain authoritative for readable choices/labels.
Existing conditional relation responses may contain ID-only entries; never add a
privileged lookup or disclose protected labels to improve presentation. Native
query/input sanitation must not be relaxed. A read-only/denied-field administrator,
anonymous client, end user or Content API token gains no write rights through this
feature. Direct denied native requests leave persisted state unchanged; ignored
forbidden field input cannot change membership.

Private `collectionMembershipIds` has no editor; it is server-derived, absent
from Content API output and discarded if supplied to guarded caller writes; it is always derived on the server.
No generated commerce CRUD or new unrestricted relation endpoint. Reuse existing
native array error paths and permission-safe messages/reasons; malformed names,
relation failures and integrity failures must not reveal hidden IDs/names/counts,
SQL, stack traces or credentials. Failure rolls back both native changes and
internal maintenance and preserves the user's entered form values normally.
