import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const CHROME = '/home/runner/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const OUT = '/home/runner/work/PlayGround/PlayGround/screenshots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];
const failures = [];

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(`PAGEERROR: ${e.message}`));
page.on('response', (r) => { if (r.status() >= 400) failures.push(`${r.status()} ${r.url()}`); });

async function shot(name) {
  await page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 84 });
  console.log('SHOT', name);
}
async function waitFor(sel, timeout = 20000) {
  await page.waitForSelector(sel, { visible: true, timeout });
}
async function st() {
  return page.evaluate(() => {
    const g = window.__nightDust;
    return {
      state: g.state,
      dist: g.run ? +g.run.distance.toFixed(1) : null,
      leg: g.run?.leg,
      lane: g.run?.lane,
      armor: g.run ? +g.run.armor.toFixed(1) : null,
      speed: g.run ? Math.round(g.run.speed) : null,
      jumps: g.run?.jumps,
      air: g.run?.airborne,
      bossHp: g.boss?.hp,
      overlay: !document.querySelector('#overlay').classList.contains('hidden'),
    };
  });
}

try {
  await page.goto('http://localhost:3002/', { waitUntil: 'networkidle0', timeout: 60000 });
  await waitFor('#play-btn');
  await sleep(1200);
  await shot('m-title');
  console.log('TITLE', JSON.stringify(await st()));

  await page.tap('#play-btn');
  await sleep(2600);
  await shot('m-play');
  console.log('PLAY', JSON.stringify(await st()));

  await page.tap('#lane-left');
  await sleep(700);
  console.log('TAP_LEFT', JSON.stringify(await st()));
  await page.tap('#lane-right');
  await sleep(700);
  console.log('TAP_RIGHT', JSON.stringify(await st()));

  // hold fire via pointer events
  const fire = await page.$('#fire-btn');
  const box = await fire.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await sleep(1800);
  await shot('m-combat');
  console.log('FIRE', JSON.stringify(await st()), await page.evaluate(() => window.__nightDust.bolts.length));
  await page.mouse.up();

  // ramp
  await page.evaluate(() => {
    const g = window.__nightDust;
    g.autoSteer = false;
    g.spawnRamp(g.player.group.position.z - 2, g.run.lane);
  });
  let air = false;
  for (let i = 0; i < 90; i++) {
    await sleep(150);
    const s = await page.evaluate(() => ({ air: window.__nightDust.run.airborne, jumps: window.__nightDust.run.jumps }));
    if (s.air) {
      air = true;
      await sleep(250);
      await shot('m-airborne');
      console.log('AIR', JSON.stringify(await st()));
      break;
    }
  }
  console.log('AIR_SEEN', air);
  await sleep(2000);

  // route map, poll modal
  const target = await page.evaluate(async () => {
    const S = await import('/src/state.js');
    const g = window.__nightDust;
    const from = g.run.nodeIndex;
    for (let i = 1; i <= S.TOUR.length; i++) {
      const idx = (from + i) % S.TOUR.length;
      if (S.TOUR[idx].type === 'outpost') {
        g.run.destIndex = idx;
        g.run.legLength = g.getLegLengthFor(from, idx);
        g.run.distance = g.run.legStartDist + g.run.legLength - 0.1;
        return { idx, name: S.TOUR[idx].name };
      }
    }
    return null;
  });
  console.log('OUTPOST_TARGET', JSON.stringify(target));
  await waitFor('.route-modal', 15000);
  await sleep(500);
  await shot('m-route-map');
  await waitFor('.outpost-modal, .modal', 15000);
  await sleep(600);
  await shot('m-outpost');
  console.log('OUTPOST', JSON.stringify(await st()));

  await page.evaluate(() => document.querySelector('[data-action="garage"]')?.click());
  await sleep(800);
  await shot('m-garage');
  await page.evaluate(() => document.querySelector('[data-tab="tune"]')?.click());
  await sleep(500);
  await shot('m-garage-tune');
  await page.evaluate(() => document.querySelector('[data-action="close-garage"]')?.click());
  await sleep(500);
  await page.evaluate(() => document.querySelector('[data-action="continue"]')?.click());
  await sleep(1200);
  console.log('AFTER_OUTPOST', JSON.stringify(await st()));

  // boss
  const bossTarget = await page.evaluate(async () => {
    const S = await import('/src/state.js');
    const g = window.__nightDust;
    const idx = S.TOUR.findIndex((n) => n.type === 'boss');
    g.run.destIndex = idx;
    g.run.legLength = g.getLegLengthFor(g.run.nodeIndex, idx);
    g.run.distance = g.run.legStartDist + g.run.legLength - 0.1;
    return { idx, name: S.TOUR[idx].name };
  });
  console.log('BOSS_TARGET', JSON.stringify(bossTarget));
  await waitFor('.boss-modal', 15000);
  await sleep(500);
  await shot('m-boss-intro');
  await page.evaluate(() => document.querySelector('[data-action="boss-go"]')?.click());
  await sleep(2500);
  await shot('m-boss-fight');
  console.log('BOSS_FIGHT', JSON.stringify(await st()));

  // direct defeat to test rewards
  await page.evaluate(() => {
    const g = window.__nightDust;
    if (g.boss) g.boss.hp = 1;
  });
  await page.evaluate(() => { window.__nightDust.bossDefeated(); });
  await waitFor('.reward-modal', 15000);
  await sleep(700);
  await shot('m-boss-rewards');
  console.log('REWARDS', await page.evaluate(() => document.querySelector('#overlay')?.innerText?.slice(0, 240)));

  // taming
  await page.evaluate(async () => {
    const S = await import('/src/state.js');
    const g = window.__nightDust;
    g.ui.hideOverlay();
    g.state = 'overlay';
    const node = S.TOUR.find((n) => n.type === 'cosmic');
    const companion = S.COMPANIONS[Math.floor(Math.random() * S.COMPANIONS.length)];
    g.ui.showTaming(node, companion);
  });
  await waitFor('.taming-modal', 8000);
  await sleep(800);
  await shot('m-taming');
  console.log('TAMING', await page.evaluate(() => document.querySelector('#overlay')?.innerText?.slice(0, 200)));
  await page.evaluate(() => document.querySelector('#tame-btn')?.click());
  await sleep(700);
  await shot('m-taming-result');

  console.log('ERRORS', JSON.stringify(errors));
  console.log('FAILURES', JSON.stringify(failures));
} catch (err) {
  console.error('TEST_FAIL', err);
  console.log('ERRORS', JSON.stringify(errors));
  console.log('FAILURES', JSON.stringify(failures));
  try { await shot('m-fail'); } catch {}
} finally {
  await browser.close();
}
