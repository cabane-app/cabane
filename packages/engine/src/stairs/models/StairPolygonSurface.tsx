import { omitUndefinedProperties } from "../../defined-properties";
import { useEffect, useMemo } from "react";
import { ExtrudeGeometry, Float32BufferAttribute, Shape } from "three";
import type { ThreeElements } from "@react-three/fiber";
import { ArchitecturalMaterial } from "../../architecture-scene/ArchitecturalMaterial";
import { floorFinishPreset } from "../../floor-finishes/presets";
import { useScannedFinish } from "../../scanned-finishes";
import { treadUV, type TreadFinish } from "./tread-uv";
import { setTreadContactUVs, type TreadContact } from "./tread-contact";
import { ToonMaterial } from "../../rendering";
import type { PlanPoint } from "../../types";

export const OPEN_TREAD_THICKNESS = 0.12;

export function treadSlabGeometry(
  points: readonly PlanPoint[],
  baseY: number,
  thickness: number,
  finish: TreadFinish | false,
  contact?: TreadContact,
) {
  const shape = new Shape();
  points.forEach(([x, z], i) => (i ? shape.lineTo(x, -z) : shape.moveTo(x, -z)));
  shape.closePath();
  // Ease the perimeter *inside* the nominal tread. Keep even the 5 mm
  // overlap on straight flights and the full height at the walking line.
  const bevel = finish ? Math.min(0.003, thickness * 0.12) : 0;
  const inset = Math.min(0.0016, bevel);
  const oak = finish === "light-oak";
  const geometry = new ExtrudeGeometry(shape, {
    depth: thickness - 2 * bevel,
    steps: oak ? 3 : 1,
    bevelEnabled: !!bevel,
    bevelSegments: 1,
    bevelOffset: -inset,
    bevelSize: inset,
    bevelThickness: bevel,
    ...(finish ? { UVGenerator: treadUV(points, finish, baseY + bevel) } : {}),
  });
  if (finish) {
    geometry.translate(0, 0, bevel);
    const { position, normal, uv } = geometry.attributes;
    const tint = new Float32Array(position.count * 3);
    const variation = oak ? 0.96 + 0.04 * Math.sin(baseY * 37) : 1;
    const repeat = floorFinishPreset("light-oak").repeatMeters;
    const top = thickness - bevel;
    for (let i = 0; i < position.count; i += 3) {
      const up = normal.getZ(i);
      let shade = up < -0.99 ? 0.68 : up < 0 ? 0.78 : up > 0 && up < 0.99 ? 1.24 : 1;
      // A fine reveal separates the solid oak nosing from its backing.
      // Reuse the same grain coordinates along the whole fascia.
      if (oak && Math.abs(up) < 0.01) {
        const height = (position.getZ(i) + position.getZ(i + 1) + position.getZ(i + 2)) / 3;
        if (height < thickness / 3) shade = 0.87;
        else if (height < (thickness * 2) / 3) shade = 0.45;
      }
      for (let j = i; j < i + 3; j++) {
        if (oak) {
          const height = position.getZ(j);
          if (height > bevel + 0.00001 && height < top - 0.00001) {
            const cut = height < thickness / 2 ? 0.68 : 0.705;
            const amount = (top - bevel) * cut;
            position.setZ(j, bevel + amount);
            uv.setX(j, uv.getX(j) + (bevel + amount - height) / repeat);
          }
        }
        tint.fill(variation * shade, 3 * j, 3 * j + 3);
      }
    }
    geometry.setAttribute("color", new Float32BufferAttribute(tint, 3));
  }
  if (contact) setTreadContactUVs(geometry, baseY, contact);
  return geometry;
}

type SurfaceMaterialProps = {
  color?: string;
  emissive?: string | undefined;
  finish?: TreadFinish | false;
  contact?: TreadContact | undefined;
};
export function StairSurfaceMaterial({
  color = "#cbb99a",
  finish = "light-oak",
  emissive,
  contact,
}: SurfaceMaterialProps) {
  const scan = useScannedFinish(finish && !emissive ? finish : undefined);
  return finish && !emissive ? (
    <ArchitecturalMaterial
      key={`${scan ? "scanned" : "solid"}-${contact ? "contact" : "flat"}`}
      aoMap={contact?.map ?? null}
      vertexColors
      {...(scan ? { map: scan, bumpMap: scan, bumpScale: 0.0014 } : {})}
      color={
        scan && finish !== "painted-plaster"
          ? finish === "light-oak"
            ? "#fff3e1"
            : "#ffffff"
          : color
      }
      roughness={finish === "light-oak" ? 0.45 : finish === "limestone" ? 0.73 : 0.93}
    />
  ) : (
    <ToonMaterial
      color={emissive ? "#000000" : color}
      {...omitUndefinedProperties({ emissive })}
      emissiveIntensity={emissive ? 1 : 0}
      toneMapped={!emissive}
    />
  );
}

/** Horizontal polygon slab; points are world X/Z metres. */
export function StairPolygonSurface({
  polygon,
  elevation,
  thickness = OPEN_TREAD_THICKNESS,
  color = "#cbb99a",
  emissive,
  finish = "light-oak",
  contact,
  ...props
}: SurfaceMaterialProps & {
  polygon: readonly PlanPoint[];
  elevation: number;
  thickness?: number;
} & Omit<ThreeElements["mesh"], "position" | "rotation">) {
  const polygonKey = JSON.stringify(polygon);
  const baseY = elevation - thickness;
  const geometry = useMemo(
    () =>
      treadSlabGeometry(
        JSON.parse(polygonKey) as typeof polygon,
        baseY,
        thickness,
        emissive ? false : finish,
        contact,
      ),
    [polygonKey, baseY, thickness, finish, emissive, contact],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh
      {...props}
      geometry={geometry}
      position={[0, baseY, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
      castShadow
      receiveShadow
    >
      <StairSurfaceMaterial color={color} emissive={emissive} finish={finish} contact={contact} />
    </mesh>
  );
}
