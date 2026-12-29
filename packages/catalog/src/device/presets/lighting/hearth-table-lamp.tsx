import { Outlines, ToonMaterial, type HomeDeviceModelProps } from "@cabane/engine";
import { DoubleSide, Vector2 } from "three";
import { connectedLightBulbFinish } from "./connected-light-finish";

export const HEARTH_TABLE_LAMP_SIZE = [0.15, 0.25, 0.15] as const;

const profile = (points: [number, number][]) =>
  points.map(([radius, height]) => new Vector2(radius, height));

const baseProfile = profile([
  [0, 0.003],
  [0.065, 0.003],
  [0.071, 0.005],
  [0.074, 0.009],
  [0.075, 0.014],
  [0.075, 0.035],
  [0.074, 0.04],
  [0.071, 0.044],
  [0.066, 0.046],
  [0.044, 0.047],
  [0.04, 0.049],
  [0.039, 0.052],
  [0, 0.052],
]);

const burnerProfile = profile([
  [0.037, 0.051],
  [0.037, 0.055],
  [0.029, 0.057],
  [0.025, 0.061],
  [0.025, 0.074],
  [0.028, 0.078],
  [0.037, 0.081],
  [0.04, 0.085],
  [0.04, 0.09],
  [0.036, 0.0915],
  [0.034, 0.09],
  [0.013, 0.09],
  [0.011, 0.102],
  [0, 0.102],
]);

// The open chimney flares at the lip, then curls back to catch grazing light.
const chimneyProfile = profile([
  [0.032, 0.089],
  [0.033, 0.096],
  [0.043, 0.107],
  [0.049, 0.12],
  [0.052, 0.137],
  [0.052, 0.162],
  [0.05, 0.18],
  [0.045, 0.197],
  [0.034, 0.217],
  [0.03, 0.228],
  [0.03, 0.236],
  [0.033, 0.243],
  [0.036, 0.246],
  [0.035, 0.249],
  [0.033, 0.25],
  [0.031, 0.248],
]);

const bulbProfile = profile([
  [0.009, 0.101],
  [0.014, 0.108],
  [0.017, 0.12],
  [0.016, 0.132],
  [0.012, 0.147],
  [0.006, 0.16],
  [0, 0.166],
]);

/** Surface-contact lantern with an open glass chimney and candle bulb. */
export function HearthTableLampModel({ state, visualState }: HomeDeviceModelProps) {
  const finish = connectedLightBulbFinish(visualState, state);
  return (
    <group name={`device-state-${visualState}`}>
      <mesh position={[0, 0.002, 0]}>
        <cylinderGeometry args={[0.064, 0.064, 0.004, 24]} />
        <ToonMaterial color="#554b3c" />
      </mesh>
      <mesh name="hearth-base" castShadow receiveShadow>
        <latheGeometry args={[baseProfile, 24]} />
        <ToonMaterial color="#eae1cf" finish="ceramic" />
        <Outlines color="#8c8878" thickness={0.0005} screenspace={false} />
      </mesh>
      <mesh name="hearth-burner" castShadow receiveShadow>
        <latheGeometry args={[burnerProfile, 20]} />
        <ToonMaterial color="#ce9d54" finish="metal" />
      </mesh>
      <group position={[0.025, 0.068, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <mesh>
          <cylinderGeometry args={[0.0025, 0.0025, 0.026, 10]} />
          <ToonMaterial color="#9d7943" finish="metal" />
        </mesh>
        <mesh position={[0, 0.013, 0]}>
          <cylinderGeometry args={[0.008, 0.009, 0.004, 16]} />
          <ToonMaterial color="#dcb26e" finish="metal" />
        </mesh>
      </group>
      <mesh name="hearth-bulb">
        <latheGeometry args={[bulbProfile, 16]} />
        <ToonMaterial
          color="#f0c991"
          finish="glass"
          transparent
          opacity={0.33}
          depthWrite={false}
          side={DoubleSide}
        />
      </mesh>
      {[-0.004, 0.004].map((x) => (
        <mesh key={x} name="hearth-filament" position={[x, 0.126, 0]}>
          <cylinderGeometry args={[0.001, 0.001, 0.037, 6]} />
          <ToonMaterial
            color={finish.color}
            emissive="#ffc16b"
            emissiveIntensity={finish.emissiveIntensity}
          />
        </mesh>
      ))}
      <mesh name="hearth-chimney">
        <latheGeometry args={[chimneyProfile, 24]} />
        <ToonMaterial
          color="#e5eee7"
          finish="glass"
          transparent
          opacity={0.14}
          depthWrite={false}
          side={DoubleSide}
        />
      </mesh>
    </group>
  );
}
