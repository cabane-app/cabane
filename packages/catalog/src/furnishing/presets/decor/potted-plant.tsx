import { HouseplantFoliage, type HouseplantGrowth } from "./houseplant-foliage";
import { HouseplantPot } from "./houseplant-pot";
import type { Point } from "../outdoor/vegetation/geometry";

const growth: HouseplantGrowth = {
  min: [-0.3075, 0.31, -0.215],
  max: [0.3075, 1.105, 0.215],
  bark: "#778958",
  bladeProfile: [0.015, 0.31, 0.76, 0.97, 1, 0.86, 0.51, 0.17, 0.008],
  stems: [],
  leaves: [],
};
// Aspidistra petioles rise independently from the soil; older outer blades arch outward.
for (const [i, [x, y, z]] of [
  [-0.32, 0.605, 0.03],
  [0.28, 0.67, 0.12],
  [-0.19, 0.79, -0.18],
  [0.19, 0.88, -0.16],
  [-0.12, 0.9, 0.19],
  [-0.146, 0.961, -0.12],
  [0.174, 0.91, 0.115],
  [0.04, 0.73, 0.22],
  [0.061, 0.923, -0.2],
  [-0.24, 0.8, 0.125],
  [0.21, 0.63, -0.04],
  [0.112, 0.988, -0.035],
].entries()) {
  const start: Point = [x * 0.21, 0.52 + (y - 0.62) * 0.45, z * 0.21];
  growth.stems.push([[x * 0.13, 0.31, z * 0.13], start, 0.009, 0.005]);
  growth.leaves.push({
    start,
    tip: [x, y, z],
    width: 0.039 + 0.007 * (i % 3),
    arch: 0.121 + 0.038 * (i % 3),
    roll: 0.28 + Math.sin(i * 2.4) * 0.72,
    color: ["#738d40", "#7d9849", "#6b8641"][i % 3],
  });
}

export function PottedPlant({
  potColor = "#bd9072",
  glazed = false,
  potOutlineColor = "#75493c",
}: {
  potColor?: string;
  glazed?: boolean;
  potOutlineColor?: string;
}) {
  return (
    <group name="potted-plant">
      <HouseplantPot
        radius={0.22}
        height={0.36}
        color={potColor}
        outline={potOutlineColor}
        glazed={glazed}
      />
      <HouseplantFoliage growth={growth} />
    </group>
  );
}
