import { ToonMaterial } from "@cabane/engine";
import { storageGiraffe } from "../nursery-plush";

export function StorageTopGiraffe() {
  return (
    <mesh
      name="peluche-girafe-rangement-bedroom-two"
      geometry={storageGiraffe}
      position={[0.25, 0.78, 0]}
      dispose={null}
      castShadow
      receiveShadow
    >
      <ToonMaterial finish="linen" vertexColors />
    </mesh>
  );
}
