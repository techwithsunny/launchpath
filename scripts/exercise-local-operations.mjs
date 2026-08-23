import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const databaseUrl =
  'postgresql://launchpath:launchpath_local_only@localhost:54329/launchpath';
const restoreDatabase = 'launchpath_restore_check';
const workingDirectory = await mkdtemp(
  path.join(tmpdir(), 'launchpath-restore-check-'),
);
const backupPath = path.join(workingDirectory, 'launchpath.dump');

function run(command, args, options = {}) {
  return execFileSync(command, args, {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: 'inherit',
    ...options,
  });
}

try {
  run('docker', ['compose', 'up', '--detach', '--wait', 'db']);
  run('pnpm', ['db:migrate']);
  run('pnpm', ['db:seed']);
  const backup = execFileSync(
    'docker',
    [
      'compose',
      'exec',
      '-T',
      'db',
      'pg_dump',
      '--format=custom',
      '--username=launchpath',
      '--dbname=launchpath',
    ],
    { cwd: process.cwd() },
  );
  await writeFile(backupPath, backup);
  run('docker', [
    'compose',
    'exec',
    '-T',
    'db',
    'dropdb',
    '--if-exists',
    '--username=launchpath',
    restoreDatabase,
  ]);
  run('docker', [
    'compose',
    'exec',
    '-T',
    'db',
    'createdb',
    '--username=launchpath',
    restoreDatabase,
  ]);
  const restore = spawnSync(
    'docker',
    [
      'compose',
      'exec',
      '-T',
      'db',
      'pg_restore',
      '--no-owner',
      '--username=launchpath',
      `--dbname=${restoreDatabase}`,
    ],
    {
      cwd: process.cwd(),
      input: await readFile(backupPath),
      stdio: ['pipe', 'inherit', 'inherit'],
    },
  );
  if (restore.status !== 0) throw new Error('Restore exercise failed.');
  const count = run(
    'docker',
    [
      'compose',
      'exec',
      '-T',
      'db',
      'psql',
      '--tuples-only',
      '--username=launchpath',
      `--dbname=${restoreDatabase}`,
      '--command=select count(*) from seed_versions;',
    ],
    { stdio: ['ignore', 'pipe', 'inherit'] },
  )
    .toString()
    .trim();
  if (!/^\d+$/.test(count) || Number(count) < 1)
    throw new Error('Restored seed evidence is missing.');
  run('pnpm', ['sandbox:cleanup']);
  process.stdout.write(
    `Restore and sandbox cleanup exercise passed with ${count} seed records.\n`,
  );
} finally {
  try {
    run('docker', [
      'compose',
      'exec',
      '-T',
      'db',
      'dropdb',
      '--if-exists',
      '--username=launchpath',
      restoreDatabase,
    ]);
  } finally {
    await rm(workingDirectory, { recursive: true, force: true });
  }
}
