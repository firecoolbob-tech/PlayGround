import * as THREE from 'three';

export const WEATHER_ORDER = ['night', 'storm', 'day', 'snow'];

export const WEATHER = {
  night: {
    key: 'night',
    label: 'NIGHT',
    accent: '#9db7ff',
    hint: 'CLEAR NIGHT RUN',
    skyTop: 0x04060e,
    skyHorizon: 0x1a2a4d,
    skyLow: 0x05060b,
    skyGlow: 0xff5b32,
    glowStrength: 0.16,
    bandStrength: 0.7,
    fog: 0x070b16,
    fogNear: 55,
    fogFar: 380,
    hemiSky: 0x40588f,
    hemiGround: 0x120e16,
    hemiIntensity: 1.15,
    sunColor: 0x9db7ff,
    sunIntensity: 1.55,
    rimColor: 0xff6a3a,
    rimIntensity: 0.34,
    starOpacity: 0.9,
    moonOpacity: 0.95,
    sunOpacity: 0,
    hazeColor: 0xff6a3a,
    hazeOpacity: 0.16,
    backdropNear: 0x0a1020,
    backdropFar: 0x0c1428,
    backdropGround: 0x070a12,
    roadAsphalt: 0x9aa1ad,
    roadDirt: 0x9a8a78,
    roadGlow: 0.05,
    roadLight: false,
    mark: 0xffffff,
    sideAsphalt: 0x4d4238,
    sideDirt: 0x6e4e36,
    prop: 0xffffff,
    headlight: 260,
    cone: 0.05,
    headColor: 0xd4e9ff,
    exposure: 1.18,
    snow: 0,
    rain: 0,
  },
  storm: {
    key: 'storm',
    label: 'THUNDERHEAD',
    accent: '#8fb6ff',
    hint: 'LIGHTNING / LOW VISIBILITY',
    skyTop: 0x03050c,
    skyHorizon: 0x1a2740,
    skyLow: 0x030407,
    skyGlow: 0x7fa8ff,
    glowStrength: 0.1,
    bandStrength: 0.25,
    fog: 0x0b1220,
    fogNear: 30,
    fogFar: 235,
    hemiSky: 0x3c5278,
    hemiGround: 0x0a0d16,
    hemiIntensity: 1.25,
    sunColor: 0x86a2d4,
    sunIntensity: 1.4,
    rimColor: 0xff4c35,
    rimIntensity: 0.18,
    starOpacity: 0,
    moonOpacity: 0,
    sunOpacity: 0,
    hazeColor: 0x6f8fc8,
    hazeOpacity: 0.08,
    backdropNear: 0x080d18,
    backdropFar: 0x0b1220,
    backdropGround: 0x05070c,
    roadAsphalt: 0x8f97a8,
    roadDirt: 0xa89884,
    roadGlow: 0.05,
    roadLight: false,
    mark: 0xffffff,
    sideAsphalt: 0x4a4238,
    sideDirt: 0x64503c,
    prop: 0x9aa4b5,
    headlight: 320,
    cone: 0.04,
    headColor: 0xcfe2ff,
    exposure: 1.16,
    snow: 0,
    rain: 0.72,
  },
  day: {
    key: 'day',
    label: 'DAYBREAK',
    accent: '#ffd27a',
    hint: 'CLEAR SKIES / LONG SIGHTLINE',
    skyTop: 0x4f9fe8,
    skyHorizon: 0xffd9a3,
    skyLow: 0xb6c8d8,
    skyGlow: 0xffb15c,
    glowStrength: 0.32,
    bandStrength: 0.2,
    fog: 0xc3d2df,
    fogNear: 95,
    fogFar: 560,
    hemiSky: 0xd7e8ff,
    hemiGround: 0x8a7660,
    hemiIntensity: 2.1,
    sunColor: 0xffcf7d,
    sunIntensity: 2.9,
    rimColor: 0xffb06a,
    rimIntensity: 0.5,
    starOpacity: 0,
    moonOpacity: 0,
    sunOpacity: 0.8,
    hazeColor: 0xffd9a3,
    hazeOpacity: 0.2,
    backdropNear: 0x6d7f96,
    backdropFar: 0x8a9cb0,
    backdropGround: 0x8c9aa8,
    roadAsphalt: 0xffffff,
    roadDirt: 0xd9b98f,
    roadGlow: 0.02,
    roadLight: true,
    mark: 0x6e685c,
    sideAsphalt: 0x6a5947,
    sideDirt: 0x8a6a4a,
    prop: 0xffffff,
    headlight: 26,
    cone: 0.006,
    headColor: 0xeaf5ff,
    exposure: 1.3,
    snow: 0,
    rain: 0,
  },
  snow: {
    key: 'snow',
    label: 'SNOWFALL',
    accent: '#bfe5ff',
    hint: 'NIGHT SNOW / WHITEOUT',
    skyTop: 0x081426,
    skyHorizon: 0x2a4a70,
    skyLow: 0x0a1220,
    skyGlow: 0x9fc8ff,
    glowStrength: 0.14,
    bandStrength: 0.25,
    fog: 0xa9c2dd,
    fogNear: 26,
    fogFar: 200,
    hemiSky: 0xcfe4ff,
    hemiGround: 0x2a3142,
    hemiIntensity: 1.7,
    sunColor: 0xd9e9ff,
    sunIntensity: 1.9,
    rimColor: 0x8fb8ff,
    rimIntensity: 0.25,
    starOpacity: 0.12,
    moonOpacity: 0.4,
    sunOpacity: 0,
    hazeColor: 0xbfe0ff,
    hazeOpacity: 0.12,
    backdropNear: 0x1a2740,
    backdropFar: 0x263a5a,
    backdropGround: 0x8a9bb0,
    roadAsphalt: 0xf2f7ff,
    roadDirt: 0xd8c8b2,
    roadGlow: 0.03,
    roadLight: true,
    mark: 0x5d6570,
    sideAsphalt: 0x93a3b7,
    sideDirt: 0x9c8f7c,
    prop: 0xdfe9f5,
    headlight: 240,
    cone: 0.045,
    headColor: 0xdcecff,
    exposure: 1.24,
    snow: 0.9,
    rain: 0,
  },
};

export function weatherForLeg(leg = 1) {
  return WEATHER_ORDER[((Math.max(1, leg) - 1) % WEATHER_ORDER.length)];
}

function color(hex) {
  return new THREE.Color(hex);
}

export class WeatherSystem {
  constructor(scene, world, audio) {
    this.scene = scene;
    this.world = world;
    this.audio = audio;
    this.key = 'night';
    this.stage = 'ASPHALT';
    this.time = 0;
    this.flash = 0;
    this.lightningCd = 7 + Math.random() * 6;
    this.flashEl = document.getElementById('weather-flash');
    this.current = this.buildState(WEATHER.night);
    this.target = this.buildState(WEATHER.night);

    this.snow = this.createSnow();
    this.rain = this.createRain();
    this.scene.add(this.snow.points, this.rain.lines);

    this.sun = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: world.glowTexture,
        color: 0xffe2a8,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      })
    );
    this.sun.position.set(-160, 178, -520);
    this.sun.scale.set(155, 155, 1);
    world.skyGroup.add(this.sun);
    this.apply();
  }

  buildState(preset) {
    const dirt = this.stage === 'DIRT';
    return {
      skyTop: color(preset.skyTop),
      skyHorizon: color(preset.skyHorizon),
      skyLow: color(preset.skyLow),
      skyGlow: color(preset.skyGlow),
      glowStrength: preset.glowStrength,
      bandStrength: preset.bandStrength,
      fog: color(preset.fog),
      fogNear: preset.fogNear,
      fogFar: preset.fogFar,
      hemiSky: color(preset.hemiSky),
      hemiGround: color(preset.hemiGround),
      hemiIntensity: preset.hemiIntensity,
      sunColor: color(preset.sunColor),
      sunIntensity: preset.sunIntensity,
      rimColor: color(preset.rimColor),
      rimIntensity: preset.rimIntensity,
      starOpacity: preset.starOpacity,
      moonOpacity: preset.moonOpacity,
      sunOpacity: preset.sunOpacity,
      hazeColor: color(preset.hazeColor),
      hazeOpacity: preset.hazeOpacity,
      backdropNear: color(preset.backdropNear),
      backdropFar: color(preset.backdropFar),
      backdropGround: color(preset.backdropGround),
      road: color(dirt ? preset.roadDirt : preset.roadAsphalt),
      roadGlow: preset.roadGlow,
      roadLight: preset.roadLight,
      mark: color(preset.mark),
      side: color(dirt ? preset.sideDirt : preset.sideAsphalt),
      prop: color(preset.prop),
      headlight: preset.headlight,
      cone: preset.cone,
      headColor: color(preset.headColor),
      exposure: preset.exposure,
      snow: preset.snow,
      rain: preset.rain,
    };
  }

  setStage(stage) {
    const next = stage.includes('DIRT') ? 'DIRT' : 'ASPHALT';
    if (next === this.stage) return;
    this.stage = next;
    this.target = this.buildState(WEATHER[this.key]);
  }

  set(key, instant = false) {
    const preset = WEATHER[key] || WEATHER.night;
    this.key = preset.key;
    this.target = this.buildState(preset);
    if (instant) {
      this.current = this.buildState(preset);
      this.apply();
      this.snow.mat.opacity = this.current.snow;
      this.rain.mat.opacity = this.current.rain * 0.55;
      this.snow.points.visible = this.current.snow > 0.01;
      this.rain.lines.visible = this.current.rain > 0.01;
      if (this.flashEl) this.flashEl.style.opacity = '0';
      this.flash = 0;
    }
  }

  createSnow() {
    const count = 1100;
    const positions = new Float32Array(count * 3);
    const data = [];
    for (let i = 0; i < count; i += 1) {
      data.push({
        x: (Math.random() - 0.5) * 150,
        y: 6 + Math.random() * 48,
        z: -Math.random() * 190,
        fall: 2.4 + Math.random() * 4.2,
        sway: Math.random() * Math.PI * 2,
      });
      positions[i * 3] = data[i].x;
      positions[i * 3 + 1] = data[i].y;
      positions[i * 3 + 2] = data[i].z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: this.world.glowTexture,
      color: 0xeaf6ff,
      size: 0.58,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      sizeAttenuation: true,
      fog: true,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.visible = false;
    return { points, geo, mat, data, positions };
  }

  createRain() {
    const count = 650;
    const positions = new Float32Array(count * 6);
    const data = [];
    for (let i = 0; i < count; i += 1) {
      const d = {
        x: (Math.random() - 0.5) * 120,
        y: 4 + Math.random() * 46,
        z: -Math.random() * 190,
        fall: 44 + Math.random() * 26,
      };
      data.push(d);
      positions[i * 6] = d.x;
      positions[i * 6 + 1] = d.y;
      positions[i * 6 + 2] = d.z;
      positions[i * 6 + 3] = d.x + 0.25;
      positions[i * 6 + 4] = d.y + 1.25;
      positions[i * 6 + 5] = d.z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0x9fc4ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: true,
    });
    const lines = new THREE.LineSegments(geo, mat);
    lines.frustumCulled = false;
    lines.visible = false;
    return { lines, geo, mat, data, positions };
  }

  resetSnow(d, playerX, playerZ) {
    d.x = playerX + (Math.random() - 0.5) * 150;
    d.y = 14 + Math.random() * 42;
    d.z = playerZ + (Math.random() * 210 - 185);
    d.fall = 2.4 + Math.random() * 4.2;
  }

  resetRain(d, playerX, playerZ) {
    d.x = playerX + (Math.random() - 0.5) * 120;
    d.y = 12 + Math.random() * 44;
    d.z = playerZ + (Math.random() * 210 - 185);
    d.fall = 44 + Math.random() * 26;
  }

  updateParticles(dt, camera) {
    const playerX = camera.position.x;
    const playerZ = camera.position.z - 8;
    const snow = this.snow;
    const rain = this.rain;
    const snowOn = this.current.snow > 0.01;
    const rainOn = this.current.rain > 0.01;

    snow.points.visible = snowOn;
    rain.lines.visible = rainOn;

    if (snowOn) {
      snow.mat.opacity = this.current.snow * 0.95;
      const pos = snow.positions;
      for (let i = 0; i < snow.data.length; i += 1) {
        const d = snow.data[i];
        d.y -= d.fall * dt;
        d.x += (2.2 + Math.sin(this.time * 0.8 + d.sway) * 0.7) * dt;
        const dz = d.z - playerZ;
        if (d.y < -3 || dz > 32 || dz < -200 || Math.abs(d.x - playerX) > 82) {
          this.resetSnow(d, playerX, playerZ);
        }
        pos[i * 3] = d.x;
        pos[i * 3 + 1] = d.y;
        pos[i * 3 + 2] = d.z;
      }
      snow.geo.attributes.position.needsUpdate = true;
    }

    if (rainOn) {
      rain.mat.opacity = this.current.rain * 0.55;
      const pos = rain.positions;
      for (let i = 0; i < rain.data.length; i += 1) {
        const d = rain.data[i];
        d.y -= d.fall * dt;
        d.x += 7 * dt;
        const dz = d.z - playerZ;
        if (d.y < -3 || dz > 32 || dz < -210 || Math.abs(d.x - playerX) > 78) {
          this.resetRain(d, playerX, playerZ);
        }
        const j = i * 6;
        pos[j] = d.x;
        pos[j + 1] = d.y;
        pos[j + 2] = d.z;
        pos[j + 3] = d.x + 0.28;
        pos[j + 4] = d.y + 1.35;
        pos[j + 5] = d.z;
      }
      rain.geo.attributes.position.needsUpdate = true;
    }
  }

  update(dt, camera, player) {
    this.time += dt;
    const k = 1 - Math.exp(-dt * 1.9);
    const c = this.current;
    const t = this.target;
    for (const key of [
      'skyTop',
      'skyHorizon',
      'skyLow',
      'skyGlow',
      'fog',
      'hemiSky',
      'hemiGround',
      'sunColor',
      'rimColor',
      'hazeColor',
      'backdropNear',
      'backdropFar',
      'backdropGround',
      'road',
      'mark',
      'side',
      'prop',
      'headColor',
    ]) {
      c[key].lerp(t[key], k);
    }
    for (const key of [
      'glowStrength',
      'bandStrength',
      'fogNear',
      'fogFar',
      'hemiIntensity',
      'sunIntensity',
      'rimIntensity',
      'starOpacity',
      'moonOpacity',
      'sunOpacity',
      'hazeOpacity',
      'headlight',
      'cone',
      'exposure',
      'roadGlow',
      'snow',
      'rain',
    ]) {
      c[key] += (t[key] - c[key]) * k;
    }
    c.roadLight = t.roadLight;

    this.apply();
    if (player) {
      for (const spot of player.spotlights) {
        spot.intensity = c.headlight;
        spot.color.copy(c.headColor);
      }
      player.coneMat.opacity = c.cone;
      player.coneMat.color.copy(c.headColor);
    }

    if (this.key === 'storm' && c.rain > 0.25) {
      this.lightningCd -= dt;
      if (this.lightningCd <= 0) {
        this.flash = 1.25;
        this.lightningCd = 6.5 + Math.random() * 8.5;
        if (this.audio) this.audio.thunder(0.3 + Math.random() * 0.9);
      }
    }
    this.flash = Math.max(0, this.flash - dt * 2.6);
    if (this.flashEl) this.flashEl.style.opacity = String(Math.min(0.88, this.flash * 0.8));

    this.updateParticles(dt, camera);
  }

  apply() {
    const w = this.world;
    const c = this.current;
    const u = w.skyUniforms;
    if (u) {
      u.topColor.value.copy(c.skyTop);
      u.horizonColor.value.copy(c.skyHorizon);
      u.lowColor.value.copy(c.skyLow);
      u.glowColor.value.copy(c.skyGlow);
      u.glowStrength.value = c.glowStrength;
      u.bandStrength.value = c.bandStrength;
      u.flash.value = this.flash * 0.5;
    }
    w.stars.material.opacity = c.starOpacity;
    w.moon.material.opacity = c.moonOpacity;
    this.sun.material.opacity = c.sunOpacity;
    this.sun.material.color.copy(c.sunColor);
    w.hazeMat.color.copy(c.hazeColor);
    w.hazeMat.opacity = c.hazeOpacity;
    w.hemi.color.copy(c.hemiSky);
    w.hemi.groundColor.copy(c.hemiGround);
    w.hemi.intensity = c.hemiIntensity + this.flash * 2.2;
    w.sunLight.color.copy(c.sunColor);
    w.sunLight.intensity = c.sunIntensity + this.flash * 3.4;
    w.rimLight.color.copy(c.rimColor);
    w.rimLight.intensity = c.rimIntensity;
    w.scene.fog.color.copy(c.fog);
    w.scene.fog.near = c.fogNear;
    w.scene.fog.far = c.fogFar;
    w.scene.background.copy(c.fog);
    const roadMap = c.roadLight ? w.asphaltTextureLight : w.asphaltTexture;
    if (w.asphaltMat.map !== roadMap) {
      w.asphaltMat.map = roadMap;
      w.asphaltMat.needsUpdate = true;
    }
    w.asphaltMat.color.copy(c.road);
    w.asphaltMat.emissive.copy(c.road);
    w.asphaltMat.emissiveIntensity = c.roadGlow;
    w.dirtRoadMat.color.copy(c.road);
    w.dirtRoadMat.emissive.copy(c.road);
    w.dirtRoadMat.emissiveIntensity = c.roadGlow;
    w.paintMat.color.copy(c.mark);
    w.sideMat.color.copy(c.side);
    w.propMat.color.copy(c.prop);
    w.backdropMats.near.color.copy(c.backdropNear);
    w.backdropMats.far.color.copy(c.backdropFar);
    w.backdropMats.ground.color.copy(c.backdropGround);
    w.renderer.toneMappingExposure = c.exposure;
  }
}
