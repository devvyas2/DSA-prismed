import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { disposeObject3D, easeOutCubic, makeLabel, prefersReducedMotion } from "./sceneUtils";

export const POINTER_NAMES = new Set([
  "i", "j", "k", "lo", "hi", "mid", "left", "right",
  "low", "high", "l", "r", "start", "end",
  "curr", "slow", "fast", "idx", "index", "p", "q",
]);

const PRIMARY_PTRS = new Set(["mid", "curr", "idx", "index", "p", "q"]);
const LOW_PTRS = new Set(["lo", "left", "low", "l", "start", "i", "slow"]);

export function getPointerColor(name) {
  if (PRIMARY_PTRS.has(name)) return 0xf59e0b; // Amber
  if (LOW_PTRS.has(name)) return 0x06b6d4; // Cyan
  return 0x10b981; // Emerald
}

export function getNumericArrays(vars) {
  if (!vars || typeof vars !== "object") return [];
  return Object.entries(vars)
    .filter(([, v]) => Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === "number"))
    .map(([name, arr]) => ({ name, arr }));
}

function detectReadIndex(lineText, arrayName, vars) {
  if (!lineText || !arrayName || !vars) return null;
  const escaped = arrayName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`\\b${escaped}\\s*\\[\\s*([a-zA-Z_]\\w*)\\s*\\]`, "g");
  let m = re.exec(lineText);
  while (m) {
    const idxVar = m[1];
    if (typeof vars[idxVar] === "number" && Number.isInteger(vars[idxVar])) {
      return vars[idxVar];
    }
    m = re.exec(lineText);
  }
  return null;
}

export function createArrayScene() {
  const group = new THREE.Group();
  const barsGroup = new THREE.Group();
  const pointersGroup = new THREE.Group();
  const ghostGroup = new THREE.Group();
  group.add(barsGroup, pointersGroup, ghostGroup);

  const CELL_WIDTH = 0.052;
  const CELL_GAP = 0.016;
  const STEP_X = CELL_WIDTH + CELL_GAP; // 0.068 m per cell -> 6 cells = 0.408 m (< 0.6 m)
  const MIN_H = 0.032;
  const MAX_H = 0.19;
  const ANIM_MS = 250;

  let barItems = []; // { mesh, mat, valueLabel, indexLabel, fromH, toH, currentH, changedAt }
  let pointerItems = new Map(); // name -> { root, coneMat, stemMat, label, fromX, toX, currentX, animStart, outOfRange, shakeStart }
  let lastArrayKey = "";

  function clearGroup(target) {
    while (target.children.length > 0) {
      const child = target.children[0];
      target.remove(child);
      disposeObject3D(child);
    }
  }

  function cellX(index, length) {
    const maxCells = Math.min(length, 10);
    const step = length > 8 ? Math.min(STEP_X, 0.56 / length) : STEP_X;
    return (index - (maxCells - 1) / 2) * step;
  }

  function update(stepState) {
    const { current, previous, vars, selectedArrayName, activeLineText } = stepState || {};
    const activeVars = vars || current?.vars || {};
    const arrays = getNumericArrays(activeVars);

    if (arrays.length === 0) {
      clearGroup(barsGroup);
      clearGroup(pointersGroup);
      clearGroup(ghostGroup);
      barItems = [];
      pointerItems.clear();
      lastArrayKey = "";
      return;
    }

    const chosen = arrays.find((a) => a.name === selectedArrayName) || arrays[0];
    const arr = chosen.arr.slice(0, 14);
    const n = arr.length;
    const stepX = n > 8 ? Math.min(STEP_X, 0.56 / n) : STEP_X;
    const boxW = Math.min(CELL_WIDTH, stepX * 0.78);

    const minVal = Math.min(...arr);
    const maxVal = Math.max(...arr);
    const span = maxVal - minVal || 1;
    const heightFor = (val) => MIN_H + ((val - minVal) / span) * (MAX_H - MIN_H);

    // Range dimming: (lo, hi) or (left, right)
    let rangeMin = null;
    let rangeMax = null;
    if (typeof activeVars.lo === "number" && typeof activeVars.hi === "number") {
      rangeMin = activeVars.lo;
      rangeMax = activeVars.hi;
    } else if (typeof activeVars.left === "number" && typeof activeVars.right === "number") {
      rangeMin = activeVars.left;
      rangeMax = activeVars.right;
    }

    const readIdx = detectReadIndex(activeLineText, chosen.name, activeVars);
    const prevArr = previous?.vars?.[chosen.name];
    const reduced = prefersReducedMotion();
    const now = performance.now();
    const arrayKey = `${chosen.name}:${n}`;

    // Rebuild bars if array name or length changed
    if (arrayKey !== lastArrayKey || barItems.length !== n) {
      clearGroup(barsGroup);
      barItems = arr.map((val, i) => {
        const h = heightFor(val);
        const geo = new RoundedBoxGeometry(boxW, 1, boxW, 3, Math.min(0.007, boxW * 0.14));
        const mat = new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          roughness: 0.42,
          metalness: 0.12,
          transparent: true,
          opacity: 1,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.scale.y = h;
        mesh.position.set((i - (n - 1) / 2) * stepX, h / 2, 0);
        barsGroup.add(mesh);

        const valueLabel = makeLabel(String(val));
        valueLabel.position.set(0, 0.5 + 0.024 / h, 0);
        mesh.add(valueLabel);

        const indexLabel = makeLabel(String(i), {
          fontSize: "10px",
          color: "#94a3b8",
          background: "transparent",
          border: "none",
          padding: "0",
        });
        indexLabel.position.set((i - (n - 1) / 2) * stepX, 0.004, boxW * 0.72);
        barsGroup.add(indexLabel);

        return {
          mesh,
          mat,
          valueLabel,
          indexLabel,
          fromH: h,
          toH: h,
          currentH: h,
          changedAt: -1000,
        };
      });
      lastArrayKey = arrayKey;
    }

    // Update bar heights, dimming, read highlight, and value change animation
    arr.forEach((val, i) => {
      const item = barItems[i];
      const targetH = heightFor(val);
      const valueChanged = Array.isArray(prevArr) && prevArr[i] !== undefined && prevArr[i] !== val;

      if (valueChanged) {
        item.changedAt = now;
      }

      if (reduced) {
        item.fromH = targetH;
        item.toH = targetH;
        item.currentH = targetH;
        item.mesh.scale.y = targetH;
        item.mesh.position.y = targetH / 2;
      } else if (Math.abs(item.toH - targetH) > 1e-4) {
        item.fromH = item.currentH;
        item.toH = targetH;
        item.animStart = now;
      }

      item.valueLabel.element.textContent = String(val);
      item.valueLabel.position.set(0, 0.5 + 0.022 / Math.max(item.currentH, 0.02), 0);

      const inRange = rangeMin === null || (i >= rangeMin && i <= rangeMax);
      const isRead = readIdx === i;

      if (isRead) {
        item.mat.color.setHex(0x3b82f6);
        item.mat.emissive.setHex(0xf59e0b);
        item.mat.emissiveIntensity = 0.35;
        item.mat.opacity = 1;
      } else if (valueChanged) {
        item.mat.color.setHex(0xf59e0b);
        item.mat.emissive.setHex(0xf59e0b);
        item.mat.emissiveIntensity = 0.25;
        item.mat.opacity = 1;
      } else {
        item.mat.color.setHex(inRange ? 0x334155 : 0x111827);
        item.mat.emissive.setHex(0x000000);
        item.mat.emissiveIntensity = 0;
        item.mat.opacity = inRange ? 1 : 0.28;
      }
    });

    // Collect pointers
    const ptrEntries = Object.entries(activeVars)
      .filter(([k, v]) => POINTER_NAMES.has(k) && typeof v === "number" && Number.isInteger(v));

    // Check if any pointer is out of range
    let hasLeftGhost = false;
    let hasRightGhost = false;
    ptrEntries.forEach(([, idxVal]) => {
      if (idxVal < 0) hasLeftGhost = true;
      if (idxVal >= n) hasRightGhost = true;
    });

    // Rebuild ghost cells
    clearGroup(ghostGroup);
    const isErr = current?.event === "error";
    const addGhost = (ghostIdx) => {
      const gx = (ghostIdx - (n - 1) / 2) * stepX;
      const boxGeo = new THREE.BoxGeometry(boxW, 0.055, boxW);
      const edges = new THREE.EdgesGeometry(boxGeo);
      boxGeo.dispose();
      const lineMat = new THREE.LineDashedMaterial({
        color: 0xef4444,
        dashSize: 0.01,
        gapSize: 0.006,
      });
      const ghost = new THREE.LineSegments(edges, lineMat);
      ghost.computeLineDistances();
      ghost.position.set(gx, 0.028, 0);
      ghostGroup.add(ghost);

      if (isErr) {
        const bang = makeLabel("!", {
          color: "#ffffff",
          background: "#ef4444",
          border: "1px solid #fca5a5",
          fontWeight: "700",
        });
        bang.position.set(gx, 0.075, 0);
        ghostGroup.add(bang);
      }
    };

    if (hasLeftGhost) addGhost(-1);
    if (hasRightGhost) addGhost(n);

    // Group pointers by target slot to stack labels cleanly
    const slotCounts = new Map();
    const activeNames = new Set(ptrEntries.map(([k]) => k));

    // Remove stale pointers
    for (const [name, pItem] of pointerItems.entries()) {
      if (!activeNames.has(name)) {
        pointersGroup.remove(pItem.root);
        disposeObject3D(pItem.root);
        pointerItems.delete(name);
      }
    }

    ptrEntries.forEach(([name, idxVal]) => {
      const clampedSlot = idxVal < 0 ? -1 : idxVal >= n ? n : idxVal;
      const stackIdx = slotCounts.get(clampedSlot) || 0;
      slotCounts.set(clampedSlot, stackIdx + 1);

      const targetX = (clampedSlot - (n - 1) / 2) * stepX;
      const outOfRange = idxVal < 0 || idxVal >= n;
      const colorHex = outOfRange ? 0xef4444 : getPointerColor(name);

      let pItem = pointerItems.get(name);
      if (!pItem) {
        const root = new THREE.Group();
        const coneGeo = new THREE.ConeGeometry(0.009, 0.02, 12);
        coneGeo.rotateX(Math.PI); // point down
        const coneMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.3 });
        const cone = new THREE.Mesh(coneGeo, coneMat);
        cone.position.y = 0.01;

        const stemGeo = new THREE.CylinderGeometry(0.0025, 0.0025, 0.022, 8);
        const stemMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.3 });
        const stem = new THREE.Mesh(stemGeo, stemMat);
        stem.position.y = 0.029;

        const label = makeLabel(`${name}=${idxVal}`, {
          borderColor: `#${colorHex.toString(16).padStart(6, "0")}`,
        });
        label.position.set(0, 0.056, 0);

        root.add(cone, stem, label);
        root.position.set(targetX, MAX_H + 0.045, 0);
        pointersGroup.add(root);

        pItem = {
          root,
          coneMat,
          stemMat,
          label,
          fromX: targetX,
          toX: targetX,
          currentX: targetX,
          animStart: now,
          outOfRange,
          shakeStart: outOfRange ? now : -1000,
        };
        pointerItems.set(name, pItem);
      } else {
        if (reduced) {
          pItem.fromX = targetX;
          pItem.toX = targetX;
          pItem.currentX = targetX;
          pItem.root.position.x = targetX;
        } else if (Math.abs(pItem.toX - targetX) > 1e-4) {
          pItem.fromX = pItem.currentX;
          pItem.toX = targetX;
          pItem.animStart = now;
        }
        if (outOfRange && !pItem.outOfRange) {
          pItem.shakeStart = now;
        }
        pItem.outOfRange = outOfRange;
        pItem.coneMat.color.setHex(colorHex);
        pItem.stemMat.color.setHex(colorHex);
        pItem.label.element.textContent = `${name}=${idxVal}`;
        pItem.label.element.style.borderColor = `#${colorHex.toString(16).padStart(6, "0")}`;
        pItem.label.element.style.color = outOfRange ? "#fca5a5" : "#f8fafc";
      }

      // Position above the bar or ghost cell, stacking multiple pointers vertically
      const baseH = outOfRange ? 0.06 : heightFor(arr[clampedSlot]);
      pItem.root.position.y = baseH + 0.048 + stackIdx * 0.036;
      pItem.label.position.y = 0.055;
    });
  }

  function tick() {
    if (prefersReducedMotion()) return;
    const now = performance.now();

    for (const item of barItems) {
      if (item.animStart) {
        const t = easeOutCubic((now - item.animStart) / ANIM_MS);
        item.currentH = item.fromH + (item.toH - item.fromH) * t;
        item.mesh.scale.y = item.currentH;
        item.mesh.position.y = item.currentH / 2;
        item.valueLabel.position.y = 0.5 + 0.022 / Math.max(item.currentH, 0.02);
        if (t >= 1) item.animStart = null;
      }
      // Fade value-change highlight smoothly
      if (item.changedAt > 0) {
        const age = (now - item.changedAt) / 450;
        if (age < 1) {
          item.mat.emissiveIntensity = 0.25 * (1 - age);
        } else {
          item.changedAt = -1000;
        }
      }
    }

    for (const pItem of pointerItems.values()) {
      if (pItem.animStart) {
        const t = easeOutCubic((now - pItem.animStart) / ANIM_MS);
        pItem.currentX = pItem.fromX + (pItem.toX - pItem.fromX) * t;
        if (t >= 1) pItem.animStart = null;
      }
      let shakeX = 0;
      if (pItem.outOfRange && pItem.shakeStart > 0) {
        const elapsed = (now - pItem.shakeStart) / 360;
        if (elapsed < 1) {
          shakeX = Math.sin(elapsed * Math.PI * 6) * 0.007 * (1 - elapsed);
        }
      }
      pItem.root.position.x = pItem.currentX + shakeX;
    }
  }

  function dispose() {
    disposeObject3D(group);
    barItems = [];
    pointerItems.clear();
  }

  return { group, update, tick, dispose, cellX };
}
