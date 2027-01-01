import { useContext, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { DoubleSide, InstancedMesh } from "three";
import { ArchitecturalMaterial } from "../architecture-scene/ArchitecturalMaterial";
import { ivyBacking } from "./ivy-backing";
import { ToonMaterial } from "../rendering";
import { SceneStyleContext } from "../scene-style";
import { useGraphicsFeature } from "../graphics-features";
import { useNativeHedgeMap, useScannedFinish } from "../scanned-finishes";
import { ivyGrowth, type IvyBlade } from "./ivy-growth";
import { ivyLeaf } from "./ivy-leaf";

function IvyLeaves({ blades, young }: { blades: IvyBlade[]; young: boolean }) {
  const map = useNativeHedgeMap("ivy");
  const style = useContext(SceneStyleContext);
  const detailed = useGraphicsFeature("grounds") && style === "default";
  const mapped = Boolean(map);
  const leaf = useMemo(() => ivyLeaf(young, mapped), [young, mapped]);
  const instances = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = instances.current;
    if (!mesh) return;
    for (const [i, blade] of blades.entries()) {
      mesh.setMatrixAt(i, blade.matrix);
      mesh.setColorAt(i, blade.color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [blades]);
  // Keep terrain-adjusted matrices when the atlas replaces the solid foliage.
  useLayoutEffect(() => {
    instances.current?.computeBoundingBox();
    instances.current?.computeBoundingSphere();
  }, [blades, leaf]);
  useEffect(() => () => leaf.dispose(), [leaf]);
  return (
    <instancedMesh
      name={young ? "young-ivy-leaves" : "climbing-ivy-leaves"}
      userData={{ thumbnailPending: map === null }}
      ref={instances}
      args={[undefined, undefined, blades.length]}
      geometry={leaf}
      castShadow
      receiveShadow
    >
      {mapped && detailed ? (
        <meshStandardMaterial
          roughness={0.49}
          side={DoubleSide}
          map={map ?? null}
          alphaTest={0.38}
        />
      ) : (
        <ToonMaterial
          key={mapped ? "leaf" : "solid"}
          side={DoubleSide}
          map={map ?? null}
          alphaTest={mapped ? 0.38 : 0}
        />
      )}
    </instancedMesh>
  );
}

export function IvyCoveredWall({
  length,
  height,
  width,
}: {
  length: number;
  height: number;
  width: number;
}) {
  const growth = useMemo(() => ivyGrowth(length, height, width), [length, height, width]);
  const plaster = useScannedFinish("surface-plaster", "grounds");
  const backing = useMemo(() => ivyBacking(length, growth), [length, growth]);
  useEffect(() => () => backing.dispose(), [backing]);
  useEffect(() => () => growth.stems.dispose(), [growth]);
  return (
    <group name="dense-ivy-covered-wall">
      <mesh
        name="ivy-wall-plaster"
        geometry={backing}
        userData={{ thumbnailPending: plaster === null }}
        castShadow
        receiveShadow
      >
        <ArchitecturalMaterial
          feature="grounds"
          vertexColors
          roughnessMap={plaster ?? null}
          detail={plaster ? "mineral" : undefined}
          roughness={0.92}
        />
      </mesh>
      <mesh name="climbing-ivy-stems" geometry={growth.stems} castShadow receiveShadow>
        <ToonMaterial vertexColors />
      </mesh>
      <IvyLeaves blades={growth.leaves} young={false} />
      <IvyLeaves blades={growth.tips} young />
    </group>
  );
}
