export function makeCallKey(func, args) {
  return `${func}:${JSON.stringify(args || {})}`;
}

export function buildCallTree(steps = []) {
  const nodes = [];
  const roots = [];
  const stack = [];
  const keyCounts = {};
  const keyFirstSeen = {};

  for (let i = 0; i < steps.length; i += 1) {
    const s = steps[i];
    if (!s || s.line === 0 || s.func === "<module>") continue;

    if (s.event === "call") {
      const args = s.vars ? { ...s.vars } : {};
      const key = makeCallKey(s.func, args);
      const countSoFar = (keyCounts[key] || 0) + 1;
      keyCounts[key] = countSoFar;

      const parent = stack.length > 0 ? stack[stack.length - 1] : null;
      const node = {
        id: nodes.length,
        func: s.func,
        args,
        key,
        occurrence: countSoFar,
        parentId: parent ? parent.id : null,
        children: [],
        callStep: i,
        returnStep: null,
        ret: null,
        failed: false,
      };

      if (countSoFar === 1) {
        keyFirstSeen[key] = node.id;
      }

      nodes.push(node);
      if (parent) {
        parent.children.push(node.id);
      } else {
        roots.push(node.id);
      }
      stack.push(node);
    } else if (s.event === "return") {
      if (stack.length > 0) {
        const top = stack.pop();
        top.returnStep = i;
        top.ret = s.ret;
      }
    } else if (s.event === "error") {
      if (stack.length > 0) {
        stack[stack.length - 1].failed = true;
      }
    }
  }

  const totalCalls = nodes.length;
  const uniqueSubproblems = Object.keys(keyCounts).length;
  const repeatedCalls = Math.max(0, totalCalls - uniqueSubproblems);
  const repeatPercent = totalCalls > 0 ? Math.round((repeatedCalls / totalCalls) * 100) : 0;

  let maxChildren = 0;
  for (const n of nodes) {
    if (n.children.length > maxChildren) {
      maxChildren = n.children.length;
    }
  }

  return {
    nodes,
    roots,
    totalCalls,
    uniqueSubproblems,
    repeatedCalls,
    repeatPercent,
    keyCounts,
    maxChildren,
  };
}
