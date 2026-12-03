import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { collectNodes } from "./detect";
import { disposeObject3D, easeOutCubic, makeLabel, prefersReducedMotion } from "./sceneUtils";

const MAX_NODES = 63;
const NODE_W = 0.056;
const NODE_H = 0.044;
const NODE_D = 0.036;
const X_STEP = 0.088;
const Y_STEP = 0.105;
const ANIM_MS = 240;

const VISIT_LIST_NAMES = ["result", "res", "order", "output", "ans", "path", "visited"];
const PTR_COLORS = ["#10b981", "#06b6d4", "#f59e0b", "#a855f7", "#f43f5e"];

function isVarMentioned(lineText, varName) {
    if (!lineText || !varName) return false;
    const escaped = varName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`\\b${escaped}\\b`).test(lineText);
}

function findVisitList(vars) {
    if (!vars || typeof vars !== "object") return null;
    for (const name of VISIT_LIST_NAMES) {
        const val = vars[name];
        if (Array.isArray(val) && val.length > 0 && val.every((x) => typeof x !== "object" || x === null)) {
            return { name, items: val.map((x) => String(x)) };
        }
    }
    return null;
}

export function createTreeScene() {
    const group = new THREE.Group();
    const nodesGroup = new THREE.Group();
    const edgesGroup = new THREE.Group();
    const ghostsGroup = new THREE.Group();
    const pointersGroup = new THREE.Group();
    const hudGroup = new THREE.Group();
    group.add(edgesGroup, ghostsGroup, nodesGroup, pointersGroup, hudGroup);

    const boxGeo = new RoundedBoxGeometry(NODE_W, NODE_H, NODE_D, 3, 0.008);
    const ghostGeo = new THREE.SphereGeometry(0.011, 12, 12);
    const edgeGeo = new THREE.CylinderGeometry(0.0022, 0.0022, 1, 8);

    const nodeEntries = new Map(); // id -> { root, mat, labelObj, x, y, targetX, targetY, spawnAt, label }
    const edgeEntries = new Map(); // "parent->child" -> { mesh, mat, parentId, childId, spawnAt }
    const pointerEntries = new Map(); // varName -> { root, labelObj, fromPos, toPos, currentPos, animStart }
    let visitStripLabel = null;
    let capLabel = null;

    function clearGroup(target) {
        while (target.children.length > 0) {
            const c = target.children[0];
            target.remove(c);
            disposeObject3D(c);
        }
    }

    function clearAll() {
        clearGroup(nodesGroup);
        clearGroup(edgesGroup);
        clearGroup(ghostsGroup);
        clearGroup(pointersGroup);
        clearGroup(hudGroup);
        nodeEntries.clear();
        edgeEntries.clear();
        pointerEntries.clear();
        visitStripLabel = null;
        capLabel = null;
    }

    /**
     * Computes tidy layout for up to MAX_NODES nodes.
     * Binary trees use in-order x with ghost slots when one child is missing.
     * N-ary trees center parents over their children.
     */
    function computeLayout(nodes, roots) {
        const positions = new Map(); // id -> { x, y }
        const edges = []; // { parentId, childId }
        const ghosts = []; // { parentId, side: "left"|"right", x, y }
        const included = new Set();
        let truncated = false;

        if (roots.length === 0 || nodes.size === 0) {
            return { positions, edges, ghosts, truncated, minY: 0 };
        }

        // BFS to enforce MAX_NODES cap cleanly by level
        const queue = [roots[0]];
        const bfsSeen = new Set([roots[0]]);
        while (queue.length > 0 && included.size < MAX_NODES) {
            const id = queue.shift();
            if (!nodes.has(id)) continue;
            included.add(id);
            const n = nodes.get(id);
            if (n.kind === "bintree") {
                if (n.left != null && !bfsSeen.has(n.left)) {
                    bfsSeen.add(n.left);
                    queue.push(n.left);
                }
                if (n.right != null && !bfsSeen.has(n.right)) {
                    bfsSeen.add(n.right);
                    queue.push(n.right);
                }
            } else if (n.kind === "tree") {
                for (const cid of n.children || []) {
                    if (!bfsSeen.has(cid)) {
                        bfsSeen.add(cid);
                        queue.push(cid);
                    }
                }
            }
        }
        if (nodes.size > included.size) truncated = true;

        let cursorX = 0;
        let maxDepth = 0;
        const visitedLayout = new Set();

        function layoutNode(id, depth) {
            if (!included.has(id) || visitedLayout.has(id)) return null;
            visitedLayout.add(id);
            if (depth > maxDepth) maxDepth = depth;
            const n = nodes.get(id);

            if (n.kind === "bintree") {
                const hasLeft = n.left != null && included.has(n.left);
                const hasRight = n.right != null && included.has(n.right);

                if (hasLeft) {
                    layoutNode(n.left, depth + 1);
                    edges.push({ parentId: id, childId: n.left });
                } else if (hasRight) {
                    // Ghost left slot
                    const gx = cursorX * X_STEP;
                    const gy = -(depth + 1) * Y_STEP;
                    ghosts.push({ parentId: id, x: gx, y: gy });
                    cursorX += 1;
                }

                const myX = cursorX * X_STEP;
                const myY = -depth * Y_STEP;
                cursorX += 1;
                positions.set(id, { x: myX, y: myY });

                if (hasRight) {
                    layoutNode(n.right, depth + 1);
                    edges.push({ parentId: id, childId: n.right });
                } else if (hasLeft) {
                    // Ghost right slot
                    const gx = cursorX * X_STEP;
                    const gy = -(depth + 1) * Y_STEP;
                    ghosts.push({ parentId: id, x: gx, y: gy });
                    cursorX += 1;
                }
                return myX;
            }

            // N-ary tree
            const childXs = [];
            for (const cid of n.children || []) {
                if (included.has(cid) && !visitedLayout.has(cid)) {
                    const cx = layoutNode(cid, depth + 1);
                    if (cx !== null) childXs.push(cx);
                    edges.push({ parentId: id, childId: cid });
                }
            }
            let myX;
            if (childXs.length > 0) {
                myX = (childXs[0] + childXs[childXs.length - 1]) * 0.5;
            } else {
                myX = cursorX * X_STEP;
                cursorX += 1;
            }
            const myY = -depth * Y_STEP;
            positions.set(id, { x: myX, y: myY });
            return myX;
        }

        layoutNode(roots[0], 0);

        // Center horizontally & shift vertically so tree sits comfortably upright
        let minX = Infinity;
        let maxX = -Infinity;
        for (const p of positions.values()) {
            if (p.x < minX) minX = p.x;
            if (p.x > maxX) maxX = p.x;
        }
        for (const g of ghosts) {
            if (g.x < minX) minX = g.x;
            if (g.x > maxX) maxX = g.x;
        }
        const offsetX = Number.isFinite(minX) ? -(minX + maxX) * 0.5 : 0;
        const offsetY = (maxDepth * Y_STEP) * 0.45 + 0.04;

        for (const p of positions.values()) {
            p.x += offsetX;
            p.y += offsetY;
        }
        for (const g of ghosts) {
            g.x += offsetX;
            g.y += offsetY;
        }

        const minY = -maxDepth * Y_STEP + offsetY;
        return { positions, edges, ghosts, truncated, minY };
    }

    function update(stepState) {
        const vars = stepState?.vars;
        const lineText = stepState?.lineText || "";
        const now = performance.now();
        const instant = prefersReducedMotion();

        const bin = collectNodes(vars, "bintree");
        const nary = bin.nodes.size > 0 ? bin : collectNodes(vars, "tree");
        const { nodes, roots, pointers } = nary;

        if (nodes.size === 0) {
            clearAll();
            return;
        }

        const { positions, edges, ghosts, truncated, minY } = computeLayout(nodes, roots);
        const visit = findVisitList(vars);
        const visitedSet = new Set(visit ? visit.items : []);

        // Remove nodes no longer in layout
        for (const [id, entry] of nodeEntries.entries()) {
            if (!positions.has(id)) {
                nodesGroup.remove(entry.root);
                disposeObject3D(entry.root);
                nodeEntries.delete(id);
            }
        }

        // Highlight nodes referenced by active pointer mentioned on current line
        const linePtrIds = new Set();
        for (const [varName, targetId] of pointers.entries()) {
            if (isVarMentioned(lineText, varName)) {
                linePtrIds.add(targetId);
            }
        }

        for (const [id, pos] of positions.entries()) {
            const data = nodes.get(id);
            let entry = nodeEntries.get(id);
            if (!entry) {
                const root = new THREE.Group();
                const mat = new THREE.MeshStandardMaterial({
                    color: 0x1e293b,
                    roughness: 0.35,
                    metalness: 0.15,
                });
                const mesh = new THREE.Mesh(boxGeo, mat);
                const labelObj = makeLabel(data.label, {
                    fontSize: "12px",
                    fontWeight: "700",
                    color: "#f8fafc",
                    background: "rgba(15, 23, 42, 0.9)",
                });
                labelObj.position.set(0, 0, NODE_D * 0.6);
                root.add(mesh, labelObj);
                root.position.set(pos.x, pos.y, 0);
                root.scale.setScalar(instant ? 1 : 0.2);
                nodesGroup.add(root);

                entry = {
                    id,
                    root,
                    mat,
                    labelObj,
                    x: pos.x,
                    y: pos.y,
                    targetX: pos.x,
                    targetY: pos.y,
                    spawnAt: now,
                    label: data.label,
                };
                nodeEntries.set(id, entry);
            } else {
                entry.targetX = pos.x;
                entry.targetY = pos.y;
                if (entry.label !== data.label) {
                    entry.label = data.label;
                    entry.labelObj.element.textContent = data.label;
                }
            }

            const isVisited = visitedSet.has(data.label);
            const isHighlighted = linePtrIds.has(id);
            if (isHighlighted) {
                entry.mat.color.setHex(0x0284c7);
                entry.mat.emissive.setHex(0x0369a1);
                entry.mat.emissiveIntensity = 0.45;
            } else if (isVisited) {
                entry.mat.color.setHex(0x059669);
                entry.mat.emissive.setHex(0x047857);
                entry.mat.emissiveIntensity = 0.3;
            } else {
                entry.mat.color.setHex(0x1e293b);
                entry.mat.emissive.setHex(0x000000);
                entry.mat.emissiveIntensity = 0;
            }
        }

        // Update edges
        const activeEdgeKeys = new Set();
        for (const e of edges) {
            const key = `${e.parentId}->${e.childId}`;
            activeEdgeKeys.add(key);
            if (!edgeEntries.has(key)) {
                const mat = new THREE.MeshStandardMaterial({
                    color: 0x475569,
                    roughness: 0.5,
                });
                const mesh = new THREE.Mesh(edgeGeo, mat);
                edgesGroup.add(mesh);
                edgeEntries.set(key, {
                    mesh,
                    mat,
                    parentId: e.parentId,
                    childId: e.childId,
                    spawnAt: instant ? 0 : now,
                });
            }
        }
        for (const [key, item] of edgeEntries.entries()) {
            if (!activeEdgeKeys.has(key)) {
                edgesGroup.remove(item.mesh);
                disposeObject3D(item.mesh);
                edgeEntries.delete(key);
            }
        }

        // Update ghost stubs for missing binary child next to an existing one
        clearGroup(ghostsGroup);
        for (const g of ghosts) {
            const pPos = positions.get(g.parentId);
            if (!pPos) continue;
            const stubMat = new THREE.MeshStandardMaterial({
                color: 0x475569,
                transparent: true,
                opacity: 0.32,
                roughness: 0.7,
            });
            const stub = new THREE.Mesh(ghostGeo, stubMat);
            stub.position.set(g.x, g.y, 0);
            ghostsGroup.add(stub);

            const lineGeo = new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(pPos.x, pPos.y, 0),
                new THREE.Vector3(g.x, g.y, 0),
            ]);
            const lineMat = new THREE.LineDashedMaterial({
                color: 0x64748b,
                dashSize: 0.01,
                gapSize: 0.008,
                transparent: true,
                opacity: 0.45,
            });
            const line = new THREE.Line(lineGeo, lineMat);
            line.computeLineDistances();
            ghostsGroup.add(line);
        }

        // Update pointers
        const byNode = new Map();
        for (const [varName, targetId] of pointers.entries()) {
            if (!positions.has(targetId)) continue;
            if (!byNode.has(targetId)) byNode.set(targetId, []);
            byNode.get(targetId).push(varName);
        }

        const activePtrs = new Set();
        let colorIdx = 0;
        for (const [targetId, names] of byNode.entries()) {
            const pos = positions.get(targetId);
            names.forEach((varName, stackIdx) => {
                activePtrs.add(varName);
                const targetPos = new THREE.Vector3(
                    pos.x,
                    pos.y + NODE_H * 0.5 + 0.025 + stackIdx * 0.034,
                    0
                );
                let ptr = pointerEntries.get(varName);
                if (!ptr) {
                    const colorHex = PTR_COLORS[colorIdx++ % PTR_COLORS.length];
                    const root = new THREE.Group();
                    const coneMat = new THREE.MeshStandardMaterial({
                        color: new THREE.Color(colorHex),
                        roughness: 0.3,
                    });
                    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.016, 10), coneMat);
                    cone.rotation.x = Math.PI;
                    const labelObj = makeLabel(varName, {
                        fontSize: "10px",
                        fontWeight: "700",
                        color: colorHex,
                        border: `1px solid ${colorHex}`,
                        background: "rgba(9, 13, 20, 0.92)",
                    });
                    labelObj.position.set(0, 0.016, 0);
                    root.add(cone, labelObj);
                    root.position.copy(targetPos);
                    pointersGroup.add(root);

                    ptr = {
                        root,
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
            if (!activePtrs.has(name)) {
                pointersGroup.remove(ptr.root);
                disposeObject3D(ptr.root);
                pointerEntries.delete(name);
            }
        }

        // Visit order strip & 63-node cap notice
        if (visit && visit.items.length > 0) {
            const text = `${visit.name}: ${visit.items.join("  →  ")}`;
            if (!visitStripLabel) {
                visitStripLabel = makeLabel(text, {
                    fontSize: "11px",
                    color: "#34d399",
                    border: "1px solid rgba(52, 211, 153, 0.45)",
                    background: "rgba(6, 78, 59, 0.45)",
                    padding: "3px 10px",
                });
                hudGroup.add(visitStripLabel);
            } else {
                visitStripLabel.element.textContent = text;
            }
            visitStripLabel.position.set(0, minY - 0.075, 0);
            visitStripLabel.visible = true;
        } else if (visitStripLabel) {
            visitStripLabel.visible = false;
        }

        if (truncated || nary.truncated) {
            if (!capLabel) {
                capLabel = makeLabel("Showing first 63 nodes", {
                    fontSize: "11px",
                    color: "#fbbf24",
                    border: "1px solid rgba(251, 191, 36, 0.45)",
                    background: "rgba(120, 53, 15, 0.45)",
                });
                hudGroup.add(capLabel);
            }
            capLabel.position.set(0, minY - (visit ? 0.115 : 0.075), 0);
            capLabel.visible = true;
        } else if (capLabel) {
            capLabel.visible = false;
        }
    }

    function tick() {
        const now = performance.now();
        const instant = prefersReducedMotion();

        for (const entry of nodeEntries.values()) {
            entry.x += (entry.targetX - entry.x) * 0.25;
            entry.y += (entry.targetY - entry.y) * 0.25;
            entry.root.position.set(entry.x, entry.y, 0);

            const tSpawn = instant ? 1 : Math.min(1, (now - entry.spawnAt) / ANIM_MS);
            entry.root.scale.setScalar(0.2 + 0.8 * easeOutCubic(tSpawn));
        }

        const up = new THREE.Vector3(0, 1, 0);
        for (const item of edgeEntries.values()) {
            const p = nodeEntries.get(item.parentId);
            const c = nodeEntries.get(item.childId);
            if (!p || !c) continue;

            const tGrow = instant || item.spawnAt === 0 ? 1 : Math.min(1, (now - item.spawnAt) / ANIM_MS);
            const k = easeOutCubic(tGrow);

            const start = new THREE.Vector3(p.x, p.y, 0);
            const fullEnd = new THREE.Vector3(c.x, c.y, 0);
            const curEnd = new THREE.Vector3().lerpVectors(start, fullEnd, k);

            const dir = new THREE.Vector3().subVectors(curEnd, start);
            const len = dir.length();
            if (len < 0.002) {
                item.mesh.visible = false;
                continue;
            }
            item.mesh.visible = true;
            item.mesh.scale.set(1, len, 1);
            item.mesh.position.copy(start).addScaledVector(dir, 0.5);
            item.mesh.quaternion.setFromUnitVectors(up, dir.normalize());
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
        ghostGeo.dispose();
        edgeGeo.dispose();
    }

    return { group, update, tick, dispose };
}
