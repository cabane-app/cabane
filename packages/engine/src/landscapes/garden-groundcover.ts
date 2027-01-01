import { BufferGeometry, Color, Float32BufferAttribute, MathUtils, Vector3 } from "three";
import rock from "./assets/fieldstone.json";
import { gardenRandom } from "./garden-layout";

type Cover = "rosettes" | "sedges" | "litter";
const tau = Math.PI * 2;

export function groundcoverSpecimen(kind: Cover) {
  const random = gardenRandom(1029),
    positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const vertex = (p: Vector3, color: Color) => {
    positions.push(p.x, p.y, p.z);
    colors.push(color.r, color.g, color.b);
    return positions.length / 3 - 1;
  };
  const leaf = (root: Vector3, tip: Vector3, halfWidth: number, tint: Color) => {
    const mid = root.clone().lerp(tip, 0.48),
      delta = tip.clone().sub(root);
    const side = new Vector3(-delta.z, 0, delta.x).normalize().multiplyScalar(halfWidth);
    const a = vertex(root, tint.clone().multiplyScalar(0.69)),
      b = vertex(mid.clone().sub(side), tint);
    const c = vertex(
      mid.clone().add(new Vector3(0, halfWidth * 0.27, 0)),
      tint.clone().multiplyScalar(1.09),
    );
    const d = vertex(mid.add(side), tint),
      e = vertex(tip, tint);
    indices.push(a, b, c, a, c, d, b, e, c, c, e, d);
  };
  const blade = new Color("#586b3f"),
    straw = new Color("#93885b");
  if (kind === "rosettes") {
    // Curved, ribbed basal leaves in small colonies underneath the canopy.
    for (let k = 0; k < 4; k++) {
      const ox = (random() - 0.5) * 0.8,
        oz = (random() - 0.5) * 0.8;
      for (let i = 0; i < 6; i++) {
        const a = i * 2.39996 + random() * 0.4,
          dx = Math.cos(a),
          dz = Math.sin(a);
        const length = 0.12 + random() * 0.19,
          width = length * (0.2 + random() * 0.11);
        const tint = new Color("#637840").lerp(new Color("#889151"), random() * 0.52);
        let last = 0;
        for (let j = 0; j <= 5; j++) {
          const t = j / 5,
            span = width * Math.pow(Math.sin(t * Math.PI), 0.69);
          const x = ox + dx * length * t,
            z = oz + dz * length * t;
          const y = 0.016 + length * (Math.sin(t * 2.3) * 0.54 + 0.18 * t);
          const idx = vertex(
            new Vector3(x - dz * span, y + span * 0.18, z + dx * span),
            tint.clone().multiplyScalar(0.65 + 0.23 * t),
          );
          vertex(new Vector3(x, y + span * 0.14, z), tint.clone().multiplyScalar(0.91 + 0.18 * t));
          vertex(
            new Vector3(x + dz * span, y - span * 0.09, z - dx * span),
            tint.clone().multiplyScalar(0.72 + 0.2 * t),
          );
          if (j)
            indices.push(
              last,
              idx,
              last + 1,
              idx,
              idx + 1,
              last + 1,
              last + 1,
              idx + 1,
              last + 2,
              idx + 1,
              idx + 2,
              last + 2,
            );
          last = idx;
        }
      }
    }
  } else if (kind === "sedges") {
    for (let i = 0; i < 36; i++) {
      const yaw = random() * tau,
        dx = Math.cos(yaw),
        dz = Math.sin(yaw);
      const t = Math.sqrt(random()),
        height = 0.14 + (0.58 - 0.22 * t) * random(),
        bend = 0.05 + 0.22 * t;
      const root = new Vector3(dx * 0.095 * t, 0, dz * 0.095 * t);
      const tint = blade.clone().lerp(straw, 0.2 + random() * 0.6);
      let lastL = 0,
        lastR = 0;
      for (let k = 0; k <= 3; k++) {
        const v = k / 3;
        const mid = root
          .clone()
          .add(new Vector3(dx * bend * v * v, height * (v - 0.22 * v * v), dz * bend * v * v));
        const w = (1 - v * 0.98) * (0.006 + 0.0045 * t);
        const l = vertex(
          mid.clone().add(new Vector3(-dz * w, 0, dx * w)),
          tint.clone().multiplyScalar(0.58 + v * 0.52),
        );
        const r = vertex(mid.clone().add(new Vector3(dz * w, 0, -dx * w)), tint);
        if (k) indices.push(lastL, l, lastR, lastR, l, r);
        lastL = l;
        lastR = r;
      }
    }
  } else {
    for (let i = 0; i < 23; i++) {
      const yaw = random() * tau,
        r = 0.52 * Math.sqrt(random()),
        dir = random() * tau;
      const root = new Vector3(r * Math.cos(yaw), 0.012 + random() * 0.013, r * Math.sin(yaw));
      const length = 0.04 + random() * 0.07;
      const tip = root
        .clone()
        .add(new Vector3(Math.cos(dir) * length, 0.01, Math.sin(dir) * length));
      leaf(root, tip, length * 0.24, new Color("#77634a").lerp(new Color("#a78c60"), random()));
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Rock Moss Set 01, specimen 6. The UV seam and lower third sit below the soil at y = 0.
export function fieldstone() {
  const geo = new BufferGeometry();
  const positions: number[] = [],
    uv: number[] = [],
    colors: number[] = [];
  for (const [x, y, z, u, v] of rock.vertices) {
    positions.push(x, y, z);
    uv.push(u, v);
    const contact = 0.43 + 0.57 * MathUtils.smoothstep(y, -0.02, 0.16);
    colors.push(contact, contact, contact);
  }
  geo.setIndex(rock.faces.flat());
  geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}
