import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { disposeObject3D } from "./sceneUtils";

export const DEFAULT_HOST_CAM_POS = new THREE.Vector3(0, 0.24, 0.62);
export const DEFAULT_HOST_CAM_TARGET = new THREE.Vector3(0, 0.08, 0);

export function createThreeHost(
  container,
  {
    cameraPos = DEFAULT_HOST_CAM_POS,
    cameraTarget = DEFAULT_HOST_CAM_TARGET,
  } = {}
) {
  const width = container.clientWidth || 480;
  const height = container.clientHeight || 280;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(42, width / height, 0.04, 10);
  camera.position.copy(cameraPos);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.domElement.style.display = "block";
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  container.appendChild(renderer.domElement);

  const labelRenderer = new CSS2DRenderer();
  labelRenderer.setSize(width, height);
  labelRenderer.domElement.style.position = "absolute";
  labelRenderer.domElement.style.top = "0";
  labelRenderer.domElement.style.left = "0";
  labelRenderer.domElement.style.pointerEvents = "none";
  container.appendChild(labelRenderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(cameraTarget);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 0.2;
  controls.maxDistance = 1.8;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.update();

  const ambient = new THREE.AmbientLight(0xffffff, 0.85);
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
  keyLight.position.set(0.6, 1.2, 0.8);
  const fillLight = new THREE.DirectionalLight(0x94a3b8, 0.45);
  fillLight.position.set(-0.6, 0.5, -0.4);
  scene.add(ambient, keyLight, fillLight);

  const grid = new THREE.GridHelper(0.9, 12, 0x334155, 0x1e293b);
  grid.position.y = 0;
  scene.add(grid);

  const handleResize = () => {
    if (!container) return;
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    labelRenderer.setSize(w, h);
  };

  const observer = new ResizeObserver(handleResize);
  observer.observe(container);

  let rafId = 0;
  let running = false;

  const startLoop = (onTick) => {
    if (running) return;
    running = true;
    let lastTime = performance.now();

    const animate = () => {
      if (!running) return;
      rafId = requestAnimationFrame(animate);
      const now = performance.now();
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      if (typeof onTick === "function") {
        onTick(dt);
      }
      controls.update();
      renderer.render(scene, camera);
      labelRenderer.render(scene, camera);
    };
    animate();
  };

  const stopLoop = () => {
    running = false;
    cancelAnimationFrame(rafId);
  };

  const resetCamera = () => {
    camera.position.copy(cameraPos);
    controls.target.copy(cameraTarget);
    controls.update();
  };

  const dispose = () => {
    stopLoop();
    observer.disconnect();
    controls.dispose();
    disposeObject3D(scene);
    renderer.dispose();

    if (renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement);
    }
    if (labelRenderer.domElement.parentNode === container) {
      container.removeChild(labelRenderer.domElement);
    }
  };

  return {
    scene,
    camera,
    renderer,
    labelRenderer,
    controls,
    grid,
    startLoop,
    stopLoop,
    resetCamera,
    dispose,
  };
}
