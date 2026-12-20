import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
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
  const remoteSha = command(['-C', repo, 'ls-remote', 'origin', 'refs/heads/001-commerce-catalog']).split('\t')[0];
  const status = command(['-C', repo, 'status', '--porcelain']);
  if (branch !== '001-commerce-catalog' || head !== approved || remoteSha !== approved ||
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

export async function withOwnerStrapi<T>(callback: (strapi: any) => Promise<T>): Promise<T> {
  const { repo } = assertApprovedSource();
  if (Number(process.versions.node.split('.')[0]) !== 22) throw new Error(`Expected Node.js 22; received ${process.versions.node}.`);
  const hostDir = process.env.COMMERCE_HOST_DIR;
  if (!hostDir) throw new Error('Set COMMERCE_HOST_DIR to the disposable initialized Strapi host.');
  const resolvedHost = path.resolve(hostDir);
  const hostRequire = createRequire(path.join(resolvedHost, 'package.json'));
  const framework = hostRequire('@strapi/strapi');
  const frameworkVersion = hostRequire('@strapi/strapi/package.json').version;
  const installedPlugin = hostRequire('strapi-plugin-commerce/package.json');
  const sourcePackage = createRequire(path.join(repo, 'package.json'))('./package.json');
  if (frameworkVersion !== '5.67.0') throw new Error(`Expected Strapi 5.67.0; received ${String(frameworkVersion)}.`);
  if (installedPlugin.name !== sourcePackage.name || installedPlugin.version !== sourcePackage.version) {
    throw new Error('Installed plugin package identity does not match the guarded source package.');
  }
  const strapi = await framework.createStrapi({ appDir: resolvedHost }).load();
  try {
    const client = strapi.config.get('database.connection.client');
    if (client !== 'postgres') throw new Error(`Expected PostgreSQL host; received ${String(client)}.`);
    return await callback(strapi);
  } finally {
    await strapi.destroy();
  }
}
