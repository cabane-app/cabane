import { Outlines, ToonMaterial, type SceneItemSize } from "@cabane/engine";
import {
  stoolBentBack,
  stoolCushion,
  stoolFootrails,
  stoolFrame,
  stoolSeatPan,
} from "./counter-stool-frame";

export const COUNTER_STOOL_SIZE = [0.48, 0.92, 0.5] as const;

/** Oak counter stool with a 65 cm padded seat, low back, and foot rail. */
export function CounterStool({
  size = COUNTER_STOOL_SIZE,
  color,
}: {
  size?: SceneItemSize;
  color?: string | undefined;
}) {
  return (
    <group
      name="counter-stool"
      scale={[size[0] / 0.48, size[1] / 0.92, size[2] / 0.5]}
      userData={{ walkCollider: true }}
    >
      <mesh name="counter-stool-leg" geometry={stoolFrame} dispose={null} castShadow receiveShadow>
        <ToonMaterial color="#96673e" finish="oak" />
      </mesh>
      <mesh
        name="counter-stool-footrail"
        geometry={stoolFootrails}
        dispose={null}
        castShadow
        receiveShadow
      >
        <ToonMaterial color="#89623e" finish="oak" />
      </mesh>
      <group position-z={0.01} dispose={null}>
        <mesh name="counter-stool-seat-pan" geometry={stoolSeatPan} castShadow receiveShadow>
          <ToonMaterial color="#986c47" finish="oak" />
        </mesh>
        <mesh name="counter-stool-seat" geometry={stoolCushion} castShadow receiveShadow>
          <ToonMaterial color={color ?? "#d9cbb4"} finish="linen" />
          <Outlines color="#a2947d" thickness={0.0015} screenspace={false} />
        </mesh>
      </group>
      <mesh
        name="counter-stool-back"
        geometry={stoolBentBack}
        position-y={0.916}
        dispose={null}
        castShadow
        receiveShadow
      >
        <ToonMaterial color="#a9774e" finish="oak" />
        <Outlines color="#95784f" thickness={0.0015} screenspace={false} />
      </mesh>
    </group>
  );
}
