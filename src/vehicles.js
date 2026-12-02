import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeGlowTexture } from './world.js';

export const RIVAL_TYPES = {
  sedan: { w: 1.92, l: 4.5, h: 1.45, hp: 44, minSpeed: 24, maxSpeed: 38, weight: 1 },
  muscle: { w: 2.06, l: 4.85, h: 1.32, hp: 54, minSpeed: 27, maxSpeed: 43, weight: 1.1 },
  truck: { w: 2.24, l: 6.2, h: 2.05, hp: 86, minSpeed: 22, maxSpeed: 33, weight: 1.6 },
  buggy: { w: 2.0, l: 3.95, h: 1.5, hp: 36, minSpeed: 28, maxSpeed: 46, weight: 0.9 },
  raider: { w: 2.02, l: 4.7, h: 1.7, hp: 62, minSpeed: 25, maxSpeed: 40, weight: 1.15 },
};

const PALETTES = [
  { paint: 0x8d3243, paint2: 0xd1583f, accent: 0xffb24a },
  { paint: 0x2c5c72, paint2: 0x4f9a9d, accent: 0x62f0ff },
  { paint: 0x5a446e, paint2: 0x9b6fb3, accent: 0xa77bff },
  { paint: 0x676b33, paint2: 0xa3a84f, accent: 0xc9ff5d },
  { paint: 0x7c3b23, paint2: 0xc46f3c, accent: 0xff6b3d },
  { paint: 0x34405c, paint2: 0x667b9e, accent: 0x9dc8ff },
  { paint: 0x6e2a36, paint2: 0xb34b63, accent: 0xff2e78 },
  { paint: 0x3e4a44, paint2: 0x6e8071, accent: 0x9fffc8 },
];

const bodyMat = new THREE.MeshStandardMaterial({
  vertexColors: true,
  flatShading: true,
  roughness: 0.48,
  metalness: 0.38,
});
const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const shadowMat = new THREE.MeshBasicMaterial({
  map: makeGlowTexture(),
  color: 0x000000,
  transparent: true,
  opacity: 0.62,
  depthWrite: false,
});
const rivalGlowMat = new THREE.MeshBasicMaterial({
  map: shadowMat.map,
  color: 0xff2e44,
  transparent: true,
  opacity: 0.3,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  toneMapped: false,
});

const geoCache = new Map();

function colorize(geom, color) {
  const g = geom.index ? geom.toNonIndexed() : geom;
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  const count = g.getAttribute('position').count;
  const c = new THREE.Color(color);
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  if (g.getAttribute('uv')) g.deleteAttribute('uv');
  return g;
}

function matrix(x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz)
  );
}

function box(parts, color, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
  const g = colorize(new THREE.BoxGeometry(w, h, d), color);
  g.applyMatrix4(matrix(x, y, z, 1, 1, 1, rx, ry, rz));
  parts.push(g);
}

function cyl(parts, color, r, h, x, y, z, rx = 0, ry = 0, rz = 0, seg = 8) {
  const g = colorize(new THREE.CylinderGeometry(r, r, h, seg), color);
  g.applyMatrix4(matrix(x, y, z, 1, 1, 1, rx, ry, rz));
  parts.push(g);
}

function wheel(parts, x, y, z, r = 0.34, width = 0.26, color = 0x0b0d12, rim = 0x6b7280) {
  cyl(parts, color, r, width, x, y, z, 0, 0, Math.PI / 2, 10);
  cyl(parts, rim, r * 0.52, width + 0.012, x, y, z, 0, 0, Math.PI / 2, 8);
}

function buildRivalGeo(type, paletteIndex) {
  const key = `${type}:${paletteIndex}`;
  if (geoCache.has(key)) return geoCache.get(key);
  const def = RIVAL_TYPES[type];
  const pal = PALETTES[paletteIndex % PALETTES.length];
  const { w, l } = def;
  const body = [];
  const lights = [];

  box(body, 0x090b12, w * 0.94, 0.2, l * 0.96, 0, 0.27, 0);
  box(body, pal.paint, w, 0.48, l, 0, 0.61, 0);
  box(body, pal.paint2, w * 0.9, 0.14, l * 0.32, 0, 0.9, -l * 0.32);
  box(body, 0x070c15, w * 0.72, 0.4, l * 0.31, 0, 1.05, 0.05);
  box(body, pal.paint, w * 0.66, 0.15, l * 0.27, 0, 1.29, 0.08);
  box(body, pal.paint2, w * 0.08, 0.02, l * 0.22, 0, 1.37, 0.08);
  box(body, 0x080a10, w * 0.96, 0.16, 0.22, 0, 0.44, -l / 2 + 0.02);
  box(body, 0x080a10, w * 0.96, 0.16, 0.22, 0, 0.44, l / 2 - 0.02);

  if (type === 'muscle') {
    box(body, pal.paint2, w * 0.4, 0.12, 0.55, 0, 0.96, -l * 0.4);
    box(body, 0x080a10, w * 0.94, 0.07, 0.44, 0, 1.19, l * 0.43);
    box(body, 0x080a10, 0.08, 0.3, 0.08, -w * 0.4, 1.02, l * 0.43);
    box(body, 0x080a10, 0.08, 0.3, 0.08, w * 0.4, 1.02, l * 0.43);
  }
  if (type === 'truck') {
    box(body, 0x121722, w * 1.02, 1.15, l * 0.5, 0, 1.45, l * 0.2);
    box(body, pal.paint, w * 0.98, 0.5, l * 0.35, 0, 0.86, -l * 0.3);
    box(body, 0x070c15, w * 0.7, 0.38, l * 0.22, 0, 1.26, -l * 0.32);
    box(body, 0x2a1b12, w * 0.9, 0.06, l * 0.48, 0, 2.03, l * 0.2);
    for (let i = -1; i <= 1; i += 1) {
      box(lights, 0xffb24a, 0.16, 0.1, 0.06, i * 0.42, 2.09, l * 0.2 - l * 0.23);
    }
  }
  if (type === 'buggy') {
    box(body, pal.paint2, w * 0.84, 0.18, l * 0.4, 0, 1.34, 0.05);
    for (const sx of [-1, 1]) {
      box(body, 0x0b0e15, 0.09, 0.55, 0.09, sx * w * 0.42, 1.3, -l * 0.12, 0, 0, 0.18);
      box(body, 0x0b0e15, 0.09, 0.55, 0.09, sx * w * 0.42, 1.3, l * 0.32, 0, 0, -0.18);
      box(body, 0x0b0e15, 0.08, 0.08, l * 0.48, sx * w * 0.42, 1.55, l * 0.1);
    }
  }
  if (type === 'raider') {
    box(body, 0x11151f, 0.72, 0.34, 0.85, 0, 1.55, 0.05);
    cyl(body, 0x3a3f4b, 0.17, 0.42, 0, 1.77, 0.05, 0, 0, 0, 6);
    box(body, 0x242a36, 0.16, 0.16, 0.9, 0, 1.79, 0.45);
    box(body, 0x242a36, 0.44, 0.16, 0.18, 0, 1.79, 0.86);
    box(body, pal.accent, 0.2, 0.05, 0.1, 0, 1.86, 0.9);
    for (const sx of [-1, 1]) {
      box(body, 0x191d27, 0.24, 0.22, 0.56, sx * 0.62, 1.48, l * 0.36);
      box(lights, 0xff3b3b, 0.1, 0.1, 0.1, sx * 0.62, 1.48, l * 0.64);
    }
  }

  wheel(body, -w / 2 + 0.02, 0.36, -l * 0.31, type === 'buggy' ? 0.42 : 0.34, 0.26);
  wheel(body, w / 2 - 0.02, 0.36, -l * 0.31, type === 'buggy' ? 0.42 : 0.34, 0.26);
  wheel(body, -w / 2 + 0.02, 0.36, l * 0.31, type === 'buggy' ? 0.42 : 0.34, 0.26);
  wheel(body, w / 2 - 0.02, 0.36, l * 0.31, type === 'buggy' ? 0.42 : 0.34, 0.26);

  for (const sx of [-1, 1]) {
    box(lights, 0xd8ecff, 0.32, 0.13, 0.07, sx * w * 0.3, 0.73, -l / 2 - 0.01);
    box(lights, 0xff2a38, 0.3, 0.12, 0.07, sx * w * 0.31, 0.73, l / 2 + 0.01);
  }

  const bodyGeo = mergeGeometries(body, false);
  const lightGeo = mergeGeometries(lights, false);
  const out = { bodyGeo, lightGeo, def };
  geoCache.set(key, out);
  return out;
}

export function createRival(type, paletteIndex) {
  const { bodyGeo, lightGeo, def } = buildRivalGeo(type, paletteIndex);
  const group = new THREE.Group();
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.frustumCulled = true;
  group.add(body);
  const lights = new THREE.Mesh(lightGeo, lightMat);
  group.add(lights);

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(def.w * 2.1, def.l * 1.35), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  group.add(shadow);

  if (type === 'raider') {
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(def.w * 1.6, def.l * 0.9), rivalGlowMat);
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.03;
    group.add(glow);
  }

  return { group, body, lights, def, type, paletteIndex };
}

export function createPlayerCar(wrap) {
  const root = new THREE.Group();
  const suspension = new THREE.Group();
  root.add(suspension);

  const paintMat = new THREE.MeshStandardMaterial({
    color: wrap.paint,
    roughness: 0.26,
    metalness: 0.58,
    flatShading: true,
    emissive: new THREE.Color(wrap.paint).multiplyScalar(0.08),
  });
  const paint2Mat = new THREE.MeshStandardMaterial({
    color: wrap.paint2,
    roughness: 0.22,
    metalness: 0.66,
    flatShading: true,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.55, flatShading: true });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12, metalness: 0.7, flatShading: true });
  const accentMat = new THREE.MeshBasicMaterial({ color: wrap.accent, toneMapped: false });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xe6f4ff, toneMapped: false });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2138, toneMapped: false });

  const paint = [];
  const paint2 = [];
  const dark = [];
  const glass = [];
  const accent = [];
  const head = [];
  const tail = [];

  box(paint, 0xffffff, 2.0, 0.46, 4.55, 0, 0.62, 0);
  box(paint, 0xffffff, 1.9, 0.2, 1.5, 0, 0.88, -1.55, -0.1);
  box(paint, 0xffffff, 1.44, 0.13, 1.45, 0, 1.42, 0.12);
  box(paint, 0xffffff, 1.72, 0.36, 0.55, 0, 0.86, 2.0);
  box(paint2, 0xffffff, 0.36, 0.06, 3.4, 0, 0.86, -0.1);
  box(paint2, 0xffffff, 1.86, 0.08, 0.4, 0, 1.25, 2.18);

  box(dark, 0x111111, 1.9, 0.16, 4.3, 0, 0.36, 0);
  box(dark, 0x111111, 1.96, 0.2, 0.3, 0, 0.43, -2.27);
  box(dark, 0x111111, 1.96, 0.2, 0.3, 0, 0.43, 2.27);
  box(dark, 0x111111, 0.08, 0.28, 0.08, -0.82, 1.14, 2.18);
  box(dark, 0x111111, 0.08, 0.28, 0.08, 0.82, 1.14, 2.18);
  box(dark, 0x111111, 0.14, 0.06, 0.34, -1.02, 0.55, -0.1);
  box(dark, 0x111111, 0.14, 0.06, 0.34, 1.02, 0.55, -0.1);
  box(dark, 0x111111, 1.9, 0.05, 0.5, 0, 0.4, 2.2);

  box(glass, 0x06111e, 1.5, 0.45, 1.42, 0, 1.12, 0.1);
  box(glass, 0x06111e, 1.4, 0.28, 0.7, 0, 1.04, -0.8, -0.34);

  wheel(dark, -1.0, 0.38, -1.4, 0.4, 0.32, 0x080a0f, 0x768093);
  wheel(dark, 1.0, 0.38, -1.4, 0.4, 0.32, 0x080a0f, 0x768093);
  wheel(dark, -1.0, 0.38, 1.4, 0.4, 0.32, 0x080a0f, 0x768093);
  wheel(dark, 1.0, 0.38, 1.4, 0.4, 0.32, 0x080a0f, 0x768093);

  box(accent, 0xffffff, 0.05, 0.06, 3.15, -1.02, 0.56, 0.0);
  box(accent, 0xffffff, 0.05, 0.06, 3.15, 1.02, 0.56, 0.0);
  box(accent, 0xffffff, 1.4, 0.05, 0.1, 0, 0.82, -2.3);
  box(accent, 0xffffff, 1.2, 0.05, 0.08, 0, 1.44, 2.28);
  box(accent, 0xffffff, 0.12, 0.16, 0.12, -1.02, 0.85, 1.0);
  box(accent, 0xffffff, 0.12, 0.16, 0.12, 1.02, 0.85, 1.0);

  for (const sx of [-1, 1]) {
    box(head, 0xffffff, 0.4, 0.14, 0.06, sx * 0.62, 0.78, -2.31);
    box(head, 0xffffff, 0.24, 0.07, 0.05, sx * 0.62, 0.91, -2.28);
    box(tail, 0xffffff, 0.5, 0.1, 0.06, sx * 0.66, 0.79, 2.31);
  }
  box(tail, 0xffffff, 1.15, 0.035, 0.05, 0, 0.9, 2.31);

  const meshes = [];
  const addMesh = (parts, material, name) => {
    if (!parts.length) return null;
    const geo = mergeGeometries(parts, false);
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = name;
    suspension.add(mesh);
    meshes.push(mesh);
    return mesh;
  };
  const paintMesh = addMesh(paint, paintMat, 'paint');
  const paint2Mesh = addMesh(paint2, paint2Mat, 'paint2');
  addMesh(dark, darkMat, 'dark');
  addMesh(glass, glassMat, 'glass');
  addMesh(accent, accentMat, 'accent');
  addMesh(head, headMat, 'headlights');
  addMesh(tail, tailMat, 'taillights');

  const glowTex = shadowMat.map;
  const underglowMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: wrap.glow,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const underglow = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 5.8), underglowMat);
  underglow.rotation.x = -Math.PI / 2;
  underglow.position.y = 0.04;
  suspension.add(underglow);

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 6.0), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  const spriteMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xdff2ff,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const sprites = [];
  for (const sx of [-1, 1]) {
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.set(sx * 0.62, 0.8, -2.32);
    sprite.scale.set(1.5, 1.1, 1);
    suspension.add(sprite);
    sprites.push(sprite);
  }
  const tailGlowMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xff2038,
    transparent: true,
    opacity: 0.6,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const tailGlow = new THREE.Sprite(tailGlowMat);
  tailGlow.position.set(0, 0.8, 2.34);
  tailGlow.scale.set(2.2, 0.9, 1);
  suspension.add(tailGlow);

  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xcfe9ff,
    transparent: true,
    opacity: 0.055,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const cones = [];
  for (const sx of [-1, 1]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(7.2, 42, 14, 1, true), coneMat);
    cone.rotation.x = Math.PI / 2;
    cone.position.set(sx * 0.62, 0.38, -23.2);
    root.add(cone);
    cones.push(cone);
  }

  const spotlights = [];
  for (const sx of [-1, 1]) {
    const spot = new THREE.SpotLight(0xd4e9ff, 260, 135, 0.36, 0.62, 1.25);
    spot.position.set(sx * 0.62, 0.78, -2.2);
    spot.target.position.set(sx * 1.6, -1.4, -62);
    spot.castShadow = false;
    root.add(spot);
    root.add(spot.target);
    spotlights.push(spot);
  }

  const underLight = new THREE.PointLight(wrap.glow, 9, 12, 2);
  underLight.position.set(0, 0.5, 0);
  root.add(underLight);

  const car = {
    group: root,
    suspension,
    shadow,
    paintMat,
    paint2Mat,
    accentMat,
    underglowMat,
    spriteMat,
    tailGlowMat,
    coneMat,
    spotlights,
    underLight,
    sprites,
    cones,
    meshes,
    paintMesh,
    paint2Mesh,
    glowTex,
    wrap,
    width: 2.0,
    length: 4.6,
  };
  setPlayerWrap(car, wrap);
  return car;
}

export function setPlayerWrap(car, wrap) {
  car.wrap = wrap;
  car.paintMat.color.setHex(wrap.paint);
  car.paintMat.emissive.setHex(wrap.paint).multiplyScalar(0.08);
  car.paint2Mat.color.setHex(wrap.paint2);
  car.accentMat.color.setHex(wrap.accent);
  car.underglowMat.color.setHex(wrap.glow);
  car.underLight.color.setHex(wrap.glow);
  car.tailGlowMat.color.setHex(0xff2038);
  car.spriteMat.color.setHex(0xdff2ff);
}

export function createBoss(node) {
  const group = new THREE.Group();
  const def = RIVAL_TYPES.truck;
  const w = def.w * 1.45;
  const l = def.l * 1.35;
  const parts = [];
  const lights = [];

  box(parts, 0x171b26, w, 0.7, l, 0, 0.72, 0);
  box(parts, 0x242c3d, w * 1.04, 0.7, l * 0.55, 0, 1.55, l * 0.16);
  box(parts, 0x0c1018, w * 0.98, 0.34, l * 0.9, 0, 1.16, 0);
  box(parts, 0x2b1017, w * 0.98, 0.16, l * 0.92, 0, 0.98, 0);
  box(parts, 0x3a4356, w * 0.72, 0.48, l * 0.24, 0, 1.58, -l * 0.33);
  box(parts, 0x0a0e17, w * 0.6, 0.34, l * 0.16, 0, 1.82, -l * 0.34);
  box(parts, 0x10141e, w * 1.08, 0.5, 0.7, 0, 0.95, -l * 0.53);
  box(parts, 0x10141e, w * 1.08, 0.5, 0.7, 0, 0.95, l * 0.53);
  for (const sx of [-1, 1]) {
    box(parts, 0x1e2534, 0.5, 1.6, 1.5, sx * w * 0.52, 1.2, l * 0.12);
    box(parts, 0x8a2035, 0.52, 0.08, 1.55, sx * w * 0.52, 1.86, l * 0.12);
    box(lights, 0xff2e78, 0.1, 0.1, 0.1, sx * w * 0.45, 2.12, l * 0.3);
    box(lights, 0xff2e78, 0.1, 0.1, 0.1, sx * w * 0.45, 2.12, l * 0.1);
  }
  box(parts, 0x11151f, 1.2, 0.6, 1.3, 0, 2.35, l * 0.1);
  cyl(parts, 0x343a48, 0.25, 0.7, 0, 2.62, l * 0.1, 0, 0, 0, 6);
  box(parts, 0x202633, 0.22, 0.22, 1.5, 0, 2.64, l * 0.5);
  box(parts, 0x202633, 0.9, 0.22, 0.25, 0, 2.64, l * 0.95);

  for (const sx of [-1, 1]) {
    wheel(parts, sx * (w / 2), 0.55, -l * 0.34, 0.55, 0.4, 0x07090d, 0x727d91);
    wheel(parts, sx * (w / 2), 0.55, l * 0.34, 0.55, 0.4, 0x07090d, 0x727d91);
    box(lights, 0xf2f8ff, 0.5, 0.16, 0.08, sx * w * 0.34, 0.98, -l / 2 - 0.01);
    box(lights, 0xff1f3c, 0.46, 0.16, 0.08, sx * w * 0.34, 0.98, l / 2 + 0.01);
  }
  box(lights, 0xff2e78, w * 0.75, 0.05, 0.06, 0, 1.03, l / 2 + 0.02);

  const bodyGeo = mergeGeometries(parts, false);
  const lightGeo = mergeGeometries(lights, false);
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  group.add(body);
  group.add(new THREE.Mesh(lightGeo, lightMat));

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(w * 2.4, l * 1.35), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  const glow = new THREE.Mesh(new THREE.PlaneGeometry(w * 2.0, l * 1.1), rivalGlowMat);
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.04;
  group.add(glow);

  const warningMat = new THREE.MeshBasicMaterial({ color: 0xff2e78, toneMapped: false, transparent: true, opacity: 0.85 });
  for (const sx of [-1, 1]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.6), warningMat);
    bar.position.set(sx * w * 0.42, 2.45, -l * 0.2);
    group.add(bar);
  }

  return {
    group,
    body,
    def: { ...def, w, l, hp: node.boss?.hp || 520 },
    width: w,
    length: l,
    name: node.boss?.name || 'BOSS',
    node,
  };
}
