import { GardenLeaves } from "./vegetation/garden-materials";
import { ToonMaterial, useGardenMaps, type SceneModelProps } from "@cabane/engine";
import { useMemo, useEffect } from "react";
import { createShrubSprays } from "./garden-shrub-sprays";

export const GARDEN_SHRUB_SIZE = [1.35, 0.92, 1.15] as const;

export function GardenShrub({ size }: SceneModelProps) {
  const maps = useGardenMaps("shrub");
  const textured = Boolean(maps.leaves);
  const geometry = useMemo(() => createShrubSprays(textured), [textured]);
  useEffect(
    () => () => {
      geometry.leaves.dispose();
      geometry.wood.dispose();
    },
    [geometry],
  );
  return (
    <group
      name="garden-shrub"
      userData={{ thumbnailPending: maps.pending }}
      scale={[size[0] / 1.35, size[1] / 0.92, size[2] / 1.15]}
    >
      <mesh geometry={geometry.wood} castShadow receiveShadow>
        <ToonMaterial color="#715c43" />
      </mesh>
      <mesh geometry={geometry.leaves} castShadow receiveShadow>
        <GardenLeaves maps={maps} tint="#b8cc92" />
      </mesh>
    </group>
  );
}
