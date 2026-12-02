class FileReader {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then(buf => {
      this.result = buf;
      if (this.onloadend) this.onloadend();
    });
  }
}
global.FileReader = FileReader;

import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import fs from 'fs';
import path from 'path';

const scene = new THREE.Scene();

// Materials
const traceMaterial = new THREE.MeshStandardMaterial({
  color: 0x1E293B, // Dark industrial slate / ink
  roughness: 0.35,
  metalness: 0.2,
});

const redJumperMaterial = new THREE.MeshStandardMaterial({
  color: 0xE11D48, // Vibrant schematic red
  roughness: 0.2,
  metalness: 0.1,
  emissive: 0x4C0519,
  emissiveIntensity: 0.2,
});

const terminalPadMaterial = new THREE.MeshStandardMaterial({
  color: 0x94A3B8, // Solder alloy silver-grey
  roughness: 0.25,
  metalness: 0.85,
});

const groundMaterial = new THREE.MeshStandardMaterial({
  color: 0x1E293B,
  roughness: 0.4,
  metalness: 0.3,
});

const baseplateMaterial = new THREE.MeshStandardMaterial({
  color: 0xF8FAFC, // Crisp engineering paper white
  roughness: 0.8,
  metalness: 0.05,
});

const gridLineMaterial = new THREE.MeshBasicMaterial({
  color: 0xE2E8F0, // Subtle grid lines
});

const textMaterial = new THREE.MeshStandardMaterial({
  color: 0x0F172A,
  roughness: 0.5,
  metalness: 0.1,
});

// Helper: 3D Tube segment between two 2D points (x1, y1) and (x2, y2) at z = 0.04
function createWireSegment(x1, y1, x2, y2, radius = 0.035, material = traceMaterial, z = 0.04) {
  const p1 = new THREE.Vector3(x1, y1, z);
  const p2 = new THREE.Vector3(x2, y2, z);
  const distance = p1.distanceTo(p2);
  const geom = new THREE.CylinderGeometry(radius, radius, distance, 16);
  const mesh = new THREE.Mesh(geom, material);

  mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

// Helper: Solder terminal pad (sphere or flat cylinder)
function createTerminalPad(x, y, radius = 0.07, z = 0.04) {
  const geom = new THREE.SphereGeometry(radius, 16, 16);
  const mesh = new THREE.Mesh(geom, terminalPadMaterial);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  scene.add(mesh);
  return mesh;
}

// Helper: Stroke segment for characters / labels
function createStroke(x1, y1, x2, y2, z = 0.05, radius = 0.018) {
  return createWireSegment(x1, y1, x2, y2, radius, textMaterial, z);
}

// 1. Baseplate with grid
const baseWidth = 6.2;
const baseHeight = 4.2;
const baseDepth = 0.06;
const baseplateGeom = new THREE.BoxGeometry(baseWidth, baseHeight, baseDepth);
const baseplate = new THREE.Mesh(baseplateGeom, baseplateMaterial);
baseplate.position.set(0, 0, -baseDepth / 2);
baseplate.receiveShadow = true;
scene.add(baseplate);

// Grid lines across baseplate (just like the graph grid in the photo)
const gridSize = 0.25;
const halfW = baseWidth / 2 - 0.1;
const halfH = baseHeight / 2 - 0.1;

for (let x = -halfW; x <= halfW; x += gridSize) {
  const lineGeom = new THREE.PlaneGeometry(0.006, baseHeight - 0.2);
  const line = new THREE.Mesh(lineGeom, gridLineMaterial);
  line.position.set(x, 0, 0.001);
  scene.add(line);
}
for (let y = -halfH; y <= halfH; y += gridSize) {
  const lineGeom = new THREE.PlaneGeometry(baseWidth - 0.2, 0.006);
  const line = new THREE.Mesh(lineGeom, gridLineMaterial);
  line.position.set(0, y, 0.001);
  scene.add(line);
}

// 2. Voltage Source V1 (Left, center at (-1.8, 0))
const v1Center = { x: -1.8, y: 0 };
const v1Radius = 0.55;
const ringGeom = new THREE.TorusGeometry(v1Radius, 0.035, 16, 64);
const v1Ring = new THREE.Mesh(ringGeom, traceMaterial);
v1Ring.position.set(v1Center.x, v1Center.y, 0.04);
v1Ring.castShadow = true;
scene.add(v1Ring);

// Internal '+' sign inside V1 circle (top half)
createStroke(v1Center.x - 0.12, v1Center.y + 0.25, v1Center.x + 0.12, v1Center.y + 0.25);
createStroke(v1Center.x, v1Center.y + 0.13, v1Center.x, v1Center.y + 0.37);

// Internal '-' sign inside V1 circle (bottom half)
createStroke(v1Center.x - 0.12, v1Center.y - 0.25, v1Center.x + 0.12, v1Center.y - 0.25);

// Label "V1" and "1 V" to the right of V1 circle
// "V"
createStroke(-1.05, 0.28, -0.95, 0.04);
createStroke(-0.85, 0.28, -0.95, 0.04);
// "1"
createStroke(-0.72, 0.28, -0.72, 0.04);
createStroke(-0.78, 0.22, -0.72, 0.28);
createStroke(-0.78, 0.04, -0.66, 0.04);

// "1 V" below V1
createStroke(-1.02, -0.08, -1.02, -0.32);
createStroke(-1.08, -0.14, -1.02, -0.08);
createStroke(-1.08, -0.32, -0.96, -0.32);
// "V"
createStroke(-0.88, -0.08, -0.78, -0.32);
createStroke(-0.68, -0.08, -0.78, -0.32);

// 3. Top Rail: V1 to Switch/Jumper
// From top of circle (-1.8, 0.55) -> top rail (-1.8, 1.0)
createWireSegment(-1.8, 0.55, -1.8, 1.0);
// Top rail horizontally to terminal pad 1: (-1.8, 1.0) -> (-1.45, 1.0)
createWireSegment(-1.8, 1.0, -1.45, 1.0);

// Terminal Pad 1
createTerminalPad(-1.45, 1.0);

// Red Jumper Wire Segment between (-1.45, 1.0) and (-0.85, 1.0)
createWireSegment(-1.45, 1.0, -0.85, 1.0, 0.042, redJumperMaterial, 0.045);

// Terminal Pad 2
createTerminalPad(-0.85, 1.0);

// Wire from Terminal Pad 2 to Resistor start (-0.5, 1.0)
createWireSegment(-0.85, 1.0, -0.5, 1.0);

// 4. Resistor R1 (3D Zigzag: IEEE/standard schematic)
// Peaks & troughs:
const rPoints = [
  [-0.50, 1.00],
  [-0.38, 1.32],
  [-0.14, 0.68],
  [ 0.10, 1.32],
  [ 0.34, 0.68],
  [ 0.58, 1.32],
  [ 0.70, 1.00]
];

for (let i = 0; i < rPoints.length - 1; i++) {
  createWireSegment(rPoints[i][0], rPoints[i][1], rPoints[i+1][0], rPoints[i+1][1], 0.035, traceMaterial);
}

// Labels above Resistor: "R1" and "100 Ω"
// "R"
createStroke(-0.06, 1.82, -0.06, 1.54);
createStroke(-0.06, 1.82, 0.06, 1.82);
createStroke(0.06, 1.82, 0.06, 1.68);
createStroke(0.06, 1.68, -0.06, 1.68);
createStroke(-0.01, 1.68, 0.07, 1.54);
// "1"
createStroke(0.18, 1.82, 0.18, 1.54);
createStroke(0.12, 1.76, 0.18, 1.82);

// "100 Ω"
// "1"
createStroke(-0.35, 1.44, -0.35, 1.22);
createStroke(-0.39, 1.39, -0.35, 1.44);
// "0"
createStroke(-0.24, 1.44, -0.16, 1.44);
createStroke(-0.16, 1.44, -0.16, 1.22);
createStroke(-0.16, 1.22, -0.24, 1.22);
createStroke(-0.24, 1.22, -0.24, 1.44);
// "0"
createStroke(-0.08, 1.44, 0.00, 1.44);
createStroke(0.00, 1.44, 0.00, 1.22);
createStroke(0.00, 1.22, -0.08, 1.22);
createStroke(-0.08, 1.22, -0.08, 1.44);
// "Ω" (horseshoe arc + base lines)
createStroke(0.15, 1.22, 0.20, 1.22);
createStroke(0.20, 1.22, 0.21, 1.34);
createStroke(0.21, 1.34, 0.27, 1.44);
createStroke(0.27, 1.44, 0.35, 1.44);
createStroke(0.35, 1.44, 0.41, 1.34);
createStroke(0.41, 1.34, 0.42, 1.22);
createStroke(0.42, 1.22, 0.47, 1.22);

// 5. From Resistor to Right Rail & LED D1
// (0.70, 1.0) -> (1.80, 1.0)
createWireSegment(0.70, 1.0, 1.80, 1.0);
// Right rail down: (1.80, 1.0) -> (1.80, 0.30)
createWireSegment(1.80, 1.0, 1.80, 0.30);

// LED D1 Symbol:
// Diode Arrow (Solid 3D Triangle pointing DOWN)
const diodeShape = new THREE.Shape();
diodeShape.moveTo(1.45, 0.30);
diodeShape.lineTo(2.15, 0.30);
diodeShape.lineTo(1.80, -0.15);
diodeShape.closePath();

const extrudeSettings = {
  depth: 0.08,
  bevelEnabled: true,
  bevelSegments: 3,
  steps: 1,
  bevelSize: 0.01,
  bevelThickness: 0.01
};

const diodeGeom = new THREE.ExtrudeGeometry(diodeShape, extrudeSettings);
const diodeMesh = new THREE.Mesh(diodeGeom, traceMaterial);
diodeMesh.position.set(0, 0, 0);
diodeMesh.castShadow = true;
scene.add(diodeMesh);

// Cathode horizontal bar: at y = -0.15 from x = 1.45 to 2.15
createWireSegment(1.45, -0.15, 2.15, -0.15, 0.038, traceMaterial);

// Two LED Emission Arrows pointing down-right (SE direction)
function createEmissionArrow(startX, startY, length = 0.35) {
  const angle = -Math.PI / 4; // 45 deg down-right
  const endX = startX + Math.cos(angle) * length;
  const endY = startY + Math.sin(angle) * length;
  createWireSegment(startX, startY, endX, endY, 0.025, traceMaterial);

  // Arrowhead cone
  const coneGeom = new THREE.ConeGeometry(0.045, 0.12, 12);
  const cone = new THREE.Mesh(coneGeom, traceMaterial);
  cone.position.set(endX, endY, 0.04);
  cone.rotation.z = angle - Math.PI / 2;
  cone.castShadow = true;
  scene.add(cone);
}

createEmissionArrow(2.18, 0.12);
createEmissionArrow(2.32, -0.06);

// "D1" label to the left of the LED
// "D"
createStroke(1.22, 0.14, 1.22, -0.12);
createStroke(1.22, 0.14, 1.34, 0.14);
createStroke(1.34, 0.14, 1.40, 0.08);
createStroke(1.40, 0.08, 1.40, -0.06);
createStroke(1.40, -0.06, 1.34, -0.12);
createStroke(1.34, -0.12, 1.22, -0.12);
// "1"
createStroke(1.50, 0.14, 1.50, -0.12);
createStroke(1.44, 0.08, 1.50, 0.14);

// 6. Bottom Return Rail & Ground Symbol
// From LED cathode (1.80, -0.15) down to bottom rail (1.80, -1.0)
createWireSegment(1.80, -0.15, 1.80, -1.0);

// Bottom rail running left: (1.80, -1.0) -> (-1.80, -1.0)
createWireSegment(1.80, -1.0, -1.80, -1.0);

// Vertical return back up to bottom of V1 circle: (-1.80, -1.0) -> (-1.80, -0.55)
createWireSegment(-1.80, -1.0, -1.80, -0.55);

// Circuit Ground Reference: Tee junction at x = -1.0, y = -1.0
// Vertical stem: (-1.0, -1.0) -> (-1.0, -1.25)
createWireSegment(-1.0, -1.0, -1.0, -1.25, 0.035, groundMaterial);

// Inverted Triangle Ground Symbol (matching the photo schematic)
const groundShape = new THREE.Shape();
groundShape.moveTo(-1.28, -1.25);
groundShape.lineTo(-0.72, -1.25);
groundShape.lineTo(-1.00, -1.55);
groundShape.closePath();

const groundGeom = new THREE.ExtrudeGeometry(groundShape, extrudeSettings);
const groundMesh = new THREE.Mesh(groundGeom, groundMaterial);
groundMesh.position.set(0, 0, 0);
groundMesh.castShadow = true;
scene.add(groundMesh);

// Add directional light setup for realistic PBR rendering
const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
dirLight.position.set(3, 4, 5);
scene.add(dirLight);

// Export to binary GLB
const outPath = path.resolve('public/models/schematic-led-circuit/model.glb');
const exporter = new GLTFExporter();
exporter.parse(
  scene,
  (result) => {
    fs.writeFileSync(outPath, Buffer.from(result));
    console.log('Successfully generated GLB at:', outPath);
    console.log('File size:', fs.statSync(outPath).size, 'bytes');
  },
  (err) => {
    console.error('Export error:', err);
    process.exit(1);
  },
  { binary: true }
);
