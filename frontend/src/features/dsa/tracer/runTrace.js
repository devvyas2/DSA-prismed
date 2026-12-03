import tracerSource from "./tracer.py?raw";

const PYODIDE_VERSION = "0.27.4";
const PYODIDE_BASE = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

let pyodidePromise = null;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      if (window.loadPyodide) {
        resolve();
      } else {
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => reject(new Error("Failed to load Pyodide script")), { once: true });
      }
      return;
    }

    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Pyodide from CDN"));
    document.head.appendChild(script);
  });
}

export async function getPyodide() {
  if (!pyodidePromise) {
    pyodidePromise = (async () => {
      await loadScript(`${PYODIDE_BASE}pyodide.js`);
      const pyodide = await window.loadPyodide({ indexURL: PYODIDE_BASE });
      await pyodide.runPythonAsync(tracerSource);
      return pyodide;
    })().catch((err) => {
      pyodidePromise = null;
      throw err;
    });
  }
  return pyodidePromise;
}

/**
 * Execute Python code inside Pyodide and return the frozen tracer step array.
 * @param {string} codeString
 * @returns {Promise<Array<object>>}
 */
export async function runTrace(codeString) {
  const pyodide = await getPyodide();
  pyodide.globals.set("__user_code__", String(codeString ?? ""));
  const rawJson = pyodide.runPython("run_trace(__user_code__)");
  const parsed = JSON.parse(rawJson);
  return parsed.filter((step) => step.line !== 0);
}
