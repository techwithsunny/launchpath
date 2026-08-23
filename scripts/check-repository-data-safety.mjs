import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const secretPatterns = [
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{40,}\b/,
  /\bgh[pousr]_[A-Za-z0-9]{36,}\b/,
  /\bxox[baprs]-[A-Za-z0-9-]{20,}\b/,
  /\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}\b/,
];
const emailPattern = /[A-Z0-9._%+-]+@([A-Z0-9.-]+\.[A-Z]{2,})/gi;
const allowedEmailDomain = (domain) =>
  domain.endsWith('.example') ||
  domain.endsWith('.test') ||
  domain.endsWith('.invalid') ||
  domain.endsWith('users.noreply.github.com');

function inspect(label, text, checkEmailDomains = true) {
  if (secretPatterns.some((pattern) => pattern.test(text)))
    throw new Error(`${label} contains a high-confidence credential pattern.`);
  if (!checkEmailDomains) return;
  for (const match of text.matchAll(emailPattern)) {
    const domain = match[1]?.toLowerCase();
    if (domain && !allowedEmailDomain(domain))
      throw new Error(`${label} contains a non-synthetic email domain.`);
  }
}

const files = execFileSync('git', ['ls-files', '-z'], {
  encoding: 'utf8',
})
  .split('\0')
  .filter(Boolean);
let inspectedFiles = 0;
for (const file of files) {
  const bytes = readFileSync(file);
  if (bytes.includes(0)) continue;
  inspect(
    `Tracked file ${file}`,
    bytes.toString('utf8'),
    file !== 'pnpm-lock.yaml',
  );
  inspectedFiles += 1;
}

const history = execFileSync(
  'git',
  [
    'log',
    '--all',
    '-p',
    '--no-ext-diff',
    '--text',
    '--format=',
    '--',
    '.',
    ':(exclude)pnpm-lock.yaml',
  ],
  { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
);
inspect('Git history', history);

process.stdout.write(
  `Checked ${inspectedFiles} text files and committed patch history for high-confidence secrets and non-synthetic email domains.\n`,
);
