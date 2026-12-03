import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { extractGrid } from "./detect";
import { findGridDependencies } from "./safeExpr";
import { disposeObject3D, makeLabel } from "./sceneUtils";

const CELL_W = 0.044;
const STEP = 0.054;
const MIN_H = 0.014;
const MAX_H = 0.105;

const ROW_PTR_NAMES = ["i", "r", "row"];
const COL_PTR_NAMES = ["j", "c", "col"];

function getIntPtr(vars, names) {
    for (const n of names) {
        if (typeof vars[n] === "number" && Number.isInteger(vars[n])) {
            return vars[n];
        }
    }
    return null;
}

function findLcsStrings(vars, rows, cols) {
    const strings = Object.entries(vars || {}).filter(
        ([, v]) => typeof v === "string" && v.length > 0
    );
    if (strings.length < 2) return { rowStr: null, colStr: null };

    let rowStr = null;
    let colStr = null;
    const used = new Set();

    for (const [k, v] of strings) {
        if (v.length === rows - 1) {
            rowStr = v;
            used.add(k);
            break;
        }
    }
    for (const [k, v] of strings) {
        if (!used.has(k) && v.length === cols - 1) {
            colStr = v;
            break;
        }
    }
    return { rowStr, colStr };
}

function formatCellValue(v) {
    if (v === null || v === undefined) return "∅";
    if (typeof v === "boolean") return v ? "T" : "F";
    return String(v);
}

export function createGridScene() {
    const group = new THREE.Group();
    const cellsGroup = new THREE.Group();
    const headersGroup = new THREE.Group();
    const depsGroup = new THREE.Group();
    group.add(cellsGroup, headersGroup, depsGroup);

    const unitBoxGeo = new RoundedBoxGeometry(CELL_W, 1, CELL_W, 2, 0.004);
    const cellMeshes = new Map(); // "r,c" -> { mesh, mat, label, x, z, targetH, currentH }
    let cachedShapeKey = "";

    function clearGroup(target) {
        while (target.children.length > 0) {
            const c = target.children[0];
            target.remove(c);
            disposeObject3D(c);
        }
    }

    function clearAll() {
        clearGroup(cellsGroup);
        clearGroup(headersGroup);
        clearGroup(depsGroup);
        cellMeshes.clear();
        cachedShapeKey = "";
    }

    function update(stepState) {
        const vars = stepState?.vars || {};
        const prevVars = stepState?.previous?.vars || {};
        const showDependencies = stepState?.showDependencies !== false;
        const lineText = stepState?.pendingLineText || stepState?.lineText || "";

        const extracted = extractGrid(vars, stepState?.selectedGridName || null);
        if (!extracted || extracted.rows === 0 || extracted.cols === 0) {
            clearAll();
            return;
        }

        const { varName, rows, cols, data } = extracted;
        const prevData = Array.isArray(prevVars[varName]) ? prevVars[varName] : null;

        // Compute numeric max for scaling heights
        let maxNum = 1;
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < (data[r]?.length || 0); c++) {
                const v = data[r][c];
                if (typeof v === "number" && v > maxNum) maxNum = v;
            }
        }

        const shapeKey = `${varName}:${rows}x${cols}`;
        const offsetX = -((cols - 1) * STEP) / 2;
        const offsetZ = -((rows - 1) * STEP) / 2;

        if (shapeKey !== cachedShapeKey) {
            clearGroup(cellsGroup);
            cellMeshes.clear();
            cachedShapeKey = shapeKey;

            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    const x = offsetX + c * STEP;
                    const z = offsetZ + r * STEP;
                    const mat = new THREE.MeshStandardMaterial({
                        color: 0x1e293b,
                        roughness: 0.4,
                        metalness: 0.12,
                        transparent: true,
                        opacity: 1,
                    });
                    const mesh = new THREE.Mesh(unitBoxGeo, mat);
                    mesh.position.set(x, MIN_H * 0.5, z);
                    mesh.scale.set(1, MIN_H, 1);

                    const label = makeLabel("", {
                        fontSize: "10px",
                        fontWeight: "700",
                        color: "#f8fafc",
                        background: "rgba(9, 13, 20, 0.86)",
                        padding: "1px 4px",
                    });
                    cellsGroup.add(mesh, label);
                    cellMeshes.set(`${r},${c}`, {
                        mesh,
                        mat,
                        label,
                        x,
                        z,
                        targetH: MIN_H,
                        currentH: MIN_H,
                    });
                }
            }
        }

        // Row & col headers (with optional LCS string characters)
        clearGroup(headersGroup);
        const { rowStr, colStr } = findLcsStrings(vars, rows, cols);

        for (let r = 0; r < rows; r++) {
            const ch = rowStr ? (r === 0 ? "∅" : rowStr[r - 1]) : String(r);
            const lbl = makeLabel(rowStr ? `${r}:${ch}` : String(r), {
                fontSize: "10px",
                color: rowStr ? "#38bdf8" : "#94a3b8",
            });
            lbl.position.set(offsetX - STEP * 0.95, 0.015, offsetZ + r * STEP);
            headersGroup.add(lbl);
        }
        for (let c = 0; c < cols; c++) {
            const ch = colStr ? (c === 0 ? "∅" : colStr[c - 1]) : String(c);
            const lbl = makeLabel(colStr ? `${c}:${ch}` : String(c), {
                fontSize: "10px",
                color: colStr ? "#38bdf8" : "#94a3b8",
            });
            lbl.position.set(offsetX + c * STEP, 0.015, offsetZ - STEP * 0.95);
            headersGroup.add(lbl);
        }

        const activeRow = getIntPtr(vars, ROW_PTR_NAMES);
        const activeCol = getIntPtr(vars, COL_PTR_NAMES);

        const deps = showDependencies
            ? findGridDependencies(lineText, varName, vars)
            : { writeCell: null, readCells: [] };
        const readSet = new Set(deps.readCells.map((p) => `${p.r},${p.c}`));
        const writeKey = deps.writeCell
            ? `${deps.writeCell.r},${deps.writeCell.c}`
            : activeRow !== null && activeCol !== null
            ? `${activeRow},${activeCol}`
            : null;

        // Update cell heights, labels, and colors
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const key = `${r},${c}`;
                const item = cellMeshes.get(key);
                if (!item) continue;

                const val = data[r]?.[c];
                const prevVal = prevData?.[r]?.[c];
                const changed = prevData !== null && val !== prevVal;

                const isNull = val === null || val === undefined;
                let h = MIN_H;
                if (isNull) {
                    h = 0.008;
                } else if (typeof val === "number") {
                    const ratio = Math.max(0, val) / maxNum;
                    h = MIN_H + ratio * (MAX_H - MIN_H);
                }
                item.targetH = h;
                item.label.element.textContent = formatCellValue(val);
                item.label.position.set(item.x, item.currentH + 0.014, item.z);

                if (isNull) {
                    item.mat.color.setHex(0x334155);
                    item.mat.opacity = 0.25;
                    item.mat.emissive.setHex(0x000000);
                    item.mat.emissiveIntensity = 0;
                } else {
                    item.mat.opacity = 1;
                    if (readSet.has(key)) {
                        item.mat.color.setHex(0xa855f7);
                        item.mat.emissive.setHex(0x9333ea);
                        item.mat.emissiveIntensity = 0.5;
                    } else if (changed || key === writeKey) {
                        item.mat.color.setHex(0xf59e0b);
                        item.mat.emissive.setHex(0xd97706);
                        item.mat.emissiveIntensity = changed ? 0.55 : 0.28;
                    } else if (r === activeRow || c === activeCol) {
                        item.mat.color.setHex(0x0284c7);
                        item.mat.emissive.setHex(0x0369a1);
                        item.mat.emissiveIntensity = 0.25;
                    } else {
                        item.mat.color.setHex(0x1e293b);
                        item.mat.emissive.setHex(0x000000);
                        item.mat.emissiveIntensity = 0;
                    }
                }
            }
        }

        // Draw dependency lines from read cells to written cell
        clearGroup(depsGroup);
        if (showDependencies && deps.readCells.length > 0 && writeKey && cellMeshes.has(writeKey)) {
            const dst = cellMeshes.get(writeKey);
            const dstVec = new THREE.Vector3(dst.x, dst.targetH + 0.012, dst.z);

            for (const rc of deps.readCells) {
                const src = cellMeshes.get(`${rc.r},${rc.c}`);
                if (!src) continue;
                const srcVec = new THREE.Vector3(src.x, src.targetH + 0.012, src.z);
                const mid = new THREE.Vector3(
                    (srcVec.x + dstVec.x) * 0.5,
                    Math.max(srcVec.y, dstVec.y) + 0.032,
                    (srcVec.z + dstVec.z) * 0.5
                );
                const curve = new THREE.QuadraticBezierCurve3(srcVec, mid, dstVec);
                const lineGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(12));
                const lineMat = new THREE.LineBasicMaterial({
                    color: 0xc084fc,
                    transparent: true,
                    opacity: 0.9,
                });
                depsGroup.add(new THREE.Line(lineGeo, lineMat));
            }
        }
    }

    function tick() {
        for (const item of cellMeshes.values()) {
            item.currentH += (item.targetH - item.currentH) * 0.25;
            item.mesh.scale.set(1, item.currentH, 1);
            item.mesh.position.y = item.currentH * 0.5;
            item.label.position.y = item.currentH + 0.014;
        }
    }

    function dispose() {
        clearAll();
        unitBoxGeo.dispose();
    }

    return { group, update, tick, dispose };
}
