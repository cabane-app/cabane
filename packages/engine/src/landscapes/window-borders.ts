import type { PlanPoint } from "../types";
import type { FieldPlot } from "./country-survey";
import type { Plant } from "./garden-layout";

export type WindowBorder = {
  x: number;
  z: number;
  along: PlanPoint;
  out: PlanPoint;
  height: number;
};

type Planting = Record<"shrubs" | "ferns" | "flowers" | "stones" | "grasses", Plant[]>;

export function plantWindowBorders(garden: Planting, plot: FieldPlot, random: () => number) {
  const beds: PlanPoint[] = [];
  for (const { x, z, along, out, height } of plot.site?.borders ?? []) {
    beds.push([x - plot.surveyX, z - plot.surveyZ]);
    const place = (plants: Plant[], size: number, dx: number, dz: number) => {
      plants.push({
        x: x - plot.surveyX + along[0] * dx + out[0] * dz,
        z: z - plot.surveyZ + along[1] * dx + out[1] * dz,
        size,
        width: 0.94 + 0.14 * random(),
        angle: random() * Math.PI * 2,
        tone: random(),
      });
    };
    const tall = random() > 0.3;
    if (tall) place(garden.shrubs, Math.min(height - 0.02, 0.54 + random() * 0.23), 0, -0.08);
    if (!tall || random() > 0.72) place(garden.stones, 0.27 + random() * 0.2, 0.18, 0.16);
    place(garden.ferns, 0.68 + 0.19 * random(), -0.16, tall ? 0.12 : -0.09);
    if (!tall) place(garden.ferns, 0.66, 0.17, -0.1);
    const bloom = random() < 0.8;
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4,
        r = Math.sqrt(random());
      const flower = bloom && i < 8;
      place(
        flower ? garden.flowers : garden.grasses,
        flower ? 0.72 + 0.46 * random() : 0.52 + 0.54 * random(),
        Math.cos(a) * r * 0.35,
        Math.sin(a) * r * 0.26 + 0.12,
      );
    }
  }
  return beds;
}
