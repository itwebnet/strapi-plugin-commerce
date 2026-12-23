import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { chmodSync, readFileSync, readdirSync, realpathSync, readlinkSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

function command(args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

const feature002AcceptedSource = 'e34a360e177d6de84ceb0343bd5f38dd540bc0a4';
const feature002AcceptedArtifact = '1366c3bbe3eb346726d481457554f04800eaebbf67b770db2759bcbf4e79677c';
const packageEntries = ['package.json', 'dist/server/index.js', 'dist/server/index.mjs', 'dist/admin/index.js', 'dist/admin/index.mjs'];

function artifactDigest(artifactPath: string): string {
  return createHash('sha256').update(readFileSync(path.resolve(artifactPath))).digest('hex');
}

function assertRecoverySnapshot(snapshotPath: string): { path: string; sha256: string } {
  const resolved = path.resolve(snapshotPath);
  const info = statSync(resolved);
  if (!info.isFile() || info.size === 0 || (info.mode & 0o077) !== 0 || (typeof process.getuid === 'function' && info.uid !== process.getuid())) {
    throw new Error('V1 requires a nonempty owner-only recovery snapshot file before loading Strapi.');
  }
  return { path: resolved, sha256: createHash('sha256').update(readFileSync(resolved)).digest('hex') };
}

function assertNoDatabaseUrl(config: any): void {
  const connection = config?.connection;
  if (typeof connection === 'string' || config?.connectionString || config?.connectionUrl ||
    connection?.connectionString || connection?.connectionUrl || connection?.url || process.env.DATABASE_URL ||
    process.env.DATABASE_CONNECTION_STRING) {
    throw new Error('Unexpected database URL/connection-string override is prohibited by the Owner host guard.');
  }
}

function assertProcessOwnsListener(pid: string, origin: string): void {
  const procRoot = `/proc/${pid}`;
  const port = Number(new URL(origin).port || 80);
  const owned = new Set<string>();
  for (const descriptor of readdirSync(path.join(procRoot, 'fd'))) {
    try {
      const target = readlinkSync(path.join(procRoot, 'fd', descriptor));
      const match = /^socket:\[(\d+)\]$/.exec(target);
      if (match) owned.add(match[1]);
    } catch { /* a descriptor may close while Owner is preparing the check */ }
  }
  for (const table of ['tcp', 'tcp6']) {
    const lines = readFileSync(path.join(procRoot, 'net', table), 'utf8').trim().split(/\r?\n/).slice(1);
    for (const line of lines) {
      const columns = line.trim().split(/\s+/);
      const localPort = Number.parseInt(columns[1]?.split(':')[1] ?? '', 16);
      if (localPort === port && columns[3] === '0A' && owned.has(columns[9])) return;
    }
  }
  throw new Error('The requested loopback HTTP port is not owned by the guarded Strapi process PID.');
}

export function assertV1CopyAndRecovery(): { hostDir: string; database: string; copyId: string; recovery: { path: string; sha256: string } } {
  const hostDir = process.env.COMMERCE_UPGRADE_COPY_DIR;
  const database = process.env.COMMERCE_DATABASE_NAME;
  const copyId = process.env.COMMERCE_UPGRADE_COPY_ID;
  const protectedHostDir = process.env.COMMERCE_F001_VALIDATION_HOST_DIR;
  const protectedDatabase = process.env.COMMERCE_F001_VALIDATION_DATABASE_NAME;
  const protectedF002HostDir = process.env.COMMERCE_F002_VALIDATION_HOST_DIR;
  const protectedF002Database = process.env.COMMERCE_F002_VALIDATION_DATABASE_NAME;
  const recoveryPath = process.env.COMMERCE_RECOVERY_SNAPSHOT_PATH;
  if (!hostDir || !database || !copyId || !protectedHostDir || !protectedDatabase ||
    !protectedF002HostDir || !protectedF002Database || !recoveryPath ||
    !/^commerce_validation_002_[a-z0-9_]+$/.test(database) || !/^[a-z0-9_-]{8,64}$/.test(copyId)) {
    throw new Error('V1 requires a separately identified upgrade copy, protected F001 environment identity and recovery snapshot path.');
  }
  const resolvedHost = realpathSync(path.resolve(hostDir));
  const nested = (relative: string) => relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
  for (const protectedDirectory of [protectedHostDir, protectedF002HostDir]) {
    const protectedHost = realpathSync(path.resolve(protectedDirectory));
    if (nested(path.relative(protectedHost, resolvedHost)) || nested(path.relative(resolvedHost, protectedHost))) {
      throw new Error('V1 upgrade copy must be separate from retained Feature 001 and Feature 002 validation hosts.');
    }
  }
  if (database === protectedDatabase || database === protectedF002Database) {
    throw new Error('V1 upgrade copy must not target a retained Feature 001 or Feature 002 database.');
  }
  return { hostDir: resolvedHost, database, copyId, recovery: assertRecoverySnapshot(recoveryPath) };
}

function assertRunningDatabaseIdentity(pid: string, database: string): void {
  const env = readFileSync(`/proc/${pid}/environ`).toString('utf8').split('\0');
  const envValue = (name: string) => env.find((entry) => entry.startsWith(`${name}=`))?.slice(name.length + 1);
  if (envValue('DATABASE_URL') || envValue('DATABASE_CONNECTION_STRING')) throw new Error('Running Strapi process has a prohibited database URL override.');
  if (envValue('DATABASE_CLIENT') !== 'postgres' || envValue('DATABASE_NAME') !== database ||
    !['127.0.0.1', 'localhost', '::1'].includes(envValue('DATABASE_HOST') ?? '')) {
    throw new Error('Running Strapi process must explicitly use the guarded disposable loopback PostgreSQL database.');
  }
}

function assertInstalledArtifact(hostDir: string, artifactPath: string): void {
  const hostRequire = createRequire(path.join(hostDir, 'package.json'));
  const packageRoot = path.dirname(hostRequire.resolve('strapi-plugin-commerce/package.json'));
  for (const entry of packageEntries) {
    const packed = execFileSync('tar', ['-xOf', path.resolve(artifactPath), `package/${entry}`], { stdio: ['ignore', 'pipe', 'pipe'] });
    if (!packed.equals(readFileSync(path.join(packageRoot, entry)))) throw new Error(`Installed package differs from the guarded artifact: ${entry}`);
  }
}

function physicalTableNames(strapi: any, includeCollections = true): { names: string[]; contentTables: Record<string, string> } {
  const names = new Set<string>();
  const contentTables: Record<string, string> = {};
  const uids = ['plugin::commerce.category', 'plugin::commerce.product', 'plugin::commerce.variant', 'plugin::commerce.attribute-definition',
    ...(includeCollections ? ['plugin::commerce.collection'] : [])];
  for (const uid of uids) {
    const metadata = strapi.db.metadata.get(uid);
    if (typeof metadata?.tableName !== 'string') throw new Error(`Physical table metadata is unavailable for ${uid}.`);
    contentTables[uid] = metadata.tableName;
    names.add(metadata.tableName);
    for (const attribute of Object.values(metadata.attributes ?? {}) as Array<Record<string, any>>) {
      if (typeof attribute?.joinTable?.name === 'string') names.add(attribute.joinTable.name);
      if (typeof attribute?.joinTable?.tableName === 'string') names.add(attribute.joinTable.tableName);
    }
  }
  return { names: [...names].sort(), contentTables };
}

export async function capturePhysicalCatalog(strapi: any, includeCollections = true): Promise<Record<string, unknown>> {
  const { names, contentTables } = physicalTableNames(strapi, includeCollections);
  const columns = await strapi.db.connection('information_schema.columns')
    .select('table_name', 'column_name', 'data_type', 'is_nullable', 'column_default', 'ordinal_position')
    .where({ table_schema: 'public' }).whereIn('table_name', names).orderBy(['table_name', 'ordinal_position']);
  const rows: Record<string, unknown[]> = {};
  for (const tableName of names) {
    const tableRows = await strapi.db.connection(tableName).select('*');
    rows[tableName] = tableRows.sort((left: unknown, right: unknown) => JSON.stringify(left).localeCompare(JSON.stringify(right)));
  }
  return { names, contentTables, columns, rows };
}

function assertAcceptedFeature002Artifact(): { sourceSha: string; artifactPath: string; artifactSha: string } {
  const sourceSha = process.env.COMMERCE_BASELINE_SOURCE_SHA;
  const artifactPath = process.env.COMMERCE_BASELINE_ARTIFACT_PATH;
  const artifactSha = process.env.COMMERCE_BASELINE_ARTIFACT_SHA256;
  if (sourceSha !== feature002AcceptedSource || artifactSha !== feature002AcceptedArtifact || !artifactPath) {
    throw new Error('V1 baseline must bind the accepted Feature 002 source SHA and artifact SHA-256 recorded in specs/002-configurable-attribute-editor/tasks.md.');
  }
  if (artifactDigest(artifactPath) !== feature002AcceptedArtifact) throw new Error('Feature 002 baseline artifact digest does not match the accepted artifact.');
  return { sourceSha, artifactPath: path.resolve(artifactPath), artifactSha };
}

export function assertApprovedSource(expectedBranch = '003-product-collections'): { repo: string; sha: string } {
  const repo = process.env.COMMERCE_REPO ?? '/mnt/build-ssd/Projects/strapi-plugin-commerce';
  const approved = process.env.APPROVED_SHA;
  if (!approved || !/^[0-9a-f]{40}$/.test(approved)) throw new Error('Set APPROVED_SHA to the full 40-character Architect-approved source commit.');
  const branch = command(['-C', repo, 'branch', '--show-current']);
  const head = command(['-C', repo, 'rev-parse', 'HEAD']);
  const remote = command(['-C', repo, 'remote', 'get-url', 'origin']);
  const remoteSha = command(['-C', repo, 'ls-remote', 'origin', `refs/heads/${expectedBranch}`]).split('\t')[0];
  const status = command(['-C', repo, 'status', '--porcelain']);
  if (branch !== expectedBranch || head !== approved || remoteSha !== approved ||
    remote !== 'https://github.com/itwebnet/strapi-plugin-commerce.git' || status !== '') {
    throw new Error('Source guard failed: branch, local/remote SHA, origin or worktree does not match the approved clean revision.');
  }
  const artifactPath = process.env.COMMERCE_ARTIFACT_PATH;
  const artifactSha = process.env.COMMERCE_ARTIFACT_SHA256;
  if (!artifactPath || !artifactSha || !/^[0-9a-f]{64}$/.test(artifactSha)) {
    throw new Error('Set COMMERCE_ARTIFACT_PATH and the 64-character COMMERCE_ARTIFACT_SHA256 for the installed package tarball.');
  }
  const actualArtifactSha = artifactDigest(artifactPath);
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

export async function assertRunningOwnerHost(baseUrl: string, expectedBranch = '003-product-collections'): Promise<void> {
  assertApprovedSource(expectedBranch);
  const origin = assertLocalOrigin(baseUrl);
  const hostDir = process.env.COMMERCE_HOST_DIR;
  const database = process.env.COMMERCE_DATABASE_NAME;
  const artifactPath = process.env.COMMERCE_ARTIFACT_PATH;
  const hostPid = process.env.COMMERCE_HOST_PID;
  if (!hostDir || !database || !artifactPath || !hostPid || !/^\d+$/.test(hostPid)) {
    throw new Error('Set the approved host directory, disposable database, artifact and running host PID before V2–V12.');
  }
  const resolvedHost = realpathSync(path.resolve(hostDir));
  const hostRequire = createRequire(path.join(resolvedHost, 'package.json'));
  if (hostRequire('@strapi/strapi/package.json').version !== '5.67.0') throw new Error('Running owner host must use Strapi 5.67.0.');
  const installed = hostRequire('strapi-plugin-commerce/package.json');
  if (installed.name !== 'strapi-plugin-commerce' || installed.version !== '0.1.0') throw new Error('Running owner host has an unexpected Commerce package identity.');
  assertInstalledArtifact(resolvedHost, artifactPath);
  if (!/^commerce_validation_[a-z0-9_]+$/.test(database)) throw new Error('Owner acceptance requires an explicitly disposable commerce_validation_* database.');
  const procRoot = `/proc/${hostPid}`;
  if (realpathSync(path.join(procRoot, 'cwd')) !== resolvedHost) throw new Error('Running Strapi process does not belong to the guarded host directory.');
  const executable = realpathSync(path.join(procRoot, 'exe'));
  if (execFileSync(executable, ['--version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim() !== 'v22.23.4') {
    throw new Error('Running Strapi process is not using Node.js 22.23.4.');
  }
  const cmdline = readFileSync(path.join(procRoot, 'cmdline')).toString('utf8').replaceAll('\0', ' ');
  if (!/strapi|develop/.test(cmdline)) throw new Error('Guarded PID is not a Strapi host process.');
  assertRunningDatabaseIdentity(hostPid, database);
  assertProcessOwnsListener(hostPid, origin);
  const env = readFileSync(path.join(procRoot, 'environ')).toString('utf8').split('\0');
  const envValue = (name: string) => env.find((entry) => entry.startsWith(`${name}=`))?.slice(name.length + 1);
  const envPath = envValue('ENV_PATH');
  if (envPath && realpathSync(envPath) !== realpathSync(path.join(resolvedHost, '.env'))) {
    throw new Error('Running Strapi process uses an unexpected environment file.');
  }
  const health = await fetch(`${origin}/_health`);
  if (health.status !== 204) throw new Error('The guarded Strapi host is not responding to its native health endpoint.');
}

export async function withOwnerStrapi<T>(callback: (strapi: any) => Promise<T>): Promise<T> {
  const { repo } = assertApprovedSource();
  if (process.versions.node !== '22.23.4') throw new Error(`Expected Node.js 22.23.4; received ${process.versions.node}.`);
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
  const artifactPath = process.env.COMMERCE_ARTIFACT_PATH;
  if (!artifactPath) throw new Error('Set COMMERCE_ARTIFACT_PATH for the installed package artifact guard.');
  // Bind the executable installed entry files to the guarded tarball, not
  // merely a version string shared by multiple feature commits.
  assertInstalledArtifact(resolvedHost, artifactPath);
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
  assertNoDatabaseUrl(config);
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

/** Old-artifact capture is deliberately separate from the Feature 003 package guard. */
export async function captureOwnerUpgradeBaseline(): Promise<void> {
  if (process.versions.node !== '22.23.4') throw new Error(`Upgrade baseline capture requires Node.js 22.23.4; received ${process.versions.node}.`);
  const accepted = assertAcceptedFeature002Artifact();
  const identity = assertV1CopyAndRecovery();
  const hostDir = identity.hostDir;
  const output = process.env.COMMERCE_PRE_UPGRADE_CAPTURE_OUT;
  const { database, copyId, recovery } = identity;
  if (!output) throw new Error('Set COMMERCE_PRE_UPGRADE_CAPTURE_OUT outside the repository.');
  const resolvedHost = path.resolve(hostDir);
  const resolvedOutput = path.resolve(output);
  const repo = path.resolve(process.env.COMMERCE_REPO ?? '/mnt/build-ssd/Projects/strapi-plugin-commerce');
  if (resolvedOutput === repo || resolvedOutput.startsWith(`${repo}${path.sep}`)) throw new Error('Pre-upgrade capture must be stored outside the repository.');
  const hostRequire = createRequire(path.join(resolvedHost, 'package.json'));
  if (hostRequire('@strapi/strapi/package.json').version !== '5.67.0') throw new Error('Upgrade copy must use Strapi 5.67.0.');
  const installed = hostRequire('strapi-plugin-commerce/package.json');
  if (installed.name !== 'strapi-plugin-commerce' || installed.version !== '0.1.0') throw new Error('Upgrade copy is not running the accepted Feature 002 Commerce package identity.');
  assertInstalledArtifact(resolvedHost, accepted.artifactPath);
  process.chdir(resolvedHost);
  process.env.ENV_PATH = path.join(resolvedHost, '.env');
  process.env.NODE_ENV = 'development';
  const framework = hostRequire('@strapi/strapi');
  const compiled = await framework.compileStrapi({ appDir: resolvedHost });
  const strapi = framework.createStrapi(compiled);
  const config = strapi.config.get('database.connection');
  assertNoDatabaseUrl(config);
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
    const physical = await capturePhysicalCatalog(strapi, false);
    writeFileSync(resolvedOutput, `${JSON.stringify({
      sourceSha: accepted.sourceSha,
      artifactPath: accepted.artifactPath,
      artifactSha256: accepted.artifactSha,
      copyId,
      hostDir: resolvedHost,
      recoverySnapshot: recovery,
      strapiVersion: '5.67.0',
      nodeVersion: process.versions.node,
      database,
      capturedAt: new Date().toISOString(),
      snapshot,
      schema,
      physical,
    }, null, 2)}\n`, { mode: 0o600 });
    chmodSync(resolvedOutput, 0o600);
  } finally {
    await strapi.destroy();
  }
}
