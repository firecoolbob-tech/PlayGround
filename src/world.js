import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const TILE_LEN = 32;
export const TILE_COUNT = 30;
export const LANE_X = [-5.45, -1.82, 1.82, 5.45];
export const ROAD_HALF = 7.6;

export function heightAt(s) {
  return Math.sin(s * 0.0115) * 2.5 + Math.sin(s * 0.029 + 1.1) * 0.85 + Math.sin(s * 0.0042) * 1.7;
}

export function slopeAt(s) {
  const d = 0.6;
  return (heightAt(s + d) - heightAt(s - d)) / (2 * d);
}

export function terrainSideY(s, x) {
  const d = Math.max(0, Math.abs(x) - ROAD_HALF);
  const ramp = Math.min(1, d / 8);
  return heightAt(s) + ramp * (Math.sin(x * 0.11 + s * 0.045) * 0.9 + Math.sin(s * 0.08 + x * 0.03) * 0.4 + 0.35) + (d > 0 ? 0.12 : 0);
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTexture(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  draw(ctx, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function makeAsphaltTexture(base = '#3c3f49', shades = [92, 54, 34]) {
  return canvasTexture(512, (ctx, size) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 16000; i += 1) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const v = Math.random();
      const shade = v > 0.7 ? shades[0] : v > 0.4 ? shades[1] : shades[2];
      ctx.fillStyle = `rgba(${shade},${shade + 2},${shade + 6},${0.16 + Math.random() * 0.3})`;
      const r = Math.random() * 1.7 + 0.3;
      ctx.fillRect(x, y, r, r);
    }
    for (let i = 0; i < 18; i += 1) {
      ctx.strokeStyle = `rgba(20,21,26,${0.12 + Math.random() * 0.2})`;
      ctx.lineWidth = Math.random() * 2 + 0.4;
      ctx.beginPath();
      let x = Math.random() * size;
      let y = Math.random() * size;
      ctx.moveTo(x, y);
      for (let j = 0; j < 4; j += 1) {
        x += (Math.random() - 0.5) * 80;
        y += Math.random() * 50;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    const grd = ctx.createLinearGradient(0, 0, 0, size);
    grd.addColorStop(0, 'rgba(255,255,255,0.04)');
    grd.addColorStop(1, 'rgba(0,0,0,0.09)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, size, size);
  });
}

function makeDirtTexture() {
  return canvasTexture(512, (ctx, size) => {
    ctx.fillStyle = '#6c4d35';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 14000; i += 1) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const v = 60 + Math.random() * 90;
      ctx.fillStyle = `rgba(${v},${v * 0.72},${v * 0.48},${0.12 + Math.random() * 0.35})`;
      ctx.fillRect(x, y, Math.random() * 2.4 + 0.4, Math.random() * 1.4 + 0.4);
    }
    for (let i = 0; i < 8; i += 1) {
      const x = Math.random() * size;
      ctx.strokeStyle = `rgba(44,28,18,${0.25 + Math.random() * 0.25})`;
      ctx.lineWidth = 7 + Math.random() * 12;
      ctx.beginPath();
      ctx.moveTo(x, -10);
      ctx.bezierCurveTo(x + 20, size * 0.35, x - 25, size * 0.65, x + 6, size + 10);
      ctx.stroke();
    }
  });
}

export function makeGlowTexture() {
  return canvasTexture(128, (ctx, size) => {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.18, 'rgba(255,255,255,0.92)');
    g.addColorStop(0.46, 'rgba(255,255,255,0.26)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  });
}

function makeMoonTexture() {
  return canvasTexture(256, (ctx, size) => {
    const cx = size / 2;
    const glow = ctx.createRadialGradient(cx, cx, size * 0.12, cx, cx, size / 2);
    glow.addColorStop(0, 'rgba(190,215,255,0.42)');
    glow.addColorStop(0.4, 'rgba(130,170,255,0.12)');
    glow.addColorStop(1, 'rgba(100,140,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);
    const disc = ctx.createRadialGradient(cx - 14, cx - 16, 4, cx, cx, size * 0.28);
    disc.addColorStop(0, '#f4f7ff');
    disc.addColorStop(0.72, '#cdd8ee');
    disc.addColorStop(1, '#9aabc9');
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(cx, cx, size * 0.27, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(120,140,170,0.22)';
    const spots = [
      [0.43, 0.42, 0.055],
      [0.56, 0.36, 0.035],
      [0.5, 0.58, 0.065],
      [0.37, 0.56, 0.028],
      [0.6, 0.51, 0.022],
    ];
    for (const [x, y, r] of spots) {
      ctx.beginPath();
      ctx.arc(size * x, size * y, size * r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function addColor(geom, color) {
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
  return g;
}

function colored(geom, color, matrix) {
  const g = addColor(geom.clone(), color);
  if (matrix) g.applyMatrix4(matrix);
  if (g.getAttribute('uv')) g.deleteAttribute('uv');
  return g;
}

function composeMatrix(x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz)
  );
}

export class World {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.time = 0;
    this.stage = 'ASPHALT';
    this.stageType = 'ASPHALT';
    this.tiles = [];
    this.recycleSeed = 1;
    this.gate = null;
    this.tileCursor = 0;

    scene.fog = new THREE.Fog(0x070b16, 55, 380);
    const hemi = new THREE.HemisphereLight(0x40588f, 0x120e16, 1.15);
    scene.add(hemi);
    const moonLight = new THREE.DirectionalLight(0x9db7ff, 1.55);
    moonLight.position.set(-70, 110, 30);
    scene.add(moonLight);
    const rim = new THREE.DirectionalLight(0xff6a3a, 0.34);
    rim.position.set(60, 30, -80);
    scene.add(rim);
    this.hemi = hemi;
    this.sunLight = moonLight;
    this.rimLight = rim;

    this.asphaltTexture = makeAsphaltTexture();
    this.asphaltTextureLight = makeAsphaltTexture('#4f5661', [100, 72, 50]);
    this.dirtTexture = makeDirtTexture();
    this.glowTexture = makeGlowTexture();
    this.moonTexture = makeMoonTexture();

    this.asphaltMat = new THREE.MeshStandardMaterial({
      map: this.asphaltTexture,
      color: 0x9aa1ad,
      roughness: 0.7,
      metalness: 0.16,
    });
    this.dirtRoadMat = new THREE.MeshStandardMaterial({
      map: this.dirtTexture,
      color: 0x9a8a78,
      roughness: 0.98,
      metalness: 0.02,
    });
    this.roadMat = this.asphaltMat;
    this.sideMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0x5a4a3e,
      roughness: 1,
      metalness: 0,
      flatShading: true,
    });
    this.propMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.04,
      flatShading: true,
    });
    this.paintMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    this.paintDirtMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, color: 0xd6b48a });
    this.markMat = this.paintMat;

    this.skyGroup = new THREE.Group();
    scene.add(this.skyGroup);
    this.buildSky();
    this.buildBackdrop();
    this.buildTiles();
    this.setStage('ASPHALT');
  }

  buildSky() {
    const skyGeo = new THREE.SphereGeometry(720, 32, 18);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x04060e) },
        horizonColor: { value: new THREE.Color(0x1a2a4d) },
        lowColor: { value: new THREE.Color(0x05060b) },
        glowColor: { value: new THREE.Color(0xff5b32) },
        glowStrength: { value: 0.16 },
        bandStrength: { value: 0.7 },
        flash: { value: 0 },
      },
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        uniform vec3 lowColor;
        uniform vec3 glowColor;
        uniform float glowStrength;
        uniform float bandStrength;
        uniform float flash;
        varying vec3 vPos;
        void main() {
          vec3 n = normalize(vPos);
          float h = n.y;
          vec3 col = mix(horizonColor, topColor, smoothstep(-0.02, 0.62, h));
          col = mix(lowColor, col, smoothstep(-0.26, -0.01, h));
          float band = pow(max(0.0, 1.0 - abs(h) * 5.2), 2.2);
          float az = pow(max(0.0, dot(normalize(vec3(n.x, 0.0, n.z)), normalize(vec3(-0.25, 0.0, -1.0)))), 3.0);
          col += glowColor * band * glowStrength;
          col += vec3(0.16, 0.05, 0.03) * band * az * bandStrength;
          col += vec3(0.58, 0.7, 1.0) * flash * band;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.skyUniforms = skyMat.uniforms;
    this.skyGroup.add(this.skyMesh);

    const starCount = 1200;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const c = new THREE.Color();
    for (let i = 0; i < starCount; i += 1) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.02 + Math.random() * 0.96);
      const r = 650;
      positions[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      positions[i * 3 + 1] = Math.cos(phi) * r;
      positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
      const tint = Math.random();
      c.setHSL(tint > 0.85 ? 0.55 : tint > 0.7 ? 0.08 : 0.6, tint > 0.7 ? 0.5 : 0.18, 0.62 + Math.random() * 0.32);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.starMat = new THREE.PointsMaterial({
      size: 1.8,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
    });
    this.stars = new THREE.Points(starGeo, this.starMat);
    this.skyGroup.add(this.stars);

    const moonMat = new THREE.SpriteMaterial({
      map: this.moonTexture,
      color: 0xdce8ff,
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.95,
    });
    this.moon = new THREE.Sprite(moonMat);
    this.moon.position.set(-170, 128, -520);
    this.moon.scale.set(150, 150, 1);
    this.skyGroup.add(this.moon);

    const hazeMat = new THREE.SpriteMaterial({
      map: this.glowTexture,
      color: 0xff6a3a,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
    });
    const haze = new THREE.Sprite(hazeMat);
    haze.position.set(-40, 26, -610);
    haze.scale.set(560, 210, 1);
    this.skyGroup.add(haze);
    this.haze = haze;
    this.hazeMat = hazeMat;
  }

  buildBackdrop() {
    this.backdrop = new THREE.Group();
    this.scene.add(this.backdrop);
    const mat = new THREE.MeshBasicMaterial({ color: 0x0a1020, fog: true });
    const matFar = new THREE.MeshBasicMaterial({ color: 0x0c1428, fog: true });
    const groundMat = new THREE.MeshBasicMaterial({ color: 0x070a12, fog: true });
    this.backdropMats = { near: mat, far: matFar, ground: groundMat };
    const rng = mulberry32(1337);
    for (let i = 0; i < 22; i += 1) {
      const angle = (i / 22) * Math.PI * 2 + rng() * 0.2;
      const radius = 240 + rng() * 200;
      const h = 30 + rng() * 95;
      const top = 10 + rng() * 40;
      const geo = new THREE.CylinderGeometry(top, top * 2.6 + 14, h, 5 + Math.floor(rng() * 3), 1);
      const mesh = new THREE.Mesh(geo, i % 3 === 0 ? matFar : mat);
      mesh.position.set(Math.cos(angle) * radius, h * 0.28 - 26, Math.sin(angle) * radius);
      mesh.rotation.y = rng() * Math.PI;
      mesh.scale.x = 0.7 + rng() * 1.4;
      this.backdrop.add(mesh);
    }
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(620, 40),
      groundMat
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -7;
    this.backdrop.add(ground);
  }

  buildTiles() {
    for (let i = 0; i < TILE_COUNT; i += 1) {
      const group = new THREE.Group();
      this.scene.add(group);
      const tile = {
        z: 96 - i * TILE_LEN,
        group,
        s0: 0,
        geoms: [],
      };
      this.tiles.push(tile);
      this.rebuildTile(tile, i * 71 + 13);
    }
  }

  disposeTile(tile) {
    for (const child of tile.group.children) {
      if (child.geometry) child.geometry.dispose();
    }
    tile.group.clear();
  }

  rebuildTile(tile, seed) {
    this.disposeTile(tile);
    const z0 = tile.z;
    const s0 = -z0;
    tile.s0 = s0;
    const rng = mulberry32(seed);

    const roadGeo = this.makeRoadGeometry(z0);
    const road = new THREE.Mesh(roadGeo, this.roadMat);
    road.frustumCulled = true;
    tile.group.add(road);

    const sideGeo = this.makeSideGeometry(z0, rng);
    const side = new THREE.Mesh(sideGeo, this.sideMat);
    tile.group.add(side);

    const marks = this.makeMarkings(z0, rng);
    const marksMesh = new THREE.Mesh(marks, this.markMat);
    tile.group.add(marksMesh);

    const props = this.makeProps(z0, rng);
    if (props) {
      const propMesh = new THREE.Mesh(props, this.propMat);
      tile.group.add(propMesh);
    }
    tile.road = road;
    tile.marks = marksMesh;
  }

  makeRoadGeometry(z0) {
    const rows = 8;
    const xs = [-ROAD_HALF, 0, ROAD_HALF];
    const positions = [];
    const uvs = [];
    const indices = [];
    for (let r = 0; r <= rows; r += 1) {
      const t = r / rows;
      const z = z0 - t * TILE_LEN;
      const s = -z;
      for (let c = 0; c < xs.length; c += 1) {
        const x = xs[c];
        const crown = 0.075 * (1 - (x / ROAD_HALF) ** 2);
        positions.push(x, heightAt(s) + crown, z);
        uvs.push((x + ROAD_HALF) / 5.2, (t * TILE_LEN) / 5.2);
      }
    }
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < xs.length - 1; c += 1) {
        const a = r * xs.length + c;
        const b = a + 1;
        const d = (r + 1) * xs.length + c;
        const e = d + 1;
        indices.push(a, b, d, b, e, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  makeSideGeometry(z0, rng) {
    const rows = 8;
    const cols = [-1, 1];
    const xs = [ROAD_HALF, 11, 18, 30, 48, 82];
    const positions = [];
    const colors = [];
    const indices = [];
    let base = 0;
    const c = new THREE.Color();
    for (const side of cols) {
      for (let r = 0; r <= rows; r += 1) {
        const t = r / rows;
        const z = z0 - t * TILE_LEN;
        const s = -z;
        for (let i = 0; i < xs.length; i += 1) {
          const x = side * xs[i];
          const y = i === 0 ? heightAt(s) : terrainSideY(s, x) + (rng() - 0.5) * 0.16;
          positions.push(x, y, z);
          const shade = 0.42 + rng() * 0.2 - Math.min(0.16, i * 0.028);
          c.setRGB(shade, shade * 0.94, shade * 0.9);
          colors.push(c.r, c.g, c.b);
        }
      }
      for (let r = 0; r < rows; r += 1) {
        for (let i = 0; i < xs.length - 1; i += 1) {
          const a = base + r * xs.length + i;
          const b = a + 1;
          const d = base + (r + 1) * xs.length + i;
          const e = d + 1;
          if (side > 0) indices.push(a, b, d, b, e, d);
          else indices.push(a, d, b, b, d, e);
        }
      }
      base += (rows + 1) * xs.length;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  makeMarkings(z0, rng) {
    const geoms = [];
    const quad = (x1, x2, zNear, zFar, color, yOff = 0.045) => {
      const sNear = -zNear;
      const sFar = -zFar;
      const crown = 0.075 * (1 - (((x1 + x2) / 2) / ROAD_HALF) ** 2);
      const y1 = heightAt(sNear) + crown + yOff;
      const y2 = heightAt(sFar) + crown + yOff;
      const positions = [
        x1, y1, zNear,
        x2, y1, zNear,
        x1, y2, zFar,
        x2, y2, zFar,
      ];
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      g.setIndex([0, 1, 2, 1, 3, 2]);
      g.computeVertexNormals();
      const coloredG = addColor(g, color);
      coloredG.deleteAttribute('uv');
      return coloredG;
    };

    for (const x of [-3.82, 0, 3.82]) {
      for (let k = 0; k < TILE_LEN / 8; k += 1) {
        const a = 1.0 + k * 8;
        const b = a + 3.6;
        if (b > TILE_LEN) continue;
        geoms.push(quad(x - 0.075, x + 0.075, z0 - a, z0 - b, 0xc8c4b4));
      }
    }
    for (const x of [-ROAD_HALF + 0.12, ROAD_HALF - 0.12]) {
      for (let k = 0; k < 4; k += 1) {
        geoms.push(quad(x - 0.09, x + 0.09, z0 - k * 8, z0 - (k + 1) * 8, 0x8a6a42));
      }
    }

    for (const side of [-1, 1]) {
      for (let k = 0; k < 2; k += 1) {
        const z = z0 - 6 - k * 16;
        const s = -z;
        const y = terrainSideY(s, side * 8.4);
        const box = new THREE.BoxGeometry(0.16, 0.62, 0.16);
        geoms.push(colored(box, 0x8c7a62, composeMatrix(side * 8.35, y + 0.3, z)));
        const tip = new THREE.BoxGeometry(0.12, 0.16, 0.1);
        geoms.push(colored(tip, 0xffa24a, composeMatrix(side * 8.35, y + 0.63, z)));
      }
    }

    if (rng() > 0.55) {
      const side = rng() > 0.5 ? 1 : -1;
      const z = z0 - 10 - rng() * 12;
      const s = -z;
      const x = side * 9.6;
      const y = terrainSideY(s, x);
      geoms.push(colored(new THREE.BoxGeometry(0.09, 2.1, 0.09), 0x5d5a54, composeMatrix(x, y + 1.05, z)));
      geoms.push(colored(new THREE.BoxGeometry(1.15, 0.5, 0.06), 0xd9a24c, composeMatrix(x, y + 1.85, z)));
    }

    return mergeGeometries(geoms, false);
  }

  makeProps(z0, rng) {
    const geoms = [];
    const count = 2 + Math.floor(rng() * 4);
    for (let i = 0; i < count; i += 1) {
      const side = rng() > 0.5 ? 1 : -1;
      const x = side * (10.5 + rng() * 26);
      const z = z0 - rng() * TILE_LEN;
      const s = -z;
      const y = terrainSideY(s, x);
      const kind = rng();
      if (kind < 0.34) {
        const h = 1.6 + rng() * 1.6;
        geoms.push(colored(new THREE.CylinderGeometry(0.15, 0.24, h, 5), 0x26351f, composeMatrix(x, y + h / 2, z)));
        const armH = 0.42 + rng() * 0.4;
        geoms.push(
          colored(
            new THREE.BoxGeometry(0.22, armH, 0.22),
            0x2c3d23,
            composeMatrix(x + side * 0.28, y + h * 0.62, z, 1, 1, 1, 0, 0, side * 0.9)
          )
        );
        if (rng() > 0.5) {
          geoms.push(
            colored(
              new THREE.BoxGeometry(0.18, 0.38, 0.18),
              0x2c3d23,
              composeMatrix(x - side * 0.22, y + h * 0.46, z, 1, 1, 1, 0, 0, -side * 0.8)
            )
          );
        }
      } else if (kind < 0.62) {
        const r = 0.5 + rng() * 1.3;
        geoms.push(
          colored(
            new THREE.IcosahedronGeometry(r, 0),
            rng() > 0.5 ? 0x4a3b2c : 0x3c332c,
            composeMatrix(x, y + r * 0.55, z, 1, 0.62 + rng() * 0.35, 1, rng(), rng() * 3, rng())
          )
        );
      } else if (kind < 0.8) {
        const h = 4.4 + rng() * 2.2;
        geoms.push(colored(new THREE.CylinderGeometry(0.1, 0.16, h, 5), 0x34281d, composeMatrix(x, y + h / 2, z)));
        geoms.push(colored(new THREE.BoxGeometry(1.35, 0.1, 0.1), 0x34281d, composeMatrix(x, y + h - 0.5, z)));
        geoms.push(colored(new THREE.BoxGeometry(0.08, 0.34, 0.08), 0xff4c35, composeMatrix(x + 0.6, y + h - 0.28, z)));
      } else {
        const r = 0.35 + rng() * 0.6;
        geoms.push(colored(new THREE.IcosahedronGeometry(r, 0), 0x2d3a25, composeMatrix(x, y + r * 0.7, z, 1, 0.8, 1)));
      }
    }
    if (!geoms.length) return null;
    return mergeGeometries(geoms, false);
  }

  setStage(stage) {
    this.stage = stage;
    const dirt = stage.includes('DIRT');
    this.stageType = dirt ? 'DIRT' : 'ASPHALT';
    this.roadMat = dirt ? this.dirtRoadMat : this.asphaltMat;
    this.markMat = dirt ? this.paintDirtMat : this.paintMat;
    this.sideMat.color.setHex(dirt ? 0x6e4e36 : 0x4d4238);
    for (const tile of this.tiles) {
      if (tile.road) tile.road.material = this.roadMat;
      if (tile.marks) tile.marks.material = this.markMat;
    }
  }

  resetAround(playerZ) {
    for (let i = 0; i < this.tiles.length; i += 1) {
      const tile = this.tiles[i];
      tile.z = Math.round((playerZ + 96 - i * TILE_LEN) / TILE_LEN) * TILE_LEN;
      this.rebuildTile(tile, i * 71 + 13 + this.recycleSeed);
    }
    this.recycleSeed += 7;
  }

  update(camera, playerZ, dt) {
    this.time += dt;
    this.skyGroup.position.set(camera.position.x, camera.position.y * 0.3, camera.position.z);
    this.backdrop.position.set(camera.position.x, 0, camera.position.z);
    this.stars.rotation.y = this.time * 0.0025;

    let farthest = Infinity;
    for (const tile of this.tiles) farthest = Math.min(farthest, tile.z);

    for (const tile of this.tiles) {
      let guard = 0;
      while (tile.z > playerZ + 112 && guard < 4) {
        tile.z = farthest - TILE_LEN;
        farthest = tile.z;
        this.rebuildTile(tile, Math.floor(-tile.z) * 13 + this.recycleSeed);
        guard += 1;
      }
    }

    if (this.gate) {
      const flicker = 0.85 + Math.sin(this.time * 17) * 0.08 + Math.sin(this.time * 5.3) * 0.07;
      for (const light of this.gate.userData.lights || []) light.intensity = light.userData.base * flicker;
    }
  }

  makeSignTexture(node) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 1024, 256);
    ctx.fillStyle = 'rgba(5,8,16,0.92)';
    ctx.fillRect(12, 12, 1000, 232);
    ctx.strokeStyle = node.accent || '#62f0ff';
    ctx.lineWidth = 5;
    ctx.strokeRect(12, 12, 1000, 232);
    ctx.fillStyle = node.accent || '#62f0ff';
    ctx.font = '600 34px "Barlow Condensed", "Arial Narrow", sans-serif';
    ctx.textAlign = 'center';
    const type = node.type === 'boss' ? 'BOSS RAID // MILESTONE' : node.type === 'cosmic' ? 'COSMIC SIGNAL // SECRET' : 'ROADSIDE OUTPOST // SERVICES';
    ctx.fillText(type, 512, 66);
    ctx.fillStyle = '#f4f6fb';
    ctx.font = '800 92px "Barlow Condensed", "Arial Narrow", sans-serif';
    ctx.fillText(node.name, 512, 168);
    ctx.fillStyle = node.accent || '#62f0ff';
    ctx.font = '600 26px "Barlow Condensed", "Arial Narrow", sans-serif';
    ctx.fillText('NIGHT DUST  ·  CROSS-COUNTRY TOUR LOOP', 512, 218);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  showGate(z, node) {
    this.clearGate();
    const group = new THREE.Group();
    const accent = new THREE.Color(node.accent || '#62f0ff');
    const groundY = heightAt(-z);
    group.position.set(0, groundY, z);
    const metal = new THREE.MeshStandardMaterial({ color: 0x171d2b, roughness: 0.55, metalness: 0.65 });
    const neon = new THREE.MeshBasicMaterial({ color: accent, toneMapped: false });
    const neonSoft = new THREE.MeshBasicMaterial({
      color: accent,
      transparent: true,
      opacity: 0.28,
      toneMapped: false,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.8, 9.4, 0.8), metal);
      post.position.set(side * 10.6, 4.7, 0);
      group.add(post);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 8.2, 0.12), neon);
      strip.position.set(side * 10.1, 4.7, 0.5);
      group.add(strip);
      const strip2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 8.2, 0.1), neon);
      strip2.position.set(side * 10.6, 4.7, 0.45);
      group.add(strip2);
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.7, 2.4), metal);
      base.position.set(side * 10.6, 0.35, 0);
      group.add(base);
    }

    const beam = new THREE.Mesh(new THREE.BoxGeometry(21.9, 1.1, 1.0), metal);
    beam.position.set(0, 9.6, 0);
    group.add(beam);
    const beamGlow = new THREE.Mesh(new THREE.BoxGeometry(20.8, 0.16, 0.2), neon);
    beamGlow.position.set(0, 9.05, 0.52);
    group.add(beamGlow);

    const signTex = this.makeSignTexture(node);
    const signMat = new THREE.MeshBasicMaterial({ map: signTex, transparent: true, toneMapped: false, side: THREE.DoubleSide });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(12.2, 3.05), signMat);
    sign.position.set(0, 7.35, 0.4);
    group.add(sign);

    const halo = new THREE.Mesh(new THREE.PlaneGeometry(17, 7), neonSoft);
    halo.position.set(0, 6.5, 0.2);
    group.add(halo);

    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 16),
      new THREE.MeshBasicMaterial({
        map: this.glowTexture,
        color: accent,
        transparent: true,
        opacity: 0.3,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      })
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.06, 1.5);
    group.add(pool);

    const lights = [];
    for (const side of [-1, 1]) {
      const light = new THREE.PointLight(accent, 26, 34, 1.8);
      light.position.set(side * 9.2, 5.6, 1);
      light.userData.base = 26;
      group.add(light);
      lights.push(light);
    }

    if (node.type === 'outpost') {
      const shack = new THREE.Group();
      const wallMat = new THREE.MeshStandardMaterial({ color: 0x22293a, roughness: 0.9 });
      const wall = new THREE.Mesh(new THREE.BoxGeometry(8.5, 4.1, 5.5), wallMat);
      wall.position.y = 2.05;
      shack.add(wall);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.25, 6.2), metal);
      roof.position.y = 4.2;
      roof.rotation.z = 0.04;
      shack.add(roof);
      for (let i = 0; i < 3; i += 1) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.9), new THREE.MeshBasicMaterial({ color: 0xffb24a, toneMapped: false }));
        win.position.set(-2.6 + i * 2.6, 2.5, 2.78);
        shack.add(win);
      }
      const pumpMat = new THREE.MeshStandardMaterial({ color: 0x1c2230, roughness: 0.7 });
      for (let i = 0; i < 2; i += 1) {
        const pump = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.3, 0.7), pumpMat);
        pump.position.set(13 + i * 2.2, 1.15, 6);
        group.add(pump);
        const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.34), new THREE.MeshBasicMaterial({ color: 0x62f0ff, toneMapped: false }));
        screen.position.set(13 + i * 2.2, 1.55, 6.37);
        group.add(screen);
      }
      shack.position.set(17.5, 0, 10);
      group.add(shack);
      for (let i = 0; i < 4; i += 1) {
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 7), new THREE.MeshStandardMaterial({ color: 0x493322, roughness: 0.85 }));
        barrel.position.set(-13 - i * 1.1, 0.55, 4 + (i % 2) * 1.2);
        group.add(barrel);
      }
    } else if (node.type === 'boss') {
      const barrierMat = new THREE.MeshStandardMaterial({ color: 0x2a1119, roughness: 0.7, metalness: 0.3 });
      for (let i = 0; i < 7; i += 1) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.1, 0.7), barrierMat);
        b.position.set(-13 + i * 4.4, 0.55, 4);
        b.rotation.y = 0.3;
        group.add(b);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.24), neon);
        lamp.position.set(-13 + i * 4.4, 1.2, 4);
        group.add(lamp);
      }
      for (let i = 0; i < 5; i += 1) {
        const flame = new THREE.Mesh(
          new THREE.ConeGeometry(0.5, 1.8, 5),
          new THREE.MeshBasicMaterial({ color: 0xff5b2e, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
        );
        flame.position.set(-12 + i * 6, 1.1, 7);
        group.add(flame);
      }
    } else {
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x2c2344, roughness: 0.8, metalness: 0.2, flatShading: true });
      for (let i = 0; i < 6; i += 1) {
        const r = 0.8 + Math.random() * 1.6;
        const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), rockMat);
        rock.position.set(-16 + i * 6.5, 2 + Math.random() * 3, 6);
        rock.rotation.set(Math.random(), Math.random(), Math.random());
        group.add(rock);
      }
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xa77bff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      for (let i = 0; i < 3; i += 1) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(3.4 + i * 1.4, 0.045, 6, 36), ringMat);
        ring.position.set(0, 6.4 + i * 0.4, 2);
        ring.rotation.x = Math.PI / 2 + i * 0.12;
        group.add(ring);
      }
    }

    this.scene.add(group);
    this.gate = group;
    group.userData.lights = lights;
    group.userData.signMat = signMat;
    group.userData.signTex = signTex;
  }

  clearGate() {
    if (!this.gate) return;
    this.scene.remove(this.gate);
    this.gate.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (child.material.map && child.material.map !== this.glowTexture) child.material.map.dispose();
        child.material.dispose();
      }
    });
    this.gate = null;
  }

  dispose() {
    this.clearGate();
    for (const tile of this.tiles) this.disposeTile(tile);
    this.scene.remove(this.skyGroup);
    this.scene.remove(this.backdrop);
  }
}
