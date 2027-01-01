import assert from "node:assert/strict";
import test from "node:test";
import {
  BoxGeometry,
  Group,
  Mesh,
  MeshToonMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Vector3,
} from "three";
import { withModules } from "./test-server.mjs";

await withModules(async (load) => {
  const { bakeWindowLight } = await load("/packages/engine/src/window-light.ts");
  const { bakeAmbientVolume } = await load("/packages/engine/src/item-contacts/ambient-volume.ts");
  const { contactReceiverGroup } = await load(
    "/packages/engine/src/item-contacts/contact-sources.ts",
  );
  const { frameMirror } = await load("/packages/engine/src/planar-mirror.ts");
  const { deriveSolarLighting } = await load("/packages/engine/src/lighting.ts");
  const { toonBatchKey } = await load(
    "/packages/engine/src/scene-batching/toon-batch-compatibility.ts",
  );
  const floor = {
    coordinates: { origin: [1, 2], metersPerPlanUnit: 0.5 },
    defaultCeilingHeightMeters: 2.8,
    footprint: [
      [1, 2],
      [13, 2],
      [13, 10],
      [1, 10],
    ],
    walls: [
      { id: "front", classification: "exterior", from: [1, 2], to: [13, 2], thicknessMeters: 0.15 },
      { id: "inner", classification: "interior", from: [1, 6], to: [13, 6], thicknessMeters: 0.1 },
    ],
    openings: [
      {
        wallId: "front",
        kind: "window",
        offsetFromWallStartPlanUnits: 4,
        widthPlanUnits: 4,
        sillHeightMeters: 0.75,
        openingHeightMeters: 1.4,
      },
    ],
  };
  function sample(field, texture, x, y, z, channel = 0) {
    const { width, height, depth, data } = texture.image;
    const u = Math.floor((x - field.lower.x) * field.scale.x * width);
    const v = Math.floor((z - field.lower.y) * field.scale.y * height);
    const level = Math.floor((y * depth) / field.height);
    const channels = data.length / (width * height * depth);
    return data[((level * height + v) * width + u) * channels + channel];
  }
  test("the scaled Walk floor admits daylight through a passage but stops it at a solid partition", () => {
    const front = new Vector3(3, 1, 1),
      back = new Vector3(3, 1, 3);
    const closed = bakeWindowLight(floor, 3);
    const open = bakeWindowLight(
      {
        ...floor,
        openings: [
          ...floor.openings,
          { wallId: "inner", kind: "passage", offsetFromWallStartPlanUnits: 5, widthPlanUnits: 2 },
        ],
      },
      3,
    );
    assert.equal(closed.visible(front, back), false);
    assert.equal(open.visible(front, back), true);
    assert.equal(closed.elevation, 3);
    assert.equal(sample(closed, closed.map, 3, 1, 3, 3), 16);
    assert.ok(sample(open, open.map, 3, 1, 3, 3) > 16);
    assert.ok(sample(open, open.map, 3, 1, 1, 2) < 128);
    assert.ok(sample(open, open.map, 3, 1, 1, 3) > sample(open, open.map, 3, 1, 3, 3));
    closed.map.dispose();
    open.map.dispose();
  });
  test("the passage head shades the ceiling while the wall below stays open to the window", () => {
    const field = bakeWindowLight(
      {
        ...floor,
        openings: [
          ...floor.openings,
          {
            wallId: "inner",
            kind: "passage",
            offsetFromWallStartPlanUnits: 4,
            widthPlanUnits: 4,
            sillHeightMeters: 0,
            openingHeightMeters: 2,
          },
        ],
      },
      0,
    );
    assert.ok(sample(field, field.map, 3, 1.4, 2.4, 3) > 16);
    assert.equal(sample(field, field.map, 3, 2.65, 2.4, 3), 16);
    assert.ok(sample(field, field.map, 3, 2.65, 1.6, 3) > 16);
    field.map.dispose();
  });

  test("only a glazed gable admits light above a windowless wall under a pitched ceiling", () => {
    const light = (fill) =>
      bakeWindowLight(
        {
          ...floor,
          walls: [{ ...floor.walls[0], gable: { fill } }, floor.walls[1]],
          openings: [],
          ceilings: [
            {
              kind: "sloped",
              planes: [
                {
                  boundary: floor.footprint,
                  lowEdge: [
                    [1, 2],
                    [1, 10],
                  ],
                  highEdge: [
                    [13, 2],
                    [13, 10],
                  ],
                  lowHeightMeters: 2.8,
                  highHeightMeters: 5.5,
                },
              ],
            },
          ],
        },
        0,
      );
    const glazed = light("glass"),
      closed = light("solid");
    assert.equal(sample(closed, closed.map, 4, 1, 1, 3), 16);
    assert.ok(sample(glazed, glazed.map, 4, 1, 1, 3) > 16);
    assert.ok(sample(glazed, glazed.map, 4, 1, 1, 1) > 128);
    assert.equal(sample(glazed, glazed.map, 4, 1, 3, 3), 16);
    glazed.map.dispose();
    closed.map.dispose();
  });

  test("a virtual room boundary transmits sky light and probes cover the vaulted ceiling", () => {
    const field = bakeWindowLight(
      {
        ...floor,
        walls: [floor.walls[0], { ...floor.walls[1], virtual: true }],
        ceilings: [{ kind: "sloped", planes: [{ highHeightMeters: 7.25 }] }],
      },
      0,
    );
    assert.ok(field.visible(new Vector3(3, 1, 1), new Vector3(3, 1, 3)));
    assert.ok(sample(field, field.map, 3, 1, 3, 3) > 16);
    assert.ok((7.25 - field.lower.z) * field.scale.z < 1);
    assert.equal(field.height, floor.defaultCeilingHeightMeters);
    assert.ok(field.map.image.depth <= 10);
    field.map.dispose();
  });
  test("a raised opaque surface softens indirect light underneath without shading the top or baking glass", () => {
    const root = new Group();
    const surface = new Mesh(new BoxGeometry(1.6, 0.04, 1.3), new MeshToonMaterial());
    surface.position.set(3, 0.8, 1);
    root.add(surface);
    const field = bakeWindowLight(floor, 0);
    const bake = () => {
      const job = bakeAmbientVolume([contactReceiverGroup(root, surface, true)], field);
      let next;
      do {
        next = job.next();
      } while (!next.done);
      return next.value;
    };
    const map = bake();
    const center = sample(field, map, 3, 0.08, 1);
    assert.ok(center > 20 && center < 220);
    assert.ok(sample(field, map, 3.8, 0.08, 1) < center);
    assert.equal(sample(field, map, 3, 1, 1), 0);
    surface.material.transparent = true;
    const clear = bake();
    assert.equal(sample(field, clear, 3, 0.08, 1), 0);
    clear.dispose();
    map.dispose();
    field.map.dispose();
    surface.geometry.dispose();
    surface.material.dispose();
  });
  test("a reflected eye stays aligned to the physical glass, clips its backing and is excluded from static batches", () => {
    const face = new Mesh(new PlaneGeometry(0.5, 1), new MeshToonMaterial());
    face.position.set(2, 1.6, -1);
    face.rotation.y = Math.PI / 2;
    face.updateMatrixWorld();
    face.material.userData.cabaneFinish = "mirror";
    assert.equal(toonBatchKey(face), null);
    const camera = new PerspectiveCamera();
    assert.ok(frameMirror(camera, face, new Vector3(3, 1.8, -0.4)));
    assert.ok(camera.position.distanceTo(new Vector3(1, 1.8, -0.4)) < 1e-6);
    const c = face.position.clone().project(camera);
    assert.ok(Math.abs(c.x) + Math.abs(c.y) < 1e-6 && c.z < -1);
    assert.ok(new Vector3(2.1, 1.6, -1).project(camera).z > -1);
    assert.equal(frameMirror(camera, face, new Vector3(1, 1.8, -0.4)), false);
    face.geometry.dispose();
    face.material.dispose();
  });
  test("Walk's preview key preserves live solar angles, night and Sims", () => {
    const sun = { state: "above_horizon", attributes: { azimuth: 136, elevation: 34 } };
    for (const [mode, style] of [
      ["live", "default"],
      ["night", "default"],
      ["day", "sims"],
    ]) {
      const state = (walk) => deriveSolarLighting(sun, mode, 12, true, style, walk);
      if (mode === "night") assert.equal(state(true).sunIntensity, 0);
      else assert.deepEqual(state(true), state(false));
    }
  });
});
