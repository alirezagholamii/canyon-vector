import {
  clamp,
  CRUISE_SPEED,
  lerp,
  MAX_SPEED,
  MIN_SPEED,
} from '../core/Constants';

export class PlayerJet {
  x = 0;
  distance = 0;
  lateralSpeed = 0;
  speed = CRUISE_SPEED;
  bank = 0;
  fuel = 1;
  fireCooldown = 0;

  reset(x: number, distance: number) {
    this.x = x;
    this.distance = distance;
    this.lateralSpeed = 0;
    this.speed = CRUISE_SPEED;
    this.bank = 0;
    this.fuel = 1;
    this.fireCooldown = 0;
  }

  update(dt: number, steer: number, throttle: number) {
    const target =
      throttle > 0 ? MAX_SPEED : throttle < 0 ? MIN_SPEED : CRUISE_SPEED;
    this.speed = lerp(this.speed, target, dt * 2.6);
    this.lateralSpeed = lerp(this.lateralSpeed, steer * 22, dt * 7.8);
    this.bank = lerp(this.bank, -this.lateralSpeed * 0.026, dt * 9);
    this.distance += this.speed * dt;
    this.x += this.lateralSpeed * dt;
    this.fuel = clamp(this.fuel - dt * (0.021 + this.speed * 0.00052), 0, 1);
    this.fireCooldown -= dt;
  }
}
