export const BRIDGE_SEGMENTS = 3;
const INTACT_SEGMENTS = (1 << BRIDGE_SEGMENTS) - 1;

export class Bridge {
  active = false;
  x = 0;
  distance = 0;
  halfWidth = 0;
  private segments = 0;

  get intact(): boolean {
    return this.segments === INTACT_SEGMENTS;
  }

  reset(x: number, distance: number, halfWidth: number) {
    this.active = true;
    this.x = x;
    this.distance = distance;
    this.halfWidth = halfWidth;
    this.segments = INTACT_SEGMENTS;
  }

  hasSegment(index: number): boolean {
    return (this.segments & (1 << index)) !== 0;
  }

  segmentCenter(index: number): number {
    return this.x + this.halfWidth * ((2 * index + 1) / BRIDGE_SEGMENTS - 1);
  }

  hit(x: number): number {
    let nearest = -1;
    let nearestDistance = Infinity;
    for (let index = 0; index < BRIDGE_SEGMENTS; index++) {
      if (!this.hasSegment(index)) continue;
      const distance = Math.abs(this.segmentCenter(index) - x);
      if (distance >= nearestDistance) continue;
      nearest = index;
      nearestDistance = distance;
    }
    if (nearest < 0) return x;
    this.segments &= ~(1 << nearest);
    this.active = this.segments !== 0;
    return this.segmentCenter(nearest);
  }
}
