import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const packageStore = join(process.cwd(), 'node_modules', '.pnpm');
const allowedLicenses = new Set([
  '0BSD',
  'Apache-2.0',
  'Apache-2.0 AND LGPL-3.0-or-later',
  'Apache-2.0 AND LGPL-3.0-or-later AND MIT',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'BlueOak-1.0.0',
  'CC-BY-4.0',
  'CC0-1.0',
  'ISC',
  'LGPL-3.0-or-later',
  'MIT',
  'MPL-2.0',
  'OFL-1.1',
  'Unlicense',
]);

// These exact packages include the MIT text in a bundled LICENSE file but omit
// the SPDX field from package.json. Keep exceptions version-specific so updates
// require a fresh review.
const reviewedLicenseExceptions = new Map([
  ['buildcheck@0.0.7', 'MIT'],
  ['cpu-features@0.0.10', 'MIT'],
  ['ssh2@1.17.0', 'MIT'],
]);

const packageManifests = [];

async function collectPackageManifests(directory) {
  const entries = await readdir(directory, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.isSymbolicLink()) {
      continue;
    }

    const path = join(directory, entry.name);

    if (entry.isDirectory()) {
      await collectPackageManifests(path);
    } else if (entry.name === 'package.json') {
      packageManifests.push(path);
    }
  }
}

await collectPackageManifests(packageStore);

const packagesByIdentity = new Map();

for (const manifestPath of packageManifests) {
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));

  if (
    typeof manifest.name !== 'string' ||
    typeof manifest.version !== 'string'
  ) {
    continue;
  }

  const identity = `${manifest.name}@${manifest.version}`;
  packagesByIdentity.set(
    identity,
    manifest.license ?? reviewedLicenseExceptions.get(identity),
  );
}

const violations = [...packagesByIdentity]
  .filter(([, license]) => !allowedLicenses.has(license))
  .sort(([left], [right]) => left.localeCompare(right));

if (violations.length > 0) {
  console.error('Dependency licence policy violations:');

  for (const [identity, license] of violations) {
    console.error(`- ${identity}: ${String(license ?? 'missing')}`);
  }

  process.exitCode = 1;
} else {
  console.log(
    `Checked ${packagesByIdentity.size} installed dependency packages against the approved SPDX policy.`,
  );
}
