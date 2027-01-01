import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { create } from "@react-three/test-renderer";
import { Box3, Raycaster, Vector3 } from "three";
import { withModules } from "./test-server.mjs";
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
await withModules(async (load) => {
  const furnishing = await load("/packages/catalog/src/furnishing/index.ts");
  const device = await load("/packages/catalog/src/device/index.ts");
  const { SceneStyleContext } = await load("/packages/engine/src/scene-style.ts");
  test("chair upholstery takes the chosen colour independently of the oak frame and scene style", async () => {
    const chair = furnishing.stableFurnishingRegistry["oak-dining-chair"];
    const view = (style, color) =>
      createElement(
        SceneStyleContext.Provider,
        { value: style },
        createElement(chair.component, { size: chair.defaultSize, color }),
      );
    const renderer = await create(view("default", "#77484d"));
    try {
      const byFinish = (key) =>
        renderer.scene.findAll((node) => node.instance?.material?.userData.cabaneFinish === key)[0]
          .instance;
      const seat = byFinish("linen");
      const timber = byFinish("oak-horizontal");
      assert.equal(seat.material.color.getHexString(), "77484d");
      const timberTint = timber.material.color.getHexString();
      assert.equal(seat.material.defines.CABANE_LINEN, 1);
      assert.equal(timber.material.defines.CABANE_OAK_HORIZONTAL, 1);
      assert.equal(seat.material.map, null);
      assert.equal(timber.material.map, null);
      await renderer.update(view("default", "#b2c4cd"));
      assert.equal(byFinish("linen").material.color.getHexString(), "b2c4cd");
      assert.equal(byFinish("oak-horizontal").material.color.getHexString(), timberTint);
      assert.equal(byFinish("linen").geometry, seat.geometry);
      await renderer.update(view("sims", "#b2c4cd"));
      assert.equal(byFinish("linen").material.defines.CABANE_LINEN, undefined);
      assert.equal(byFinish("oak-horizontal").material.defines.CABANE_OAK_HORIZONTAL, undefined);
    } finally {
      await renderer.unmount();
    }
  });

  test("rug pile and chair velvet keep the chosen tint without per-item maps", async () => {
    for (const [model, finish] of [
      ["tufted-diamond-rug", "wool"],
      ["upholstered-armchair", "velvet"],
    ]) {
      const { component, defaultSize } = furnishing.stableFurnishingRegistry[model];
      const view = (style) =>
        createElement(
          SceneStyleContext.Provider,
          { value: style },
          createElement(component, { size: defaultSize, color: "#7a5550" }),
        );
      const renderer = await create(view("default"));
      try {
        const material = () =>
          renderer.scene.findAll(
            (node) => node.instance?.material?.userData.cabaneFinish === finish,
          )[0].instance.material;
        const define = "CABANE_" + finish.toUpperCase();
        assert.equal(material().color.getHexString(), "7a5550");
        assert.equal(material().defines[define], 1);
        assert.equal(material().map, null);
        await renderer.update(view("sims"));
        assert.equal(material().defines[define], undefined);
      } finally {
        await renderer.unmount();
      }
    }
  });

  test("book rows share geometry within a canvas until its last row unmounts", async () => {
    const BookRow = furnishing.stableFurnishingRegistry["book-row"].component;
    const rows = (count) =>
      createElement(
        "group",
        null,
        Array.from({ length: count }, (_, key) => createElement(BookRow, { key })),
      );
    const editor = await create(rows(2));
    const preview = await create(rows(1));
    try {
      const bindings = (renderer) =>
        renderer.scene
          .findAllByProps({ name: "book-row" })
          .map((row) => row.instance.children.map((mesh) => mesh.geometry));
      const [first, second] = bindings(editor);
      const [other] = bindings(preview);
      assert.ok(first.length > 0);
      assert.equal(other.length, first.length);
      const disposed = [];
      for (const [i, geometry] of first.entries()) {
        assert.equal(second[i], geometry);
        assert.notEqual(other[i], geometry);
        for (const item of [geometry, other[i]])
          item.addEventListener("dispose", () => disposed.push(item.uuid));
      }
      const ids = (geometries) => geometries.map((g) => g.uuid).sort();
      await editor.update(rows(1));
      assert.deepEqual(disposed, []);
      await editor.update(rows(0));
      assert.deepEqual(disposed.sort(), ids(first));
      await preview.update(rows(0));
      assert.deepEqual(disposed.sort(), ids([...first, ...other]));
    } finally {
      await editor.unmount();
      await preview.unmount();
    }
  });

  test("the wishbone chair rail presents its top face to a viewer above it", async () => {
    const definition = furnishing.stableFurnishingRegistry["dining-set"];
    const renderer = await create(
      createElement(definition.component, { size: definition.defaultSize }),
    );
    try {
      const rail = renderer.scene.instance.getObjectByName("continuous-bentwood-back-and-arms");
      rail.updateWorldMatrix(true, false);
      rail.geometry.computeBoundingBox();
      const bounds = rail.geometry.boundingBox;
      const origin = rail.localToWorld(new Vector3(0, bounds.max.y + 0.1, bounds.min.z + 0.018));
      const [hit] = new Raycaster(origin, new Vector3(0, -1, 0)).intersectObject(rail, false);
      // Reversed winding leaves the opening visible through to the underside.
      assert.ok(hit && Math.abs(hit.distance - 0.1) < 0.001);
    } finally {
      await renderer.unmount();
    }
  });

  test("living-room case has six doors and genuinely open arched fronts", async () => {
    let renderer = await create(
      createElement(furnishing.stableFurnishingRegistry["six-door-oak-sideboard"].component),
    );
    assert.equal(renderer.scene.findAllByProps({ name: "oak-sideboard-door" }).length, 6);
    await renderer.unmount();
    renderer = await create(
      createElement(furnishing.stableFurnishingRegistry["double-arched-bookcase"].component),
    );
    const frame = renderer.scene.findByProps({ name: "double-arched-case" }).instance;
    frame.updateMatrixWorld(true);
    for (const x of [-0.245, 0.245])
      assert.equal(
        new Raycaster(new Vector3(x, 1.5, 1), new Vector3(0, 0, -1)).intersectObject(frame).length,
        0,
      );
    assert.ok(
      new Raycaster(new Vector3(0, 1.5, 1), new Vector3(0, 0, -1)).intersectObject(frame).length >
        0,
    );
    await renderer.unmount();
  });
  test("tapered wall shade stays within its envelope and has an open top", async () => {
    const definition = furnishing.stableFurnishingRegistry["white-tapered-wall-sconce"];
    const renderer = await create(createElement(definition.component));
    renderer.scene.instance.updateMatrixWorld(true);
    const box = new Box3().setFromObject(renderer.scene.instance);
    box
      .getSize(new Vector3())
      .toArray()
      .forEach((v, i) => assert.ok(Math.abs(v - definition.defaultSize[i]) < 0.001));
    const hits = new Raycaster(new Vector3(0, 0.4, 0), new Vector3(0, -1, 0)).intersectObject(
      renderer.scene.instance,
      true,
    );
    assert.ok(hits.length > 0);
    assert.ok(
      hits.every((hit) => hit.point.y < 0.17),
      "top must remain genuinely open",
    );
    await renderer.unmount();
  });
  test("six lamp spokes meet the hub and globe interiors", async () => {
    const renderer = await create(
      createElement(furnishing.stableFurnishingRegistry["six-globe-ceiling-lamp"].component),
    );
    renderer.scene.instance.updateMatrixWorld(true);
    const arms = renderer.scene.findAllByProps({ name: "ceiling-lamp-arm" });
    const globes = renderer.scene.findAllByProps({ name: "ceiling-lamp-globe" });
    assert.equal(arms.length, 6);
    assert.equal(globes.length, 6);
    for (const arm of arms) {
      const half = arm.instance.geometry.parameters.height / 2;
      const ends = [new Vector3(0, -half, 0), new Vector3(0, half, 0)].map((v) =>
        arm.instance.localToWorld(v),
      );
      assert.ok(ends.some((v) => v.distanceTo(new Vector3(0, 0.18, 0)) < 1e-6));
      assert.ok(
        ends.some((v) =>
          globes.some((g) => v.distanceTo(g.instance.getWorldPosition(new Vector3())) < 0.1),
        ),
      );
    }
    await renderer.unmount();
  });
  test("compact media television keeps wall contact and bounds in every connection state", async () => {
    const definition = device.stableDeviceRegistry["compact-wall-television"];
    assert.deepEqual(definition.supportedDomains, ["media_player", "switch"]);
    for (const visualState of [
      "connected-active",
      "connected-inactive",
      "disconnected",
      "unavailable",
    ]) {
      const renderer = await create(
        createElement(definition.component, {
          visualState,
          reducedMotion: true,
          walkMode: false,
          onInteract() {},
        }),
      );
      const box = new Box3().setFromObject(renderer.scene.instance);
      box
        .getSize(new Vector3())
        .toArray()
        .forEach((v, i) => assert.ok(Math.abs(v - definition.defaultSize[i]) < 0.001));
      assert.ok(Math.abs(box.min.z) < 0.001);
      assert.ok(Math.abs(box.min.y) < 0.001);
      await renderer.unmount();
    }
  });
});
