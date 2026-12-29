import { finishTurnedProfile } from "../../construction";
import { CylinderGeometry, LatheGeometry, TorusGeometry, Vector2 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { HouseplantFoliage, type HouseplantGrowth } from "../../decor/houseplant-foliage";
import type { Point } from "../../outdoor/vegetation/geometry";
import { DiningOakMesh } from "./dining-construction";

const coils = Array.from({ length: 15 }, (_, i) => {
  const g = new TorusGeometry(0.012 + i * 0.014, 0.007, 4, 36);
  g.rotateX(Math.PI / 2);
  g.scale(1, 0.65, 0.91);
  g.translate(0, 0.7655, 0);
  return g;
});
const mat = mergeGeometries(coils);
coils.forEach((g) => g.dispose());

const pot = new LatheGeometry(
  [
    [0, 0.77],
    [0.065, 0.77],
    [0.076, 0.778],
    [0.079, 0.789],
    [0.09, 0.89],
    [0.093, 0.9],
    [0.092, 0.909],
    [0.089, 0.913],
    [0.083, 0.913],
    [0.081, 0.9],
    [0.079, 0.88],
    [0, 0.88],
  ].map((p) => new Vector2(...p)),
  96,
);
// The fluting is pressed into the continuous ceramic skin.
const skin = pot.attributes.position;
for (let i = 0; i < skin.count; i++) {
  const row = i % pot.parameters.points.length;
  if (row < 2 || row > 5) continue;
  const r = 1 + 0.022 * Math.sin(24 * Math.atan2(skin.getX(i), skin.getZ(i)));
  skin.setXYZ(i, skin.getX(i) * r, skin.getY(i), skin.getZ(i) * r);
}
pot.computeVertexNormals();
finishTurnedProfile(pot);
const soil = new CylinderGeometry(0.081, 0.081, 0.006, 24);
soil.translate(0, 0.896, 0);

const growth: HouseplantGrowth = {
  min: [-0.163, 0.898, -0.155],
  max: [0.163, 1.12, 0.155],
  stems: [],
  leaves: [],
  bladeProfile: [0.04, 0.61, 0.89, 1, 0.96, 0.78, 0.4, 0.03],
  bark: "#58703a",
};
for (let i = 0; i < 27; i++) {
  const angle = i * 2.39996,
    x = Math.cos(angle),
    z = Math.sin(angle);
  const t = i / 26,
    h = 0.963 + t * 0.134;
  const reach = 0.17 - 0.111 * t;
  const start: Point = [x * reach * 0.43, h, z * reach * 0.43];
  growth.stems.push([[x * 0.012, 0.897, z * 0.012], start, 0.003, 0.0015]);
  growth.leaves.push({
    start,
    tip: [x * reach, h - 0.058 + t * 0.096, z * reach],
    width: 0.047 - t * 0.022,
    arch: 0.014 + 0.008 * Math.cos(i * 3.2),
    roll: 0.86 * Math.sin(i * 1.72),
    color: ["#4c6639", "#678347", "#5d763d", "#77955a"][i % 4],
  });
}

export function LivingRoomTablePlant() {
  return (
    <group name="plante-table-salon">
      <DiningOakMesh
        name="coiled-woven-table-mat"
        geometry={mat}
        finish="rattan"
        color="#aa8254"
        outline={false}
      />
      <DiningOakMesh name="sage-ceramic-planter" geometry={pot} finish="ceramic" color="#899264" />
      <DiningOakMesh
        name="potting-soil"
        geometry={soil}
        finish="terracotta"
        color="#403a25"
        outline={false}
      />
      <HouseplantFoliage growth={growth} />
    </group>
  );
}
