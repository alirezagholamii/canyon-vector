import { BRIDGE_INTERVAL, CHUNK_LENGTH, clamp, lerp } from '../core/Constants';

export class RiverGenerator {
  constructor(readonly seed: number) {}

  random(index: number, salt: number): number {
    let hash =
      Math.imul(index ^ this.seed, 0x45d9f3b) ^ Math.imul(salt, 0x27d4eb2d);
    hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
    return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
  }

  center(distance: number): number {
    const scale = clamp((distance - 10) / 82, 0, 1);
    const anchor = Math.floor(distance / 83);
    const t = distance / 83 - anchor;
    const bend = lerp(
      this.random(anchor, 1),
      this.random(anchor + 1, 1),
      t * t * (3 - 2 * t),
    );
    return scale * ((bend * 2 - 1) * 14 + 6 * Math.sin(distance * 0.023));
  }

  halfWidth(distance: number): number {
    const index = Math.floor(distance / CHUNK_LENGTH);
    const local = distance - index * CHUNK_LENGTH;
    const squeeze = this.hasBridge(index)
      ? Math.max(0, 1 - Math.abs(local - 24) / 24)
      : 0;
    return 16.5 + Math.sin(distance * 0.047) * 2.1 - squeeze * 5.2;
  }

  firstBankImpact(x: number, start: number, end: number): number {
    if (this.outsideBank(x, start)) return start;

    const middle = (start + end) * 0.5;
    const crossesFirstHalf = this.outsideBank(x, middle);
    if (!crossesFirstHalf && !this.outsideBank(x, end)) return Infinity;

    let inside = crossesFirstHalf ? start : middle;
    let outside = crossesFirstHalf ? middle : end;
    for (let i = 0; i < 10; i++) {
      const sample = (inside + outside) * 0.5;
      if (this.outsideBank(x, sample)) outside = sample;
      else inside = sample;
    }
    return outside;
  }

  private outsideBank(x: number, distance: number): boolean {
    return Math.abs(x - this.center(distance)) >= this.halfWidth(distance);
  }

  hasBridge(index: number): boolean {
    return index > 0 && (index + 1) % BRIDGE_INTERVAL === 0;
  }
}
