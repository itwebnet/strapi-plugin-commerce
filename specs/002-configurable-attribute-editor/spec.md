# Feature Specification: Configurable Attribute Editor

**Feature Branch**: `002-configurable-attribute-editor`

**Created**: 2026-12-21

**Status**: Draft

**Input**: User description: "Create a universal editor for product characteristics in the standard Strapi administration experience without manual JSON entry. Characteristics can be configured at category, product, and variant levels; applicable fields appear automatically and support text, integer, number, and boolean values with convenient value controls, requiredness and validation feedback. Existing values must be preserved without loss. Drafts, publication, permissions, server-side validation, and Feature 001 contracts must continue to work. Use synthetic data only."

## Clarifications

### Session 2026-12-21

- Q: Должны ли характеристики поддерживать список допустимых значений, и если да, разрешать ли выбирать одно значение или несколько? → A: Разрешить администратору задать список допустимых значений с одиночным выбором; выбранное значение остаётся одиночным значением существующего типа и публичный контракт каталога не меняется.
- Q: Если смена категории или определения сделает уже сохранённые значения несовместимыми, как должен поступить редактор? → A: Сохранять совместимые значения; несовместимые изменения блокировать и показывать администратору причину и конфликты для явного исправления, сохраняя правила Feature 001.
- Q: Должен ли администратор задавать отдельное человекочитаемое название характеристики, и где оно должно отображаться? → A: У каждой характеристики есть стабильный технический идентификатор и отдельное человекочитаемое название; название отображается в настройке и редактировании в админке, публичный контракт каталога не меняется.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Configure category characteristics (Priority: P1)

As a catalog administrator, I can define the characteristics used for a category and specify their value type and whether they are required, so that products in different categories can be described without manual JSON or category-specific code.

**Why this priority**: Definitions are the basis for presenting the right fields while editing catalog records.

**Independent Test**: Configure synthetic text, integer, number, and boolean characteristics for a category, including required and optional characteristics, and confirm the definitions can be managed.

**Acceptance Scenarios**:

1. **Given** an authorized administrator editing a category, **When** they add characteristics at category, product, or variant level, **Then** each definition records its intended level, supported value type, and requiredness.
2. **Given** definitions for two categories, **When** the administrator views each category, **Then** each category's definitions remain distinct and can be edited by an authorized user.
3. **Given** a characteristic definition, **When** the administrator configures a human-readable name and optionally a list of allowed values, **Then** the name is shown in definition and value editing, the existing technical identifier remains the value key, and the allowed values conform to the configured type.

---

### User Story 2 - Enter product and variant values (Priority: P1)

As a catalog administrator, I can edit a category, product, or variant and see the applicable characteristic fields, so that I can enter and review values using controls suited to their type instead of editing JSON.

**Why this priority**: This is the primary workflow that replaces manual JSON entry.

**Independent Test**: Create synthetic category, product, and variant records with definitions of all supported types; verify applicable fields appear, valid values can be entered, and existing values remain intact.

**Acceptance Scenarios**:

1. **Given** a record with configured characteristics, **When** an authorized administrator opens it for editing, **Then** the fields applicable to that record and category appear with their configured type and requiredness.
2. **Given** text, integer, number, and boolean characteristics, **When** an administrator enters valid values, **Then** each value can be saved and reopened without changing its meaning, including zero and false.
3. **Given** an invalid supplied value, **When** the administrator attempts to save or publish, **Then** the affected field is identified with a useful explanation and server-side validation rejects the change. Missing required values may remain absent in a draft but MUST prevent publication.
4. **Given** an existing record with stored characteristic values, **When** the administrator opens and saves it without changing those values, **Then** the values are preserved without loss or silent coercion.
5. **Given** a new product or variant with no selected parent, **When** the administrator selects its category or product, **Then** the applicable category/level fields appear automatically; a variant uses its parent product's category. Without a valid parent, the entry cannot be saved under Feature 001 rules. A newly created category can be saved as a draft before its own definitions are configured.
6. **Given** an optional or required characteristic with a configured list, **When** the administrator edits its value, **Then** the editor offers only those values and permits at most one selection; the stored value is a scalar of the existing type and the server rejects an unlisted supplied value. Missing selections follow the existing draft/publication and requiredness rules. Characteristics without a list continue to use their ordinary typed controls.

---

### User Story 3 - Continue normal catalog lifecycle and access rules (Priority: P2)

As a catalog administrator, I can work with characteristics while using the existing draft and publication workflow, and only users with the relevant permissions can edit definitions or values.

**Why this priority**: The editor must fit the existing catalog lifecycle and preserve the access boundaries of Feature 001.

**Independent Test**: With synthetic records and users of different permission levels, exercise draft editing, publication, reopening, and denied operations and confirm existing catalog behavior and read contracts remain valid.

**Acceptance Scenarios**:

1. **Given** an authorized administrator editing a draft, **When** they save characteristic values without publishing, **Then** the draft changes are not exposed publicly; any existing published snapshot remains unchanged.
2. **Given** a draft with all required valid characteristics, **When** an authorized administrator publishes it, **Then** existing publication rules continue to apply and the applicable characteristic values are available through existing public read behavior.
3. **Given** a user without the required permission, **When** they attempt to edit definitions or values, **Then** the operation is denied and stored values remain unchanged.
4. **Given** existing Feature 001 catalog data and read behavior, **When** this editor is used, **Then** the established server validation and catalog contracts continue to hold.
5. **Given** saved draft or published values, **When** an authorized administrator changes a definition (including its allowed values) or attempts an otherwise permitted parent reassignment, **Then** compatible values remain unchanged; an incompatible change is rejected without changing stored data, and the editor identifies the reason and affected records and fields to the extent permitted by existing read permissions.

### Edge Cases

- A required characteristic is empty, while an optional characteristic is empty; only the required value prevents an operation that requires completeness.
- A number is submitted in a form that is not valid for its configured type; the value is rejected and the existing valid value remains unchanged.
- Stored values are zero, false, an empty string, or absent; they remain distinguishable and are not lost through form initialization or saving.
- A record has no applicable definitions; the characteristic editor remains usable without requiring JSON input.
- A definition or category changes while records already contain values; compatible values remain unchanged, and changes that would invalidate saved draft or published values or relationships are rejected with the reason and affected records and fields identified within existing read permissions. The editor must never silently discard or convert values.
- A product's category or variant's parent product changes; existing Feature 001 reassignment restrictions apply, compatible saved values remain unchanged, and an incompatible change is blocked with the reason and affected values identified within existing read permissions.
- The editing user lacks permission to view or change a definition or value; protected data is not disclosed or modified.
- A draft is incomplete because required values are absent; saving is allowed, but publication is rejected. Invalid supplied values are rejected even on draft save.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Authorized administrators MUST be able to configure characteristics for a category and specify whether each applies to the category, its products, or their variants.
- **FR-002**: Each characteristic definition MUST support the existing text, integer, number, or boolean value types and indicate whether a value is required.
- **FR-003**: When an authorized administrator creates or edits a category, product, or variant, the editor MUST show the configured characteristics applicable to that record and category without requiring manual JSON entry. Fields MUST reflect the selected category for a product and the selected product's category for a variant; until a valid parent is selected, the editor MUST NOT present fields as applicable based on an unrelated category.
- **FR-004**: The editor MUST provide a value control appropriate to each supported type and communicate the characteristic's requiredness.
- **FR-005**: The editor MUST display actionable validation feedback for invalid supplied values and missing required values, and the server MUST enforce Feature 001 validation: reject invalid supplied values on save or publish, allow absent required values in incomplete drafts, and reject publication until required values are valid and complete.
- **FR-006**: Saving existing records MUST preserve their characteristic values without silent coercion or loss; absent values MUST remain distinguishable from valid zero and false values.
- **FR-007**: Draft, publication, and public visibility behavior MUST remain consistent with Feature 001, including server-side validation before publication.
- **FR-008**: Definition and value operations MUST respect existing permissions; unauthorized operations MUST be denied and MUST NOT disclose protected data or change stored data.
- **FR-009**: Characteristic editing MUST preserve the established Feature 001 catalog and public-read contracts.
- **FR-010**: The editor MUST support characteristics without requiring category-specific application code or manual JSON entry for routine definition and value editing.
- **FR-011**: Authorized administrators MUST be able to optionally configure a list of allowed values for a characteristic. Each allowed value MUST conform to its existing configured type. When a list is configured, the editor MUST allow at most one selection, and the server MUST reject any supplied value outside the list. An absent value follows existing requiredness and draft/publication rules; characteristics without a configured list retain their ordinary typed controls. The selected value MUST remain a scalar of the existing type, and the public catalog contract MUST NOT change.
- **FR-012**: The editor MUST preserve existing Feature 001 integrity rules for parent reassignment and definition changes/removal. Compatible saved values MUST remain unchanged. A change that would invalidate saved draft or published values or relationships MUST be rejected with the reason and affected records and fields identified within existing read permissions so an administrator can explicitly correct them before retrying. Values MUST NOT be silently deleted or converted. Changing a published child's parent MUST retain the existing unpublish prerequisite.
- **FR-013**: Each characteristic MUST have a stable technical identifier and a separately configurable human-readable name. The name MUST be shown when administrators configure definitions and enter values in the administration experience. Changing only the name MUST NOT change the identifier or saved values. Existing definitions without a separately configured name MUST remain usable and display their existing identifier until a name is configured. The public catalog contract MUST NOT change to expose the name.

### Key Entities *(include if feature involves data)*

- **Characteristic definition**: A category-scoped description of a characteristic, with a stable identifier, a separate human-readable name, its applicable catalog level, supported value type, requiredness, and an optional list of allowed values of that type.
- **Characteristic value**: A value associated with a category, product, or variant and interpreted according to its applicable definition.
- **Category**: The catalog grouping whose definitions determine applicable characteristics for its products and variants.
- **Product**: A catalog record within a category that may have product-level characteristic values and variants.
- **Variant**: A product option that may have variant-level characteristic values.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An administrator can configure and use text, integer, number, and boolean characteristics at all three supported catalog levels without manually entering JSON or changing category-specific application code.
- **SC-002**: For every configured characteristic in a synthetic catalog, the appropriate record editor shows its applicable field and requiredness, and valid entered values remain semantically unchanged after saving and reopening.
- **SC-003**: Every tested invalid supplied value is identified and rejected on save or publish without changing the prior valid data. Every tested draft missing only required characteristic values remains saveable, with missing required fields identified, and fails publication until completed.
- **SC-004**: All tested existing values, including zero and false, remain intact after an unchanged edit and save; absent values remain distinguishable from those values.
- **SC-005**: Draft privacy, publication behavior, permission enforcement, and public catalog reads continue to meet the Feature 001 acceptance criteria for all tested characteristic editing scenarios.
- **SC-006**: In all tested choice-list scenarios, the editor permits a single typed value or absence as allowed by requiredness, the server rejects unlisted supplied values, and existing definitions without lists remain usable.
- **SC-007**: All tested compatible definition/parent changes preserve valid saved values; incompatible changes are rejected without data loss and provide actionable permission-safe feedback. Configured human-readable names appear in definition and value editing without changing existing attribute keys, values, or public responses.

## Assumptions

- Feature 001 is the accepted baseline for catalog data, server-side validation, permissions, drafts, publication, and public read behavior.
- The supported characteristic types for this feature are the existing text, integer, number, and boolean types; this specification does not assume new stored value types.
- Administrators use the standard Strapi administration experience for catalog management.
- Synthetic data is used for specification examples and later validation.
- The human-readable name is for the standard administration experience; it does not alter the public catalog contract.
- Orders, cart, checkout, payments, shipping, taxes, storefront work, deployment, npm or marketplace publication, and changes to ABS are outside this feature.
