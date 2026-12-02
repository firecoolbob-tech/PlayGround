import puppeteer from 'puppeteer-core';

const CHROME = '/home/runner/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  defaultViewport: { width: 1024, height: 768, deviceScaleFactor: 1 },
});
const page = await browser.newPage();
const failures = [];
page.on('response', (r) => { if (r.status() >= 400) failures.push(`${r.status()} ${r.url()}`); });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto('http://localhost:3002/', { waitUntil: 'networkidle0' });
await page.waitForSelector('#play-btn', { visible: true });
await sleep(1200);
await page.click('#play-btn');
await sleep(1800);

// pause auto steer via Q
await page.keyboard.press('KeyQ');
await sleep(300);
console.log('AUTO', await page.evaluate(() => ({ auto: window.__nightDust.autoSteer, lane: window.__nightDust.run.lane })));

// spawn ramp 60 ahead, then monitor
await page.evaluate(() => {
  const g = window.__nightDust;
  g.spawnRamp(g.player.group.position.z - 60, g.run.lane);
  window.__ramp = g.ramps[g.ramps.length - 1];
});
console.log('RAMP_SPAWN', await page.evaluate(() => ({ lane: window.__nightDust.run.lane, ramp: window.__ramp && { zStart: window.__ramp.zStart, zEnd: window.__ramp.zEnd, lane: window.__ramp.lane, used: window.__ramp.used } })));
for (let i = 0; i < 30; i++) {
  await sleep(150);
  const s = await page.evaluate(() => {
    const g = window.__nightDust;
    return { z: +g.player.group.position.z.toFixed(1), lane: g.run.lane, used: window.__ramp?.used, air: g.run.airborne, jumps: g.run.jumps, ramps: g.ramps.length };
  });
  if (i % 5 === 0 || s.air) console.log('RAMP_TICK', i, JSON.stringify(s));
  if (s.air) { await page.screenshot({ path: '/home/runner/work/PlayGround/PlayGround/screenshots/dbg-air.jpg', type: 'jpeg' }); break; }
}

// reload for boss test
await page.reload({ waitUntil: 'networkidle0' });
await page.waitForSelector('#play-btn', { visible: true });
await sleep(800);
await page.click('#play-btn');
await sleep(1000);
const bossInfo = await page.evaluate(async () => {
  const S = await import('/src/state.js');
  const g = window.__nightDust;
  const idx = S.TOUR.findIndex((n) => n.type === 'boss');
  g.run.destIndex = idx;
  g.run.legLength = g.getLegLengthFor(g.run.nodeIndex, idx);
  g.run.distance = g.run.legStartDist + g.run.legLength - 0.1;
  return { idx, node: S.TOUR[idx].name };
});
console.log('BOSS_INFO', bossInfo);
await sleep(5200);
await page.evaluate(() => document.querySelector('[data-action="boss-go"]')?.click());
await sleep(1200);
console.log('BOSS_POS', await page.evaluate(() => {
  const g = window.__nightDust;
  const b = g.boss;
  if (!b) return null;
  const cam = g.camera;
  const v = b.group.position.clone();
  v.project(cam);
  return {
    player: g.player.group.position.toArray().map(n => +n.toFixed(1)),
    boss: b.group.position.toArray().map(n => +n.toFixed(1)),
    gap: +(g.player.group.position.z - b.z).toFixed(1),
    cam: cam.position.toArray().map(n => +n.toFixed(1)),
    ndc: v.toArray().map(n => +n.toFixed(2)),
    visible: b.group.visible,
    childCount: b.group.children.length,
    fogNear: g.scene.fog?.near, fogFar: g.scene.fog?.far,
    speed: b.speed,
  };
}));
await page.screenshot({ path: '/home/runner/work/PlayGround/PlayGround/screenshots/dbg-boss.jpg', type: 'jpeg' });

// align player with boss lane and shoot
await page.evaluate(() => {
  const g = window.__nightDust;
  g.run.lane = Math.round(g.boss.lane);
  g.autoSteer = false;
});
await page.keyboard.down('Space');
for (let i = 0; i < 12; i++) {
  await sleep(500);
  console.log('BOSS_FIRE', i, await page.evaluate(() => {
    const g = window.__nightDust;
    return { hp: g.boss?.hp, armor: +g.run.armor.toFixed(0), bolts: g.bolts.length, eShots: g.enemyShots.length, rockets: g.rockets.length, x: +g.player.group.position.x.toFixed(2), bx: +g.boss?.x.toFixed(2), gap: +(g.player.group.position.z - g.boss.z).toFixed(0) };
  }));
  if (i === 5) await page.screenshot({ path: '/home/runner/work/PlayGround/PlayGround/screenshots/dbg-boss-fire.jpg', type: 'jpeg' });
}
await page.keyboard.up('Space');

console.log('FAILURES', failures);
await browser.close();
