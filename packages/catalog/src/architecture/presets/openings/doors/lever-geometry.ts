import { BoxGeometry, Float32BufferAttribute, type BufferGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { turnedHardware } from "../turned-hardware";

export function leverGeometry(white: boolean, sash: boolean, side: -1 | 1, scale: number) {
  const face = sash ? 0.0325 : 0.025;
  const reach = (white ? 0.054 : 0.076) - face;
  const radius = white ? 0.027 : 0.031;
  const parts: BufferGeometry[] = [];
  for (const sign of [-1, 1]) {
    const handle = turnedHardware(
      [
        [radius, 0, 0.4],
        [radius, 0.006, 0.82],
        [radius - 0.002, 0.009, 1],
        [0.016, 0.009, 0.9],
        [0.014, 0.008, 0.42],
        [0.012, 0.011, 0.72],
        [0.011, reach, 1],
      ],
      20,
    );
    const lock = turnedHardware(
      [
        [0.022, 0, 0.38],
        [0.022, 0.005, 0.85],
        [0.02, 0.007, 1],
        [0.012, 0.007, 0.93],
        [0.01, 0.006, 0.35],
        [0.009, 0.008, 0.85],
        [0, 0.008, 0.8],
      ],
      16,
    );
    for (const piece of [handle, lock]) {
      piece
        .rotateX((sign * Math.PI) / 2)
        .scale(scale, scale, scale)
        .translate(0, piece === lock ? -0.095 * scale : 0, sign * face);
      parts.push(piece);
    }
    const grip = new RoundedBoxGeometry(
      white ? 0.095 : 0.15,
      0.026,
      white ? 0.02 : 0.028,
      1,
      white ? 0.007 : 0.009,
    );
    const slot = new BoxGeometry(0.0035, 0.012, 0.001);
    for (const piece of [grip, slot]) {
      const arm = piece === grip;
      const count = piece.attributes.position.count;
      if (!piece.index) piece.setIndex(Array.from({ length: count }, (_, i) => i));
      piece.setAttribute(
        "color",
        new Float32BufferAttribute(new Float32Array(3 * count).fill(arm ? 1 : 0.045), 3),
      );
      piece
        .scale(scale, scale, scale)
        .translate(
          arm ? -side * (white ? 0.033 : 0.057) * scale : 0,
          arm ? 0 : -0.095 * scale,
          sign * (face + (arm ? reach : 0.0082) * scale),
        );
      parts.push(piece);
    }
  }
  const geometry = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  geometry.userData.preservePlanarFaces = true;
  return geometry;
}
