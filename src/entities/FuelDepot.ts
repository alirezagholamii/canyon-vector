export class FuelDepot {
  active = false;
  x = 0;
  distance = 0;

  reset(x: number, distance: number) {
    this.active = true;
    this.x = x;
    this.distance = distance;
  }

  overlaps(x: number, distance: number): boolean {
    return (
      this.active &&
      Math.abs(distance - this.distance) < 3.7 &&
      Math.abs(x - this.x) < 2.55
    );
  }
}
