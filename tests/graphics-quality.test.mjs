import assert from "node:assert/strict";
import test from "node:test";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { withModules } from "./test-server.mjs";
import { withStorageDom } from "./dom-test-environment.mjs";

await withModules(async (load) => {
  const { ScenePreferences } = await load("/packages/engine/src/ScenePreferences.tsx");
  const { GraphicsQualityMenuItem } = await load(
    "/packages/engine/src/GraphicsQualityMenuItem.tsx",
  );
  const { useAdaptiveSceneQuality } = await load("/packages/engine/src/useAdaptiveSceneQuality.ts");

  test("Low is shared by Orbit, Walk and embedded dashboards across homes on this device", () =>
    withStorageDom(async ({ document, window, mount }) => {
      const key = "cabane.graphics-quality.v1";
      window.localStorage.setItem(key, "unknown");
      const root = createRoot(document.body);
      let state;
      function View({ homeId, walk = false, touch = false, embedded = false }) {
        state = useAdaptiveSceneQuality(touch, walk);
        return embedded
          ? createElement(GraphicsQualityMenuItem)
          : createElement(ScenePreferences, { section: "orbital-view", homeId });
      }
      const render = (props) => root.render(createElement(View, props));
      const choice = (value) =>
        document.querySelector(`input[name="graphics-quality"][value="${value}"]`);
      await mount(() => {
        render({ homeId: "home" });
        return { unmount: () => root.unmount() };
      });
      assert.equal(choice("auto").checked, true);
      assert.deepEqual(state.canvasDpr, [1.25, 2]);
      await act(() => choice("low").click());
      assert.equal(window.localStorage.getItem(key), "low");
      assert.deepEqual(state.canvasDpr, [1, 1]);
      assert.equal(state.quality.antialias, false);
      assert.equal(state.quality.shadowMapSize, 1024);
      await act(() => render({ homeId: "studio", touch: true }));
      assert.equal(choice("low").checked, true);
      assert.deepEqual(state.canvasDpr, [1, 1]);
      await act(() => render({ embedded: true, walk: true, touch: true }));
      const toggle = document.querySelector('[role="switch"]');
      assert.equal(toggle.getAttribute("aria-checked"), "true");
      assert.equal(state.canvasDpr[1], 1);
      await act(() => state.adjustQuality("down"));
      assert.equal(state.canvasDpr[1], 0.85);
      await act(() => toggle.click());
      assert.equal(state.quality.antialias, true);
      assert.equal(window.localStorage.getItem(key), "auto");
      await act(() => {
        window.localStorage.setItem(key, "low");
        window.dispatchEvent(new window.StorageEvent("storage", { key }));
      });
      assert.equal(toggle.getAttribute("aria-checked"), "true");
    }));
});
