import puppeteer from 'puppeteer-core';
const CHROME = '/home/runner/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const OUT = '/home/runner/work/PlayGround/PlayGround/screenshots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];
const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const shot = async (n) => { await page.screenshot({ path: `${OUT}/${n}.jpg`, type: 'jpeg', quality: 86 }); console.log('SHOT', n); };

await page.goto('http://localhost:3002/', { waitUntil: 'networkidle0' });
await page.waitForSelector('#play-btn', { visible: true });
await sleep(800);
await page.click('#play-btn');
await sleep(1500);
// force outpost arrival immediately
await page.evaluate(async () => {
  const S = await import('/src/state.js');
  const g = window.__nightDust;
  const from = g.run.nodeIndex;
  const idx = (from + 1) % S.TOUR.length;
  g.run.destIndex = idx;
  g.run.legLength = g.getLegLengthFor(from, idx);
  g.run.distance = g.run.legStartDist + g.run.legLength - 0.1;
});
await page.waitForSelector('.route-modal', { visible: true, timeout: 20000 });
await shot('m2-route-map');
await page.waitForSelector('.outpost-modal, .modal', { visible: true, timeout: 15000 });
await sleep(300);
await shot('m2-outpost');
// garage tabs
await page.evaluate(() => document.querySelector('[data-action="garage"]')?.click());
await sleep(600);
await shot('m2-garage');
console.log('TABS', await page.evaluate(() => {
  const t = document.querySelector('.tabs');
  return { client: t.clientWidth, scroll: t.scrollWidth, labels: [...t.querySelectorAll('.tab')].map(e => e.textContent) };
}));
await page.evaluate(() => { const t = document.querySelector('.tabs'); t.scrollLeft = t.scrollWidth; });
await sleep(300);
await shot('m2-garage-tabs-scrolled');
await page.evaluate(() => document.querySelector('[data-tab="restore"]')?.click());
await sleep(400);
await shot('m2-garage-restore');
await page.evaluate(() => document.querySelector('[data-action="close-garage"]')?.click());
await sleep(300);
await page.evaluate(() => document.querySelector('[data-action="continue"]')?.click());
await sleep(800);

// boss intro
await page.evaluate(async () => {
  const S = await import('/src/state.js');
  const g = window.__nightDust;
  const idx = S.TOUR.findIndex((n) => n.type === 'boss');
  g.run.destIndex = idx;
  g.run.legLength = g.getLegLengthFor(g.run.nodeIndex, idx);
  g.run.distance = g.run.legStartDist + g.run.legLength - 0.1;
});
await page.waitForSelector('.boss-modal', { visible: true, timeout: 20000 });
await shot('m2-boss-intro');

// taming
await page.evaluate(async () => {
  const S = await import('/src/state.js');
  const g = window.__nightDust;
  g.ui.hideOverlay();
  g.state = 'overlay';
  const node = S.TOUR.find((n) => n.type === 'cosmic');
  const c = S.COMPANIONS[0];
  g.ui.showTaming(node, c);
});
await page.waitForSelector('.taming-modal', { visible: true, timeout: 10000 });
await sleep(500);
await shot('m2-taming');

// pause
await page.evaluate(() => { const g = window.__nightDust; g.ui.hideOverlay(); g.state = 'driving'; g.pauseRun(); });
await sleep(500);
await shot('m2-pause');

console.log('ERRORS', errors);
await browser.close();
