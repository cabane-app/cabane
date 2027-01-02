import { setWallContactUVs } from "./wall-contact-map";
import { elevationCutouts } from "../elevation/surfaces";
import { isOutdoorPlatformRoom, outdoorPlatformRoomId } from "../outdoor-platforms/platform-rooms";
import { useTerrainSurface } from "../terrain/TerrainSurface";
import { conformToTerrain } from "../terrain/terrain-geometry";
import { omitUndefinedProperties } from "../defined-properties";
import { useCabaneDom } from "./../CabaneDom";
import { useHoveredRoom, useRoomHoverTarget, useRoomHoverEnabled } from "../room-status/RoomHover";
import { useStairSurfaceApertures } from "../stairs/surface-apertures";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { memo, useContext, useEffect, useMemo, useRef, useState } from "react";
import { CountryLawnContext, CountryTurf } from "../landscapes/CountryTurf";
import { DoubleSide, type Mesh, type Texture } from "three";
import { ToonMaterial } from "../rendering";
import { useScannedFinish } from "../scanned-finishes";
import { RoomFloorMaterial } from "../room-navigation/RoomFloorMaterial";
import { roomSurfaceEmphasis } from "../room-navigation/room-surface-emphasis";
import { POOL_GROUND_Y } from "../pools/pool-footprint";
import type { FloorFinishSpec, FloorSpec, Polygon } from "../types";
import { createFloorFinishGeometry, isFloorZoneOutline } from "./finish-geometry";
import { finishJoins } from "./finish-joins";
import {
  floorFinishPreset,
  floorFinishRepresentativeColor,
  resolveRoomFloorFinish,
  type FloorPatternVariant,
} from "./presets";
import { createFloorFinishTextureSet, type FloorFinishTextureSet } from "./textures";
import { ceramicColumns } from "./ceramic-tile";
import { floorDetail } from "./surface-detail";

interface FinishSurfaceProps {
  floor: FloorSpec;
  polygon: Polygon;
  joins?: readonly Polygon[] | undefined;
  finish: FloorFinishSpec;
  variant: FloorPatternVariant;
  textureSet: FloorFinishTextureSet;
  wallContact?: Texture | null;
  layer: number;
  name: string;
  roomId?: string | undefined;
  interactionColor?: string;
  selected?: boolean;
  reducedMotion?: boolean;
  onSelect?: (() => void) | undefined;
  elevation?: number;
  cutPools?: boolean;
  surfaceId?: string;
  emphasis?: number;
}

function FinishSurface({
  floor,
  polygon,
  joins,
  finish,
  variant,
  textureSet,
  wallContact = null,
  layer,
  name,
  roomId,
  interactionColor,
  selected = false,
  reducedMotion = false,
  onSelect,
  elevation: requestedElevation,
  cutPools = false,
  emphasis = 1,
  surfaceId,
}: FinishSurfaceProps) {
  const dom = useCabaneDom();
  const preset = finish.kind === "preset" ? floorFinishPreset(finish.preset) : null;
  const repeatMeters = preset?.repeatMeters ?? 1;
  const lawn = variant === "scene" && finish.kind === "grass";
  const countryLawn = useContext(CountryLawnContext) && lawn && cutPools;
  const terrain = useTerrainSurface();
  const groundTerrain =
    cutPools && variant === "scene" && floor.id === terrain?.floorId ? terrain : null;
  const apertures = useStairSurfaceApertures("floor");
  const terrainApertures = useStairSurfaceApertures("terrain");
  const geometry = useMemo(() => {
    const surface = conformToTerrain(
      createFloorFinishGeometry(
        polygon,
        floor.coordinates,
        repeatMeters,
        [
          ...apertures,
          ...(cutPools ? terrainApertures : []),
          ...(groundTerrain?.cutouts ?? []),
          ...(variant === "scene" ? elevationCutouts(floor, surfaceId) : []),
        ],
        cutPools ? floor : undefined,
        joins,
      ),
      groundTerrain,
    );
    if (lawn) {
      // Match the surrounding turf and its edge strips, both sampled at (x, -z).
      const uv = surface.getAttribute("uv");
      for (let i = 0; i < uv.count; i++) uv.setY(i, -uv.getY(i));
    }
    if (wallContact) setWallContactUVs(surface);
    return surface;
  }, [
    cutPools,
    floor,
    polygon,
    joins,
    repeatMeters,
    lawn,
    wallContact,
    apertures,
    terrainApertures,
    groundTerrain,
    variant,
    surfaceId,
  ]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const scanId = variant === "scene" && finish.kind === "preset" ? finish.preset : undefined;
  const solid = variant === "scene" && finish.kind === "solid";
  const detail = solid ? "plaster" : floorDetail(scanId);
  const tileColumns = ceramicColumns(scanId);
  const grain =
    Boolean(tileColumns) || detail === "earth" || detail === "mineral" || detail === "plaster";
  const scan = useScannedFinish(
    lawn && !countryLawn ? "ground-cover" : solid ? "painted-plaster" : scanId,
    lawn ? "grounds" : "finishes",
  );
  const relief = useScannedFinish(
    scanId === "pine-bark" || scanId === "gravel" || scanId === "pebbles" || scanId === "travertine"
      ? `${scanId}-normal`
      : undefined,
  );
  const surface = useScannedFinish(
    grain ? "surface-plaster" : scanId,
    "finishes",
    grain ? "color" : "surface",
  );
  // Never apply photographed joint positions to the canvas fallback.
  const detailReady = detail === "garden" ? scan : surface && (grain || scan);
  // Flat garden layers share one plane. The unit bias orders them without
  // the slope bias swallowing centimetre-scale chips at grazing angles.
  const slopeBias = cutPools && !groundTerrain ? 0 : -layer;
  const texture =
    scan === undefined && finish.kind === "preset"
      ? textureSet.get(finish.preset, finish.color)
      : scan;
  const color = floorFinishRepresentativeColor(finish);
  // The mineral scan averages 0.92 in linear light. Keep the authored paint at its original value.
  const tintScale = solid && scan ? 1 / 0.92 : 1;
  const press = useRef<{
    pointerId: number;
    x: number;
    y: number;
  } | null>(null);
  const interactionRef = useRef<Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const hoveredRoom = useHoveredRoom();
  const sharedHoverEnabled = useRoomHoverEnabled();
  const setRoomHover = useRoomHoverTarget();
  const [pressed, setPressed] = useState(false);
  const interactionOpacity = selected
    ? 0.055
    : pressed
      ? 0.28
      : hovered || (roomId !== undefined && hoveredRoom === roomId)
        ? 0.18
        : 0;
  const opacityRef = useRef(selected ? 0.055 : 0);
  const { invalidate } = useThree();

  useEffect(() => invalidate(), [interactionOpacity, invalidate]);
  useEffect(() => {
    if ((roomId && sharedHoverEnabled) || !hovered || !onSelect || typeof document === "undefined")
      return;
    const previous = dom.container.style.cursor;
    dom.container.style.cursor = "pointer";
    return () => {
      dom.container.style.cursor = previous;
    };
  }, [hovered, onSelect, roomId, sharedHoverEnabled, dom]);

  useFrame((_state, delta) => {
    const interaction = interactionRef.current;
    const material = interaction?.material;
    if (!material || Array.isArray(material)) return;
    const next = reducedMotion
      ? interactionOpacity
      : opacityRef.current +
        (interactionOpacity - opacityRef.current) * (1 - Math.exp(-16 * delta));
    const resolved = Math.abs(next - interactionOpacity) < 0.002 ? interactionOpacity : next;
    if (Math.abs(resolved - opacityRef.current) > 0.0005) {
      opacityRef.current = resolved;
      material.opacity = resolved;
    }
    interaction.visible = resolved > 0.001;
    if (Math.abs(resolved - interactionOpacity) >= 0.002) invalidate();
  });

  const clearPress = () => {
    press.current = null;
    setPressed(false);
  };

  const pointerProps = onSelect
    ? {
        onPointerOver: (event: ThreeEvent<PointerEvent>) => {
          event.stopPropagation();
          setHovered(true);
          if (roomId) setRoomHover(roomId);
        },
        onPointerOut: (event: ThreeEvent<PointerEvent>) => {
          event.stopPropagation();
          setHovered(false);
          setRoomHover(null);
          clearPress();
        },
        onPointerDown: (event: ThreeEvent<PointerEvent>) => {
          event.stopPropagation();
          setPressed(true);
          press.current = {
            pointerId: event.pointerId,
            x: event.nativeEvent.clientX,
            y: event.nativeEvent.clientY,
          };
        },
        onPointerMove: (event: ThreeEvent<PointerEvent>) => {
          const current = press.current;
          if (
            current &&
            Math.hypot(
              event.nativeEvent.clientX - current.x,
              event.nativeEvent.clientY - current.y,
            ) > 10
          )
            clearPress();
        },
        onPointerUp: (event: ThreeEvent<PointerEvent>) => {
          event.stopPropagation();
          const current = press.current;
          clearPress();
          if (current?.pointerId === event.pointerId) onSelect();
        },
        onPointerCancel: () => {
          clearPress();
          setHovered(false);
          setRoomHover(null);
        },
      }
    : {};
  // Texture presence changes shader defines; recreate when switching solid/pattern.
  const material =
    variant === "plan" ? (
      <ToonMaterial
        key={texture ? "pattern" : "solid"}
        color="#000000"
        emissive={texture ? "#ffffff" : color}
        {...omitUndefinedProperties({ emissiveMap: texture ?? undefined })}
        emissiveIntensity={1}
        toneMapped={false}
        side={DoubleSide}
        polygonOffset={layer > 0}
        polygonOffsetFactor={-layer}
        polygonOffsetUnits={-layer}
      />
    ) : countryLawn ? (
      <CountryTurf
        color={color}
        aoMap={wallContact}
        side={DoubleSide}
        polygonOffset={layer > 0}
        polygonOffsetFactor={slopeBias}
        polygonOffsetUnits={-layer}
      />
    ) : (
      <RoomFloorMaterial
        key={`${texture ? "pattern" : "solid"}-${wallContact ? "contact" : "flat"}-${Boolean(relief)}-${Boolean(surface)}`}
        roughness={
          surface && !grain ? 1 : (preset?.roughness ?? (finish.kind === "grass" ? 0.96 : 0.65))
        }
        tileColumns={tileColumns}
        detail={detailReady ? detail : undefined}
        feature={lawn ? "grounds" : "finishes"}
        turf={lawn}
        aoMap={wallContact}
        color={texture && !solid && !lawn ? "#ffffff" : color}
        emphasis={emphasis * tintScale}
        reducedMotion={reducedMotion}
        roughnessMap={surface ?? null}
        {...omitUndefinedProperties({ map: texture ?? undefined, normalMap: relief ?? undefined })}
        side={DoubleSide}
        polygonOffset={layer > 0}
        polygonOffsetFactor={slopeBias}
        polygonOffsetUnits={-layer}
      />
    );
  const elevation = requestedElevation ?? (variant === "scene" ? 0.012 : 0.001);
  return (
    <group>
      <mesh
        name={name}
        geometry={geometry}
        position={[0, elevation, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow={variant === "scene"}
        renderOrder={layer}
        {...pointerProps}
      >
        {material}
      </mesh>
      {variant === "scene" && interactionColor && (
        <mesh
          ref={interactionRef}
          name={`${name}-interaction`}
          geometry={geometry}
          position={[0, elevation + 0.003, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          raycast={() => undefined}
          renderOrder={100 + layer}
          visible={reducedMotion ? interactionOpacity > 0 : opacityRef.current > 0.001}
        >
          <ToonMaterial
            color={interactionColor}
            transparent
            opacity={interactionOpacity}
            depthWrite={false}
            side={DoubleSide}
          />
        </mesh>
      )}
    </group>
  );
}

export const FloorFinishSurfaces = memo(function FloorFinishSurfaces({
  floor,
  wallContact = null,
  variant,
  selectedRoomId = null,
  reducedMotion = false,
  onSelectRoom,
}: {
  floor: FloorSpec;
  wallContact?: Texture | null;
  variant: FloorPatternVariant;
  selectedRoomId?: string | null;
  reducedMotion?: boolean;
  onSelectRoom?: ((id: string) => void) | undefined;
}) {
  const terrain = useTerrainSurface();
  const textureSet = useMemo(() => createFloorFinishTextureSet(variant), [variant]);
  const joins = variant === "scene" ? finishJoins(floor) : undefined;
  useEffect(() => () => textureSet.dispose(), [textureSet]);
  return (
    <group name={`floor-finishes-${variant}`}>
      {(floor.groundZones ?? []).flatMap((zone, index) =>
        isFloorZoneOutline(zone.polygon)
          ? [
              <FinishSurface
                key={zone.id}
                floor={floor}
                polygon={zone.polygon}
                joins={joins?.get(zone)}
                finish={zone.finish}
                variant={variant}
                textureSet={textureSet}
                layer={index + 1}
                elevation={variant === "scene" ? POOL_GROUND_Y + 0.006 : 0.001}
                wallContact={terrain ? null : wallContact}
                cutPools
                name={`ground-zone-${zone.id}`}
              />,
            ]
          : [],
      )}
      {(floor.outdoorPlatforms ?? [])
        .filter((platform) => isFloorZoneOutline(platform.polygon))
        .map((platform) => (
          <FinishSurface
            key={platform.id}
            roomId={
              platform.useAsRoom && onSelectRoom ? outdoorPlatformRoomId(platform.id) : undefined
            }
            onSelect={
              platform.useAsRoom && onSelectRoom
                ? () => onSelectRoom(outdoorPlatformRoomId(platform.id))
                : undefined
            }
            selected={
              Boolean(platform.useAsRoom) && selectedRoomId === outdoorPlatformRoomId(platform.id)
            }
            {...(platform.useAsRoom ? { interactionColor: "#c9a477" } : {})}
            emphasis={roomSurfaceEmphasis(
              // In the overview, Grass blends into the surrounding terrain.
              variant === "scene" &&
                Boolean(onSelectRoom) &&
                Boolean(platform.useAsRoom) &&
                (platform.finish.kind !== "grass" || selectedRoomId !== null),
              selectedRoomId,
              outdoorPlatformRoomId(platform.id),
            )}
            reducedMotion={reducedMotion}
            floor={floor}
            polygon={platform.polygon}
            joins={joins?.get(platform)}
            finish={platform.finish}
            variant={variant}
            textureSet={textureSet}
            layer={0}
            surfaceId={platform.id}
            elevation={
              variant === "scene" ? (platform.elevation?.offsetMeters ?? 0) + 0.002 : 0.001
            }
            wallContact={platform.elevation?.offsetMeters ? null : wallContact}
            name={`platform-finish-${platform.id}`}
          />
        ))}
      {floor.rooms.flatMap((room) => {
        if (isOutdoorPlatformRoom(floor, room.id) || (room.isSolid && variant === "scene"))
          return [];
        const onSelect = onSelectRoom ? () => onSelectRoom(room.id) : undefined;
        const common = {
          roomId: onSelectRoom ? room.id : undefined,
          floor,
          variant,
          textureSet,
          interactionColor: room.accent,
          selected: selectedRoomId === room.id,
          emphasis: roomSurfaceEmphasis(
            variant === "scene" && Boolean(onSelectRoom),
            selectedRoomId,
            room.id,
          ),
          reducedMotion,
          onSelect,
        };
        return [
          <FinishSurface
            key={room.id}
            {...common}
            wallContact={wallContact}
            polygon={room.polygon}
            finish={
              room.isSolid ? { kind: "solid", color: "#b8b3aa" } : resolveRoomFloorFinish(room)
            }
            layer={0}
            name={`room-${room.id}`}
          />,
          ...(room.isSolid ? [] : (room.floorZones ?? [])).flatMap((zone, index) =>
            isFloorZoneOutline(zone.polygon)
              ? [
                  <FinishSurface
                    key={zone.id}
                    {...common}
                    wallContact={zone.elevation?.offsetMeters ? null : wallContact}
                    polygon={zone.polygon}
                    joins={joins?.get(zone)}
                    finish={zone.finish}
                    layer={index + 1}
                    surfaceId={zone.id}
                    elevation={
                      variant === "scene" ? (zone.elevation?.offsetMeters ?? 0) + 0.012 : 0.001
                    }
                    name={`floor-zone-${zone.id}`}
                  />,
                ]
              : [],
          ),
        ];
      })}
    </group>
  );
});
