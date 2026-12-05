import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BRIDGE_POINTS,
  FIRE_INTERVAL,
  MAX_FRAME,
  START_LIVES,
} from '../src/core/Constants';
import { GameEngine } from '../src/core/GameEngine';
import { InputManager } from '../src/core/InputManager';
import { BRIDGE_SEGMENTS } from '../src/entities/Bridge';

function setupGame() {
  let callback: FrameRequestCallback | undefined;
  let timestamp = 100;
  vi.stubGlobal('requestAnimationFrame', (next: FrameRequestCallback) => {
    callback = next;
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {
    callback = undefined;
  });
  vi.stubGlobal('window', new EventTarget());
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });

  const controls = Object.assign(new EventTarget(), {
    querySelectorAll: () => [],
  }) as unknown as HTMLElement;
  const input = new InputManager(controls);
  const view = { draw: vi.fn(), effect: vi.fn(), reset: vi.fn() };
  const game = new GameEngine(input, view, vi.fn(), vi.fn());
  const frame = (elapsedMs = 10) => {
    if (!callback) throw new Error('No animation frame scheduled');
    timestamp += elapsedMs;
    callback(timestamp);
  };
  const advance = (frames: number) => {
    for (let i = 0; i < frames; i++) frame();
  };

  game.run();
  frame();
  return { game, input, view, storage, frame, advance };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('GameEngine', () => {
  it('caps long frames and freezes simulation while paused', () => {
    const { game, view, frame } = setupGame();
    expect(game.state).toBe('MENU');

    game.start();
    frame(1000);
    expect(game.time).toBeCloseTo(MAX_FRAME);
    expect(view.draw).toHaveBeenLastCalledWith(game, MAX_FRAME);
    const distance = game.player.distance;

    game.pause();
    frame(1000);
    expect(game.state).toBe('PAUSED');
    expect(game.player.distance).toBe(distance);
    game.resume();
    frame(20);
    expect(game.state).toBe('PLAYING');
    expect(game.player.distance).toBeGreaterThan(distance);
  });

  it('fires repeatedly with a cooldown while fire is held', () => {
    const { game, input, view, frame, advance } = setupGame();
    vi.spyOn(input, 'pressed').mockImplementation(
      (action) => action === 'fire',
    );
    game.start();
    frame();
    expect(view.effect).toHaveBeenCalledTimes(1);
    expect(view.effect).toHaveBeenLastCalledWith('shot', 0, expect.any(Number));
    expect(game.bolts.filter(({ active }) => active)).toHaveLength(1);

    advance(Math.floor(FIRE_INTERVAL * 100) - 2);
    expect(view.effect).toHaveBeenCalledTimes(1);
    advance(4);
    expect(view.effect).toHaveBeenCalledTimes(2);
    expect(game.bolts.filter(({ active }) => active)).toHaveLength(2);
  });

  it('warns at low fuel and refuels up to a full tank inside a depot', () => {
    const { game, view, frame } = setupGame();
    game.start();
    game.player.fuel = 0.1;
    frame();
    expect(view.effect).toHaveBeenCalledWith('warning', 0, expect.any(Number));

    const depot = game.world.chunks.find(({ fuel }) => fuel.active)?.fuel;
    if (!depot) throw new Error('Missing fuel depot');
    game.player.x = depot.x;
    game.player.distance = depot.distance;
    game.player.fuel = 0.995;
    frame();

    expect(game.refueling).toBe(true);
    expect(game.player.fuel).toBe(1);
    expect(view.effect).toHaveBeenLastCalledWith(
      'fuel',
      depot.x,
      expect.any(Number),
    );
  });

  it('awards points once when a projectile destroys an enemy', () => {
    const { game, view, frame } = setupGame();
    game.start();
    const enemy = game.world.chunks.find(({ index }) => index === 0)?.enemy;
    const [first, second] = game.bolts;
    if (!enemy || !first || !second) throw new Error('Missing combat entities');

    first.reset(enemy.x, enemy.distance - 1.5);
    second.reset(enemy.x, enemy.distance - 1.5);
    frame();

    expect(enemy.active).toBe(false);
    expect(first.active).toBe(false);
    expect(second.active).toBe(true);
    expect(game.score).toBe(enemy.points);
    expect(view.effect).toHaveBeenCalledExactlyOnceWith(
      'blast',
      enemy.x,
      enemy.distance,
    );
  });

  it('awards the bridge bonus on collapse and restores the checkpoint after a crash', () => {
    const { game, view, storage, frame, advance } = setupGame();
    game.start();
    const bridge = game.world.chunks.find(
      (chunk) => chunk.bridge.active,
    )?.bridge;
    const bolt = game.bolts[0];
    if (!bridge || !bolt) throw new Error('Missing bridge or projectile');
    const bridgeDistance = bridge.distance;

    for (let index = 0; index < BRIDGE_SEGMENTS; index++) {
      bolt.reset(bridge.segmentCenter(index), bridgeDistance - 1.5);
      frame();
      expect(bolt.active).toBe(false);
      if (index < BRIDGE_SEGMENTS - 1) {
        expect(game.score).toBe(0);
        expect(game.checkpoint).toBe(0);
      }
    }

    expect(bridge.active).toBe(false);
    expect(game.checkpoint).toBe(1);
    expect(game.score).toBe(BRIDGE_POINTS);
    expect(game.best).toBe(BRIDGE_POINTS);
    expect(storage.get('canyon-vector-best')).toBe(String(BRIDGE_POINTS));
    expect(view.effect).toHaveBeenLastCalledWith(
      'bridge',
      bridge.x,
      bridgeDistance,
    );

    view.reset.mockImplementationOnce(() => {
      expect(game.player.distance).toBeCloseTo(bridgeDistance + 8);
      expect(game.player.x).toBeCloseTo(
        game.world.river.center(bridgeDistance + 8),
      );
      expect(game.player.fuel).toBe(1);
    });
    game.player.x = 100;
    frame();
    expect(game.lives).toBe(START_LIVES - 1);
    expect(game.status).toBe('Canyon wall');
    advance(106);

    expect(game.state).toBe('PLAYING');
    expect(game.status).toBe('Checkpoint restored');
    expect(view.reset).toHaveBeenCalledTimes(2);
    expect(bridge.active).toBe(false);
  });

  it('enters game over after the final fuel crash and resets on a new run', () => {
    const { game, frame, advance } = setupGame();
    game.start();

    for (let remaining = START_LIVES - 1; remaining >= 0; remaining--) {
      game.player.fuel = 0;
      frame();
      expect(game.lives).toBe(remaining);
      expect(game.status).toBe('Fuel depleted');
      advance(108);
    }

    expect(game.state).toBe('GAME_OVER');
    game.start();
    expect(game.state).toBe('PLAYING');
    expect(game.lives).toBe(START_LIVES);
    expect(game.player.distance).toBe(0);
    expect(game.player.fuel).toBe(1);
  });
});
