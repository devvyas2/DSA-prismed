import { evalSafeIndexExpr, findGridDependencies } from "../frontend/src/features/dsa/scenes/safeExpr.js";

const vars = { i: 3, j: 5, dp: [[0, 1], [2, 3]] };

const cases = [
    ["i-1", 2],
    ["j - 1", 4],
    ["i+1", 4],
    ["(i)", 3],
    ["dp", null],
    ["2*i", null],
];

for (const [expr, expected] of cases) {
    const actual = evalSafeIndexExpr(expr, vars);
    console.log(`evalSafeIndexExpr(${JSON.stringify(expr)}) =>`, actual);
    if (actual !== expected) {
        throw new Error(`Expected ${expected} for ${expr}, got ${actual}`);
    }
}

const deps = findGridDependencies(
    "dp[i][j] = max(dp[i-1][j], dp[i][j - 1], dp[i-1][j-1])",
    "dp",
    vars
);
console.log("findGridDependencies =>", JSON.stringify(deps));
if (
    deps.writeCell?.r !== 3 ||
    deps.writeCell?.c !== 5 ||
    deps.readCells.length !== 3
) {
    throw new Error("Unexpected dependencies result");
}
console.log("All safeExpr assertions passed!");
