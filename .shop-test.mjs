import puppeteer from 'puppeteer-core';
const CHROME = '/home/runner/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const OUT = '/home/runner/work/PlayGround/PlayGround/screenshots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];
const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  defaultViewport: { width: 900, height: 700, deviceScaleFactor: 1 },
});
const page = await browser.newPage();
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const shot = async (n) => { await page.screenshot({ path: `${OUT}/${n}.jpg`, type: 'jpeg', quality: 86 }); console.log('SHOT', n); };

await page.goto('http://localhost:3002/', { waitUntil: 'networkidle0' });
await page.waitForSelector('#play-btn', { visible: true });
await sleep(700);
await page.click('#play-btn');
await sleep(1000);
await page.evaluate(async () => {
  const S = await import('/src/state.js');
  const g = window.__nightDust;
  const idx = (g.run.nodeIndex + 1) % S.TOUR.length;
  g.run.destIndex = idx;
  g.run.legLength = g.getLegLengthFor(g.run.nodeIndex, idx);
  g.run.distance = g.run.legStartDist + g.run.legLength - 0.1;
});
await page.waitForSelector('.shop-modal', { visible: true, timeout: 25000 });
await sleep(400);
console.log('OUTPOST_OPEN', await page.evaluate(() => ({ credits: window.__nightDust.save.credits, armor: window.__nightDust.run.armor })));

// set resources and rerender
await page.evaluate(() => {
  const g = window.__nightDust;
  g.save.credits = 5000;
  g.run.armor = 40;
  g.ui.renderOutpost();
});
await sleep(400);
await page.evaluate(() => document.querySelector('[data-action="repair"]')?.click());
await sleep(400);
console.log('REPAIR', await page.evaluate(() => ({ credits: window.__nightDust.save.credits, armor: window.__nightDust.run.armor })));

const beforeBp = await page.evaluate(() => Object.values(window.__nightDust.save.blueprints).reduce((a, b) => a + b, 0));
await page.evaluate(() => document.querySelector('[data-action="crate"]')?.click());
await sleep(500);
console.log('CRATE', await page.evaluate((b) => {
  const g = window.__nightDust;
  return { credits: g.save.credits, bpBefore: b, bpAfter: Object.values(g.save.blueprints).reduce((a, c) => a + c, 0), batteries: g.save.batteries, reveal: g.ui.lastReveal, cards: document.querySelectorAll('.bp-card').length };
}, beforeBp));
await shot('v3-crate-reveal');

await page.evaluate(() => document.querySelector('[data-action="pack"]')?.click());
await sleep(500);
console.log('PACK', await page.evaluate(() => {
  const g = window.__nightDust;
  return { credits: g.save.credits, bp: Object.values(g.save.blueprints).reduce((a, c) => a + c, 0), reveal: g.ui.lastReveal.length, cards: document.querySelectorAll('.bp-card').length };
}));
await shot('v3-pack-reveal');

// garage
await page.evaluate(() => document.querySelector('[data-action="garage"]')?.click());
await sleep(600);
// ensure blueprints for assemble
await page.evaluate(() => {
  const g = window.__nightDust;
  g.save.blueprints = { 'engine:rare:1': 5, 'plating:common:1': 5, 'turret:epic:1': 5 };
  g.ui.renderGarage(true);
});
await sleep(500);
const assembledBefore = await page.evaluate(() => Object.values(window.__nightDust.save.assembled).reduce((a, b) => a + b, 0));
await page.evaluate(() => document.querySelector('[data-action="assemble"]')?.click());
await sleep(500);
console.log('ASSEMBLE', await page.evaluate((b) => {
  const g = window.__nightDust;
  return { before: b, after: Object.values(g.save.assembled).reduce((a, c) => a + c, 0), bp: Object.values(g.save.blueprints).reduce((a, c) => a + c, 0), pace: +g.stats.cruise.toFixed(1) };
}, assembledBefore));
await shot('v3-garage-assembled');

await page.evaluate(() => document.querySelector('[data-tab="tune"]')?.click());
await sleep(400);
const creditsBeforeTune = await page.evaluate(() => window.__nightDust.save.credits);
await page.evaluate(() => document.querySelector('[data-action="tune"][data-stat="pace"]')?.click());
await sleep(500);
console.log('TUNE', await page.evaluate((c) => {
  const g = window.__nightDust;
  return { creditsBefore: c, creditsAfter: g.save.credits, paceLevel: g.save.upgrades.pace, pace: +g.stats.cruise.toFixed(1) };
}, creditsBeforeTune));

await page.evaluate(() => document.querySelector('[data-tab="wraps"]')?.click());
await sleep(400);
const wrapsBefore = await page.evaluate(() => window.__nightDust.save.wraps.slice());
await page.evaluate(() => document.querySelector('[data-action="buy-wrap"]')?.click());
await sleep(500);
console.log('WRAP', await page.evaluate((b) => {
  const g = window.__nightDust;
  return { before: b, after: g.save.wraps, active: g.save.activeWrap, credits: g.save.credits };
}, wrapsBefore));
await shot('v3-garage-wraps-bought');

await page.evaluate(() => {
  const g = window.__nightDust;
  g.save.batteries = 25;
  g.ui.renderGarage(true);
  document.querySelector('[data-tab="restore"]')?.click();
});
await sleep(500);
await shot('v3-garage-restore-ready');
await page.evaluate(() => document.querySelector('[data-action="restore"]')?.click());
await sleep(600);
console.log('RESTORE', await page.evaluate(() => {
  const g = window.__nightDust;
  return { restored: g.save.bossRestored, batteries: g.save.batteries, armor: g.stats.maxArmor, pace: +g.stats.cruise.toFixed(1), firepower: +g.stats.damage.toFixed(1), wrap: g.save.activeWrap, wraps: g.save.wraps };
}));
await shot('v3-garage-restored');

await page.evaluate(() => document.querySelector('[data-tab="companions"]')?.click());
await sleep(400);
await page.evaluate(() => {
  const g = window.__nightDust;
  g.tameCompanion({ id: 'moth', name: 'DUST MOTH', rarity: 'COMMON', bonus: { armor: 4 } });
  g.ui.renderGarage(true);
  document.querySelector('[data-tab="companions"]')?.click();
});
await sleep(500);
console.log('COMPANION', await page.evaluate(() => ({ companions: window.__nightDust.save.companions, armor: window.__nightDust.stats.maxArmor })));
await shot('v3-garage-companion');

// persistence check
const saveRaw = await page.evaluate(() => localStorage.getItem('nightdust.asphalt.v2'));
console.log('SAVE_OK', !!saveRaw, saveRaw ? saveRaw.length : 0);
console.log('ERRORS', errors);
await browser.close();
