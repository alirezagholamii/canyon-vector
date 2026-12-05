import {
  BOLT_COUNT,
  BRIDGE_INTERVAL,
  BRIDGE_POINTS,
  CHUNK_LENGTH,
  FIRE_INTERVAL,
  LOW_FUEL,
  MAX_FRAME,
  START_LIVES,
  STEP,
} from './Constants';
import { PlayerJet } from '../entities/PlayerJet';
import { Projectile } from '../entities/Projectile';
import { ChunkManager } from '../world/ChunkManager';
import { RiverGenerator } from '../world/RiverGenerator';
import { InputManager } from './InputManager';

export type GameState = 'MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
export type Effect =
  | 'shot'
  | 'hit'
  | 'blast'
  | 'bridge'
  | 'crash'
  | 'fuel'
  | 'warning';

export interface GameView {
  draw(game: GameEngine, dt: number): void;
  effect(effect: Effect, x: number, distance: number): void;
  reset(): void;
}

export class GameEngine {
  readonly player = new PlayerJet();
  readonly world = new ChunkManager(new RiverGenerator(0xc481e));
  readonly bolts = Array.from({ length: BOLT_COUNT }, () => new Projectile());
  state: GameState = 'MENU';
  score = 0;
  best = 0;
  lives = START_LIVES;
  checkpoint = 0;
  time = 0;
  recovery = 0;
  refueling = false;
  status = '';
  private checkpointDistance = 0;
  private cooldown = 0;
  private warningCooldown = 0;
  private statusTimer = 0;
  private previousTime = 0;
  private accumulator = 0;
  private frame = 0;

  constructor(
    private readonly input: InputManager,
    private readonly view: GameView,
    private readonly toggleAudio: () => void,
    private readonly unlockAudio: () => void,
  ) {
    try {
      this.best = Math.max(
        0,
        Number(localStorage.getItem('canyon-vector-best')) || 0,
      );
    } catch {
      /* Storage can be disabled. */
    }
    this.world.reset(0);
  }

  run() {
    if (!this.frame) this.frame = requestAnimationFrame(this.loop);
  }

  start() {
    this.unlockAudio();
    this.score = 0;
    this.lives = START_LIVES;
    this.checkpoint = 0;
    this.checkpointDistance = 0;
    this.time = 0;
    this.recovery = 0;
    this.status = '';
    this.input.clear();
    this.world.newRun();
    this.respawn();
    this.state = 'PLAYING';
  }

  pause() {
    if (this.state === 'PLAYING') {
      this.input.clear();
      this.state = 'PAUSED';
    }
  }

  resume() {
    if (this.state === 'PAUSED') {
      this.unlockAudio();
      this.state = 'PLAYING';
    }
  }

  private readonly loop = (timestamp: number) => {
    const dt = this.previousTime
      ? Math.min((timestamp - this.previousTime) / 1000, MAX_FRAME)
      : 0;
    this.previousTime = timestamp;
    if (this.input.take('mute')) this.toggleAudio();
    if (this.input.take('pause')) {
      if (this.state === 'PLAYING') this.pause();
      else this.resume();
    }
    if (this.input.take('start')) {
      if (this.state === 'MENU' || this.state === 'GAME_OVER') this.start();
      else this.resume();
    }

    if (this.state === 'PLAYING') {
      this.accumulator += dt;
      while (this.accumulator >= STEP && this.state === 'PLAYING') {
        this.update(STEP);
        this.accumulator -= STEP;
      }
    } else {
      this.accumulator = 0;
    }

    this.view.draw(this, dt);
    this.frame = requestAnimationFrame(this.loop);
  };

  private respawn() {
    const distance = this.checkpointDistance;
    this.player.reset(this.world.river.center(distance), distance);
    this.world.reset(distance);
    for (const chunk of this.world.chunks) {
      if (chunk.bridge.distance < distance && chunk.bridge.distance > 0)
        chunk.bridge.active = false;
    }
    for (const bolt of this.bolts) bolt.active = false;
    this.input.take('fire');
    this.refueling = false;
    this.cooldown = 0;
    this.warningCooldown = 0;
    this.view.reset();
  }

  private update(dt: number) {
    if (this.recovery > 0) {
      this.recovery -= dt;
      if (this.recovery <= 0) {
        if (this.lives === 0) this.state = 'GAME_OVER';
        else {
          this.respawn();
          this.announce(
            this.checkpoint ? 'Checkpoint restored' : 'Flight restarted',
          );
        }
      }
      return;
    }

    this.time += dt;
    this.statusTimer -= dt;
    if (this.statusTimer <= 0) this.status = '';

    const steer =
      Number(this.input.pressed('right')) - Number(this.input.pressed('left'));
    const throttle =
      Number(this.input.pressed('faster')) -
      Number(this.input.pressed('slower'));
    const player = this.player;
    player.update(dt, steer, throttle);
    this.world.stream(player.distance);
    for (const chunk of this.world.chunks)
      if (chunk.enemy.active) chunk.enemy.update(this.time);
    if (
      player.fireCooldown <= 0 &&
      (this.input.take('fire') || this.input.pressed('fire'))
    ) {
      this.fire();
    }
    this.updateBolts(dt);
    this.updateFuel(dt);

    const river = this.world.river;
    if (
      Math.abs(player.x - river.center(player.distance)) + 0.45 >=
      river.halfWidth(player.distance)
    ) {
      this.crash('Canyon wall');
    } else if (player.fuel <= 0) {
      this.crash('Fuel depleted');
    } else {
      this.checkCollisions();
    }
  }

  private updateFuel(dt: number) {
    const player = this.player;
    this.refueling = false;
    for (const chunk of this.world.chunks) {
      if (chunk.fuel.overlaps(player.x, player.distance)) {
        this.refueling = true;
        player.fuel = Math.min(1, player.fuel + dt * 1.75);
        break;
      }
    }
    this.cooldown -= dt;
    if (this.refueling && this.cooldown <= 0) {
      this.view.effect('fuel', player.x, player.distance);
      this.cooldown = 0.18;
    }
    this.warningCooldown -= dt;
    if (
      player.fuel < LOW_FUEL &&
      !this.refueling &&
      this.warningCooldown <= 0
    ) {
      this.view.effect('warning', player.x, player.distance);
      this.warningCooldown = 1.4;
    }
  }

  private checkCollisions() {
    const { player } = this;
    for (const { enemy, bridge } of this.world.chunks) {
      if (
        enemy.active &&
        Math.abs(enemy.distance - player.distance) < 1.9 &&
        Math.abs(enemy.x - player.x) < enemy.halfWidth + 0.5
      ) {
        this.crash('Traffic collision');
        break;
      }
      if (bridge.active && Math.abs(bridge.distance - player.distance) < 1.9) {
        this.crash('Bridge collision');
        break;
      }
    }
  }

  private fire() {
    for (const bolt of this.bolts) {
      if (bolt.active) continue;
      bolt.reset(this.player.x, this.player.distance + 2.7);
      this.player.fireCooldown = FIRE_INTERVAL;
      this.view.effect('shot', bolt.x, bolt.distance);
      break;
    }
  }

  private updateBolts(dt: number) {
    const river = this.world.river;
    for (const bolt of this.bolts) {
      if (!bolt.active) continue;
      bolt.update(dt);
      if (!bolt.active) continue;
      const bank = river.firstBankImpact(bolt.x, bolt.previous, bolt.distance);

      for (const chunk of this.world.chunks) {
        const { enemy, bridge } = chunk;
        if (
          enemy.active &&
          bolt.impactDistance(enemy.x, enemy.distance, enemy.halfWidth, 1.4) <
            bank
        ) {
          this.world.defeatEnemy(chunk);
          bolt.active = false;
          this.addScore(enemy.points);
          this.view.effect('blast', enemy.x, enemy.distance);
          break;
        }
        if (
          bridge.active &&
          bolt.impactDistance(
            bridge.x,
            bridge.distance,
            bridge.halfWidth,
            1.1,
          ) < bank
        ) {
          bolt.active = false;
          const hitX = bridge.hit(bolt.x);
          if (!bridge.active) {
            const sector =
              Math.floor(bridge.distance / (CHUNK_LENGTH * BRIDGE_INTERVAL)) +
              1;
            this.checkpoint = Math.max(this.checkpoint, sector);
            this.checkpointDistance = Math.max(
              this.checkpointDistance,
              bridge.distance + 8,
            );
            this.world.discardDefeatedEnemiesBeforeCheckpoint(
              this.checkpointDistance,
            );
            this.addScore(BRIDGE_POINTS);
            this.announce('Checkpoint secured');
            this.view.effect('bridge', bridge.x, bridge.distance);
          } else {
            this.view.effect('hit', hitX, bridge.distance);
          }
          break;
        }
      }
      if (bank !== Infinity) bolt.active = false;
    }
  }

  private addScore(points: number) {
    this.score += points;
    if (this.score <= this.best) return;
    this.best = this.score;
    try {
      localStorage.setItem('canyon-vector-best', String(this.best));
    } catch {
      /* The in-memory score still works. */
    }
  }

  private announce(status: string) {
    this.status = status;
    this.statusTimer = 2.4;
  }

  private crash(reason: string) {
    this.lives--;
    this.recovery = 1.05;
    this.refueling = false;
    this.announce(reason);
    this.view.effect('crash', this.player.x, this.player.distance);
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }
}
