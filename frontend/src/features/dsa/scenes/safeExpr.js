/**
 * Tiny recursive-descent evaluator for index expressions.
 * Supports only integers, integer variables from `vars`, +, -, and parentheses.
 * Never uses eval or Function. Returns null on any unsupported token or error.
 */
export function evalSafeIndexExpr(expr, vars = {}) {
    if (typeof expr !== "string") return null;
    const tokens = [];
    let i = 0;

    while (i < expr.length) {
        const ch = expr[i];
        if (/\s/.test(ch)) {
            i += 1;
            continue;
        }
        if (ch === "+" || ch === "-" || ch === "(" || ch === ")") {
            tokens.push({ type: ch });
            i += 1;
            continue;
        }
        if (/[0-9]/.test(ch)) {
            let j = i;
            while (j < expr.length && /[0-9]/.test(expr[j])) j += 1;
            tokens.push({ type: "num", value: Number(expr.slice(i, j)) });
            i = j;
            continue;
        }
        if (/[a-zA-Z_]/.test(ch)) {
            let j = i;
            while (j < expr.length && /[a-zA-Z0-9_]/.test(expr[j])) j += 1;
            const name = expr.slice(i, j);
            const val = vars?.[name];
            if (typeof val !== "number" || !Number.isInteger(val)) {
                return null;
            }
            tokens.push({ type: "num", value: val });
            i = j;
            continue;
        }
        return null;
    }

    if (tokens.length === 0) return null;
    let pos = 0;

    function parseExpr() {
        let left = parseUnary();
        if (left === null) return null;
        while (pos < tokens.length && (tokens[pos].type === "+" || tokens[pos].type === "-")) {
            const op = tokens[pos].type;
            pos += 1;
            const right = parseUnary();
            if (right === null) return null;
            left = op === "+" ? left + right : left - right;
        }
        return left;
    }

    function parseUnary() {
        if (pos < tokens.length && (tokens[pos].type === "+" || tokens[pos].type === "-")) {
            const op = tokens[pos].type;
            pos += 1;
            const val = parsePrimary();
            if (val === null) return null;
            return op === "-" ? -val : val;
        }
        return parsePrimary();
    }

    function parsePrimary() {
        if (pos >= tokens.length) return null;
        const tok = tokens[pos];
        if (tok.type === "num") {
            pos += 1;
            return tok.value;
        }
        if (tok.type === "(") {
            pos += 1;
            const inner = parseExpr();
            if (inner === null || pos >= tokens.length || tokens[pos].type !== ")") {
                return null;
            }
            pos += 1;
            return inner;
        }
        return null;
    }

    const result = parseExpr();
    if (result === null || pos !== tokens.length || !Number.isInteger(result)) {
        return null;
    }
    return result;
}

function readBalancedBracket(str, startIdx) {
    if (str[startIdx] !== "[") return null;
    let depth = 0;
    for (let i = startIdx; i < str.length; i++) {
        if (str[i] === "[") depth += 1;
        else if (str[i] === "]") {
            depth -= 1;
            if (depth === 0) {
                return { expr: str.slice(startIdx + 1, i), endIdx: i };
            }
        }
    }
    return null;
}

/**
 * Finds 2D table reads `NAME[expr1][expr2]` on `lineText` and optional LHS write cell.
 */
export function findGridDependencies(lineText, gridVarName, vars = {}) {
    if (!lineText || !gridVarName) return { writeCell: null, readCells: [] };

    const escaped = gridVarName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const assignMatch = lineText.match(
        new RegExp(`^\\s*${escaped}\\s*(\\[[^=]*?)\\s*=[^=]`)
    );

    let writeCell = null;
    let rhsText = lineText;
    if (assignMatch) {
        const lhs = assignMatch[1];
        const b1 = readBalancedBracket(lhs, 0);
        if (b1 && lhs[b1.endIdx + 1] === "[") {
            const b2 = readBalancedBracket(lhs, b1.endIdx + 1);
            if (b2) {
                const r = evalSafeIndexExpr(b1.expr, vars);
                const c = evalSafeIndexExpr(b2.expr, vars);
                if (r !== null && c !== null) {
                    writeCell = { r, c };
                }
            }
        }
        const eqIdx = lineText.indexOf("=");
        rhsText = eqIdx >= 0 ? lineText.slice(eqIdx + 1) : lineText;
    }

    const readCells = [];
    const seen = new Set();
    const nameRe = new RegExp(`\\b${escaped}\\s*\\[`, "g");
    let m;
    while ((m = nameRe.exec(rhsText)) !== null) {
        const open1 = rhsText.indexOf("[", m.index);
        const b1 = readBalancedBracket(rhsText, open1);
        if (!b1) continue;
        let nextPos = b1.endIdx + 1;
        while (nextPos < rhsText.length && /\s/.test(rhsText[nextPos])) nextPos += 1;
        if (rhsText[nextPos] !== "[") continue;
        const b2 = readBalancedBracket(rhsText, nextPos);
        if (!b2) continue;

        const r = evalSafeIndexExpr(b1.expr, vars);
        const c = evalSafeIndexExpr(b2.expr, vars);
        if (r !== null && c !== null) {
            const key = `${r},${c}`;
            if (!seen.has(key)) {
                seen.add(key);
                readCells.push({ r, c });
            }
        }
    }

    return { writeCell, readCells };
}
