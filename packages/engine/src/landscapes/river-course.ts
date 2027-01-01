import { Matrix4, Quaternion, Vector3, Vector4, type BufferGeometry } from "three";

export const paddleCount = 14;
export const axleHeight = 0.84;
export const strikeX = -Math.sqrt(1 - axleHeight * axleHeight);

// Target bends on the upper stream. Pick real wet vertices below, since the
// surveyed grade, curvature and river bed all move with the house footprint.
const stations = [
  [0.18, 0.69, 0.035], // wheel
  [0.27, 0.7, 0.013],
  [0.24, 0.69, 0.007],
  [0.34, 0.72, 0.012],
  [0.36, 0.75, 0.008],
  [-0.29, 0.69, 0.014],
  [-0.26, 0.71, 0.008],
];
export const stoneCount = stations.length - 1;

export function riverCourse(geometry: BufferGeometry, radius: number, cx: number, cz: number) {
  const pos = geometry.getAttribute("position");
  const biome = geometry.getAttribute("biome");
  const flow = geometry.getAttribute("riverFlow");
  const normals = geometry.getAttribute("normal");
  const nearest = new Array<number>(stations.length).fill(-1);
  const scores = new Array<number>(stations.length).fill(Infinity);
  const reeds: Matrix4[] = [];
  const reedSites = new Set<number>();
  const vertical = new Vector3(0, 1, 0);
  for (let i = 0; i < pos.count; i++) {
    const land = biome.getY(i);
    // Sample clumps from the actual bank instead of projecting a flat patch
    // across the bends. Stop shy of the rocky terrace and the wheel.
    if (
      reeds.length < 21 &&
      land > 0 &&
      land < 0.008 &&
      pos.getZ(i) > cz + 0.57 * radius &&
      flow.getX(i) > 0.25
    ) {
      const position = new Vector3().fromBufferAttribute(pos, i);
      const sector = Math.floor(((position.x - cx) / radius) * 12);
      if (sector !== 2 && !reedSites.has(sector)) {
        reedSites.add(sector);
        const up = new Vector3().fromBufferAttribute(normals, i);
        const q = new Quaternion().setFromUnitVectors(vertical, up);
        const scale = Math.min(1.9, 0.023 * radius);
        for (let j = 0; j < 3; j++) {
          const offset = new Vector3((j - 1) * 0.27, -0.052, 0.08 * Math.sin(i + j))
            .multiplyScalar(scale)
            .applyQuaternion(q);
          const size = scale * (0.89 + 0.31 * Math.sin(j * 3.71 + i));
          reeds.push(
            new Matrix4().compose(
              position.clone().add(offset),
              q,
              new Vector3(size * 1.35, size, size),
            ),
          );
        }
      }
    }
    if (land > -0.003 || flow.getX(i) < 0.4) continue;
    const x = (pos.getX(i) - cx) / radius,
      z = (pos.getZ(i) - cz) / radius;
    for (let k = 0; k < stations.length; k++) {
      if (!k && land > -0.021) continue;
      const [tx, tz] = stations[k];
      const score = (x - tx) ** 2 + (z - tz) ** 2;
      if (score < scores[k]) {
        scores[k] = score;
        nearest[k] = i;
      }
    }
  }
  const station = nearest[0];
  const origin = new Vector3().fromBufferAttribute(pos, station);
  const up = new Vector3().fromBufferAttribute(normals, station);
  const downstream = new Vector3()
    .fromBufferAttribute(flow, station)
    .projectOnPlane(up)
    .normalize();
  const axle = new Vector3().crossVectors(downstream, up);
  const size = Math.min(2.65, radius * stations[0][2]);
  const frame = new Matrix4().makeBasis(downstream, up, axle).setPosition(origin);
  const rotation = new Quaternion().setFromRotationMatrix(frame);
  const boulders = nearest.slice(1).map((id, i) => {
    const position = new Vector3().fromBufferAttribute(pos, id);
    const normal = new Vector3().fromBufferAttribute(normals, id);
    const radiusAtSite = Math.min(1.35, radius * stations[i + 1][2]);
    const q = new Quaternion().setFromUnitVectors(vertical, normal);
    q.multiply(new Quaternion().setFromAxisAngle(vertical, i * 2.39));
    const transform = new Matrix4().compose(position, q, new Vector3().setScalar(2 * radiusAtSite));
    const contact = new Vector4(position.x, position.y, position.z, radiusAtSite);
    return { transform, contact };
  });
  const beat = (2 * Math.PI * size) / (paddleCount * 0.94);
  const clock = new Vector4(0, 0, size, radius);
  return {
    origin,
    rotation,
    size,
    beat,
    boulders,
    reeds,
    clock,
    wheelFrame: frame.invert(),
    riverRocks: boulders.map((s) => s.contact),
  };
}

export type River = ReturnType<typeof riverCourse>;
