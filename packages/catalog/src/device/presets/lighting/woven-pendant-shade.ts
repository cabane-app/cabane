import { BufferGeometry, Float32BufferAttribute } from "three";

const sectors = 60;
const courses = [0, 0.1, 0.27, 0.55, 0.8, 1];

// Each of the six scallops is held by two ribs. Cane, ribs and bound edge use
// the same profile so their silhouettes meet from above and from below.
function shadePoint(t: number, angle: number, radial = 0, vertical = 0) {
  const radius = 0.016 + 0.407 * t;
  const wave = 0.051 * Math.cos(angle * 6 - 0.4 * Math.PI) * t * t;
  return [
    (radius + radial) * Math.cos(angle) * (0.4235 / 0.43),
    -0.3 - 0.222 * Math.pow(t, 1.24) + wave + vertical,
    (radius + radial) * Math.sin(angle),
  ];
}

function strip(
  columns: number,
  steps: number,
  position: (column: number, step: number) => number[],
  segmented = false,
) {
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let column = 0; column < columns; column++) {
    for (let step = 0; step < steps; step++) {
      vertices.push(...position(column, step));
      if (step === 0 || (segmented && column % 2 === 1)) continue;
      const a = column * steps + step - 1;
      const b = ((column + 1) % columns) * steps + step - 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const turn = (column: number) => (column * Math.PI * 2) / sectors;
export const shade = strip(sectors, courses.length, (column, step) =>
  shadePoint(courses[step], turn(column)),
);
export const binding = strip(sectors, 7, (column, step) => {
  const phi = (-step * Math.PI) / 3;
  return shadePoint(1, turn(column), 0.007 * Math.cos(phi), 0.007 * Math.sin(phi));
});
export const ribs = strip(
  24,
  courses.length,
  (column, step) => {
    const theta = turn(Math.floor(column / 2) * 5 + 2);
    const halfWidth = 0.0025 / (0.016 + 0.407 * courses[step]);
    return shadePoint(courses[step], theta + (column % 2 ? halfWidth : -halfWidth), 0, -0.004);
  },
  true,
);
