# PostgreSQL transaction acceptance (Owner-run)

This check is not a unit test. Run it only in the disposable Owner validation
host after Architect supplies the approved source SHA and static approval.
It requires the pinned Strapi 5.67.0 host connected to PostgreSQL 17 in READ
COMMITTED mode. It checks the shared lock pair, a caught nested postcondition
failure rolling back to the plugin savepoint, and outer transaction lock lifetime.

In the Owner's host-side test runner, import
`runCatalogTransactionAcceptance` from the plugin source checkout and pass the
initialized `strapi` instance. The runner must call it after app load and before
shutdown. Do not copy the plugin's internal lock constant into a separate test:
the test must exercise the delivered implementation. Record the guarded source
SHA, actual server versions, sanitized stdout/stderr and outcome in Issue #2.

The function creates only a transaction-scoped temporary probe table and drops
it on commit. It writes no catalog fixtures. A failure at any assertion is a
failed acceptance check; do not retry against production or an unknown database.
