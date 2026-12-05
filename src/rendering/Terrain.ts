import * as THREE from 'three';
import {
  CHUNK_COUNT,
  CHUNK_LENGTH,
  lerp,
  TERRAIN_STEPS,
} from '../core/Constants';
import type { ChunkManager } from '../world/ChunkManager';

const bands = 11;
const verticesPerChunk = bands * TERRAIN_STEPS * 6;
const colors = [
  0x58362f, 0x784639, 0x9e5b44, 0x6b4c38, 0x288986, 0x17666e, 0x288986,
  0x68503b, 0x8e503e, 0x674036, 0x493834,
];

export class Terrain {
  private readonly geometry = new THREE.BufferGeometry();
  private readonly positions = new Float32Array(
    CHUNK_COUNT * verticesPerChunk * 3,
  );
  private readonly colors = new Float32Array(this.positions.length);
  private readonly position = new THREE.BufferAttribute(
    this.positions,
    3,
  ).setUsage(THREE.DynamicDrawUsage);
  private readonly color = new THREE.BufferAttribute(this.colors, 3).setUsage(
    THREE.DynamicDrawUsage,
  );
  private readonly indices = new Float64Array(CHUNK_COUNT).fill(Number.NaN);
  private readonly rows = new Float32Array(
    (TERRAIN_STEPS + 1) * (bands + 1) * 3,
  );
  private readonly tint = new THREE.Color();
  private readonly material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    side: THREE.DoubleSide,
    roughness: 0.98,
  });
  readonly mesh = new THREE.Mesh(this.geometry, this.material);
  origin = Number.NaN;

  constructor() {
    this.geometry.setAttribute('position', this.position);
    this.geometry.setAttribute('color', this.color);
    this.mesh.frustumCulled = false;
  }

  update(world: ChunkManager, distance: number) {
    const origin = Math.floor(distance / CHUNK_LENGTH) * CHUNK_LENGTH;
    const shifted = origin !== this.origin;
    this.origin = origin;
    let changed = false;
    for (let slot = 0; slot < world.chunks.length; slot++) {
      const chunk = world.chunks[slot];
      if (!chunk || (!shifted && this.indices[slot] === chunk.index)) continue;
      this.generate(world, chunk.index, slot);
      this.indices[slot] = chunk.index;
      changed = true;
    }
    if (changed) {
      this.position.needsUpdate = true;
      this.color.needsUpdate = true;
    }
    this.mesh.position.z = distance - origin;
  }

  private generate(world: ChunkManager, chunk: number, slot: number) {
    const river = world.river;
    const stride = (bands + 1) * 3;
    for (let row = 0; row <= TERRAIN_STEPS; row++) {
      const sample = chunk * TERRAIN_STEPS + row;
      const distance = sample * (CHUNK_LENGTH / TERRAIN_STEPS);
      const center = river.center(distance);
      const width = river.halfWidth(distance);
      const z = this.origin - distance;
      for (let col = 0; col <= bands; col++) {
        const side = col < 6 ? -1 : 1;
        const layer = col < 6 ? col : bands - col;
        const roughness = river.random(sample, col + 20);
        const profile = river.random(Math.floor(sample / 3), side + 12);
        let offset = 0;
        let y = 0;
        switch (layer) {
          case 0:
            offset = width + 104;
            y = 14;
            break;
          case 1:
            offset = width + 28 + roughness * 12;
            y = 13 + profile * 13 + roughness * 4;
            break;
          case 2:
            offset = width + 10 + roughness * 6;
            y = 12 + profile * 8 + roughness * 3;
            break;
          case 3:
            offset = width + 3 + roughness * 3;
            y = 4.4 + roughness * 3;
            break;
          case 4:
            offset = width;
            y = 0;
            break;
          case 5:
            offset = width * 0.78 + roughness * 1.1;
            y = 0;
            break;
        }
        const ptr = row * stride + col * 3;
        this.rows[ptr] = center + side * offset;
        this.rows[ptr + 1] = y;
        this.rows[ptr + 2] = z;
      }
    }

    let target = slot * verticesPerChunk * 3;
    for (let row = 0; row < TERRAIN_STEPS; row++) {
      for (let col = 0; col < bands; col++) {
        const a = row * stride + col * 3;
        const b = a + 3;
        const c = a + stride;
        const d = c + 3;
        const salt = row * bands + col + 100;
        const variation =
          col === 5 ? 0.042 : col === 4 || col === 6 ? 0.1 : 0.48;
        const shade = world.river.random(chunk, salt);
        this.tint
          .setHex(colors[col] ?? 0xffffff)
          .multiplyScalar(lerp(1 - variation, 1 + variation, shade));
        target = this.triangle(target, a, b, c);
        this.tint.multiplyScalar(
          1 - variation * 0.7 + variation * river.random(chunk, salt + 340),
        );
        target = this.triangle(target, b, d, c);
      }
    }
  }

  private triangle(ptr: number, a: number, b: number, c: number): number {
    this.vertex(ptr, a);
    this.vertex(ptr + 3, b);
    this.vertex(ptr + 6, c);
    return ptr + 9;
  }

  private vertex(ptr: number, source: number) {
    this.positions[ptr] = this.rows[source] ?? 0;
    this.positions[ptr + 1] = this.rows[source + 1] ?? 0;
    this.positions[ptr + 2] = this.rows[source + 2] ?? 0;
    this.tint.toArray(this.colors, ptr);
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
