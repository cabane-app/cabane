import { ToonMaterial } from "@cabane/engine";
import { MilledSurface, turned, type Face } from "./milled-surface";

const pot = turned(
  [0, 0, 0],
  [
    [0.048, 0],
    [0.053, 0.002],
    [0.058, 0.009],
    [0.063, 0.022],
    [0.067, 0.106],
    [0.067, 0.121],
    [0.066, 0.123],
    [0.061, 0.123],
    [0.059, 0.12],
    [0.059, 0.102],
  ],
  32,
);

// Each shield-shaped leaf curls down from the end of one stem. The pale
// midrib and branches share vertices with the green tissue, even at grazing angles.
const rows = [
  0, 0.015, 0.044, 0.075, 0.12, 0.18, 0.193, 0.3, 0.395, 0.405, 0.53, 0.59, 0.597, 0.71, 0.86,
  0.955, 1,
];
const columns = [-1, -0.85, -0.68, -0.35, -0.02, 0.02, 0.35, 0.68, 0.85, 1];
const foliage: Face[] = [];
const veins: Face[] = [];
for (const [angle, height, radius, reach, drop, width] of [
  [-1.06, 0.241, 0.041, 0.096, 0.104, 0.051],
  [0.13, 0.23, 0.055, 0.043, 0.151, 0.044],
  [1.19, 0.281, 0.042, 0.06, 0.145, 0.042],
  [2.77, 0.294, 0.038, 0.055, 0.114, 0.039],
  [-2.4, 0.255, 0.044, 0.082, 0.098, 0.046],
]) {
  const sin = Math.sin(angle),
    cos = Math.cos(angle);
  const grid = rows.map((t) =>
    columns.map((side) => {
      const edge = Math.abs(side);
      const span = width * (0.01 + 2.44 * Math.sqrt(t) * (1 - t) ** 1.08);
      const across = span * side + 0.015 * t * Math.sin(angle * 3);
      const outward = radius + reach * t + (0.025 - edge * 0.016) * Math.sin(Math.PI * t);
      const curl = 0.76 - 1.8 * t + 0.27 * Math.sin(Math.PI * edge) - 0.18 * edge * edge;
      const y =
        height -
        t * drop +
        0.021 * Math.sin(t * Math.PI) +
        span * (edge * curl + side * 0.17 * Math.cos(angle * 2.7));
      return [outward * sin + across * cos, y, outward * cos - across * sin] as const;
    }),
  );
  for (let r = 1; r < rows.length; r++) {
    const branch = rows[r] - rows[r - 1] < 0.014;
    for (let c = 1; c < columns.length; c++) {
      const faces = c === 5 || (branch && c > 1 && c < 9) ? veins : foliage;
      faces.push([grid[r - 1][c - 1], grid[r][c - 1], grid[r][c], grid[r - 1][c]]);
    }
  }
  const stem = [0.008, radius].map((distance, end) =>
    Array.from(
      { length: 6 },
      (_, i) =>
        [
          distance * sin + Math.sin((i * Math.PI) / 3) * 0.002,
          end === 0 ? 0.105 : height,
          distance * cos + Math.cos((i * Math.PI) / 3) * 0.002,
        ] as const,
    ),
  );
  for (let i = 0; i < 6; i++) {
    const next = (i + 1) % 6;
    veins.push([stem[0][i], stem[0][next], stem[1][next], stem[1][i]]);
  }
}

export function CounterPlant() {
  return (
    <group name="counter-alocasia">
      <mesh castShadow receiveShadow>
        <MilledSurface faces={pot} />
        <ToonMaterial color="#6e867a" finish="ceramic" />
      </mesh>
      <mesh position-y={0.106} receiveShadow>
        <cylinderGeometry args={[0.06, 0.059, 0.006, 24]} />
        <ToonMaterial color="#453835" />
      </mesh>
      <mesh castShadow receiveShadow>
        <MilledSurface faces={foliage} />
        <ToonMaterial color="#244332" finish="leaf" side={2} />
      </mesh>
      <mesh castShadow receiveShadow>
        <MilledSurface faces={veins} />
        <ToonMaterial color="#87a172" finish="leaf" side={2} />
      </mesh>
    </group>
  );
}
