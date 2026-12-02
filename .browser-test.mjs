import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const CHROME = '/home/runner/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const OUT = '/home/runner/work/PlayGround/PlayGround/screenshots';
const errors = [];
const logs = [];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
  defaultViewport: { width: 1024, height: 768, deviceScaleFactor: 1 },
});

const page = await browser.newPage();
page.on('console', (m) => {
  logs.push(`${m.type()}: ${m.text()}`);
  if (m.type() === 'error') errors.push(m.text());
});
page.on('pageerror', (e) => errors.push(`PAGEERROR: ${e.message}`));

async function shot(name) {
  await page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 82 });
  console.log('SHOT', name);
}

async function state() {
  return page.evaluate(() => {
    const g = window.__nightDust;
    if (!g || !g.run) return { state: g?.state, run: null };
    return {
      state: g.state,
      dist: +g.run.distance.toFixed(1),
      leg: g.run.leg,
      lane: g.run.lane,
      x: +g.player.group.position.x.toFixed(2),
      z: +g.player.group.position.z.toFixed(1),
      y: +g.player.group.position.y.toFixed(2),
      armor: +g.run.armor.toFixed(1),
      speed: Math.round(g.run.speed),
      kills: g.run.kills,
      shots: g.projectiles?.length ?? null,
      traffic: g.traffic?.length ?? null,
      airborne: g.run.airborne,
      jumps: g.run.jumps,
      boss: g.boss ? { hp: g.boss.hp, alive: g.boss.alive } : null,
      overlay: !document.querySelector('#overlay')?.classList.contains('hidden'),
    };
  });
}

try {
  await page.goto('http://localhost:3002/', { waitUntil: 'networkidle0', timeout: 60000 });
  await page.waitForSelector('#play-btn', { visible: true, timeout: 30000 });
  await sleep(1500);
  await shot('v2-title');
  console.log('TITLE', JSON.stringify(await state()));

  await page.click('#play-btn');
  await sleep(2600);
  await shot('v2-play');
  console.log('PLAY', JSON.stringify(await state()));

  // steering
  await page.keyboard.press('ArrowLeft');
  await sleep(700);
  console.log('STEER_L', JSON.stringify(await state()));
  await page.keyboard.press('ArrowRight');
  await sleep(700);
  console.log('STEER_R', JSON.stringify(await state()));

  // firing
  await page.keyboard.down('Space');
  await sleep(1500);
  await shot('v2-combat');
  console.log('FIRE', JSON.stringify(await state()));
  await sleep(1800);
  await page.keyboard.up('Space');
  console.log('FIRE2', JSON.stringify(await state()));

  // ramp / jump
  await page.evaluate(() => {
    const g = window.__nightDust;
    const z = g.player.group.position.z;
    g.spawnRamp(z - 42, g.run.lane);
  });
  let jumped = false;
  for (let i = 0; i < 40; i++) {
    await sleep(100);
    const s = await page.evaluate(() => ({ air: window.__nightDust.run.airborne, jumps: window.__nightDust.run.jumps }));
    if (s.air) {
      jumped = true;
      await sleep(250);
      await shot('v2-airborne');
      console.log('AIR', JSON.stringify(await state()));
      break;
    }
  }
  if (!jumped) console.log('AIR_FAIL', JSON.stringify(await state()));
  await sleep(1800);

  // force outpost arrival: find next outpost after current node
  const outpostInfo = await page.evaluate(async () => {
    const S = await import('/src/state.js');
    const g = window.__nightDust;
    const from = g.run.nodeIndex;
    for (let i = 1; i <= S.TOUR.length; i++) {
      const idx = (from + i) % S.TOUR.length;
      if (S.TOUR[idx].type === 'outpost') {
        g.run.destIndex = idx;
        g.run.legLength = g.getLegLengthFor(from, idx);
        g.run.distance = g.run.legStartDist + g.run.legLength - 0.1;
        return { idx, name: S.TOUR[idx].name, leg: g.run.leg };
      }
    }
    return null;
  });
  console.log('OUTPOST_TARGET', JSON.stringify(outpostInfo));
  await sleep(2600);
  await shot('v2-route-map');
  await sleep(2300);
  await shot('v2-outpost');
  console.log('OUTPOST', JSON.stringify(await state()), await page.evaluate(() => document.querySelector('#overlay')?.innerText?.slice(0, 300)));

  // garage from outpost
  await page.evaluate(() => {
    const el = document.querySelector('[data-action="garage"]');
    if (el) el.click();
    else window.__nightDust.ui.renderGarage(true);
  });
  await sleep(700);
  await shot('v2-garage-assemble');
  await page.evaluate(() => document.querySelector('[data-tab="tune"]')?.click());
  await sleep(450);
  await shot('v2-garage-tune');
  await page.evaluate(() => document.querySelector('[data-tab="wraps"]')?.click());
  await sleep(450);
  await shot('v2-garage-wraps');
  await page.evaluate(() => document.querySelector('[data-tab="restore"]')?.click());
  await sleep(450);
  await shot('v2-garage-restore');
  await page.evaluate(() => document.querySelector('[data-tab="companions"]')?.click());
  await sleep(450);
  await shot('v2-garage-companions');
  await page.evaluate(() => document.querySelector('[data-action="close-garage"]')?.click());
  await sleep(500);

  // close outpost via continue
  const cont = await page.evaluate(() => {
    const els = [...document.querySelectorAll('[data-action]')].map((e) => e.dataset.action);
    const el = document.querySelector('[data-action="leave-shop"], [data-action="continue"], [data-action="close-shop"]');
    if (el) el.click();
    return els;
  });
  console.log('OUTPOST_ACTIONS', JSON.stringify(cont));
  await sleep(900);
  console.log('AFTER_OUTPOST', JSON.stringify(await state()));

  // boss intro
  const bossInfo = await page.evaluate(async () => {
    const S = await import('/src/state.js');
    const g = window.__nightDust;
    const idx = S.TOUR.findIndex((n) => n.type === 'boss');
    g.run.destIndex = idx;
    g.run.legLength = g.getLegLengthFor(g.run.nodeIndex, idx);
    g.run.distance = g.run.legStartDist + g.run.legLength - 0.1;
    return { idx, name: S.TOUR[idx].name, boss: S.TOUR[idx].boss?.name };
  });
  console.log('BOSS_TARGET', JSON.stringify(bossInfo));
  await sleep(5200);
  await shot('v2-boss-intro');
  console.log('BOSS_INTRO', JSON.stringify(await state()), await page.evaluate(() => document.querySelector('#overlay')?.innerText?.slice(0, 200)));

  await page.evaluate(() => document.querySelector('[data-action="boss-go"]')?.click());
  await sleep(2500);
  await shot('v2-boss-fight');
  console.log('BOSS_FIGHT', JSON.stringify(await state()));

  // shoot boss for a while
  await page.keyboard.down('Space');
  await sleep(3000);
  await page.keyboard.up('Space');
  await shot('v2-boss-combat');
  console.log('BOSS_COMBAT', JSON.stringify(await state()));

  // force defeat for rewards
  await page.evaluate(() => {
    const g = window.__nightDust;
    if (g.boss) g.boss.hp = 1;
  });
  await page.keyboard.down('Space');
  await sleep(1800);
  await page.keyboard.up('Space');
  await sleep(1400);
  await shot('v2-boss-rewards');
  console.log('BOSS_REWARD', JSON.stringify(await state()), await page.evaluate(() => document.querySelector('#overlay')?.innerText?.slice(0, 250)));

  // taming
  await page.evaluate(async () => {
    const S = await import('/src/state.js');
    const g = window.__nightDust;
    g.ui.hideOverlay();
    g.state = 'overlay';
    const node = S.TOUR.find((n) => n.type === 'secret') || S.TOUR[0];
    const companion = S.COMPANIONS?.[0] || { name: 'NEBULA MITE', rarity: 'RARE' };
    g.ui.showTaming(node, companion);
  });
  await sleep(900);
  await shot('v2-taming');
  console.log('TAMING', await page.evaluate(() => document.querySelector('#overlay')?.innerText?.slice(0, 300)));
  await page.evaluate(() => document.querySelector('#tame-btn')?.click());
  await sleep(600);
  await shot('v2-taming-result');

  // pause modal
  await page.evaluate(() => {
    const g = window.__nightDust;
    g.ui.hideOverlay();
    g.state = 'driving';
    g.pauseRun();
  });
  await sleep(600);
  await shot('v2-pause');

  console.log('ERRORS', JSON.stringify(errors));
  console.log('LOG_TAIL', JSON.stringify(logs.slice(-12)));
} catch (err) {
  console.error('TEST_FAIL', err);
  console.log('ERRORS', JSON.stringify(errors));
  try { await shot('v2-fail'); } catch {}
} finally {
  await browser.close();
}
