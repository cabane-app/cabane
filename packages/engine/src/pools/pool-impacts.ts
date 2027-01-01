import { Matrix4, Vector3, type InstancedMesh } from "three";

export const MAX_IMPACTS = 3;
export const IMPACT_SECONDS = 1.65;
const drops = Array.from({ length: 18 }, (_, i) => {
  const phase = i * 2.4;
  const speed = 0.32 + (i % 5) * 0.21;
  return { x: speed * Math.cos(phase), z: speed * Math.sin(phase), up: 1.4 + (i % 7) * 0.23 };
});
export const DROPLET_COUNT = MAX_IMPACTS * drops.length;

/** One instance buffer for every active spray in this pool. The third component
 * of each shader hit is its age, initially negative for a travelling shot. */
export function poolImpacts() {
  const hits = Array.from({ length: MAX_IMPACTS }, () => new Vector3(0, 0, IMPACT_SECONDS));
  const transform = new Matrix4();
  let next = 0;
  return {
    hits,
    strike(x: number, z: number, delay: number) {
      hits[next].set(x, z, -delay);
      next = (next + 1) % hits.length;
    },
    advance(seconds: number, spray: InstancedMesh | null) {
      let count = 0;
      let active = false;
      for (const hit of hits) {
        if (hit.z >= IMPACT_SECONDS) continue;
        hit.z = Math.min(IMPACT_SECONDS, hit.z + seconds);
        if (hit.z >= IMPACT_SECONDS) continue;
        active = true;
        const age = hit.z;
        if (!spray || age < 0 || age > 0.6) continue;
        for (const drop of drops) {
          const height = age * (drop.up - 4.905 * age);
          if (height <= 0) continue;
          const radius = 0.022 - age * 0.023;
          transform.makeScale(radius, radius * (1 + Math.abs(drop.up - age * 9.81) * 0.62), radius);
          transform.setPosition(hit.x + age * drop.x, height, hit.y + age * drop.z);
          spray.setMatrixAt(count++, transform);
        }
      }
      if (spray) {
        spray.visible = count > 0;
        spray.count = count;
        if (count) spray.instanceMatrix.needsUpdate = true;
      }
      return active;
    },
  };
}
