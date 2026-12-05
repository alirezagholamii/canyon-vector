import * as THREE from 'three';
import {
  BOLT_COUNT,
  CHUNK_COUNT,
  CHUNK_LENGTH,
  JET_HEIGHT,
  clamp,
  lerp,
} from '../core/Constants';
import type { Effect, GameEngine } from '../core/GameEngine';
import { BRIDGE_SEGMENTS } from '../entities/Bridge';
import { EnemyKind } from '../entities/Enemy';
import { MeshFactory } from './MeshFactory';
import { ParticleSystem } from './ParticleSystem';
import { Terrain } from './Terrain';

export class SceneManager {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(44, 1, 0.25, 390);
  private readonly factory = new MeshFactory();
  private readonly terrain = new Terrain();
  private readonly particles = new ParticleSystem();
  private readonly dummy = new THREE.Object3D();
  private readonly tint = new THREE.Color();
  private readonly aim = new THREE.Vector3();
  private readonly batches: THREE.InstancedMesh[] = [];
  private readonly materials: THREE.Material[] = [this.factory.material];
  private readonly player = new THREE.Mesh(
    this.factory.jet(),
    this.factory.material,
  );
  private readonly shadow: THREE.Mesh;
  private readonly boat = this.batch(this.factory.boat(), CHUNK_COUNT);
  private readonly helicopter = this.batch(
    this.factory.helicopter(),
    CHUNK_COUNT,
  );
  private readonly rotors = this.batch(this.factory.rotor(), CHUNK_COUNT);
  private readonly fighter = this.batch(this.factory.jet(true), CHUNK_COUNT);
  private readonly fuel = this.batch(this.factory.depot(), CHUNK_COUNT);
  private readonly bridge = this.batch(this.factory.bridge(), CHUNK_COUNT);
  private readonly bridgeDeck = this.batch(
    this.factory.bridgeDeck(),
    CHUNK_COUNT * BRIDGE_SEGMENTS,
  );
  private readonly traffic = this.batch(
    this.factory.traffic(),
    CHUNK_COUNT * 2,
  );
  private readonly bolts = this.batch(
    new THREE.BoxGeometry(0.2, 0.16, 2.75),
    BOLT_COUNT,
    this.basic(0xffd68c),
  );
  private readonly rocks = this.batch(
    new THREE.DodecahedronGeometry(1, 0),
    CHUNK_COUNT * 20,
    this.standard(0xffffff),
  );
  private readonly ripples = this.batch(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    CHUNK_COUNT * 45,
    this.basic(0xffffff),
  );
  private readonly firs = this.batch(
    new THREE.ConeGeometry(1, 2, 5),
    CHUNK_COUNT * 12,
    this.standard(0xffffff),
  );
  private readonly streamIndices = new Float64Array(CHUNK_COUNT).fill(
    Number.NaN,
  );
  private streamOrigin = Number.NaN;
  private shake = 0;
  private center = 0;
  private pan = -15;

  constructor(private readonly mount: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.domElement.setAttribute(
      'aria-label',
      '3D canyon flight view',
    );
    this.renderer.domElement.setAttribute('role', 'img');
    this.renderer.setClearColor(0x132426);
    this.scene.fog = new THREE.Fog(0x213439, 72, 212);

    const sky = new THREE.HemisphereLight(0xffebcc, 0x4f6e75, 1.65);
    const sun = new THREE.DirectionalLight(0xffd3a7, 2.1);
    sun.position.set(-21, 28, 11);
    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0x112834,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    this.shadow.scale.set(1.67, 1, 2.35);
    this.scene.add(
      sky,
      sun,
      this.terrain.mesh,
      this.particles.mesh,
      this.player,
      this.shadow,
    );
    this.mount.prepend(this.renderer.domElement);
    this.resize();
  }

  private basic(color: number) {
    const material = new THREE.MeshBasicMaterial({ color });
    this.materials.push(material);
    return material;
  }

  private standard(color: number) {
    const material = new THREE.MeshStandardMaterial({
      color,
      flatShading: true,
    });
    this.materials.push(material);
    return material;
  }

  private batch(
    geometry: THREE.BufferGeometry,
    capacity: number,
    material: THREE.Material = this.factory.material,
  ) {
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(mesh);
    this.batches.push(mesh);
    return mesh;
  }

  private instance(
    batch: THREE.InstancedMesh,
    x: number,
    y: number,
    z: number,
    rotation = 0,
    sx = 1,
    sy = 1,
    sz = 1,
    color?: number,
  ) {
    this.dummy.position.set(x, y, z);
    this.dummy.rotation.y = rotation;
    this.dummy.scale.set(sx, sy, sz);
    this.dummy.updateMatrix();
    batch.setMatrixAt(batch.count, this.dummy.matrix);
    if (color !== undefined)
      batch.setColorAt(batch.count, this.tint.setHex(color));
    batch.count++;
  }

  draw(game: GameEngine, dt: number) {
    const { player, world, state } = game;
    const playing = state === 'PLAYING';
    const menu = state === 'MENU';
    const mobile = this.camera.aspect < 0.95;
    const distance = player.distance;
    this.terrain.update(world, distance);
    this.decorate(game);
    this.entities(game, playing ? dt : 0);
    this.player.visible = game.recovery <= 0 && state !== 'GAME_OVER';
    this.shadow.visible = this.player.visible;
    this.player.position.set(player.x, JET_HEIGHT, 0);
    this.player.rotation.z = menu ? -0.18 : player.bank;
    this.player.rotation.y = menu ? -0.14 : 0;
    this.player.scale.setScalar(menu && !mobile ? 1.32 : 1);
    this.shadow.position.set(player.x + 0.72, 0.035, 0.52);
    if ((playing && this.player.visible) || menu)
      this.particles.trail(player.x, distance - 2.1, dt);
    this.particles.update(state === 'PAUSED' ? 0 : dt, distance);

    this.positionCamera(game, dt, menu, mobile);
    this.renderer.render(this.scene, this.camera);
  }

  private positionCamera(
    game: GameEngine,
    dt: number,
    menu: boolean,
    mobile: boolean,
  ) {
    const { player, time, world } = game;
    const river = world.river;
    const ahead = river.center(player.distance + 11);
    this.center = lerp(this.center, ahead, Math.min(1, dt * 3));
    const targetPan = menu && !mobile ? -13 : 0;
    this.pan = lerp(this.pan, targetPan, Math.min(1, dt * 3.8));
    this.shake = Math.max(0, this.shake - dt * 4.2);
    const tremor = this.shake * Math.sin(time * 88 + this.shake * 26);

    const bankCenter = river.center(player.distance);
    const paddedHalfWidth = river.halfWidth(player.distance) + 4;
    const horizontalScale =
      Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) *
      this.camera.aspect;
    const height = Math.max(44, JET_HEIGHT + paddedHalfWidth / horizontalScale);
    const back = 13 + (height - 44) * 0.28;
    const lookAhead = menu ? (mobile ? 24 : 7) : 12;
    const forward = back + lookAhead;
    // Project the jet's altitude and forward position onto the camera axis.
    const jetDepth =
      ((height - JET_HEIGHT) * height + back * forward) /
      Math.hypot(height, forward);
    const panLimit = Math.max(0, jetDepth * horizontalScale - paddedHalfWidth);
    const desiredX = this.center + this.pan + tremor;
    const x = menu
      ? desiredX
      : clamp(desiredX, bankCenter - panLimit, bankCenter + panLimit);
    this.camera.position.set(x, height, back);
    this.aim.set(x, 0, -lookAhead);
    this.camera.lookAt(this.aim);
  }

  private entities(game: GameEngine, dt: number) {
    const distance = game.player.distance;
    for (const batch of this.batches) {
      if (batch !== this.rocks && batch !== this.ripples && batch !== this.firs)
        batch.count = 0;
    }
    for (const { enemy, fuel, bridge } of game.world.chunks) {
      if (enemy.active) {
        const z = distance - enemy.distance;
        const heading = enemy.direction < 0 ? Math.PI / 2 : -Math.PI / 2;
        switch (enemy.kind) {
          case EnemyKind.PatrolBoat:
            this.instance(this.boat, enemy.x, 0, z, heading);
            if (dt && z < 18 && z > -65) {
              this.particles.trail(
                enemy.x - Math.sign(enemy.direction) * 1.8,
                enemy.distance,
                dt,
                true,
              );
            }
            break;
          case EnemyKind.Helicopter: {
            const height =
              JET_HEIGHT + Math.sin(game.time * 4 + enemy.distance) * 0.27;
            this.instance(this.helicopter, enemy.x, height, z, heading);
            this.instance(
              this.rotors,
              enemy.x,
              height + 0.79,
              z,
              game.time * 30,
            );
            break;
          }
          case EnemyKind.FighterJet:
            this.instance(
              this.fighter,
              enemy.x,
              JET_HEIGHT,
              z,
              heading,
              0.76,
              0.76,
              0.76,
            );
            break;
        }
      }
      if (fuel.active)
        this.instance(this.fuel, fuel.x, 0, distance - fuel.distance);
      if (bridge.active) {
        const z = distance - bridge.distance;
        this.instance(this.bridge, bridge.x, 0, z, 0, bridge.halfWidth);
        for (let index = 0; index < BRIDGE_SEGMENTS; index++) {
          if (!bridge.hasSegment(index)) continue;
          this.instance(
            this.bridgeDeck,
            bridge.segmentCenter(index),
            0,
            z,
            0,
            bridge.halfWidth / BRIDGE_SEGMENTS,
          );
        }
        if (!bridge.intact) continue;
        for (let lane = 0; lane < 2; lane++) {
          const progress =
            (game.time * 0.45 + lane * 0.41 + bridge.distance * 0.015) % 1;
          const x = (progress * 2 - 1) * (bridge.halfWidth - 1.1);
          this.instance(
            this.traffic,
            bridge.x + (lane === 0 ? x : -x),
            1.61,
            z + (lane === 0 ? -0.66 : 0.66),
            lane * Math.PI,
          );
        }
      }
    }
    for (const bolt of game.bolts) {
      if (bolt.active)
        this.instance(this.bolts, bolt.x, JET_HEIGHT, distance - bolt.distance);
    }
    for (const batch of this.batches) {
      if (batch !== this.rocks && batch !== this.ripples && batch !== this.firs)
        batch.instanceMatrix.needsUpdate = true;
    }
  }

  private decorate(game: GameEngine) {
    const origin = this.terrain.origin;
    let changed = origin !== this.streamOrigin;
    const { chunks, river } = game.world;
    for (let i = 0; i < chunks.length; i++) {
      const index = chunks[i]?.index;
      if (index === undefined || this.streamIndices[i] === index) continue;
      this.streamIndices[i] = index;
      changed = true;
    }
    const shift = game.player.distance - origin;
    this.rocks.position.z = shift;
    this.ripples.position.z = shift;
    this.firs.position.z = shift;
    if (!changed) return;
    this.streamOrigin = origin;
    this.rocks.count = this.ripples.count = this.firs.count = 0;
    for (const { index } of chunks) {
      for (let i = 0; i < 44; i++) {
        const depth = (index + river.random(index, i + 500)) * CHUNK_LENGTH;
        const width = river.halfWidth(depth);
        const x =
          river.center(depth) +
          (river.random(index, i + 600) * 2 - 1) * width * 0.96;
        const length = 0.25 + river.random(index, i + 750) * 2.1;
        this.instance(
          this.ripples,
          x,
          0.019,
          origin - depth,
          0.09,
          length,
          1,
          0.065,
          i % 6 === 0 ? 0x78a49a : 0x44897f,
        );
      }
      for (let i = 0; i < 18; i++) {
        const depth = (index + river.random(index, i + 800)) * CHUNK_LENGTH;
        const side = i % 2 ? -1 : 1;
        const offset = river.halfWidth(depth);
        const x =
          river.center(depth) +
          side * (offset + river.random(index, i + 850) * 2.8 - 0.6);
        const scale = 0.35 + river.random(index, i + 900) * 1.42;
        this.instance(
          this.rocks,
          x,
          (Math.abs(x - river.center(depth)) - offset) * 0.62,
          origin - depth,
          depth,
          scale,
          scale * 0.65,
          scale * 1.16,
          i % 3 === 0 ? 0x8c604a : 0x674c40,
        );

        if (i < 12) {
          const taller = 0.55 + river.random(index, i + 960) * 0.66;
          const treeX =
            river.center(depth) +
            side * (offset + 5 + river.random(index, i + 980) * 4.1);
          this.instance(
            this.firs,
            treeX,
            8.4 + (Math.abs(treeX - river.center(depth)) - offset - 5) * 0.65,
            origin - depth,
            depth,
            taller * 0.66,
            taller * 1.6,
            taller * 0.66,
            i % 3 === 0 ? 0x556449 : 0x424f3e,
          );
        }
      }
    }
    for (const batch of [this.rocks, this.firs, this.ripples]) {
      batch.instanceMatrix.needsUpdate = true;
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
    }
  }

  effect(effect: Effect, x: number, distance: number) {
    if (effect === 'crash' || effect === 'bridge') {
      this.shake = effect === 'crash' ? 1.4 : 0.8;
      this.particles.blast(x, distance, 84, effect === 'bridge' ? 14 : 2.4);
    } else if (effect === 'blast' || effect === 'hit') {
      this.shake = Math.max(this.shake, 0.28);
      this.particles.blast(x, distance, effect === 'blast' ? 32 : 10, 2);
    }
  }

  reset() {
    this.shake = 0;
    this.particles.reset();
  }

  resize() {
    const { clientWidth, clientHeight } = this.mount;
    this.camera.aspect = Math.max(1, clientWidth) / Math.max(1, clientHeight);
    this.camera.updateProjectionMatrix();
    const pixelRatioCap = window.matchMedia('(pointer: coarse)').matches
      ? 1.5
      : 1.7;
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, pixelRatioCap),
    );
    this.renderer.setSize(clientWidth, clientHeight, false);
  }

  dispose() {
    this.terrain.dispose();
    this.particles.dispose();
    this.player.geometry.dispose();
    this.shadow.geometry.dispose();
    (this.shadow.material as THREE.Material).dispose();
    for (const batch of this.batches) {
      batch.dispose();
      batch.geometry.dispose();
    }
    for (const material of this.materials) material.dispose();
    this.scene.clear();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
