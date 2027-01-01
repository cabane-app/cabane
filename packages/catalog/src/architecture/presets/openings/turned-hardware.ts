import { Float32BufferAttribute, LatheGeometry, Vector2 } from "three";

/** Each ring has a radius, an axial position and a linear tint for the recesses. */
export function turnedHardware(profile: [number, number, number][], segments: number) {
  const part = new LatheGeometry(
    profile.map(([r, y]) => new Vector2(r, y)),
    segments,
  );
  const colors = new Float32Array(part.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3)
    colors.fill(profile[(i / 3) % profile.length][2], i, i + 3);
  part.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return part;
}
