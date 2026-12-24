# Brand Administration Contract

**Status**: PLAN proposal. Administration uses native Strapi Content Manager;
native admin request/response details are Strapi-version-specific and are not a
Commerce public client API.

## Standard administration

Expose Brand as a native collection type with Draft & Publish. Administrators
manage name, slug, optional logo, optional description, and one unpublish mode in
the standard Strapi Content Manager. Keep existing Product screens and add one
optional Product-to-Brand relation selector. No bespoke plugin admin page or
frontend is in scope.

Use native content-type/action, field and entity RBAC. Do not grant roles
automatically. Save, Publish, Unpublish, Delete, Discard, Clone and bulk actions
must retain their native authorization while the server enforces commerce
integrity. Product `brandDocumentId` is hidden, non-editable and stripped from
caller input.

Slug uses native Strapi UID generation from name and remains manually editable. Publication follows native UID format; the guarded global uniqueness rule remains authoritative.

Name and slug can be incomplete in drafts, but both must be nonblank on
publication. Logo/description can be absent. Save and Publish enforce global
name and slug uniqueness across all draft/published versions of other logical
Brands, ignoring case and surrounding whitespace. Draft and published values of
the same Brand do not conflict.

Assignment to an unpublished Brand is allowed for Keep/Hide and rejected for
Detach. The mode field has the three approved exclusive values and Keep is the
default. While Brand is unpublished, changing mode applies immediately; if an
saved draft-only mode change exists on a published Brand, the latest saved draft value controls
its next Unpublish action; unsaved form edits are ignored.

## Native Published-tab limitation to verify

Native relation records are status-mapped. A published Product may have no
physical published relation to an unpublished Brand even while its private
logical association snapshot retains the link. The standard draft selector and
the Product's draft state remain the editing authority. The native Published-tab
may omit the unpublished Brand relation. Owner must verify this UX on Strapi
5.67.0 and decide during acceptance whether the standard view meets the approved
management requirement. Do not introduce a custom editor silently; unresolved
unacceptable UX blocks implementation approval.

## Public interface and privacy

Public Commerce Brand and Product APIs are defined only in
[openapi.yaml](./openapi.yaml). No public write endpoints, generated CRUD,
private snapshot, draft fields, physical row IDs or hidden Brand data are
exposed. Optional GraphQL Shadow CRUD remains disabled for Commerce content
types through the existing UID-driven boundary.
