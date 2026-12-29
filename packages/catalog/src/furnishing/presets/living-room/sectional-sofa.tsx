import { Outlines, ToonMaterial } from "@cabane/engine";
import { RoundedFurniturePanel } from "../construction";
import { SectionalBackCushion } from "./sectional-back-cushion";
import { CozySofaCushions } from "./sofa-upholstery";
import { upholsteredPad } from "./sofa-upholstery/sewn-cushion";

function SectionalPad({
  name,
  size,
  position,
  color,
}: {
  name: string;
  size: [number, number, number];
  position: [number, number, number];
  color: string;
}) {
  return (
    <mesh
      name={name}
      geometry={upholsteredPad}
      dispose={null}
      scale={size}
      position={position}
      castShadow
      receiveShadow
    >
      <ToonMaterial color={color} finish="linen" vertexColors />
      <Outlines color="#958775" thickness={0.0015} screenspace={false} />
    </mesh>
  );
}

/** Existing sectional envelope and offset origin retained for saved placements. */
export function CustomSectionalSofa({
  variant = "default",
  color,
}: { variant?: string | undefined; color?: string | undefined } = {}) {
  const mirrored = variant === "right" || variant === "cozy-right" || variant === "sage-right";
  const cozy =
    variant === "cozy" ||
    variant === "cozy-right" ||
    variant === "sage" ||
    variant === "sage-right";
  const frame = color ?? "#e5d7c3";
  const linen = color ?? "#efdfca";
  return (
    <group
      name="canape-salon-custom"
      scale={[mirrored ? -1 : 1, 1, 1]}
      userData={{ walkCollider: true }}
    >
      <RoundedFurniturePanel
        name="two-seat-upholstered-deck"
        finish="linen"
        size={[1.82, 0.386, 0.72]}
        position={[0.45, 0.277, 0.02]}
        color={frame}
        radius={0.036}
      />
      <RoundedFurniturePanel
        size={[0.88, 0.386, 1.56]}
        finish="linen"
        position={[-0.91, 0.277, 0.43]}
        color={frame}
        radius={0.036}
      />
      <RoundedFurniturePanel
        name="upholstered-back-frame"
        finish="linen"
        size={[1.737, 0.916, 0.158]}
        position={[0.4065, 0.542, -0.34]}
        color={frame}
        radius={0.026}
      />
      <RoundedFurniturePanel
        name="upholstered-chaise-back"
        finish="linen"
        size={[0.807, 0.916, 0.158]}
        position={[-0.8715, 0.542, -0.34]}
        color={frame}
        radius={0.026}
      />
      {/* The recessed joining strip keeps the split aligned with the chaise. */}
      <mesh name="sectional-rear-joint" position={[-0.465, 0.542, -0.34]} castShadow receiveShadow>
        <boxGeometry args={[0.065, 0.887, 0.119]} />
        <ToonMaterial finish="linen" color={color ?? "#bcab97"} />
      </mesh>
      <RoundedFurniturePanel
        name="oak-front-rail"
        finish="oak"
        size={[1.77, 0.036, 0.64]}
        position={[0.455, 0.094, 0.02]}
        color="#ad895b"
        radius={0.012}
      />
      <RoundedFurniturePanel
        name="oak-chaise-rail"
        finish="oak"
        size={[0.82, 0.036, 1.48]}
        position={[-0.91, 0.094, 0.43]}
        color="#ad895b"
        radius={0.012}
      />
      <SectionalPad
        name="chaise-seat-cushion"
        size={[0.86, 0.2, 1.49]}
        position={[-0.91, 0.57, 0.45]}
        color={linen}
      />
      {[-0.02, 0.84].map((x) => (
        <SectionalPad
          key={x}
          name="sectional-seat-cushion"
          size={[0.846, 0.2, 0.63]}
          position={[x, 0.57, 0.08]}
          color={linen}
        />
      ))}
      {[-0.88, -0.02, 0.84].map((x) => (
        <SectionalBackCushion key={x} x={x} color={linen} />
      ))}
      {[-1.37, 1.37].map((x) => (
        <RoundedFurniturePanel
          key={x}
          name="sectional-arm"
          finish="linen"
          size={[0.19, 0.746, 0.86]}
          position={[x, 0.457, 0.01]}
          color={frame}
          radius={0.038}
        />
      ))}
      {cozy && <CozySofaCushions sage={variant.startsWith("sage")} />}
      {[
        [-1.37, -0.341],
        [-0.55, -0.341],
        [-0.38, -0.341],
        [1.37, -0.341],
        [-1.244, 1.107],
        [-0.58, 1.107],
        [-0.38, 0.27],
        [1.37, 0.344],
      ].map(([x, z]) => (
        <mesh
          key={`${x}-${z}`}
          name="square-oak-foot"
          position={[x, 0.049, z]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[0.076, 0.098, 0.076]} />
          <ToonMaterial finish="oak" color="#a5794f" />
        </mesh>
      ))}
    </group>
  );
}
