import { chromium } from '@playwright/test';

const browser = await chromium.launch({ headless: true });

const captures = [
  {
    name: 'desktop.png',
    path: '/',
    viewport: { width: 1440, height: 1000 },
  },
  {
    name: 'mobile.png',
    path: '/',
    viewport: { width: 390, height: 844 },
  },
  {
    name: 'project-desktop.png',
    path: '/projects/juniper-metrics',
    viewport: { width: 1440, height: 1000 },
  },
  {
    name: 'project-mobile.png',
    path: '/projects/juniper-metrics',
    viewport: { width: 390, height: 844 },
  },
  {
    name: 'about-desktop.png',
    path: '/about',
    viewport: { width: 1440, height: 1000 },
  },
  {
    name: 'about-mobile.png',
    path: '/about',
    viewport: { width: 390, height: 844 },
  },
];

for (const capture of captures) {
  const page = await browser.newPage({ viewport: capture.viewport });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`http://127.0.0.1:3000${capture.path}`, {
    waitUntil: 'networkidle',
  });
  await page.locator('img').evaluateAll(async (images) => {
    for (const image of images) image.loading = 'eager';
    await Promise.all(
      images.map((image) => image.decode().catch(() => undefined)),
    );
  });
  await page.screenshot({
    path: `.impeccable/review/${capture.name}`,
    fullPage: true,
  });
  await page.close();
}

const guidedCaptures = [
  {
    path: 'public/case-study/guided-tour-desktop.png',
    viewport: { width: 1440, height: 1100 },
  },
  {
    path: 'public/case-study/guided-tour-mobile.png',
    viewport: { width: 390, height: 1500 },
  },
];

for (const capture of guidedCaptures) {
  const context = await browser.newContext({ viewport: capture.viewport });
  await context.addInitScript(() => {
    globalThis.localStorage.setItem(
      'launchpath.guided-tour.v1',
      JSON.stringify({ version: 1, status: 'active', stepIndex: 1 }),
    );
  });
  const page = await context.newPage();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('http://127.0.0.1:3000/projects/juniper-metrics/discovery', {
    waitUntil: 'networkidle',
  });
  await page.screenshot({ path: capture.path });
  await context.close();
}

await browser.close();
globalThis.process.stdout.write(
  'Captured desktop and mobile review renders.\n',
);
