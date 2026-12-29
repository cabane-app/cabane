import { HouseplantFoliage, type HouseplantGrowth } from "./houseplant-foliage";
import { HouseplantPot } from "./houseplant-pot";
import type { Point } from "../outdoor/vegetation/geometry";

const trunk: Point[] = [
  [0, 0.29, 0],
  [0.022, 0.67, 0.014],
  [0.008, 1.1, -0.005],
  [0.065, 1.41, 0.016],
];
const growth: HouseplantGrowth = {
  min: [-0.457, 0.29, -0.273],
  max: [0.444, 1.643, 0.23],
  bark: "#927156",
  stems: [
    [trunk[0], trunk[1], 0.017, 0.014],
    [trunk[1], trunk[2], 0.014, 0.01],
    [trunk[2], trunk[3], 0.01, 0.006],
  ],
  bladeProfile: [0.02, 0.58, 0.94, 1, 0.79, 0.43, 0.01],
  leaves: [],
};

// A light, branched crown of hanging ficus leaves. New shoots stand higher
// and show a paler green while the older outer blades hang below their tip.
for (const [i, [branch, x, y, z]] of [
  [1, 0.084, 0.945, 0.15],
  [1, 0.207, 1.064, -0.096],
  [1, 0.032, 1.13, -0.178],
  [2, -0.25, 1.364, 0.002],
  [2, 0.123, 1.34, 0.138],
  [2, 0.256, 1.42, -0.071],
  [3, 0.056, 1.515, -0.191],
  [3, -0.03, 1.522, 0.122],
  [3, 0.08, 1.622, 0.01],
].entries()) {
  const end: Point = [x, y, z];
  const base = trunk[branch];
  const elbow: Point = [
    0.39 * x + 0.61 * base[0],
    0.37 * y + 0.63 * base[1],
    0.5 * z + 0.5 * base[2],
  ];
  growth.stems.push([base, elbow, 0.0078, 0.0055], [elbow, end, 0.0055, 0.003]);
  for (let j = 0; j < 6; j++) {
    const angle = Math.atan2(z, x) + i * 0.19 + j * 2.39996;
    const dx = Math.cos(angle),
      dz = Math.sin(angle);
    const length = 0.142 + 0.039 * Math.sin(i + j * 3.1);
    const bud = j === 0 || j === 2 ? elbow : end;
    const shoot: Point = [bud[0] + dx * 0.032, bud[1] + 0.012, bud[2] + dz * 0.032];
    growth.stems.push([bud, shoot, 0.0027, 0.0015]);
    growth.leaves.push({
      start: shoot,
      tip: [bud[0] + dx * length, bud[1] - 0.158 + 0.023 * j, bud[2] + dz * length],
      width: 0.036 + 0.008 * Math.sin(i * 2.14 + j),
      arch: 0.026 + 0.008 * Math.cos(i + j * 2.82),
      roll: 0.81 * Math.sin(i * 3.7 + j * 2.36),
      color: ["#6c873f", "#79944b", "#72904b", "#7c9a50", "#8da35b", "#a2b857"][j],
    });
  }
}
export function TallFicus() {
  return (
    <group name="grand-ficus-salon-custom">
      <HouseplantPot radius={0.153} height={0.34} color="#c5b399" outline="#8c7c63" />
      <HouseplantFoliage growth={growth} />
    </group>
  );
}
