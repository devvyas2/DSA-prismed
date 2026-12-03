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

/**
 * Scans all steps in a trace and returns detected structures:
 * [{ kind: "linkedlist" | "bintree" | "tree", varNames: string[] }]
 */
export function detectStructures(steps) {
    const byKind = {
        linkedlist: new Set(),
        bintree: new Set(),
        tree: new Set(),
    };

    for (const step of steps || []) {
        const vars = step?.vars;
        if (!vars || typeof vars !== "object") continue;
        for (const [varName, val] of Object.entries(vars)) {
            if (!isNodeObj(val)) continue;
            const kind = getNodeKind(val);
            if (kind && byKind[kind]) {
                byKind[kind].add(varName);
            }
        }
    }

    const result = [];
    for (const kind of ["linkedlist", "bintree", "tree"]) {
        if (byKind[kind].size > 0) {
            result.push({ kind, varNames: Array.from(byKind[kind]) });
        }
    }
    return result;
}
