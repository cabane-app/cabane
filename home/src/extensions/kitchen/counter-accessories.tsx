import { ToonMaterial } from "@cabane/engine";
import { CounterPlant } from "./counter-plant";
import { MilledSurface, turned } from "./milled-surface";

// Keep the dry goods along the wall, behind the prep area.
const jars = [
  ["#784e38", 0.051],
  ["#453229", 0.182],
  ["#ae7244", 0.157],
  ["#d3bd8f", 0.176],
  ["#d2a363", 0.142],
  ["#e1ba7e", 0.169],
] as const;
const spacing = 0.127;
const glass = jars.flatMap((_, i) =>
  turned(
    [0, 0, i * spacing],
    [
      [0.048, 0],
      [0.053, 0.002],
      [0.054, 0.006],
      [0.054, 0.188],
      [0.052, 0.192],
      [0.051, 0.197],
    ],
  ),
);
const contents = jars.map(([, height], i) =>
  turned(
    [0, 0, i * spacing],
    [
      [0.049, 0.006],
      [0.049, height],
      [0.046, height + 0.003],
      [0, height + (i === 0 ? 0.027 : 0.006)],
    ],
  ),
);
const lids = jars.flatMap((_, i) =>
  turned(
    [0, 0, i * spacing],
    [
      [0.051, 0.196],
      [0.056, 0.198],
      [0.056, 0.208],
      [0.054, 0.21],
      [0, 0.21],
    ],
  ),
);
const bowl = turned(
  [0, 0, 0],
  [
    [0.054, 0],
    [0.065, 0.005],
    [0.095, 0.021],
    [0.12, 0.042],
    [0.137, 0.071],
    [0.145, 0.098],
    [0.146, 0.113],
    [0.144, 0.116],
    [0.135, 0.116],
    [0.133, 0.095],
    [0.122, 0.067],
    [0.105, 0.044],
    [0.075, 0.025],
    [0.04, 0.018],
    [0, 0.018],
  ],
  32,
);

export function CounterAccessories() {
  return (
    <group position-y={0.9175}>
      <group name="pantry-jars" position={[3.826, 0, 0.79]}>
        <mesh receiveShadow>
          <MilledSurface faces={glass} />
          <ToonMaterial
            finish="glass"
            color="#a6b6b4"
            transparent
            opacity={0.28}
            depthWrite={false}
          />
        </mesh>
        <mesh castShadow receiveShadow>
          <MilledSurface faces={lids} />
          <ToonMaterial finish="oak" color="#b18864" />
        </mesh>
        {jars.map(([color], i) => (
          <mesh key={color} castShadow receiveShadow>
            <MilledSurface faces={contents[i]} />
            <ToonMaterial color={color} />
          </mesh>
        ))}
      </group>
      <group position={[2.24, 0, 2.05]}>
        <CounterPlant />
      </group>
      <group name="oak-fruit-bowl" position={[2.95, 0, 1.91]}>
        <mesh castShadow receiveShadow>
          <MilledSurface faces={bowl} />
          <ToonMaterial color="#a57850" finish="oak" />
        </mesh>
        {(
          [
            [-0.061, 0.082, 0.043, "#8c9c4a"],
            [-0.046, 0.079, -0.052, "#503f37"],
            [0.035, 0.073, 0.047, "#75834a"],
            [0.054, 0.081, -0.048, "#e3b657"],
          ] as const
        ).map(([x, y, z, color]) => (
          <mesh key={color} position={[x, y, z]} scale={[1, 1.14, 1]} castShadow receiveShadow>
            <sphereGeometry args={[0.044, 14, 10]} />
            <ToonMaterial color={color} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
