import { Suspense, useEffect, useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import { Vector3 } from "three";
import { CountrySky } from "./CountrySky";
import { CountryGround } from "./CountryGround";
import { preloadGardenPlanting, useGardenPlantingAssets } from "./GardenPlanting";
import type { FieldPlot } from "./country-survey";
import { completePlanetScenes } from "./landscape-frame";
import { usePlanetScansReady } from "./planet-scans";

// Isolated landscape previews can render before a solar lighting rig is mounted.
const noSolarDisk = new Vector3(0, -1, 0);

export function Countryside(props: {
  sunDirection?: Vector3;
  frame: FieldPlot;
  walkMode: boolean;
  daylight: number;
  overcast: number;
  reducedMotion: boolean;
}) {
  const ready = usePlanetScansReady();
  useEffect(preloadGardenPlanting, []);
  return ready ? (
    <Suspense fallback={null}>
      <Planet {...props} sunDirection={props.sunDirection ?? noSolarDisk} />
    </Suspense>
  ) : null;
}

function Planet({
  sunDirection,
  frame,
  walkMode,
  daylight,
  overcast,
  reducedMotion,
}: {
  sunDirection: Vector3;
  frame: FieldPlot;
  walkMode: boolean;
  daylight: number;
  overcast: number;
  reducedMotion: boolean;
}) {
  const { scene, invalidate } = useThree();
  const planting = useGardenPlantingAssets();
  useLayoutEffect(() => {
    completePlanetScenes.add(scene);
    invalidate();
    return () => {
      completePlanetScenes.delete(scene);
    };
  }, [invalidate, scene]);
  return (
    <group name="landscape-countryside" position={[frame.surveyX, frame.y, frame.surveyZ]}>
      <CountrySky
        sunDirection={sunDirection}
        plot={frame}
        daylight={daylight}
        overcast={overcast}
        orbit={!walkMode}
      />
      <CountryGround
        planting={planting}
        plot={frame}
        daylight={daylight}
        walkMode={walkMode}
        reducedMotion={reducedMotion}
      />
    </group>
  );
}
