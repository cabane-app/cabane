import { ToonMaterial } from "@cabane/engine";
import type { BufferGeometry } from "three";

export function ShelfPlush({
  position,
  geometry,
  facing,
  scale = 1,
}: {
  readonly position: [number, number, number];
  readonly geometry: BufferGeometry;
  readonly facing: number;
  readonly scale?: number;
}) {
  return (
    <mesh
      geometry={geometry}
      position={position}
      rotation-y={facing}
      scale={scale}
      dispose={null}
      castShadow
      receiveShadow
    >
      <ToonMaterial finish="linen" vertexColors />
    </mesh>
  );
}
