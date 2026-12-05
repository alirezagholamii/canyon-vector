import { BOLT_SPEED } from '../core/Constants';

export class Projectile {
  active = false;
  x = 0;
  distance = 0;
  previous = 0;
  private age = 0;

  reset(x: number, distance: number) {
    this.active = true;
    this.x = x;
    this.distance = distance;
    this.previous = distance;
    this.age = 0;
  }

  update(dt: number) {
    this.previous = this.distance;
    this.distance += BOLT_SPEED * dt;
    this.age += dt;
    if (this.age >= 1.2) this.active = false;
  }

  impactDistance(
    x: number,
    distance: number,
    halfWidth: number,
    halfDepth: number,
  ) {
    const entry = Math.max(this.previous, distance - halfDepth);
    if (
      entry > this.distance ||
      entry > distance + halfDepth ||
      Math.abs(this.x - x) > halfWidth + 0.27
    ) {
      return Infinity;
    }
    return entry;
  }
}
