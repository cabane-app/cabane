import { BufferGeometry, Float32BufferAttribute } from "three";

// Each cross-section describes the height, breadth and shade of the cloth.
// The two tucked rings and their rolled edge are one continuous piece of
// fabric, so a separate cord can never poke through a corner as the pad scales.
const seat = [
  [-0.5, 0.58, 0.78],
  [-0.47, 0.89, 0.82],
  [-0.34, 0.97, 0.92],
  [-0.12, 0.991, 0.98],
  [0.09, 0.992, 1],
  [0.142, 0.984, 0.72],
  [0.15, 0.999, 1],
  [0.171, 1, 1.04],
  [0.185, 0.984, 0.74],
  [0.28, 0.972, 0.97],
  [0.395, 0.928, 1],
  [0.462, 0.824, 1],
  [0.49, 0.62, 1],
  [0.5, 0.33, 1],
];
const pillow = [
  [-0.485, 0.4, 0.88],
  [-0.398, 0.73, 0.93],
  [-0.25, 0.922, 0.96],
  [-0.105, 0.983, 1],
  [-0.037, 0.974, 0.72],
  [-0.012, 1, 1.08],
  [0.012, 1, 1.06],
  [0.04, 0.973, 0.73],
  [0.14, 0.975, 0.91],
  [0.345, 0.857, 0.985],
  [0.49, 0.46, 1.045],
];

const angles = (sides: number) =>
  Array.from({ length: sides }, (_, k) => {
    const theta = (k * 2 * Math.PI) / sides;
    return theta + 0.1 * Math.sin(4 * theta);
  });

function sewnCushion(profile: number[][], perimeter: number[], exponent: number, gather: number) {
  const sides = perimeter.length;
  const points: number[] = [];
  const tones: number[] = [];
  const faces: number[] = [];
  for (const [ring, [y, radius, shade]] of profile.entries()) {
    for (const [k, theta] of perimeter.entries()) {
      const c = Math.cos(theta),
        s = Math.sin(theta);
      // Round the corners without flattening the faces. Unequal gathers at the
      // sewn corners relax towards the crown and taper out across the sides.
      const r =
        (0.5 * radius) / (Math.abs(c) ** exponent + Math.abs(s) ** exponent) ** (1 / exponent);
      const corner = 4 * (c * s) ** 2;
      const crease = 0.5 + 0.5 * Math.sin(13 * theta + Math.cos(5 * theta) + y * 4);
      const tuck = gather * corner * crease ** 2 * radius ** 5;
      const twist = gather * radius * (c * s + 0.22 * Math.sin(theta * 3));
      const tint = shade * (1 - 4 * tuck - 3 * gather * (1 - corner) * crease ** 3 * radius ** 4);
      points.push(c * r * (1 - tuck), y + twist - y * tuck, s * r * (1 - tuck));
      tones.push(tint, tint, tint);
      if (ring) {
        const a = (ring - 1) * sides + k;
        const b = (ring - 1) * sides + ((k + 1) % sides);
        faces.push(a, a + sides, b, b, a + sides, b + sides);
      }
    }
  }
  const last = sides * (profile.length - 1);
  for (let k = 1; k < sides - 1; k++) faces.push(0, k, k + 1, last, last + k + 1, last + k);
  const skin = new BufferGeometry();
  skin.setAttribute("position", new Float32BufferAttribute(points, 3));
  skin.setAttribute("color", new Float32BufferAttribute(tones, 3));
  skin.setIndex(faces);
  skin.computeVertexNormals();
  return skin;
}

export const upholsteredPad = sewnCushion(seat, angles(40), 8, 0.013);
export const loosePillow = sewnCushion(pillow, angles(32), 5, 0.043);

// Concentrate the extra vertices on the exposed upper edge of the backrest.
// The ridge runs along the middle of this panel, unlike a seat's upper welt.
const back = [
  [-0.5, 0.39, 0.91],
  [-0.466, 0.7, 0.95],
  [-0.385, 0.889, 0.99],
  [-0.255, 0.958, 1],
  [-0.088, 0.991, 0.99],
  [-0.03, 0.985, 0.72],
  [-0.014, 1, 1.05],
  [0.014, 1, 1.05],
  [0.03, 0.985, 0.72],
  [0.088, 0.991, 1],
  [0.255, 0.958, 1],
  [0.385, 0.889, 1],
  [0.466, 0.7, 1],
  [0.5, 0.39, 1],
];
const backAngles = angles(40);
backAngles.splice(25, 10, ...Array.from({ length: 38 }, (_, i) => Math.PI * (1.25 + i / 76)));

export function backrestSkin() {
  return sewnCushion(back, backAngles, 9, 0.017);
}
