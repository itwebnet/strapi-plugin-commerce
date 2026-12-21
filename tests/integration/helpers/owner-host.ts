import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { chmodSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

function command(args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

export function assertApprovedSource(): { repo: string; sha: string } {
  const repo = process.env.COMMERCE_REPO ?? '/mnt/build-ssd/Projects/strapi-plugin-commerce';
  const approved = process.env.APPROVED_SHA;
  if (!approved || !/^[0-9a-f]{40}$/.test(approved)) throw new Error('Set APPROVED_SHA to the full 40-character Architect-approved source commit.');
  const branch = command(['-C', repo, 'branch', '--show-current']);
  const head = command(['-C', repo, 'rev-parse', 'HEAD']);
  const remote = command(['-C', repo, 'remote', 'get-url', 'origin']);
  const remoteSha = command(['-C', repo, 'ls-remote', 'origin', 'refs/heads/002-configurable-attribute-editor']).split('\t')[0];
  const status = command(['-C', repo, 'status', '--porcelain']);
  if (branch !== '002-configurable-attribute-editor' || head !== approved || remoteSha !== approved ||
    remote !== 'https://github.com/itwebnet/strapi-plugin-commerce.git' || status !== '') {
    throw new Error('Source guard failed: branch, local/remote SHA, origin or worktree does not match the approved clean revision.');
  }
  const artifactPath = process.env.COMMERCE_ARTIFACT_PATH;
  const artifactSha = process.env.COMMERCE_ARTIFACT_SHA256;
  if (!artifactPath || !artifactSha || !/^[0-9a-f]{64}$/.test(artifactSha)) {
    throw new Error('Set COMMERCE_ARTIFACT_PATH and the 64-character COMMERCE_ARTIFACT_SHA256 for the installed package tarball.');
  }
  const actualArtifactSha = createHash('sha256').update(readFileSync(path.resolve(artifactPath))).digest('hex');
  if (actualArtifactSha !== artifactSha) throw new Error('Package artifact SHA-256 does not match the guarded artifact identity.');
  return { repo, sha: approved };
}

export function assertLocalOrigin(value: string): string {
  const url = new URL(value);
  if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
    url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Owner acceptance requires an explicit disposable loopback HTTP origin.');
  }
  return url.origin;
}

export async function withOwnerStrapi<T>(callback: (strapi: any) => Promise<T>): Promise<T> {
  const { repo } = assertApprovedSource();
  if (Number(process.versions.node.split('.')[0]) !== 22) throw new Error(`Expected Node.js 22; received ${process.versions.node}.`);
  const hostDir = process.env.COMMERCE_HOST_DIR;
  if (!hostDir) throw new Error('Set COMMERCE_HOST_DIR to the disposable initialized Strapi host.');
  const resolvedHost = path.resolve(hostDir);
  const hostRequire = createRequire(path.join(resolvedHost, 'package.json'));
  const frameworkVersion = hostRequire('@strapi/strapi/package.json').version;
  const installedPlugin = hostRequire('strapi-plugin-commerce/package.json');
  const sourcePackage = createRequire(path.join(repo, 'package.json'))('./package.json');
  if (frameworkVersion !== '5.67.0') throw new Error(`Expected Strapi 5.67.0; received ${String(frameworkVersion)}.`);
  if (installedPlugin.name !== sourcePackage.name || installedPlugin.version !== sourcePackage.version) {
    throw new Error('Installed plugin package identity does not match the guarded source package.');
  }
  const installedRoot = path.dirname(hostRequire.resolve('strapi-plugin-commerce/package.json'));
  // Bind the executable installed entry files to the guarded tarball, not
  // merely a version string shared by multiple feature commits.
  for (const entry of ['package.json', 'dist/server/index.js', 'dist/server/index.mjs', 'dist/admin/index.js', 'dist/admin/index.mjs']) {
    const packed = execFileSync('tar', ['-xOf', path.resolve(process.env.COMMERCE_ARTIFACT_PATH!), `package/${entry}`], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    if (!packed.equals(readFileSync(path.join(installedRoot, entry)))) throw new Error(`Installed package differs from the guarded artifact: ${entry}`);
  }
  const database = process.env.COMMERCE_DATABASE_NAME;
  if (!database || !/^commerce_validation_[a-z0-9_]+$/.test(database)) {
    throw new Error('Set COMMERCE_DATABASE_NAME to the explicitly disposable commerce_validation_* database.');
  }
  process.chdir(resolvedHost);
  process.env.ENV_PATH = path.join(resolvedHost, '.env');
  process.env.NODE_ENV = 'development';
  // Strapi calls dotenv.config at module import time.
  const framework = hostRequire('@strapi/strapi');
  const compiled = await framework.compileStrapi({ appDir: resolvedHost });
  const strapi = framework.createStrapi(compiled);
  const config = strapi.config.get('database.connection');
  if (config?.client !== 'postgres' || config?.connection?.database !== database ||
    config?.connection?.connectionString || !['127.0.0.1', 'localhost', '::1'].includes(config?.connection?.host)) {
    throw new Error('Host/database identity guard failed before Strapi load. Use a disposable loopback PostgreSQL database and explicit database fields.');
  }
  try {
    await strapi.load();
    return await callback(strapi);
  } finally {
    await strapi.destroy();
  }
}

/** Old-artifact capture is deliberately separate from the Feature 002 package guard. */
export async function captureOwnerUpgradeBaseline(): Promise<void> {
  if (process.versions.node.split('.')[0] !== '22') throw new Error('Upgrade baseline capture requires the approved Node.js 22 host.');
  const hostDir = process.env.COMMERCE_UPGRADE_COPY_DIR;
  const output = process.env.COMMERCE_PRE_UPGRADE_CAPTURE_OUT;
  const database = process.env.COMMERCE_DATABASE_NAME;
  if (!hostDir || !output || !database || !/^commerce_validation_002_[a-z0-9_]+$/.test(database)) {
    throw new Error('Set the separately approved COMMERCE_UPGRADE_COPY_DIR, COMMERCE_PRE_UPGRADE_CAPTURE_OUT and commerce_validation_002_* database.');
  }
  const resolvedHost = path.resolve(hostDir);
  const resolvedOutput = path.resolve(output);
  const repo = path.resolve(process.env.COMMERCE_REPO ?? '/mnt/build-ssd/Projects/strapi-plugin-commerce');
  if (resolvedOutput === repo || resolvedOutput.startsWith(`${repo}${path.sep}`)) throw new Error('Pre-upgrade capture must be stored outside the repository.');
  const hostRequire = createRequire(path.join(resolvedHost, 'package.json'));
  if (hostRequire('@strapi/strapi/package.json').version !== '5.67.0') throw new Error('Upgrade copy must use Strapi 5.67.0.');
  process.chdir(resolvedHost);
  process.env.ENV_PATH = path.join(resolvedHost, '.env');
  process.env.NODE_ENV = 'development';
  const framework = hostRequire('@strapi/strapi');
  const compiled = await framework.compileStrapi({ appDir: resolvedHost });
  const strapi = framework.createStrapi(compiled);
  const config = strapi.config.get('database.connection');
  if (config?.client !== 'postgres' || config?.connection?.database !== database || config?.connection?.connectionString ||
    !['127.0.0.1', 'localhost', '::1'].includes(config?.connection?.host)) {
    throw new Error('Pre-upgrade copy must use an explicit disposable loopback PostgreSQL database.');
  }
  try {
    await strapi.load();
    const snapshot: Record<string, unknown> = {};
    for (const uid of ['plugin::commerce.category', 'plugin::commerce.product', 'plugin::commerce.variant']) {
      for (const status of ['draft', 'published']) snapshot[`${uid}:${status}`] = await strapi.documents(uid).findMany({ status, populate: '*' });
    }
    snapshot['plugin::commerce.attribute-definition'] = await strapi.documents('plugin::commerce.attribute-definition').findMany({ populate: '*' });
    const schema = Object.fromEntries(['plugin::commerce.category', 'plugin::commerce.product', 'plugin::commerce.variant', 'plugin::commerce.attribute-definition']
      .map((uid) => [uid, strapi.contentTypes[uid].attributes]));
    writeFileSync(resolvedOutput, `${JSON.stringify({ database, capturedAt: new Date().toISOString(), snapshot, schema }, null, 2)}\n`, { mode: 0o600 });
    chmodSync(resolvedOutput, 0o600);
  } finally {
    await strapi.destroy();
  }
}
