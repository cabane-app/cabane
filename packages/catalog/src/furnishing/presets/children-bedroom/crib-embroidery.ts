import { CatmullRomCurve3, SphereGeometry, TubeGeometry, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Point = [number, number];

// Different ear profiles, one common muzzle. Dimensions are millimetres on the pocket.
function embroideredAnimal(ear: Point[]) {
  const silhouette: Point[] = [
    [0, 20],
    ...ear,
    [28, -4],
    [20, -22],
    [0, -27],
    [-20, -22],
    [-28, -4],
    ...ear
      .slice()
      .reverse()
      .map(([x, y]): Point => [-x, y]),
  ];
  const curve = new CatmullRomCurve3(
    silhouette.map(([x, y]) => new Vector3(0, y / 1000, x / 1000)),
    true,
  );
  const parts = [
    new TubeGeometry(curve, 48, 0.0014, 4, true),
    ...[-0.012, 0.012].map((z) =>
      new SphereGeometry(0.0026, 6, 3).scale(0.55, 1, 1).translate(0, -0.002, z),
    ),
    new SphereGeometry(0.0038, 6, 3).scale(0.4, 0.76, 1).translate(0, -0.012, 0),
  ];
  const motif = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return motif;
}

export const pocketAnimals = [
  embroideredAnimal([
    [9, 18],
    [29, 32],
    [27, 10],
  ]),
  embroideredAnimal([
    [6, 20],
    [8, 43],
    [17, 52],
    [22, 44],
    [19, 15],
  ]),
  embroideredAnimal([
    [11, 18],
    [21, 28],
    [32, 20],
    [31, 12],
    [25, 8],
  ]),
];
