const { spawn } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const statePath = '/opt/commerce-provenance/current.json';
const installedPath = path.join(__dirname, 'node_modules/strapi-plugin-commerce/package.json');

function fail(message) {
  console.error(`VALIDATE package guard failed: ${message}`);
  process.exit(1);
}

if (!fs.existsSync(statePath) || !fs.existsSync(installedPath)) {
  fail('no successfully recorded Commerce package is installed; run the approved-SHA update command');
}

let state;
let installed;
try {
  state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
  installed = JSON.parse(fs.readFileSync(installedPath, 'utf8'));
} catch {
  fail('package provenance or installed metadata is unreadable');
}

if (
  state.packageName !== 'strapi-plugin-commerce' ||
  !['installed', 'ready'].includes(state.state) ||
  !/^[a-f0-9]{40}$/.test(state.sourceSha ?? '') ||
  !/^[a-f0-9]{64}$/.test(state.tarballSha256 ?? '') ||
  installed.name !== state.packageName ||
  installed.version !== state.packageVersion
) {
  fail('installed package does not match the retained provenance');
}

for (const [relativePath, expectedHash] of Object.entries(state.installedFiles ?? {})) {
  const filePath = path.join(__dirname, 'node_modules/strapi-plugin-commerce', relativePath);
  if (!fs.existsSync(filePath)) fail(`installed package entrypoint is missing: ${relativePath}`);
  const actualHash = createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
  if (actualHash !== expectedHash) fail(`installed package entrypoint differs from provenance: ${relativePath}`);
}
if (Object.keys(state.installedFiles ?? {}).length !== 5) {
  fail('package file identity checks are missing from provenance');
}

const child = spawn('npm', ['run', 'develop'], { stdio: 'inherit' });
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal));
}
child.on('error', (error) => fail(`could not start Strapi: ${error.message}`));
child.on('exit', (code, signal) => {
  if (signal) process.exit(128);
  else process.exit(code ?? 1);
});
