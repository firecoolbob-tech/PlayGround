import * as THREE from 'three';
import { makeGlowTexture } from './world.js';

const MAX = 620;

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.glow = makeGlowTexture();
    this.positions = new Float32Array(MAX * 3);
    this.colors = new Float32Array(MAX * 3);
    this.sizes = new Float32Array(MAX);
    this.alphas = new Float32Array(MAX);
    this.vel = new Float32Array(MAX * 3);
    this.life = new Float32Array(MAX);
    this.maxLife = new Float32Array(MAX);
    this.gravity = new Float32Array(MAX);
    this.drag = new Float32Array(MAX);
    this.cursor = 0;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.colors, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alphas, 1).setUsage(THREE.DynamicDrawUsage));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (320.0 / max(1.0, -mv.z));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c);
          float a = smoothstep(0.5, 0.04, d);
          if (a <= 0.001) discard;
          gl_FragColor = vec4(vColor, a * vAlpha);
        }
      `,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.geo = geo;

    this.flashes = [];
    this.rings = [];
    this.flashPool = [];
    this.ringPool = [];
  }

  spawn(x, y, z, vx, vy, vz, color, size, life, gravity = 14, drag = 1.4) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % MAX;
    this.positions[i * 3] = x;
    this.positions[i * 3 + 1] = y;
    this.positions[i * 3 + 2] = z;
    this.vel[i * 3] = vx;
    this.vel[i * 3 + 1] = vy;
    this.vel[i * 3 + 2] = vz;
    const c = new THREE.Color(color);
    this.colors[i * 3] = c.r;
    this.colors[i * 3 + 1] = c.g;
    this.colors[i * 3 + 2] = c.b;
    this.sizes[i] = size;
    this.alphas[i] = 1;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.gravity[i] = gravity;
    this.drag[i] = drag;
  }

  sparks(pos, color = 0xffb24a, count = 14, speed = 9, size = 0.22, life = 0.55) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const p = Math.random() * Math.PI;
      const s = speed * (0.35 + Math.random() * 0.9);
      this.spawn(
        pos.x + (Math.random() - 0.5) * 0.5,
        pos.y + Math.random() * 0.6,
        pos.z + (Math.random() - 0.5) * 0.5,
        Math.cos(a) * Math.sin(p) * s,
        Math.abs(Math.cos(p)) * s * 0.9 + 1,
        Math.sin(a) * Math.sin(p) * s,
        Math.random() > 0.35 ? color : 0xfff3cf,
        size * (0.6 + Math.random() * 0.9),
        life * (0.6 + Math.random() * 0.8),
        18,
        1.3
      );
    }
  }

  dust(pos, color = 0x7a6650, count = 16, speed = 4.5, size = 0.55, life = 1.1) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random());
      this.spawn(
        pos.x + (Math.random() - 0.5) * 1.8,
        pos.y + 0.15 + Math.random() * 0.4,
        pos.z + (Math.random() - 0.5) * 2.2,
        Math.cos(a) * s,
        0.5 + Math.random() * 1.8,
        Math.sin(a) * s,
        color,
        size * (0.7 + Math.random() * 0.9),
        life * (0.7 + Math.random() * 0.7),
        2.2,
        1.8
      );
    }
  }

  trail(pos, color = 0xff8a3d, size = 0.32) {
    this.spawn(
      pos.x + (Math.random() - 0.5) * 0.22,
      pos.y + (Math.random() - 0.5) * 0.22,
      pos.z + (Math.random() - 0.5) * 0.22,
      (Math.random() - 0.5) * 0.6,
      0.2 + Math.random() * 0.6,
      1.4,
      color,
      size * (0.7 + Math.random() * 0.7),
      0.5 + Math.random() * 0.35,
      -1,
      1.4
    );
  }

  getFlash() {
    let sprite = this.flashPool.pop();
    if (!sprite) {
      const mat = new THREE.SpriteMaterial({
        map: this.glow,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
      sprite = new THREE.Sprite(mat);
      this.scene.add(sprite);
    }
    sprite.visible = true;
    return sprite;
  }

  getRing() {
    let mesh = this.ringPool.pop();
    if (!mesh) {
      const geo = new THREE.RingGeometry(0.82, 1, 32);
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffb24a,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      this.scene.add(mesh);
    }
    mesh.visible = true;
    return mesh;
  }

  flash(pos, color = 0xffb24a, scale = 3, life = 0.35) {
    const sprite = this.getFlash();
    sprite.position.copy(pos);
    sprite.material.color.setHex(color);
    sprite.material.opacity = 0.9;
    sprite.scale.set(scale, scale, 1);
    sprite.userData = { life, max: life, scale };
    this.flashes.push(sprite);
  }

  ring(pos, color = 0xffb24a, scale = 6, life = 0.5) {
    const mesh = this.getRing();
    mesh.position.copy(pos);
    mesh.position.y = Math.max(0.2, pos.y - 0.4);
    mesh.material.color.setHex(color);
    mesh.material.opacity = 0.85;
    mesh.scale.set(0.3, 0.3, 0.3);
    mesh.userData = { life, max: life, scale };
    this.rings.push(mesh);
  }

  explosion(pos, scale = 1) {
    this.sparks(pos, 0xff7a2e, Math.round(24 * scale), 14 * scale, 0.26 * scale, 0.75);
    this.sparks(pos, 0xffd27a, Math.round(12 * scale), 9 * scale, 0.2 * scale, 0.55);
    this.dust(pos, 0x33261e, Math.round(14 * scale), 6 * scale, 0.7 * scale, 1.2);
    this.flash(pos, 0xffc06a, 7 * scale, 0.3);
    this.flash(pos, 0xff3d2e, 11 * scale, 0.45);
    this.ring(pos, 0xff8a3d, 9 * scale, 0.55);
  }

  bossExplosion(pos) {
    this.explosion(pos, 1.7);
    for (let i = 0; i < 6; i += 1) {
      setTimeout(() => {
        const p = pos.clone();
        p.x += (Math.random() - 0.5) * 7;
        p.y += Math.random() * 3;
        p.z += (Math.random() - 0.5) * 9;
        this.explosion(p, 0.8 + Math.random() * 0.7);
      }, 80 + i * 130);
    }
  }

  update(dt) {
    for (let i = 0; i < MAX; i += 1) {
      if (this.life[i] <= 0) {
        this.alphas[i] = 0;
        continue;
      }
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.alphas[i] = 0;
        continue;
      }
      const drag = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[i * 3] *= drag;
      this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * drag - this.gravity[i] * dt;
      this.vel[i * 3 + 2] *= drag;
      this.positions[i * 3] += this.vel[i * 3] * dt;
      this.positions[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.positions[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.alphas[i] = Math.min(1, this.life[i] / (this.maxLife[i] * 0.55));
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aAlpha.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
    this.geo.attributes.aColor.needsUpdate = true;

    for (let i = this.flashes.length - 1; i >= 0; i -= 1) {
      const f = this.flashes[i];
      f.userData.life -= dt;
      const t = Math.max(0, f.userData.life / f.userData.max);
      f.material.opacity = t * 0.95;
      const s = f.userData.scale * (1 + (1 - t) * 0.7);
      f.scale.set(s, s, 1);
      if (f.userData.life <= 0) {
        f.visible = false;
        this.flashPool.push(f);
        this.flashes.splice(i, 1);
      }
    }

    for (let i = this.rings.length - 1; i >= 0; i -= 1) {
      const r = this.rings[i];
      r.userData.life -= dt;
      const t = 1 - Math.max(0, r.userData.life / r.userData.max);
      const s = 0.3 + t * r.userData.scale;
      r.scale.set(s, s, s);
      r.material.opacity = (1 - t) * 0.8;
      if (r.userData.life <= 0) {
        r.visible = false;
        this.ringPool.push(r);
        this.rings.splice(i, 1);
      }
    }
  }
}
