# Feature Specification: Category Parent Selector

**Feature Branch**: `006-category-parent-selector`

**Created**: 2026-12-22

**Status**: Draft — CLARIFY complete, pending Architect review

**Input**: Owner request: replace manual entry of a category parent identifier in the Strapi Content Manager with a searchable selection of existing categories. Preserve root categories, changing and removing parent links, hierarchy integrity, Category Tree behavior, existing data and public API contracts. Keep the capability universal to Commerce and independent of ABS. Prefer native Strapi facilities; evaluate the standard Relation Picker during PLAN. Do not select an implementation or change storage or contracts in this stage.

## Clarifications

### Session 2026-12-22

- Q: Which existing categories should appear as parent choices given current draft and publication behavior? → A: Published and draft categories accessible under existing permissions are available, except the edited category and all its descendants. Saving a draft under an unpublished parent is allowed; publication requires all ancestors to be published.
- Q: What identifying information should distinguish selector results when category names are identical or similar? → A: Display the full hierarchy path using human-readable category names (for example, `Женская одежда → Купальники → Бикини`); technical IDs do not require manual entry.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Select a parent while editing a category (Priority: P1)

As a catalog administrator, I can find and select a parent category by its human-readable name while editing a category, without manually entering a technical identifier. This makes the existing category hierarchy usable from the category editor.

**Why this priority**: Removing identifier entry is the direct user need that prompted Feature 006.

**Independent Test**: With existing categories, an administrator searches by a category name, selects a valid parent, saves the edited category, and confirms the relationship is represented correctly when reopened and in the existing Category Tree.

**Acceptance Scenarios**:

1. **Given** an administrator editing a category and categories accessible under their existing permissions, **When** they open the parent control, **Then** published and draft categories are available and each is identified by its full human-readable hierarchy path rather than a technical ID.
2. **Given** enough eligible categories that finding one by browsing is inconvenient, **When** the administrator searches, **Then** matching categories can be found and selected using their human-readable hierarchy paths.
3. **Given** a valid parent selection, **When** the administrator saves the category, **Then** its parent relationship is saved and remains consistent with the Category Tree. A draft category may be saved under an unpublished parent, while publication is allowed only after all ancestors are published.

---

### User Story 2 - Create a root category or change its parent (Priority: P1)

As a catalog administrator, I can leave a category without a parent, remove its current parent, or select a different parent. This lets me create root categories and maintain the hierarchy as the catalog changes.

**Why this priority**: The selector must cover the existing root and reassignment operations, not only initial nesting.

**Independent Test**: Create a root category, assign it a parent, then clear or change that parent; after each save verify the resulting placement in the editor and Category Tree.

**Acceptance Scenarios**:

1. **Given** an administrator creating a category, **When** they save it without a parent, **Then** it remains a root category.
2. **Given** a category with a parent, **When** the administrator clears the parent and saves, **Then** the category becomes a root category.
3. **Given** a category with a parent, **When** the administrator chooses another valid parent and saves, **Then** the category is moved under the selected parent and its existing descendants remain attached to it.

---

### User Story 3 - Preserve valid hierarchy and existing behavior (Priority: P1)

As a catalog administrator and Commerce integrator, I can use the parent selector without creating invalid category relationships or changing existing Category Tree behavior, catalog data, or public API contracts.

**Why this priority**: The editor is another way to manage the same hierarchy; it must retain the integrity and compatibility guarantees already established for that hierarchy.

**Independent Test**: Attempt parent choices that would create a self-link or cycle, then verify rejection and unchanged hierarchy; use the Category Tree and existing category data and public contracts to confirm they remain compatible.

**Acceptance Scenarios**:

1. **Given** a category is being edited, **When** the administrator opens or searches parent choices, **Then** the edited category and all its descendants are excluded. If an invalid self or descendant relationship is nevertheless submitted, it is rejected and the previously valid hierarchy remains unchanged.
2. **Given** a parent reference that is missing or otherwise invalid, **When** the administrator attempts to save it, **Then** the invalid relationship is rejected without partial changes.
3. **Given** categories and relationships that existed before this feature, **When** the selector is introduced and used, **Then** existing data remains usable and Category Tree and public API behavior remain compatible.
4. **Given** a category hierarchy managed in the editor, **When** an administrator views or manages it using the existing Category Tree, **Then** the hierarchy remains coherent and manageable through that feature.

---

### Edge Cases

- A category has no parent; the editor clearly represents the root state and permits saving it.
- A category has a parent that is later cleared or changed; only the intended parent relationship changes, while descendants remain attached to the category.
- A proposed parent is the edited category or one of its descendants; the existing cycle-prevention guarantee rejects the change.
- A proposed parent no longer exists or cannot be used; it cannot create an invalid relationship.
- Multiple categories have similar or identical names; their full hierarchy paths distinguish their selector results.
- Draft and published categories accessible under existing permissions may be parent choices. The edited category and all descendants are excluded. Saving under an unpublished parent is allowed for a draft, but publication requires published ancestors.
- Search has no matching result; the administrator can continue without accidentally changing the current parent.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: In the category editor, authorized administrators MUST be able to choose a parent from published or draft categories they can access under existing permissions. Each choice MUST be identified by its full human-readable hierarchy path, without requiring manual entry of a technical identifier.
- **FR-002**: Administrators MUST be able to search available parent categories and select a matching category using human-readable category information.
- **FR-003**: Administrators MUST be able to save a category without a parent to create or retain a root category.
- **FR-004**: Administrators MUST be able to clear an existing parent relationship or replace it with another valid parent.
- **FR-005**: Parent changes made in the category editor MUST remain consistent with hierarchy management in the existing Category Tree.
- **FR-006**: The parent choices MUST exclude the category being edited and all of its descendants. Parent selection and saving MUST preserve existing hierarchy integrity guarantees, including rejection of self-parenting, cycles, missing or invalid parent relationships, and partial relationship changes.
- **FR-007**: Parent selection MUST preserve existing category data and descendant relationships except for the explicitly selected parent relationship change.
- **FR-008**: The feature MUST preserve existing category records and existing public API contracts; it MUST NOT require changes to the model storage or public contracts as part of this specification.
- **FR-009**: The capability MUST be universal to the Commerce plugin and MUST NOT depend on ABS or require ABS-specific behavior.
- **FR-010**: This specification MUST NOT prescribe a technical implementation. PLAN MUST investigate whether Strapi's standard Relation Picker can satisfy the requirements.
- **FR-011**: The feature MUST NOT expand catalog functionality beyond parent selection in the category editor or change existing Category Tree capabilities.
- **FR-012**: Authorization and publication behavior applicable to category editing MUST remain consistent with existing project contracts. A draft category MAY be saved beneath an unpublished parent; publishing a category MUST require all its ancestors to be published.

### Key Entities *(include if feature involves data)*

- **Category**: An existing Commerce catalog category with a human-readable name and zero or one parent, participating in the established category hierarchy.
- **Parent relationship**: The existing relationship that determines a category's parent or root placement and is managed by the category editor and Category Tree.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In all acceptance scenarios, an administrator can identify and select an eligible parent by its human-readable label without manually entering a technical identifier.
- **SC-002**: In all acceptance scenarios, administrators can create a root category, remove a parent, and change a parent, with the saved hierarchy reflected consistently in the Category Tree.
- **SC-003**: Every tested self-parent, cycle-forming, missing, or invalid parent change is rejected, and the previously valid category hierarchy remains unchanged.
- **SC-004**: Existing category data, Category Tree workflows, and public API behavior remain usable and compatible in all applicable acceptance scenarios.
- **SC-005**: The parent-selection capability can be used as part of Commerce without ABS-specific configuration or behavior.

## Assumptions

- Feature 005 is the source of truth for category hierarchy behavior, parent validity, cycle prevention, Category Tree behavior, and category publication rules.
- Parent choices are identified by their full human-readable hierarchy path, which distinguishes categories with identical names when their paths differ.
- Root categories are represented by having no parent, consistent with Feature 005.
- Parent selection changes use existing category editing permissions and existing persistence behavior; no new public API capability is required.
- The standard Strapi Relation Picker is an option for PLAN to evaluate, not an implementation decision made here.
- ABS Feature 001 remains paused at VALIDATE until Commerce Feature 006 is complete. This feature does not modify ABS, its submodule, DEV, or PROD.

## Constraints and Boundaries

- Preserve Feature 005 hierarchy integrity and Category Tree behavior and compatibility with existing catalog data and public API contracts.
- Prefer standard Strapi facilities; assess the standard Relation Picker during PLAN.
- Do not decide the implementation, change model storage, or change public API contracts.
- Do not add catalog capabilities, create ABS dependencies, or modify ABS, its submodule, DEV, or PROD.
- Stop after CLARIFY delivery for independent Architect review. Do not proceed to PLAN or IMPLEMENT.
