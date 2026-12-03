import { getPyodide } from "./runTrace";
import tracerCountSource from "./tracer_count.py?raw";

let countLoaded = false;

export async function runCount(codeString, bench, n) {
  const pyodide = await getPyodide();
  if (!countLoaded) {
    await pyodide.runPythonAsync(tracerCountSource);
    countLoaded = true;
  }

  pyodide.globals.set("__cnt_code__", String(codeString ?? ""));
  pyodide.globals.set("__cnt_setup__", String(bench?.setup ?? ""));
  pyodide.globals.set("__cnt_call__", String(bench?.call ?? ""));
  pyodide.globals.set("__cnt_n__", Number(n));

  const raw = pyodide.runPython("count_steps(__cnt_code__, __cnt_setup__, __cnt_call__, __cnt_n__)");
  return JSON.parse(raw);
}
