import { Outlines, RoundedBox, ToonMaterial } from "@cabane/engine";
import type { SceneModelProps } from "@cabane/engine";
import { DoubleSide } from "three";
import { linenPanel } from "./linen-panel";
import { TiedLinenPair } from "./tied-linen-pair";

const panel = linenPanel(1, false);

/** One window's track and a single panel, gathered toward the selected side. */
export function SingleWindowCurtain({ size, variant, color }: SceneModelProps) {
  if (variant === "linen-tiebacks") {
    return (
      <group scale={[size[0] / 1.2, size[1] / 2.4, size[2] / 0.12]}>
        <TiedLinenPair color={color} />
      </group>
    );
  }
  const side = variant === "right" ? 1 : -1;
  return (
    <group name="single-window-curtain" scale={[size[0] / 1.2, size[1] / 2.4, size[2] / 0.12]}>
      <RoundedBox
        position={[0, 2.36, 0.06]}
        args={[1.2, 0.08, 0.12]}
        smoothness={2}
        bevelSegments={1}
        radius={0.006}
        castShadow
      >
        <ToonMaterial color="#dedbd3" />
        <Outlines color="#aaa399" thickness={0.0015} screenspace={false} />
      </RoundedBox>
      <mesh
        name="pleated-linen"
        scale-x={side}
        geometry={panel}

        castShadow
        receiveShadow
      >
        <ToonMaterial color={color ?? "#d8c8ad"} finish="linen" side={DoubleSide} vertexColors />
      </mesh>
    </group>
  );
}
