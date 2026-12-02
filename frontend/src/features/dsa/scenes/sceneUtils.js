import { CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";

export function prefersReducedMotion() {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function easeOutCubic(t) {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 3);
}

export function makeLabel(text, styleOverrides = {}) {
  const el = document.createElement("div");
  el.textContent = text;
  Object.assign(el.style, {
    fontFamily: "var(--font-mono, monospace)",
    fontSize: "11px",
    fontWeight: "600",
    color: "#f8fafc",
    background: "rgba(9, 13, 20, 0.84)",
    border: "1px solid rgba(255, 255, 255, 0.14)",
    borderRadius: "6px",
    padding: "1px 6px",
    whiteSpace: "nowrap",
    pointerEvents: "none",
    userSelect: "none",
    ...styleOverrides,
  });
  return new CSS2DObject(el);
}

export function disposeObject3D(root) {
  if (!root) return;
  root.traverse((obj) => {
    if (obj.isCSS2DObject && obj.element && obj.element.parentNode) {
      obj.element.parentNode.removeChild(obj.element);
    }
    if (obj.geometry) {
      obj.geometry.dispose();
    }
    if (obj.material) {
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m?.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
}
