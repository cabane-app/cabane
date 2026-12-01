import assert from "node:assert/strict";
import test from "node:test";
import { withBrowserDiagnostics } from "./browser-test-diagnostics.mjs";
import { createBrowserTestSession, getBrowserTestServer } from "./browser-test-environment.mjs";

// Chromium owns pointer lock and delivers the secondary click to the real tool.
// Walk mode and the equip shortcut are covered by laser-device-performance and walk-tool-shortcuts.
const fixture = `<!doctype html><div id="root" style="width:160px;height:120px"></div><script type="module">
import React from 'react';
import {createRoot} from 'react-dom/client';
import {Canvas,useFrame} from '@react-three/fiber';
import {laserWalkTool} from '@cabane/walk-laser';

const navigation = {
  resolveLanding: ({x,z}) => ({x,z,elevation:0,floorId:'ground'}),
  teleport: () => false,
};
function World() {
  const [locked,setLocked] = React.useState(false);
  React.useEffect(() => {
    const changed = () => setLocked(Boolean(document.pointerLockElement));
    document.addEventListener('pointerlockchange',changed);
    return () => document.removeEventListener('pointerlockchange',changed);
  },[]);
  useFrame(({gl,scene,camera}) => {
    gl.render(scene,camera);
    window.portalVisible = Boolean(scene.getObjectByName('gun-portal-blue'));
  },1);
  return React.createElement(React.Fragment,null,
    React.createElement('mesh',{position:[0,1.5,-0.1]},
      React.createElement('boxGeometry',{args:[6,3,0.2]}),React.createElement('meshBasicMaterial')),
    React.createElement(laserWalkTool.Scene,{enabled:locked,pointerLocked:locked,coarsePointer:false,
      reducedMotion:true,navigation,canActivateTarget:()=>false,activateTarget:()=>{}}));
}
createRoot(document.getElementById('root')).render(
  React.createElement(Canvas,{dpr:1,camera:{position:[0,1.52,4],rotation:[0,0,0]},
    onClick:event=>event.currentTarget.querySelector('canvas').requestPointerLock()},
    React.createElement(React.Suspense,null,React.createElement(World))));
</script>`;

test(
  "a captured right click places a blue portal on the wall and advances the crosshair",
  { timeout: 10_000 },
  withBrowserDiagnostics(async () => {
    const { server } = await getBrowserTestServer("app");
    const session = await createBrowserTestSession();
    const page = await session.newPage({
      viewport: { width: 800, height: 600 },
      reducedMotion: "reduce",
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/portal-smoke", async (route) =>
      route.fulfill({
        contentType: "text/html",
        body: await server.transformIndexHtml("/portal-smoke", fixture),
      }),
    );
    await page.goto(server.resolvedUrls.local[0] + "portal-smoke");
    await page.waitForFunction(() => window.portalVisible === false);
    await page.locator("canvas").click();
    await page.locator('.walk-laser[data-ready="true"] [data-next-portal="blue"]').waitFor();
    await page.mouse.down({ button: "right" });
    await page.mouse.up({ button: "right" });
    await page.waitForFunction(() => window.portalVisible);
    await page.locator("[data-action=portal][data-next-portal=gold]").waitFor();
    assert.deepEqual(errors, []);
  }),
);
