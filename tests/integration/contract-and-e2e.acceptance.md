# Final contract and end-to-end acceptance (Owner-run)

This is the final dynamic gate. Run only after T035 Architect Review and explicit
Owner approval at T036, using Architect's guarded SHA command from the quickstart.
Keep the clean-host package artifact separate from source and record its SHA-256.

1. Complete `tests/integration/postgres/catalog-transaction.acceptance.md` and
   capture real PostgreSQL 17 isolation, same-connection advisory lock,
   savepoint rollback and outer lock lifetime results.
2. Complete `tests/integration/clean-host-install.acceptance.md` and
   `catalog-management.acceptance.md`, recording actual SDK, Strapi, Node and
   package versions, installed package identity, native routes/RBAC, and all
   lifecycle and failure-state checks.
3. Complete `public-catalog.acceptance.md` against all three operations in
   `contracts/openapi.yaml`. Use the same synthetic fixture and compare exact
   allowlisted DTOs, hidden-chain behavior, pagination and errors.
4. Re-run the quickstart end-to-end flow with synthetic apparel and electronics,
   including invalid input rejection with unchanged stored state and zero-stock
   availability.

Do not use production services or credentials. Capture sanitized command,
environment/version facts, source SHA, artifact hash, outcome, and output for
each check in Issue #2. Preparation or static/unit success cannot close this
gate; report any failure for bounded correction and Architect re-review.
