import { useEffect, useMemo } from "react";
import { BoxGeometry, DoubleSide, Float32BufferAttribute, Vector3 } from "three";
import { ArchitecturalMaterial } from "../architecture-scene/ArchitecturalMaterial";
import type { BoundaryDimensions } from "../boundaries/BoundaryBeam";
import { useScannedFinish } from "../scanned-finishes";
import { boxwoodSprays } from "./boxwood-sprays";

function boxwoodShell({ length, height, width }: BoundaryDimensions, rounded: boolean) {
  const half = new Vector3(length / 2, height / 2, width / 2);
  const radius = Math.min(
    rounded ? 0.68 : 0.124,
    width * (rounded ? 0.49 : 0.21),
    height * (rounded ? 0.46 : 0.24),
    length * (rounded ? 0.46 : 0.24),
  );
  const core = half.clone().addScalar(-radius);
  const low = core.clone().negate();
  const columns = 2 * Math.min(28, Math.max(4, Math.ceil(length / 0.45)));
  const shell = new BoxGeometry(length, height, width, columns, 6, 6);
  // Concentrate the rails near the foot and shoulders, retaining shallow
  // hollows between tips and the full measured span at the centre.
  function rail(value: number, extent: number, count: number) {
    const step = Math.round((value / extent + 1) * 0.5 * count);
    const k = Math.min(step, count - step);
    const distance =
      k === 0
        ? 0
        : k === 1
          ? radius * 0.45
          : radius + ((extent - radius) * (k - 2)) / (count / 2 - 2);
    return (step < count / 2 ? -1 : 1) * (extent - distance);
  }

  const { position, normal, uv } = shell.attributes;
  const colors: number[] = [];
  const point = new Vector3(),
    inner = new Vector3(),
    n = new Vector3();
  for (let i = 0; i < position.count; i++) {
    const x = rail(position.getX(i), half.x, columns),
      y = rail(position.getY(i), half.y, 6),
      z = rail(position.getZ(i), half.z, 6);
    point.set(x, y, z);
    inner.copy(point).clamp(low, core);
    n.copy(point).sub(inner).normalize();
    point.copy(inner).addScaledVector(n, radius);
    const level = 0.5 + point.y / height;
    const wave = 0.52 + 0.29 * Math.sin(5.6 * x + z * 4.8) + 0.18 * Math.sin(x * 12.5 - y * 3.1);
    const inset = Math.min(0.068, radius * 0.47) * (0.47 + wave * 0.66);
    const vertical = Math.min(1, Math.abs(x) * 4 + Math.abs(z) / half.z);
    const side = Math.min(1, Math.abs(x) * 4 + Math.abs(level - 0.5) * 4);
    const end = Math.min(1, Math.abs(z) / half.z + Math.abs(level - 0.5) * 4);
    // Compress the round-over at the foot and let the shoulders extend further down the sides.
    point.y =
      height * level * (1 - (rounded ? 0.6 : 0.43) * (1 - level)) - level ** 5 * inset * vertical;
    point.x -= n.x * Math.min(length * 0.022, inset) * end;
    point.z -= n.z * inset * side;
    point.z *= 1 - (0.046 * (1 - level) ** 4 + (rounded ? 0.08 : 0.02) * level ** 4) * side;
    uv.setXY(
      i,
      Math.abs(normal.getX(i)) > 0.5 ? z : x,
      (Math.abs(normal.getY(i)) > 0.5 ? z : point.y) + 0.068 * Math.sin(x * 3.4 + z),
    );
    position.setXYZ(i, point.x, point.y, point.z);
    normal.setXYZ(i, n.x, n.y, n.z);
    const pigment = 0.35 + 0.45 * level + 0.24 * wave;
    colors.push(pigment * 0.69, pigment * 1.21, pigment * 1.12);
  }
  shell.setAttribute("color", new Float32BufferAttribute(colors, 3));
  shell.clearGroups();
  return shell;
}

export function BoxwoodCanopy({
  length,
  height,
  width,
  rounded = false,
}: BoundaryDimensions & { rounded?: boolean }) {
  const { body, shoots } = useMemo(() => {
    const size = { length, height, width };
    const body = boxwoodShell(size, rounded);
    return { body, shoots: boxwoodSprays(body, size, rounded) };
  }, [length, height, width, rounded]);
  useEffect(
    () => () => {
      body.dispose();
      shoots.dispose();
    },
    [body, shoots],
  );
  const leaves = useScannedFinish("boxwood", "grounds");
  const sprays = useScannedFinish("boxwood-sprays", "grounds");
  return (
    <>
      <mesh
        name="boxwood-canopy"
        geometry={body}
        userData={{ thumbnailPending: leaves === null || sprays === null }}
        castShadow
        receiveShadow
      >
        <ArchitecturalMaterial
          key={leaves ? "leaves" : "solid"}
          feature="grounds"
          color={leaves ? [1.71, 1.46, 1.22] : "#536343"}
          map={leaves ?? null}
          vertexColors
          roughness={0.96}
        />
      </mesh>
      <mesh name="boxwood-sprays" geometry={shoots} visible={!!sprays} receiveShadow>
        <meshStandardMaterial
          key={sprays ? "sprays" : "loading"}
          defines={{ CABANE_LEAF: 1 }}
          map={sprays ?? null}
          vertexColors
          alphaTest={0.35}
          roughness={0.78}
          side={DoubleSide}
        />
      </mesh>
    </>
  );
}
