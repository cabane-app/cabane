import { BufferGeometry, Float32BufferAttribute } from "three";

/** Solid lobes keep the climbing silhouette while an atlas is loading or unavailable. */
function solidLeaf(young: boolean) {
  const positions = [
    [0, -0.02, 0.06],
    [-0.43, 0.05, -0.015],
    [-0.51, 0.5, -0.04],
    [-0.23, 0.46, 0.025],
    [0, 0.96, -0.08],
    [0.23, 0.46, 0.025],
    [0.51, 0.5, -0.04],
    [0.43, 0.05, -0.015],
  ];
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions.flat(), 3));
  if (young) geometry.scale(0.78, 1, 1);
  geometry.setIndex([0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 5, 4, 0, 6, 5, 0, 7, 6]);
  geometry.computeVertexNormals();
  return geometry;
}

/** The atlas supplies the palmate outline and veins. Six facets cup the blade
 * along its midrib and tip. Both ages fit the same opaque alpha-tested pass. */
export function ivyLeaf(young: boolean, mapped: boolean) {
  if (!mapped) return solidLeaf(young);
  const rows = [
    { y: -0.2, half: 0.6, edge: -0.068, rib: -0.032 },
    { y: young ? 0.61 : 0.5, half: 0.6, edge: -0.095, rib: 0.093 },
    { y: 1.05, half: 0, edge: 0, rib: -0.08 },
  ];
  const positions: number[] = [],
    uvs: number[] = [];
  for (const { y, half, edge, rib } of rows)
    for (const x of half ? [-half, 0, half] : [0]) {
      positions.push(
        x * (young ? 0.84 : 1),
        y,
        (x === 0 ? rib : edge) - (young ? y * y * 0.08 : 0),
      );
      uvs.push(((young ? 1 : 0) + 0.5 + x / 1.24) / 2, (y + 0.23) / 1.3);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex([0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4, 3, 4, 6, 4, 5, 6]);
  // Arch over the centre vein and curl at the tip, without tessellating
  // the silhouette or loading a second texture for the waxy highlights.
  const normals = [
    [-0.32, -0.37, 0.88],
    [0, -0.32, 0.95],
    [0.32, -0.37, 0.88],
    [-0.51, -0.14, 0.85],
    [0, 0.08, 1],
    [0.51, -0.14, 0.85],
    young ? [0, 0.76, 0.65] : [0, 0.59, 0.81],
  ];
  geometry.setAttribute("normal", new Float32BufferAttribute(normals.flat(), 3));
  return geometry;
}
