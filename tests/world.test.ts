import { describe, expect, it } from 'vitest';
import {
  BEHIND_CHUNKS,
  BRIDGE_INTERVAL,
  CHUNK_COUNT,
  CHUNK_LENGTH,
} from '../src/core/Constants';
import { ChunkManager } from '../src/world/ChunkManager';
import { RiverGenerator } from '../src/world/RiverGenerator';

describe('RiverGenerator', () => {
  it('produces the same bends for the same seed regardless of sample order', () => {
    const river = new RiverGenerator(123);
    const replay = new RiverGenerator(123);
    const other = new RiverGenerator(456);
    const distances = [-48, 0, 48, 92, 168, 301];
    const bends = distances.map((distance) => river.center(distance));
    const replayBends = [...distances]
      .reverse()
      .map((distance) => replay.center(distance))
      .reverse();

    expect(replayBends).toEqual(bends);
    expect(distances.map((distance) => other.center(distance))).not.toEqual(
      bends,
    );
  });

  it('places repeating bridge choke points and narrows the river at their center', () => {
    const river = new RiverGenerator(123);
    const bridgeIndex = BRIDGE_INTERVAL - 1;
    const start = bridgeIndex * CHUNK_LENGTH;
    const end = start + CHUNK_LENGTH;

    expect(river.hasBridge(-1)).toBe(false);
    expect(river.hasBridge(0)).toBe(false);
    expect(river.hasBridge(bridgeIndex - 1)).toBe(false);
    expect(river.hasBridge(bridgeIndex)).toBe(true);
    expect(river.hasBridge(bridgeIndex + BRIDGE_INTERVAL)).toBe(true);
    expect(river.halfWidth((start + end) / 2)).toBeLessThan(
      Math.min(river.halfWidth(start), river.halfWidth(end)),
    );
  });

  it('finds the first bank crossing along a projectile path', () => {
    const river = new RiverGenerator(123);
    const start = (BRIDGE_INTERVAL - 1) * CHUNK_LENGTH;
    const end = start + CHUNK_LENGTH / 2;
    const bank = (distance: number) =>
      river.center(distance) + river.halfWidth(distance);
    const x = (bank(start) + bank(end)) / 2;

    expect(river.firstBankImpact(0, 0, 8)).toBe(Infinity);
    expect(river.firstBankImpact(50, start, end)).toBe(start);
    expect(bank(start)).toBeGreaterThan(x);
    expect(bank(end)).toBeLessThan(x);

    const impact = river.firstBankImpact(x, start, end);
    expect(impact).toBeGreaterThan(start);
    expect(impact).toBeLessThan(end);
    expect(bank(impact)).toBeCloseTo(x, 1);
    expect(bank(impact - 0.1)).toBeGreaterThan(x);
  });
});

describe('ChunkManager', () => {
  it('recycles the outgoing chunk and its entities as the window advances', () => {
    const world = new ChunkManager(new RiverGenerator(123));
    world.reset(0);
    const outgoingIndex = -BEHIND_CHUNKS;
    const outgoing = world.chunks.find(({ index }) => index === outgoingIndex);
    const enemy = outgoing?.enemy;
    const initialChunk = world.chunks.find(({ index }) => index === 0);
    expect(outgoing).toBeDefined();
    expect(enemy?.active).toBe(false);
    expect(initialChunk?.enemy.active).toBe(true);

    world.stream(CHUNK_LENGTH);

    expect(world.chunks).toHaveLength(CHUNK_COUNT);
    expect(
      world.chunks.map(({ index }) => index).sort((a, b) => a - b),
    ).toEqual(
      Array.from({ length: CHUNK_COUNT }, (_, i) => i + 1 - BEHIND_CHUNKS),
    );
    const incoming = world.chunks.find(
      ({ index }) => index === outgoingIndex + CHUNK_COUNT,
    );
    expect(incoming).toBe(outgoing);
    expect(incoming?.enemy).toBe(enemy);
    expect(world.chunks.find(({ index }) => index === 0)).toBe(initialChunk);
  });

  it('keeps defeated enemies absent through streaming and respawn until a new run', () => {
    const world = new ChunkManager(new RiverGenerator(123));
    const firstChunk = () => world.chunks.find(({ index }) => index === 0);
    world.reset(0);
    const initial = firstChunk();
    if (!initial) throw new Error('Missing starting chunk');
    world.defeatEnemy(initial);
    expect(initial.enemy.active).toBe(false);

    world.stream(CHUNK_COUNT * CHUNK_LENGTH);
    world.stream(0);
    expect(firstChunk()?.enemy.active).toBe(false);
    world.reset(0);
    expect(firstChunk()?.enemy.active).toBe(false);

    world.newRun();
    world.reset(0);
    expect(firstChunk()?.enemy.active).toBe(true);
  });
});
