import { ExtrudeGeometry, Float32BufferAttribute, Shape } from "three";
import type { StairFlight } from "../flight-geometry";
import type { StairGuardSegment } from "../guard-geometry";
import { OPEN_TREAD_THICKNESS } from "./StairPolygonSurface";
import { treadJoint } from "./tread-contact";

// All strokes run between local Z = -.5 and .5. The same instanced section
// follows slopes, level landings and the short chords around a spiral.
export function guardProfile(part: "grip" | "post") {
  const grip = part === "grip";
  const shape = new Shape();
  if (grip) {
    // Crown and thumb recess above the narrow backing channel.
    const side = [
      [0.32, -0.5],
      [0.32, -0.28],
      [0.44, -0.28],
      [0.5, -0.19],
      [0.5, 0.15],
      [0.44, 0.34],
      [0.31, 0.45],
      [0.14, 0.5],
    ];
    shape.moveTo(side[0][0], side[0][1]);
    for (const [x, y] of side.slice(1)) shape.lineTo(x, y);
    for (const [x, y] of side.reverse()) shape.lineTo(-x, y);
  } else {
    shape.moveTo(-0.5, -0.5);
    shape.lineTo(0.5, -0.5);
    shape.lineTo(0.5, 0.5);
    shape.lineTo(-0.5, 0.5);
  }
  shape.closePath();
  const levels = [-0.5, -0.44, -0.434, 0.422, 0.428, 0.5];
  const geometry = new ExtrudeGeometry(shape, {
    depth: 1,
    steps: grip ? 1 : levels.length - 1,
    bevelEnabled: false,
  });
  const { position, uv } = geometry.attributes;
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 3) {
    const y = (position.getY(i) + position.getY(i + 1) + position.getY(i + 2)) / 3;
    const z = (position.getZ(i) + position.getZ(i + 1) + position.getZ(i + 2)) / 3;
    const backing = grip && y < -0.255;
    const collar = !grip && (z < 0.4 || z > 0.6);
    for (let k = i; k < i + 3; k++) {
      const step = Math.round(position.getZ(k) * (levels.length - 1));
      const width = grip || step < 2 || step > 3 ? 1 : 0.79;
      position.setXYZ(
        k,
        position.getX(k) * width,
        position.getY(k) * width,
        grip ? position.getZ(k) - 0.5 : levels[step],
      );
      if (grip && z > 0 && z < 1)
        uv.setXY(
          k,
          0.42 + position.getX(k) * 0.06 + position.getY(k) * 0.08,
          position.getZ(k) + 0.5,
        );
      colors.set(backing ? [0.14, 0.13, 0.13] : collar ? [1.73, 1.56, 1.18] : [1, 1, 1], k * 3);
    }
  }
  geometry.computeVertexNormals();
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return geometry;
}

/** Recessed metal spacers couple adjacent open treads inside the rail line.
 * The gap is measured between the actual slab faces, including landings. */
export function treadSpacers(flight: StairFlight) {
  const parts: StairGuardSegment[] = [];
  if (flight.style && flight.style !== "open") return parts;
  for (let i = 1; i < flight.treads.length; i++) {
    const a = flight.treads[i - 1],
      b = flight.treads[i];
    const top = b.elevation - OPEN_TREAD_THICKNESS;
    if (top <= a.elevation + 0.005) continue;
    const joint = treadJoint(a, b);
    if (!joint || joint.length < 0.28) continue;
    const inset = Math.min(0.09, 0.15 * joint.length);
    for (const s of [inset, joint.length - inset]) {
      const x = joint.x + joint.dx * s,
        z = joint.z + joint.dz * s;
      parts.push({ from: [x, a.elevation, z], to: [x, top, z], width: 0.048 });
    }
  }
  return parts;
}
