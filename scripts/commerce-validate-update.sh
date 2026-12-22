#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

readonly expected_sha_file='.nvmrc'
readonly compose_file='compose.validate.yaml'
readonly project_name='commerce-validate'
readonly state_root="${HOME}/.local/share/itwebnet/secrets/strapi-plugin-commerce/validate"
readonly artifact_dir="${state_root}/artifacts"
readonly provenance_dir="${state_root}/provenance"

source_sha='unknown'
record_failure() {
  [[ -d "$provenance_dir" ]] || return 0
  node - "${provenance_dir}/last-failure.json.tmp" "$source_sha" "$1" <<'NODE'
const fs = require('node:fs');
const [file, sourceSha, reason] = process.argv.slice(2);
fs.writeFileSync(file, `${JSON.stringify({ sourceSha, state: 'failed', reason }, null, 2)}\n`, { mode: 0o600 });
NODE
  mv -f -- "${provenance_dir}/last-failure.json.tmp" "${provenance_dir}/last-failure.json"
}
trap 'record_failure "update command failed at line ${LINENO}"' ERR

fail() {
  printf 'VALIDATE update failed: %s\n' "$1" >&2
  record_failure "$1"
  exit 1
}

[[ $# -eq 1 ]] || fail 'provide exactly one full approved 40-character commit SHA'
source_sha="$1"
[[ "$source_sha" =~ ^[0-9a-f]{40}$ ]] || fail 'source SHA must be 40 lowercase hexadecimal characters'

repo_root="$(git rev-parse --show-toplevel 2>/dev/null)" || fail 'run from a Commerce repository worktree'
remote_url="$(git -C "$repo_root" remote get-url origin 2>/dev/null)" || fail 'authorized origin remote is unavailable'
case "$remote_url" in
  https://github.com/itwebnet/strapi-plugin-commerce|https://github.com/itwebnet/strapi-plugin-commerce.git|git@github.com:itwebnet/strapi-plugin-commerce|git@github.com:itwebnet/strapi-plugin-commerce.git) ;;
  *) fail 'origin does not identify itwebnet/strapi-plugin-commerce' ;;
esac

resolved_sha="$(git -C "$repo_root" rev-parse --verify "${source_sha}^{commit}" 2>/dev/null)" || fail 'approved commit is not available locally'
[[ "$resolved_sha" == "$source_sha" ]] || fail 'commit resolution did not match the requested full SHA'
expected_node="$(tr -d '[:space:]' < "${repo_root}/${expected_sha_file}")"
[[ "$(node --version)" == "v${expected_node}" ]] || fail "Node.js must be v${expected_node}"
[[ "$(npm --version)" == '10.9.9' ]] || fail 'npm must be 10.9.9'

mkdir -p "$artifact_dir" "$provenance_dir"
chmod 700 "$state_root" "$artifact_dir" "$provenance_dir"
temp_root="$(mktemp -d "${TMPDIR:-/tmp}/commerce-validate-${source_sha}.XXXXXX")"
cleanup() { rm -rf -- "$temp_root"; }
trap cleanup EXIT
mkdir "$temp_root/source"
git -C "$repo_root" archive --format=tar "$source_sha" | tar -xf - -C "$temp_root/source"

cd "$temp_root/source"
npm ci --no-audit --no-fund
npm run build
package_name="$(node -p "require('./package.json').name")"
package_version="$(node -p "require('./package.json').version")"
[[ "$package_name" == 'strapi-plugin-commerce' ]] || fail 'source package name is not strapi-plugin-commerce'
npm pack --pack-destination "$temp_root"
local_tarball="${temp_root}/${package_name}-${package_version}.tgz"
[[ -s "$local_tarball" ]] || fail 'npm pack did not produce the expected package tarball'
tarball_sha256="$(sha256sum "$local_tarball" | cut -d ' ' -f 1)"
installed_files_json="$(node - "$local_tarball" <<'NODE'
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const archive = process.argv[2];
const entries = ['package.json', 'dist/server/index.js', 'dist/server/index.mjs', 'dist/admin/index.js', 'dist/admin/index.mjs'];
const hashes = Object.fromEntries(entries.map((entry) => {
  const contents = execFileSync('tar', ['-xOzf', archive, `package/${entry}`]);
  return [entry, createHash('sha256').update(contents).digest('hex')];
}));
process.stdout.write(JSON.stringify(hashes));
NODE
)"
artifact_name="${source_sha}-${package_version}.tgz"
artifact_path="${artifact_dir}/${artifact_name}"
cp "$local_tarball" "${artifact_path}.tmp"
chmod 600 "${artifact_path}.tmp"
mv -f -- "${artifact_path}.tmp" "$artifact_path"

compose() {
  docker compose --project-name "$project_name" --file "${repo_root}/${compose_file}" "$@"
}

compose build strapi
compose run --rm --no-deps --entrypoint /bin/sh strapi -ec '
  archive="$1"
  expected_digest="$2"
  test "$(sha256sum "$archive" | cut -d " " -f 1)" = "$expected_digest"
  npm install --no-save --package-lock=false "$archive"
  tar -xOzf "$archive" package/package.json | cmp - node_modules/strapi-plugin-commerce/package.json
  for entry in dist/server/index.js dist/server/index.mjs dist/admin/index.js dist/admin/index.mjs; do
    tar -xOzf "$archive" "package/$entry" | cmp - "node_modules/strapi-plugin-commerce/$entry"
  done
  npm run build
' sh "/opt/commerce-artifacts/${artifact_name}" "$tarball_sha256"

provenance_tmp="${provenance_dir}/current.json.tmp"
node - "$provenance_tmp" "$source_sha" "$package_name" "$package_version" "$tarball_sha256" "$installed_files_json" <<'NODE'
const fs = require('node:fs');
const [file, sourceSha, packageName, packageVersion, tarballSha256, installedFilesJson] = process.argv.slice(2);
const record = {
  sourceSha,
  packageName,
  packageVersion,
  tarballSha256,
  installedMetadataAndEntrypointsMatch: true,
  installedFiles: JSON.parse(installedFilesJson),
  strapiVersion: '5.67.0',
  state: 'installed',
};
fs.writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`, { mode: 0o600 });
NODE
mv -f -- "$provenance_tmp" "${provenance_dir}/current.json"

running="$(compose ps --status running --quiet strapi 2>/dev/null || true)"
if [[ -n "$running" ]]; then
  compose restart strapi
fi
compose up --detach --wait
compose exec --no-TTY strapi node -e "fetch('http://127.0.0.1:1337/api/commerce/catalog/categories').then((response) => process.exit(response.status === 200 ? 0 : 1)).catch(() => process.exit(1))"

node - "${provenance_dir}/current.json" <<'NODE'
const fs = require('node:fs');
const file = process.argv[2];
const record = JSON.parse(fs.readFileSync(file, 'utf8'));
record.state = 'ready';
record.serviceReadiness = 'compose-healthcheck-passed';
record.commerceRouteReadiness = 'http-200';
fs.writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`, { mode: 0o600 });
NODE

printf 'VALIDATE update ready: source=%s package=%s@%s sha256=%s strapi=5.67.0\n' \
  "$source_sha" "$package_name" "$package_version" "$tarball_sha256"
