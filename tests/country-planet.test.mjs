import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { withModules } from "./test-server.mjs";

await withModules(async (load) => {
  const { countryPlanet, planetGeometry } = await load(
    "/packages/engine/src/landscapes/country-planet.ts",
  );
  const { riverCourse, axleHeight, strikeX } = await load(
    "/packages/engine/src/landscapes/river-course.ts",
  );
  const lot = { centerX: 14, centerZ: -8, width: 51, depth: 17 };
  const plot = { plantingLot: lot, surveyX: 8, surveyZ: 25 };
  const grade = (x, z) => 0.021 * x - 0.014 * z;
  const world = countryPlanet(plot, grade);
  const { meadowEdge } = await load("/packages/engine/src/landscapes/meadow.ts");
  const { gardenRandom } = await load("/packages/engine/src/landscapes/garden-layout.ts");
  const { windowBorders } = await load("/packages/engine/src/landscapes/window-borders.ts");

  test("short meadow roots stay in the measured clear margins of an off-centre garden", () => {
    const margins = { top: 0, bottom: 1.75, left: 2, right: 0 };
    const site = { ...plot, plantingLot: { ...lot, margins } };
    const roots = () => meadowEdge(site, world, gardenRandom(98412));
    const { flowers, grasses } = roots();
    assert.deepEqual(grasses, roots().grasses);
    assert.ok(flowers.length && grasses.length < 19000);
    let lawnCount = 0;
    for (const p of [...flowers, ...grasses]) {
      const x = p.x - world.cx + lot.width / 2,
        z = p.z - world.cz + lot.depth / 2;
      assert.ok(Number.isFinite(x + z) && p.size > 0);
      if (x < 0 || x > lot.width || z < 0 || z > lot.depth) continue;
      assert.ok(x < margins.left || z > lot.depth - margins.bottom);
      assert.ok(!flowers.includes(p));
      lawnCount++;
    }
    assert.ok(lawnCount > 0);
  });

  test("window borders respect scale, patios, entrances and apartment buildings", () => {
    const floor = {
      id: "base",
      coordinates: { origin: [10, 5], metersPerPlanUnit: 0.5 },
      footprint: [
        [10, 5],
        [30, 5],
        [30, 15],
        [10, 15],
      ],
      walls: [
        {
          id: "front",
          from: [10, 5],
          to: [30, 5],
          thicknessMeters: 0.2,
          classification: "exterior",
        },
      ],
      openings: [
        {
          kind: "window",
          wallId: "front",
          offsetFromWallStartPlanUnits: 4,
          widthPlanUnits: 8,
          sillHeightMeters: 0.75,
        },
        {
          kind: "door",
          wallId: "front",
          offsetFromWallStartPlanUnits: 12,
          widthPlanUnits: 2,
          sillHeightMeters: 0,
        },
      ],
    };
    const home = {
      home: {},
      floors: [floor],
      stairs: [],
      extensions: { deviceModels: {}, furnishingModels: {} },
      sceneItems: [],
    };
    const stale = {
      floorId: floor.id,
      kind: "device",
      modelId: "lamp",
      placement: { kind: "wall", wallId: "removed" },
    };
    assert.deepEqual(windowBorders({ ...home, sceneItems: [stale] }, { lamp: {} }), []);
    const clear = windowBorders(home, {});
    assert.ok(clear.length > 1);
    assert.ok(clear.every(({ x, z }) => x < 4.8 && z < -0.5 && z > -1));
    const patio = {
      polygon: [
        [10, 0],
        [30, 0],
        [30, 5],
        [10, 5],
      ],
    };
    for (const key of ["groundZones", "outdoorPlatforms", "pools"]) {
      assert.deepEqual(windowBorders({ ...home, floors: [{ ...floor, [key]: [patio] }] }, {}), []);
    }
    assert.deepEqual(windowBorders({ ...home, home: { apartmentFloor: 1 } }, {}), []);
  });
  test("curvature preserves authored grade through the corners of an off-centre parcel", () => {
    for (const dx of [-0.5, 0, 0.5])
      for (const dz of [-0.5, 0, 0.5]) {
        const x = world.cx + dx * lot.width,
          z = world.cz + dz * lot.depth;
        const p = new Vector3(),
          up = new Vector3();
        world.point(x, z, p, up, new Vector3());
        assert.ok(p.distanceTo(new Vector3(x, grade(x, z), z)) < 1e-8);
        assert.ok(up.distanceTo(new Vector3(0, 1, 0)) < 1e-8);
      }
  });
  test("the first grove remains visible from the parcel and the distant outline is round", () => {
    const planet = countryPlanet(plot, () => 0);
    const p = new Vector3(),
      up = new Vector3(),
      cover = new Vector3();
    planet.point(planet.cx + lot.width / 2 + 12, planet.cz, p, up, cover);
    assert.ok(p.y > -1.8 && p.y < 0, "near trees grow on a gentle descent");
    const equator = planet.distanceAt(Math.PI / 2);
    planet.point(planet.cx + equator, planet.cz, p, up, cover);
    assert.ok(Math.abs(p.y + planet.centerDepth) < 0.01);
    assert.ok(
      planet.centerDepth / planet.radius > 0.95,
      "home crown fits the spherical silhouette",
    );
  });
  test("the shoulder outside a parcel corner has a continuous slope in orbit", () => {
    const planet = countryPlanet(plot, () => 0);
    const x = planet.cx + lot.width / 2 + 21,
      z = planet.cz + lot.depth / 2 + 21;
    const p = new Vector3(),
      up = new Vector3(),
      cover = new Vector3();
    const height = (offset) => {
      planet.point(x + offset, z - offset, p, up, cover);
      return p.y;
    };
    const step = 0.005;
    const changeInSlope = (height(step) - 2 * height(0) + height(-step)) / step;
    assert.ok(Math.abs(changeInSlope) < 0.003);
  });
  test("the exterior is a closed outward-facing surface, including both poles", () => {
    const geometry = planetGeometry(world, 1);
    try {
      const index = geometry.getIndex().array,
        edges = new Map();
      for (let i = 0; i < index.length; i += 3)
        for (let side = 0; side < 3; side++) {
          const a = index[i + side],
            b = index[i + ((side + 1) % 3)];
          const key = Math.min(a, b) * 65536 + Math.max(a, b);
          edges.set(key, (edges.get(key) ?? 0) + (a < b ? 1 : -1));
        }
      for (const balance of edges.values()) assert.equal(balance, 0);
      const normals = geometry.getAttribute("normal");
      assert.ok(normals.getY(0) > 0.99 && normals.getY(normals.count - 1) < 0);
      const p = new Vector3(),
        up = new Vector3();
      world.point(world.cx + world.distanceAt(Math.PI * 0.68), world.cz, p, up, new Vector3());
      assert.ok(up.x > 0.7 && up.y < 0 && p.y < -world.radius);
    } finally {
      geometry.dispose();
    }
  });
  test("the current rounds bends and anchors paddle strikes and rock foam to wet vertices", () => {
    const small = countryPlanet({ ...plot, plantingLot: { ...lot, width: 9, depth: 7 } }, () => 0);
    for (const planet of [world, small]) {
      const geometry = planetGeometry(planet, 1);
      try {
        const river = riverCourse(geometry, planet.radius, planet.cx, planet.cz);
        const { position, biome, riverFlow } = geometry.attributes;
        const downstream = new Vector3(1, 0, 0).applyQuaternion(river.rotation);
        const strike = new Vector3(strikeX, 0, 0)
          .multiplyScalar(river.size)
          .applyQuaternion(river.rotation)
          .add(river.origin);
        const hub = new Vector3(0, axleHeight, 0)
          .multiplyScalar(river.size)
          .applyQuaternion(river.rotation)
          .add(river.origin);
        assert.ok(Math.abs(hub.distanceTo(strike) - river.size) < 1e-6);
        assert.ok(strike.clone().sub(river.origin).dot(downstream) < 0);
        const contacts = [
          river.origin,
          ...river.riverRocks.map(({ x, y, z }) => new Vector3(x, y, z)),
        ];
        let matched = 0,
          turnsNorth = false,
          turnsSouth = false;
        const point = new Vector3();
        for (let i = 0; i < position.count; i++) {
          if (biome.getY(i) >= 0) continue;
          point.fromBufferAttribute(position, i);
          if (riverFlow.getX(i) > 0.4 && point.z > planet.cz + 0.55 * planet.radius) {
            turnsNorth ||= riverFlow.getZ(i) < -0.15;
            turnsSouth ||= riverFlow.getZ(i) > 0.15;
          }
          if (point.equals(river.origin)) {
            assert.ok(downstream.dot(new Vector3().fromBufferAttribute(riverFlow, i)) > 0.8);
          }
          if (contacts.some((site) => point.equals(site))) matched++;
        }
        assert.ok(turnsNorth && turnsSouth);
        assert.equal(matched, contacts.length);
      } finally {
        geometry.dispose();
      }
    }
  });
});
