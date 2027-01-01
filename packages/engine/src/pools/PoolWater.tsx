import { useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { OrthographicCamera, type InstancedMesh, type Mesh, type Vector3 } from "three";
import { ToonMaterial } from "../rendering";
import { PoolWaterMaterial } from "./PoolWaterMaterial";
import type { FloorCoordinates, PoolSpec } from "../types";
import { poolVerticalLayout, poolWorldRing } from "./pool-footprint";
import { poolShapes } from "./pool-shapes";
import { DROPLET_COUNT, poolImpacts } from "./pool-impacts";
import { poolEdgeMap } from "./pool-water-maps";

export function PoolWater({
  pool,
  coordinates,
  reducedMotion = false,
}: {
  pool: PoolSpec;
  coordinates: FloorCoordinates;
  reducedMotion?: boolean;
}) {
  const surface = useRef<Mesh>(null);
  const spray = useRef<InstancedMesh>(null);
  const invalidate = useThree((state) => state.invalidate);
  const { water, bottom } = poolVerticalLayout(pool);
  const { shapes, edge, impacts } = useMemo(() => {
    const ring = poolWorldRing(pool.polygon, coordinates);
    return { shapes: poolShapes([[ring]]), edge: poolEdgeMap(ring), impacts: poolImpacts() };
  }, [pool.polygon, coordinates]);
  useEffect(() => () => edge.map.dispose(), [edge]);
  const time = useMemo(() => ({ value: 0 }), []);
  const waterImpact = useCallback(
    (point: Vector3, delay = 0) => {
      if (!surface.current || reducedMotion) return;
      const local = surface.current.worldToLocal(point.clone());
      impacts.strike(local.x, -local.y, delay);
      invalidate();
    },
    [impacts, invalidate, reducedMotion],
  );
  useLayoutEffect(() => {
    if (reducedMotion) impacts.advance(Infinity, spray.current);
  }, [reducedMotion, impacts]);
  useFrame((_, delta) => {
    if (reducedMotion) return;
    // Ambient waves borrow existing frames. Only actual hits wake an idle scene.
    const dt = Math.min(delta, 0.05);
    time.value += dt;
    if (impacts.advance(dt, spray.current)) invalidate();
  });
  return (
    <>
      <mesh
        ref={surface}
        name={`pool-water-${pool.id}`}
        position={[0, water, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        userData={{ waterImpact }}
        onClick={(event) => {
          if (
            event.camera instanceof OrthographicCamera &&
            event.button === 0 &&
            event.delta <= 3 &&
            event.intersections[0]?.object === event.object
          )
            waterImpact(event.point);
        }}
      >
        <shapeGeometry args={[shapes]} />
        <PoolWaterMaterial edge={edge} depth={water - bottom} time={time} hits={impacts.hits} />
      </mesh>
      {!reducedMotion && (
        <instancedMesh
          name={`pool-spray-${pool.id}`}
          ref={spray}
          args={[undefined, undefined, DROPLET_COUNT]}
          position={[0, water, 0]}
          visible={false}
          frustumCulled={false}
          raycast={() => {}}
        >
          <icosahedronGeometry args={[1, 0]} />
          <ToonMaterial color="#c0eef3" />
        </instancedMesh>
      )}
    </>
  );
}
