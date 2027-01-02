import { useEffect, useMemo } from "react";
import { ExtrudeGeometry, Float32BufferAttribute } from "three";
import { ArchitecturalMaterial } from "../architecture-scene/ArchitecturalMaterial";
import { useScannedFinish } from "../scanned-finishes";
import type { FloorCoordinates, PoolSpec } from "../types";
import {
  POOL_RIM_WIDTH_METERS,
  poolVerticalLayout,
  poolRimFootprint,
  poolWorldRing,
} from "./pool-footprint";
import { poolShapes } from "./pool-shapes";

// Wrap the boards and coping stones along the shoreline rather than projecting
// a floor pattern across the top. The same UVs turn down over the chamfer.
function coping(pool: PoolSpec, coordinates: FloorCoordinates) {
  const timber = pool.type === "above-ground-wood";
  const bevel = timber ? 0.008 : 0.006,
    thickness = timber ? 0.075 : 0.1 - 2 * bevel;
  const geometry = new ExtrudeGeometry(poolShapes(poolRimFootprint(pool.polygon, coordinates)), {
    depth: thickness,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelThickness: bevel,
    bevelSegments: 1,
    steps: 1,
  });
  const ring = poolWorldRing(pool.polygon, coordinates);
  let length = 0;
  const runs = ring.map(([x, z], i) => {
    const [ex, ez] = ring[(i + 1) % ring.length],
      dx = ex - x,
      dz = ez - z;
    const start = length,
      span = Math.hypot(dx, dz);
    length += span;
    return { start, span, x, z, dx, dz };
  });
  const repeats = Math.max(1, Math.round(length / (timber ? 1.52 : 1.17)));
  const { position, uv, normal } = geometry.attributes;
  const colors = [];
  let first = 0;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = -position.getY(i),
      y = position.getZ(i);
    let along = 0,
      distance = Infinity;
    for (const run of runs) {
      const t = Math.max(
        0,
        Math.min(1, ((x - run.x) * run.dx + (z - run.z) * run.dz) / (run.span * run.span)),
      );
      const d = (x - run.x - t * run.dx) ** 2 + (z - run.z - t * run.dz) ** 2;
      if (d < distance) {
        distance = d;
        along = run.start + run.span * t;
      }
    }
    const width = Math.sqrt(distance);
    const across = width + (thickness - y) * (width > POOL_RIM_WIDTH_METERS / 2 ? 1 : -1);
    // Keep triangles crossing the origin on a single repeat of the scan.
    if (i % 3 === 0) first = along;
    else along += Math.round((first - along) / length) * length;
    const longitudinal = (along / length) * repeats;
    if (timber) uv.setXY(i, across / 0.64, longitudinal);
    else uv.setXY(i, longitudinal, across * 0.9 + 0.122);
    const shade = normal.getZ(i) > 0.1 ? 1 : 0.65 + 0.29 * Math.max(0, y / thickness);
    colors.push(shade, shade, shade);
    if (!timber) position.setZ(i, y + bevel);
  }
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return geometry;
}

export function PoolRim({ pool, coordinates }: { pool: PoolSpec; coordinates: FloorCoordinates }) {
  const timber = pool.type === "above-ground-wood";
  const scan = useScannedFinish(timber ? "joinery-oak" : "masonry", "grounds");
  const geometry = useMemo(() => coping(pool, coordinates), [pool, coordinates]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh
      name={`pool-rim-${pool.id}`}
      position={[0, poolVerticalLayout(pool).rim, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
      geometry={geometry}
      userData={{ thumbnailPending: scan === null }}
      castShadow
      receiveShadow
    >
      <ArchitecturalMaterial
        feature="grounds"
        color={timber ? "#e1c29f" : scan ? "#fffdf9" : "#e2d9c6"}
        map={scan ?? null}
        bumpMap={scan ?? null}
        bumpScale={timber ? 0.0019 : 0.0024}
        roughness={timber ? 0.43 : 0.61}
        vertexColors
      />
    </mesh>
  );
}
