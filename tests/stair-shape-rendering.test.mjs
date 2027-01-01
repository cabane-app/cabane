import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { act, create } from "@react-three/test-renderer";
import { Vector3, Raycaster, Texture, TextureLoader } from "three";
import { withModules } from "./test-server.mjs";
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
await withModules(async (load) => {
  const { StairPlan } = await load("/packages/engine/src/stairs/models/StairPlan.tsx");
  const { StairPolygonSurface } = await load(
    "/packages/engine/src/stairs/models/StairPolygonSurface.tsx",
  );
  const { MasonryStairTreads } = await load(
    "/packages/engine/src/stairs/models/MasonryStairTreads.tsx",
  );
  const { deriveStairFlight } = await load("/packages/engine/src/stairs/flight-geometry.ts");
  const { makeStairProject } = await load("/tests/fixtures/multiple-floors.ts");
  const { CabaneDomProvider } = await load("/packages/engine/src/CabaneDom.tsx");
  const { EditableStair } = await load("/apps/web/src/editor-floors/EditableStair.tsx");

  test("a tread enables the texture shader when its finish loads after the first draw", async (t) => {
    const renderer = await create(createElement("group"));
    const previousDocument = globalThis.document;
    const previousImage = globalThis.Image;
    globalThis.document ??= {};
    globalThis.Image ??= class {};
    let complete;
    const scan = new Texture({ width: 768, height: 768 });
    t.mock.method(TextureLoader.prototype, "load", (_url, ready) => {
      complete = () => ready(scan);
      return scan;
    });
    try {
      await renderer.update(
        createElement(StairPolygonSurface, {
          polygon: [
            [0, 0],
            [1.2, 0],
            [1.2, 0.3],
            [0, 0.3],
          ],
          elevation: 0.2,
        }),
      );
      const mesh = renderer.scene.findByType("Mesh").instance;
      const original = mesh.material,
        version = original.version;
      assert.equal(original.map, null);
      await act(async () => complete());
      assert.equal(mesh.material.map, scan);
      assert.ok(
        mesh.material !== original || mesh.material.version > version,
        "changing USE_MAP must invalidate the original program",
      );
    } finally {
      await renderer.unmount();
      if (previousDocument === undefined) delete globalThis.document;
      else globalThis.document = previousDocument;
      if (previousImage === undefined) delete globalThis.Image;
      else globalThis.Image = previousImage;
    }
  });

  test("closed stairs shade both faces of a riser joint and only the occupied half of a return landing", async () => {
    const treads = [
      {
        polygon: [
          [0, 0],
          [2, 0],
          [2, 1],
          [0, 1],
        ],
        elevation: 0.2,
      },
      {
        polygon: [
          [1, -0.3],
          [2, -0.3],
          [2, 0],
          [1, 0],
        ],
        elevation: 0.4,
      },
    ];
    for (const style of ["stone", "concrete"]) {
      const renderer = await create(
        createElement(MasonryStairTreads, { flight: { style, treads } }),
      );
      try {
        const scene = renderer.scene.instance;
        scene.updateMatrixWorld(true);
        const sample = (origin, direction) => {
          const [hit] = new Raycaster(
            new Vector3(...origin),
            new Vector3(...direction),
          ).intersectObject(scene, true);
          const { aoMap } = hit.object.material;
          assert.equal(aoMap.channel, 1);
          const { data, width, height } = aoMap.image;
          const pixel = (uv, size) => Math.min(size - 1, Math.max(0, Math.floor(uv * size)));
          return data[pixel(hit.uv1.y, height) * width + pixel(hit.uv1.x, width)];
        };
        assert.ok(sample([1.5, 1, 0.005], [0, -1, 0]) < 200, "horizontal tread against riser");
        assert.ok(sample([1.5, 0.205, 0.4], [0, 0, -1]) < 200, "vertical riser at the tread");
        assert.equal(sample([1.5, 1, 0.13], [0, -1, 0]), 255, "tread beyond contact");
        assert.equal(sample([1.5, 0.3, 0.4], [0, 0, -1]), 255, "riser above contact");
        assert.equal(sample([0.4, 1, 0.005], [0, -1, 0]), 255, "exposed landing edge");
        assert.equal(sample([2.4, 0.205, -0.015], [-1, 0, 0]), 255, "exposed side face");
      } finally {
        await renderer.unmount();
      }
    }
  });

  test("a stair whose landings become level stays selectable and can be moved to a valid height", async () => {
    const building = makeStairProject();
    const stair = {
      id: "terrace-stair",
      at: [4, -1],
      rotationYRadians: 0,
      runMeters: 0.5,
      widthMeters: 1,
      terrain: { floorId: "ground", end: "upper", surfaces: true },
    };
    building.stairs = [stair];
    assert.equal(deriveStairFlight(building, stair), null);
    let selections = 0;
    const commits = [];
    const renderer = await create(
      createElement(
        CabaneDomProvider,
        { environment: { eventTarget: new EventTarget() } },
        createElement(EditableStair, {
          building,
          stair,
          activeFloorId: "ground",
          enabled: true,
          selected: false,
          onSelect: () => selections++,
          onCommit: (value) => commits.push(value),
          onDraggingChange() {},
          onGoToFloor() {},
          onDelete() {},
        }),
      ),
    );
    const pointer = (z, clientY) => ({
      button: 0,
      pointerId: 1,
      stopPropagation() {},
      nativeEvent: { clientX: 10, clientY },
      ray: new Raycaster(new Vector3(4, 10, z), new Vector3(0, -1, 0)).ray,
      target: { setPointerCapture() {}, releasePointerCapture() {}, hasPointerCapture: () => true },
    });
    try {
      const target = renderer.scene.findByProps({ name: "stair-plan-hit-terrace-stair" });
      const canvas = renderer.scene.instance.__r3f.root.getState().gl.domElement;
      canvas.getBoundingClientRect = () => ({ left: 0, top: 0, right: 100, bottom: 100 });
      await renderer.fireEvent(target, "pointerDown", pointer(-1, 10));
      assert.equal(selections, 1);
      await renderer.fireEvent(target, "pointerMove", pointer(-2, 20));
      await renderer.fireEvent(target, "pointerUp", pointer(-2, 20));
      assert.deepEqual(commits, []);
      await renderer.fireEvent(target, "pointerDown", pointer(-1, 10));
      await renderer.fireEvent(target, "pointerMove", pointer(-0.25, 20));
      await renderer.fireEvent(target, "pointerUp", pointer(-0.25, 20));
      assert.equal(commits.length, 1);
      assert.ok(deriveStairFlight(building, commits[0]));
    } finally {
      await renderer.unmount();
    }
  });

  test("plan hit geometry follows a spiral circle and an L footprint rather than a straight rectangle", async () => {
    const project = makeStairProject(),
      base = {
        id: "shape",
        lowerFloorId: "ground",
        upperFloorId: "first",
        at: [3, 2],
        rotationYRadians: 0,
      };
    for (const [stair, inside, outside] of [
      [
        {
          ...base,
          shape: "spiral",
          diameterMeters: 2,
          totalTurnDegrees: 270,
          direction: "clockwise",
        },
        [3, 2],
        [3.9, 2.9],
      ],
      [
        {
          ...base,
          shape: "l-shaped",
          widthMeters: 1,
          lowerRunMeters: 2,
          upperRunMeters: 2,
          turn: "right",
        },
        [5, 4.5],
        [5, 2.5],
      ],
    ]) {
      const f = deriveStairFlight(project, stair),
        renderer = await create(createElement(StairPlan, { flight: f, onSelect() {} }));
      try {
        const hit = renderer.scene.findByProps({ name: "stair-plan-hit-shape" }).instance;
        assert.ok(hit.material.isMeshToonMaterial && !hit.material.map && !hit.material.toneMapped);
        hit.updateWorldMatrix(true, false);
        const ray = (p) =>
          new Raycaster(new Vector3(p[0], 10, p[1]), new Vector3(0, -1, 0)).intersectObject(hit);
        assert.ok(ray(inside).length > 0);
        assert.equal(ray(outside).length, 0);
      } finally {
        await renderer.unmount();
      }
    }
  });
});
await withModules(async (load) => {
  const { StraightStairModel } = await load(
    "/packages/engine/src/stairs/models/StraightStairModel.tsx",
  );
  const { stairStructureVolumes } = await load("/packages/engine/src/stairs/stair-clearance.ts");
  const { ShapedStairGuards } = await load(
    "/packages/engine/src/stairs/models/ShapedStairGuards.tsx",
  );
  const { deriveStairFlight } = await load("/packages/engine/src/stairs/flight-geometry.ts");
  const { makeStairProject } = await load("/tests/fixtures/multiple-floors.ts");
  const { Matrix4 } = await import("three");
  const { FloorContactBake } = await load(
    "/packages/engine/src/item-contacts/floor-contact-bake.ts",
  );
  const { bakeAmbientVolume } = await load("/packages/engine/src/item-contacts/ambient-volume.ts");

  test("Walk bakes the treads into the lower storey's light volume at their actual elevation", async () => {
    const project = makeStairProject();
    const flight = deriveStairFlight(project, project.stairs[0]);
    const renderer = await create(
      createElement(
        "group",
        { position: [0, 3, 0] },
        createElement("group", { name: "floor" }),
        createElement(StraightStairModel, { flight, showUpperGuard: false }),
      ),
    );
    try {
      const scene = renderer.scene.instance;
      const bake = new FloorContactBake(scene.getObjectByName("floor"));
      assert.equal([...bake.occluders(scene, "first", project.stairs)].length, 0);
      const field = {
        map: { image: { width: 64, height: 64 } },
        height: 2.8,
        scale: new Vector3(1 / 8, 1 / 8, 1 / 2.8),
        lower: new Vector3(),
      };
      const job = bakeAmbientVolume(bake.occluders(scene, "ground", project.stairs), field);
      let step;
      do {
        step = job.next();
      } while (!step.done);
      const { width, height, data } = step.value.image;
      const at = (x, level) => data[(level * height + 27) * width + x * 16];
      assert.ok(at(4, 0) > 160, "the first tread shades the floor beneath");
      assert.equal(at(4, 5), 0, "the space above the tread stays clear");
      assert.equal(at(2, 0), 0, "the walkway beside the stairs stays clear");
      step.value.dispose();
    } finally {
      await renderer.unmount();
    }
  });

  test("shaped grips stay upright and metal fittings share one instance batch on each route", async () => {
    const project = makeStairProject();
    for (const shape of ["straight", "l-shaped", "u-shaped", "spiral"]) {
      const flight = deriveStairFlight(project, {
        ...project.stairs[0],
        shape,
        rotationYRadians: 0.6,
        lowerRunMeters: 2,
        upperRunMeters: 2,
        turn: "left",
        diameterMeters: 2.5,
        direction: "clockwise",
        totalTurnDegrees: 270,
      });
      const renderer = await create(
        createElement(ShapedStairGuards, { flight, coordinates: project.coordinates }),
      );
      try {
        const scene = renderer.scene.instance;
        const grip = scene.getObjectByName("stair-grip");
        const posts = scene.getObjectByName("stair-post");
        assert.ok(grip.isInstancedMesh && posts.isInstancedMesh);
        assert.equal(renderer.scene.findAll((n) => n.instance.isMesh).length, 2);
        for (const mesh of [grip, posts]) {
          assert.ok(mesh.geometry.attributes.position.count <= 3 * 64);
          assert.ok(mesh.geometry.attributes.color.count);
          for (const attribute of Object.values(mesh.geometry.attributes))
            assert.ok(attribute.array.every(Number.isFinite));
        }
        const frame = new Matrix4();
        for (let i = 0; i < grip.count; i++) {
          grip.getMatrixAt(i, frame);
          assert.ok(new Vector3(0, 1, 0).transformDirection(frame).y > 0);
          assert.ok(Math.abs(new Vector3(1, 0, 0).transformDirection(frame).y) < 1e-5);
        }
      } finally {
        await renderer.unmount();
      }
    }
  });

  test("a single open-flight mesh preserves each tread and its overlap in plan and 3D", async () => {
    const project = makeStairProject();
    const flight = deriveStairFlight(project, {
      ...project.stairs[0],
      rotationYRadians: 0.34,
      railings: "none",
    });
    for (const plan of [false, true]) {
      const renderer = await create(
        createElement(StraightStairModel, { flight, plan, showUpperGuard: false }),
      );
      try {
        const treads = renderer.scene.findByProps({ name: "stair-open-treads" }).instance;
        assert.ok(
          plan ? treads.material.isMeshToonMaterial : treads.material.isMeshStandardMaterial,
        );
        treads.updateWorldMatrix(true, false);
        const hitAt = (distance) => {
          const origin = new Vector3(
            flight.startWorld[0] + distance * flight.forward[0],
            10,
            flight.startWorld[1] + distance * flight.forward[1],
          );
          return new Raycaster(origin, new Vector3(0, -1, 0)).intersectObject(treads)[0];
        };
        const run = flight.runMeters / flight.stepCount;
        for (let i = 0; i < flight.stepCount; i++) {
          const top = flight.riseMeters * ((i + 1) / flight.stepCount);
          const expected = plan ? top * 0.001 : flight.baseElevationMeters + top;
          for (const point of [(i + 0.5) * run, i * run - 0.003]) {
            assert.ok(Math.abs(hitAt(point).point.y - expected) < 1e-6);
          }
        }
        assert.equal(hitAt(-0.006), undefined);
        assert.equal(hitAt(flight.runMeters + 0.006), undefined);
      } finally {
        await renderer.unmount();
      }
    }
  });

  test("Concrete and Stone close the stair base without changing the route or legacy open treads", async () => {
    const project = makeStairProject();
    const open = deriveStairFlight(project, project.stairs[0]);
    assert.ok(stairStructureVolumes(open).at(-1).bottom > 2);
    for (const style of ["concrete", "stone"]) {
      const flight = deriveStairFlight(project, { ...project.stairs[0], style, railings: "none" });
      assert.deepEqual(flight.path, open.path);
      assert.ok(stairStructureVolumes(flight).every((volume) => volume.bottom === -0.06));
      const renderer = await create(
        createElement(StraightStairModel, { flight, showUpperGuard: false }),
      );
      try {
        const last = renderer.scene.findByProps({
          name: `stair-masonry-tread-${flight.stepCount - 1}`,
        }).instance;
        last.updateWorldMatrix(true, true);
        const hits = new Raycaster(new Vector3(4, 1, 6.9), new Vector3(0, 0, -1)).intersectObject(
          last,
          true,
        );
        assert.ok(hits.length > 0, `${style}: solid riser blocks the space below the tread`);
        last.traverse((object) => {
          const positions = object.geometry?.getAttribute("position");
          if (positions) assert.ok([...positions.array].every(Number.isFinite));
        });
      } finally {
        await renderer.unmount();
      }
    }
  });
  test("L-shaped rails protect the lower flight and stay level over its landing", async () => {
    const project = makeStairProject();
    const f = deriveStairFlight(project, {
      id: "l",
      shape: "l-shaped",
      lowerFloorId: "ground",
      upperFloorId: "first",
      at: [3, 2],
      rotationYRadians: 0,
      widthMeters: 1,
      lowerRunMeters: 2,
      upperRunMeters: 2,
      turn: "right",
    });
    const renderer = await create(
      createElement(ShapedStairGuards, { flight: f, coordinates: project.coordinates }),
    );
    try {
      const rails = renderer.scene
        .findAll((n) => n.instance.isInstancedMesh)
        .flatMap((n) => {
          const segments = [];
          for (let i = 0; i < n.instance.count; i++) {
            const matrix = new Matrix4();
            n.instance.getMatrixAt(i, matrix);
            segments.push([
              new Vector3(0, 0, -0.5).applyMatrix4(matrix),
              new Vector3(0, 0, 0.5).applyMatrix4(matrix),
            ]);
          }
          return segments;
        });
      const lower = rails.filter(
        ([a, b]) =>
          Math.abs(a.x - 2.5) < 0.001 &&
          Math.abs(b.x - 2.5) < 0.001 &&
          a.z < 3.9 &&
          b.z < 4.01 &&
          Math.abs(a.z - b.z) > 0.01,
      );
      assert.ok(lower.length > 0, "lower side rails must exist");
      const landing = rails.filter(
        ([a, b]) =>
          Math.abs(a.x - 2.5) < 0.001 &&
          Math.abs(b.x - 2.5) < 0.001 &&
          a.z >= 4 - 1e-6 &&
          b.z >= 4 - 1e-6 &&
          Math.abs(a.z - b.z) > 0.01,
      );
      assert.ok(landing.length > 0, "landing must have a horizontal side rail");
      for (const [a, b] of landing) {
        assert.ok(Math.abs(a.y - 2.35) < 0.001);
        assert.ok(Math.abs(b.y - 2.35) < 0.001);
      }
    } finally {
      await renderer.unmount();
    }
  });
});
