export enum EnemyKind {
  PatrolBoat,
  Helicopter,
  FighterJet,
}

const speeds = [0.84, 1.3, 3.4];
const rewards = [100, 175, 250];
const widths = [1.35, 1.55, 1.55];

export class Enemy {
  active = false;
  kind = EnemyKind.PatrolBoat;
  distance = 0;
  x = 0;
  direction = 1;
  halfWidth = 1.35;
  points = 100;
  private center = 0;
  private excursion = 0;
  private phase = 0;

  reset(
    kind: EnemyKind,
    distance: number,
    center: number,
    excursion: number,
    phase: number,
  ) {
    this.active = true;
    this.kind = kind;
    this.distance = distance;
    this.center = center;
    this.excursion = excursion;
    this.halfWidth = widths[kind] ?? 1.35;
    this.points = rewards[kind] ?? 100;
    this.phase = phase;
    this.update(0);
  }

  update(time: number) {
    const angle = this.phase + time * (speeds[this.kind] ?? 1);
    this.x = this.center + Math.sin(angle) * this.excursion;
    this.direction = Math.cos(angle);
  }
}
