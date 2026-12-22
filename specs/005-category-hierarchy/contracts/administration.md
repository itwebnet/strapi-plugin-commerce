# Category Tree Administration Contract (PLAN)

**Status:** Internal Strapi Admin contract, not public Commerce API. Exact implementation and RBAC behavior require Owner runtime acceptance.

## Surface

- `GET /commerce/category-tree` (Strapi plugin **admin** route): return the manageable draft tree, including each readable Category's `documentId`, `name`, `parentDocumentId`, `sortOrder`, and own publication indicator. Never serve this from the anonymous content API.
- `PUT /commerce/category-tree/placement` (Strapi plugin **admin** route): perform one validated placement/reorder against drafts. Payload:

```json
{
  "documentId": "category-to-move",
  "parentDocumentId": "new-parent-documentId"
}
```

`parentDocumentId` is required and may be `null`; omitted `beforeSiblingDocumentId` means append. If the parent is **changed**, `beforeSiblingDocumentId` MUST be omitted and the moved category appends to destination siblings. If the parent is **unchanged**, `beforeSiblingDocumentId` may position it before one sibling of the same parent; absent means append. Never accept physical row IDs, arbitrary rank arrays, publication flags or unknown write fields. A placement of a root is represented with `parentDocumentId: null`.

The hierarchy editor is opened with **Manage hierarchy** in the native Category
list (`listView.actions`), using a Strapi Design System modal. It is not a separate
sidebar page. Native read permission gates its visibility and update permission
gates dragging. Node links open the native Category editor. After any placement
attempt, closing refreshes the native list at its existing URL (including list
query parameters); closing without a placement does not reload the list.

## Authorization and consistency

Both routes require native Admin authentication and Content Manager Category permissions. Read requires authorization to see every Category involved in the complete editable tree and the fields used for it; if the full readable set cannot be established, fail closed with a generic denial rather than silently presenting a reorderable partial tree or exposing hidden names, IDs, parenthood, counts or ranks. Native record conditions and field permissions are authoritative, including read access to any displayed status and draft values.

For placement, the server retrieves the full affected source and destination sibling groups **inside the existing exclusive catalog transaction**, checks native Category update permission and record/field conditions on every entry whose draft parent or rank would change, and checks visibility/read authority for the destination parent and ordering context. If any entry or field cannot be verified or authorized, deny the entire operation without identifying hidden entries. Client-provided tree structure or sibling completeness is never trusted.

Under that same transaction/lock, validate a parent exists as a logical draft, reject direct/transitive cycles and invalid or stale placement targets, calculate deterministic order (legacy missing rank -> zero, then documentId), update the moved Category draft parent and all affected draft sibling ranks through **guarded native Document Service** operations, and verify resulting draft/published graph invariants. No direct Query Engine/SQL writes, no second transaction/lock namespace, no mutation of published snapshots and no implicit publishing of the subtree or siblings. On any failure, roll back the entire placement. A single category move logically relocates its subtree without rewriting descendant parent fields or product links.

The endpoint is only a tree-placement operation; ordinary Category creation, metadata editing, Publish, Unpublish, Clone, Discard and Delete retain native Content Manager interfaces and permissions. Existing mutation middleware remains authoritative for all Category writes, including direct native Content Manager field updates. No custom lifecycle or generic admin CRUD service is introduced.

## Publication and ordering

The tree editor displays and changes **draft** order. If a placement changes the draft sort rank of multiple categories, each changed Category must be explicitly published for the corresponding rank to become public. A moved published Category keeps its published parent until its own Publish; descendants keep their publication statuses. Owner accepts intermediate public order while only some changed sibling ranks have been explicitly published. No button or request to publish the entire tree implicitly is added. Published reads always use published parent and rank snapshots, never draft fallbacks.

A successful command returns only the caller-authorized updated draft tree/order; native validation failures use the established sanitized Admin error channel, with no protected identifiers. Unknown, unauthorized, stale or invalid input does not mutate any Category. The frontend refreshes authoritative state after a successful operation; on failure it reloads authoritative state, clears data that is no longer readable, and reports a safe error without claiming an ambiguous request was rolled back.

## Acceptance

Owner later verifies full/partial Admin visibility, field and record permissions, direct endpoint invocation, same-parent ordering, root moves, cross-parent append, stale targets, failure rollback across multiple draft writes, and unchanged published ordering until explicit per-Category publication. Tests during PLAN are not run.
