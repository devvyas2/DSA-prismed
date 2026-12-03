import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
    collectNodes,
    detectStructures,
    extractGraph,
    extractGrid,
    guessGraphRoles,
} from "../frontend/src/features/dsa/scenes/detect.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const tracerPath = path.join(repoRoot, "frontend", "src", "features", "dsa", "tracer", "tracer.py");
const pythonBin = path.join(repoRoot, "backend", "venv", "Scripts", "python.exe");

function tracePython(code) {
    const script = `
import importlib.util, json, sys
spec = importlib.util.spec_from_file_location("tracer", sys.argv[1])
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
print(mod.run_trace(sys.stdin.read()))
`;
    const out = execFileSync(pythonBin, ["-c", script, tracerPath], {
        input: code,
        encoding: "utf8",
    });
    return JSON.parse(out);
}

const reverseListCode = `
class ListNode:
    def __init__(self, val, nxt=None):
        self.val = val
        self.next = nxt

def reverse_list(head):
    prev = None
    curr = head
    while curr is not None:
        nxt = curr.next
        curr.next = prev
        prev = curr
        curr = nxt
    return prev

head = ListNode(1, ListNode(2, ListNode(3, ListNode(4))))
rev = reverse_list(head)
`;

const bstInsertCode = `
class TreeNode:
    def __init__(self, val):
        self.val = val
        self.left = None
        self.right = None

def insert(root, val):
    if root is None:
        return TreeNode(val)
    if val < root.val:
        root.left = insert(root.left, val)
    else:
        root.right = insert(root.right, val)
    return root

root = None
for x in [5, 3, 7, 2, 4, 8]:
    root = insert(root, x)
`;

const revSteps = tracePython(reverseListCode);
const revDetected = detectStructures(revSteps);
const revLast = revSteps[revSteps.length - 1];
const revCollected = collectNodes(revLast.vars, "linkedlist");

console.log("=== Reverse Linked List ===");
console.log("Detected:", JSON.stringify(revDetected));
console.log("Nodes:", Array.from(revCollected.nodes.values()));
console.log("Roots:", revCollected.roots);
console.log("Pointers:", Object.fromEntries(revCollected.pointers));

const bstSteps = tracePython(bstInsertCode);
const bstDetected = detectStructures(bstSteps);
const bstLast = bstSteps[bstSteps.length - 1];
const bstCollected = collectNodes(bstLast.vars, "bintree");

console.log("\n=== BST Insert ===");
console.log("Detected:", JSON.stringify(bstDetected));
console.log("Nodes:", Array.from(bstCollected.nodes.values()));
console.log("Roots:", bstCollected.roots);
console.log("Pointers:", Object.fromEntries(bstCollected.pointers));

if (!revDetected.some((d) => d.kind === "linkedlist")) {
    throw new Error("Expected linkedlist structure");
}
if (!bstDetected.some((d) => d.kind === "bintree")) {
    throw new Error("Expected bintree structure");
}
if (revCollected.nodes.size !== 4) {
    throw new Error(`Expected 4 list nodes, got ${revCollected.nodes.size}`);
}
if (bstCollected.nodes.size !== 6) {
    throw new Error(`Expected 6 BST nodes, got ${bstCollected.nodes.size}`);
}

const bfsCode = `
from collections import deque
graph = {
    "A": ["B", "C"],
    "B": ["D", "E"],
    "C": ["F"],
    "D": [],
    "E": ["F"],
    "F": []
}
visited = {"A"}
q = deque(["A"])
while q:
    u = q.popleft()
    for nb in graph[u]:
        if nb not in visited:
            visited.add(nb)
            q.append(nb)
`;

const bfsSteps = tracePython(bfsCode);
const bfsDetected = detectStructures(bfsSteps);
const bfsGraph = extractGraph(bfsSteps[bfsSteps.length - 1].vars);
const bfsRoles = guessGraphRoles(bfsSteps, ["graph"]);

console.log("\n=== BFS Graph ===");
console.log("Detected:", JSON.stringify(bfsDetected));
console.log("Graph:", bfsGraph);
console.log("Roles:", bfsRoles);

if (!bfsDetected.some((d) => d.kind === "graph")) {
    throw new Error("Expected graph structure");
}
if (!bfsGraph.directed) {
    throw new Error("Expected directed=true for asymmetric graph");
}
if (bfsRoles.visited !== "visited" || bfsRoles.frontier !== "q" || bfsRoles.current !== "u") {
    throw new Error("Unexpected guessed graph roles: " + JSON.stringify(bfsRoles));
}

const dpCode = `
dp = [[0] * 4 for _ in range(3)]
for i in range(1, 3):
    for j in range(1, 4):
        dp[i][j] = dp[i - 1][j - 1] + 1
`;
const dpSteps = tracePython(dpCode);
const dpDetected = detectStructures(dpSteps);
const dpGrid = extractGrid(dpSteps[dpSteps.length - 1].vars);

console.log("\n=== DP Grid ===");
console.log("Detected:", JSON.stringify(dpDetected));
console.log("Grid:", dpGrid);

if (!dpDetected.some((d) => d.kind === "grid")) {
    throw new Error("Expected grid structure");
}
if (dpGrid.rows !== 3 || dpGrid.cols !== 4 || dpGrid.varName !== "dp") {
    throw new Error("Unexpected grid dimensions");
}
console.log("\nAll detect assertions passed!");
