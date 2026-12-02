import puppeteer from 'puppeteer-core';
const CHROME = '/home/runner/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  defaultViewport: { width: 800, height: 600, deviceScaleFactor: 1 },
});
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto('http://localhost:3002/', { waitUntil: 'networkidle0' });
await page.waitForSelector('#play-btn', { visible: true });
await sleep(1000);
await page.click('#play-btn');
await sleep(2500);
await page.evaluate(() => { window.__nightDust.autoSteer = false; });

// close ramp
await page.evaluate(() => {
  const g = window.__nightDust;
  g.spawnRamp(g.player.group.position.z - 2, g.run.lane);
});
let airSeen = false;
for (let i = 0; i < 80; i++) {
  await sleep(150);
  const s = await page.evaluate(() => {
    const g = window.__nightDust;
    return { z: +g.player.group.position.z.toFixed(1), y: +g.player.group.position.y.toFixed(2), lane: g.run.lane, air: g.run.airborne, jumps: g.run.jumps, t: +g.run.airTime.toFixed(2) };
  });
  if (i % 10 === 0) console.log('TICK', i, JSON.stringify(s));
  if (s.air) {
    airSeen = true;
    await sleep(300);
    await page.screenshot({ path: '/home/runner/work/PlayGround/PlayGround/screenshots/v2-airborne2.jpg', type: 'jpeg' });
    console.log('AIR', JSON.stringify(await page.evaluate(() => {
      const g = window.__nightDust;
      return { z: +g.player.group.position.z.toFixed(1), y: +g.player.group.position.y.toFixed(2), air: g.run.airborne, jumps: g.run.jumps, t: +g.run.airTime.toFixed(2), vy: +g.run.vy.toFixed(1), airHud: !document.querySelector('#air-hud').classList.contains('hidden') };
    })));
    break;
  }
}
console.log('AIR_SEEN', airSeen);
// wait for landing
for (let i = 0; i < 40; i++) {
  await sleep(200);
  const air = await page.evaluate(() => window.__nightDust.run.airborne);
  if (!air) { console.log('LANDED', await page.evaluate(() => ({ y: +window.__nightDust.player.group.position.y.toFixed(2), susp: +window.__nightDust.susp.toFixed(2) }))); break; }
}

// collision: put a rival right on player
const before = await page.evaluate(() => window.__nightDust.run.armor);
await page.evaluate(() => {
  const g = window.__nightDust;
  const car = g.traffic.find((c) => c.alive) || g.spawnRival('sedan', g.run.lane, g.player.group.position.z - 6);
  car.lane = g.run.lane; car.targetLane = g.run.lane; car.x = g.player.group.position.x; car.z = g.player.group.position.z - 3;
  window.__hitCar = car;
});
await sleep(1800);
console.log('COLLISION', await page.evaluate((b) => {
  const g = window.__nightDust;
  return { before: b, armor: +g.run.armor.toFixed(1), carHp: window.__hitCar.hp, ramCd: window.__hitCar.ramCd, speed: +g.run.speed.toFixed(1) };
}, before));

// direct damage + wreck
await page.evaluate(() => window.__nightDust.damagePlayer(200, 'TEST'));
await sleep(1200);
console.log('WRECK', await page.evaluate(() => ({ state: window.__nightDust.state, overlay: document.querySelector('#overlay')?.innerText?.slice(0, 120) })));
await page.screenshot({ path: '/home/runner/work/PlayGround/PlayGround/screenshots/v2-gameover.jpg', type: 'jpeg' });

// retry
await page.evaluate(() => document.querySelector('[data-action="retry"]')?.click());
await sleep(2000);
console.log('RETRY', await page.evaluate(() => ({ state: window.__nightDust.state, armor: window.__nightDust.run?.armor, dist: +window.__nightDust.run?.distance.toFixed(1) })));

await browser.close();
