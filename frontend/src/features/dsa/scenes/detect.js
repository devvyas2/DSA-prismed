const LABEL_KEYS = ["val", "value", "data", "key", "name"];

function isScalar(v) {
    return (
        typeof v === "number" ||
        typeof v === "string" ||
        typeof v === "boolean"
    );
}

function isNodeObj(v) {
    return Boolean(v && typeof v === "object" && !Array.isArray(v) && typeof v.__id === "number");
}

function getTargetId(v) {
    if (!v || typeof v !== "object") return null;
    if (typeof v.__id === "number") return v.__id;
    if (typeof v.__ref === "number") return v.__ref;
    return null;
}

export function getNodeKind(obj) {
    if (!obj || typeof obj !== "object") return null;
    if (Object.prototype.hasOwnProperty.call(obj, "next")) return "linkedlist";
    if (
        Object.prototype.hasOwnProperty.call(obj, "left") ||
        Object.prototype.hasOwnProperty.call(obj, "right")
    ) {
        return "bintree";
    }
    if (Array.isArray(obj.children)) return "tree";
    return null;
}

export function extractNodeLabel(obj) {
    for (const key of LABEL_KEYS) {
        if (Object.prototype.hasOwnProperty.call(obj, key) && obj[key] !== undefined && obj[key] !== null) {
            if (isScalar(obj[key])) return String(obj[key]);
        }
    }
    for (const [k, v] of Object.entries(obj)) {
        if (k.startsWith("__")) continue;
        if (isScalar(v)) return String(v);
    }
    return String(obj.__type__ || obj.__id);
}

/**
 * Collects all structure nodes and variable pointers from a step's `vars` snapshot
 * (or a single root node object).
 *
 * Returns:
 * {
 *   nodes: Map<number, { id, label, kind, next?, prev?, left?, right?, children? }>,
 *   roots: number[],
 *   pointers: Map<string, number>,
 *   truncated: boolean
 * }
 */
export function collectNodes(snapshot, kindFilter = null) {
    const nodes = new Map();
    const pointers = new Map();
    let truncated = false;

    if (!snapshot || typeof snapshot !== "object") {
        return { nodes, roots: [], pointers, truncated };
    }

    const varsObj = isNodeObj(snapshot) ? { root: snapshot } : snapshot;
    const visitedObjs = new Set();

    function walk(val) {
        if (!val || typeof val !== "object") return;
        if (val.__more) {
            truncated = true;
            return;
        }
        if (Array.isArray(val)) {
            for (const item of val) walk(item);
            return;
        }
        if (!isNodeObj(val)) {
            return;
        }
        const kind = getNodeKind(val);
        if (!kind) return;
        if (kindFilter && kind !== kindFilter) return;

        const id = val.__id;
        if (!nodes.has(id)) {
            const entry = {
                id,
                kind,
                label: extractNodeLabel(val),
            };
            if (kind === "linkedlist") {
                entry.next = getTargetId(val.next);
                if (Object.prototype.hasOwnProperty.call(val, "prev")) {
                    entry.prev = getTargetId(val.prev);
                    entry.doubly = true;
                }
            } else if (kind === "bintree") {
                entry.left = getTargetId(val.left);
                entry.right = getTargetId(val.right);
            } else if (kind === "tree") {
                entry.children = (val.children || [])
                    .map((c) => getTargetId(c))
                    .filter((cid) => cid !== null);
            }
            nodes.set(id, entry);
        }

        if (visitedObjs.has(val)) return;
        visitedObjs.add(val);

        if (kind === "linkedlist") {
            walk(val.next);
            if (Object.prototype.hasOwnProperty.call(val, "prev")) walk(val.prev);
        } else if (kind === "bintree") {
            walk(val.left);
            walk(val.right);
        } else if (kind === "tree") {
            walk(val.children);
        }
    }

    for (const [varName, val] of Object.entries(varsObj)) {
        if (isNodeObj(val)) {
            const k = getNodeKind(val);
            if (k && (!kindFilter || k === kindFilter)) {
                pointers.set(varName, val.__id);
            }
        }
        walk(val);
    }

    // Compute in-degrees to find roots
    const inDegree = new Map();
    for (const id of nodes.keys()) inDegree.set(id, 0);

    for (const node of nodes.values()) {
        if (node.kind === "linkedlist") {
            if (node.next !== null && inDegree.has(node.next)) {
                inDegree.set(node.next, inDegree.get(node.next) + 1);
            }
        } else if (node.kind === "bintree") {
            if (node.left !== null && inDegree.has(node.left)) {
                inDegree.set(node.left, inDegree.get(node.left) + 1);
            }
            if (node.right !== null && inDegree.has(node.right)) {
                inDegree.set(node.right, inDegree.get(node.right) + 1);
            }
        } else if (node.kind === "tree") {
            for (const cid of node.children || []) {
                if (inDegree.has(cid)) {
                    inDegree.set(cid, inDegree.get(cid) + 1);
                }
            }
        }
    }

    const roots = [];
    for (const [id, deg] of inDegree.entries()) {
        if (deg === 0) roots.push(id);
    }
    if (roots.length === 0 && nodes.size > 0) {
        // Cyclic graph: pick head/root pointer if present, else first node
        const preferred =
            pointers.get("head") ??
            pointers.get("root") ??
            pointers.values().next().value ??
            nodes.keys().next().value;
        if (preferred !== undefined) roots.push(preferred);
    }

    return { nodes, roots, pointers, truncated };
}

const GRAPH_NAME_RE = /^(graph|adj|adj_list|g|edges)$/i;
const GRID_PREFERRED = ["dp", "table", "memo", "grid", "matrix", "board"];

const ROLE_PRIORITIES = {
    visited: ["visited", "seen", "done", "vis"],
    frontier: ["queue", "q", "stack", "frontier", "pq", "heap"],
    current: ["node", "u", "v", "curr", "cur", "current"],
    extra: ["dist", "depth", "parent", "level"],
};

export function isAdjDict(val) {
    if (!val || typeof val !== "object" || Array.isArray(val)) return false;
    if ("__id" in val || "__ref" in val || "__more" in val) return false;
    const keys = Object.keys(val);
    if (keys.length === 0) return false;
    const keySet = new Set(keys);
    let totalEdges = 0;
    for (const k of keys) {
        const neighbors = val[k];
        if (!Array.isArray(neighbors)) return false;
        for (const nb of neighbors) {
            if (typeof nb !== "string" && typeof nb !== "number") return false;
            if (!keySet.has(String(nb))) return false;
            totalEdges += 1;
        }
    }
    return totalEdges > 0 || keys.length >= 2;
}

export function isAdjIntList(varName, val) {
    if (!GRAPH_NAME_RE.test(varName || "")) return false;
    if (!Array.isArray(val) || val.length === 0) return false;
    const n = val.length;
    for (const row of val) {
        if (!Array.isArray(row)) return false;
        for (const nb of row) {
            if (typeof nb !== "number" || !Number.isInteger(nb) || nb < 0 || nb >= n) {
                return false;
            }
        }
    }
    return true;
}

export function is2DGrid(val) {
    if (!Array.isArray(val) || val.length === 0) return false;
    let hasCell = false;
    for (const row of val) {
        if (!Array.isArray(row)) return false;
        if (row.length > 0) hasCell = true;
        for (const cell of row) {
            if (
                cell !== null &&
                typeof cell !== "number" &&
                typeof cell !== "boolean" &&
                !(typeof cell === "string" && cell.length <= 16)
            ) {
                return false;
            }
        }
    }
    return hasCell;
}

export function extractGraph(vars, preferredVarName = null) {
    if (!vars || typeof vars !== "object") return null;
    const entries = Object.entries(vars);
    let chosen = null;

    if (preferredVarName && preferredVarName in vars) {
        const v = vars[preferredVarName];
        if (isAdjDict(v) || isAdjIntList(preferredVarName, v)) {
            chosen = [preferredVarName, v];
        }
    }
    if (!chosen) {
        chosen = entries.find(([k, v]) => isAdjDict(v) || isAdjIntList(k, v)) || null;
    }
    if (!chosen) return null;

    const [varName, raw] = chosen;
    const nodes = [];
    const edges = [];
    const edgeSet = new Set();

    if (Array.isArray(raw)) {
        for (let i = 0; i < raw.length; i++) nodes.push(String(i));
        for (let i = 0; i < raw.length; i++) {
            for (const nb of raw[i]) {
                const u = String(i);
                const v = String(nb);
                edges.push({ from: u, to: v });
                edgeSet.add(`${u}->${v}`);
            }
        }
    } else {
        for (const k of Object.keys(raw)) nodes.push(String(k));
        for (const [k, list] of Object.entries(raw)) {
            const u = String(k);
            for (const nb of list) {
                const v = String(nb);
                edges.push({ from: u, to: v });
                edgeSet.add(`${u}->${v}`);
            }
        }
    }

    let directed = false;
    for (const e of edges) {
        if (e.from !== e.to && !edgeSet.has(`${e.to}->${e.from}`)) {
            directed = true;
            break;
        }
    }

    return { varName, nodes, edges, directed };
}

export function extractGrid(vars, preferredVarName = null) {
    if (!vars || typeof vars !== "object") return null;
    let chosenName = null;

    if (preferredVarName && is2DGrid(vars[preferredVarName])) {
        chosenName = preferredVarName;
    } else {
        for (const pref of GRID_PREFERRED) {
            if (is2DGrid(vars[pref])) {
                chosenName = pref;
                break;
            }
        }
        if (!chosenName) {
            for (const [k, v] of Object.entries(vars)) {
                if (is2DGrid(v)) {
                    chosenName = k;
                    break;
                }
            }
        }
    }

    if (!chosenName) return null;
    const data = vars[chosenName];
    const rows = data.length;
    const cols = Math.max(0, ...data.map((r) => r.length));
    return { varName: chosenName, rows, cols, data };
}

export function guessGraphRoles(steps, graphVarNames = []) {
    const graphSet = new Set(graphVarNames);
    const allVars = new Set();

    for (const step of steps || []) {
        const vars = step?.vars;
        if (!vars || typeof vars !== "object") continue;
        for (const k of Object.keys(vars)) {
            if (!graphSet.has(k)) allVars.add(k);
        }
    }

    const candidates = Array.from(allVars);
    const pick = (roleList) => {
        for (const target of roleList) {
            const exact = candidates.find((c) => c === target);
            if (exact) return exact;
        }
        for (const target of roleList) {
            const ci = candidates.find((c) => c.toLowerCase() === target);
            if (ci) return ci;
        }
        return "";
    };

    return {
        visited: pick(ROLE_PRIORITIES.visited),
        frontier: pick(ROLE_PRIORITIES.frontier),
        current: pick(ROLE_PRIORITIES.current),
        extra: pick(ROLE_PRIORITIES.extra),
        candidates,
    };
}

/**
 * Scans all steps in a trace and returns detected structures:
 * [{ kind: "linkedlist" | "bintree" | "tree" | "graph" | "grid", varNames: string[] }]
 */
export function detectStructures(steps) {
    const byKind = {
        linkedlist: new Set(),
        bintree: new Set(),
        tree: new Set(),
        graph: new Set(),
        grid: new Set(),
    };

    for (const step of steps || []) {
        const vars = step?.vars;
        if (!vars || typeof vars !== "object") continue;
        for (const [varName, val] of Object.entries(vars)) {
            if (isNodeObj(val)) {
                const kind = getNodeKind(val);
                if (kind && byKind[kind]) {
                    byKind[kind].add(varName);
                }
                continue;
            }
            if (isAdjDict(val) || isAdjIntList(varName, val)) {
                byKind.graph.add(varName);
            } else if (is2DGrid(val)) {
                byKind.grid.add(varName);
            }
        }
    }

    // Order grid names by preferred names first
    const gridNames = Array.from(byKind.grid).sort((a, b) => {
        const ia = GRID_PREFERRED.indexOf(a);
        const ib = GRID_PREFERRED.indexOf(b);
        return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    });

    const result = [];
    for (const kind of ["linkedlist", "bintree", "tree", "graph"]) {
        if (byKind[kind].size > 0) {
            result.push({ kind, varNames: Array.from(byKind[kind]) });
        }
    }
    if (gridNames.length > 0) {
        result.push({ kind: "grid", varNames: gridNames });
    }
    return result;
}
