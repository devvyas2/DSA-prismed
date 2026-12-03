import sys
import json


def count_steps(code_str, setup_str, call_str, n, max_lines=300000):
    lines = 0
    calls = 0
    truncated = False
    error = None

    def tracer(frame, event, _arg):
        nonlocal lines, calls, truncated
        if frame.f_code.co_filename != "<user>":
            return None
        if event == "line":
            lines += 1
            if lines > max_lines:
                truncated = True
                raise RuntimeError("Step limit reached")
        elif event == "call":
            calls += 1
        return tracer

    g = {"__name__": "__main__"}
    try:
        exec(compile(code_str, "<user>", "exec"), g)
        g["n"] = n
        if setup_str and setup_str.strip():
            exec(compile(setup_str, "<setup>", "exec"), g)

        sys.settrace(tracer)
        eval(compile(call_str, "<user>", "eval"), g)
    except Exception as e:
        if not truncated:
            error = f"{type(e).__name__}: {e}"
    finally:
        sys.settrace(None)

    return json.dumps({
        "lines": lines,
        "calls": calls,
        "truncated": truncated,
        "error": error,
    })
