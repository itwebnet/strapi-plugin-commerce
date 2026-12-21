# Feature Specification: Configurable Attribute Editor

**Feature Branch**: `002-configurable-attribute-editor`

**Created**: 2026-12-21

**Status**: Draft

**Input**: User description: "Create a universal editor for product characteristics in the standard Strapi administration experience without manual JSON entry. Characteristics can be configured at category, product, and variant levels; applicable fields appear automatically and support text, integer, number, and boolean values with convenient value controls, requiredness and validation feedback. Existing values must be preserved without loss. Drafts, publication, permissions, server-side validation, and Feature 001 contracts must continue to work. Use synthetic data only."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Configure category characteristics (Priority: P1)

As a catalog administrator, I can define the characteristics used for a category and specify their value type and whether they are required, so that products in different categories can be described without manual JSON or category-specific code.

**Why this priority**: Definitions are the basis for presenting the right fields while editing catalog records.

**Independent Test**: Configure synthetic text, integer, number, and boolean characteristics for a category, including required and optional characteristics, and confirm the definitions can be managed.

**Acceptance Scenarios**:

1. **Given** an authorized administrator editing a category, **When** they add characteristics at category, product, or variant level, **Then** each definition records its intended level, supported value type, and requiredness.
2. **Given** definitions for two categories, **When** the administrator views each category, **Then** each category's definitions remain distinct and can be edited by an authorized user.

---

### User Story 2 - Enter product and variant values (Priority: P1)

As a catalog administrator, I can edit a category, product, or variant and see the applicable characteristic fields, so that I can enter and review values using controls suited to their type instead of editing JSON.

**Why this priority**: This is the primary workflow that replaces manual JSON entry.

**Independent Test**: Create synthetic category, product, and variant records with definitions of all supported types; verify applicable fields appear, valid values can be entered, and existing values remain intact.

**Acceptance Scenarios**:

1. **Given** a record with configured characteristics, **When** an authorized administrator opens it for editing, **Then** the fields applicable to that record and category appear with their configured type and requiredness.
2. **Given** text, integer, number, and boolean characteristics, **When** an administrator enters valid values, **Then** each value can be saved and reopened without changing its meaning, including zero and false.
3. **Given** an invalid or missing required value, **When** the administrator attempts to save or publish, **Then** the affected field is identified with a useful explanation and server-side validation rejects invalid data.
4. **Given** an existing record with stored characteristic values, **When** the administrator opens and saves it without changing those values, **Then** the values are preserved without loss or silent coercion.

---

### User Story 3 - Continue normal catalog lifecycle and access rules (Priority: P2)

As a catalog administrator, I can work with characteristics while using the existing draft and publication workflow, and only users with the relevant permissions can edit definitions or values.

**Why this priority**: The editor must fit the existing catalog lifecycle and preserve the access boundaries of Feature 001.

**Independent Test**: With synthetic records and users of different permission levels, exercise draft editing, publication, reopening, and denied operations and confirm existing catalog behavior and read contracts remain valid.

**Acceptance Scenarios**:

1. **Given** an authorized administrator editing a draft, **When** they save characteristic values without publishing, **Then** the record remains a draft and is not exposed publicly.
2. **Given** a draft with all required valid characteristics, **When** an authorized administrator publishes it, **Then** existing publication rules continue to apply and the applicable characteristic values are available through existing public read behavior.
3. **Given** a user without the required permission, **When** they attempt to edit definitions or values, **Then** the operation is denied and stored values remain unchanged.
4. **Given** existing Feature 001 catalog data and read behavior, **When** this editor is used, **Then** the established server validation and catalog contracts continue to hold.

### Edge Cases

- A required characteristic is empty, while an optional characteristic is empty; only the required value prevents an operation that requires completeness.
- A number is submitted in a form that is not valid for its configured type; the value is rejected and the existing valid value remains unchanged.
- Stored values are zero, false, an empty string, or absent; they remain distinguishable and are not lost through form initialization or saving.
- A record has no applicable definitions; the characteristic editor remains usable without requiring JSON input.
- A definition or category changes while records already contain values; preservation and validation behavior must be determined for the affected records.
- A record's category changes; the treatment of values under the old and new category definitions must be determined.
- The editing user lacks permission to view or change a definition or value; protected data is not disclosed or modified.
- A draft is incomplete or invalid; it remains private and cannot bypass existing server-side validation or publication rules.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Authorized administrators MUST be able to configure characteristics for a category and specify whether each applies to the category, its products, or their variants.
- **FR-002**: Each characteristic definition MUST support the existing text, integer, number, or boolean value types and indicate whether a value is required.
- **FR-003**: When an authorized administrator edits a category, product, or variant, the editor MUST show the configured characteristics applicable to that record and category without requiring manual JSON entry.
- **FR-004**: The editor MUST provide a value control appropriate to each supported type and communicate the characteristic's requiredness.
- **FR-005**: The editor MUST display actionable validation feedback for invalid values and missing required values, and the server MUST continue to enforce applicable validation.
- **FR-006**: Saving existing records MUST preserve their characteristic values without silent coercion or loss; absent values MUST remain distinguishable from valid zero and false values.
- **FR-007**: Draft, publication, and public visibility behavior MUST remain consistent with Feature 001, including server-side validation before publication.
- **FR-008**: Definition and value operations MUST respect existing permissions; unauthorized operations MUST be denied and MUST NOT change stored data.
- **FR-009**: Characteristic editing MUST preserve the established Feature 001 catalog and public-read contracts.
- **FR-010**: The editor MUST support characteristics without requiring category-specific application code or manual JSON entry for routine definition and value editing.
- **FR-011**: The permitted definition and editing behavior for administrator-configured choice lists, including whether selection is single or multiple, MUST be resolved before planning. [NEEDS CLARIFICATION: Should definitions support administrator-configured lists of allowed values, and if so should a value allow one selection or multiple selections?]
- **FR-012**: The behavior when a record's category changes, or when an existing characteristic definition changes or is removed while stored values exist, MUST be resolved before planning. [NEEDS CLARIFICATION: Which changes should be rejected, preserve old values, or require the administrator to revise affected records?]
- **FR-013**: How characteristic names are presented to administrators, including whether a distinct human-readable label is needed in addition to an identifier, MUST be resolved before planning. [NEEDS CLARIFICATION: Should administrators define a separate display label for each characteristic, and where must it appear?]

### Key Entities *(include if feature involves data)*

- **Characteristic definition**: A category-scoped description of a characteristic, its applicable catalog level, supported value type, and requiredness.
- **Characteristic value**: A value associated with a category, product, or variant and interpreted according to its applicable definition.
- **Category**: The catalog grouping whose definitions determine applicable characteristics for its products and variants.
- **Product**: A catalog record within a category that may have product-level characteristic values and variants.
- **Variant**: A product option that may have variant-level characteristic values.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An administrator can configure and use text, integer, number, and boolean characteristics at all three supported catalog levels without manually entering JSON or changing category-specific application code.
- **SC-002**: For every configured characteristic in a synthetic catalog, the appropriate record editor shows its applicable field and requiredness, and valid entered values remain semantically unchanged after saving and reopening.
- **SC-003**: Every tested missing required value and invalid typed value is identified to the administrator and rejected by server-side validation without changing the prior valid value.
- **SC-004**: All tested existing values, including zero and false, remain intact after an unchanged edit and save; absent values remain distinguishable from those values.
- **SC-005**: Draft privacy, publication behavior, permission enforcement, and public catalog reads continue to meet the Feature 001 acceptance criteria for all tested characteristic editing scenarios.

## Assumptions

- Feature 001 is the accepted baseline for catalog data, server-side validation, permissions, drafts, publication, and public read behavior.
- The supported characteristic types for this feature are the existing text, integer, number, and boolean types; this specification does not assume new stored value types.
- Administrators use the standard Strapi administration experience for catalog management.
- Synthetic data is used for specification examples and later validation.
- The exact choice-list semantics, category and definition change behavior, and field naming presentation remain open for the CLARIFY stage; this specification does not select an implementation mechanism for them.
- Orders, cart, checkout, payments, shipping, taxes, storefront work, deployment, npm or marketplace publication, and changes to ABS are outside this feature.
