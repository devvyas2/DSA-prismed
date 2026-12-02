import sys, json

MAX_STEPS = 2000

def snap(v, d=0):
    if d > 4:
        return "..."
    if isinstance(v, (int, float, str, bool, type(None))):
        return v
    if isinstance(v, (list, tuple, set)):
        return [snap(x, d + 1) for x in list(v)[:50]]
    if isinstance(v, dict):
        return {str(k): snap(x, d + 1) for k, x in list(v.items())[:50]}
    if hasattr(v, "__dict__"):  # tree / linked list nodes
        out = {"__type__": type(v).__name__}
        for k, x in v.__dict__.items():
            out[k] = snap(x, d + 1)
        return out
    return repr(v)[:40]

def run_trace(code_str):
    steps = []
    depth = 0
    last_exec_step = None

    def tracer(frame, event, arg):
        nonlocal depth, last_exec_step
        if frame.f_code.co_filename != "<user>":
            return None
        if event in ("call", "line", "return"):
            if len(steps) >= MAX_STEPS:
                raise RuntimeError("Too many steps - possible infinite loop")
            if event == "call":
                depth += 1
            vars_ = {k: snap(v) for k, v in frame.f_locals.items()
                     if not k.startswith("__") and not callable(v)}
            step = {"event": event, "line": frame.f_lineno,
                    "func": frame.f_code.co_name, "depth": depth, "vars": vars_}
            if event == "return":
                step["ret"] = snap(arg)
                depth -= 1
            elif frame.f_lineno > 0:
                last_exec_step = step
            steps.append(step)
        return tracer

    g = {"__name__": "__main__"}
    sys.settrace(tracer)
    try:
        exec(compile(code_str, "<user>", "exec"), g)
    except Exception as e:
        last_line = last_exec_step["line"] if last_exec_step else (getattr(e, "lineno", None) or 0)
        last_vars = dict(last_exec_step["vars"]) if last_exec_step else {}
        steps.append({
            "event": "error",
            "line": last_line,
            "vars": last_vars,
            "etype": type(e).__name__,
            "msg": str(e),
        })
    finally:
        sys.settrace(None)
    return json.dumps(steps)
