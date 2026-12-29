import { ToonMaterial } from "@cabane/engine";
import { DoubleSide, Vector2 } from "three";
import { drapedTowel } from "./draped-towel";

const towel = drapedTowel();
const post = [
  [0, 0],
  [0.017, 0],
  [0.017, 0.005],
  [0.014, 0.007],
  [0.013, 0.055],
  [0, 0.055],
].map(([r, y]) => new Vector2(r, y));

export function TowelRail({ color }: { color?: string | undefined } = {}) {
  return (
    <group name="towel-rail">
      {[-0.29, 0.29].map((z) => (
        <mesh key={z} position={[0, 0, z]} rotation={[0, 0, -Math.PI / 2]} castShadow>
          <latheGeometry args={[post, 12]} />
          <ToonMaterial color="#b6ae9f" finish="metal" />
        </mesh>
      ))}
      <mesh position={[0.055, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.014, 0.014, 0.62, 16]} />
        <ToonMaterial color="#c6beb1" finish="metal" />
      </mesh>
      <mesh name="folded-bath-towel" geometry={towel} dispose={null} castShadow receiveShadow>
        <ToonMaterial color={color ?? "#e6dfd2"} finish="linen" side={DoubleSide} vertexColors />
      </mesh>
    </group>
  );
}
