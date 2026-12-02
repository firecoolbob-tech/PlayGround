import * as THREE from 'three';
import { World, heightAt, slopeAt, LANE_X, ROAD_HALF } from './world.js';
import { createPlayerCar, setPlayerWrap, createRival, createBoss, RIVAL_TYPES } from './vehicles.js';
import { Effects } from './effects.js';
import { AudioKit } from './audio.js';
import { UI } from './ui.js';
import { WeatherSystem, WEATHER, weatherForLeg } from './weather.js';
import * as S from './state.js';

const GRAVITY = 25;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (cur, target, lambda, dt) => target + (cur - target) * Math.exp(-lambda * dt);
const rand = (a = 0, b = 1) => a + Math.random() * (b - a);

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x05070e);
    this.camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.1, 1700);
    this.camera.position.set(8, 3.8, 9);

    this.clock = new THREE.Clock();
    this.time = 0;
    this.state = 'title';
    this.prevState = 'driving';
    this.arriving = false;
    this.paused = false;

    this.save = S.loadSave();
    this.stats = S.derived(this.save);
    this.audio = new AudioKit();
    this.audio.muted = this.save.muted;

    this.world = new World(this.scene, this.renderer);
    this.effects = new Effects(this.scene);
    this.weather = new WeatherSystem(this.scene, this.world, this.audio);

    this.player = createPlayerCar(S.wrapDef(this.save));
    this.player.group.position.set(LANE_X[2], heightAt(0), 0);
    this.scene.add(this.player.group);

    this.run = null;
    this.traffic = [];
    this.hazards = [];
    this.ramps = [];
    this.bolts = [];
    this.enemyShots = [];
    this.rockets = [];
    this.boss = null;
    this.bossActive = false;

    this.autoSteer = true;
    this.fireHeld = false;
    this.fireCd = 0;
    this.manualTimer = 0;
    this.autoCd = 0;
    this.shake = 0;
    this.susp = 0;
    this.suspVel = 0;
    this.hudCd = 0;
    this.warnCd = 0;
    this.damageTimer = 0;
    this.nextRampAt = 0;
    this.nextHazardAt = 0;
    this.steerRoll = 0;
    this.lastAirOffset = 0;

    this.createPools();
    this.ui = new UI(this);
    this.bindInputs();

    this.spawnTraffic(14, true);
    this.ui.showTitle();
    this.ui.updateSoundLabel();
    this.ui.showLoading(true);
    this.firstFrame = true;

    window.addEventListener('resize', () => this.resize());
    this.resize();
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 700 ? 1.5 : 1.65));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  bindInputs() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const code = e.code;
      if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(code)) e.preventDefault();
      if (code === 'ArrowLeft' || code === 'KeyA') this.steer(-1);
      else if (code === 'ArrowRight' || code === 'KeyD') this.steer(1);
      else if (code === 'Space' || code === 'KeyJ') this.setFiring(true);
      else if (code === 'KeyQ') this.toggleAuto();
      else if (code === 'KeyP' || code === 'Escape') this.togglePause();
      else if (code === 'KeyM') this.toggleSound();
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space' || e.code === 'KeyJ') this.setFiring(false);
    });

    let swipe = null;
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      swipe = { x: e.clientX, y: e.clientY, t: performance.now() };
    });
    this.canvas.addEventListener('pointerup', (e) => {
      if (!swipe) return;
      const dx = e.clientX - swipe.x;
      const dy = e.clientY - swipe.y;
      if (Math.abs(dx) > 34 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        this.steer(dx > 0 ? 1 : -1);
      }
      swipe = null;
    });
    this.canvas.addEventListener('pointercancel', () => {
      swipe = null;
    });
  }

  createPools() {
    const boltGeo = new THREE.BoxGeometry(0.09, 0.09, 2.4);
    const boltMat = new THREE.MeshBasicMaterial({
      color: 0x7df8ff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.boltPool = [];
    for (let i = 0; i < 30; i += 1) {
      const mesh = new THREE.Mesh(boltGeo, boltMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.boltPool.push(mesh);
    }

    const shotGeo = new THREE.BoxGeometry(0.14, 0.14, 3.2);
    this.shotMats = {
      laser: new THREE.MeshBasicMaterial({
        color: 0xff334d,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
      low: new THREE.MeshBasicMaterial({
        color: 0xff8a3d,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    };
    this.shotPool = [];
    for (let i = 0; i < 34; i += 1) {
      const mesh = new THREE.Mesh(shotGeo, this.shotMats.laser);
      mesh.visible = false;
      this.scene.add(mesh);
      this.shotPool.push(mesh);
    }

    this.rocketPool = [];
    const rocketBody = new THREE.CylinderGeometry(0.16, 0.22, 0.9, 6);
    rocketBody.rotateX(Math.PI / 2);
    const rocketMat = new THREE.MeshStandardMaterial({
      color: 0x3b3f4b,
      roughness: 0.4,
      metalness: 0.7,
      emissive: 0x330508,
      emissiveIntensity: 0.8,
    });
    const noseGeo = new THREE.ConeGeometry(0.17, 0.4, 6);
    noseGeo.rotateX(Math.PI / 2);
    const noseMat = new THREE.MeshStandardMaterial({ color: 0xff2e78, emissive: 0xff2e78, emissiveIntensity: 0.5, roughness: 0.4 });
    const flameMat = new THREE.SpriteMaterial({
      map: this.world.glowTexture,
      color: 0xff8a3d,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    for (let i = 0; i < 12; i += 1) {
      const group = new THREE.Group();
      const body = new THREE.Mesh(rocketBody, rocketMat);
      group.add(body);
      const nose = new THREE.Mesh(noseGeo, noseMat);
      nose.position.z = 0.62;
      group.add(nose);
      const flame = new THREE.Sprite(flameMat);
      flame.scale.set(1.2, 1.2, 1);
      flame.position.z = -0.65;
      group.add(flame);
      group.visible = false;
      this.scene.add(group);
      this.rocketPool.push(group);
    }
  }

  getLegLengthFor(from, to) {
    return 760 + (to % 4) * 60 + Math.min(300, (this.save.loops || 0) * 55);
  }

  refreshStats() {
    this.stats = S.derived(this.save);
    if (this.run) {
      this.run.maxArmor = this.stats.maxArmor;
      this.run.armor = Math.min(this.run.armor, this.run.maxArmor);
    }
    setPlayerWrap(this.player, S.wrapDef(this.save));
  }

  /* ---------------- run lifecycle ---------------- */

  startRun() {
    this.audio.init();
    this.refreshStats();
    this.ui.hideTitle();
    this.ui.showHUD();
    this.ui.hideOverlay();
    this.state = 'driving';
    this.arriving = false;
    this.paused = false;
    this.save.runs = (this.save.runs || 0) + 1;

    this.clearProjectiles();
    this.clearHazards();
    this.clearRamps();
    this.removeBoss();
    this.world.clearGate();
    this.world.resetAround(0);
    this.weather.setStage('ASPHALT');
    this.weather.set('night', true);
    this.player.group.visible = true;
    this.player.group.position.set(LANE_X[2], heightAt(0), 0);
    this.player.group.rotation.set(0, 0, 0);
    this.player.suspension.position.y = 0;
    this.player.shadow.visible = true;
    this.susp = 0;
    this.suspVel = 0;
    this.shake = 0;
    this.autoSteer = true;
    this.setFiring(false);

    this.run = {
      armor: this.stats.maxArmor,
      maxArmor: this.stats.maxArmor,
      distance: 0,
      legStartDist: 0,
      legLength: this.getLegLengthFor(0, 1),
      leg: 1,
      nodeIndex: 0,
      destIndex: 1,
      speed: this.stats.cruise * 0.55,
      x: LANE_X[2],
      lane: 2,
      targetLane: 2,
      prevZ: 0,
      airborne: false,
      airY: heightAt(0),
      vy: 0,
      airTime: 0,
      pitch: 0,
      roll: 0,
      score: 0,
      kills: 0,
      jumps: 0,
      creditsEarned: 0,
      comboTimer: 0,
      combo: 1,
      ramp: null,
    };

    this.spawnTraffic(25);
    this.startLeg(true);
    this.ui.toast('TOUR START // HOLD FIRE TO SHOOT', 'info');
    this.ui.updateHUD(this.run, this.stats, S.TOUR[this.run.destIndex]);
    this.persist();
  }

  startLeg(first = false) {
    const dest = S.TOUR[this.run.destIndex];
    this.run.legStartDist = this.run.distance;
    this.run.legLength = this.getLegLengthFor(this.run.nodeIndex, this.run.destIndex);
    this.run.speed = Math.max(this.run.speed, this.stats.cruise * 0.7);
    this.world.setStage(dest.stage);
    this.weather.setStage(dest.stage);
    const weatherKey = weatherForLeg(this.run.leg);
    const prevWeather = this.weather.key;
    this.weather.set(weatherKey);
    if (!first && weatherKey !== prevWeather) {
      const wx = WEATHER[weatherKey];
      this.ui.toast(`WEATHER SHIFT // ${wx.label}`, weatherKey === 'storm' ? 'danger' : weatherKey === 'snow' ? 'air' : 'info');
    }
    const gateZ = this.player.group.position.z - this.run.legLength;
    this.world.showGate(gateZ, dest);

    this.clearHazards();
    this.clearRamps();
    this.clearProjectiles();
    this.removeBoss();
    this.spawnTraffic(25);

    this.nextRampAt = this.run.distance + 40;
    this.nextHazardAt = this.run.distance + 90;
    this.spawnRamp(this.player.group.position.z - 115, 1);
    this.spawnHazard(this.player.group.position.z - 175);
    this.ui.setBoss(null);
    this.ui.setAir(false);
    if (!first) {
      this.ui.toast(`LEG ${String(this.run.leg).padStart(2, '0')} // ${dest.stage}`, 'info');
    }
    this.ui.updateHUD(this.run, this.stats, dest);
  }

  async arrive() {
    if (this.arriving) return;
    this.arriving = true;
    this.state = 'overlay';
    this.setFiring(false);
    if (this.run) this.run.speed = 0;
    if (this.run?.airborne) {
      this.run.airborne = false;
      this.run.airTime = 0;
      this.run.vy = 0;
      this.player.group.position.y = heightAt(-this.player.group.position.z);
      this.ui.setAir(false);
    }
    const destIndex = this.run.destIndex;
    const dest = S.TOUR[destIndex];
    this.save.credits += 80;
    this.run.creditsEarned += 80;
    this.save.totalLegs = (this.save.totalLegs || 0) + 1;
    this.persist();

    await this.ui.showRouteMap(this.run.nodeIndex, destIndex, this.run.leg);
    if (dest.type === 'outpost') {
      await this.ui.showOutpost(dest, this.run.leg);
      this.advanceNode();
    } else if (dest.type === 'boss') {
      const tier = 1 + Math.floor((this.run.leg - 1) / 8);
      await this.ui.showBossIntro(dest, tier);
      this.startBoss(dest, tier);
    } else {
      const companion = this.pickCompanion();
      const result = await this.ui.showTaming(dest, companion);
      if (result.success) this.tameCompanion(companion);
      this.advanceNode();
    }
    this.arriving = false;
  }

  advanceNode() {
    this.run.nodeIndex = this.run.destIndex;
    this.run.destIndex = (this.run.destIndex + 1) % S.TOUR.length;
    this.run.leg += 1;
    if (this.run.nodeIndex === 0) {
      this.save.loops = (this.save.loops || 0) + 1;
      this.save.credits += 200;
      this.ui.toast('TOUR LOOP COMPLETE // +¢200', 'gold');
    }
    this.refreshStats();
    this.persist();
    this.state = 'driving';
    this.startLeg();
  }

  startBoss(dest, tier) {
    this.state = 'boss';
    this.bossActive = true;
    this.weather.set('storm');
    this.world.clearGate();
    this.clearHazards();
    this.clearRamps();
    this.clearProjectiles();
    this.spawnTraffic(25);
    const obj = createBoss(dest);
    const hp = Math.round((dest.boss?.hp || 520) * (1 + (this.save.loops || 0) * 0.22));
    obj.group.position.set(LANE_X[1], heightAt(-(this.player.group.position.z - 105)), this.player.group.position.z - 105);
    this.scene.add(obj.group);
    this.boss = {
      obj,
      group: obj.group,
      x: LANE_X[1],
      lane: 1,
      targetLane: 1,
      z: this.player.group.position.z - 105,
      hp,
      maxHp: hp,
      speed: this.stats.cruise - 4,
      laneCd: 2,
      rocketCd: 2.2,
      laserCd: 1.4,
      flash: 0,
      alive: true,
      name: obj.name,
      tier,
    };
    this.run.speed = this.stats.cruise;
    this.ui.setBoss(this.boss);
    this.ui.toast('BOSS RAID // ENGAGE', 'danger');
    this.audio.bossAlarm();
    this.ui.updateHUD(this.run, this.stats, dest);
    this.persist();
  }

  async bossDefeated() {
    if (!this.boss || !this.boss.alive) return;
    const boss = this.boss;
    boss.alive = false;
    this.bossActive = false;
    this.state = 'overlay';
    this.setFiring(false);
    this.ui.setBoss(null);
    const pos = boss.group.position.clone();
    pos.y += 1.6;
    this.effects.bossExplosion(pos);
    this.audio.explosion(true);
    this.addShake(1.2);
    this.save.bestDistance = Math.max(this.save.bestDistance || 0, this.run.distance);
    const batteries = 8;
    this.save.batteries = Math.min(25, (this.save.batteries || 0) + batteries);
    this.save.credits += 400;
    this.run.creditsEarned += 400;
    this.run.score += 2000;
    const reveal = [S.rollBlueprint(Math.random, true), S.rollBlueprint(Math.random, false)];
    for (const key of reveal) S.addBlueprint(this.save, key);
    this.refreshStats();
    this.persist();
    this.removeBoss();
    if (this.save.batteries >= 25 && !this.save.bossRestored) {
      this.ui.toast('25 BATTERIES // BOSS RESTORATION READY', 'gold');
    }
    await this.wait(750);
    await this.ui.showRewards({
      title: 'BOSS RAID CLEARED',
      sub: `${boss.name} is scrap across four lanes. Battery cores and blueprints recovered.`,
      tag: `TIER ${boss.tier} CLEARED`,
      credits: 400,
      batteries,
      score: this.run.score,
      armor: this.run.armor,
      reveal,
    });
    this.advanceNode();
  }

  wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async wreck() {
    if (this.state === 'gameover' || this.state === 'title' || !this.run) return;
    this.state = 'gameover';
    this.setFiring(false);
    this.bossActive = false;
    this.ui.setBoss(null);
    this.ui.setAir(false);
    const pos = this.player.group.position.clone();
    pos.y += 1;
    this.effects.explosion(pos, 1.7);
    this.audio.explosion(true);
    this.addShake(1.4);
    this.save.bestDistance = Math.max(this.save.bestDistance || 0, this.run.distance);
    this.save.kills = (this.save.kills || 0) + this.run.kills;
    this.persist();
    const summary = {
      distance: this.run.distance,
      kills: this.run.kills,
      credits: this.run.creditsEarned,
      best: this.save.bestDistance,
    };
    this.player.group.visible = true;
    const action = await this.ui.showGameOver(summary);
    if (action === 'retry') this.startRun();
    else this.goTitle();
  }

  goTitle() {
    this.state = 'title';
    this.arriving = false;
    this.paused = false;
    this.setFiring(false);
    this.clearProjectiles();
    this.clearHazards();
    this.clearRamps();
    this.removeBoss();
    this.world.clearGate();
    this.world.setStage('ASPHALT');
    this.world.resetAround(0);
    this.weather.setStage('ASPHALT');
    this.weather.set('night', true);
    this.player.group.visible = true;
    this.player.group.position.set(LANE_X[2], heightAt(0), 0);
    this.player.group.rotation.set(0, 0, 0);
    this.player.suspension.position.y = 0;
    this.player.shadow.visible = true;
    this.susp = 0;
    this.suspVel = 0;
    this.shake = 0;
    this.run = null;
    this.spawnTraffic(14, true);
    this.ui.hideHUD();
    this.ui.showTitle();
    this.ui.updateSoundLabel();
    this.audio.updateEngine(0, false);
    this.persist();
  }

  togglePause() {
    if (this.state === 'driving' || this.state === 'boss') {
      this.pauseRun();
    } else if (this.state === 'paused') {
      this.resumeFromPause();
    }
  }

  async pauseRun() {
    if (this.paused) return;
    this.paused = true;
    this.prevState = this.state;
    this.state = 'paused';
    this.setFiring(false);
    this.audio.updateEngine(0, false);
    const action = await this.ui.showPause({ from: this.prevState });
    this.paused = false;
    if (action === 'resume') {
      this.state = this.prevState;
    } else if (action === 'abandon') {
      this.save.bestDistance = Math.max(this.save.bestDistance || 0, this.run?.distance || 0);
      this.persist();
      this.goTitle();
    } else {
      this.save.bestDistance = Math.max(this.save.bestDistance || 0, this.run?.distance || 0);
      this.persist();
      this.goTitle();
    }
  }

  resumeFromPause() {
    if (this.paused) return;
    this.state = this.prevState || 'driving';
  }

  /* ---------------- input ---------------- */

  steer(dir) {
    if (!this.run || (this.state !== 'driving' && this.state !== 'boss')) return;
    const lane = clamp(this.run.lane + dir, 0, 3);
    if (lane !== this.run.lane) {
      this.run.lane = lane;
      this.manualTimer = 2.6;
      this.audio.ui();
    }
  }

  setFiring(v) {
    this.fireHeld = !!v;
  }

  toggleAuto() {
    this.autoSteer = !this.autoSteer;
    this.ui.toast(this.autoSteer ? 'AUTO STEER // ASSIST ON' : 'MANUAL STEER // TAP LANES', this.autoSteer ? 'good' : 'gold');
    this.audio.ui();
    if (this.run) this.ui.updateHUD(this.run, this.stats, S.TOUR[this.run.destIndex]);
  }

  toggleSound() {
    this.save.muted = !this.save.muted;
    this.audio.setMuted(this.save.muted);
    this.persist();
    this.ui.updateSoundLabel();
    this.ui.toast(this.save.muted ? 'SOUND OFF' : 'SOUND ON', 'info');
  }

  /* ---------------- spawning ---------------- */

  spawnTraffic(count = 25, title = false) {
    for (const car of this.traffic) {
      this.scene.remove(car.obj.group);
    }
    this.traffic = [];
    const playerZ = this.player.group.position.z;
    const types = ['sedan', 'sedan', 'muscle', 'truck', 'buggy', 'raider', 'sedan', 'muscle', 'raider'];
    for (let i = 0; i < count; i += 1) {
      const type = types[Math.floor(Math.random() * types.length)];
      const lane = Math.floor(Math.random() * 4);
      const z = playerZ - (title ? 28 + i * 17 + rand(0, 18) : 42 + i * 15 + rand(0, 24));
      this.spawnRival(type, lane, z);
    }
  }

  spawnRival(type, lane, z) {
    const palette = Math.floor(Math.random() * 8);
    const obj = createRival(type, palette);
    const def = RIVAL_TYPES[type];
    const speed = rand(def.minSpeed, def.maxSpeed);
    const car = {
      obj,
      type,
      lane,
      targetLane: lane,
      x: LANE_X[lane],
      z,
      speed,
      hp: def.hp,
      maxHp: def.hp,
      alive: true,
      fireCd: rand(2.5, 7),
      laneCd: rand(1.5, 5),
      ramCd: 0,
      aggressive: type === 'raider' || Math.random() < 0.18,
      phase: Math.random() * Math.PI * 2,
      flash: 0,
    };
    obj.group.position.set(car.x, heightAt(-z), z);
    obj.group.rotation.x = Math.atan(slopeAt(-z));
    this.scene.add(obj.group);
    this.traffic.push(car);
    return car;
  }

  removeTraffic(car) {
    car.alive = false;
    this.scene.remove(car.obj.group);
  }

  ensureTraffic() {
    const alive = this.traffic.filter((c) => c.alive);
    while (alive.length < 25) {
      const type = ['sedan', 'muscle', 'truck', 'buggy', 'raider'][Math.floor(Math.random() * 5)];
      const lane = Math.floor(Math.random() * 4);
      const z = this.player.group.position.z - rand(260, 460);
      alive.push(this.spawnRival(type, lane, z));
    }
    this.traffic = alive;
  }

  spawnRamp(z, lane) {
    const width = 3.15;
    const len = 9.2;
    const height = 1.72;
    const angle = Math.atan(height / len);
    const group = new THREE.Group();
    const w = width / 2;
    const verts = [
      -w, 0, 0,
      w, 0, 0,
      -w, 0, -len,
      w, 0, -len,
      -w, height, -len,
      w, height, -len,
    ];
    const idx = [
      0, 3, 2, 0, 1, 3,
      2, 4, 5, 2, 5, 3,
      0, 5, 4, 0, 1, 5,
      0, 4, 2,
      1, 3, 5,
    ];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      color: 0x252a33,
      roughness: 0.65,
      metalness: 0.5,
      flatShading: true,
    });
    const mesh = new THREE.Mesh(geo, mat);
    group.add(mesh);

    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xffb24a, toneMapped: false });
    for (const sx of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, len), stripeMat);
      strip.position.set(sx * (w - 0.06), height / 2 + 0.04, -len / 2);
      strip.rotation.x = angle;
      group.add(strip);
    }
    for (let i = 0; i < 3; i += 1) {
      const t = 0.26 + i * 0.24;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(width * 0.72, 0.05, 0.24), stripeMat);
      bar.position.set(0, height * t + 0.04, -len * t);
      bar.rotation.x = angle;
      group.add(bar);
    }
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(width * 1.5, 5.2),
      new THREE.MeshBasicMaterial({
        map: this.world.glowTexture,
        color: 0xffb24a,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      })
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(0, 0.06, -len * 0.35);
    group.add(glow);

    const groundY = heightAt(-(z - len / 2));
    group.position.set(LANE_X[lane], groundY + 0.02, z);
    this.scene.add(group);
    this.ramps.push({ zStart: z, zEnd: z - len, lane, group, height, angle, used: false });
  }

  spawnHazard(z) {
    const lane = Math.floor(Math.random() * 4);
    const type = Math.random() < 0.5 ? 'spikes' : 'gate';
    const group = new THREE.Group();
    const groundY = heightAt(-z);
    group.position.set(LANE_X[lane], groundY, z);
    let beam = null;
    if (type === 'spikes') {
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(2.7, 0.12, 2.2),
        new THREE.MeshStandardMaterial({ color: 0x171a20, roughness: 0.7, metalness: 0.5 })
      );
      base.position.y = 0.06;
      group.add(base);
      const spikeMat = new THREE.MeshStandardMaterial({ color: 0x7a2b1f, roughness: 0.5, metalness: 0.4, emissive: 0x3a0c05, emissiveIntensity: 0.8 });
      for (let i = 0; i < 5; i += 1) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.62, 4), spikeMat);
        spike.position.set(-1.0 + i * 0.5, 0.4, 0);
        spike.rotation.y = Math.random() * Math.PI;
        group.add(spike);
      }
      const glowMat = new THREE.MeshBasicMaterial({ color: 0xff4c2e, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.6), glowMat);
      glow.rotation.x = -Math.PI / 2;
      glow.position.y = 0.03;
      group.add(glow);
    } else {
      const postMat = new THREE.MeshStandardMaterial({ color: 0x191e2a, roughness: 0.5, metalness: 0.6 });
      for (const sx of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.75, 0.16), postMat);
        post.position.set(sx * 1.55, 0.88, 0);
        group.add(post);
      }
      beam = new THREE.Mesh(
        new THREE.BoxGeometry(3.1, 0.09, 0.09),
        new THREE.MeshBasicMaterial({ color: 0xff2e4c, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
      );
      beam.position.set(0, 1.02, 0);
      group.add(beam);
      const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(3.8, 3.2),
        new THREE.MeshBasicMaterial({ color: 0xff2e4c, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
      );
      glow.rotation.x = -Math.PI / 2;
      glow.position.y = 0.03;
      group.add(glow);
    }
    this.scene.add(group);
    this.hazards.push({ type, lane, z, group, beam, phase: Math.random() * 10, damage: type === 'spikes' ? 15 : 10, passed: false });
  }

  clearHazards() {
    for (const h of this.hazards) {
      this.scene.remove(h.group);
      h.group.traverse((c) => {
        if (c.geometry) c.geometry.dispose();
        if (c.material) c.material.dispose();
      });
    }
    this.hazards = [];
  }

  clearRamps() {
    for (const r of this.ramps) {
      this.scene.remove(r.group);
      r.group.traverse((c) => {
        if (c.geometry) c.geometry.dispose();
        if (c.material) c.material.dispose();
      });
    }
    this.ramps = [];
  }

  clearProjectiles() {
    for (const b of this.bolts) b.mesh.visible = false;
    this.bolts = [];
    for (const s of this.enemyShots) s.mesh.visible = false;
    this.enemyShots = [];
    for (const r of this.rockets) r.group.visible = false;
    this.rockets = [];
  }

  removeBoss() {
    if (this.boss) {
      this.scene.remove(this.boss.group);
      this.boss = null;
    }
    this.bossActive = false;
    this.ui?.setBoss(null);
  }

  /* ---------------- update ---------------- */

  animate() {
    requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.time += dt;

    if (this.state === 'title') {
      this.updateTitle(dt);
    } else if (this.state === 'driving' || this.state === 'boss') {
      this.updateDriving(dt);
    } else {
      this.updateIdle(dt);
    }

    this.effects.update(dt);
    this.world.update(this.camera, this.player.group.position.z, dt);
    this.updateCamera(dt);
    this.weather.update(dt, this.camera, this.player);
    this.audio.updateEngine(this.run ? this.run.speed : 0, this.state === 'driving' || this.state === 'boss');
    this.renderer.render(this.scene, this.camera);

    if (this.firstFrame) {
      this.firstFrame = false;
      this.ui.showLoading(false);
    }
  }

  updateTitle(dt) {
    this.updateTraffic(dt, true);
    const y = heightAt(0) + Math.sin(this.time * 1.1) * 0.012;
    this.player.group.position.y = y;
    this.player.group.rotation.set(Math.sin(this.time * 0.7) * 0.004, Math.sin(this.time * 0.2) * 0.01, 0);
    this.player.suspension.position.y = 0;
    this.player.shadow.position.y = 0.03;
  }

  updateIdle(dt) {
    this.updateTraffic(dt, false, true);
    this.hudCd -= dt;
    if (this.run && this.hudCd <= 0) {
      this.hudCd = 0.15;
      this.ui.updateHUD(this.run, this.stats, S.TOUR[this.run.destIndex]);
    }
  }

  updateDriving(dt) {
    const run = this.run;
    run.prevZ = this.player.group.position.z;
    this.updatePlayer(dt);
    this.updateTraffic(dt, false, false);
    if (this.bossActive) this.updateBoss(dt);
    this.updateProjectiles(dt);
    this.updateHazards(dt);
    this.spawnScheduler();

    if (this.state === 'driving' && run.distance - run.legStartDist >= run.legLength) {
      this.arrive();
    }

    this.hudCd -= dt;
    if (this.hudCd <= 0) {
      this.hudCd = 0.1;
      this.ui.updateHUD(run, this.stats, S.TOUR[run.destIndex]);
      if (this.bossActive && this.boss) this.ui.setBoss(this.boss);
    }
    this.warnCd -= dt;
    this.damageTimer -= dt;
  }

  updatePlayer(dt) {
    const run = this.run;
    if (!run) return;
    run.comboTimer = Math.max(0, run.comboTimer - dt);
    if (run.comboTimer <= 0) run.combo = 1;
    this.manualTimer = Math.max(0, this.manualTimer - dt);
    this.fireCd -= dt;
    this.autoCd -= dt;

    if (this.autoSteer && this.manualTimer <= 0) this.autoSteerLogic(dt);

    const targetSpeed = this.stats.cruise * (run.airborne ? 0.94 : 1);
    run.speed = damp(run.speed, targetSpeed, run.airborne ? 0.5 : 1.6, dt);
    const dz = run.speed * dt;
    this.player.group.position.z -= dz;
    run.distance += dz;

    const targetX = LANE_X[run.lane];
    const prevX = this.player.group.position.x;
    const x = damp(this.player.group.position.x, targetX, 9.5, dt);
    this.player.group.position.x = x;
    run.x = x;
    this.steerRoll = damp(this.steerRoll, clamp((x - targetX) * 0.09 + (x - prevX) * 0.55, -0.1, 0.1), 7, dt);

    const z = this.player.group.position.z;
    const s = -z;
    const ground = heightAt(s);
    let rampOffset = 0;
    let onRamp = null;
    if (!run.airborne) {
      for (const ramp of this.ramps) {
        if (ramp.used || ramp.lane !== run.lane) continue;
        if (z <= ramp.zStart && z >= ramp.zEnd) {
          onRamp = ramp;
          const t = clamp((ramp.zStart - z) / (ramp.zStart - ramp.zEnd), 0, 1);
          rampOffset = ramp.height * t;
          break;
        }
        // A fast frame can step clean over the lip of the ramp. Catch the
        // crossing using last frame's position so every ramp actually launches.
        if (z < ramp.zEnd && run.prevZ >= ramp.zEnd) {
          ramp.used = true;
          this.launch(ramp);
          break;
        }
      }
    }

    if (run.airborne) {
      run.vy -= GRAVITY * dt;
      run.airY += run.vy * dt;
      run.airTime += dt;
      if (run.airY <= ground && run.airTime > 0.12) {
        this.land(ground);
      }
      this.player.group.position.y = Math.max(ground, run.airY);
    } else {
      run.airY = ground;
      this.player.group.position.y = ground + rampOffset;
    }

    const groundPitch = Math.atan(slopeAt(s));
    const targetPitch = run.airborne ? clamp(Math.atan2(run.vy, Math.max(12, run.speed)) * 0.85, -0.52, 0.46) : onRamp ? onRamp.angle : groundPitch;
    run.pitch = damp(run.pitch, targetPitch, run.airborne ? 5 : 8, dt);
    run.roll = damp(run.roll, this.steerRoll, 6, dt);
    this.player.group.rotation.x = run.pitch;
    this.player.group.rotation.z = run.roll;

    this.suspVel += (-this.susp * 55 - this.suspVel * 10) * dt;
    this.susp += this.suspVel * dt;
    this.susp = clamp(this.susp, -0.32, 0.2);
    this.player.suspension.position.y = this.susp;
    this.player.suspension.scale.y = 1 + this.susp * 0.22;

    const airOffset = this.player.group.position.y - ground;
    this.lastAirOffset = airOffset;
    this.player.shadow.position.y = ground - this.player.group.position.y + 0.035;
    const shadowScale = clamp(1 - airOffset * 0.035, 0.55, 1);
    this.player.shadow.scale.set(shadowScale, shadowScale, 1);
    this.player.underglowMat.opacity = run.airborne ? 0 : 0.55;
    this.ui.setAir(run.airborne, run.airTime);

    if (run.airborne) {
      this.player.coneMat.opacity = 0.03;
    } else {
      this.player.coneMat.opacity = 0.055;
    }

    const autoTarget = this.findTarget();
    const shouldFire = this.fireHeld || (this.autoSteer && autoTarget && run.airborne === false);
    if (shouldFire && this.fireCd <= 0) {
      this.shoot(autoTarget);
      this.fireCd = this.fireHeld ? 1 / this.stats.fireRate : 0.62;
    }

    if (run.airborne && run.airTime > 0.9) {
      run.score += dt * 30;
    }
  }

  launch(ramp) {
    const run = this.run;
    if (run.airborne) return;
    const ground = heightAt(-this.player.group.position.z);
    run.airborne = true;
    run.airTime = 0;
    run.airY = ground + ramp.height + 0.12;
    run.vy = Math.min(25, run.speed * 0.33 + 3.2);
    run.jumps += 1;
    run.score += 150;
    this.player.group.position.y = run.airY;
    this.addShake(0.22);
    this.audio.jump();
    this.effects.dust(new THREE.Vector3(this.player.group.position.x, ground + 0.2, this.player.group.position.z), 0x8a745c, 12, 3.6, 0.45, 0.9);
    this.ui.toast('RAMP LAUNCH // AIRBORNE', 'air');
  }

  land(ground) {
    const run = this.run;
    const impact = -run.vy;
    run.airborne = false;
    run.airY = ground;
    run.vy = 0;
    run.airTime = 0;
    this.player.group.position.y = ground;
    const heavy = impact > 11;
    this.suspVel -= Math.min(8, impact * 0.34);
    this.addShake(heavy ? 0.75 : 0.4);
    this.audio.land(heavy);
    const pos = this.player.group.position.clone();
    pos.y = ground + 0.15;
    this.effects.dust(pos, 0x8a745c, heavy ? 26 : 16, heavy ? 6 : 4.2, heavy ? 0.7 : 0.5, heavy ? 1.4 : 1);
    if (heavy) {
      this.ui.toast('HEAVY LANDING // SUSPENSION SLAM', 'air');
      this.run.score += 100;
    }
    this.ui.setAir(false);
  }

  addShake(amount) {
    this.shake = Math.min(1.5, this.shake + amount);
  }

  autoSteerLogic(dt) {
    const run = this.run;
    if (!run || this.autoCd > 0) return;
    const playerZ = this.player.group.position.z;
    const look = 110;
    const danger = [0, 0, 0, 0];
    for (const car of this.traffic) {
      if (!car.alive) continue;
      const gap = playerZ - car.z;
      if (gap > 0 && gap < look) {
        const d = 1 - gap / look;
        const lane = Math.round(clamp(car.lane, 0, 3));
        danger[lane] += d * d * 3.2;
        if (car.aggressive) danger[lane] += d * 0.9;
      }
    }
    for (const h of this.hazards) {
      const gap = playerZ - h.z;
      if (gap > 0 && gap < look * 0.8) {
        const d = 1 - gap / (look * 0.8);
        danger[h.lane] += d * d * 4.4;
      }
    }
    const current = run.lane;
    if (danger[current] < 0.5) {
      this.autoCd = 0.22;
      return;
    }
    let best = current;
    let bestScore = danger[current];
    for (let lane = 0; lane < 4; lane += 1) {
      if (Math.abs(lane - current) > 1) continue;
      const score = danger[lane] + Math.abs(lane - current) * 0.25;
      if (score < bestScore - 0.15) {
        bestScore = score;
        best = lane;
      }
    }
    if (best !== current) {
      run.lane = best;
      this.autoCd = 0.55;
    } else {
      this.autoCd = 0.22;
    }
    void dt;
  }

  /* ---------------- traffic ---------------- */

  updateTraffic(dt, title = false, frozen = false) {
    if (frozen) return;
    const playerZ = this.player.group.position.z;
    for (const car of this.traffic) {
      if (!car.alive) continue;
      car.fireCd -= dt;
      car.laneCd -= dt;
      car.ramCd = Math.max(0, car.ramCd - dt);
      car.flash = Math.max(0, car.flash - dt);
      car.z -= car.speed * dt;

      if (!title && car.laneCd <= 0) {
        if (car.aggressive && Math.abs(car.z - playerZ) < 70 && Math.random() < 0.55) {
          car.targetLane = this.run?.lane ?? car.lane;
          car.speed = Math.max(RIVAL_TYPES[car.type].minSpeed, (this.run?.speed || 40) - 1.5);
        } else if (Math.random() < 0.45) {
          car.targetLane = clamp(car.lane + (Math.random() < 0.5 ? -1 : 1), 0, 3);
        }
        car.laneCd = rand(2.2, 6.5);
      }
      if (title && car.z < playerZ - 340) {
        car.z = playerZ - rand(18, 120);
        car.targetLane = Math.floor(Math.random() * 4);
      }
      if (!title && car.z > playerZ + 90) {
        car.z = playerZ - rand(300, 520);
        car.targetLane = Math.floor(Math.random() * 4);
        car.lane = car.targetLane;
        car.x = LANE_X[car.lane];
        car.speed = rand(RIVAL_TYPES[car.type].minSpeed, RIVAL_TYPES[car.type].maxSpeed);
      }

      car.lane = car.lane + (car.targetLane - car.lane) * Math.min(1, dt * 2.4);
      const targetX = LANE_X[Math.round(clamp(car.lane, 0, 3))];
      car.x = damp(car.x, targetX, 2.3, dt);
      const ground = heightAt(-car.z);
      car.obj.group.position.set(car.x, ground, car.z);
      car.obj.group.rotation.x = Math.atan(slopeAt(-car.z));
      car.obj.group.rotation.z = Math.sin(this.time * 2.1 + car.phase) * 0.008;
      if (car.flash > 0) car.obj.body.scale.setScalar(1 + car.flash * 0.08);
      else car.obj.body.scale.setScalar(1);

      if (!title && this.state !== 'overlay' && this.state !== 'paused') {
        const gap = playerZ - car.z;
        if (car.type === 'raider' && gap > 18 && gap < 135 && car.fireCd <= 0) {
          if (Math.random() < 0.26) this.fireRocket(car);
          else this.fireLaser(car);
          car.fireCd = rand(3.2, 6.4);
        }
        this.checkCarCollision(car);
      }
    }
    if (!title) this.ensureTraffic();
  }

  checkCarCollision(car) {
    if (!this.run || this.run.airborne) return;
    const p = this.player.group.position;
    const dx = Math.abs(p.x - car.x);
    const dz = Math.abs(p.z - car.z);
    const def = RIVAL_TYPES[car.type];
    if (dx < 1.0 + def.w / 2 - 0.25 && dz < 2.25 + def.l / 2 - 0.4) {
      if (car.ramCd > 0) return;
      car.ramCd = 1.1;
      car.hp -= 26;
      car.flash = 0.16;
      this.run.speed *= 0.7;
      this.damagePlayer(9 + (car.type === 'truck' ? 6 : 0), 'RAM');
      const mid = new THREE.Vector3((p.x + car.x) / 2, p.y + 0.7, (p.z + car.z) / 2);
      this.effects.sparks(mid, 0xffb24a, 22, 10, 0.25, 0.6);
      this.effects.flash(mid, 0xffd08a, 3.5, 0.25);
      if (car.hp <= 0) this.killRival(car);
    }
  }

  killRival(car) {
    if (!car.alive) return;
    const pos = car.obj.group.position.clone();
    pos.y += 0.7;
    this.effects.explosion(pos, 0.9);
    this.audio.explosion(false);
    this.addShake(0.25);
    this.removeTraffic(car);
    const value = car.type === 'truck' ? 55 : car.type === 'raider' ? 45 : 30;
    this.save.credits += value;
    this.run.creditsEarned += value;
    this.run.kills += 1;
    this.run.combo = Math.min(5, this.run.combo + 1);
    this.run.comboTimer = 3.2;
    this.run.score += 100 * this.run.combo;
    this.persist();
  }

  /* ---------------- boss ---------------- */

  updateBoss(dt) {
    const boss = this.boss;
    if (!boss || !boss.alive) return;
    const playerZ = this.player.group.position.z;
    const gap = playerZ - boss.z;
    if (gap < 20) boss.speed = this.run.speed + 5;
    else if (gap > 145) boss.speed = this.run.speed - 9;
    else boss.speed = this.run.speed - 1.4;
    boss.z -= boss.speed * dt;
    boss.laneCd -= dt;
    boss.rocketCd -= dt;
    boss.laserCd -= dt;
    if (boss.laneCd <= 0) {
      boss.targetLane = Math.random() < 0.5 ? this.run.lane : Math.floor(Math.random() * 4);
      boss.laneCd = rand(2.1, 3.6);
    }
    boss.lane = boss.lane + (boss.targetLane - boss.lane) * Math.min(1, dt * 1.8);
    boss.x = damp(boss.x, LANE_X[Math.round(clamp(boss.lane, 0, 3))], 1.8, dt);
    const ground = heightAt(-boss.z);
    boss.group.position.set(boss.x, ground, boss.z);
    boss.group.rotation.x = Math.atan(slopeAt(-boss.z));
    boss.group.rotation.z = Math.sin(this.time * 1.6) * 0.01;
    boss.flash = Math.max(0, boss.flash - dt);
    boss.group.scale.setScalar(1 + boss.flash * 0.035);

    if (boss.rocketCd <= 0) {
      this.bossRocket(boss);
      boss.rocketCd = rand(2.4, 3.6);
    }
    if (boss.laserCd <= 0) {
      this.bossLaser(boss);
      boss.laserCd = rand(1.5, 2.4);
    }

    const dx = Math.abs(this.player.group.position.x - boss.x);
    if (gap < 9 && dx < 2.4 && !this.run.airborne && this.damageTimer <= 0) {
      this.damageTimer = 0.8;
      this.damagePlayer(22, 'BOSS RAM');
      this.addShake(0.8);
      this.effects.sparks(this.player.group.position.clone().add(new THREE.Vector3(0, 0.8, -1)), 0xff6a3a, 26, 12, 0.3, 0.7);
    }
    if (boss.z > playerZ - 6) {
      boss.z = playerZ - 18;
    }
    if (boss.hp <= 0) this.bossDefeated();
  }

  bossRocket(boss) {
    for (let i = 0; i < 2; i += 1) {
      const from = new THREE.Vector3(boss.x + (i === 0 ? -1.1 : 1.1), boss.group.position.y + 1.3, boss.z + boss.obj.length / 2);
      this.spawnRocket(from, 0xff2e78);
    }
    this.audio.rocket();
    this.ui.toast('BOSS VOLLEY // BREAK LANE', 'danger');
  }

  bossLaser(boss) {
    const from = new THREE.Vector3(boss.x, boss.group.position.y + 1.0, boss.z + boss.obj.length / 2);
    const target = new THREE.Vector3(this.player.group.position.x, this.player.group.position.y + 0.75, this.player.group.position.z);
    this.spawnEnemyShot(from, target, 100, 10, false);
    this.audio.laser();
  }

  /* ---------------- weapons ---------------- */

  findTarget() {
    const p = this.player.group.position;
    let best = null;
    let bestD = 150;
    if (this.bossActive && this.boss && this.boss.alive) {
      const d = p.z - this.boss.z;
      if (d > 0 && d < 190) return { x: this.boss.x, y: this.boss.group.position.y + 1.3, z: this.boss.z, boss: true };
    }
    for (const car of this.traffic) {
      if (!car.alive) continue;
      const d = p.z - car.z;
      if (d < 4 || d > 150) continue;
      if (Math.abs(car.x - p.x) > 11) continue;
      if (d < bestD) {
        bestD = d;
        best = { x: car.x, y: heightAt(-car.z) + 0.75, z: car.z, car };
      }
    }
    return best;
  }

  shoot(target) {
    const p = this.player.group.position;
    const origin = new THREE.Vector3(p.x, p.y + 0.8, p.z - 2.25);
    const aim = target
      ? new THREE.Vector3(target.x, target.y, target.z)
      : new THREE.Vector3(p.x, p.y + 0.8, p.z - 140);
    for (const sx of [-0.6, 0.6]) {
      const start = origin.clone();
      start.x += sx;
      const dir = aim.clone().sub(start).normalize();
      dir.x += (Math.random() - 0.5) * 0.012;
      dir.y += (Math.random() - 0.5) * 0.008;
      dir.normalize();
      this.spawnBolt(start, dir);
    }
    this.effects.flash(origin, 0x9ff8ff, 2.2, 0.16);
    this.effects.sparks(origin, 0x7df8ff, 4, 5, 0.16, 0.25);
    this.audio.fire();
  }

  spawnBolt(pos, dir) {
    const mesh = this.boltPool.find((m) => !m.visible) || this.boltPool[0];
    mesh.visible = true;
    mesh.position.copy(pos);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());
    this.bolts.push({
      mesh,
      vel: dir.clone().multiplyScalar(245),
      life: 1.2,
      damage: this.stats.damage * 0.58,
    });
  }

  updateProjectiles(dt) {
    const p = this.player.group.position;
    for (let i = this.bolts.length - 1; i >= 0; i -= 1) {
      const b = this.bolts[i];
      b.life -= dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      let hit = false;
      if (this.bossActive && this.boss && this.boss.alive) {
        const boss = this.boss;
        if (Math.abs(b.mesh.position.x - boss.x) < boss.obj.width * 0.55 && Math.abs(b.mesh.position.z - boss.z) < boss.obj.length * 0.55) {
          boss.hp -= b.damage;
          boss.flash = 0.12;
          hit = true;
          this.effects.sparks(b.mesh.position.clone(), 0x7df8ff, 8, 7, 0.2, 0.4);
          if (boss.hp <= 0) this.bossDefeated();
        }
      }
      if (!hit) {
        for (const car of this.traffic) {
          if (!car.alive) continue;
          const def = RIVAL_TYPES[car.type];
          if (Math.abs(b.mesh.position.x - car.x) < def.w * 0.6 && Math.abs(b.mesh.position.z - car.z) < def.l * 0.62) {
            car.hp -= b.damage;
            car.flash = 0.14;
            hit = true;
            this.effects.sparks(b.mesh.position.clone(), 0x9ff8ff, 10, 7, 0.22, 0.45);
            if (car.hp <= 0) this.killRival(car);
            break;
          }
        }
      }
      if (!hit) {
        for (let r = this.rockets.length - 1; r >= 0; r -= 1) {
          const rocket = this.rockets[r];
          if (b.mesh.position.distanceTo(rocket.group.position) < 2.4) {
            this.destroyRocket(rocket, true);
            hit = true;
            break;
          }
        }
      }
      if (hit || b.life <= 0) {
        b.mesh.visible = false;
        this.bolts.splice(i, 1);
      }
    }

    for (let i = this.enemyShots.length - 1; i >= 0; i -= 1) {
      const s = this.enemyShots[i];
      s.life -= dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      const dx = Math.abs(s.mesh.position.x - p.x);
      const dz = Math.abs(s.mesh.position.z - p.z);
      const dy = Math.abs(s.mesh.position.y - (p.y + 0.8));
      if (dx < 1.7 && dz < 2.0 && dy < 1.15) {
        this.damagePlayer(s.damage, 'LASER');
        this.effects.sparks(s.mesh.position.clone(), 0xff5b5b, 14, 8, 0.24, 0.5);
        s.mesh.visible = false;
        this.enemyShots.splice(i, 1);
        continue;
      }
      if (s.life <= 0 || s.mesh.position.z > p.z + 20 || s.mesh.position.z < p.z - 260) {
        s.mesh.visible = false;
        this.enemyShots.splice(i, 1);
      }
    }

    for (let i = this.rockets.length - 1; i >= 0; i -= 1) {
      const rocket = this.rockets[i];
      rocket.life -= dt;
      const target = new THREE.Vector3(p.x, p.y + 0.9, p.z);
      const desired = target.sub(rocket.group.position).normalize().multiplyScalar(42);
      rocket.vel.lerp(desired, Math.min(1, dt * 1.8));
      rocket.group.position.addScaledVector(rocket.vel, dt);
      rocket.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), rocket.vel.clone().normalize());
      if (Math.random() < 0.65) this.effects.trail(rocket.group.position, 0xff8a3d, 0.4);
      if (rocket.group.position.distanceTo(new THREE.Vector3(p.x, p.y + 0.9, p.z)) < 2.2) {
        this.damagePlayer(16, 'ROCKET');
        this.destroyRocket(rocket, false);
        continue;
      }
      if (rocket.life <= 0) this.destroyRocket(rocket, false);
    }
  }

  spawnEnemyShot(from, target, speed = 90, damage = 8, low = false) {
    const mesh = this.shotPool.find((m) => !m.visible) || this.shotPool[0];
    const dir = target.clone().sub(from).normalize();
    mesh.visible = true;
    mesh.material = low ? this.shotMats.low : this.shotMats.laser;
    mesh.position.copy(from);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    this.enemyShots.push({ mesh, vel: dir.multiplyScalar(speed), life: 2.4, damage, low });
    if (this.warnCd <= 0) {
      this.ui.toast(low ? 'LOW LASER // JUMP OR SWERVE' : 'INCOMING LASER // SWERVE', 'danger');
      this.warnCd = 3.2;
    }
  }

  fireLaser(car) {
    const from = new THREE.Vector3(car.x, heightAt(-car.z) + 0.8, car.z + 2.2);
    const target = new THREE.Vector3(this.player.group.position.x, this.player.group.position.y + 0.8, this.player.group.position.z);
    const low = Math.random() < 0.45;
    if (low) from.y = heightAt(-car.z) + 0.62;
    this.spawnEnemyShot(from, target, low ? 82 : 92, low ? 8 : 9, low);
    if (Math.random() < 0.5) this.audio.laser();
  }

  fireRocket(car) {
    const from = new THREE.Vector3(car.x, heightAt(-car.z) + 1.0, car.z + 2.4);
    this.spawnRocket(from, 0xff6a3d);
    this.audio.rocket();
    if (this.warnCd <= 0) {
      this.ui.toast('ROCKET LOCK // SHOOT IT OR SWERVE', 'danger');
      this.warnCd = 4;
    }
  }

  spawnRocket(from, color = 0xff6a3d) {
    const group = this.rocketPool.find((g) => !g.visible) || this.rocketPool[0];
    group.visible = true;
    group.position.copy(from);
    const dir = new THREE.Vector3(this.player.group.position.x - from.x, 0.4, this.player.group.position.z - from.z).normalize();
    this.rockets.push({ group, vel: dir.multiplyScalar(40), life: 5.2, color });
    this.effects.flash(from, color, 2.6, 0.2);
  }

  destroyRocket(rocket, shot) {
    this.effects.explosion(rocket.group.position.clone(), shot ? 0.6 : 0.8);
    this.audio.explosion(false);
    rocket.group.visible = false;
    const idx = this.rockets.indexOf(rocket);
    if (idx >= 0) this.rockets.splice(idx, 1);
    if (shot) {
      this.run.score += 60;
      this.run.creditsEarned += 5;
      this.save.credits += 5;
    }
  }

  damagePlayer(amount, source = 'HIT') {
    if (!this.run || this.state === 'gameover' || this.state === 'title') return;
    this.run.armor -= amount;
    this.run.combo = 1;
    this.addShake(0.45);
    this.audio.impact();
    const flash = document.querySelector('#damage-flash');
    if (flash) {
      flash.classList.add('on');
      setTimeout(() => flash.classList.remove('on'), 110);
    }
    this.ui.updateHUD(this.run, this.stats, S.TOUR[this.run.destIndex]);
    if (this.run.armor <= 0) {
      this.run.armor = 0;
      this.wreck();
    } else if (this.warnCd <= 0) {
      this.ui.toast(`${source} // -${Math.round(amount)} ARMOR`, 'danger');
      this.warnCd = 2;
    }
  }

  /* ---------------- hazards / scheduler ---------------- */

  updateHazards(dt) {
    const p = this.player.group.position;
    const run = this.run;
    for (let i = this.hazards.length - 1; i >= 0; i -= 1) {
      const h = this.hazards[i];
      h.phase += dt;
      if (h.beam) h.beam.material.opacity = 0.55 + Math.sin(h.phase * 9) * 0.35;
      if (h.z > p.z + 30) {
        this.scene.remove(h.group);
        h.group.traverse((c) => {
          if (c.geometry) c.geometry.dispose();
          if (c.material) c.material.dispose();
        });
        this.hazards.splice(i, 1);
        continue;
      }
      if (!h.passed && h.lane === run.lane && run.prevZ > h.z && p.z <= h.z) {
        h.passed = true;
        const air = p.y - heightAt(-p.z);
        if (h.type === 'spikes' && air < 0.9) {
          this.damagePlayer(h.damage, 'SPIKE STRIP');
          this.effects.sparks(new THREE.Vector3(p.x, p.y + 0.3, p.z), 0xff5b3d, 18, 8, 0.24, 0.5);
        } else if (h.type === 'gate' && air < 1.35) {
          this.damagePlayer(h.damage, 'LOW LASER');
          this.effects.sparks(new THREE.Vector3(p.x, p.y + 0.9, p.z), 0xff334d, 16, 8, 0.24, 0.5);
        } else {
          this.ui.toast(h.type === 'spikes' ? 'HAZARD CLEARED // AIRBORNE' : 'LOW ATTACK DODGED', 'good');
          run.score += 60;
        }
      }
    }

    for (let i = this.ramps.length - 1; i >= 0; i -= 1) {
      const ramp = this.ramps[i];
      if (ramp.zStart > p.z + 40) {
        this.scene.remove(ramp.group);
        ramp.group.traverse((c) => {
          if (c.geometry) c.geometry.dispose();
          if (c.material) c.material.dispose();
        });
        this.ramps.splice(i, 1);
      }
    }
  }

  spawnScheduler() {
    if (this.state !== 'driving') return;
    if (this.run.distance > this.nextRampAt) {
      const lane = Math.floor(Math.random() * 4);
      this.spawnRamp(this.player.group.position.z - rand(190, 280), lane);
      this.nextRampAt = this.run.distance + rand(190, 310);
    }
    if (this.run.distance > this.nextHazardAt) {
      this.spawnHazard(this.player.group.position.z - rand(160, 240));
      this.nextHazardAt = this.run.distance + rand(100, 165);
    }
  }

  /* ---------------- camera ---------------- */

  updateCamera(dt) {
    const cam = this.camera;
    if (this.state === 'title') {
      const angle = 0.72 + Math.sin(this.time * 0.11) * 0.16;
      const radius = 11.4;
      const tx = Math.sin(angle) * radius;
      const tz = Math.cos(angle) * radius;
      cam.position.x = damp(cam.position.x, tx, 2.2, dt);
      cam.position.y = damp(cam.position.y, 3.55 + Math.sin(this.time * 0.5) * 0.18, 2.2, dt);
      cam.position.z = damp(cam.position.z, tz, 2.2, dt);
      cam.lookAt(0, 1.0, -3.4);
      cam.fov = damp(cam.fov, window.innerWidth < window.innerHeight ? 68 : 54, 2, dt);
      cam.updateProjectionMatrix();
      this.applyShake(dt);
      return;
    }

    const p = this.player.group.position;
    const speedN = clamp((this.run?.speed || 0) / 60, 0, 1.2);
    const air = this.run?.airborne ? 1 : 0;
    const back = 8.9 + speedN * 2.6 + air * 1.2;
    const height = 3.9 + speedN * 0.85;
    const targetX = p.x * 0.7;
    const targetY = p.y + height;
    const targetZ = p.z + back;
    cam.position.x = damp(cam.position.x, targetX, 5.5, dt);
    cam.position.y = damp(cam.position.y, targetY, 4.8, dt);
    cam.position.z = damp(cam.position.z, targetZ, 6.5, dt);
    const lookX = p.x * 0.55;
    const lookY = p.y + 1.45 + air * 0.35;
    const lookZ = p.z - (14 + speedN * 9);
    cam.lookAt(lookX, lookY, lookZ);
    const portrait = window.innerWidth < window.innerHeight;
    const targetFov = (portrait ? 71 : 62) + speedN * 8 + air * 2.5;
    cam.fov = damp(cam.fov, targetFov, 3, dt);
    cam.updateProjectionMatrix();
    this.applyShake(dt);
  }

  applyShake(dt) {
    if (this.shake <= 0.001) return;
    const s = this.shake;
    this.camera.position.x += (Math.random() - 0.5) * s * 0.95;
    this.camera.position.y += (Math.random() - 0.5) * s * 0.7;
    this.camera.rotation.z += (Math.random() - 0.5) * s * 0.035;
    this.shake *= Math.exp(-dt * 4.4);
  }

  /* ---------------- meta / shop ---------------- */

  buyRepair() {
    if (!this.run) return { ok: false, message: 'NO ACTIVE RUN' };
    const missing = this.stats.maxArmor - this.run.armor;
    const cost = S.repairCost(missing);
    if (missing <= 0) return { ok: false, message: 'ARMOR ALREADY FULL' };
    if (this.save.credits < cost) return { ok: false, message: 'NOT ENOUGH CREDITS' };
    this.save.credits -= cost;
    this.run.armor = this.stats.maxArmor;
    this.persist();
    this.ui.updateHUD(this.run, this.stats, S.TOUR[this.run.destIndex]);
    return { ok: true, message: `ARMOR REPAIRED +${Math.ceil(missing)}` };
  }

  buyCrate() {
    if (this.save.credits < 150) return { ok: false, message: 'NOT ENOUGH CREDITS' };
    this.save.credits -= 150;
    const key = S.rollBlueprint();
    S.addBlueprint(this.save, key);
    this.persist();
    return { ok: true, message: 'CRATE OPENED // BLUEPRINT FOUND', reveal: [key] };
  }

  buyPack() {
    if (this.save.credits < 420) return { ok: false, message: 'NOT ENOUGH CREDITS' };
    this.save.credits -= 420;
    const keys = [S.rollBlueprint(Math.random, true), S.rollBlueprint(), S.rollBlueprint()];
    for (const key of keys) S.addBlueprint(this.save, key);
    this.persist();
    return { ok: true, message: 'PACK OPENED // 3 BLUEPRINTS', reveal: keys };
  }

  assemble(key) {
    const info = S.blueprintInfo(key);
    const need = S.assembleCost(info.rarity);
    const count = this.save.blueprints[key] || 0;
    if (count < need) return { ok: false, message: `NEED ${need} COPIES` };
    this.save.blueprints[key] = count - need;
    if (this.save.blueprints[key] <= 0) delete this.save.blueprints[key];
    this.save.assembled[key] = (this.save.assembled[key] || 0) + 1;
    this.refreshStats();
    this.persist();
    return { ok: true, message: `ASSEMBLED ${info.name} // +${info.value} ${info.statLabel}` };
  }

  tune(stat) {
    const level = this.save.upgrades[stat] || 0;
    if (level >= 5) return { ok: false, message: 'ALREADY MAXED' };
    const cost = S.tuneCost(stat, level);
    if (this.save.credits < cost) return { ok: false, message: 'NOT ENOUGH CREDITS' };
    this.save.credits -= cost;
    this.save.upgrades[stat] = level + 1;
    const oldMax = this.stats.maxArmor;
    this.refreshStats();
    if (this.run && stat === 'armor') {
      this.run.armor = Math.min(this.stats.maxArmor, this.run.armor + (this.stats.maxArmor - oldMax));
    }
    this.persist();
    if (this.run) this.ui.updateHUD(this.run, this.stats, S.TOUR[this.run.destIndex]);
    return { ok: true, message: `${stat.toUpperCase()} TUNED TO ${level + 1}/5` };
  }

  equipWrap(id) {
    if (!this.save.wraps.includes(id)) return { ok: false, message: 'WRAP NOT OWNED' };
    this.save.activeWrap = id;
    setPlayerWrap(this.player, S.WRAPS[id]);
    this.persist();
    return { ok: true, message: `${S.WRAPS[id].name} EQUIPPED` };
  }

  buyWrap(id) {
    const wrap = S.WRAPS[id];
    if (!wrap) return { ok: false, message: 'UNKNOWN WRAP' };
    if (this.save.wraps.includes(id)) return this.equipWrap(id);
    if (this.save.credits < wrap.price) return { ok: false, message: 'NOT ENOUGH CREDITS' };
    this.save.credits -= wrap.price;
    this.save.wraps.push(id);
    this.save.activeWrap = id;
    setPlayerWrap(this.player, wrap);
    this.persist();
    return { ok: true, message: `${wrap.name} PURCHASED` };
  }

  restoreBoss() {
    if (this.save.bossRestored) return { ok: false, message: 'BOSS ALREADY RESTORED' };
    if (this.save.batteries < 25) return { ok: false, message: `NEED ${25 - this.save.batteries} MORE BATTERIES` };
    this.save.batteries = 0;
    this.save.bossRestored = true;
    if (!this.save.wraps.includes('colossus')) this.save.wraps.push('colossus');
    this.save.activeWrap = 'colossus';
    this.refreshStats();
    setPlayerWrap(this.player, S.WRAPS.colossus);
    this.persist();
    return { ok: true, message: 'COLOSSUS PRIME RESTORED // +20 ARMOR +3 PACE +2 FIREPOWER' };
  }

  tameCompanion(companion) {
    if (!companion) return;
    if (!this.save.companions.includes(companion.id)) {
      this.save.companions.push(companion.id);
      this.save.credits += 250;
      this.ui.toast(`TAMED ${companion.name} // +¢250`, 'good');
    } else {
      this.save.credits += 350;
      this.ui.toast(`COSMIC BOND // +¢350`, 'good');
    }
    this.refreshStats();
    this.persist();
  }

  pickCompanion() {
    const unowned = S.COMPANIONS.filter((c) => !this.save.companions.includes(c.id));
    if (unowned.length) return unowned[Math.floor(Math.random() * unowned.length)];
    return S.COMPANIONS[Math.floor(Math.random() * S.COMPANIONS.length)];
  }

  persist() {
    S.persist(this.save);
  }
}

