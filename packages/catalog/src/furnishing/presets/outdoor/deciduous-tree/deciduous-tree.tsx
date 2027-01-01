import { useEffect, useMemo } from "react";
import { Outlines, useGardenMaps, type SceneModelProps } from "@cabane/engine";
import { GardenLeaves, TreeBark } from "../vegetation/garden-materials";
import { fitVegetation } from "../vegetation/geometry";
import { createDeciduousCrownGeometry } from "./deciduous-crown-geometry";
import { createDeciduousWoodGeometry } from "./deciduous-wood-geometry";

export const DECIDUOUS_TREE_SIZE = [2.4, 4.2, 2.4] as const;

export function DeciduousTree({ size }: SceneModelProps) {
  const maps = useGardenMaps("oak");
  const textured = Boolean(maps.leaves);
  const geometry = useMemo(
    () =>
      fitVegetation(
        { wood: createDeciduousWoodGeometry(), crown: createDeciduousCrownGeometry(textured) },
        DECIDUOUS_TREE_SIZE,
      ),
    [textured],
  );
  useEffect(() => () => Object.values(geometry).forEach((part) => part.dispose()), [geometry]);

  return (
    <group
      name="deciduous-tree"
      userData={{ thumbnailPending: maps.pending }}
      scale={[size[0] / 2.4, size[1] / 4.2, size[2] / 2.4]}
    >
      <mesh
        name="deciduous-roots-trunk-and-boughs"
        geometry={geometry.wood}
        castShadow
        receiveShadow
      >
        <TreeBark maps={maps} />
        <Outlines color="#4c4030" thickness={0.0015} screenspace={false} />
      </mesh>
      <mesh name="deciduous-layered-crown" geometry={geometry.crown} castShadow receiveShadow>
        <GardenLeaves maps={maps} tint="#c9e8ab" />
      </mesh>
    </group>
  );
}
