import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import HeaderBar from "../../../shared/HeaderBar";
import GlassPanel from "../../../shared/GlassPanel";
import { IconSmartphone } from "../../../shared/Icons";
import { createThreeHost } from "../scenes/threeHost";
import { isArSupported, startAr } from "./arSession";

function createTestCubeGroup() {
  const group = new THREE.Group();

  // 0.1 m cube sitting on y = 0
  const cubeGeo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
  const cubeMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.35,
    metalness: 0.15,
  });
  const cube = new THREE.Mesh(cubeGeo, cubeMat);
  cube.position.y = 0.05;
  group.add(cube);

  // 3 small spheres on top of the cube
  const sphereGeo = new THREE.SphereGeometry(0.014, 16, 16);
  const colors = [0x06b6d4, 0xf59e0b, 0x10b981];
  const offsets = [-0.028, 0, 0.028];
  offsets.forEach((x, idx) => {
    const mat = new THREE.MeshStandardMaterial({
      color: colors[idx],
      roughness: 0.3,
    });
    const sphere = new THREE.Mesh(sphereGeo, mat);
    sphere.position.set(x, 0.114, 0);
    group.add(sphere);
  });

  const tick = (dt) => {
    group.rotation.y += dt * 0.8;
  };

  return { group, tick };
}

export default function DsaArTestPage() {
  const containerRef = useRef(null);
  const hostRef = useRef(null);
  const sceneRef = useRef(null);
  const arHandleRef = useRef(null);

  const [supported, setSupported] = useState(null);
  const [inAr, setInAr] = useState(false);
  const [arError, setArError] = useState(null);

  const secureCtx = typeof window !== "undefined" ? Boolean(window.isSecureContext) : false;
  const xrAvailable = typeof navigator !== "undefined" ? Boolean(navigator.xr) : false;

  useEffect(() => {
    let cancelled = false;
    isArSupported().then((ok) => {
      if (!cancelled) setSupported(ok);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const host = createThreeHost(container, {
      cameraPos: new THREE.Vector3(0, 0.18, 0.4),
      cameraTarget: new THREE.Vector3(0, 0.06, 0),
    });
    const testObj = createTestCubeGroup();
    host.scene.add(testObj.group);
    host.startLoop(testObj.tick);

    hostRef.current = host;
    sceneRef.current = testObj;

    return () => {
      if (arHandleRef.current) {
        arHandleRef.current.stop().catch(() => {});
        arHandleRef.current = null;
      }
      host.dispose();
      hostRef.current = null;
      sceneRef.current = null;
    };
  }, []);

  const handleEnterAr = async () => {
    const host = hostRef.current;
    const testObj = sceneRef.current;
    if (!host || !testObj) return;

    setArError(null);
    host.stopLoop();
    setInAr(true);

    try {
      const handle = await startAr({
        renderer: host.renderer,
        scene: host.scene,
        group: testObj.group,
        camera: host.camera,
        grid: host.grid,
        controls: host.controls,
        onTick: testObj.tick,
        onEnd: () => {
          arHandleRef.current = null;
          setInAr(false);
          host.startLoop(testObj.tick);
        },
      });
      arHandleRef.current = handle;
    } catch (err) {
      setArError(err?.message || "Failed to start AR session.");
      setInAr(false);
      host.startLoop(testObj.tick);
    }
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <HeaderBar backTo="/dsa/lab" backLabel="DSA Lab" title="WebXR AR Test" />

      <main
        className="page-enter"
        style={{
          maxWidth: "820px",
          margin: "0 auto",
          padding: "var(--space-5)",
          width: "100%",
          flex: 1,
          display: "flex",
          flexDirection: "column",
          gap: "var(--space-4)",
        }}
      >
        <GlassPanel style={{ padding: "var(--space-4)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "var(--space-3)" }}>
            <h1 style={{ fontSize: "18px", margin: 0 }}>AR Surface Placement Check</h1>

            {supported === true ? (
              <button
                type="button"
                onClick={handleEnterAr}
                disabled={inAr}
                className="glass-control glass-btn-primary"
                style={{ padding: "8px 16px", fontSize: "14px" }}
              >
                <IconSmartphone size={15} />
                <span>{inAr ? "AR Active" : "Enter AR"}</span>
              </button>
            ) : supported === false ? (
              <span style={{ fontSize: "13px", color: "var(--text-muted)" }}>
                AR needs Chrome on an Android phone with Google Play Services for AR, over HTTPS.
              </span>
            ) : (
              <span style={{ fontSize: "13px", color: "var(--text-muted)" }}>
                Checking WebXR support...
              </span>
            )}
          </div>

          {arError && (
            <div
              style={{
                padding: "var(--space-3)",
                background: "var(--danger-soft)",
                borderLeft: "3px solid var(--danger)",
                borderRadius: "var(--radius)",
                color: "#fca5a5",
                fontSize: "13px",
              }}
            >
              {arError}
            </div>
          )}

          <div
            ref={containerRef}
            style={{
              position: "relative",
              width: "100%",
              height: "320px",
              background: "var(--surface-0)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius)",
              overflow: "hidden",
            }}
          />

          <div
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: "12px",
              color: "var(--text-muted)",
            }}
          >
            secure context: {secureCtx ? "yes" : "no"} | xr available: {xrAvailable ? "yes" : "no"} | session support:{" "}
            {supported === null ? "checking" : supported ? "yes" : "no"}
          </div>
        </GlassPanel>
      </main>
    </div>
  );
}
