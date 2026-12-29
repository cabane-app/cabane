import { RoundedBox, ToonMaterial } from "@cabane/engine";
import { TaperedChangingLeg } from "./tapered-changing-leg";
import { WickerFront } from "./wicker-front";
import { CREAM, CREAM_LIGHT, WICKER } from "./changing-table-finish";

export function ChangingTable({ color }: { color?: string | undefined } = {}) {
  const legs = [
    [-0.31, -0.15],
    [0.31, -0.15],
    [-0.31, 0.15],
    [0.31, 0.15],
  ] as const;
  return (
    <group name="meuble-a-langer-bedroom-two-custom" userData={{ walkCollider: true }}>
      {legs.map(([x, z]) => (
        <TaperedChangingLeg key={`${x}-${z}`} x={x} z={z} />
      ))}
      <RoundedBox
        args={[0.74, 0.398, 0.43]}
        position={[0, 0.4, 0]}
        radius={0.006}
        smoothness={1}
        bevelSegments={1}
        castShadow
        receiveShadow
      >
        <ToonMaterial color={CREAM} />
      </RoundedBox>
      <WickerFront />
      {[-0.356, 0.356].map((x) => (
        <mesh key={x} position={[x, 0.682, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.028, 0.166, 0.43]} />
          <ToonMaterial color={CREAM} />
        </mesh>
      ))}
      <mesh position={[0, 0.682, -0.203]} castShadow receiveShadow>
        <boxGeometry args={[0.684, 0.166, 0.021]} />
        <ToonMaterial color="#d7ccc1" />
      </mesh>
      {["#ead6c1", "#f5ece1", "#dcb3a6"].map((tone, i) => (
        <RoundedBox
          key={tone}
          args={[0.266, 0.039, 0.251]}
          position={[-0.176 + i * 0.005, 0.618 + i * 0.039, 0.052]}
          rotation-y={(i - 1) * 0.051}
          radius={0.018}
          smoothness={1}
          bevelSegments={1}
          castShadow
          receiveShadow
        >
          <ToonMaterial color={tone} finish="linen" />
        </RoundedBox>
      ))}
      <RoundedBox
        args={[0.287, 0.121, 0.304]}
        position={[0.166, 0.66, 0.04]}
        radius={0.014}
        smoothness={1}
        bevelSegments={1}
        castShadow
        receiveShadow
      >
        <ToonMaterial color={WICKER} finish="rattan" />
      </RoundedBox>
      <RoundedBox
        args={[0.81, 0.048, 0.47]}
        position={[0, 0.789, 0]}
        radius={0.008}
        smoothness={1}
        bevelSegments={1}
        castShadow
        receiveShadow
      >
        <ToonMaterial color={CREAM_LIGHT} />
      </RoundedBox>
      <RoundedBox
        args={[0.725, 0.066, 0.424]}
        position={[0, 0.846, 0.005]}
        radius={0.024}
        smoothness={2}
        bevelSegments={2}
        castShadow
        receiveShadow
      >
        <ToonMaterial finish="linen" color={color ?? "#dfbbb7"} />
      </RoundedBox>
      {[-0.326, 0.326].map((x) => (
        <RoundedBox
          key={x}
          args={[0.076, 0.081, 0.413]}
          position={[x, 0.9035, 0.005]}
          radius={0.034}
          smoothness={2}
          bevelSegments={2}
          castShadow
          receiveShadow
        >
          <ToonMaterial finish="linen" color={color ?? "#efd4c9"} />
        </RoundedBox>
      ))}
    </group>
  );
}
