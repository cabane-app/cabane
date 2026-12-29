import { RoundedBox, ToonMaterial, type SceneItemSize } from "@cabane/engine";
import { RoundedFurniturePanel } from "../construction";
import { cribEnd, cribSpindles } from "./crib-joinery";
import { pocketAnimals } from "./crib-embroidery";

export const WOODEN_CRIB_SIZE = [0.76, 0.95, 1.46] as const;
const OAK = "#d9b791";
const IVORY = "#faf5eb";

/** A 70 × 140 cm cot with oak framing, painted slats and three exterior linen pockets. */
export function WoodenCrib({
  size = WOODEN_CRIB_SIZE,
  color,
}: {
  size?: SceneItemSize;
  color?: string | undefined;
}) {
  return (
    <group
      name="wooden-crib"
      scale={[size[0] / 0.76, size[1] / 0.95, size[2] / 1.46]}
      userData={{ walkCollider: true }}
    >
      {[-0.35, 0.35].flatMap((x) =>
        [-0.7, 0.7].map((z) => (
          <RoundedBox
            key={x + "-" + z}
            name="crib-post"
            position={[x, 0.461, z]}
            args={[0.06, 0.922, 0.06]}
            radius={0.012}
            smoothness={1}
            bevelSegments={1}
            castShadow
            receiveShadow
          >
            <ToonMaterial color={OAK} finish="oak" />
          </RoundedBox>
        )),
      )}
      {[-0.72, 0.68].map((z) => (
        <group key={z} position-z={z}>
          <mesh name="crib-end" geometry={cribEnd} dispose={null} castShadow receiveShadow>
            <ToonMaterial color={IVORY} />
          </mesh>
          <RoundedBox
            args={[0.741, 0.026, 0.057]}
            position={[0, 0.937, 0.02]}
            radius={0.011}
            smoothness={1}
            bevelSegments={1}
            castShadow
            receiveShadow
          >
            <ToonMaterial color={OAK} finish="oak" />
          </RoundedBox>
        </group>
      ))}
      {[-0.353, 0.353].map((x) => (
        <group key={x} position-x={x}>
          <mesh
            name="crib-side-slats"
            geometry={cribSpindles}
            dispose={null}
            castShadow
            receiveShadow
          >
            <ToonMaterial color={IVORY} />
          </mesh>
          <RoundedBox
            name="crib-bottom-rail"
            args={[0.039, 0.096, 1.362]}
            position={[0, 0.31, 0]}
            radius={0.006}
            smoothness={1}
            bevelSegments={1}
            castShadow
            receiveShadow
          >
            <ToonMaterial color={OAK} finish="oak" />
          </RoundedBox>
          <RoundedBox
            name="crib-top-rail"
            args={[0.046, 0.051, 1.362]}
            position={[0, 0.861, 0]}
            radius={0.01}
            smoothness={1}
            bevelSegments={1}
            castShadow
            receiveShadow
          >
            <ToonMaterial color={IVORY} />
          </RoundedBox>
        </group>
      ))}
      <mesh position={[0, 0.304, 0]} receiveShadow>
        <boxGeometry args={[0.705, 0.025, 1.39]} />
        <ToonMaterial color={OAK} finish="oak" />
      </mesh>
      <RoundedFurniturePanel
        name="crib-mattress-70x140"
        size={[0.697, 0.14, 1.37]}
        position={[0, 0.386, 0]}
        color="#efdbcf"
        finish="linen"
        radius={0.035}
        outline={false}
      />
      <RoundedFurniturePanel
        name="crib-blanket"
        size={[0.664, 0.036, 0.66]}
        position={[0, 0.472, 0.29]}
        color={color ?? "#d8d3bd"}
        finish="linen"
        radius={0.016}
        outline={false}
      />
      <RoundedFurniturePanel
        name="crib-folded-hem"
        size={[0.65, 0.026, 0.103]}
        position={[0, 0.493, 0.009]}
        color={color ?? "#dfdbc8"}
        finish="linen"
        radius={0.012}
        outline={false}
      />
      {pocketAnimals.map((embroidery, i) => (
        <group key={i} position={[0, 0.445, (i - 1) * 0.252]}>
          <RoundedBox
            name="crib-canvas-pocket"
            args={[0.016, 0.157, 0.218]}
            position-x={0.37}
            radius={0.007}
            smoothness={1}
            bevelSegments={1}
            castShadow
            receiveShadow
          >
            <ToonMaterial finish="linen" color="#f4eee1" />
          </RoundedBox>
          <mesh geometry={embroidery} dispose={null} position-x={0.3788} receiveShadow>
            <ToonMaterial color="#8c6955" />
          </mesh>
        </group>
      ))}
    </group>
  );
}
