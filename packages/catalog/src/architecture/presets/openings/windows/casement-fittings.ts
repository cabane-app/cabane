import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { turnedHardware } from "../turned-hardware";

/** One draw per opening leaf. Local +X is the lock stile, +Z the handle side. */
export function casementFittings(width: number, height: number, depth: number) {
  const rail = Math.min(0.055, 0.14 * width, 0.14 * height);
  const scale = Math.min(1, rail / 0.055, height / 0.37);
  const x = width / 2 - rail * 0.32;
  const face = depth / 2;
  const spindle = turnedHardware(
    [
      [0.014, 0, 0.26],
      [0.014, 0.004, 0.72],
      [0.012, 0.006, 0.93],
      [0.01, 0.006, 0.37],
      [0.009, 0.008, 1],
      [0.009, 0.043, 1],
    ],
    14,
  );
  const plate = turnedHardware(
    [
      [0.012, -0.0005, 0.22],
      [0.014, 0.001, 0.34],
      [0.014, 0.005, 0.86],
      [0.012, 0.006, 1],
      [0, 0.006, 0.88],
    ],
    14,
  )
    .scale(1, 1, 2.7)
    .rotateX(Math.PI / 2);
  spindle.rotateX(Math.PI / 2).translate(0, 0, 0.0055);
  // A gently flared drop lever with a rolled end and clearance for the fingers.
  const lever = turnedHardware(
    [
      [0, -0.126, 0.65],
      [0.0085, -0.125, 0.75],
      [0.0125, -0.121, 1],
      [0.0125, -0.107, 1],
      [0.009, -0.028, 0.91],
      [0.012, -0.006, 0.95],
      [0.012, 0.004, 0.98],
      [0.009, 0.009, 0.97],
      [0, 0.011, 0.9],
    ],
    12,
  )
    .scale(1, 1, 0.85)
    .rotateX(-0.033)
    .translate(0, 0, 0.042);
  const parts = [plate, spindle, lever];
  for (const sign of [-1, 1]) {
    const fastener = turnedHardware(
      [
        [0.0028, 0, 0.15],
        [0.0028, 0.001, 0.34],
        [0, 0.0013, 0.72],
      ],
      8,
    );
    parts.push(fastener.rotateX(Math.PI / 2).translate(0, sign * 0.026, 0.0059));
  }
  for (const part of parts) part.scale(scale, scale, scale).translate(x, 0, face);
  for (const sign of [-1, 1]) {
    const knuckle = turnedHardware(
      [
        [0, -0.045, 0.52],
        [0.008, -0.044, 0.82],
        [0.009, -0.041, 0.96],
        [0.009, -0.002, 0.86],
        [0.007, -0.001, 0.18],
        [0.007, 0.001, 0.18],
        [0.009, 0.002, 0.96],
        [0.009, 0.041, 0.86],
        [0.008, 0.044, 0.98],
        [0, 0.045, 0.67],
      ],
      10,
    );
    parts.push(
      knuckle
        .scale(scale, scale, scale)
        .translate(-width / 2 + 0.011 * scale, sign * height * 0.35, face + 0.003 * scale),
    );
  }
  const combined = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  combined.userData.preservePlanarFaces = true;
  return combined;
}
