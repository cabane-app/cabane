import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, DoubleSide, Object3D, Sphere, Vector3, type InstancedMesh } from "three";
import { useScannedFinish } from "../scanned-finishes";
import { fieldstone, groundcoverSpecimen } from "./garden-groundcover";
import { FieldstoneMaterial } from "./GardenPlanting";
import { axleHeight, paddleCount, strikeX, type River } from "./river-course";

// One batch for the stationary trestle and one for the spokes, rim and blades.
// Local +X follows the current. The axle is parallel to +Z.
function timber() {
  const part = new Object3D();
  const beams = (moving: boolean) => {
    const pieces: { matrix: Object3D["matrix"]; color: Color }[] = [];
    function beam(
      x: number,
      y: number,
      z: number,
      length: number,
      height: number,
      width: number,
      tilt: number,
      tint: string,
    ) {
      part.position.set(x, y, z);
      part.rotation.set(0, 0, tilt);
      part.scale.set(length, height, width);
      part.updateMatrix();
      pieces.push({ matrix: part.matrix.clone(), color: new Color(tint) });
    }
    if (!moving) {
      for (const side of [-0.42, 0.42]) {
        for (const sign of [-1, 1]) {
          beam(sign * 0.29, 0.19, side, 1.52, 0.11, 0.13, Math.PI / 2 + sign * 0.4, "#714c34");
        }
        beam(0, 0.29, side, 0.88, 0.105, 0.15, 0, "#5e3d25");
        beam(0, 0.77, side, 0.53, 0.16, 0.18, 0, "#805738");
      }
      beam(0, axleHeight, 0, 0.14, 0.14, 1.18, 0, "#403530");
    } else {
      const arc = (2 * Math.PI) / paddleCount;
      for (let i = 0; i < paddleCount; i++) {
        const angle = i * arc;
        const x = Math.sin(angle),
          y = -Math.cos(angle);
        beam(0.89 * x, 0.89 * y, 0, 0.05, 0.22, 0.59, angle, i % 2 ? "#946140" : "#744c31");
        for (const side of [-0.27, 0.27]) {
          beam(
            0.82 * Math.sin(angle + arc / 2),
            -0.82 * Math.cos(angle + arc / 2),
            side,
            1.7 * Math.tan(arc / 2),
            0.097,
            0.087,
            angle + arc / 2,
            "#573520",
          );
          if (!(i % 2))
            beam(0.42 * x, 0.42 * y, side, 0.85, 0.063, 0.078, angle - Math.PI / 2, "#805638");
        }
      }
      beam(0, 0, 0, 0.23, 0.23, 0.67, 0, "#69472c");
    }
    return pieces;
  };
  return { stand: beams(false), wheel: beams(true) };
}

const boards = timber();
const noRaycast = () => {};
function fill(batch: InstancedMesh, parts: typeof boards.stand) {
  parts.forEach(({ matrix, color }, i) => {
    batch.setMatrixAt(i, matrix);
    batch.setColorAt(i, color);
  });
  batch.instanceMatrix.needsUpdate = true;
  if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
  batch.computeBoundingSphere();
}

const droplets = Array.from({ length: 23 }, (_, i) => ({
  delay: 0.12 * ((i * 0.4283) % 1),
  speed: 1.04 + 1.23 * ((i * 0.773) % 1),
  x: 0.12 + 0.88 * Math.sin(i * 4.13 + 0.47),
  z: 0.88 * Math.cos(i * 2.39),
  width: 0.009 + 0.016 * ((i * 0.414) % 1),
}));

export function RiverWheel({ river, reducedMotion }: { river: River; reducedMotion: boolean }) {
  const stand = useRef<InstancedMesh>(null);
  const wheel = useRef<InstancedMesh>(null);
  const rocks = useRef<InstancedMesh>(null);
  const reeds = useRef<InstancedMesh>(null);
  const spray = useRef<InstancedMesh>(null);
  const drop = useMemo(() => new Object3D(), []);
  const stone = useMemo(() => fieldstone(), []);
  const sedge = useMemo(() => groundcoverSpecimen("sedges"), []);
  const wood = useScannedFinish("light-oak", "grounds");
  useEffect(() => () => stone.dispose(), [stone]);
  useEffect(() => () => sedge.dispose(), [sedge]);
  useLayoutEffect(() => {
    // The first frame may have no airborne drops. Include every trajectory.
    if (spray.current) spray.current.boundingSphere = new Sphere(new Vector3(strikeX, 0, 0), 1);
  }, [reducedMotion]);
  useLayoutEffect(() => {
    fill(stand.current!, boards.stand);
    fill(wheel.current!, boards.wheel);
    const batch = rocks.current!;
    river.boulders.forEach(({ transform }, i) => batch.setMatrixAt(i, transform));
    batch.instanceMatrix.needsUpdate = true;
    batch.computeBoundingSphere();
    const bank = reeds.current!;
    river.reeds.forEach((transform, i) => bank.setMatrixAt(i, transform));
    bank.instanceMatrix.needsUpdate = true;
    bank.computeBoundingSphere();
  }, [river]);
  useFrame((_, delta) => {
    const clock = river.clock;
    // One clock locks the shader rings and ballistic droplets to the frame
    // each blade crosses the waterline. Never wake an idle dashboard.
    if (!reducedMotion) clock.x += Math.min(0.06, delta);
    const turns = clock.x / river.beat;
    clock.y = turns % 1;
    if (wheel.current)
      wheel.current.rotation.z = turns * ((2 * Math.PI) / paddleCount) - Math.acos(axleHeight);
    const batch = spray.current;
    if (!batch || reducedMotion) return;
    let n = 0;
    for (const d of droplets) {
      const t = clock.y * river.beat - d.delay;
      const height = t * (d.speed - 4.905 * t);
      if (height <= 0) continue;
      drop.position.set(
        strikeX + (t * d.x) / river.size,
        height / river.size,
        d.z * (0.25 + t / river.size),
      );
      drop.scale.set(d.width, d.width * (1 + 0.58 * Math.abs(d.speed - 9.81 * t)), d.width);
      drop.updateMatrix();
      batch.setMatrixAt(n++, drop.matrix);
    }
    batch.count = n;
    batch.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh
        name="river-boulders"
        ref={rocks}
        args={[stone, undefined, river.boulders.length]}
        raycast={noRaycast}
      >
        <FieldstoneMaterial />
      </instancedMesh>
      <instancedMesh
        name="river-reeds"
        ref={reeds}
        args={[sedge, undefined, river.reeds.length]}
        raycast={noRaycast}
      >
        <meshStandardMaterial side={DoubleSide} roughness={1} vertexColors />
      </instancedMesh>
      <group
        name="river-wheel"
        position={river.origin}
        quaternion={river.rotation}
        scale={river.size}
      >
        <instancedMesh
          ref={stand}
          args={[undefined, undefined, boards.stand.length]}
          raycast={noRaycast}
        >
          <boxGeometry />
          <meshStandardMaterial map={wood ?? null} roughness={0.89} />
        </instancedMesh>
        <instancedMesh
          ref={wheel}
          position-y={axleHeight}
          args={[undefined, undefined, boards.wheel.length]}
          raycast={noRaycast}
        >
          <boxGeometry />
          <meshStandardMaterial map={wood ?? null} roughness={0.64} />
        </instancedMesh>
        {!reducedMotion && (
          <instancedMesh
            name="paddle-spray"
            ref={spray}
            args={[undefined, undefined, droplets.length]}
            raycast={noRaycast}
          >
            <octahedronGeometry />
            <meshStandardMaterial color="#c6e2e8" roughness={0.28} />
          </instancedMesh>
        )}
      </group>
    </>
  );
}
