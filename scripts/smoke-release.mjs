const configuredBase = process.env.RELEASE_BASE_URL;
if (!configuredBase) throw new Error('RELEASE_BASE_URL is required.');
const base = new globalThis.URL(configuredBase);
if (
  base.protocol !== 'https:' &&
  base.hostname !== '127.0.0.1' &&
  base.hostname !== 'localhost'
)
  throw new Error('Release smoke targets must use HTTPS outside localhost.');

async function expectPage(path, marker) {
  const response = await globalThis.fetch(new globalThis.URL(path, base), {
    headers: { accept: 'text/html' },
    redirect: 'follow',
  });
  const body = await response.text();
  if (!response.ok || !body.includes(marker))
    throw new Error(`${path} failed release smoke (${response.status}).`);
}

await expectPage('/', 'Go-live should never be improvised.');
await expectPage('/projects/juniper-metrics', 'Juniper Metrics');
await expectPage('/projects/northstar-freight', 'Northstar Freight');
await expectPage('/projects/juniper-metrics/go-live', 'Final readiness score');
await expectPage('/about', 'The running build names its source');

const health = await globalThis.fetch(
  new globalThis.URL('/api/health/live', base),
  {
    headers: {
      accept: 'application/json',
      'x-correlation-id': 'corr_release_smoke_123',
    },
  },
);
const healthBody = await health.json();
if (
  !health.ok ||
  healthBody.status !== 'alive' ||
  health.headers.get('x-correlation-id') !== 'corr_release_smoke_123'
)
  throw new Error('Liveness correlation failed release smoke.');

const expectedSha = process.env.RELEASE_EXPECTED_SHA;
if (expectedSha) await expectPage('/about', expectedSha.slice(0, 12));
process.stdout.write(`Release smoke passed for ${base.origin}.\n`);
