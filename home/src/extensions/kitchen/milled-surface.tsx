import type { KitchenVector3 } from "./kitchen-finish";

export type Face = readonly [KitchenVector3, KitchenVector3, KitchenVector3, KitchenVector3?];

// Keep repeated parts of a single finish together in one buffer.
export function block([x, y, z]: KitchenVector3, [width, height, depth]: KitchenVector3): Face[] {
  const [left, right] = [x - width / 2, x + width / 2];
  const [base, top] = [y - height / 2, y + height / 2];
  const corners = (z: number) =>
    [
      [left, base, z],
      [right, base, z],
      [right, top, z],
      [left, top, z],
    ] as const;
  const [a, b, c, d] = corners(z + depth / 2);
  const [e, f, g, h] = corners(z - depth / 2);
  return [
    [a, b, c, d],
    [f, e, h, g],
    [e, a, d, h],
    [b, f, g, c],
    [d, c, g, h],
    [e, f, b, a],
  ];
}

/** Revolve a small profile around the vertical axis in local metres. */
export function turned(
  [x, y, z]: KitchenVector3,
  profile: readonly (readonly [number, number])[],
  sides = 20,
): Face[] {
  const rings = profile.map(([r, h]) =>
    Array.from({ length: sides }, (_, j) => {
      const a = (2 * Math.PI * j) / sides;
      return [x + r * Math.sin(a), y + h, z + r * Math.cos(a)] as const;
    }),
  );
  const faces: Face[] = [];
  for (let i = 1; i < rings.length; i++) {
    const a = rings[i - 1]!,
      b = rings[i]!;
    for (let j = 0; j < sides; j++) {
      const k = (j + 1) % sides;
      if (profile[i][0] === 0) faces.push([a[j], a[k], b[0]]);
      else if (profile[i - 1][0] === 0) faces.push([a[0], b[k], b[j]]);
      else faces.push([a[j], a[k], b[k], b[j]]);
    }
  }
  return faces;
}

/** Crisp planes for routed and milled profiles, with a separate normal on each facet. */
export function MilledSurface({ faces }: { readonly faces: readonly Face[] }) {
  const coordinates = faces.reduce((sum, face) => sum + (face.length === 4 ? 18 : 9), 0);
  const vertices = new Float32Array(coordinates);
  const normals = new Float32Array(vertices.length);
  let offset = 0;
  for (const [a, b, c, d] of faces) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const;
    const nx = u[1] * v[2] - u[2] * v[1],
      ny = u[2] * v[0] - u[0] * v[2],
      nz = u[0] * v[1] - u[1] * v[0];
    const length = Math.hypot(nx, ny, nz);
    for (const p of d ? [a, b, c, a, c, d] : [a, b, c]) {
      vertices.set(p, offset);
      normals[offset++] = nx / length;
      normals[offset++] = ny / length;
      normals[offset++] = nz / length;
    }
  }
  return (
    <bufferGeometry>
      <bufferAttribute attach="attributes-position" args={[vertices, 3]} />
      <bufferAttribute attach="attributes-normal" args={[normals, 3]} />
    </bufferGeometry>
  );
}
