import * as THREE from 'three';
import { PARTICLE_COUNT } from '../core/Constants';

class Particle {
  x = 0;
  y = 0;
  distance = 0;
  vx = 0;
  vy = 0;
  forward = 0;
  life = 0;
  duration = 1;
  size = 1;
  color = 0;
}

export class ParticleSystem {
  private readonly particles = Array.from(
    { length: PARTICLE_COUNT },
    () => new Particle(),
  );
  private readonly geometry = new THREE.OctahedronGeometry(1, 0);
  private readonly material = new THREE.MeshBasicMaterial();
  private readonly dummy = new THREE.Object3D();
  private readonly tint = new THREE.Color();
  private cursor = 0;
  private exhaustTimer = 0;
  private wakeTimer = 0;
  readonly mesh = new THREE.InstancedMesh(
    this.geometry,
    this.material,
    PARTICLE_COUNT,
  );

  constructor() {
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, this.tint);
  }

  blast(x: number, distance: number, amount: number, spread: number) {
    for (let i = 0; i < amount; i++) {
      const p = this.next();
      p.x = x + (Math.random() - 0.5) * spread;
      p.y = 1.5 + Math.random() * 2.5;
      p.distance = distance + (Math.random() - 0.5) * 2;
      p.vx = (Math.random() - 0.5) * 21;
      p.vy = Math.random() * 13;
      p.forward = (Math.random() - 0.5) * 20;
      p.life = p.duration = 0.28 + Math.random() * 0.62;
      p.size = 0.22 + Math.random() * 0.83;
      p.color = i % 3 === 0 ? 0xffebad : i % 3 === 1 ? 0xf38741 : 0xa93d36;
    }
  }

  trail(x: number, distance: number, dt: number, boat = false) {
    if (boat) {
      this.wakeTimer -= dt;
      if (this.wakeTimer > 0) return;
      this.wakeTimer = 0.014;
    } else {
      this.exhaustTimer -= dt;
      if (this.exhaustTimer > 0) return;
      this.exhaustTimer = 0.025;
    }
    const p = this.next();
    p.x = x + (Math.random() - 0.5) * 0.45;
    p.y = boat ? 0.12 : 3;
    p.distance = distance;
    p.vx = (Math.random() - 0.5) * 1.6;
    p.vy = boat ? 0 : (Math.random() - 0.5) * 0.6;
    p.forward = boat ? -0.9 : -9;
    p.life = p.duration = boat ? 0.54 : 0.25;
    p.size = boat ? 0.35 : 0.33;
    p.color = boat ? 0x74ada5 : Math.random() > 0.48 ? 0xffba6a : 0xf47940;
  }

  private next(): Particle {
    const particle = this.particles[this.cursor]!;
    this.cursor = (this.cursor + 1) % this.particles.length;
    return particle;
  }

  update(dt: number, distance: number) {
    let count = 0;
    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.distance += p.forward * dt;
      const size = p.size * (0.22 + (p.life / p.duration) * 0.78);
      this.dummy.position.set(p.x, p.y, distance - p.distance);
      this.dummy.scale.set(size, size * 0.65, size * 1.9);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(count, this.dummy.matrix);
      this.mesh.setColorAt(count++, this.tint.setHex(p.color));
    }
    this.mesh.count = count;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  reset() {
    for (const p of this.particles) p.life = 0;
    this.exhaustTimer = 0;
    this.wakeTimer = 0;
    this.mesh.count = 0;
  }

  dispose() {
    this.mesh.dispose();
    this.geometry.dispose();
    this.material.dispose();
  }
}
