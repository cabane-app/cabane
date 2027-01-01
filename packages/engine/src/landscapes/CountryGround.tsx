import {
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";
import type { Mesh } from "three";
import { useThree } from "@react-three/fiber";
import { countryOrbitBounds } from "./landscape-frame";
import { GardenPlanting, type useGardenPlantingAssets } from "./GardenPlanting";
import { gardenLayout } from "./garden-layout";
import { parcelBeds, plantingMask } from "./planting-mask";
import { CountryTurf } from "./CountryTurf";
import { surveyGrade, type FieldPlot } from "./country-survey";
import { countryPlanet, planetGeometry } from "./country-planet";
import { planetScans } from "./planet-scans";
import { riverCourse } from "./river-course";
import { RiverWheel } from "./RiverWheel";
import { retainWaves } from "../water/wave-tile";
import { SceneLightWallMaskContext } from "../scene-light-wall-mask";

const { heights } = planetScans;
const noRaster = () => undefined;

export function CountryGround({
  planting,
  plot,
  daylight,
  walkMode,
  reducedMotion,
}: {
  planting: ReturnType<typeof useGardenPlantingAssets>;
  plot: FieldPlot;
  daylight: number;
  walkMode: boolean;
  reducedMotion: boolean;
}) {
  const mesh = useRef<Mesh>(null);
  useEffect(retainWaves, []);
  const scene = useThree((state) => state.scene);
  const lighting = useContext(SceneLightWallMaskContext)?.lighting;
  const shade = planetScans.skylight;
  const canopy = useSyncExternalStore(shade.subscribe, shade.snapshot, noRaster);
  const grove = useSyncExternalStore(
    planetScans.grove.subscribe,
    planetScans.grove.snapshot,
    noRaster,
  );
  useLayoutEffect(() => {
    if (!lighting || !canopy || !walkMode) return;
    lighting.canopy = { map: canopy, base: plot.y, grove: grove ?? null };
    return () => {
      lighting.canopy = undefined;
    };
  }, [lighting, canopy, grove, plot.y, walkMode]);
  const raster = useSyncExternalStore(heights.subscribe, heights.snapshot, noRaster);
  const planet = useMemo(() => countryPlanet(plot, surveyGrade(plot, raster)), [plot, raster]);
  const geometry = useMemo(
    () => planetGeometry(planet, plot.surveyScale),
    [planet, plot.surveyScale],
  );
  const layout = useMemo(() => gardenLayout(plot, planet), [plot, planet]);
  const river = useMemo(
    () => riverCourse(geometry, planet.radius, planet.cx, planet.cz),
    [geometry, planet],
  );
  const cover = useMemo(() => plantingMask(plot, layout, planet.radius), [plot, layout, planet]);
  useLayoutEffect(() => {
    if (!layout.beds.length) return;
    parcelBeds.set(scene, cover);
    return () => {
      parcelBeds.delete(scene);
    };
  }, [scene, cover, layout]);
  useLayoutEffect(() => {
    if (!mesh.current || !geometry.boundingSphere) return;
    mesh.current.updateWorldMatrix(true, false);
    const bounds = geometry.boundingSphere.clone();
    // Include the crowns growing above the terrain in every direction.
    let canopy = 0;
    for (const trees of [layout.trees, layout.distant, layout.firs])
      for (const tree of trees) canopy = Math.max(canopy, tree.size * Math.max(1, tree.width));
    bounds.radius += canopy;
    countryOrbitBounds.set(scene, bounds.applyMatrix4(mesh.current.matrixWorld));
    return () => {
      countryOrbitBounds.delete(scene);
    };
  }, [geometry, layout, scene]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => cover.texture.dispose(), [cover]);
  return (
    <>
      <mesh ref={mesh} name="country-ground" geometry={geometry} receiveShadow raycast={() => {}}>
        <CountryTurf
          color={plot.groundColor}
          plot={plot}
          shade={raster}
          cover={cover}
          river={river}
          daylight={daylight}
        />
      </mesh>
      <RiverWheel river={river} reducedMotion={reducedMotion} />
      <GardenPlanting
        assets={planting}
        layout={layout}
        shelterAt={cover.shelterAt}
        planet={planet}
        walkMode={walkMode}
        wind={walkMode && !reducedMotion}
        daylight={daylight}
      />
    </>
  );
}
