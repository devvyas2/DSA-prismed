import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { disposeObject3D, easeOutCubic, makeLabel, prefersReducedMotion } from "./sceneUtils";

function formatFrameLabel(frame) {
  const name = frame.func === "<module>" ? "module" : frame.func;
  if (frame.func === "<module>") return "module";
  const entries = Object.entries(frame.vars || {})
    .filter(([, v]) => typeof v === "number" || typeof v === "string" || typeof v === "boolean")
    .slice(0, 3)
    .map(([k, v]) => `${k}=${v}`);
  const base = `${name}(${entries.join(", ")})`;
  if (frame.returning) {
    return `${base} -> ${JSON.stringify(frame.ret)}`;
  }
  return base;
}

export function createStackScene() {
  const group = new THREE.Group();

  const BLOCK_W = 0.24;
  const BLOCK_H = 0.038;
  const BLOCK_D = 0.085;
  const PITCH_Y = 0.048;
  const ANIM_MS = 220;

  let frameItems = new Map(); // key -> { mesh, mat, label, fromX, toX, fromY, toY, animStart, exiting }

  function update(stepState) {
    const { current, stack = [] } = stepState || {};
    const isErr = current?.event === "error";
    const reduced = prefersReducedMotion();
    const now = performance.now();

    const activeKeys = new Set();
    stack.forEach((frame, idx) => {
      const key = `${frame.func}-${frame.depth}-${idx}`;
      activeKeys.add(key);

      const isTop = idx === stack.length - 1;
      const targetY = BLOCK_H / 2 + idx * PITCH_Y;
      const colorHex = isTop && isErr
        ? 0xef4444
        : isTop && frame.returning
        ? 0x10b981
        : isTop
        ? 0xf59e0b
        : 0x334155;

      let item = frameItems.get(key);
      if (!item) {
        const geo = new RoundedBoxGeometry(BLOCK_W, BLOCK_H, BLOCK_D, 3, 0.006);
        const mat = new THREE.MeshStandardMaterial({
          color: colorHex,
          roughness: 0.4,
          metalness: 0.1,
          transparent: true,
          opacity: 1,
        });
        const mesh = new THREE.Mesh(geo, mat);
        const startX = reduced ? 0 : -0.14;
        mesh.position.set(startX, targetY, 0);

        const label = makeLabel(formatFrameLabel(frame), {
          color: isTop && !isErr && !frame.returning ? "#fbbf24" : "#f8fafc",
        });
        label.position.set(0, 0, BLOCK_D / 2 + 0.014);
        mesh.add(label);
        group.add(mesh);

        item = {
          mesh,
          mat,
          label,
          fromX: startX,
          toX: 0,
          currentX: startX,
          fromY: targetY,
          toY: targetY,
          currentY: targetY,
          animStart: reduced ? null : now,
          exiting: false,
        };
        frameItems.set(key, item);
      } else {
        item.exiting = false;
        item.mat.opacity = 1;
        item.mat.color.setHex(colorHex);
        item.label.element.textContent = formatFrameLabel(frame);
        item.label.element.style.color = isTop && isErr
          ? "#fca5a5"
          : isTop && frame.returning
          ? "#6ee7b7"
          : isTop
          ? "#fbbf24"
          : "#f8fafc";

        if (reduced) {
          item.mesh.position.set(0, targetY, 0);
          item.currentX = 0;
          item.currentY = targetY;
          item.animStart = null;
        } else if (Math.abs(item.toY - targetY) > 1e-4 || Math.abs(item.toX) > 1e-4) {
          item.fromX = item.currentX;
          item.toX = 0;
          item.fromY = item.currentY;
          item.toY = targetY;
          item.animStart = now;
        }
      }
    });

    // Slide out removed frames
    for (const [key, item] of frameItems.entries()) {
      if (!activeKeys.has(key) && !item.exiting) {
        if (reduced) {
          group.remove(item.mesh);
          disposeObject3D(item.mesh);
          frameItems.delete(key);
        } else {
          item.exiting = true;
          item.fromX = item.currentX;
          item.toX = 0.16;
          item.fromY = item.currentY;
          item.toY = item.currentY;
          item.animStart = now;
        }
      }
    }
  }

  function tick() {
    if (prefersReducedMotion()) return;
    const now = performance.now();

    for (const [key, item] of frameItems.entries()) {
      if (item.animStart) {
        const t = easeOutCubic((now - item.animStart) / ANIM_MS);
        item.currentX = item.fromX + (item.toX - item.fromX) * t;
        item.currentY = item.fromY + (item.toY - item.fromY) * t;
        item.mesh.position.set(item.currentX, item.currentY, 0);
        if (item.exiting) {
          item.mat.opacity = Math.max(0, 1 - t);
        }
        if (t >= 1) {
          item.animStart = null;
          if (item.exiting) {
            group.remove(item.mesh);
            disposeObject3D(item.mesh);
            frameItems.delete(key);
          }
        }
      }
    }
  }

  function dispose() {
    disposeObject3D(group);
    frameItems.clear();
  }

  return { group, update, tick, dispose };
}
