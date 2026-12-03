import * as THREE from "three";

export async function isArSupported() {
  if (typeof navigator === "undefined" || !navigator.xr || !navigator.xr.isSessionSupported) {
    return false;
  }
  try {
    return await navigator.xr.isSessionSupported("immersive-ar");
  } catch {
    return false;
  }
}

function createArOverlay(onExit) {
  const root = document.createElement("div");
  Object.assign(root.style, {
    position: "fixed",
    inset: "0",
    pointerEvents: "none",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    padding: "20px",
    zIndex: "9999",
  });

  const topBar = document.createElement("div");
  Object.assign(topBar.style, {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "12px",
  });

  const hint = document.createElement("div");
  hint.textContent = "Point at a flat surface and tap to place";
  Object.assign(hint.style, {
    pointerEvents: "none",
    padding: "8px 12px",
    borderRadius: "10px",
    background: "rgba(9, 13, 20, 0.78)",
    border: "1px solid rgba(255, 255, 255, 0.16)",
    color: "#f8fafc",
    fontSize: "13px",
    fontFamily: "system-ui, sans-serif",
  });

  const exitBtn = document.createElement("button");
  exitBtn.type = "button";
  exitBtn.textContent = "Exit AR";
  Object.assign(exitBtn.style, {
    pointerEvents: "auto",
    padding: "9px 16px",
    borderRadius: "10px",
    background: "#f59e0b",
    border: "none",
    color: "#090d14",
    fontWeight: "700",
    fontSize: "13px",
    fontFamily: "system-ui, sans-serif",
    cursor: "pointer",
  });
  exitBtn.addEventListener("click", onExit);

  topBar.appendChild(hint);
  topBar.appendChild(exitBtn);
  root.appendChild(topBar);
  document.body.appendChild(root);

  return { root, hint, exitBtn };
}

export async function startAr({
  renderer,
  scene,
  group,
  camera = null,
  grid = null,
  controls = null,
  onTick = null,
  onEnd = null,
}) {
  if (!navigator.xr) {
    throw new Error("WebXR is not available in this browser.");
  }

  let session = null;
  let hitTestSource = null;
  let cleanedUp = false;

  const prevBackground = scene.background;
  const prevGridVisible = grid ? grid.visible : true;
  const prevControlsEnabled = controls ? controls.enabled : true;
  const prevGroupVisible = group ? group.visible : true;
  const prevGroupPos = group ? group.position.clone() : new THREE.Vector3();
  const prevXrEnabled = renderer.xr.enabled;

  // Reticle ring on the floor/table
  const reticleGeo = new THREE.RingGeometry(0.04, 0.056, 32);
  reticleGeo.rotateX(-Math.PI / 2);
  const reticleMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    side: THREE.DoubleSide,
  });
  const reticle = new THREE.Mesh(reticleGeo, reticleMat);
  reticle.matrixAutoUpdate = false;
  reticle.visible = false;
  scene.add(reticle);

  const overlay = createArOverlay(() => {
    if (session) {
      session.end().catch(() => {});
    }
  });

  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;

    renderer.setAnimationLoop(null);
    renderer.xr.enabled = prevXrEnabled;

    if (hitTestSource) {
      try {
        hitTestSource.cancel();
      } catch {
        // ignore
      }
      hitTestSource = null;
    }

    scene.remove(reticle);
    reticleGeo.dispose();
    reticleMat.dispose();

    scene.background = prevBackground;
    if (grid) grid.visible = prevGridVisible;
    if (controls) controls.enabled = prevControlsEnabled;
    if (group) {
      group.visible = prevGroupVisible;
      group.position.copy(prevGroupPos);
    }

    if (overlay.root.parentNode) {
      overlay.root.parentNode.removeChild(overlay.root);
    }

    if (typeof onEnd === "function") {
      onEnd();
    }
  };

  try {
    session = await navigator.xr.requestSession("immersive-ar", {
      requiredFeatures: ["hit-test"],
      optionalFeatures: ["dom-overlay"],
      domOverlay: { root: overlay.root },
    });

    session.addEventListener("end", cleanup, { once: true });

    renderer.xr.enabled = true;
    renderer.xr.setReferenceSpaceType("local");
    await renderer.xr.setSession(session);

    scene.background = null;
    if (grid) grid.visible = false;
    if (controls) controls.enabled = false;
    if (group) group.visible = false;

    const viewerSpace = await session.requestReferenceSpace("viewer");
    hitTestSource = await session.requestHitTestSource({ space: viewerSpace });

    let placed = false;
    let hasHit = false;
    const lastHitMatrix = new THREE.Matrix4();

    session.addEventListener("select", () => {
      if (!hasHit || !group) return;
      group.position.setFromMatrixPosition(lastHitMatrix);
      group.visible = true;
      placed = true;
      reticle.visible = false;
      overlay.hint.textContent = "Tap another surface to move";
    });

    const renderCam = camera || new THREE.PerspectiveCamera();
    let lastTime = performance.now();

    renderer.setAnimationLoop((_timestamp, frame) => {
      const now = performance.now();
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      if (frame && hitTestSource) {
        const refSpace = renderer.xr.getReferenceSpace();
        const hits = refSpace ? frame.getHitTestResults(hitTestSource) : [];
        if (hits.length > 0) {
          const pose = hits[0].getPose(refSpace);
          if (pose) {
            lastHitMatrix.fromArray(pose.transform.matrix);
            hasHit = true;
            if (!placed) {
              reticle.matrix.copy(lastHitMatrix);
              reticle.visible = true;
            }
          }
        } else if (!placed) {
          reticle.visible = false;
        }
      }

      if (typeof onTick === "function") {
        onTick(dt);
      }

      renderer.render(scene, renderCam);
    });

    return {
      stop: async () => {
        if (session) {
          await session.end().catch(() => {});
        }
        cleanup();
      },
    };
  } catch (err) {
    cleanup();
    throw err;
  }
}
