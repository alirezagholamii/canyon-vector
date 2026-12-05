import { describe, expect, it } from 'vitest';
import {
  BOLT_SPEED,
  CRUISE_SPEED,
  MAX_SPEED,
  MIN_SPEED,
  STEP,
} from '../src/core/Constants';
import { Bridge } from '../src/entities/Bridge';
import { Enemy, EnemyKind } from '../src/entities/Enemy';
import { FuelDepot } from '../src/entities/FuelDepot';
import { PlayerJet } from '../src/entities/PlayerJet';
import { Projectile } from '../src/entities/Projectile';

describe('PlayerJet', () => {
  it('steers, banks, advances, and burns more fuel at higher throttle', () => {
    const fast = new PlayerJet();
    const slow = new PlayerJet();
    for (let i = 0; i < 120; i++) {
      fast.update(STEP, 1, 1);
      slow.update(STEP, -1, -1);
    }

    expect(fast.speed).toBeGreaterThan(CRUISE_SPEED);
    expect(fast.speed).toBeLessThanOrEqual(MAX_SPEED);
    expect(slow.speed).toBeLessThan(CRUISE_SPEED);
    expect(slow.speed).toBeGreaterThanOrEqual(MIN_SPEED);
    expect(fast.distance).toBeGreaterThan(slow.distance);
    expect(fast.x).toBeGreaterThan(0);
    expect(slow.x).toBeLessThan(0);
    expect(fast.bank).toBeLessThan(0);
    expect(slow.bank).toBeGreaterThan(0);
    expect(fast.fuel).toBeLessThan(slow.fuel);
    expect(slow.fuel).toBeLessThan(1);
  });

  it('clamps depleted fuel and restores flight state on respawn', () => {
    const jet = new PlayerJet();
    jet.fuel = 0.00001;
    jet.fireCooldown = 0.1;
    jet.update(STEP, 1, 1);
    expect(jet.fuel).toBe(0);
    expect(jet.fireCooldown).toBeCloseTo(0.1 - STEP);

    jet.reset(-4, 120);
    expect(jet).toMatchObject({
      x: -4,
      distance: 120,
      speed: CRUISE_SPEED,
      lateralSpeed: 0,
      bank: 0,
      fuel: 1,
      fireCooldown: 0,
    });
  });
});

describe('Projectile', () => {
  it('detects a target crossed between updates and rejects misses', () => {
    const bolt = new Projectile();
    bolt.reset(2, 10);
    bolt.update(10 / BOLT_SPEED);

    expect(bolt.previous).toBe(10);
    expect(bolt.distance).toBeCloseTo(20);
    expect(bolt.impactDistance(2, 15, 1, 1)).toBe(14);
    expect(bolt.impactDistance(3.2, 15, 1, 1)).toBe(14);
    expect(bolt.impactDistance(3.4, 15, 1, 1)).toBe(Infinity);
    expect(bolt.impactDistance(2, 8, 1, 1)).toBe(Infinity);
    expect(bolt.impactDistance(2, 22, 1, 1)).toBe(Infinity);
  });

  it('expires and can be reused with a fresh lifetime', () => {
    const bolt = new Projectile();
    bolt.reset(0, 0);
    bolt.update(1);
    expect(bolt.active).toBe(true);
    bolt.update(0.25);
    expect(bolt.active).toBe(false);

    bolt.reset(-3, 42);
    bolt.update(STEP);
    expect(bolt.active).toBe(true);
    expect(bolt.x).toBe(-3);
    expect(bolt.previous).toBe(42);
  });
});

describe('Bridge', () => {
  it('removes the nearest remaining segment and collapses on the third hit', () => {
    const bridge = new Bridge();
    bridge.reset(4, 60, 9);
    expect(bridge.intact).toBe(true);

    expect(bridge.hit(10)).toBeCloseTo(10);
    expect(bridge.hasSegment(2)).toBe(false);
    expect(bridge.intact).toBe(false);
    expect(bridge.active).toBe(true);
    expect(bridge.hit(10)).toBeCloseTo(4);
    expect(bridge.active).toBe(true);
    expect(bridge.hit(10)).toBeCloseTo(-2);
    expect(bridge.active).toBe(false);

    bridge.reset(-5, 90, 6);
    expect(bridge.active).toBe(true);
    expect(bridge.intact).toBe(true);
  });
});

describe('FuelDepot', () => {
  it('requires an active depot and overlap on both axes', () => {
    const depot = new FuelDepot();
    expect(depot.overlaps(0, 0)).toBe(false);

    depot.reset(10, 20);
    expect(depot.overlaps(12.5, 23.6)).toBe(true);
    expect(depot.overlaps(7.4, 20)).toBe(false);
    expect(depot.overlaps(10, 16.2)).toBe(false);
    depot.active = false;
    expect(depot.overlaps(10, 20)).toBe(false);
  });
});

describe('Enemy', () => {
  it.each([
    [EnemyKind.PatrolBoat, 100],
    [EnemyKind.Helicopter, 175],
    [EnemyKind.FighterJet, 250],
  ])(
    'patrols within its excursion and awards the variant score (%s)',
    (kind, points) => {
      const enemy = new Enemy();
      enemy.reset(kind, 40, 10, 5, 0);

      expect(enemy).toMatchObject({
        active: true,
        distance: 40,
        x: 10,
        points,
      });
      enemy.update(0.1);
      expect(enemy.x).toBeGreaterThan(10);
      for (let i = 1; i <= 25; i++) {
        enemy.update(i / 6);
        expect(enemy.x).toBeGreaterThanOrEqual(5);
        expect(enemy.x).toBeLessThanOrEqual(15);
      }
      enemy.update(0);
      expect(enemy.x).toBe(10);
      expect(enemy.direction).toBe(1);
    },
  );
});
