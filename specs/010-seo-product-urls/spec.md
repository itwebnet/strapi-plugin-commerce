# Feature Specification: SEO-friendly Product URLs

**Feature Branch**: `feature/010-seo-product-urls`

**Created**: 2026-12-25

**Status**: SPECIFY — clarification questions recorded; awaiting CLARIFY

**Input**: Owner request to add human-readable Product slugs to Commerce so ABS can use product URLs without documentId.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Manage a stable product address (Priority: P1)

An authorized Commerce administrator creates or edits a Product and can use a readable slug. A missing slug is formed from the product name, an administrator can edit it, and changing the name alone does not silently change an established slug.

**Why this priority**: Product URLs need to be understandable and remain dependable as catalog names change.

**Independent Test**: Create a Product with a name, edit its slug, then rename it and verify automatic creation, manual control, and stability of the established slug.

**Acceptance Scenarios**:

1. **Given** a Product is saved with a name and no slug, **When** its save completes, **Then** it has a readable slug formed from its name.
2. **Given** an administrator edits a Product slug to an available value, **When** the Product is saved, **Then** the chosen value is retained.
3. **Given** a Product has an established slug, **When** its name changes without an explicit slug edit, **Then** its slug remains unchanged.
4. **Given** a Product draft has no name, **When** it is saved, **Then** slug behavior follows the existing incomplete-draft lifecycle and does not prevent an otherwise permitted incomplete draft from being saved.

### User Story 2 - Find a public product by its readable address (Priority: P1)

A buyer or consuming application retrieves a public Product using its slug and can identify the current canonical slug. Existing documentId-based Product reads continue to work. A consuming frontend can use the current slug returned by Commerce to redirect an old address directly to the canonical address.

**Why this priority**: A readable URL only helps buyers and consuming applications when Commerce can resolve it without changing established Product identity or public visibility rules.

**Independent Test**: Retrieve an eligible published Product by its current slug and by documentId, then verify the response's current slug and existing public Product data.

**Acceptance Scenarios**:

1. **Given** a Product is eligible for public reading, **When** a public consumer requests it by its current slug, **Then** Commerce returns the same current Product identity and public data available through the existing Product detail read, including the slug.
2. **Given** a Product is not eligible for public reading, **When** a consumer requests it by slug, **Then** Commerce does not expose draft or otherwise ineligible Product data.
3. **Given** a consumer uses an existing documentId-based Product API, **When** it reads a Product, **Then** that API remains available and compatible, with any approved slug addition remaining additive.
4. **Given** a slug resolves to a Product whose current slug differs from the requested slug, **When** Commerce returns the Product, **Then** the current slug is available to the consuming frontend as the direct canonical target; Commerce does not issue the frontend's HTTP 301.

### User Story 3 - Upgrade an existing product catalog safely (Priority: P1)

An existing Commerce catalog gains Product slugs without changing Product identity, lifecycle state, variants, SKU, prices, stock, relationships, or media.

**Why this priority**: Existing catalog owners must be able to adopt readable Product URLs without losing commercial or catalog data.

**Independent Test**: Compare representative existing Product and Variant data before and after the catalog update, including identities, publication states, relations, SKU, price, stock, and media, and verify Product slug behavior.

**Acceptance Scenarios**:

1. **Given** an existing catalog contains Products without slugs, **When** the approved catalog update is applied, **Then** the applicable Products gain slugs under the clarified migration rules.
2. **Given** an existing Product has variants and commercial data, **When** the catalog is updated, **Then** the Product, its variants, SKU, prices, stock, relations, media, identifiers, and publication state are preserved.
3. **Given** an existing Product has an established documentId and relationships, **When** its slug is created or changed, **Then** the same logical Product and relationships remain in place.

### Edge Cases

- Multiple Products have names that produce the same slug candidate.
- A manually entered slug collides with another Product's current or prior slug.
- A Product's draft slug differs from its published slug.
- A Product name changes while its slug is omitted from the edit.
- A Product is unpublished, republished, cloned, or deleted while it has a current or prior public slug.
- A Product is not publicly eligible because the existing Product/Variant publication and visibility conditions are not met.
- Existing Product records have missing or incomplete names, differing draft and published values, or pre-existing slug-like data.
- A historical slug is reused by its original Product or requested after Product lifecycle changes.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Commerce MUST provide each Product with a human-readable slug for public product addressing.
- **FR-002**: Commerce MUST form a missing Product slug from the Product name during the existing Product save lifecycle when the name supports slug creation, using the native Strapi UID mechanism targeting `name`, as required by the Owner and established in Feature 009. Authorized administrators MUST be able to edit a Product slug.
- **FR-003**: Changing a Product name MUST NOT silently change an already established slug unless the administrator explicitly changes the slug.
- **FR-004**: Product slug values MUST be unique according to a Product-specific uniqueness policy. The policy's scope, equivalence rules, and treatment of draft and published versions are **[NEEDS CLARIFICATION: define Product slug uniqueness scope, normalization/case equivalence, and whether draft and published versions of different Products both reserve values]**.
- **FR-005**: Public Commerce MUST allow an eligible published Product to be retrieved by slug and expose its current canonical slug to the consumer.
- **FR-006**: Public slug retrieval MUST preserve existing Product publication and eligibility rules, including existing variant-dependent public visibility, and MUST NOT expose draft or otherwise ineligible Product data.
- **FR-007**: Product slug behavior MUST follow the existing Product lifecycle: ordinary creation and edits produce or change drafts, explicit authorized publication controls public changes, and slug behavior MUST NOT bypass existing publication validation or authorization.
- **FR-008**: Historical Product slugs MUST be resolvable to the current Product and current canonical slug according to the existing public eligibility rules. The timing of historical slug creation and behavior on draft edits, publication, unpublication, republishing, reuse, and permanent deletion are **[NEEDS CLARIFICATION: decide which Product slug history and reservation semantics apply across Product lifecycle transitions]**.
- **FR-009**: Commerce MUST NOT issue HTTP 301 responses for Product slug changes. It MUST return enough information for a consuming frontend to redirect a historical URL directly to the current canonical Product URL, without requiring redirect chains or cycles.
- **FR-010**: Adding or changing a Product slug MUST NOT replace documentId as the internal Product identity or change the logical Product targeted by existing relationships.
- **FR-011**: Updating an existing catalog MUST preserve existing Products, identifiers, variants, SKU, prices, stock, relationships, media, and publication states. The population of Products to receive slugs and the handling of pre-existing collisions or incomplete records during update are **[NEEDS CLARIFICATION: define which existing Product versions receive slugs and the required collision/backfill outcomes]**.
- **FR-012**: Existing documentId-based Product APIs MUST remain available and compatible. Product slug support MUST be additive to those APIs.
- **FR-013**: Product slug support MUST be Commerce functionality and MUST NOT depend on ABS. Category, Collection, and Brand contracts MUST remain unchanged; broader commercial functionality is out of scope.

### Key Entities *(include if feature involves data)*

- **Product**: The existing Commerce product with stable documentId, publication lifecycle, category association, variants, and commercial data. A slug provides an additional human-readable public reference.
- **Product slug**: A human-readable address value associated with a logical Product and distinct from its stable documentId and variant SKU.
- **Product slug history**: Prior Product slug values that may resolve to the current Product; its lifecycle and ownership rules are awaiting clarification.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every tested newly saved Product with a usable name and no explicitly supplied slug receives a readable name-derived slug, and an authorized administrator can explicitly edit it.
- **SC-002**: Across tested Product renames, an established slug remains unchanged unless the administrator explicitly edits it.
- **SC-003**: Every tested current-slug request for a publicly eligible Product returns that Product and its exact current canonical slug; tested draft-only or otherwise ineligible Products are not exposed.
- **SC-004**: Existing documentId-based Product reads continue to return the same Product identity and established data after slug support is introduced.
- **SC-005**: For every tested catalog update, Product and Variant identities, publication states, SKU, prices, stock, relations, media, and non-slug data remain unchanged.
- **SC-006**: Every tested historical-slug lookup that is required by the clarified lifecycle policy resolves directly to the current canonical Product slug, allowing the consuming frontend to issue at most one permanent redirect.
- **SC-007**: Every tested collision follows the clarified uniqueness and existing-catalog update policy without assigning one slug to conflicting Product owners.

## Assumptions

- Feature 001's accepted Product administration, Draft & Publish lifecycle, public projection, and Product/Variant eligibility contracts remain authoritative.
- Feature 009's human-readable slug concepts are relevant precedent, but its Category, Collection, and Brand history, reservation, uniqueness, migration, and error semantics are not approved for Product unless adopted through CLARIFY.
- Product slug is an additional external reference; documentId remains the stable Commerce identity.
- The consumer that owns the website URL performs any HTTP 301 using the current canonical slug returned by Commerce.
- No changes to Category, Collection, or Brand contracts, ABS, or commercial behavior are part of this feature.

## Data Migration Impact

Product slug support affects persistent catalog data because existing Products may need slug values. PLAN must define whether a migration/backfill is required, the source Product states and records it covers, collision and incomplete-record handling, compatibility during update, preservation evidence for existing Product and Variant data, and the Owner-run validation required. This SPECIFY stage does not select a migration mechanism or decide unresolved backfill policy.

## Questions for CLARIFY

1. **Uniqueness**: What is the uniqueness namespace and comparison rule for Product slugs, and how should draft and published versions of different Products participate?
2. **History and lifecycle**: Which Feature 009 history/reservation behaviors apply to Products on draft edits, publication, unpublication, republishing, historical-value reuse, and deletion?
3. **Existing-catalog update**: Which existing Product versions must receive slugs, and how should same-name collisions, existing values, and Products without a usable name be handled while preserving all non-slug data?
