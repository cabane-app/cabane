import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { create } from "@react-three/test-renderer";
import { BoxGeometry, MeshStandardMaterial } from "three";
import { withModules } from "./test-server.mjs";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

await withModules(async (load) => {
  const { PlantInstances } = await load("/packages/engine/src/landscapes/PlantInstances.tsx");

  test("changing foliage quality keeps plant transforms and colors at a stationary camera", async () => {
    const plants = [{ x: 1.5, z: -2, angle: 0.4, size: 2, width: 0.8, tone: 0.6 }];
    const planet = {
      cx: 0,
      cz: 0,
      centerDepth: 50,
      point(x, z, position, normal) {
        position.set(x, 0, z);
        normal.set(0, 1, 0);
      },
    };
    const near = new BoxGeometry(1, 1, 1, 2, 2, 2);
    const mid = new BoxGeometry();
    const full = new MeshStandardMaterial();
    const low = new MeshStandardMaterial();
    const view = (geometry, material) =>
      createElement(PlantInstances, { name: "trees", plants, planet, geometry, material });
    const renderer = await create(view(near, full));
    const instances = async () => {
      await renderer.advanceFrames(1, 1 / 60);
      const batch = renderer.scene.findByProps({ name: "trees" }).instance;
      assert.equal(batch.visible, true);
      assert.equal(batch.count, plants.length);
      assert.ok(batch.instanceColor, "the current mesh must have per-plant colors");
      return {
        matrix: batch.instanceMatrix.array.slice(),
        color: batch.instanceColor.array.slice(),
      };
    };
    try {
      const expected = await instances();
      assert.equal(expected.matrix[12], plants[0].x);
      await renderer.update(view(mid, low));
      assert.deepEqual(await instances(), expected);
      await renderer.update(view(mid, full));
      assert.deepEqual(await instances(), expected);
      await renderer.update(view(near, full));
      assert.deepEqual(await instances(), expected);
    } finally {
      await renderer.unmount();
      for (const resource of [near, mid, full, low]) resource.dispose();
    }
  });
});
