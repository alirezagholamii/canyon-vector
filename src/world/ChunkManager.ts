import { BEHIND_CHUNKS, CHUNK_COUNT, CHUNK_LENGTH } from '../core/Constants';
import { Bridge } from '../entities/Bridge';
import { Enemy, EnemyKind } from '../entities/Enemy';
import { FuelDepot } from '../entities/FuelDepot';
import { RiverGenerator } from './RiverGenerator';

export class RiverChunk {
  index = Number.NaN;
  readonly enemy = new Enemy();
  readonly fuel = new FuelDepot();
  readonly bridge = new Bridge();
}

export class ChunkManager {
  readonly chunks = Array.from({ length: CHUNK_COUNT }, () => new RiverChunk());
  private readonly defeatedEnemies = new Set<number>();

  constructor(readonly river: RiverGenerator) {}

  newRun() {
    this.defeatedEnemies.clear();
  }

  defeatEnemy(chunk: RiverChunk) {
    chunk.enemy.active = false;
    this.defeatedEnemies.add(chunk.index);
  }

  discardDefeatedEnemiesBeforeCheckpoint(distance: number) {
    const first = Math.floor(distance / CHUNK_LENGTH) - BEHIND_CHUNKS;
    for (const index of this.defeatedEnemies) {
      if (index < first) this.defeatedEnemies.delete(index);
    }
  }

  reset(distance: number) {
    for (const chunk of this.chunks) chunk.index = Number.NaN;
    this.stream(distance);
  }

  stream(distance: number) {
    const first = Math.floor(distance / CHUNK_LENGTH) - BEHIND_CHUNKS;
    for (let index = first; index < first + CHUNK_COUNT; index++) {
      const slot = ((index % CHUNK_COUNT) + CHUNK_COUNT) % CHUNK_COUNT;
      const chunk = this.chunks[slot];
      if (!chunk || chunk.index === index) continue;
      chunk.index = index;
      this.populate(chunk, index);
    }
  }

  private populate(chunk: RiverChunk, index: number) {
    chunk.enemy.active = false;
    chunk.fuel.active = false;
    chunk.bridge.active = false;
    if (index < 0) return;

    const start = index * CHUNK_LENGTH;
    const river = this.river;
    if (river.hasBridge(index)) {
      const distance = start + 24;
      chunk.bridge.reset(
        river.center(distance),
        distance,
        river.halfWidth(distance) + 1,
      );
      return;
    }
    if (index === 1 || index % 3 === 2) {
      const distance = start + 13;
      const offset = index === 1 ? 0 : (river.random(index, 6) - 0.5) * 11;
      chunk.fuel.reset(river.center(distance) + offset, distance);
    }

    if (this.defeatedEnemies.has(index)) return;
    const distance = start + 31 + river.random(index, 3) * 8;
    const kind =
      index === 0
        ? EnemyKind.PatrolBoat
        : Math.floor(river.random(index, 4) * 3);
    const excursion =
      river.halfWidth(distance) * (kind === EnemyKind.FighterJet ? 0.84 : 0.57);
    chunk.enemy.reset(
      kind,
      distance,
      river.center(distance),
      excursion,
      index === 0 ? 1.3 : river.random(index, 5) * Math.PI * 2,
    );
  }
}
