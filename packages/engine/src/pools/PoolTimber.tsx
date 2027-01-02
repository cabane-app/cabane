import { useEffect, useMemo } from "react";
import { DoubleSide } from "three";
import { ArchitecturalMaterial } from "../architecture-scene/ArchitecturalMaterial";
import { useScannedFinish } from "../scanned-finishes";
import type { FloorCoordinates, PoolSpec } from "../types";
import { poolTimberGeometry } from "./pool-timber-geometry";

/** The shell, courses and uprights share a single draw and a single oak scan. */
export function PoolTimber({
  pool,
  coordinates,
}: {
  pool: PoolSpec;
  coordinates: FloorCoordinates;
}) {
  const geometry = useMemo(() => poolTimberGeometry(pool, coordinates), [pool, coordinates]);
  const grain = useScannedFinish("joinery-oak", "grounds");
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <group name={`pool-timber-${pool.id}`}>
      <mesh
        name={`pool-timber-shell-${pool.id}`}
        userData={{ thumbnailPending: grain === null }}
        geometry={geometry}
        castShadow
        receiveShadow
      >
        <ArchitecturalMaterial
          feature="grounds"
          vertexColors
          side={DoubleSide}
          map={grain ?? null}
          bumpMap={grain ?? null}
          bumpScale={0.0025}
          roughness={0.54}
        />
      </mesh>
    </group>
  );
}
