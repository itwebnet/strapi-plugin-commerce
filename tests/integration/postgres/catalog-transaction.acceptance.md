# PostgreSQL transaction acceptance (Owner-run)

This check is not a unit test. Run it only in the disposable Owner validation
host after Architect supplies the approved source SHA and static approval.
It requires the pinned Strapi 5.67.0 host connected to PostgreSQL 17 in READ
COMMITTED mode. It checks the shared lock pair, a caught nested postcondition
failure rolling back to the plugin savepoint, and outer transaction lock lifetime.

From the clean source checkout and a disposable host directory, compile the
harness, then run its executable entry point after Architect supplies the
approved full SHA:

```bash
npm run acceptance:compile
APPROVED_SHA='<40-character Architect-approved SHA>' \
COMMERCE_ARTIFACT_PATH='/absolute/path/to/commerce-plugin.tgz' \
COMMERCE_ARTIFACT_SHA256='<64-character tarball SHA-256>' \
COMMERCE_HOST_DIR='/absolute/path/to/disposable/strapi-host' \
node tests/integration/dist/tests/integration/postgres/catalog-transaction.acceptance.js
```

The entry point verifies branch, local and remote SHA, origin, clean worktree,
PostgreSQL client and server major version, then loads and destroys the
disposable Strapi host. It checks READ COMMITTED, a nested caught failure rolling
back to the plugin savepoint, the blocked advisory waiter in `pg_locks`, lock
release after outer commit, and distinct backend PIDs. It uses no copied lock
constant in the behavior under test; the test imports the delivered helper.
Record the guarded source SHA, actual server versions, sanitized stdout/stderr
and outcome in Issue #2.

The function creates only a transaction-scoped temporary probe table and drops
it on commit. It writes no catalog fixtures. A failure at any assertion is a
failed acceptance check; do not retry against production or an unknown database.
