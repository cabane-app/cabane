import { useMemo } from "react";
import { Shape } from "three";
import { JoineryMaterial, ToonMaterial, useDetailedJoinery } from "@cabane/engine";
import { FramedGlassPanel } from "../windows/framed-glass-panel";
/** Rectangular steel glazing with a continuous decorative arch, not an arched wall cut. */
export function ArchedSteelGlassPanel({
  width,
  height,
  privacy = false,
  door = false,
  frameColor = "#292e2d",
}: {
  width: number;
  height: number;
  privacy?: boolean;
  door?: boolean;
  frameColor?: string;
}) {
  const detailed = useDetailedJoinery();
  const arch = useMemo(() => {
    const rail = Math.min(0.055, width * 0.14, height * 0.14),
      bottom = -height / 2 + rail * 0.76,
      radius = Math.min(width * 0.4, height - 2 * rail),
      stroke = Math.min(door ? 0.022 : 0.018, width * 0.055, radius * 0.32),
      shoulder = height / 2 - rail - 0.005 - radius;
    const shape = new Shape();
    shape.moveTo(-radius, bottom);
    shape.lineTo(-radius, shoulder);
    shape.absarc(0, shoulder, radius, Math.PI, 0, true);
    shape.lineTo(radius, bottom);
    shape.lineTo(radius - stroke, bottom);
    shape.lineTo(radius - stroke, shoulder);
    shape.absarc(0, shoulder, radius - stroke, 0, Math.PI, false);
    shape.lineTo(-radius + stroke, bottom);
    shape.closePath();
    return shape;
  }, [width, height, door]);
  return (
    <group name="arched-steel-glass-panel">
      <FramedGlassPanel
        width={width}
        height={height}
        columns={1}
        rows={1}
        privacy={privacy}
        frameDepth={0.045}
        frameColor={frameColor}
        {...(detailed && { doorFinish: "metal" as const })}
      />
      <mesh
        key={detailed ? "bevelled" : "plain"}
        name="steel-arch"
        position-z={detailed ? -0.0165 : -0.018}
        castShadow
      >
        <extrudeGeometry
          args={[
            arch,
            {
              depth: detailed ? 0.033 : 0.036,
              bevelEnabled: detailed,
              bevelThickness: 0.0015,
              bevelSize: 0.0015,
              bevelSegments: 1,
              curveSegments: 32,
            },
          ]}
        />
        {detailed ? (
          <JoineryMaterial color={frameColor} finish="metal" />
        ) : (
          <ToonMaterial color={frameColor} />
        )}
      </mesh>
    </group>
  );
}
