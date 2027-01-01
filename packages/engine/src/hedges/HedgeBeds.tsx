import { useEffect, useMemo } from "react";
import { BufferGeometry, Float32BufferAttribute } from "three";
import { planPointToWorld } from "../geometry";
import { GROUND_ELEVATION_METERS } from "../ground-elevation";
import { floorFinishPreset } from "../floor-finishes/presets";
import { useScannedFinish } from "../scanned-finishes";
import { conformToTerrain } from "../terrain/terrain-geometry";
import type { TerrainSurface } from "../terrain/terrain-surface";
import type { FloorSpec, HedgeSpec } from "../types";

type Run = { hedge: HedgeSpec; terrain: TerrainSurface };
const repeat = floorFinishPreset("pine-bark").repeatMeters;

/** One feathered strip per planting, sharing a single draw across the garden.
 * The soil sits on the lawn and stops at built supports and upstairs decks. */
function plantingBed(floor: FloorSpec, runs: Run[], terrain: TerrainSurface) {
  const points: number[] = [],
    indices: number[] = [],
    uv: number[] = [],
    weights: number[] = [];
  for (const { hedge, terrain: support } of runs) {
    if (terrain && !support) continue;
    const ivy = hedge.style === "ivy-wall";
    if (
      !ivy &&
      hedge.style !== "clipped" &&
      hedge.style !== "rounded" &&
      hedge.style !== "mixed" &&
      hedge.style !== "bushy"
    )
      continue;
    const [x, z] = planPointToWorld(hedge.from, floor.coordinates);
    const [tx, tz] = planPointToWorld(hedge.to, floor.coordinates);
    const length = Math.hypot(tx - x, tz - z),
      dx = (tx - x) / length,
      dz = (tz - z) / length;
    const half = hedge.widthMeters * (ivy ? 0.22 : hedge.style === "clipped" ? 0.46 : 0.405);
    const feather = Math.min(0.113, half * 0.56, hedge.heightMeters * 0.1, length * 0.35);
    const count = Math.max(2, Math.min(220, Math.ceil(length / 0.24)));
    const inset = Math.min(half * 0.55, length * 0.3);
    for (let i = -1; i <= count + 1; i++) {
      const t = i < 0 ? -feather : i > count ? length + feather : (i * length) / count;
      const end = Math.max(0, 1 - Math.min(t, length - t) / inset);
      const taper = 1 - Math.min(1, end) * (ivy ? 0.03 : hedge.style === "clipped" ? 0.13 : 0.45);
      const fade = i < 0 || i > count ? 0 : i === 0 || i === count ? 0.72 : 1;
      for (let j = 0; j < 6; j++) {
        const side = j < 3 ? -1 : 1,
          band = j < 3 ? j : 5 - j;
        const variation =
          0.32 * Math.sin((x + t) * 13 + z * 8 + side) + 0.18 * Math.sin(t * 29 + side * 7);
        const width = Math.max(
          half * 0.075,
          half * taper + feather * (variation + [1, 0.16, -1.3][band]),
        );
        const px = x + t * dx - side * width * dz,
          pz = z + t * dz + side * width * dx;
        const k = points.length / 3;
        points.push(px, -pz, 0);
        uv.push(px / repeat, pz / repeat);
        // RGB survives terrain clipping. Carry shade and opacity separately.
        weights.push([1, 0.83, 0.4][band], fade * [0, 0.7, 0.95][band], 0);
        if (i >= 0 && j > 0) indices.push(k - 7, k - 6, k - 1, k - 6, k, k - 1);
      }
    }
  }
  if (!points.length) return null;
  const strip = new BufferGeometry();
  strip.setAttribute("position", new Float32BufferAttribute(points, 3));
  strip.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  strip.setAttribute("color", new Float32BufferAttribute(weights, 3));
  strip.setIndex(indices);
  strip.computeVertexNormals();
  const bed = conformToTerrain(strip, terrain);
  const values = bed.getAttribute("color");
  const tint = new Float32Array(values.count * 4);
  for (let i = 0; i < values.count; i++) {
    const tone = values.getX(i);
    tint.set([tone * 0.78, tone * 0.94, tone, values.getY(i)], i * 4);
  }
  bed.setAttribute("color", new Float32BufferAttribute(tint, 4));
  return bed;
}

export function HedgeBeds({
  floor,
  runs,
  terrain,
}: {
  floor: FloorSpec;
  runs: Run[];
  terrain: TerrainSurface;
}) {
  const geometry = useMemo(() => plantingBed(floor, runs, terrain), [floor, runs, terrain]);
  const bark = useScannedFinish(geometry ? "pine-bark" : undefined, "grounds");
  useEffect(() => () => geometry?.dispose(), [geometry]);
  if (!geometry) return null;
  const layer = (floor.groundZones?.length ?? 0) + 2;
  return (
    <mesh
      name="hedge-beds"
      geometry={geometry}
      position={[0, GROUND_ELEVATION_METERS + 0.007, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
      receiveShadow
      raycast={() => {}}
      renderOrder={layer}
    >
      <meshLambertMaterial
        key={bark ? "bark" : "soil"}
        map={bark ?? null}
        color={bark ? "white" : "#64402c"}
        vertexColors
        transparent
        depthWrite={false}
        polygonOffset
        polygonOffsetUnits={-layer}
        polygonOffsetFactor={terrain ? -layer : 0}
      />
    </mesh>
  );
}
