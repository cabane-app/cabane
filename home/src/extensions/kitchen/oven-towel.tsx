import { ToonMaterial } from "@cabane/engine";
import { MilledSurface, type Face } from "./milled-surface";

// Wrap the cloth over the handle. Folds widen toward the two free hems.
const strips: Face[][] = [[], []];
const columns = [...Array.from({ length: 19 }, (_, i) => i * 0.05), 0.916, 0.928, 0.95, 1];
const profile = [
  [-0.293, 0.017],
  [-0.268, 0.017],
  [-0.121, 0.017],
  ...Array.from({ length: 9 }, (_, i) => [
    0.017 * Math.sin((i * Math.PI) / 8),
    0.017 * Math.cos((i * Math.PI) / 8),
  ]),
  [-0.12, -0.017],
  [-0.291, -0.017],
  [-0.333, -0.017],
];
function point(column: number, row: number) {
  const u = columns[column];
  const [y, z] = profile[row];
  const slack = Math.max(0, -y / 0.333);
  const fold = Math.sin(17 * u + slack) + Math.cos(29 * u) * 0.45;
  return [
    (u - 0.5) * (0.218 + 0.013 * slack),
    y + slack * (0.002 * fold + 0.009 * u),
    z + slack * 0.006 * fold,
  ] as const;
}
for (let c = 0; c < columns.length - 1; c++) {
  const faces = strips[c === 18 || c === 20 ? 1 : 0];
  for (let r = 0; r < profile.length - 1; r++) {
    faces.push([point(c, r), point(c + 1, r), point(c + 1, r + 1), point(c, r + 1)]);
  }
}

export function OvenTowel() {
  return (
    <group name="striped-tea-towel" position={[1.045, 0.647, 0.662]}>
      {strips.map((faces, i) => (
        <mesh key={i} castShadow receiveShadow>
          <MilledSurface faces={faces} />
          <ToonMaterial color={i === 0 ? "#eadfd2" : "#968878"} finish="linen" side={2} />
        </mesh>
      ))}
    </group>
  );
}
