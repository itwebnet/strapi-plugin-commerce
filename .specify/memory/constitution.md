# Strapi Commerce Plugin Constitution

## Core Principles

### I. Universal Commerce
The plugin MUST support commerce independently of product category, store, brand,
frontend framework, and payment provider. Core commercial concepts and APIs MUST
not encode assumptions that restrict the plugin to a specific business or
presentation layer.

### II. Native Strapi Architecture
The plugin MUST target Strapi 5 and use TypeScript, the official Strapi Plugin
SDK, and native Strapi mechanisms. PostgreSQL is the initial validation platform.
Modules MUST remain within the plugin unless an independently deployable service
is justified by a demonstrated requirement and approved by the Owner.

### III. Headless First
The plugin MUST own its commercial logic and data. External applications MUST
integrate through documented APIs. The implementation MUST use the standard
Strapi administration experience and extend it only where a demonstrated
workflow requires extension.

### IV. Commercial Integrity
The server MUST enforce authoritative prices, currencies, inventory, order,
payment, and access-control rules. Operations MUST preserve data integrity and
handle retries safely. Payment providers MUST integrate through a shared
provider interface so provider-specific behavior does not alter core commerce
contracts.

### V. Security and Open Source
The project MUST be distributed under the MIT license and maintain verifiable
code provenance. Personal data and secrets MUST be protected. Tests and examples
MUST use synthetic data; private project materials MUST NOT be included.

### VI. Simplicity and Compatibility
Implementations MUST be the minimum sufficient to meet approved requirements.
Public APIs MUST be stable and supported compatibility MUST be documented.
Abstractions and infrastructure MUST be added only for demonstrated needs.

## Engineering Constraints

The initial supported database validation target is PostgreSQL. Compatibility
with other databases or Strapi versions MUST be validated and documented before
it is claimed.
The plugin MUST remain deployable as a Strapi plugin; separate microservices are
out of scope unless the Owner approves a demonstrated need and its operational
costs.

## Development and Validation

Development follows the Spec Kit sequence: SPECIFY → CLARIFY → PLAN → TASKS →
IMPLEMENT → VALIDATE. Each applicable stage requires independent Architect
Review and Owner approval before the next stage begins. Codex may run isolated
unit tests and permitted static checks only. The Owner runs integration,
non-unit contract and regression, end-to-end, and runtime checks only after
static approval and passing required unit and source verification for the exact
revision, using the project's guarded commands. Validation evidence MUST identify
the exact source revision and distinguish executed checks from pending checks.

## Governance

This constitution governs project requirements and practices. Amendments MUST be
reviewed by the Architect and ratified by the Owner before taking effect.
Reviews MUST identify conflicts with these principles and resolve required
findings before approval; optional improvements do not block acceptance and
require separate Owner approval.

Constitution versions use semantic versioning: MAJOR for incompatible changes
or removal of principles, MINOR for added principles or materially expanded
guidance, and PATCH for clarifications and non-semantic refinements. Each
amendment MUST record its rationale and update the last-amended date. Compliance
MUST be reviewed at each applicable development stage.

**Version**: 1.0.0 | **Ratified**: TODO(RATIFICATION_DATE): Set after Owner ratification | **Last Amended**: 2026-12-20
