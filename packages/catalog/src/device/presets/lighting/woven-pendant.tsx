import { lightBrightnessRatio, ToonMaterial } from "@cabane/engine";
import type { HomeDeviceModelProps } from "@cabane/engine";
import { DoubleSide, Vector2 } from "three";
import { connectedLightFinish } from "./connected-light-finish";
import { binding, ribs, shade } from "./woven-pendant-shade";
import { PendantCord } from "./PendantCord";

const socket = [
  [0, -0.436],
  [0.023, -0.436],
  [0.023, -0.416],
  [0.012, -0.407],
  [0.012, -0.311],
  [0.024, -0.307],
  [0.024, -0.294],
  [0, -0.294],
].map(([r, y]) => new Vector2(r, y));

export function WovenPendantGeometry({
  brightness = 0,
  ceilingMountY = 0,
}: {
  readonly brightness?: number;
  ceilingMountY?: number;
}) {
  return (
    <group name="woven-pendant">
      <PendantCord socket={-0.3} ceiling={ceilingMountY} color="#a3967e" />
      <mesh>
        <latheGeometry args={[socket, 12]} />
        <ToonMaterial finish="metal" color="#8c7355" />
      </mesh>
      <mesh name="scalloped-cane" geometry={shade} dispose={null} castShadow receiveShadow>
        <ToonMaterial
          finish="rattan"
          color="#c6a579"
          transparent
          opacity={0.91}
          side={DoubleSide}
          forceSinglePass
          depthWrite={false}
        />
      </mesh>
      <mesh name="shade-ribs" geometry={ribs} dispose={null}>
        <ToonMaterial finish="rattan" color="#896340" side={DoubleSide} />
      </mesh>
      <mesh name="bound-brim" geometry={binding} dispose={null} castShadow>
        <ToonMaterial finish="rattan" color="#ad8253" />
      </mesh>
      <mesh position={[0, -0.482, 0]} scale-y={1.16}>
        <sphereGeometry args={[0.051, 12, 8]} />
        <ToonMaterial
          color="#f9edda"
          finish="glass"
          transparent
          opacity={0.55}
          depthWrite={false}
          emissive="#d49b48"
          emissiveIntensity={brightness}
        />
      </mesh>
      <mesh position={[0, -0.462, 0]}>
        <cylinderGeometry args={[0.004, 0.007, 0.061, 8]} />
        <ToonMaterial color="#c39258" emissive="#ffb562" emissiveIntensity={brightness} />
      </mesh>
    </group>
  );
}

export function WovenPendantModel({ state, visualState, ceilingMountY = 0 }: HomeDeviceModelProps) {
  const finish = connectedLightFinish(visualState);
  return (
    <group name={`device-state-${visualState}`}>
      <WovenPendantGeometry
        ceilingMountY={ceilingMountY}
        brightness={finish.emissiveIntensity * lightBrightnessRatio(state)}
      />
    </group>
  );
}
