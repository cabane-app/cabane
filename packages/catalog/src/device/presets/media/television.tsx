import {
  LiveCameraSurface,
  RoundedBox,
  ToonMaterial,
  type HomeDeviceModelProps,
} from "@cabane/engine";
import { ExtrudeGeometry, Shape } from "three";
import { TelevisionPicture } from "./television-picture";
import { StatusBeacon } from "../../visuals/device-visual-state";

const screenColors = {
  "connected-active": "#182229",
  "connected-inactive": "#0d1114",
  unavailable: "#504034",
  disconnected: "#161d20",
};

// Each fork has a short rear pad and a longer front toe, cut from one casting.
const fork = new Shape();
fork.moveTo(-0.017, 0);
fork.lineTo(0.021, -0.089);
fork.lineTo(0.037, -0.089);
fork.lineTo(0.014, -0.005);
fork.lineTo(0.127, 0.089);
fork.lineTo(0.104, 0.089);
fork.closePath();
const foot = new ExtrudeGeometry(fork, {
  depth: 0.01,
  bevelSegments: 1,
  bevelSize: 0.001,
  bevelThickness: 0.001,
}).rotateX(Math.PI / 2);

function TelevisionStand({ side }: { side: number }) {
  const key = side < 0 ? "left" : "right";
  return (
    <group position={[side * 0.55, 0, -0.01]} scale={[side, 1, 1]}>
      <RoundedBox
        userData={{ modelGlowKey: `tv.leg.${key}.stem` }}
        args={[0.023, 0.102, 0.029]}
        position={[-0.018, 0.056, 0.005]}
        rotation={[0, 0, 0.4]}
        radius={0.003}
        smoothness={1}
        bevelSegments={1}
        castShadow
      >
        <ToonMaterial color="#27282b" finish="metal" />
      </RoundedBox>
      <mesh
        userData={{ modelGlowKey: `tv.leg.${key}.foot` }}
        position={[0, 0.011, 0]}
        geometry={foot}
        castShadow
      >
        <ToonMaterial color="#29292b" finish="metal" />
      </mesh>
    </group>
  );
}

export function TelevisionModel({ visualState, liveMedia, reducedMotion }: HomeDeviceModelProps) {
  return (
    <group name="catalog-television">
      <group name="catalog-television-rounded-shell" position={[0, 0.512, 0]}>
        <RoundedBox
          userData={{ modelGlowKey: "tv.shell" }}
          args={[1.58, 0.876, 0.042]}
          radius={0.009}
          smoothness={2}
          castShadow
          receiveShadow
        >
          <ToonMaterial color="#202122" />
        </RoundedBox>
      </group>
      <mesh userData={{ modelGlowKey: "tv.screen" }} position={[0, 0.515, 0.023]} receiveShadow>
        <planeGeometry args={[1.553, 0.844]} />
        <ToonMaterial color={screenColors[visualState]} finish="glass" />
      </mesh>
      {liveMedia ? (
        <group userData={{ modelGlowIgnore: true }} position={[0, 0.515, 0.027]}>
          <LiveCameraSurface media={liveMedia} width={1.405} height={0.675} opacity={1} />
        </group>
      ) : visualState === "connected-active" ? (
        <group userData={{ modelGlowIgnore: true }} position={[0, 0.515, 0.027]}>
          <TelevisionPicture width={1.405} height={0.675} reducedMotion={reducedMotion} />
        </group>
      ) : null}
      <TelevisionStand side={-1} />
      <TelevisionStand side={1} />
      <mesh userData={{ modelGlowKey: "tv.badge" }} position={[0, 0.083, 0.022]}>
        <boxGeometry args={[0.076, 0.009, 0.005]} />
        <ToonMaterial color="#4d4e4f" finish="metal" />
      </mesh>
      <StatusBeacon visualState={visualState} position={[0.707, 0.083, 0.026]} scale={0.58} />
    </group>
  );
}
