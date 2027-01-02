import { useGraphicsFeature } from "./graphics-features";
import { useSceneStyle, styleSolarLighting } from "./scene-style";
import {
  CLEAR_WEATHER,
  weatherSolarLighting,
  type WeatherAppearance,
} from "./weather/weather-appearance";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Color, Object3D, Vector3, type DirectionalLight, type HemisphereLight } from "three";
import { transitionSolarDirection } from "./solar-direction-transition";
import { HomeLandscape } from "./landscapes/HomeLandscape";
import { usePlanetMode } from "./landscapes/planet-mode";
import type { DeviceModelRegistry, HomeManifest } from "./types";
import { WalkSky } from "./WalkSky";
import { deriveSolarLighting, type SolarLightingMode, type SunEntityState } from "./lighting";

import { solarShadowFrame } from "./solar-shadow-frame";
import type { RenderableFloorSpec } from "./types";

const EMPTY_FLOORS: readonly RenderableFloorSpec[] = [];
const TRANSITION_RATE = 4.5;
const EPSILON = 0.002;
const colorDifference = (left: Color, right: Color) =>
  Math.max(Math.abs(left.r - right.r), Math.abs(left.g - right.g), Math.abs(left.b - right.b));

export function SolarLighting({
  weather = CLEAR_WEATHER,
  reducedMotion = false,
  mode,
  shadowMapSize,
  sunState,
  walkMode = false,
  manifest,
  devices = manifest?.extensions.deviceModels,
  northAngleDegrees = manifest?.home.northAngleDegrees ?? 0,
  floors = manifest?.floors ?? EMPTY_FLOORS,
}: {
  weather?: WeatherAppearance;
  reducedMotion?: boolean;
  mode: SolarLightingMode;
  shadowMapSize: 1024 | 2048;
  sunState?: SunEntityState;
  walkMode?: boolean;
  manifest?: HomeManifest;
  devices?: DeviceModelRegistry;
  northAngleDegrees?: number;
  floors?: readonly RenderableFloorSpec[];
}) {
  const planetMode = usePlanetMode(manifest?.home.id ?? "");
  const style = useSceneStyle();
  const studioDaylight = useGraphicsFeature("lighting");
  const studio = studioDaylight && style === "default";
  const solar = useMemo(
    () => deriveSolarLighting(sunState, mode, northAngleDegrees, studioDaylight, style, walkMode),
    [mode, sunState, northAngleDegrees, studioDaylight, style, walkMode],
  );
  const target = useMemo(
    () => styleSolarLighting(weatherSolarLighting(solar, weather), style),
    [solar, weather, style],
  );
  const frame = useMemo(() => solarShadowFrame(floors), [floors]);
  const lightTarget = useMemo(() => {
    const object = new Object3D();
    object.position.set(...frame.center);
    return object;
  }, [frame]);
  const initial = useRef(target);
  const sunRef = useRef<DirectionalLight>(null);
  const hemisphereRef = useRef<HemisphereLight>(null);
  const targetPosition = useMemo(
    () => new Vector3(...target.sunPosition).normalize().multiplyScalar(frame.distance),
    [target.sunPosition, frame.distance],
  );
  const targetSun = useMemo(() => new Color(target.sunColor), [target.sunColor]);
  const [sunDirection] = useState(() => new Vector3(...target.sunPosition).normalize());
  const targetBackground = useMemo(
    () => new Color(target.backgroundColor),
    [target.backgroundColor],
  );
  const targetSky = useMemo(
    () => new Color(target.hemisphereSkyColor),
    [target.hemisphereSkyColor],
  );
  const targetGround = useMemo(
    () => new Color(target.hemisphereGroundColor),
    [target.hemisphereGroundColor],
  );
  const transitioning = useRef(false);
  const { invalidate, scene } = useThree();

  useLayoutEffect(() => {
    // Three reads mapSize when allocating the target. Resize it in place so
    // quality changes preserve the current sun, including an ongoing sunset.
    const shadow = sunRef.current?.shadow;
    if (!shadow) return;
    shadow.map?.setSize(shadowMapSize, shadowMapSize);
    // PCF needs a valid depth texture even when the sun is dark.
    shadow.needsUpdate = true;
    invalidate();
  }, [invalidate, shadowMapSize]);
  useEffect(() => {
    transitioning.current = true;
    invalidate();
  }, [invalidate, target, lightTarget]);
  useFrame((_, delta) => {
    const sun = sunRef.current;
    const hemisphere = hemisphereRef.current;
    if (!transitioning.current || !sun || !hemisphere) return;
    const background = scene.background instanceof Color ? scene.background : new Color();
    if (!(scene.background instanceof Color)) scene.background = background;
    const progress = reducedMotion
      ? 1
      : 1 - Math.exp(-(weather === CLEAR_WEATHER ? TRANSITION_RATE : 1.15) * delta);
    sun.position.sub(lightTarget.position);
    transitionSolarDirection(sun.position, targetPosition, progress);
    sun.position.add(lightTarget.position);
    sun.color.lerp(targetSun, progress);
    sun.intensity += (target.sunIntensity - sun.intensity) * progress;
    hemisphere.color.lerp(targetSky, progress);
    hemisphere.groundColor.lerp(targetGround, progress);
    hemisphere.intensity += (target.hemisphereIntensity - hemisphere.intensity) * progress;
    background.lerp(targetBackground, progress);
    const probeIntensity = studio ? 0.085 + target.daylight * 0.18 : 0.06 + target.daylight * 0.36;
    scene.environmentIntensity += (probeIntensity - scene.environmentIntensity) * progress;
    const remaining = Math.max(
      sun.position.clone().sub(lightTarget.position).distanceTo(targetPosition) / frame.distance,
      colorDifference(sun.color, targetSun),
      Math.abs(sun.intensity - target.sunIntensity),
      colorDifference(hemisphere.color, targetSky),
      colorDifference(hemisphere.groundColor, targetGround),
      Math.abs(hemisphere.intensity - target.hemisphereIntensity),
      colorDifference(background, targetBackground),
    );
    if (remaining <= EPSILON) {
      sun.position.copy(targetPosition).add(lightTarget.position);
      sun.color.copy(targetSun);
      sun.intensity = target.sunIntensity;
      hemisphere.color.copy(targetSky);
      hemisphere.groundColor.copy(targetGround);
      hemisphere.intensity = target.hemisphereIntensity;
      background.copy(targetBackground);
      scene.environmentIntensity = probeIntensity;
      transitioning.current = false;
    } else invalidate();
    sunDirection.copy(sun.position).sub(lightTarget.position).normalize();
    // Preserve the shadow shader across day/night changes. The dark sun contributes no light.
    const shadowsActive = sun.intensity > 0;
    if (sun.shadow.autoUpdate !== shadowsActive) {
      sun.shadow.autoUpdate = shadowsActive;
      if (shadowsActive) sun.shadow.needsUpdate = true;
    }
  }, -1);
  return (
    <>
      {walkMode && (
        <WalkSky
          sunRef={sunRef}
          daylight={solar.daylight}
          overcast={weather.darkness}
          reducedMotion={reducedMotion}
        />
      )}
      {manifest && devices && planetMode && (
        <HomeLandscape
          sunDirection={sunDirection}
          reducedMotion={reducedMotion}
          devices={devices}
          walkMode={walkMode}
          manifest={manifest}
          daylight={solar.daylight}
          overcast={weather.darkness}
        />
      )}
      <color attach="background" args={[initial.current.backgroundColor]} />
      <hemisphereLight
        ref={hemisphereRef}
        position={studio ? [-0.5, 1, 0.38] : [0, 1, 0]}
        args={[
          initial.current.hemisphereSkyColor,
          initial.current.hemisphereGroundColor,
          initial.current.hemisphereIntensity,
        ]}
      />
      <primitive object={lightTarget} />
      <directionalLight
        ref={sunRef}
        castShadow
        target={lightTarget}
        position={new Vector3(...initial.current.sunPosition)
          .normalize()
          .multiplyScalar(frame.distance)
          .add(lightTarget.position)
          .toArray()}
        color={initial.current.sunColor}
        intensity={initial.current.sunIntensity}
        shadow-autoUpdate={initial.current.sunIntensity > 0}
        shadow-intensity={studio ? 0.95 : studioDaylight ? 0.77 : 0.62}
        shadow-radius={
          studio ? (shadowMapSize / 1024) * (walkMode ? 1.1 : 1.48) : studioDaylight ? 3 : 2
        }
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-camera-left={-frame.radius}
        shadow-camera-right={frame.radius}
        shadow-camera-top={frame.radius}
        shadow-camera-bottom={-frame.radius}
        shadow-camera-near={1}
        shadow-camera-far={frame.far}
        shadow-bias={-0.00005}
        shadow-normalBias={0.012}
      />
    </>
  );
}
