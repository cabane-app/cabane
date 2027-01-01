import { useEffect, useMemo } from "react";
import { Outlines, ToonMaterial, useGardenMaps, type SceneItemSize } from "@cabane/engine";
import { GardenLeaves, TreeBark } from "../vegetation/garden-materials";
import { fitVegetation } from "../vegetation/geometry";
import { createOliveCrownGeometry } from "./olive-crown-geometry";
import { createOliveWoodGeometry } from "./olive-wood-geometry";

export const OLIVE_TREE_SIZE = [3.8, 3.6, 3.2] as const;

export function OliveTree({ size = OLIVE_TREE_SIZE }: { size?: SceneItemSize }) {
  const maps = useGardenMaps("ash");
  const textured = Boolean(maps.leaves);
  const geometry = useMemo(
    () =>
      fitVegetation(
        { ...createOliveWoodGeometry(), ...createOliveCrownGeometry(textured) },
        OLIVE_TREE_SIZE,
      ),
    [textured],
  );
  useEffect(() => () => Object.values(geometry).forEach((part) => part.dispose()), [geometry]);

  return (
    <group
      name="olive-tree"
      userData={{ thumbnailPending: maps.pending }}
      scale={[size[0] / 3.8, size[1] / 3.6, size[2] / 3.2]}
    >
      <mesh
        name="olive-root-flare-and-twisted-trunk"
        geometry={geometry.trunk}
        castShadow
        receiveShadow
        userData={{ walkCollider: true }}
      >
        <TreeBark maps={maps} fluted />
        <Outlines color="#514a3d" thickness={0.0015} screenspace={false} />
      </mesh>
      <mesh name="olive-sculpted-boughs" geometry={geometry.boughs} castShadow receiveShadow>
        <TreeBark maps={maps} fluted />
        <Outlines color="#514a3d" thickness={0.0015} screenspace={false} />
      </mesh>
      <mesh name="olive-rounded-leaf-sprays" geometry={geometry.leaves} castShadow receiveShadow>
        <GardenLeaves maps={maps} tint="#bed9c2" />
      </mesh>
      <mesh name="olive-fruit" geometry={geometry.olives} castShadow>
        <ToonMaterial vertexColors />
      </mesh>
    </group>
  );
}
