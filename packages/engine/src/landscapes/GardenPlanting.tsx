import { useEffect, useLayoutEffect, useMemo, useSyncExternalStore } from "react";
import { useCoarsePointer } from "../scene-input-preferences";
import { useGraphicsQuality } from "../graphics-quality";
import { useFrame } from "@react-three/fiber";
import { useGLTF, useTexture } from "@react-three/drei";
import {
  Color,
  Vector4,
  SRGBColorSpace,
  DoubleSide,
  MeshStandardMaterial,
  type BufferGeometry,
  type Mesh,
  type Texture,
} from "three";
import { PlantInstances, Shelter, DetailScale } from "./PlantInstances";
import fernUrl from "./assets/wood-fern.glb?url";
import firBoughUrl from "./assets/fir-bough.png?url";
import { ridgeFir } from "./ridge-fir";
import { fallenBough, fallenBoughMaterial } from "./fallen-bough";
import type { gardenLayout } from "./garden-layout";
import { meadowClump } from "./meadow";
import { fieldstone, groundcoverSpecimen } from "./garden-groundcover";
import type { CountryPlanet } from "./country-planet";
import { plantMaterial, type GardenLight } from "./plant-material";
import gardenKitUrl from "./assets/garden-trees.glb?url";
import { planetScans } from "./planet-scans";

const { stone, stoneNormal, meadow } = planetScans;
const none = () => null;
type Height = (x: number, z: number) => number;

type Layout = ReturnType<typeof gardenLayout>;
// Reserve individual fir sprays for crowns large enough to resolve them.
const firLods = [
  { near: true, pixels: 22 },
  { near: false, pixels: 22 },
] as const;
const treeKinds = [
  "spreading",
  "upright",
  "mature",
  "sapling",
  "shrubs",
  "thicket",
  "distantOak",
  "distantAsh",
] as const;
export function FieldstoneMaterial() {
  const color = useSyncExternalStore(stone.subscribe, stone.snapshot, none);
  const relief = useSyncExternalStore(stoneNormal.subscribe, stoneNormal.snapshot, none);
  return (
    <meshStandardMaterial
      vertexColors
      color={color ? "#cccec8" : "#726f62"}
      map={color ?? null}
      normalMap={relief ?? null}
      roughness={0.92}
    />
  );
}

export function preloadGardenPlanting() {
  useGLTF.preload(gardenKitUrl, false, false);
  useGLTF.preload(fernUrl, false, false);
  useTexture.preload(firBoughUrl);
}

export function useGardenPlantingAssets() {
  const { nodes } = useGLTF(gardenKitUrl, false, false);
  const firMap = useTexture(firBoughUrl);
  const fern = useGLTF(fernUrl, false, false).nodes.fern as Mesh<
    BufferGeometry,
    MeshStandardMaterial
  >;
  return { nodes, firMap, fern };
}

type GardenPlantingAssets = ReturnType<typeof useGardenPlantingAssets>;

export function GardenPlanting({
  assets,
  layout,
  shelterAt,
  planet,
  daylight,
  walkMode,
  wind,
}: {
  assets: GardenPlantingAssets;
  layout: Layout;
  shelterAt: Height;
  planet: CountryPlanet;
  daylight: number;
  walkMode: boolean;
  wind: boolean;
}) {
  const touch = useCoarsePointer();
  const low = useGraphicsQuality() === "low";
  // Match the projected size used by CPU cell culling and the shader's crossfade.
  const detailScale = low ? 0.64 : touch ? 0.76 : 1;
  const light = useMemo<GardenLight>(
    () => ({
      breeze: { value: 0 },
      air: { value: new Color() },
      halfHeight: { value: 0 },
      parcel: {
        value: new Vector4(planet.cx, planet.cz, planet.lot.width * 0.5, planet.lot.depth * 0.5),
      },
    }),
    [planet],
  );
  useLayoutEffect(() => {
    light.air.value.setRGB(0.052 + 0.418 * daylight, 0.07 + 0.52 * daylight, 0.1 + 0.58 * daylight);
  }, [light, daylight]);
  useFrame(({ gl }, delta) => {
    if (walkMode) light.halfHeight.value = gl.domElement.height * 0.5 * detailScale;
    if (wind) light.breeze.value += Math.min(0.06, delta);
  }, -0.5);
  const shapes = useMemo(
    () => ({
      rosettes: groundcoverSpecimen("rosettes"),
      sedges: groundcoverSpecimen("sedges"),
      grasses: meadowClump(false),
      flowers: meadowClump(true),
      litter: groundcoverSpecimen("litter"),
      stones: fieldstone(),
    }),
    [],
  );
  useEffect(
    () => () => {
      for (const shape of Object.values(shapes)) shape.dispose();
    },
    [shapes],
  );
  const fernMaterial = useMemo(() => {
    const material = plantMaterial(assets.fern.material, light, true, false, true);
    // Keep fine leaflets in the lower mip levels without blending the cutout cards.
    material.alphaTest = 0.26;
    material.color.setRGB(1.42, 1.57, 1.16);
    return material;
  }, [assets.fern, light]);
  useEffect(() => () => fernMaterial.dispose(), [fernMaterial]);
  const meadowMap = useSyncExternalStore(meadow.subscribe, meadow.snapshot, none);
  const meadowMaterial = useMemo(() => {
    const source = new MeshStandardMaterial({
      map: meadowMap ?? null,
      side: DoubleSide,
      alphaTest: 0.24,
    });
    source.color.setRGB(1.28, 1.36, 1.13);
    const material = plantMaterial(source, light, true, false, "meadow");
    source.dispose();
    return material;
  }, [meadowMap, light]);
  useEffect(() => () => meadowMaterial.dispose(), [meadowMaterial]);
  const coverMaterial = useMemo(() => {
    const base = new MeshStandardMaterial({ vertexColors: true, roughness: 1, side: DoubleSide });
    const material = plantMaterial(base, light, true, false, true);
    base.dispose();
    return material;
  }, [light]);
  useEffect(() => () => coverMaterial.dispose(), [coverMaterial]);
  return (
    <DetailScale.Provider value={detailScale}>
      <Shelter.Provider value={shelterAt}>
        <group name="garden-planting">
          <WoodyPlanting
            low={low}
            nodes={assets.nodes}
            layout={layout}
            planet={planet}
            light={light}
            walkMode={walkMode}
          />
          <RidgeFirs
            low={low}
            map={assets.firMap}
            plants={layout.firs}
            planet={planet}
            light={light}
            walkMode={walkMode}
          />
          <PlantInstances
            name="garden-ferns"
            geometry={assets.fern.geometry}
            plants={layout.ferns}
            planet={planet}
            material={fernMaterial}
            detailPixels={48}
            castShadow={false}
          />
          {meadowMap &&
            (["grasses", "flowers"] as const).map((kind) => (
              <PlantInstances
                key={kind}
                name={"garden-" + kind}
                geometry={shapes[kind]}
                plants={layout[kind]}
                planet={planet}
                material={meadowMaterial}
                detailPixels={kind === "grasses" ? (walkMode ? 66 : 48) : walkMode ? 39 : 31}
                castShadow={false}
              />
            ))}
          {(["rosettes", "sedges", "stones", "litter"] as const).map((k) => (
            <PlantInstances
              key={k}
              name={"garden-" + k}
              geometry={shapes[k]}
              plants={layout[k]}
              planet={planet}
              material={k === "stones" || k === "litter" ? undefined : coverMaterial}
              detailPixels={k === "litter" ? 85 : k === "stones" ? undefined : 54}
              lieFlat={k === "litter" || k === "stones"}
              castShadow={k === "stones"}
            >
              {k === "stones" ? (
                <FieldstoneMaterial />
              ) : k === "litter" ? (
                <meshStandardMaterial vertexColors roughness={1} side={DoubleSide} />
              ) : null}
            </PlantInstances>
          ))}
        </group>
      </Shelter.Provider>
    </DetailScale.Provider>
  );
}

function RidgeFirs({
  low,
  map,
  plants,
  planet,
  light,
  walkMode,
}: {
  low: boolean;
  map: Texture;
  plants: Layout["firs"];
  planet: CountryPlanet;
  light: GardenLight;
  walkMode: boolean;
}) {
  const batches = useMemo(() => {
    map.colorSpace = SRGBColorSpace;
    const source = new MeshStandardMaterial({ map, side: DoubleSide, vertexColors: true });
    // Preserve the coverage of fine needles as they collapse into the last mip levels.
    const levels = (low ? [firLods[1]] : firLods).map((level) => {
      const lod = low ? undefined : level;
      source.alphaTest = level.near ? 0.29 : 0.13;
      return {
        geometry: ridgeFir(!level.near),
        material: plantMaterial(source, light, false, true, false, walkMode ? lod : undefined),
        lod,
        name: level.near ? "garden-ridge-firs" : "garden-ridge-firs-mid",
      };
    });
    source.dispose();
    return levels;
  }, [map, light, walkMode, low]);
  useEffect(
    () => () => {
      for (const { geometry, material } of batches) {
        geometry.dispose();
        material.dispose();
      }
    },
    [batches],
  );
  return batches.map(({ name, geometry, material, lod }) => (
    <PlantInstances
      key={name}
      name={name}
      geometry={geometry}
      material={material}
      plants={plants}
      planet={planet}
      distant
      castShadow={false}
      lod={lod}
    />
  ));
}

function WoodyPlanting({
  low,
  nodes,
  layout,
  planet,
  light,
  walkMode,
}: {
  low: boolean;
  nodes: GardenPlantingAssets["nodes"];
  layout: Layout;
  planet: CountryPlanet;
  light: GardenLight;
  walkMode: boolean;
}) {
  const log = useMemo(() => {
    const geometry = fallenBough();
    const source = nodes["spreading-bark"] as Mesh<BufferGeometry, MeshStandardMaterial>;
    const material = fallenBoughMaterial(source.material);
    return { geometry, material };
  }, [nodes]);
  useEffect(
    () => () => {
      log.geometry.dispose();
      log.material.dispose();
    },
    [log],
  );
  const batches = useMemo(
    () =>
      treeKinds.flatMap((kind) =>
        (["bark", "leaves"] as const).flatMap((part) => {
          const mesh = nodes[kind + "-" + part] as Mesh<BufferGeometry, MeshStandardMaterial>;
          const distant = kind.startsWith("distant");
          const mid = (nodes[kind + "-" + part + "-mid"] as Mesh | undefined)?.geometry;
          // Low keeps the same silhouettes and shadow casters, without the near
          // geometry or either half of the two-mesh Walk transition.
          const paired = mid && !low;
          const shared =
            walkMode && paired
              ? null
              : plantMaterial(mesh.material, light, part === "leaves", distant);
          return (paired ? [mesh.geometry, mid] : [mid ?? mesh.geometry]).map((geometry, i) => {
            const lod = paired ? { near: i === 0, pixels: 64 } : undefined;
            return {
              kind,
              part,
              geometry,
              lod,
              distant,
              material:
                shared ??
                plantMaterial(mesh.material, light, part === "leaves", distant, false, lod),
            };
          });
        }),
      ),
    [nodes, light, walkMode, low],
  );
  useEffect(
    () => () => {
      for (const material of new Set(batches.map((b) => b.material))) material.dispose();
    },
    [batches],
  );
  const kinds = useMemo(
    () => ({
      spreading: layout.trees.filter((_, i) => i % 4 === 0),
      upright: layout.trees.filter((_, i) => i % 4 === 1),
      mature: layout.trees.filter((_, i) => i % 4 === 2),
      sapling: layout.trees.filter((_, i) => i % 4 === 3),
      shrubs: layout.shrubs.filter((_, i) => i % 3 !== 0),
      thicket: layout.shrubs.filter((_, i) => i % 3 === 0),
      distantOak: layout.distant.filter((_, i) => i % 2 === 0),
      distantAsh: layout.distant.filter((_, i) => i % 2 !== 0),
    }),
    [layout],
  );
  return (
    <>
      <PlantInstances
        name="garden-deadwood"
        plants={layout.boughs}
        planet={planet}
        geometry={log.geometry}
        material={log.material}
        lieFlat
      />
      {batches.map(({ kind, part, geometry, lod, material, distant }) => {
        const name =
          "garden-" +
          kind +
          "-" +
          (part === "bark" ? "wood" : part) +
          (lod && !lod.near ? "-mid" : "");
        return (
          <PlantInstances
            key={name}
            name={name}
            geometry={geometry}
            plants={kinds[kind]}
            planet={planet}
            material={material}
            distant={distant}
            castShadow={!distant && (!walkMode || !lod?.near)}
            lod={lod}
          />
        );
      })}
    </>
  );
}
