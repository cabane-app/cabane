import { RoundedBox, ToonMaterial } from "@cabane/engine";
import { Shape } from "three";

const fox = new Shape();
fox.moveTo(-0.175, 0.151);
fox.lineTo(0.175, 0.151);
fox.lineTo(0.175, 0.03);
fox.quadraticCurveTo(0.108, 0.039, 0.019, -0.128);
fox.lineTo(-0.019, -0.128);
fox.quadraticCurveTo(-0.108, 0.039, -0.175, 0.03);
fox.closePath();

const ear = new Shape();
ear.moveTo(0, 0.021);
ear.lineTo(0.016, -0.012);
ear.lineTo(-0.016, -0.012);
ear.closePath();

export function FoxFabricBin({ color }: { color?: string | undefined } = {}) {
  return (
    <group position={[-0.198, 0.56, 0.034]}>
      <RoundedBox
        args={[0.352, 0.318, 0.299]}
        radius={0.009}
        smoothness={1}
        bevelSegments={1}
        castShadow
        receiveShadow
      >
        <ToonMaterial color="#f0ddca" finish="linen" />
      </RoundedBox>
      <mesh position-z={0.151} receiveShadow>
        <shapeGeometry args={[fox, 8]} />
        <ToonMaterial color={color ?? "#a95f59"} finish="linen" />
      </mesh>
      {[-0.11, 0.11].map((x) => (
        <mesh key={x} position={[x, 0.07, 0.152]} rotation-z={x < 0 ? 0.27 : -0.27} receiveShadow>
          <shapeGeometry args={[ear]} />
          <ToonMaterial color="#e5c4ad" finish="linen" />
        </mesh>
      ))}
      {[-0.094, 0.094].map((x) => (
        <mesh key={x} position={[x, -0.084, 0.149]} rotation-z={Math.PI * 1.16} scale-y={0.65}>
          <torusGeometry args={[0.024, 0.003, 5, 9, Math.PI * 0.68]} />
          <ToonMaterial color="#503b32" />
        </mesh>
      ))}
      <mesh position={[0, -0.127, 0.151]} scale={[1.3, 1, 0.7]}>
        <sphereGeometry args={[0.013, 8, 6]} />
        <ToonMaterial color="#382d29" />
      </mesh>
    </group>
  );
}
