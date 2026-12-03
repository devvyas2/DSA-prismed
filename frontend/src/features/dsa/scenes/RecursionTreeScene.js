import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { buildCallTree } from "../trace/buildCallTree";
import { disposeObject3D, easeOutCubic, makeLabel, prefersReducedMotion } from "./sceneUtils";

// Okabe-Ito colour-blind-safe palette
const SAFE_PALETTE = [
  0x0072b2, // Blue
  0xe69f00, // Orange
  0x56b4e9, // Sky blue
  0xcc79a7, // Reddish purple
  0xd55e00, // Vermillion
  0x009e73, // Bluish green
  0xf0e442, // Yellow
];

export const MAX_TREE_NODES = 200;

export function getRepeatPaletteHex(key, repeatedKeys) {
  const idx = repeatedKeys.indexOf(key);
  if (idx === -1) return null;
  return SAFE_PALETTE[idx % SAFE_PALETTE.length];
}

function formatNodeShort(node) {
  const vals = Object.values(node.args || {})
    .filter((v) => typeof v === "number" || typeof v === "string" || typeof v === "boolean")
    .slice(0, 2)
    .map((v) => JSON.stringify(v));
  return `${node.func}(${vals.join(",")})`;
}

function computeTreeLayout(nodes, roots) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const depthMap = new Map();
  let maxDepth = 0;

  const assignDepth = (id, d) => {
    depthMap.set(id, d);
    if (d > maxDepth) maxDepth = d;
    const node = byId.get(id);
    if (!node) return;
    for (const cid of node.children) {
      if (byId.has(cid)) assignDepth(cid, d + 1);
    }
  };
  roots.forEach((rid) => assignDepth(rid, 0));

  let leafCounter = 0;
  const xUnit = new Map();

  const assignX = (id) => {
    const node = byId.get(id);
    if (!node) return 0;
    const validChildren = node.children.filter((cid) => byId.has(cid));
    if (validChildren.length === 0) {
      const x = leafCounter;
      leafCounter += 1;
      xUnit.set(id, x);
      return x;
    }
    let sum = 0;
    for (const cid of validChildren) {
      sum += assignX(cid);
    }
    const avg = sum / validChildren.length;
    xUnit.set(id, avg);
    return avg;
  };
  roots.forEach((rid) => assignX(rid));

  const leafCount = Math.max(leafCounter, 1);
  // Keep nodes spaced enough to read, expanding slightly for wide trees
  const targetWidth = leafCount > 16 ? 1.15 : 0.56;
  const dx = Math.max(0.016, Math.min(0.072, targetWidth / leafCount));
  const dy = Math.max(0.036, Math.min(0.072, 0.42 / Math.max(maxDepth, 1)));
  const centerOffset = ((leafCount - 1) / 2) * dx;

  const positions = new Map();
  for (const n of nodes) {
    const ux = xUnit.get(n.id) ?? 0;
    const d = depthMap.get(n.id) ?? 0;
    const x = ux * dx - centerOffset;
    const y = (maxDepth - d) * dy + 0.045;
    positions.set(n.id, new THREE.Vector3(x, y, 0));
  }

  return { positions, depthMap, maxDepth };
}

function computeMergedLayout(nodes, depthMap, maxDepth) {
  // Group unique keys by their shallowest depth for a clean centered DAG
  const byDepth = new Map();
  const seenKeys = new Set();
  for (const n of nodes) {
    if (seenKeys.has(n.key)) continue;
    seenKeys.add(n.key);
    const d = depthMap.get(n.id) ?? 0;
    if (!byDepth.has(d)) byDepth.set(d, []);
    byDepth.get(d).push(n.key);
  }

  const dy = Math.max(0.042, Math.min(0.074, 0.42 / Math.max(maxDepth, 1)));
  const dx = 0.095;
  const merged = new Map();

  for (const [d, keys] of byDepth.entries()) {
    const y = (maxDepth - d) * dy + 0.045;
    const offset = ((keys.length - 1) / 2) * dx;
    keys.forEach((key, idx) => {
      merged.set(key, new THREE.Vector3(idx * dx - offset, y, 0));
    });
  }

  return merged;
}

export function createRecursionTreeScene() {
  const group = new THREE.Group();
  const edgesGroup = new THREE.Group();
  const nodesGroup = new THREE.Group();
  group.add(edgesGroup, nodesGroup);

  const ANIM_MS = 220;
  const NODE_SIZE = 0.036;

  let cachedStepsRef = null;
  let cachedTree = null;
  let treePositions = new Map();
  let treeDepths = new Map();
  let mergedTargets = new Map();
  let primaryIdByKey = new Map();
  let repeatedKeys = [];
  let nodeSize = NODE_SIZE;

  let nodeMeshes = new Map(); // id -> { mesh, mat, label, fromPos, toPos, currentPos, popStart, moveStart, isActive }
  let edgeLines = new Map(); // childId -> { line, geo, mat, parentId, childId }

  function clearSceneObjects() {
    for (const item of nodeMeshes.values()) {
      nodesGroup.remove(item.mesh);
      disposeObject3D(item.mesh);
    }
    nodeMeshes.clear();

    for (const e of edgeLines.values()) {
      edgesGroup.remove(e.line);
      e.geo.dispose();
      e.mat.dispose();
    }
    edgeLines.clear();
  }

  function prepareTree(steps) {
    const full = buildCallTree(steps);
    const cappedNodes = full.nodes.slice(0, MAX_TREE_NODES);
    const cappedSet = new Set(cappedNodes.map((n) => n.id));
    const cappedRoots = full.roots.filter((rid) => cappedSet.has(rid));

    cachedTree = { ...full, nodes: cappedNodes, roots: cappedRoots };
    const layout = computeTreeLayout(cappedNodes, cappedRoots);
    treePositions = layout.positions;
    treeDepths = layout.depthMap;
    nodeSize = cappedNodes.length > 24 ? 0.022 : NODE_SIZE;

    repeatedKeys = Object.entries(full.keyCounts)
      .filter(([, count]) => count > 1)
      .map(([k]) => k);

    primaryIdByKey = new Map();
    for (const n of cappedNodes) {
      if (!primaryIdByKey.has(n.key)) {
        primaryIdByKey.set(n.key, n.id);
      }
    }
    mergedTargets = computeMergedLayout(cappedNodes, layout.depthMap, layout.maxDepth);

    clearSceneObjects();
  }

  function update(stepState) {
    const { steps = [], stepIndex = 0, current, mergeRepeats = false } = stepState || {};

    if (steps !== cachedStepsRef) {
      cachedStepsRef = steps;
      prepareTree(steps);
    }

    if (!cachedTree || cachedTree.nodes.length === 0) {
      clearSceneObjects();
      return;
    }

    const reduced = prefersReducedMotion();
    const now = performance.now();
    const isErr = current?.event === "error";

    // Determine active node (top unreturned node with callStep <= stepIndex)
    let activeNodeId = null;
    for (let i = cachedTree.nodes.length - 1; i >= 0; i -= 1) {
      const n = cachedTree.nodes[i];
      if (n.callStep <= stepIndex && (n.returnStep === null || n.returnStep > stepIndex)) {
        activeNodeId = n.id;
        break;
      }
    }

    const visibleNodes = cachedTree.nodes.filter((n) => n.callStep <= stepIndex);
    const visibleSet = new Set(visibleNodes.map((n) => n.id));
    const isDense = visibleNodes.length > 20;

    // Build active path (active node -> root) so dense trees keep only key labels visible
    const activePath = new Set();
    const byId = new Map(cachedTree.nodes.map((n) => [n.id, n]));
    let curId = activeNodeId;
    while (curId !== null && curId !== undefined) {
      activePath.add(curId);
      curId = byId.get(curId)?.parentId ?? null;
    }

    // Remove nodes no longer visible (when scrubbing backwards)
    for (const [id, item] of nodeMeshes.entries()) {
      if (!visibleSet.has(id)) {
        nodesGroup.remove(item.mesh);
        disposeObject3D(item.mesh);
        nodeMeshes.delete(id);
      }
    }
    for (const [cid, e] of edgeLines.entries()) {
      if (!visibleSet.has(cid)) {
        edgesGroup.remove(e.line);
        e.geo.dispose();
        e.mat.dispose();
        edgeLines.delete(cid);
      }
    }

    visibleNodes.forEach((n) => {
      const hasReturned = n.returnStep !== null && n.returnStep <= stepIndex;
      const isActive = n.id === activeNodeId;
      const isFailed = n.failed && isErr;

      const paletteHex = getRepeatPaletteHex(n.key, repeatedKeys);
      let colorHex = 0xf59e0b; // amber unreturned
      if (isFailed) colorHex = 0xef4444;
      else if (hasReturned) colorHex = 0x10b981;
      else if (paletteHex !== null) colorHex = paletteHex;

      const targetPos = mergeRepeats
        ? mergedTargets.get(n.key) || treePositions.get(n.id)
        : treePositions.get(n.id);

      const isPrimaryForKey = primaryIdByKey.get(n.key) === n.id;
      const depth = treeDepths.get(n.id) ?? 0;
      const showLabel = mergeRepeats
        ? isPrimaryForKey
        : !isDense || depth <= 1 || activePath.has(n.id) || isFailed;
      const baseText = formatNodeShort(n);
      const totalForKey = cachedTree.keyCounts[n.key] || 1;
      const countBadge = mergeRepeats
        ? totalForKey > 1
          ? ` x${totalForKey}`
          : ""
        : n.occurrence > 1
        ? ` x${n.occurrence}`
        : "";
      const retText = hasReturned ? `=${JSON.stringify(n.ret)}` : "";
      const labelText = `${baseText}${retText}${countBadge}`;
      const borderColor = paletteHex !== null
        ? `#${paletteHex.toString(16).padStart(6, "0")}`
        : hasReturned
        ? "#10b981"
        : "#f59e0b";

      let item = nodeMeshes.get(n.id);
      if (!item) {
        const geo = new RoundedBoxGeometry(nodeSize, nodeSize, nodeSize * 0.75, 2, Math.min(0.006, nodeSize * 0.18));
        const mat = new THREE.MeshStandardMaterial({
          color: colorHex,
          roughness: 0.35,
          metalness: 0.1,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(targetPos);
        if (!reduced) {
          mesh.scale.setScalar(0.05);
        }

        const label = makeLabel(labelText, {
          fontSize: "10px",
          borderColor,
          display: showLabel ? "block" : "none",
        });
        label.position.set(0, nodeSize * 0.75, 0);
        mesh.add(label);
        nodesGroup.add(mesh);

        item = {
          mesh,
          mat,
          label,
          fromPos: targetPos.clone(),
          toPos: targetPos.clone(),
          currentPos: targetPos.clone(),
          popStart: reduced ? null : now,
          moveStart: null,
          isActive,
        };
        nodeMeshes.set(n.id, item);
      } else {
        item.mat.color.setHex(colorHex);
        item.isActive = isActive;
        item.label.element.textContent = labelText;
        item.label.element.style.borderColor = borderColor;
        item.label.element.style.display = showLabel ? "block" : "none";

        if (reduced) {
          item.currentPos.copy(targetPos);
          item.toPos.copy(targetPos);
          item.mesh.position.copy(targetPos);
          item.mesh.scale.setScalar(1);
          item.moveStart = null;
        } else if (item.toPos.distanceToSquared(targetPos) > 1e-6) {
          item.fromPos.copy(item.currentPos);
          item.toPos.copy(targetPos);
          item.moveStart = now;
        }
      }

      // Edge from parent
      if (n.parentId !== null && visibleSet.has(n.parentId) && !edgeLines.has(n.id)) {
        const pItem = nodeMeshes.get(n.parentId);
        const startVec = pItem ? pItem.currentPos : targetPos;
        const pts = [startVec.clone(), item.currentPos.clone()];
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const mat = new THREE.LineBasicMaterial({
          color: 0x64748b,
          transparent: true,
          opacity: 0.75,
        });
        const line = new THREE.Line(geo, mat);
        edgesGroup.add(line);
        edgeLines.set(n.id, {
          line,
          geo,
          mat,
          parentId: n.parentId,
          childId: n.id,
          targetChildId: mergeRepeats ? primaryIdByKey.get(n.key) : n.id,
          key: n.key,
        });
      }

      const existingEdge = edgeLines.get(n.id);
      if (existingEdge) {
        existingEdge.targetChildId = mergeRepeats ? primaryIdByKey.get(n.key) : n.id;
      }
    });
  }

  function tick() {
    const reduced = prefersReducedMotion();
    const now = performance.now();

    for (const item of nodeMeshes.values()) {
      let scale = 1;
      if (!reduced && item.popStart) {
        const t = easeOutCubic((now - item.popStart) / ANIM_MS);
        scale = 0.05 + 0.95 * t;
        if (t >= 1) item.popStart = null;
      }
      if (!reduced && item.isActive) {
        scale *= 1 + 0.1 * Math.sin(now * 0.008);
      }
      item.mesh.scale.setScalar(scale);

      if (!reduced && item.moveStart) {
        const t = easeOutCubic((now - item.moveStart) / ANIM_MS);
        item.currentPos.lerpVectors(item.fromPos, item.toPos, t);
        item.mesh.position.copy(item.currentPos);
        if (t >= 1) item.moveStart = null;
      }
    }

    for (const e of edgeLines.values()) {
      const pItem = nodeMeshes.get(e.parentId);
      const cItem = nodeMeshes.get(e.targetChildId) || nodeMeshes.get(e.childId);
      if (pItem && cItem) {
        const posAttr = e.geo.getAttribute("position");
        posAttr.setXYZ(0, pItem.currentPos.x, pItem.currentPos.y, pItem.currentPos.z);
        posAttr.setXYZ(1, cItem.currentPos.x, cItem.currentPos.y, cItem.currentPos.z);
        posAttr.needsUpdate = true;
      }
    }
  }

  function dispose() {
    clearSceneObjects();
    cachedStepsRef = null;
    cachedTree = null;
  }

  return { group, update, tick, dispose };
}
