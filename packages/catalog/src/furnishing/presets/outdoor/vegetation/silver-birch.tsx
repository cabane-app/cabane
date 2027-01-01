import { useMemo, useEffect } from "react";
import { DoubleSide } from "three";
import { ToonMaterial, useGardenMaps, type SceneItemSize } from "@cabane/engine";
import { birchGeometry } from "./birch-geometry";
export const SILVER_BIRCH_SIZE = [2.8, 6, 2.6] as const;

export function SilverBirch({ size = SILVER_BIRCH_SIZE }: { size?: SceneItemSize }) {
  const { bark, normal, leaves, pending } = useGardenMaps("birch");
  const textured = Boolean(leaves);
  const geometry = useMemo(() => birchGeometry(SILVER_BIRCH_SIZE, textured), [textured]);
  useEffect(() => () => Object.values(geometry).forEach((part) => part.dispose()), [geometry]);
  return (
    <group
      name="silver-birch"
      userData={{ thumbnailPending: pending }}
      scale={[size[0] / 2.8, size[1] / 6, size[2] / 2.6]}
    >
      <mesh
        name="birch-leaders-and-boughs"
        geometry={geometry.wood}
        castShadow
        receiveShadow
        userData={{ walkCollider: true }}
      >
        <ToonMaterial
          key={`${bark?.id}-${normal?.id}`}
          vertexColors
          color={bark ? "white" : "#dfdace"}
          map={bark ?? null}
          normalMap={normal ?? null}
          normalScale={[0.56, 0.56]}
        />
      </mesh>
      <mesh name="birch-hanging-sprays" geometry={geometry.leaves} castShadow receiveShadow>
        <ToonMaterial
          key={leaves?.id ?? "plain"}
          vertexColors
          side={DoubleSide}
          map={leaves ?? null}
          alphaTest={leaves ? 0.31 : 0}
          color={leaves ? "#c8ffe2" : "#7c9b51"}
          finish="leaf"
        />
      </mesh>
    </group>
  );
}
