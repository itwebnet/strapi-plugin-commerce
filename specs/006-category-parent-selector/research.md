# Feature 006 Research: Category Parent Selector

**Status**: PLAN research proposal; requires independent Architect review and Owner approval.
**Reviewed input**: CLARIFY revision `f32bae7cfd8ba9b1322e20138fb5e499de84f329`; Commerce Constitution 1.0.0; Spec Kit 1.5.1.
**Framework target**: Strapi `5.67.0`; installed `@strapi/content-manager` is `5.67.0`; installed `@strapi/design-system` is `2.6.0`.

## Findings from Commerce

- Category stores `parentDocumentId` as a nullable logical `documentId` string and uses `sortOrder`; it has no Strapi relation to itself. See `server/src/content-types/category/schema.ts` and Feature 005 [`data-model.md`](../005-category-hierarchy/data-model.md).
- The Category Content Manager ordinary update already passes through `registerCatalogMutationBoundary` in `server/src/services/catalog-mutation.ts`. For category changes, middleware derives the requested parent, assigns the existing append-to-sibling order, checks permission-aware placement access, validates draft graph integrity, and validates the published graph and published ancestors on publication. It runs inside the existing catalog transaction boundary. Keep this authoritative path.
- `validateCategoryHierarchy` in `server/src/services/category-service.ts` rejects unavailable parents, self-parenting and cycles. Feature 005 tests already cover invalid parents, direct/transitive cycles, separate draft/published graphs, and publication requiring published ancestors (`tests/unit/category-hierarchy.test.ts`).
- Feature 005's internal Admin read `GET /commerce/category-tree` returns the manageable draft hierarchy with names, logical IDs, ordering and published indicators. Its service (`server/src/services/category-tree-admin.ts`) applies Content Manager read and field checks and fails closed if it cannot establish read access to every category/field in the complete tree. It is an authenticated internal Admin route, not a public Commerce API. Feature 005 [`contracts/administration.md`](../005-category-hierarchy/contracts/administration.md) makes these boundaries explicit.
- Existing Commerce custom fields are registered in both `server/src/register.ts` and `admin/src/index.ts`; their controlled Content Manager inputs use Strapi Admin form hooks, `useFetchClient`, and Design System components (`admin/src/components/attributes-input.tsx`, `allowed-values-input.tsx`, `admin/src/hooks/use-attribute-scope.ts`).
- Native category editing already allows a draft parent choice under existing write/update permissions. Publication remains governed by the mutation service; there is no need for a selector-specific write route.

## Strapi 5.67.0 capability evidence

1. **Native Relation Picker**: Strapi's Category relation input is implemented for relation schema fields and writes relation-shaped form values (`connect`/`disconnect`). Its available-relation endpoint receives source and target relation metadata and filters by the relation's configured main field. The pinned source is [`Relations.tsx` at v5.67.0](https://github.com/strapi/strapi/blob/v5.67.0/packages/core/content-manager/admin/src/pages/EditView/components/FormInputs/Relations/Relations.tsx) and [`relations.ts` at v5.67.0](https://github.com/strapi/strapi/blob/v5.67.0/packages/core/content-manager/server/src/controllers/relations.ts). The project field is a scalar string, not a relation; using the native picker directly would require changing the storage model/schema and draft/published relation semantics. The internals are not exposed as a supported public input component (`node_modules/@strapi/content-manager/dist/admin/src/exports.d.ts`). Therefore, the picker is not applicable under the approved no-storage-change constraint.
2. **Native custom field extension**: Strapi documents plugin server/admin registration for a custom field whose underlying type is an existing built-in type, and an Input component rendered in Content Manager ([Custom Fields documentation](https://docs.strapi.io/cms/features/custom-fields)). Use the existing `parentDocumentId` field key and string underlying type; annotate it with a Commerce custom-field registration and keep the persisted string/null values. This is the existing Commerce extension pattern, with no second stored parent and no new route for writes.
3. **Content Manager extension APIs**: Strapi 5 provides side panels, document actions, header actions and bulk actions for adding contextual UI, but these APIs do not replace a field's normal form input ([Content Manager APIs documentation](https://docs.strapi.io/cms/plugins-development/content-manager-apis)). A side panel would create a second editing surface and an independent save path, so it is not the direct path for changing one existing field.
4. **Design System**: The repository pins `@strapi/design-system@2.6.0`; its installed declarations export `Combobox` and `ComboboxOption`, including controlled values, filtering/search, loading, disabled and clear behavior (`node_modules/@strapi/design-system/dist/components/Combobox/Combobox.d.ts`). This provides the visual/search control without a new dependency. Build labels from the existing nested Category Tree response, e.g. `Women's clothing → Swimwear → Bikini`, and store only the selected logical `documentId` through the native field's controlled `onChange`.

## Decision proposal

Use a native Commerce custom field for the existing scalar `parentDocumentId` input. Its controlled input loads the existing authenticated Category Tree read once, derives full name paths, excludes the current category and every descendant, and presents/searches the remaining choices with Strapi Design System `Combobox`. A clear/root choice writes `null`. Selection only changes the native Content Manager form value; ordinary Save and Publish continue through existing Document Service and `catalog-mutation.ts` validation. Do not add a route, relation, table, dependency, public contract or second server-side cycle check.

This proposal keeps current `parentDocumentId` authority and lifecycle semantics. It is the smallest supported Strapi extension that can show hierarchy paths while preserving the approved storage contract.

## Alternatives considered

| Option | Benefits | Costs / reason not selected |
|---|---|---|
| Native Relation Picker on a real Category self-relation | Native search, relation permissions, draft/published relation handling | Requires changing scalar storage to a Strapi relation, schema/data migration assessment and lifecycle rework. Owner requires separate approval for storage changes. It also searches the configured main field, not the required full hierarchy path. |
| Content Manager side panel or injected tree action | Uses supported Content Manager extension areas and could reuse tree presentation | Adds a second editing/save surface instead of replacing the existing parent field; risks competing with Category Tree and native Save/Publish semantics. |
| Separate custom parent endpoint and new picker dependency | Could build a dedicated paginated search endpoint or use another searchable tree UI | Duplicates the existing secure tree read and increases route, RBAC, dependency and maintenance scope without a demonstrated scale need. |
| Native string-backed Commerce custom field + Design System Combobox (proposed) | Preserves field storage and native save/publication, reuses tree data, existing plugin pattern and pinned components | Requires small admin input and registration/schema metadata change; exact host rendering and upgrade compatibility need Owner UI acceptance. |

## Risk and compatibility notes

- The existing Category Tree read is intentionally all-or-nothing for its complete tree and required fields. The selector should preserve this permission boundary and show a safe unavailable state if the endpoint denies the read; it must not return a partial path or reveal protected category names/IDs. If Owner intends per-record partial selector visibility instead, that would change the existing Category Tree read contract and needs separate direction.
- Draft-tree candidate paths reflect draft placement, including draft-only ancestors. A selected unpublished parent remains a valid draft target; the existing publication guard rejects publishing until ancestors are published.
- Search and choice exclusion are UI affordances, not security/integrity boundaries. The native save middleware remains authoritative for forged, stale or cycle-forming values.
- The custom field changes schema/admin metadata for the existing field while retaining its string storage. No DB migration is proposed; Strapi host schema synchronization and existing-record preservation still require Owner VALIDATE evidence.
- No changes are proposed to the public API DTOs, Feature 005 Category Tree interaction contract, Product/category relations or ABS.

## Source references

- Commerce category schema: `server/src/content-types/category/schema.ts`
- Category hierarchy validator and sibling order: `server/src/services/category-service.ts`
- Native category mutation guard: `server/src/services/catalog-mutation.ts`
- Authenticated Category Tree read: `server/src/services/category-tree-admin.ts`, `server/src/controllers/category-tree-admin.ts`, `server/src/routes/category-tree-admin.ts`
- Existing Commerce custom fields: `server/src/register.ts`, `admin/src/index.ts`, `admin/src/components/attributes-input.tsx`
- Existing Feature 005 Admin contract: [`contracts/administration.md`](../005-category-hierarchy/contracts/administration.md)
- Existing hierarchy unit evidence (not re-run during PLAN): `tests/unit/category-hierarchy.test.ts`, `tests/unit/category-tree-admin.test.ts`
- Installed framework/component versions: `package.json`, `package-lock.json`, `node_modules/@strapi/content-manager/package.json`, `node_modules/@strapi/design-system/package.json`
