export const STEP = 1 / 120;
export const MAX_FRAME = 0.05;
export const CHUNK_LENGTH = 48;
export const CHUNK_COUNT = 9;
export const BEHIND_CHUNKS = 2;
export const TERRAIN_STEPS = 12;
export const BRIDGE_INTERVAL = 4;
export const BRIDGE_POINTS = 500;
export const START_LIVES = 3;
export const LOW_FUEL = 0.25;
export const CRUISE_SPEED = 24;
export const MIN_SPEED = 12;
export const MAX_SPEED = 38;
export const JET_HEIGHT = 3;
export const BOLT_COUNT = 32;
export const BOLT_SPEED = 100;
export const FIRE_INTERVAL = 0.19;
export const PARTICLE_COUNT = 360;

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
