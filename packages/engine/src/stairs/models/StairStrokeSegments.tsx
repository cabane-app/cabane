import { omitUndefinedProperties } from "../../defined-properties";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { InstancedMesh, Matrix4, Object3D, Vector3 } from "three";
import { ToonMaterial } from "../../rendering";
import { guardProfile } from "./stair-hardware";
import { JoineryMaterial } from "../../architecture-scene/JoineryMaterial";
export interface StairStroke {
  from: readonly [number, number, number];
  to: readonly [number, number, number];
  width: number;
}
/** Keep plan outlines rectangular and each 3D fitting in one instanced draw. */
export function StairStrokeSegments({
  strokes,
  color,
  plan = false,
  profile,
}: {
  strokes: readonly StairStroke[];
  color: string;
  plan?: boolean;
  profile?: "grip" | "post";
}) {
  const ref = useRef<InstancedMesh>(null);
  const geometry = useMemo(() => (profile ? guardProfile(profile) : undefined), [profile]);
  useEffect(() => () => geometry?.dispose(), [geometry]);
  useLayoutEffect(() => {
    const object = new Object3D(),
      direction = new Vector3(),
      frame = new Matrix4(),
      axis = new Vector3(0, 0, 1),
      origin = new Vector3();
    strokes.forEach(({ from, to, width }, i) => {
      direction.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
      const length = direction.length();
      object.position.set((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
      if (profile === "grip") {
        // Keep the crown upright even where the rail turns a corner.
        frame.lookAt(direction, origin, object.up);
        object.quaternion.setFromRotationMatrix(frame);
      } else object.quaternion.setFromUnitVectors(axis, direction.normalize());
      object.scale.set(width, plan ? 0.008 : width, length);
      object.updateMatrix();
      ref.current!.setMatrixAt(i, object.matrix);
    });
    ref.current!.instanceMatrix.needsUpdate = true;
    ref.current!.computeBoundingSphere();
  }, [strokes, plan, profile]);
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, undefined, strokes.length]}
      name={profile ? "stair-" + profile : ""}
      raycast={() => undefined}
      castShadow={!plan}
      receiveShadow={!!profile}
    >
      {!geometry && <boxGeometry />}
      {profile === "grip" ? (
        <JoineryMaterial finish="wood" color={color} vertexColors />
      ) : profile === "post" ? (
        <meshStandardMaterial color={color} vertexColors roughness={0.36} metalness={0.43} />
      ) : (
        <ToonMaterial
          color={plan ? "#000000" : color}
          {...omitUndefinedProperties({ emissive: plan ? color : undefined })}
          emissiveIntensity={plan ? 1 : 0}
          toneMapped={!plan}
        />
      )}
    </instancedMesh>
  );
}
