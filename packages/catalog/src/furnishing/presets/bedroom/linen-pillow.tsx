import { Outlines, ToonMaterial } from "@cabane/engine";
import { loosePillow } from "../living-room/sofa-upholstery/sewn-cushion";

type Triple = [number, number, number];
export function LinenPillow({
  name,
  size,
  position,
  rotation,
  color,
  outlineColor = "#958775",
}: {
  name: string;
  size: Triple;
  position: Triple;
  rotation?: Triple;
  color: string;
  outlineColor?: string;
}) {
  return (
    <group position={position} rotation={rotation ?? [0, 0, 0]}>
      <mesh name={name} geometry={loosePillow} dispose={null} scale={size} castShadow receiveShadow>
        <ToonMaterial color={color} finish="linen" vertexColors />
        <Outlines color={outlineColor} thickness={0.0013} screenspace={false} />
      </mesh>
    </group>
  );
}
