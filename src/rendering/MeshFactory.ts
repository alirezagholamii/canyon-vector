import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Part = [THREE.BufferGeometry, number, number, number, number];

function box(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  color: number,
): Part {
  return [new THREE.BoxGeometry(w, h, d), color, x, y, z];
}

function combine(parts: Part[]): THREE.BufferGeometry {
  const painted: THREE.BufferGeometry[] = [];
  const color = new THREE.Color();
  for (const [geometry, tint, x, y, z] of parts) {
    const shape = geometry.index ? geometry.toNonIndexed() : geometry;
    if (shape !== geometry) geometry.dispose();
    shape.translate(x, y, z);
    color.setHex(tint);
    const shades = new Float32Array(shape.getAttribute('position').count * 3);
    for (let i = 0; i < shades.length; i += 3) color.toArray(shades, i);
    shape.setAttribute('color', new THREE.BufferAttribute(shades, 3));
    painted.push(shape);
  }
  const geometry = mergeGeometries(painted);
  for (const part of painted) part.dispose();
  return geometry;
}

function cone(
  radius: number,
  length: number,
  sides: number,
  x: number,
  y: number,
  z: number,
  tint: number,
): Part {
  return [
    new THREE.ConeGeometry(radius, length, sides).rotateX(-Math.PI / 2),
    tint,
    x,
    y,
    z,
  ];
}

function wing(points: number[], thickness: number, color: number): Part {
  const path = new THREE.Shape();
  for (let i = 0; i < points.length; i += 2) {
    const x = points[i] ?? 0;
    const z = points[i + 1] ?? 0;
    if (i === 0) path.moveTo(x, z);
    else path.lineTo(x, z);
  }
  path.closePath();
  const geometry = new THREE.ExtrudeGeometry(path, {
    depth: thickness,
    bevelEnabled: false,
  });
  geometry.rotateX(Math.PI / 2);
  return [geometry, color, 0, thickness / 2, 0];
}

export class MeshFactory {
  readonly material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.86,
  });

  jet(enemy = false) {
    const hull = enemy ? 0xdd5c41 : 0xe4efde;
    const wings = enemy ? 0x9d3f39 : 0x829e98;
    const trim = enemy ? 0xffad5d : 0xf3ab45;
    return combine([
      box(0.88, 0.7, 3.2, 0, 0, 0, hull),
      cone(0.63, 2.1, 4, 0, 0, -2.45, hull),
      wing(
        [
          -0.4, -1, -2.95, 1.05, -2.72, 1.54, 0, 1, 2.72, 1.54, 2.95, 1.05, 0.4,
          -1,
        ],
        0.16,
        wings,
      ),
      wing([-0.3, 1.1, -1.25, 2.12, 0, 1.94, 1.25, 2.12, 0.3, 1.1], 0.15, hull),
      [
        new THREE.SphereGeometry(0.51, 6, 4).scale(0.74, 0.58, 1.75),
        0x164955,
        0,
        0.39,
        -0.97,
      ],
      box(0.1, 0.58, 0.8, 0, 0.43, 1.49, trim),
      box(0.3, 0.14, 0.36, -2.58, 0.04, 1.24, trim),
      box(0.3, 0.14, 0.36, 2.58, 0.04, 1.24, trim),
      box(0.69, 0.4, 0.65, 0, -0.06, 1.77, 0x284646),
      box(0.44, 0.22, 0.08, 0, -0.06, 2.12, trim),
    ]);
  }

  boat() {
    return combine([
      [
        new THREE.CylinderGeometry(1.45, 0.93, 0.75, 6).scale(0.72, 1, 1.72),
        0xce6345,
        0,
        0.46,
        0,
      ],
      box(1.45, 0.19, 2.84, 0, 0.88, 0, 0xe6a472),
      box(0.98, 0.51, 0.89, 0, 1.14, 0.36, 0x294a53),
      box(1.14, 0.15, 1.06, 0, 1.48, 0.36, 0xe6bb80),
      box(0.08, 0.59, 0.08, 0.2, 1.76, 0.58, 0xded8ad),
    ]);
  }

  helicopter() {
    return combine([
      [
        new THREE.SphereGeometry(1, 7, 5).scale(0.83, 0.59, 1.37),
        0xe58d51,
        0,
        0,
        -0.3,
      ],
      [
        new THREE.SphereGeometry(0.65, 6, 4).scale(0.93, 0.63, 0.8),
        0x254755,
        0,
        0.16,
        -1.07,
      ],
      box(0.28, 0.25, 1.93, 0, 0.05, 1.29, 0xc26b42),
      box(0.13, 0.76, 0.48, 0, 0.23, 2.14, 0xffb273),
      box(0.13, 0.18, 1.69, -0.66, -0.61, -0.16, 0x435456),
      box(0.13, 0.18, 1.69, 0.66, -0.61, -0.16, 0x435456),
      box(0.16, 0.35, 0.16, 0, 0.61, 0, 0x677a71),
    ]);
  }

  rotor() {
    return combine([
      box(5.1, 0.055, 0.22, 0, 0, 0, 0x717f73),
      box(0.19, 0.06, 3.8, 0, 0, 0, 0x566763),
      box(0.45, 0.06, 0.22, -2.26, 0, 0, 0xe9c477),
      box(0.45, 0.06, 0.22, 2.26, 0, 0, 0xe9c477),
    ]);
  }

  depot() {
    return combine([
      box(4.5, 0.27, 5.4, 0, 0.22, 0, 0x32625c),
      box(4.52, 0.1, 5.42, 0, 0.37, 0, 0x63dcb3),
      box(3.93, 0.12, 4.85, 0, 0.44, 0, 0x32665e),
      [
        new THREE.CylinderGeometry(0.72, 0.72, 1.17, 7),
        0xa3e3ad,
        -1.02,
        1.0,
        0.24,
      ],
      [
        new THREE.CylinderGeometry(0.72, 0.72, 1.17, 7),
        0x7cb996,
        1.02,
        1.0,
        0.24,
      ],
      box(0.28, 0.09, 1.19, 0, 0.55, -1.64, 0xe0f9c9),
      box(1.19, 0.09, 0.28, 0, 0.55, -1.64, 0xe0f9c9),
    ]);
  }

  bridge() {
    return combine([
      box(2, 0.47, 0.28, 0, 0.83, -1.05, 0x814a3c),
      box(2, 0.47, 0.28, 0, 0.83, 1.05, 0x814a3c),
      box(0.13, 1.04, 2.9, -0.53, 0.52, 0, 0x774f43),
      box(0.13, 1.04, 2.9, 0.53, 0.52, 0, 0x774f43),
    ]);
  }

  bridgeDeck() {
    return combine([
      box(1.98, 0.45, 3.1, 0, 1.3, 0, 0x814a3c),
      box(1.98, 0.09, 2.86, 0, 1.54, 0, 0xb68a66),
      box(1.98, 0.17, 0.19, 0, 1.75, -1.51, 0xf2b66d),
      box(1.98, 0.17, 0.19, 0, 1.75, 1.51, 0xf2b66d),
      box(0.38, 0.03, 0.11, -0.45, 1.61, 0, 0xf0d8a1),
      box(0.38, 0.03, 0.11, 0.45, 1.61, 0, 0xf0d8a1),
    ]);
  }

  traffic() {
    return combine([
      box(2.2, 0.45, 0.83, 0, 0.26, 0, 0x5e7d78),
      box(0.8, 0.47, 0.79, 0.71, 0.68, 0, 0xe6af65),
      box(1.06, 0.49, 0.75, -0.49, 0.7, 0, 0x446263),
    ]);
  }
}
