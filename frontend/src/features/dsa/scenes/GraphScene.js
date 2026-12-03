import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { extractGraph } from "./detect";
import { disposeObject3D, makeLabel, prefersReducedMotion } from "./sceneUtils";

const MAX_NODES = 40;
const NODE_RADIUS = 0.025;
const LAYOUT_R = 0.165;

function seededRandom(seed) {
    let s = seed >>> 0;
    return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
    };
}

function computeGraphPositions(nodes, edges) {
    const n = nodes.length;
    const pos = new Map();
    if (n === 0) return pos;

    if (n <= 12) {
        const r = n <= 4 ? 0.12 : LAYOUT_R;
        nodes.forEach((id, idx) => {
            const angle = Math.PI * 0.5 - (idx / n) * Math.PI * 2;
            pos.set(id, {
                x: Math.cos(angle) * r - 0.04,
                y: Math.sin(angle) * r,
            });
        });
        return pos;
    }

    // Deterministic seeded force layout (150 iterations) for n > 12
    const rand = seededRandom(42);
    const coords = nodes.map((_, idx) => {
        const angle = (idx / n) * Math.PI * 2;
        return {
            x: Math.cos(angle) * 0.14 + (rand() - 0.5) * 0.03,
            y: Math.sin(angle) * 0.14 + (rand() - 0.5) * 0.03,
            vx: 0,
            vy: 0,
        };
    });
    const idxById = new Map(nodes.map((id, i) => [id, i]));
    const kRepel = 0.0018;
    const kSpring = 0.08;
    const targetLen = 0.095;

    for (let iter = 0; iter < 150; iter++) {
        for (let i = 0; i < n; i++) {
            for (let j = i + 1; j < n; j++) {
                const dx = coords[i].x - coords[j].x;
                const dy = coords[i].y - coords[j].y;
                const distSq = dx * dx + dy * dy + 1e-4;
                const dist = Math.sqrt(distSq);
                const f = kRepel / distSq;
                const fx = (dx / dist) * f;
                const fy = (dy / dist) * f;
                coords[i].vx += fx;
                coords[i].vy += fy;
                coords[j].vx -= fx;
                coords[j].vy -= fy;
            }
        }
        for (const e of edges) {
            const a = idxById.get(e.from);
            const b = idxById.get(e.to);
            if (a === undefined || b === undefined || a === b) continue;
            const dx = coords[b].x - coords[a].x;
            const dy = coords[b].y - coords[a].y;
            const dist = Math.sqrt(dx * dx + dy * dy) || 1e-3;
            const f = (dist - targetLen) * kSpring;
            const fx = (dx / dist) * f;
            const fy = (dy / dist) * f;
            coords[a].vx += fx;
            coords[a].vy += fy;
            coords[b].vx -= fx;
            coords[b].vy -= fy;
        }
        for (let i = 0; i < n; i++) {
            coords[i].vx = (coords[i].vx - coords[i].x * 0.03) * 0.8;
            coords[i].vy = (coords[i].vy - coords[i].y * 0.03) * 0.8;
            coords[i].x = Math.max(-0.24, Math.min(0.16, coords[i].x + coords[i].vx));
            coords[i].y = Math.max(-0.2, Math.min(0.2, coords[i].y + coords[i].vy));
        }
    }

    nodes.forEach((id, i) => pos.set(id, { x: coords[i].x, y: coords[i].y }));
    return pos;
}

export function createGraphScene() {
    const group = new THREE.Group();
    const edgesGroup = new THREE.Group();
    const nodesGroup = new THREE.Group();
    const frontierGroup = new THREE.Group();
    const hudGroup = new THREE.Group();
    group.add(edgesGroup, nodesGroup, frontierGroup, hudGroup);

    const nodeGeo = new THREE.SphereGeometry(NODE_RADIUS, 18, 18);
    const arrowGeo = new THREE.ConeGeometry(0.006, 0.014, 10);
    const tokenGeo = new RoundedBoxGeometry(0.036, 0.028, 0.02, 2, 0.004);

    let cachedLayoutKey = "";
    let cachedPositions = new Map();
    const nodeEntries = new Map(); // id -> { root, mesh, mat, labelObj, extraLabel }
    let currentNodeId = null;
    let prevCurrentId = null;
    let prevFrontierSet = new Set();
    let capLabel = null;

    function clearGroup(target) {
        while (target.children.length > 0) {
            const c = target.children[0];
            target.remove(c);
            disposeObject3D(c);
        }
    }

    function clearAll() {
        clearGroup(edgesGroup);
        clearGroup(nodesGroup);
        clearGroup(frontierGroup);
        clearGroup(hudGroup);
        nodeEntries.clear();
        cachedLayoutKey = "";
        cachedPositions = new Map();
        currentNodeId = null;
        prevCurrentId = null;
        prevFrontierSet = new Set();
        capLabel = null;
    }

    function update(stepState) {
        const vars = stepState?.vars || {};
        const roles = stepState?.graphRoles || {};
        const extracted = extractGraph(vars, stepState?.selectedGraphName || null);

        if (!extracted || extracted.nodes.length === 0) {
            clearAll();
            return;
        }

        const truncated = extracted.nodes.length > MAX_NODES;
        const activeNodes = extracted.nodes.slice(0, MAX_NODES);
        const activeSet = new Set(activeNodes);
        const activeEdges = extracted.edges.filter(
            (e) => activeSet.has(e.from) && activeSet.has(e.to)
        );

        const layoutKey =
            activeNodes.join(",") + "|" + activeEdges.map((e) => `${e.from}-${e.to}`).join(",");
        if (layoutKey !== cachedLayoutKey) {
            cachedLayoutKey = layoutKey;
            cachedPositions = computeGraphPositions(activeNodes, activeEdges);
        }

        // Resolve role values
        const visitedRaw = roles.visited ? vars[roles.visited] : null;
        const visitedSet = new Set(
            Array.isArray(visitedRaw) ? visitedRaw.map((x) => String(x)) : []
        );

        const currentRaw = roles.current ? vars[roles.current] : null;
        const nextCurrentId =
            currentRaw !== null && currentRaw !== undefined && activeSet.has(String(currentRaw))
                ? String(currentRaw)
                : null;

        if (nextCurrentId !== currentNodeId) {
            prevCurrentId = currentNodeId;
            currentNodeId = nextCurrentId;
        }

        const frontierName = roles.frontier || "";
        const frontierRaw = frontierName ? vars[frontierName] : null;
        const frontierItems = Array.isArray(frontierRaw) ? frontierRaw.map((x) => String(x)) : [];
        const newFrontierItems = new Set(
            frontierItems.filter((x) => !prevFrontierSet.has(x))
        );
        prevFrontierSet = new Set(frontierItems);

        const extraRaw = roles.extra ? vars[roles.extra] : null;

        // Rebuild / update nodes
        for (const [id, entry] of nodeEntries.entries()) {
            if (!activeSet.has(id)) {
                nodesGroup.remove(entry.root);
                disposeObject3D(entry.root);
                nodeEntries.delete(id);
            }
        }

        for (const id of activeNodes) {
            const p = cachedPositions.get(id) || { x: 0, y: 0 };
            let entry = nodeEntries.get(id);
            if (!entry) {
                const root = new THREE.Group();
                const mat = new THREE.MeshStandardMaterial({
                    color: 0x334155,
                    roughness: 0.35,
                    metalness: 0.15,
                });
                const mesh = new THREE.Mesh(nodeGeo, mat);
                const labelObj = makeLabel(id, {
                    fontSize: "11px",
                    fontWeight: "700",
                    color: "#f8fafc",
                    background: "rgba(9, 13, 20, 0.85)",
                });
                labelObj.position.set(0, 0, NODE_RADIUS + 0.012);

                const extraLabel = makeLabel("", {
                    fontSize: "9px",
                    color: "#94a3b8",
                    background: "rgba(15, 23, 42, 0.82)",
                });
                extraLabel.position.set(0, -NODE_RADIUS - 0.022, 0);
                extraLabel.visible = false;

                root.add(mesh, labelObj, extraLabel);
                root.position.set(p.x, p.y, 0);
                nodesGroup.add(root);

                entry = { root, mesh, mat, labelObj, extraLabel };
                nodeEntries.set(id, entry);
            } else {
                entry.root.position.set(p.x, p.y, 0);
            }

            if (id === currentNodeId) {
                entry.mat.color.setHex(0xf59e0b);
                entry.mat.emissive.setHex(0xd97706);
                entry.mat.emissiveIntensity = 0.5;
            } else if (visitedSet.has(id)) {
                entry.mat.color.setHex(0x10b981);
                entry.mat.emissive.setHex(0x059669);
                entry.mat.emissiveIntensity = 0.28;
            } else if (prevFrontierSet.has(id)) {
                entry.mat.color.setHex(0x0ea5e9);
                entry.mat.emissive.setHex(0x0284c7);
                entry.mat.emissiveIntensity = 0.25;
            } else {
                entry.mat.color.setHex(0x334155);
                entry.mat.emissive.setHex(0x000000);
                entry.mat.emissiveIntensity = 0;
            }

            // Extra label (dist / depth / parent / level)
            let extraText = "";
            if (extraRaw && typeof extraRaw === "object" && !Array.isArray(extraRaw)) {
                if (id in extraRaw && extraRaw[id] !== null && extraRaw[id] !== undefined) {
                    extraText = `${roles.extra}:${extraRaw[id]}`;
                }
            } else if (Array.isArray(extraRaw)) {
                const idx = Number(id);
                if (Number.isInteger(idx) && idx >= 0 && idx < extraRaw.length) {
                    extraText = `${roles.extra}:${extraRaw[idx]}`;
                }
            }
            if (extraText) {
                entry.extraLabel.element.textContent = extraText;
                entry.extraLabel.visible = true;
            } else {
                entry.extraLabel.visible = false;
            }
        }

        // Rebuild edges
        clearGroup(edgesGroup);
        const drawnUndirected = new Set();
        const up = new THREE.Vector3(0, 1, 0);

        for (const e of activeEdges) {
            if (!extracted.directed) {
                const pairKey = [e.from, e.to].sort().join("--");
                if (drawnUndirected.has(pairKey)) continue;
                drawnUndirected.add(pairKey);
            }
            const p1 = cachedPositions.get(e.from);
            const p2 = cachedPositions.get(e.to);
            if (!p1 || !p2 || e.from === e.to) continue;

            const v1 = new THREE.Vector3(p1.x, p1.y, 0);
            const v2 = new THREE.Vector3(p2.x, p2.y, 0);
            const dir = new THREE.Vector3().subVectors(v2, v1);
            const len = dir.length();
            if (len < 0.01) continue;
            const unit = dir.clone().normalize();

            const start = v1.clone().addScaledVector(unit, NODE_RADIUS + 0.002);
            const end = v2.clone().addScaledVector(unit, -(NODE_RADIUS + 0.004));

            const isHot =
                (currentNodeId &&
                    ((e.from === prevCurrentId && e.to === currentNodeId) ||
                        (e.from === currentNodeId && newFrontierItems.has(e.to)))) ||
                false;

            const lineGeo = new THREE.BufferGeometry().setFromPoints([start, end]);
            const lineMat = new THREE.LineBasicMaterial({
                color: isHot ? 0x38bdf8 : 0x64748b,
                transparent: true,
                opacity: isHot ? 1 : 0.6,
            });
            edgesGroup.add(new THREE.Line(lineGeo, lineMat));

            if (extracted.directed) {
                const coneMat = new THREE.MeshBasicMaterial({
                    color: isHot ? 0x38bdf8 : 0x64748b,
                });
                const cone = new THREE.Mesh(arrowGeo, coneMat);
                cone.position.copy(end).addScaledVector(unit, -0.006);
                cone.quaternion.setFromUnitVectors(up, unit);
                edgesGroup.add(cone);
            }
        }

        // Frontier panel (queue horizontal row, stack vertical column) beside graph
        clearGroup(frontierGroup);
        if (frontierName) {
            const isStack = /stack/i.test(frontierName);
            const baseX = 0.22;
            const baseY = isStack ? -0.1 : 0.0;

            const header = makeLabel(
                `${frontierName} (${isStack ? "stack" : "queue"})`,
                {
                    fontSize: "10px",
                    color: "#38bdf8",
                    border: "1px solid rgba(56, 189, 248, 0.45)",
                }
            );
            header.position.set(baseX + (isStack ? 0 : 0.06), isStack ? 0.14 : 0.055, 0);
            frontierGroup.add(header);

            const visibleFrontier = frontierItems.slice(0, 8);
            visibleFrontier.forEach((val, idx) => {
                const mat = new THREE.MeshStandardMaterial({
                    color: idx === 0 && !isStack ? 0x0284c7 : 0x1e293b,
                    roughness: 0.4,
                });
                const box = new THREE.Mesh(tokenGeo, mat);
                const lbl = makeLabel(val, {
                    fontSize: "10px",
                    fontWeight: "700",
                    color: "#f8fafc",
                });
                lbl.position.set(0, 0, 0.015);
                box.add(lbl);
                if (isStack) {
                    box.position.set(baseX, baseY + idx * 0.036, 0);
                } else {
                    box.position.set(baseX + idx * 0.046, baseY, 0);
                }
                frontierGroup.add(box);
            });
        }

        if (truncated) {
            if (!capLabel) {
                capLabel = makeLabel("Showing first 40 nodes", {
                    fontSize: "11px",
                    color: "#fbbf24",
                    border: "1px solid rgba(251, 191, 36, 0.45)",
                });
                hudGroup.add(capLabel);
            }
            capLabel.position.set(-0.04, -0.22, 0);
            capLabel.visible = true;
        } else if (capLabel) {
            capLabel.visible = false;
        }
    }

    function tick() {
        if (prefersReducedMotion()) return;
        const pulse = 1 + 0.12 * Math.sin(performance.now() * 0.008);
        for (const [id, entry] of nodeEntries.entries()) {
            if (id === currentNodeId) {
                entry.mesh.scale.setScalar(pulse);
            } else {
                entry.mesh.scale.setScalar(1);
            }
        }
    }

    function dispose() {
        clearAll();
        nodeGeo.dispose();
        arrowGeo.dispose();
        tokenGeo.dispose();
    }

    return { group, update, tick, dispose };
}
