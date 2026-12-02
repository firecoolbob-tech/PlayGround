import {
  TOUR,
  PART_DEFS,
  RARITIES,
  WRAPS,
  COMPANIONS,
  blueprintInfo,
  blueprintCount,
  assembledCount,
  tuneCost,
  repairCost,
  assembleCost,
  formatKm,
  nodeTypeLabel,
  derived,
} from './state.js';
import { WEATHER, weatherForLeg } from './weather.js';

const MAP_POINTS = [
  [118, 372],
  [238, 274],
  [392, 314],
  [506, 188],
  [664, 222],
  [782, 104],
  [762, 318],
  [576, 410],
];

const esc = (value) => String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

function catmullRomClosed(points) {
  const n = points.length;
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 0; i < n; i += 1) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2[0]} ${p2[1]}`;
  }
  return `${d} Z`;
}

export class UI {
  constructor(game) {
    this.game = game;
    this.$ = (sel) => document.querySelector(sel);
    this.title = this.$('#title');
    this.hud = this.$('#hud');
    this.overlay = this.$('#overlay');
    this.toasts = this.$('#toasts');
    this.loading = this.$('#loading');

    this.shopNode = null;
    this.shopLeg = 0;
    this.shopResolve = null;
    this.lastReveal = [];
    this.pauseResolve = null;
    this.pauseContext = null;
    this.routeRaf = 0;
    this.tameRaf = 0;
    this.garageReturn = null;
    this.activeTab = 'assemble';
    this.soundLabel = null;

    this.bindControls();
  }

  bindControls() {
    this.$('#play-btn').addEventListener('click', () => {
      this.game.audio.init();
      this.game.startRun();
    });
    this.$('#title-sound').addEventListener('click', () => {
      this.game.toggleSound();
      this.updateSoundLabel();
    });
    this.$('#pause-btn').addEventListener('click', () => this.game.togglePause());
    this.$('#lane-left').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.game.steer(-1);
    });
    this.$('#lane-right').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.game.steer(1);
    });
    this.$('#auto-btn').addEventListener('click', () => this.game.toggleAuto());

    const fire = this.$('#fire-btn');
    const start = (e) => {
      e.preventDefault();
      this.game.setFiring(true);
      fire.classList.add('held');
    };
    const stop = (e) => {
      if (e) e.preventDefault();
      this.game.setFiring(false);
      fire.classList.remove('held');
    };
    fire.addEventListener('pointerdown', start);
    fire.addEventListener('pointerup', stop);
    fire.addEventListener('pointercancel', stop);
    fire.addEventListener('pointerleave', (e) => {
      if (e.buttons) stop(e);
    });
    fire.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  updateSoundLabel() {
    const label = this.game.save.muted ? 'SOUND OFF' : 'SOUND ON';
    const btn = this.$('#title-sound');
    if (btn) btn.textContent = label;
  }

  showLoading(show) {
    if (!this.loading) return;
    this.loading.classList.toggle('done', !show);
    if (!show) setTimeout(() => this.loading.classList.add('hidden'), 600);
  }

  showTitle() {
    const save = this.game.save;
    this.title.classList.remove('hidden');
    this.hud.classList.add('hidden');
    this.hideOverlay();
    this.$('#best-dist').textContent = formatKm(save.bestDistance || 0);
    this.$('#bp-count').textContent = String(blueprintCount(save));
    this.$('#bat-count').textContent = save.bossRestored ? 'RESTORED' : `${save.batteries} / 25`;
    this.updateSoundLabel();
  }

  hideTitle() {
    this.title.classList.add('hidden');
  }

  showHUD() {
    this.hud.classList.remove('hidden');
  }

  hideHUD() {
    this.hud.classList.add('hidden');
  }

  updateHUD(run, stats, dest) {
    if (!run) return;
    const armor = Math.max(0, Math.ceil(run.armor));
    const maxArmor = stats.maxArmor;
    this.$('#armor-val').textContent = String(armor);
    this.$('#armor-max').textContent = `/${maxArmor}`;
    const fill = this.$('#armor-fill');
    fill.style.width = `${Math.max(0, Math.min(100, (armor / maxArmor) * 100))}%`;
    fill.style.background =
      armor / maxArmor < 0.3
        ? 'linear-gradient(90deg, #ff2138, #ff6b3d)'
        : 'linear-gradient(90deg, var(--hot), var(--amber))';
    this.$('#credits').textContent = String(Math.floor(this.game.save.credits));
    this.$('#speed').textContent = String(Math.round(run.speed * 3.6));
    this.$('#traffic-count').textContent = String(this.game.traffic.filter((c) => c.alive).length || 25);
    this.$('#loop-count').textContent = `LOOP ${String((this.game.save.loops || 0) + 1).padStart(2, '0')}`;
    this.$('#leg-no').textContent = `LEG ${String(run.leg).padStart(2, '0')}`;
    this.$('#stage-name').textContent = dest?.stage || 'ASPHALT';
    this.setWeather(this.game.weather?.key || weatherForLeg(run.leg));
    if (dest) {
      this.$('#dest-name').textContent = dest.name;
      this.$('#dest-type').textContent = nodeTypeLabel(dest.type);
      this.$('#dest-type').style.color = dest.accent;
      this.$('#dest-type').style.borderColor = `${dest.accent}66`;
    }
    const total = Math.max(1, run.legLength || 1);
    const done = Math.max(0, Math.min(1, (run.distance - run.legStartDist) / total));
    this.$('#leg-fill').style.width = `${done * 100}%`;
    this.$('#leg-remain').textContent = formatKm(Math.max(0, total - (run.distance - run.legStartDist)));
    const autoBtn = this.$('#auto-btn');
    autoBtn.classList.toggle('is-auto', this.game.autoSteer);
    autoBtn.querySelector('.auto-state').textContent = this.game.autoSteer ? 'AUTO' : 'MANUAL';
    autoBtn.querySelector('.auto-sub').textContent = this.game.autoSteer ? 'STEER ASSIST' : 'TAP LANES';
    this.$('#speed-wash').classList.toggle('on', run.speed > 50);
  }

  setAir(active, time = 0) {
    const el = this.$('#air-hud');
    el.classList.toggle('hidden', !active);
    if (active) this.$('#air-time').textContent = `${time.toFixed(1)}s`;
  }

  setWeather(key) {
    if (this.weatherKey === key) return;
    const preset = WEATHER[key] || WEATHER.night;
    this.weatherKey = key;
    const el = this.$('#weather-tag');
    if (el) {
      el.textContent = preset.label;
      el.style.color = preset.accent;
      el.title = preset.hint;
    }
  }

  setBoss(boss) {
    const el = this.$('#boss-hud');
    if (!boss) {
      el.classList.add('hidden');
      return;
    }
    el.classList.remove('hidden');
    this.$('#boss-name').textContent = boss.name;
    this.$('#boss-fill').style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
  }

  toast(text, kind = 'info') {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = text;
    this.toasts.appendChild(el);
    while (this.toasts.children.length > 3) this.toasts.firstChild.remove();
    setTimeout(() => el.remove(), 2400);
  }

  hideOverlay() {
    cancelAnimationFrame(this.routeRaf);
    cancelAnimationFrame(this.tameRaf);
    this.overlay.classList.add('hidden');
    this.overlay.innerHTML = '';
  }

  showModal(html, className = '') {
    this.overlay.innerHTML = `<div class="modal ${className}"><div class="modal-inner">${html}</div></div>`;
    this.overlay.classList.remove('hidden');
    return this.overlay.querySelector('.modal');
  }

  bindActions(root = this.overlay) {
    root.querySelectorAll('[data-action]').forEach((el) => {
      el.addEventListener('click', () => {
        const action = el.dataset.action;
        if (action === 'garage') {
          this.game.audio.ui();
          this.renderGarage(true);
        } else if (action === 'close-garage') {
          this.game.audio.ui();
          this.closeGarage();
        } else if (action === 'tab') {
          this.activeTab = el.dataset.tab;
          this.game.audio.ui();
          this.renderGarage(this.garageReturn);
        } else if (action === 'assemble') {
          const res = this.game.assemble(el.dataset.key);
          this.toast(res.message, res.ok ? 'good' : 'danger');
          if (res.ok) this.game.audio.pickup();
          else this.game.audio.deny();
          this.renderGarage(this.garageReturn);
        } else if (action === 'tune') {
          const res = this.game.tune(el.dataset.stat);
          this.toast(res.message, res.ok ? 'good' : 'danger');
          if (res.ok) this.game.audio.ui();
          else this.game.audio.deny();
          this.renderGarage(this.garageReturn);
        } else if (action === 'wrap') {
          const res = this.game.equipWrap(el.dataset.id);
          this.toast(res.message, res.ok ? 'good' : 'danger');
          this.renderGarage(this.garageReturn);
        } else if (action === 'buy-wrap') {
          const res = this.game.buyWrap(el.dataset.id);
          this.toast(res.message, res.ok ? 'good' : 'danger');
          if (res.ok) this.game.audio.pickup();
          this.renderGarage(this.garageReturn);
        } else if (action === 'restore') {
          const res = this.game.restoreBoss();
          this.toast(res.message, res.ok ? 'gold' : 'danger');
          if (res.ok) this.game.audio.tame();
          this.renderGarage(this.garageReturn);
        } else if (action === 'repair') {
          const res = this.game.buyRepair();
          this.lastReveal = res.reveal || [];
          this.toast(res.message, res.ok ? 'good' : 'danger');
          if (res.ok) this.game.audio.pickup();
          this.renderOutpost();
        } else if (action === 'crate') {
          const res = this.game.buyCrate();
          this.lastReveal = res.reveal || [];
          this.toast(res.message, res.ok ? 'gold' : 'danger');
          if (res.ok) this.game.audio.pickup();
          this.renderOutpost();
        } else if (action === 'pack') {
          const res = this.game.buyPack();
          this.lastReveal = res.reveal || [];
          this.toast(res.message, res.ok ? 'gold' : 'danger');
          if (res.ok) this.game.audio.pickup();
          this.renderOutpost();
        } else if (action === 'continue') {
          this.game.audio.ui();
          this.resolveShop();
        } else if (action === 'resume') {
          this.game.audio.ui();
          this.resolvePause('resume');
        } else if (action === 'abandon') {
          this.game.audio.ui();
          this.resolvePause('abandon');
        } else if (action === 'to-title') {
          this.game.audio.ui();
          this.resolvePause('title');
        } else if (action === 'retry') {
          this.game.audio.ui();
          this.resolveGameOver('retry');
        } else if (action === 'title') {
          this.game.audio.ui();
          this.resolveGameOver('title');
        } else if (action === 'boss-go') {
          this.game.audio.ui();
          this.resolveBoss();
        } else if (action === 'reward-go') {
          this.game.audio.ui();
          this.resolveRewards();
        } else if (action === 'sound') {
          this.game.toggleSound();
          this.renderPause();
        }
      });
    });
  }

  /* ---------------- route map ---------------- */

  showRouteMap(fromIndex, toIndex, legNo, duration = 2000) {
    return new Promise((resolve) => {
      const from = TOUR[fromIndex];
      const to = TOUR[toIndex];
      const path = catmullRomClosed(MAP_POINTS);
      const nodeMarkup = MAP_POINTS.map(([x, y], i) => {
        const node = TOUR[i];
        let cls = 'map-node';
        if (i === fromIndex) cls += ' current';
        if (i === toIndex) cls += ' dest';
        const labelY = i === 0 ? y + 22 : y - 14;
        return `<g class="${cls}"><circle class="node-dot" cx="${x}" cy="${y}" r="${i === toIndex ? 7 : 4.5}"></circle><text x="${x}" y="${labelY}">${esc(node.name.split(' ')[0])}</text></g>`;
      }).join('');

      this.showModal(
        `<div class="route-grid">
          <div class="route-info">
            <div class="leg-huge">LEG ${String(legNo).padStart(2, '0')}</div>
            <h3>${esc(to.name)}</h3>
            <div class="route-stage"><span class="swatch" style="color:${to.accent}"></span>${esc(to.stage)} · ${esc(nodeTypeLabel(to.type))}</div>
            <div class="route-weather"><span>WEATHER</span><b style="color:${WEATHER[weatherForLeg(legNo)].accent}">${esc(WEATHER[weatherForLeg(legNo)].label)}</b><em>${esc(WEATHER[weatherForLeg(legNo)].hint)}</em></div>
            <p class="route-desc">${esc(to.blurb)}</p>
            <div class="route-progress">
              <div class="route-status"><span id="route-status">ROLLING OUT</span><b id="route-dist">0.0 KM</b></div>
              <div class="bar"><i id="route-fill"></i></div>
            </div>
          </div>
          <div class="route-map-wrap">
            <div class="map-badge"><span>TOUR LOOP</span><b>${String(fromIndex + 1).padStart(2, '0')} → ${String(toIndex + 1).padStart(2, '0')}</b></div>
            <svg id="route-svg" viewBox="0 0 900 520" preserveAspectRatio="xMidYMid meet">
              <defs>
                <linearGradient id="routeGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stop-color="#62f0ff"></stop>
                  <stop offset="0.55" stop-color="#a77bff"></stop>
                  <stop offset="1" stop-color="#ff2e78"></stop>
                </linearGradient>
              </defs>
              <path class="route-path-glow" d="${path}"></path>
              <path class="route-path" d="${path}"></path>
              ${nodeMarkup}
              <g id="route-marker">
                <circle r="11" fill="rgba(98,240,255,0.18)"></circle>
                <circle r="4" fill="#eaffff"></circle>
              </g>
            </svg>
            <div class="map-arrive" id="map-arrive">ARRIVED</div>
          </div>
        </div>`,
        'route-modal'
      );

      const pathEl = this.overlay.querySelector('.route-path');
      const marker = this.overlay.querySelector('#route-marker');
      const fill = this.overlay.querySelector('#route-fill');
      const status = this.overlay.querySelector('#route-status');
      const distEl = this.overlay.querySelector('#route-dist');
      const arrive = this.overlay.querySelector('#map-arrive');
      const total = pathEl.getTotalLength();

      const nodeLens = MAP_POINTS.map(([x, y]) => {
        let best = 0;
        let bestDist = Infinity;
        const steps = 600;
        for (let i = 0; i < steps; i += 1) {
          const p = pathEl.getPointAtLength((i / steps) * total);
          const d = (p.x - x) ** 2 + (p.y - y) ** 2;
          if (d < bestDist) {
            bestDist = d;
            best = (i / steps) * total;
          }
        }
        return best;
      });

      let startLen = nodeLens[fromIndex];
      let endLen = nodeLens[toIndex];
      let delta = endLen - startLen;
      if (delta < 0) delta += total;
      const start = performance.now();
      const legDistance = this.game.getLegLengthFor(fromIndex, toIndex);

      const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
      const tick = (now) => {
        const t = Math.min(1, (now - start) / duration);
        const e = ease(t);
        const len = (startLen + delta * e) % total;
        const p = pathEl.getPointAtLength(len);
        marker.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
        fill.style.width = `${(t * 100).toFixed(1)}%`;
        distEl.textContent = formatKm(legDistance * (1 - t));
        if (t > 0.86 && status.textContent !== 'ARRIVED') {
          status.textContent = 'ARRIVED';
          arrive.classList.add('on');
        }
        if (t < 1) this.routeRaf = requestAnimationFrame(tick);
      };
      this.routeRaf = requestAnimationFrame(tick);
      setTimeout(() => {
        arrive.classList.add('on');
        setTimeout(() => {
          this.hideOverlay();
          resolve();
        }, 240);
      }, duration + 80);
    });
  }

  /* ---------------- outpost ---------------- */

  showOutpost(node, legNo) {
    this.shopNode = node;
    this.shopLeg = legNo;
    this.lastReveal = [];
    return new Promise((resolve) => {
      this.shopResolve = resolve;
      this.renderOutpost();
    });
  }

  resolveShop() {
    const resolve = this.shopResolve;
    this.shopResolve = null;
    this.shopNode = null;
    this.hideOverlay();
    if (resolve) resolve();
  }

  renderOutpost() {
    if (!this.shopNode) return;
    const game = this.game;
    const node = this.shopNode;
    const save = game.save;
    const run = game.run;
    const stats = derived(save);
    const armor = run ? Math.ceil(run.armor) : stats.maxArmor;
    const missing = Math.max(0, stats.maxArmor - armor);
    const rCost = repairCost(missing);
    const canRepair = missing > 0 && save.credits >= rCost;
    const canCrate = save.credits >= 150;
    const canPack = save.credits >= 420;
    const reveal = this.lastReveal
      .map(
        (key, i) => {
          const info = blueprintInfo(key);
          return `<div class="bp-card rarity-${info.rarity}" style="animation-delay:${i * 80}ms">
            <div class="bp-rarity">${info.rar.name}</div>
            <div class="bp-name">${esc(info.name)}</div>
            <div class="bp-stat">+${info.value} ${esc(info.statLabel)} BLUEPRINT</div>
          </div>`;
        }
      )
      .join('');

    this.showModal(
      `<div class="modal-head">
        <div>
          <div class="kicker">ROADSIDE OUTPOST // SERVICES</div>
          <h2 class="modal-title">${esc(node.name)}</h2>
          <p class="modal-sub">${esc(node.blurb)}</p>
        </div>
        <div class="head-right">
          <div class="pill gold">¢ ${Math.floor(save.credits)}</div>
          <div class="pill cyan">ARMOR ${armor} / ${stats.maxArmor}</div>
          <div class="pill">LEG ${String(this.shopLeg).padStart(2, '0')} CLEARED</div>
        </div>
      </div>
      <div class="shop-top"><span>OUTPOST STOCK // BLUEPRINTS ONLY</span><span>SHOPS OPEN AT OUTPOST NODES</span></div>
      <div class="shop-grid">
        <div class="shop-card">
          <div class="shop-art">+</div>
          <h4>Armor Repair</h4>
          <p>Weld the frame and refill carried armor. Armor persists between every leg of the tour.</p>
          <div class="price-row">
            <span class="price">${missing > 0 ? `¢ ${rCost}` : 'FULL'}<small> ${missing > 0 ? `+${missing} ARMOR` : ''}</small></span>
            <button class="btn btn-cyan" data-action="repair" ${canRepair ? '' : 'disabled'}>REPAIR</button>
          </div>
        </div>
        <div class="shop-card">
          <div class="shop-art">▣</div>
          <h4>Mystery Crate</h4>
          <p>One sealed crate. Drops a single random blueprint and nothing else — no armor, no batteries.</p>
          <div class="price-row">
            <span class="price">¢ 150<small> 1 BLUEPRINT</small></span>
            <button class="btn btn-cyan" data-action="crate" ${canCrate ? '' : 'disabled'}>OPEN</button>
          </div>
        </div>
        <div class="shop-card">
          <div class="shop-art">▤</div>
          <h4>Blueprint Pack</h4>
          <p>Three blueprints, one guaranteed RARE or better. The fastest way to finish a garage build.</p>
          <div class="price-row">
            <span class="price">¢ 420<small> 3 BLUEPRINTS</small></span>
            <button class="btn btn-cyan" data-action="pack" ${canPack ? '' : 'disabled'}>BUY PACK</button>
          </div>
        </div>
      </div>
      <div class="reveal-zone">${reveal ? `<div class="reveal-title">CRATE CONTENTS // ADDED TO GARAGE</div><div class="reveal-grid">${reveal}</div>` : ''}</div>
      <div class="modal-foot">
        <div class="foot-note">Garage assembly, tuning, paint wraps and the 25-battery boss restoration are available at every outpost — or from the pause menu.</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn" data-action="garage">GARAGE</button>
          <button class="btn btn-primary" data-action="continue">CONTINUE TOUR</button>
        </div>
      </div>`,
      'shop-modal'
    );
    this.bindActions();
  }

  /* ---------------- garage ---------------- */

  renderGarage(returnContext = null) {
    this.garageReturn = returnContext;
    const game = this.game;
    const save = game.save;
    const stats = derived(save);
    const tabs = [
      ['assemble', 'ASSEMBLE'],
      ['tune', 'TUNE'],
      ['wraps', 'PAINT WRAPS'],
      ['restore', 'BOSS RESTORE'],
      ['companions', 'COMPANIONS'],
    ];
    const tabMarkup = tabs
      .map(([id, label]) => `<button class="tab ${this.activeTab === id ? 'on' : ''}" data-action="tab" data-tab="${id}">${label}</button>`)
      .join('');
    let body = '';
    if (this.activeTab === 'assemble') body = this.garageAssemble(save);
    else if (this.activeTab === 'tune') body = this.garageTune(save);
    else if (this.activeTab === 'wraps') body = this.garageWraps(save);
    else if (this.activeTab === 'restore') body = this.garageRestore(save);
    else body = this.garageCompanions(save);

    this.showModal(
      `<div class="modal-head">
        <div>
          <div class="kicker">GARAGE // META PROGRESSION</div>
          <h2 class="modal-title">THE WORKSHOP</h2>
          <p class="modal-sub">Assemble blueprints, tune the chassis, paint the body, and rebuild what the bosses left behind.</p>
        </div>
        <div class="head-right">
          <div class="pill gold">¢ ${Math.floor(save.credits)}</div>
          <div class="pill cyan">${blueprintCount(save)} BLUEPRINTS</div>
          <div class="pill hot">${assembledCount(save)} ASSEMBLED</div>
        </div>
      </div>
      <div class="garage-stats">
        <div class="stat-block"><span>PACE</span><div><b>${Math.round(stats.cruise)}</b><em>+${Math.round(stats.bonus.pace)}</em></div></div>
        <div class="stat-block"><span>ARMOR</span><div><b>${stats.maxArmor}</b><em>+${Math.round(stats.bonus.armor)}</em></div></div>
        <div class="stat-block"><span>FIREPOWER</span><div><b>${stats.damage.toFixed(1)}</b><em>+${stats.bonus.firepower.toFixed(1)}</em></div></div>
      </div>
      <div class="tabs">${tabMarkup}</div>
      <div class="tab-body">${body}</div>
      <div class="modal-foot">
        <div class="foot-note">${this.shopNode ? 'Outpost services are still open behind the garage.' : 'Shops (repair, crates, packs) open only at Outpost map nodes.'}</div>
        <button class="btn btn-primary" data-action="close-garage">BACK</button>
      </div>`,
      'garage-modal'
    );
    this.bindActions();
  }

  garageAssemble(save) {
    const groups = {};
    for (const [key, count] of Object.entries(save.blueprints)) {
      const [part] = key.split(':');
      if (!groups[part]) groups[part] = [];
      groups[part].push({ key, count, info: blueprintInfo(key) });
    }
    const cards = [];
    for (const part of Object.keys(PART_DEFS)) {
      const def = PART_DEFS[part];
      const items = (groups[part] || []).sort((a, b) => a.info.rar.stat - b.info.rar.stat);
      const total = items.reduce((s, i) => s + i.count, 0);
      const assembled = Object.entries(save.assembled || {})
        .filter(([key]) => key.split(':')[0] === part)
        .reduce((s, [, n]) => s + n, 0);
      cards.push(`<div class="assemble-card">
        <div class="ac-top">
          <div><h4>${esc(def.name)}</h4><div class="ac-stat">${esc(def.label)} · ${total} IN STOCK · ${assembled} BUILT</div></div>
          <div class="ac-count">${total}<small> BP</small></div>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;margin-top:9px">
          ${
            items.length
              ? items
                  .map(({ key, count, info }) => {
                    const need = assembleCost(info.rarity);
                    const can = count >= need;
                    return `<div class="ac-actions" style="margin-top:0;padding-top:0;border-top:0">
                      <span class="rarity-${info.rarity}" style="border:0;padding:0">${info.rar.name} · +${info.value} ${info.statLabel}</span>
                      <div style="display:flex;align-items:center;gap:6px">
                        <span>${count} / ${need}</span>
                        <button class="btn" style="padding:6px 9px;font-size:9px" data-action="assemble" data-key="${key}" ${can ? '' : 'disabled'}>ASSEMBLE</button>
                      </div>
                    </div>`;
                  })
                  .join('')
              : `<div class="ac-stat" style="margin-top:8px;color:var(--dim)">NO ${def.label} BLUEPRINTS. FIND CRATES AT OUTPOSTS.</div>`
          }
        </div>
      </div>`);
    }
    return `<div class="garage-grid">${cards.join('')}</div>`;
  }

  garageTune(save) {
    const rows = [
      ['pace', 'PACE', 'Cruise speed and lane-change sharpness.'],
      ['armor', 'ARMOR', 'Maximum carried armor across every leg.'],
      ['firepower', 'FIREPOWER', 'Bolt damage and weapon cycle rate.'],
    ];
    return `<div class="tune-list">${rows
      .map(([stat, label, desc]) => {
        const level = save.upgrades[stat] || 0;
        const max = level >= 5;
        const cost = tuneCost(stat, level);
        const can = !max && save.credits >= cost;
        const pips = Array.from({ length: 5 }, (_, i) => `<i class="${i < level ? 'on' : ''}"></i>`).join('');
        return `<div class="tune-row">
          <div><h4>${label}</h4><p>${desc}</p></div>
          <div class="pips">${pips}</div>
          <button class="btn tune-buy" data-action="tune" data-stat="${stat}" ${can ? '' : 'disabled'}>${max ? 'MAXED' : `¢ ${cost}`}</button>
        </div>`;
      })
      .join('')}</div>
      <p style="margin-top:12px;font-size:10px;color:var(--dim);line-height:1.6">Tuning is permanent and stacks with assembled blueprints, companions and the boss restoration. Pace raises cruise speed; Firepower raises both bolt damage and fire rate.</p>`;
  }

  garageWraps(save) {
    return `<div class="wraps-grid">${Object.entries(WRAPS)
      .map(([id, wrap]) => {
        const owned = save.wraps.includes(id);
        const active = save.activeWrap === id;
        const can = save.credits >= wrap.price;
        return `<div class="wrap-card ${active ? 'on' : ''}">
          <div class="wrap-swatch" style="background:linear-gradient(120deg,#${wrap.paint.toString(16).padStart(6, '0')},#${wrap.paint2.toString(16).padStart(6, '0')} 58%,#${wrap.accent.toString(16).padStart(6, '0')})"></div>
          <h4>${esc(wrap.name)}</h4>
          <p>${esc(wrap.desc)}</p>
          <div class="wrap-foot">
            <span class="pill ${active ? 'cyan' : ''}">${active ? 'EQUIPPED' : owned ? 'OWNED' : `¢ ${wrap.price}`}</span>
            ${
              active
                ? '<span style="font-family:var(--display);font-size:9px;color:var(--lime)">ACTIVE</span>'
                : owned
                  ? `<button class="btn" style="padding:6px 9px;font-size:9px" data-action="wrap" data-id="${id}">EQUIP</button>`
                  : `<button class="btn" style="padding:6px 9px;font-size:9px" data-action="buy-wrap" data-id="${id}" ${can ? '' : 'disabled'}>BUY</button>`
            }
          </div>
        </div>`;
      })
      .join('')}</div>`;
  }

  garageRestore(save) {
    const pct = save.bossRestored ? 100 : (save.batteries / 25) * 100;
    return `<div class="restore-wrap">
      <div class="restore-ring" style="--pct:${pct}">
        <div class="ring-inner"><b>${save.bossRestored ? '25' : save.batteries}</b><span>${save.bossRestored ? '/ 25 · ONLINE' : '/ 25 BATTERIES'}</span></div>
      </div>
      <div class="restore-copy">
        <h4>${save.bossRestored ? 'COLOSSUS PRIME — RESTORED' : '25-Battery Boss Restoration'}</h4>
        <p>Boss raids drop battery cores. Feed all 25 into the recovery cradle to rebuild the war rig and unlock its permanent stat package. Batteries persist between runs.</p>
        <div class="restore-reward">
          <span class="pill gold">+20 ARMOR</span>
          <span class="pill gold">+3 PACE</span>
          <span class="pill gold">+2 FIREPOWER</span>
          <span class="pill cyan">COLOSSUS PRIME WRAP</span>
        </div>
        <div class="restore-actions">
          ${
            save.bossRestored
              ? '<span class="pill gold">RESTORATION COMPLETE</span>'
              : `<button class="btn btn-primary" data-action="restore" ${save.batteries >= 25 ? '' : 'disabled'}>${save.batteries >= 25 ? 'RESTORE BOSS' : `NEED ${25 - save.batteries} MORE`}</button>`
          }
          <span class="pill">${save.batteries} / 25 COLLECTED</span>
        </div>
      </div>
    </div>`;
  }

  garageCompanions(save) {
    if (!save.companions.length) {
      return `<div class="empty-state">NO COMPANIONS TAMED YET<br><span style="font-size:9px;color:var(--dim)">Secret cosmic signals appear at milestone nodes.</span></div>`;
    }
    return `<div class="companion-grid">${save.companions
      .map((id) => {
        const c = COMPANIONS.find((item) => item.id === id);
        if (!c) return '';
        const bonus = [];
        if (c.bonus.armor) bonus.push(`+${c.bonus.armor} ARMOR`);
        if (c.bonus.pace) bonus.push(`+${c.bonus.pace} PACE`);
        if (c.bonus.firepower) bonus.push(`+${c.bonus.firepower} FIREPOWER`);
        return `<div class="companion-card"><div class="companion-orb"></div><div><h4>${esc(c.name)}</h4><p>${esc(c.rarity)} · ${esc(bonus.join(' / '))}</p><p style="margin-top:3px">${esc(c.desc)}</p></div></div>`;
      })
      .join('')}</div>`;
  }

  closeGarage() {
    if (this.shopResolve && this.shopNode) {
      this.renderOutpost();
    } else if (this.pauseContext) {
      this.renderPause();
    } else {
      this.hideOverlay();
    }
  }

  /* ---------------- pause ---------------- */

  showPause(context) {
    this.pauseContext = context;
    return new Promise((resolve) => {
      this.pauseResolve = resolve;
      this.renderPause();
    });
  }

  resolvePause(action) {
    const resolve = this.pauseResolve;
    this.pauseResolve = null;
    this.pauseContext = null;
    this.hideOverlay();
    if (resolve) resolve(action);
  }

  renderPause() {
    const game = this.game;
    const save = game.save;
    const run = game.run;
    const stats = derived(save);
    this.showModal(
      `<div class="modal-head">
        <div>
          <div class="kicker">TOUR SUSPENDED // PIT WALL</div>
          <h2 class="modal-title">PAUSED</h2>
          <p class="modal-sub">Armor ${run ? Math.ceil(run.armor) : 0} / ${stats.maxArmor}. The pack is still out there.</p>
        </div>
        <div class="head-right"><div class="pill gold">¢ ${Math.floor(save.credits)}</div><div class="pill cyan">${formatKm(run ? run.distance : 0)}</div></div>
      </div>
      <div class="pause-grid">
        <button class="btn btn-primary" data-action="resume">RESUME RUN</button>
        <button class="btn" data-action="garage">GARAGE</button>
        <button class="btn" data-action="sound">${save.muted ? 'SOUND OFF' : 'SOUND ON'}</button>
        <button class="btn" data-action="abandon">ABANDON RUN</button>
      </div>
      <div class="keyhints">
        <span><b>A</b><b>D</b> STEER</span><span><b>SPACE</b> FIRE</span><span><b>Q</b> AUTO</span><span><b>P</b> PAUSE</span>
      </div>
      <div class="modal-foot">
        <div class="foot-note">Garage is available anywhere. Roadside shops — armor repair, mystery crates and blueprint packs — only open when the tour arrives at an Outpost node.</div>
        <button class="btn" data-action="to-title">RETURN TO DEPOT</button>
      </div>`,
      'pause-modal'
    );
    this.bindActions();
  }

  /* ---------------- boss / rewards / gameover ---------------- */

  showBossIntro(node, tier) {
    return new Promise((resolve) => {
      this.bossResolve = resolve;
      this.showModal(
        `<div class="boss-banner">
          <div class="boss-eyebrow">MILESTONE NODE // BOSS RAID</div>
          <div class="boss-title">${esc(node.boss?.name || 'BOSS RAID')}</div>
          <p class="boss-sub">${esc(node.blurb)}</p>
          <div class="boss-tags">
            <span class="pill hot">HEAVY ARMOR</span>
            <span class="pill hot">ROCKET VOLLEY</span>
            <span class="pill hot">RAMS ON CONTACT</span>
            <span class="pill gold">TIER ${tier}</span>
          </div>
        </div>
        <div class="modal-foot">
          <div class="foot-note">Destroy the boss to bank batteries, credits and a blueprint pack. Armor is not repaired automatically at milestones.</div>
          <button class="btn btn-primary" data-action="boss-go">ENGAGE</button>
        </div>`,
        'boss-modal'
      );
      this.bindActions();
    });
  }

  resolveBoss() {
    const resolve = this.bossResolve;
    this.bossResolve = null;
    this.hideOverlay();
    if (resolve) resolve();
  }

  showRewards(data) {
    return new Promise((resolve) => {
      this.rewardResolve = resolve;
      const reveal = (data.reveal || [])
        .map((key, i) => {
          const info = blueprintInfo(key);
          return `<div class="bp-card rarity-${info.rarity}" style="animation-delay:${i * 90}ms">
            <div class="bp-rarity">${info.rar.name}</div><div class="bp-name">${esc(info.name)}</div>
            <div class="bp-stat">+${info.value} ${esc(info.statLabel)}</div></div>`;
        })
        .join('');
      this.showModal(
        `<div class="modal-head">
          <div>
            <div class="kicker">MILESTONE CLEARED // REWARDS</div>
            <h2 class="modal-title">${esc(data.title)}</h2>
            <p class="modal-sub">${esc(data.sub)}</p>
          </div>
          <div class="head-right"><div class="pill hot">${esc(data.tag || 'RAID CLEARED')}</div></div>
        </div>
        <div class="reward-grid">
          <div class="reward-tile"><span>CREDITS</span><b>¢ ${data.credits}</b></div>
          <div class="reward-tile"><span>BATTERY CORES</span><b>+${data.batteries}</b></div>
          <div class="reward-tile"><span>SCORE</span><b>${data.score.toLocaleString()}</b></div>
          <div class="reward-tile"><span>ARMOR LEFT</span><b>${Math.ceil(data.armor)}</b></div>
        </div>
        ${reveal ? `<div class="reveal-title" style="margin-top:14px">RECOVERED BLUEPRINTS</div><div class="reveal-grid">${reveal}</div>` : ''}
        <div class="modal-foot">
          <div class="foot-note">The tour continues to the next node. Armor carries forward — find an outpost if the frame is bent.</div>
          <button class="btn btn-primary" data-action="reward-go">CONTINUE TOUR</button>
        </div>`,
        'reward-modal'
      );
      this.bindActions();
    });
  }

  resolveRewards() {
    const resolve = this.rewardResolve;
    this.rewardResolve = null;
    this.hideOverlay();
    if (resolve) resolve();
  }

  showGameOver(summary) {
    return new Promise((resolve) => {
      this.gameOverResolve = resolve;
      this.showModal(
        `<div class="gameover-title">WRECKED</div>
        <p class="gameover-sub">The tour loop keeps rolling. Your garage does not.</p>
        <div class="reward-grid" style="margin-top:18px">
          <div class="reward-tile"><span>DISTANCE</span><b>${formatKm(summary.distance)}</b></div>
          <div class="reward-tile"><span>RIVALS DOWN</span><b>${summary.kills}</b></div>
          <div class="reward-tile"><span>CREDITS BANKED</span><b>¢ ${summary.credits}</b></div>
          <div class="reward-tile"><span>BEST RUN</span><b>${formatKm(summary.best)}</b></div>
        </div>
        <div class="modal-foot">
          <div class="foot-note">Blueprints, tuning, wraps, batteries and tamed companions persist. Only the run resets.</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn" data-action="title">RETURN TO DEPOT</button>
            <button class="btn btn-primary" data-action="retry">RETRY TOUR</button>
          </div>
        </div>`,
        'gameover-modal'
      );
      this.bindActions();
    });
  }

  resolveGameOver(action) {
    const resolve = this.gameOverResolve;
    this.gameOverResolve = null;
    this.hideOverlay();
    if (resolve) resolve(action);
  }

  /* ---------------- cosmic taming ---------------- */

  showTaming(node, companion) {
    return new Promise((resolve) => {
      const attempts = { left: 3, used: 0, success: false };
      const zoneStart = 40 + Math.random() * 12;
      const zoneWidth = 24;
      const zoneEnd = zoneStart + zoneWidth;
      this.showModal(
        `<div class="taming-modal">
          <div class="kicker" style="justify-content:center">SECRET COSMIC SIGNAL // ${esc(node.name)}</div>
          <div class="taming-stage"><div class="cosmic-orb"><div class="eye"></div></div></div>
          <div class="taming-rarity">${esc(companion.rarity)} · COSMIC COMPANION</div>
          <div class="taming-name">${esc(companion.name)}</div>
          <p class="taming-copy">A signal with too many legs is circling the headlights. Tap TAME inside the green band. Three chances — the third always chooses you.</p>
          <div class="tame-meter" id="tame-meter">
            <div class="zone" style="left:${zoneStart}%;width:${zoneWidth}%"></div>
            <div class="needle" id="tame-needle"></div>
            <div class="meter-label">TAME WINDOW</div>
          </div>
          <div class="tame-attempts" id="tame-attempts"><i></i><i></i><i></i></div>
          <div class="tame-actions">
            <button class="btn btn-primary" data-action="tame" id="tame-btn">TAME</button>
            <button class="btn" data-action="skip-tame" id="skip-tame">LEAVE SIGNAL</button>
          </div>
          <div class="taming-result" id="taming-result"></div>
        </div>`,
        'taming-modal'
      );

      const needle = this.overlay.querySelector('#tame-needle');
      const meter = this.overlay.querySelector('#tame-meter');
      const resultEl = this.overlay.querySelector('#taming-result');
      const attemptEls = [...this.overlay.querySelectorAll('#tame-attempts i')];
      const tameBtn = this.overlay.querySelector('#tame-btn');
      const start = performance.now();
      let dir = 1;
      let pos = 0;
      let done = false;

      const tick = (now) => {
        if (done) return;
        const t = (now - start) / 1000;
        pos = 50 + Math.sin(t * 3.1) * 48;
        needle.style.left = `${pos}%`;
        this.tameRaf = requestAnimationFrame(tick);
      };
      this.tameRaf = requestAnimationFrame(tick);

      const finish = (success) => {
        if (done) return;
        done = true;
        cancelAnimationFrame(this.tameRaf);
        if (success) {
          resultEl.textContent = `TAMED // ${companion.name} JOINS THE GARAGE`;
          resultEl.style.color = 'var(--lime)';
          this.game.audio.tame();
          tameBtn.disabled = true;
          this.overlay.querySelector('#skip-tame').textContent = 'CONTINUE';
          this.overlay.querySelector('#skip-tame').dataset.action = 'finish-tame';
          const cont = this.overlay.querySelector('#skip-tame');
          cont.addEventListener('click', () => {
            this.hideOverlay();
            resolve({ success: true, companion });
          });
          setTimeout(() => {
            if (this.overlay.querySelector('#tame-btn')) {
              this.hideOverlay();
              resolve({ success: true, companion });
            }
          }, 1900);
        } else {
          attempts.left -= 1;
          attempts.used += 1;
          attemptEls[attempts.used - 1]?.classList.add('used');
          resultEl.textContent = attempts.left > 0 ? 'SIGNAL SLIPPED — TRY AGAIN' : 'IT CHOSE YOU ANYWAY';
          resultEl.style.color = attempts.left > 0 ? 'var(--hot)' : 'var(--lime)';
          if (attempts.left <= 0) {
            setTimeout(() => finish(true), 500);
          }
        }
      };

      tameBtn.addEventListener('click', () => {
        if (done) return;
        const inZone = pos >= zoneStart && pos <= zoneEnd;
        if (inZone) finish(true);
        else finish(false);
      });
      this.overlay.querySelector('#skip-tame').addEventListener('click', () => {
        if (done) return;
        done = true;
        cancelAnimationFrame(this.tameRaf);
        this.hideOverlay();
        resolve({ success: false, companion });
      });
    });
  }

  setBossVisible(visible) {
    this.$('#boss-hud').classList.toggle('hidden', !visible);
  }
}
