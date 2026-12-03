import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { collectNodes } from "./detect";
import { disposeObject3D, easeOutCubic, makeLabel, prefersReducedMotion } from "./sceneUtils";

const BOX_W = 0.068;
const BOX_H = 0.052;
const BOX_D = 0.044;
const STEP_X = 0.135;
const ANIM_MS = 250;
const SWING_MS = 280;
const GARBAGE_MS = 350;

const POINTER_PALETTE = {
    head: "#10b981",
    root: "#10b981",
    curr: "#06b6d4",
    cur: "#06b6d4",
    slow: "#06b6d4",
    prev: "#f59e0b",
    fast: "#f43f5e",
    nxt: "#a855f7",
    next_node: "#a855f7",
    tail: "#3b82f6",
};

const FALLBACK_COLORS = ["#38bdf8", "#a855f7", "#f59e0b", "#10b981", "#f43f5e"];

function getPtrColor(name, idx = 0) {
    if (POINTER_PALETTE[name]) return POINTER_PALETTE[name];
    return FALLBACK_COLORS[idx % FALLBACK_COLORS.length];
}

function isVarMentioned(lineText, varName) {
    if (!lineText || !varName) return false;
    const escaped = varName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`\\b${escaped}\\b`).test(lineText);
}

function createArrowMesh(colorHex, thickness = 0.0028) {
    const root = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(colorHex),
        roughness: 0.35,
        metalness: 0.15,
        transparent: true,
        opacity: 0.95,
    });
    const shaftGeo = new THREE.CylinderGeometry(thickness, thickness, 1, 8);
    const shaft = new THREE.Mesh(shaftGeo, mat);
    const coneGeo = new THREE.ConeGeometry(thickness * 2.8, 0.016, 10);
    const cone = new THREE.Mesh(coneGeo, mat);
    root.add(shaft, cone);
    return { root, shaft, cone, mat, curveObj: null };
}

function positionStraightArrow(arrow, start, end) {
    if (arrow.curveObj) {
        arrow.root.remove(arrow.curveObj);
        disposeObject3D(arrow.curveObj);
        arrow.curveObj = null;
    }
    arrow.shaft.visible = true;
    arrow.cone.visible = true;

    const dir = new THREE.Vector3().subVectors(end, start);
    const len = dir.length();
    if (len < 0.005) {
        arrow.root.visible = false;
        return;
    }
    arrow.root.visible = true;
    const unit = dir.clone().normalize();
    const coneLen = Math.min(0.016, len * 0.4);
    const shaftLen = Math.max(0.001, len - coneLen);

    const up = new THREE.Vector3(0, 1, 0);
    const quat = new THREE.Quaternion().setFromUnitVectors(up, unit);

    arrow.shaft.scale.set(1, shaftLen, 1);
    arrow.shaft.position.copy(start).addScaledVector(unit, shaftLen * 0.5);
    arrow.shaft.quaternion.copy(quat);

    arrow.cone.position.copy(start).addScaledVector(unit, shaftLen + coneLen * 0.5);
    arrow.cone.quaternion.copy(quat);
}

function positionCurvedArrow(arrow, start, end, arcHeight = 0.075) {
    arrow.shaft.visible = false;
    arrow.cone.visible = true;
    arrow.root.visible = true;

    if (arrow.curveObj) {
        arrow.root.remove(arrow.curveObj);
        disposeObject3D(arrow.curveObj);
        arrow.curveObj = null;
    }

    const mid = new THREE.Vector3(
        (start.x + end.x) * 0.5,
        Math.max(start.y, end.y) + arcHeight,
        (start.z + end.z) * 0.5
    );
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const points = curve.getPoints(20);
    const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
    const lineMat = new THREE.LineBasicMaterial({
        color: arrow.mat.color,
        transparent: true,
        opacity: 0.9,
    });
    const line = new THREE.Line(lineGeo, lineMat);
    arrow.curveObj = line;
    arrow.root.add(line);

    const tangent = curve.getTangent(1).normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
    arrow.cone.position.copy(end).addScaledVector(tangent, -0.006);
    arrow.cone.quaternion.copy(quat);
}

export function createLinkedListScene() {
    const group = new THREE.Group();
    const nodesGroup = new THREE.Group();
    const arrowsGroup = new THREE.Group();
    const pointersGroup = new THREE.Group();
    const noneGroup = new THREE.Group();
    group.add(nodesGroup, arrowsGroup, pointersGroup, noneGroup);

    const boxGeo = new RoundedBoxGeometry(BOX_W, BOX_H, BOX_D, 3, 0.008);

    // State maps keyed by node __id
    const nodeEntries = new Map(); // id -> { id, root, mesh, mat, labelObj, x, y, targetX, targetY, spawnAt, deadAt, isDead, label }
    const nextArrows = new Map(); // id -> { arrow, targetId, fromEnd, toEnd, currentEnd, animStart, isBackward }
    const prevArrows = new Map(); // id -> { arrow, targetId }
    const pointerEntries = new Map(); // name -> { root, coneMat, labelObj, fromPos, toPos, currentPos, animStart }
    let orderedIds = [];

    // "None" terminator box at end of list
    const noneMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.6,
        metalness: 0.1,
        transparent: true,
        opacity: 0.75,
    });
    const noneGeo = new RoundedBoxGeometry(0.052, 0.036, 0.032, 2, 0.006);
    const noneMesh = new THREE.Mesh(noneGeo, noneMat);
    const noneLabel = makeLabel("None", {
        fontSize: "10px",
        color: "#94a3b8",
        border: "1px solid rgba(148,163,184,0.3)",
    });
    noneLabel.position.set(0, 0, 0.022);
    noneMesh.add(noneLabel);
    noneGroup.add(noneMesh);
    noneGroup.visible = false;

    function clearAll() {
        for (const entry of nodeEntries.values()) {
            nodesGroup.remove(entry.root);
            disposeObject3D(entry.root);
        }
        nodeEntries.clear();

        for (const a of nextArrows.values()) {
            arrowsGroup.remove(a.arrow.root);
            disposeObject3D(a.arrow.root);
        }
        nextArrows.clear();

        for (const a of prevArrows.values()) {
            arrowsGroup.remove(a.arrow.root);
            disposeObject3D(a.arrow.root);
        }
        prevArrows.clear();

        for (const p of pointerEntries.values()) {
            pointersGroup.remove(p.root);
            disposeObject3D(p.root);
        }
        pointerEntries.clear();
        orderedIds = [];
        noneGroup.visible = false;
    }

    function computeOrder(nodes, roots) {
        const nextOrder = [];
        const seen = new Set();

        // Keep existing alive nodes in their stable order first so reverse-list arrows swing clearly
        for (const id of orderedIds) {
            if (nodes.has(id) && !seen.has(id)) {
                seen.add(id);
                nextOrder.push(id);
            }
        }

        // Traverse from roots to append any newly created nodes in chain order
        for (const rid of roots) {
            let cur = rid;
            let guard = 0;
            while (cur !== null && cur !== undefined && nodes.has(cur) && guard < 100) {
                if (!seen.has(cur)) {
                    seen.add(cur);
                    nextOrder.push(cur);
                }
                const n = nodes.get(cur);
                cur = n.next ?? null;
                guard += 1;
            }
        }

        // Any remaining disconnected nodes
        for (const id of nodes.keys()) {
            if (!seen.has(id)) {
                seen.add(id);
                nextOrder.push(id);
            }
        }

        orderedIds = nextOrder;
        return orderedIds;
    }

    function update(stepState) {
        const vars = stepState?.vars;
        const lineText = stepState?.lineText || "";
        const now = performance.now();
        const instant = prefersReducedMotion();

        const { nodes, roots, pointers } = collectNodes(vars, "linkedlist");

        if (nodes.size === 0 && nodeEntries.size === 0) {
            noneGroup.visible = false;
            return;
        }

        const aliveOrder = computeOrder(nodes, roots);
        const total = Math.max(1, aliveOrder.length);
        const startX = -((total - 1) * STEP_X) / 2;

        // Position alive nodes
        aliveOrder.forEach((id, idx) => {
            const data = nodes.get(id);
            const targetX = startX + idx * STEP_X;
            const targetY = 0;

            let entry = nodeEntries.get(id);
            if (!entry) {
                const root = new THREE.Group();
                const mat = new THREE.MeshStandardMaterial({
                    color: 0x1e293b,
                    roughness: 0.35,
                    metalness: 0.15,
                    transparent: true,
                    opacity: 1,
                });
                const mesh = new THREE.Mesh(boxGeo, mat);
                const labelObj = makeLabel(data.label, {
                    fontSize: "12px",
                    fontWeight: "700",
                    color: "#f8fafc",
                    background: "rgba(15, 23, 42, 0.88)",
                });
                labelObj.position.set(0, 0, BOX_D * 0.58);
                root.add(mesh, labelObj);
                root.position.set(targetX, targetY, 0);
                root.scale.setScalar(instant ? 1 : 0.2);
                nodesGroup.add(root);

                entry = {
                    id,
                    root,
                    mesh,
                    mat,
                    labelObj,
                    x: targetX,
                    y: targetY,
                    targetX,
                    targetY,
                    spawnAt: now,
                    deadAt: 0,
                    isDead: false,
                    label: data.label,
                };
                nodeEntries.set(id, entry);
            } else {
                if (entry.isDead) {
                    entry.isDead = false;
                    entry.mat.opacity = 1;
                }
                entry.targetX = targetX;
                entry.targetY = targetY;
                if (entry.label !== data.label) {
                    entry.label = data.label;
                    entry.labelObj.element.textContent = data.label;
                }
            }
        });

        // Mark unreachable nodes as garbage (grey + slide down)
        for (const [id, entry] of nodeEntries.entries()) {
            if (!nodes.has(id) && !entry.isDead) {
                entry.isDead = true;
                entry.deadAt = now;
                entry.targetY = -0.095;
                entry.mat.color.setHex(0x64748b);
            }
        }

        // Highlight nodes whose active pointer variable is mentioned on the current line
        const highlightedIds = new Set();
        for (const [varName, targetId] of pointers.entries()) {
            if (isVarMentioned(lineText, varName)) {
                highlightedIds.add(targetId);
            }
        }
        for (const [id, entry] of nodeEntries.entries()) {
            if (entry.isDead) continue;
            if (highlightedIds.has(id)) {
                entry.mat.color.setHex(0x0284c7);
                entry.mat.emissive.setHex(0x0369a1);
                entry.mat.emissiveIntensity = 0.45;
            } else {
                entry.mat.color.setHex(0x1e293b);
                entry.mat.emissive.setHex(0x000000);
                entry.mat.emissiveIntensity = 0;
            }
        }

        // Position "None" terminator box at right end
        const noneX = startX + total * STEP_X;
        noneGroup.visible = aliveOrder.length > 0;
        noneGroup.position.set(noneX, 0, 0);

        // Update next arrows (with swing animation when target changes)
        for (const [id, a] of nextArrows.entries()) {
            if (!nodes.has(id)) {
                arrowsGroup.remove(a.arrow.root);
                disposeObject3D(a.arrow.root);
                nextArrows.delete(id);
            }
        }

        aliveOrder.forEach((id) => {
            const data = nodes.get(id);
            const srcEntry = nodeEntries.get(id);
            const targetId = data.next ?? null;

            let endVec;
            let isBackward = false;
            if (targetId !== null && nodeEntries.has(targetId)) {
                const dstEntry = nodeEntries.get(targetId);
                if (dstEntry.targetX <= srcEntry.targetX) {
                    isBackward = true;
                    endVec = new THREE.Vector3(dstEntry.targetX, BOX_H * 0.55, 0);
                } else {
                    endVec = new THREE.Vector3(dstEntry.targetX - BOX_W * 0.52, 0, 0);
                }
            } else {
                // Point toward None (or short down-right stub if not last node)
                const isLast = aliveOrder[aliveOrder.length - 1] === id;
                endVec = isLast
                    ? new THREE.Vector3(noneX - 0.028, 0, 0)
                    : new THREE.Vector3(srcEntry.targetX + BOX_W * 0.5 + 0.032, -0.026, 0);
            }

            const existing = nextArrows.get(id);
            if (!existing) {
                const arrow = createArrowMesh("#38bdf8");
                arrowsGroup.add(arrow.root);
                nextArrows.set(id, {
                    arrow,
                    targetId,
                    fromEnd: endVec.clone(),
                    toEnd: endVec.clone(),
                    currentEnd: endVec.clone(),
                    animStart: instant ? 0 : now,
                    isBackward,
                });
            } else {
                if (existing.targetId !== targetId) {
                    existing.targetId = targetId;
                    existing.fromEnd = existing.currentEnd.clone();
                    existing.toEnd = endVec.clone();
                    existing.animStart = instant ? 0 : now;
                } else {
                    existing.toEnd.copy(endVec);
                }
                existing.isBackward = isBackward;
            }
        });

        // Update prev arrows for doubly-linked lists
        for (const [id, a] of prevArrows.entries()) {
            if (!nodes.has(id) || nodes.get(id).prev == null) {
                arrowsGroup.remove(a.arrow.root);
                disposeObject3D(a.arrow.root);
                prevArrows.delete(id);
            }
        }
        aliveOrder.forEach((id) => {
            const data = nodes.get(id);
            if (!data.doubly || data.prev == null || !nodeEntries.has(data.prev)) return;
            const srcEntry = nodeEntries.get(id);
            const dstEntry = nodeEntries.get(data.prev);
            const start = new THREE.Vector3(srcEntry.targetX - BOX_W * 0.5, -0.016, 0);
            const end = new THREE.Vector3(dstEntry.targetX + BOX_W * 0.52, -0.016, 0);

            let prevItem = prevArrows.get(id);
            if (!prevItem) {
                const arrow = createArrowMesh("#94a3b8", 0.0018);
                arrowsGroup.add(arrow.root);
                prevItem = { arrow, targetId: data.prev };
                prevArrows.set(id, prevItem);
            }
            positionStraightArrow(prevItem.arrow, start, end);
        });

        // Update pointers (stack multiple pointers on the same node)
        const byNode = new Map();
        for (const [varName, targetId] of pointers.entries()) {
            if (!nodeEntries.has(targetId)) continue;
            if (!byNode.has(targetId)) byNode.set(targetId, []);
            byNode.get(targetId).push(varName);
        }

        const activePtrNames = new Set();
        let colorIdx = 0;
        for (const [targetId, names] of byNode.entries()) {
            const nodeEntry = nodeEntries.get(targetId);
            names.forEach((varName, stackIdx) => {
                activePtrNames.add(varName);
                const targetPos = new THREE.Vector3(
                    nodeEntry.targetX,
                    BOX_H * 0.5 + 0.028 + stackIdx * 0.036,
                    0
                );
                let ptr = pointerEntries.get(varName);
                if (!ptr) {
                    const colorHex = getPtrColor(varName, colorIdx++);
                    const root = new THREE.Group();
                    const coneMat = new THREE.MeshStandardMaterial({
                        color: new THREE.Color(colorHex),
                        roughness: 0.3,
                    });
                    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.018, 10), coneMat);
                    cone.rotation.x = Math.PI;
                    const labelObj = makeLabel(varName, {
                        fontSize: "11px",
                        fontWeight: "700",
                        color: colorHex,
                        border: `1px solid ${colorHex}`,
                        background: "rgba(9, 13, 20, 0.92)",
                    });
                    labelObj.position.set(0, 0.018, 0);
                    root.add(cone, labelObj);
                    root.position.copy(targetPos);
                    pointersGroup.add(root);

                    ptr = {
                        root,
                        coneMat,
                        labelObj,
                        fromPos: targetPos.clone(),
                        toPos: targetPos.clone(),
                        currentPos: targetPos.clone(),
                        animStart: 0,
                    };
                    pointerEntries.set(varName, ptr);
                } else if (ptr.toPos.distanceToSquared(targetPos) > 1e-6) {
                    ptr.fromPos.copy(ptr.currentPos);
                    ptr.toPos.copy(targetPos);
                    ptr.animStart = instant ? 0 : now;
                }
            });
        }

        for (const [name, ptr] of pointerEntries.entries()) {
            if (!activePtrNames.has(name)) {
                pointersGroup.remove(ptr.root);
                disposeObject3D(ptr.root);
                pointerEntries.delete(name);
            }
        }
    }

    function tick() {
        const now = performance.now();
        const instant = prefersReducedMotion();

        for (const entry of nodeEntries.values()) {
            // Smooth x/y lerp
            entry.x += (entry.targetX - entry.x) * 0.25;
            entry.y += (entry.targetY - entry.y) * 0.22;
            entry.root.position.set(entry.x, entry.y, 0);

            if (!entry.isDead) {
                const tSpawn = instant ? 1 : Math.min(1, (now - entry.spawnAt) / 220);
                const s = 0.2 + 0.8 * easeOutCubic(tSpawn);
                entry.root.scale.setScalar(s);
            } else {
                const tDead = instant ? 1 : Math.min(1, (now - entry.deadAt) / GARBAGE_MS);
                entry.mat.opacity = 1 - 0.65 * easeOutCubic(tDead);
            }
        }

        for (const [id, item] of nextArrows.entries()) {
            const src = nodeEntries.get(id);
            if (!src) continue;
            const t = instant || item.animStart === 0 ? 1 : Math.min(1, (now - item.animStart) / SWING_MS);
            const k = easeOutCubic(t);
            item.currentEnd.lerpVectors(item.fromEnd, item.toEnd, k);

            const start = item.isBackward
                ? new THREE.Vector3(src.x, BOX_H * 0.55, 0)
                : new THREE.Vector3(src.x + BOX_W * 0.5, src.y, 0);

            if (item.isBackward) {
                const dist = Math.abs(item.currentEnd.x - start.x);
                positionCurvedArrow(item.arrow, start, item.currentEnd, 0.055 + dist * 0.14);
            } else {
                positionStraightArrow(item.arrow, start, item.currentEnd);
            }
        }

        for (const ptr of pointerEntries.values()) {
            const t = instant || ptr.animStart === 0 ? 1 : Math.min(1, (now - ptr.animStart) / ANIM_MS);
            ptr.currentPos.lerpVectors(ptr.fromPos, ptr.toPos, easeOutCubic(t));
            ptr.root.position.copy(ptr.currentPos);
        }
    }

    function dispose() {
        clearAll();
        boxGeo.dispose();
        noneGeo.dispose();
        noneMat.dispose();
    }

    return { group, update, tick, dispose };
}
