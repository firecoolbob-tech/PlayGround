import puppeteer from 'puppeteer-core';
const CHROME = '/home/runner/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const OUT = '/home/runner/work/PlayGround/PlayGround/screenshots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];
const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  defaultViewport: { width: 800, height: 600, deviceScaleFactor: 1 },
});
const page = await browser.newPage();
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const shot = async (n) => { await page.screenshot({ path: `${OUT}/${n}.jpg`, type: 'jpeg', quality: 86 }); console.log('SHOT', n); };

await page.goto('http://localhost:3002/', { waitUntil: 'networkidle0' });
await page.waitForSelector('#play-btn', { visible: true });
await sleep(800);
await page.click('#play-btn');
await sleep(1200);
await page.evaluate(async () => {
  const S = await import('/src/state.js');
  const g = window.__nightDust;
  const idx = S.TOUR.findIndex((n) => n.type === 'boss');
  g.run.destIndex = idx;
  g.run.legLength = g.getLegLengthFor(g.run.nodeIndex, idx);
  g.run.distance = g.run.legStartDist + g.run.legLength - 0.1;
});
await page.waitForSelector('.boss-modal', { visible: true, timeout: 20000 });
await page.evaluate(() => document.querySelector('[data-action="boss-go"]')?.click());
await sleep(1800);
console.log('BOSS', await page.evaluate(() => {
  const g = window.__nightDust;
  const b = g.boss;
  const v = b.group.position.clone().project(g.camera);
  return {
    gap: +(g.player.group.position.z - b.z).toFixed(1),
    boss: b.group.position.toArray().map(n => +n.toFixed(1)),
    ndc: v.toArray().map(n => +n.toFixed(2)),
    scale: b.group.scale.x,
    w: b.obj.width, l: b.obj.length, hp: b.hp,
  };
}));
await shot('v3-boss-fight');
// align and fire
await page.evaluate(() => {
  const g = window.__nightDust;
  g.autoSteer = false;
  g.run.lane = Math.round(g.boss.lane);
});
await page.keyboard.down('Space');
let armorDropped = false;
for (let i = 0; i < 30; i++) {
  await sleep(500);
  const s = await page.evaluate(() => {
    const g = window.__nightDust;
    return { hp: +(g.boss?.hp ?? -1).toFixed(1), armor: +g.run.armor.toFixed(1), gap: +(g.player.group.position.z - (g.boss?.z ?? 0)).toFixed(0), shots: g.enemyShots.length, rockets: g.rockets.length, bolts: g.bolts.length, state: g.state };
  });
  if (i % 3 === 0) console.log('FIGHT', i, JSON.stringify(s));
  if (s.armor < 100) armorDropped = true;
  if (s.state === 'overlay') { console.log('BOSS_DOWN', i, JSON.stringify(s)); break; }
}
await page.keyboard.up('Space');
console.log('ARMOR_DROPPED', armorDropped);
await shot('v3-boss-combat');
console.log('STATE', await page.evaluate(() => ({ state: window.__nightDust.state, overlay: document.querySelector('#overlay')?.innerText?.slice(0, 160), hp: window.__nightDust.boss?.hp })));

// force kill if still alive
if (await page.evaluate(() => window.__nightDust.state === 'boss')) {
  await page.evaluate(() => { const g = window.__nightDust; if (g.boss) g.boss.hp = 0.1; });
  await page.keyboard.down('Space');
  await sleep(4000);
  await page.keyboard.up('Space');
}
await sleep(2000);
console.log('AFTER', await page.evaluate(() => ({ state: window.__nightDust.state, overlay: document.querySelector('#overlay')?.innerText?.slice(0, 200) })));
await shot('v3-boss-rewards');

console.log('ERRORS', errors);
await browser.close();
