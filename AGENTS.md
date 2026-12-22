# Strapi Plugin Commerce — Project Instructions

## Node.js Toolchain

- Use the exact Node.js version declared in .nvmrc.
- The package.json engines constraint remains authoritative
  for supported Node.js major versions.
- When NVM is available, run `nvm use` from the repository root.
- Verify `node -v` and `npm -v` before toolchain-dependent work.
- Use npm and preserve package-lock.json.
- Do not use incompatible Node.js versions or bypass package
  manager security restrictions.
- Stop and report unavailable or conflicting toolchains.

## Development Methodology

- Follow the installed Spec Kit skills and project Constitution.
- Preserve the global Working Agreement and its stage,
  authorization, delivery and validation boundaries.

## Feature 007 Compose workflow

- Follow the [Feature 007 operations guide](specs/007-docker-compose-development-validation/quickstart.md)
  for DEV and VALIDATE commands, local secret paths, persistence and acceptance.
- Compose 2.22.0 or later is required. DEV uses native Compose Watch
  `action: rebuild`; keep `docker compose --project-name commerce-dev
  --file compose.dev.yaml watch` in a foreground terminal and stop it with
  Ctrl-C. VALIDATE has no watch rule and changes only through the explicit
  approved-SHA package update command.
- Keep DEV and VALIDATE configs/data isolated. Do not mount or alter legacy
  test-host data, ABS or PROD. Codex does not run Docker, Compose, Strapi,
  PostgreSQL or dynamic acceptance checks; those remain Owner-run after
  Architect review.
