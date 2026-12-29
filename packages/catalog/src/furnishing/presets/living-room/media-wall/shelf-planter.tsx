import { finishTurnedProfile } from "../../construction";
import { ToonMaterial } from "@cabane/engine";
import { LatheGeometry, Vector2 } from "three";
import { HouseplantFoliage, type HouseplantGrowth } from "../../decor/houseplant-foliage";
import type { Point } from "../../outdoor/vegetation/geometry";

const coils = [new Vector2(0, 0), new Vector2(0.08, 0)];
for (let i = 0; i < 11; i++) {
  const radius = 0.082 + 0.0017 * i;
  const y = 0.012 * i;
  coils.push(new Vector2(radius + 0.004, y + 0.006), new Vector2(radius, y + 0.012));
}
coils.push(
  new Vector2(0.103, 0.14),
  new Vector2(0.098, 0.145),
  new Vector2(0.089, 0.145),
  new Vector2(0.087, 0.119),
  new Vector2(0, 0.119),
);
const basket = finishTurnedProfile(new LatheGeometry(coils, 20));

const growth: HouseplantGrowth = {
  min: [-0.138, 0.122, -0.126],
  max: [0.138, 0.334, 0.126],
  stems: [],
  leaves: [],
  bark: "#69763e",
};
for (let i = 0; i < 11; i++) {
  const x = Math.cos(2.4 * i),
    z = Math.sin(2.4 * i);
  const start: Point = [0.039 * x, 0.201 + i * 0.011, 0.039 * z];
  growth.stems.push([[0, 0.122, 0], start, 0.004, 0.002]);
  growth.leaves.push({
    start,
    tip: [x * (0.152 - 0.006 * i), 0.145 + i * 0.017, z * (0.152 - 0.006 * i)],
    width: 0.044 - 0.001 * i,
    arch: 0.028,
    roll: 0.68 * Math.sin(i * 2.7),
    color: ["#6d8346", "#849d52", "#7a9647"][i % 3],
  });
}

export function ShelfPlanter() {
  return (
    <group name="woven-shelf-planter">
      <mesh geometry={basket} castShadow receiveShadow>
        <ToonMaterial finish="rattan" color="#bf965d" />
      </mesh>
      <mesh position={[0, 0.122, 0]} receiveShadow>
        <cylinderGeometry args={[0.0876, 0.088, 0.005, 20]} />
        <ToonMaterial color="#463526" />
      </mesh>
      <HouseplantFoliage growth={growth} />
    </group>
  );
}
