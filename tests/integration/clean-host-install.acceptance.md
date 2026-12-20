# Clean-host installation acceptance (Owner-run)

Run the guarded quickstart clean-host commands after Architect static approval.
Use Node.js 22, Strapi 5.67.0, PostgreSQL 17 and a disposable database. Record the
exact `@strapi/sdk-plugin`, TypeScript, Node, Strapi and database versions, source
SHA, packed artifact SHA-256 and package identity. Confirm the local tarball is
installed as `strapi-plugin-commerce`, plugin ID `commerce`, and all four
collections are visible in Content Manager without host-specific source edits.

Then complete the quickstart two-category scenario and retain sanitized command
output. Never record the generated admin secret, database password or `.env`.
