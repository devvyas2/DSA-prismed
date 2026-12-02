class FileReader {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buf) => {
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

// Helper to save a scene to GLB
function exportScene(scene, outputPath) {
  return new Promise((resolve, reject) => {
    const exporter = new GLTFExporter();
    exporter.parse(
      scene,
      (result) => {
        fs.writeFileSync(outputPath, Buffer.from(result));
        const stats = fs.statSync(outputPath);
        console.log(`Generated ${outputPath} (${(stats.size / 1024).toFixed(1)} KB)`);
        resolve();
      },
      (err) => {
        console.error(`Export failed for ${outputPath}:`, err);
        reject(err);
      },
      { binary: true }
    );
  });
}

// Materials
const emeraldMaterial = new THREE.MeshStandardMaterial({
  color: 0x10b981,
  roughness: 0.3,
  metalness: 0.2,
});

const cyanMaterial = new THREE.MeshStandardMaterial({
  color: 0x38bdf8,
  roughness: 0.3,
  metalness: 0.3,
});

const amberMaterial = new THREE.MeshStandardMaterial({
  color: 0xf59e0b,
  roughness: 0.25,
  metalness: 0.4,
});

const violetMaterial = new THREE.MeshStandardMaterial({
  color: 0x8b5cf6,
  roughness: 0.3,
  metalness: 0.2,
});

const coralMaterial = new THREE.MeshStandardMaterial({
  color: 0xf43f5e,
  roughness: 0.35,
  metalness: 0.2,
});

const slateMaterial = new THREE.MeshStandardMaterial({
  color: 0x1e293b,
  roughness: 0.5,
  metalness: 0.6,
});

const darkBaseMaterial = new THREE.MeshStandardMaterial({
  color: 0x0f172a,
  roughness: 0.8,
  metalness: 0.4,
});

const paperWhiteMaterial = new THREE.MeshStandardMaterial({
  color: 0xf8fafc,
  roughness: 0.4,
  metalness: 0.1,
});

const wireframeReserveMaterial = new THREE.MeshStandardMaterial({
  color: 0x64748b,
  roughness: 0.6,
  metalness: 0.1,
  wireframe: true,
});

// Helper to build a cylinder connector between two 3D points
function createBranch(p1, p2, radius = 0.03, material = slateMaterial) {
  const v1 = new THREE.Vector3(...p1);
  const v2 = new THREE.Vector3(...p2);
  const distance = v1.distanceTo(v2);
  const geom = new THREE.CylinderGeometry(radius, radius, distance, 16);
  const mesh = new THREE.Mesh(geom, material);

  const mid = new THREE.Vector3().addVectors(v1, v2).multiplyScalar(0.5);
  mesh.position.copy(mid);

  const dir = new THREE.Vector3().subVectors(v2, v1).normalize();
  const up = new THREE.Vector3(0, 1, 0);
  const quaternion = new THREE.Quaternion().setFromUnitVectors(up, dir);
  mesh.setRotationFromQuaternion(quaternion);

  return mesh;
}

// ==========================================
// 1. Binary Search Tree & AVL Balancing Model
// ==========================================
async function buildTreeModel() {
  const scene = new THREE.Scene();

  // Pedestal base
  const baseGeom = new THREE.CylinderGeometry(1.6, 1.7, 0.08, 32);
  const baseMesh = new THREE.Mesh(baseGeom, darkBaseMaterial);
  baseMesh.position.set(0, -0.65, 0);
  scene.add(baseMesh);

  // 1. Root Node (Key = 50)
  const rootGroup = new THREE.Group();
  rootGroup.name = 'root-node';
  const rootGeom = new THREE.SphereGeometry(0.18, 32, 24);
  const rootMesh = new THREE.Mesh(rootGeom, amberMaterial);
  rootMesh.position.set(0, 1.2, 0);
  rootGroup.add(rootMesh);

  // Decorative gold halo ring around root
  const haloGeom = new THREE.TorusGeometry(0.24, 0.02, 16, 32);
  const haloMesh = new THREE.Mesh(haloGeom, paperWhiteMaterial);
  haloMesh.rotation.x = Math.PI / 2;
  haloMesh.position.set(0, 1.2, 0);
  rootGroup.add(haloMesh);
  scene.add(rootGroup);

  // 2. Left Child & Subtree (Key = 30)
  const leftGroup = new THREE.Group();
  leftGroup.name = 'left-child-node';
  const leftGeom = new THREE.SphereGeometry(0.15, 32, 24);
  const leftMesh = new THREE.Mesh(leftGeom, cyanMaterial);
  leftMesh.position.set(-0.9, 0.4, 0);
  leftGroup.add(leftMesh);
  leftGroup.add(createBranch([0, 1.2, 0], [-0.9, 0.4, 0], 0.035, cyanMaterial));
  scene.add(leftGroup);

  // 3. Right Child & Subtree (Key = 70)
  const rightGroup = new THREE.Group();
  rightGroup.name = 'right-child-node';
  const rightGeom = new THREE.SphereGeometry(0.15, 32, 24);
  const rightMesh = new THREE.Mesh(rightGeom, emeraldMaterial);
  rightMesh.position.set(0.9, 0.4, 0);
  rightGroup.add(rightMesh);
  rightGroup.add(createBranch([0, 1.2, 0], [0.9, 0.4, 0], 0.035, emeraldMaterial));
  scene.add(rightGroup);

  // 4. Leaf Nodes (Keys = 20, 40, 60, 80)
  const leafGroup = new THREE.Group();
  leafGroup.name = 'leaf-nodes-row';
  const leafPositions = [
    [-1.3, -0.4, 0],
    [-0.5, -0.4, 0],
    [0.5, -0.4, 0],
    [1.3, -0.4, 0],
  ];
  const parents = [
    [-0.9, 0.4, 0],
    [-0.9, 0.4, 0],
    [0.9, 0.4, 0],
    [0.9, 0.4, 0],
  ];

  leafPositions.forEach((pos, i) => {
    const lGeom = new THREE.SphereGeometry(0.11, 24, 20);
    const lMesh = new THREE.Mesh(lGeom, i < 2 ? cyanMaterial : emeraldMaterial);
    lMesh.position.set(...pos);
    leafGroup.add(lMesh);
    leafGroup.add(createBranch(parents[i], pos, 0.025, slateMaterial));
  });
  scene.add(leafGroup);

  // 5. AVL Rotation Pivot & Balancing Mechanism
  const pivotGroup = new THREE.Group();
  pivotGroup.name = 'avl-rotation-pivot';
  const pivotRingGeom = new THREE.TorusGeometry(0.35, 0.035, 16, 32, Math.PI * 1.5);
  const pivotMesh = new THREE.Mesh(pivotRingGeom, violetMaterial);
  pivotMesh.position.set(0, 0.4, -0.15);
  pivotMesh.rotation.z = Math.PI / 4;
  pivotGroup.add(pivotMesh);

  // Arrowhead on rotation ring
  const arrowGeom = new THREE.ConeGeometry(0.08, 0.16, 16);
  const arrowMesh = new THREE.Mesh(arrowGeom, violetMaterial);
  arrowMesh.position.set(0.25, 0.65, -0.15);
  arrowMesh.rotation.z = -Math.PI / 3;
  pivotGroup.add(arrowMesh);
  scene.add(pivotGroup);

  // Lighting
  const sunLight = new THREE.DirectionalLight(0xffffff, 1.4);
  sunLight.position.set(3, 4, 5);
  scene.add(sunLight);
  const fillLight = new THREE.DirectionalLight(0x38bdf8, 0.6);
  fillLight.position.set(-3, 2, -2);
  scene.add(fillLight);

  await exportScene(scene, path.resolve('public/models/binary-search-tree/model.glb'));
}

// ==========================================
// 2. Stack Architecture & Call Frame LIFO Model
// ==========================================
async function buildStackModel() {
  const scene = new THREE.Scene();

  // 1. Stack Base Pointer (Frame Origin)
  const baseGroup = new THREE.Group();
  baseGroup.name = 'stack-base-pointer';
  const foundationGeom = new THREE.BoxGeometry(1.6, 0.12, 1.2);
  const foundationMesh = new THREE.Mesh(foundationGeom, darkBaseMaterial);
  foundationMesh.position.set(0, -0.85, 0);
  baseGroup.add(foundationMesh);

  const bpMarkerGeom = new THREE.BoxGeometry(1.2, 0.22, 0.8);
  const bpMesh = new THREE.Mesh(bpMarkerGeom, slateMaterial);
  bpMesh.position.set(0, -0.7, 0);
  baseGroup.add(bpMesh);

  // Frame label marker: main()
  const frame0Geom = new THREE.BoxGeometry(1.05, 0.04, 0.7);
  const frame0Mesh = new THREE.Mesh(frame0Geom, amberMaterial);
  frame0Mesh.position.set(0, -0.57, 0);
  baseGroup.add(frame0Mesh);
  scene.add(baseGroup);

  // 2. Intermediate Call Frames
  const interGroup = new THREE.Group();
  interGroup.name = 'intermediate-frames';
  // Frame 1: processData()
  const f1Geom = new THREE.BoxGeometry(1.15, 0.22, 0.75);
  const f1Mesh = new THREE.Mesh(f1Geom, slateMaterial);
  f1Mesh.position.set(0, -0.32, 0);
  interGroup.add(f1Mesh);
  const f1Accent = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.03, 0.65), cyanMaterial);
  f1Accent.position.set(0, -0.19, 0);
  interGroup.add(f1Accent);

  // Frame 2: computeHash()
  const f2Geom = new THREE.BoxGeometry(1.15, 0.22, 0.75);
  const f2Mesh = new THREE.Mesh(f2Geom, slateMaterial);
  f2Mesh.position.set(0, 0.06, 0);
  interGroup.add(f2Mesh);
  const f2Accent = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.03, 0.65), violetMaterial);
  f2Accent.position.set(0, 0.19, 0);
  interGroup.add(f2Accent);
  scene.add(interGroup);

  // 3. Top Stack Element / Active Frame
  const topGroup = new THREE.Group();
  topGroup.name = 'active-top-frame';
  const topGeom = new THREE.BoxGeometry(1.2, 0.24, 0.8);
  const topMesh = new THREE.Mesh(topGeom, emeraldMaterial);
  topMesh.position.set(0, 0.44, 0);
  topGroup.add(topMesh);

  // Glowing boundary highlight
  const topRimGeom = new THREE.BoxGeometry(1.24, 0.04, 0.84);
  const topRimMesh = new THREE.Mesh(topRimGeom, paperWhiteMaterial);
  topRimMesh.position.set(0, 0.57, 0);
  topGroup.add(topRimMesh);
  scene.add(topGroup);

  // 4. Stack Pointer (SP / RSP Register Indicator)
  const spGroup = new THREE.Group();
  spGroup.name = 'stack-pointer-register';
  // Downward pointer arrow
  const coneGeom = new THREE.ConeGeometry(0.14, 0.32, 16);
  const coneMesh = new THREE.Mesh(coneGeom, amberMaterial);
  coneMesh.rotation.x = Math.PI; // point downward
  coneMesh.position.set(0, 0.88, 0);
  spGroup.add(coneMesh);

  const spStemGeom = new THREE.CylinderGeometry(0.04, 0.04, 0.22, 16);
  const spStemMesh = new THREE.Mesh(spStemGeom, amberMaterial);
  spStemMesh.position.set(0, 1.1, 0);
  spGroup.add(spStemMesh);

  const spBadgeGeom = new THREE.BoxGeometry(0.6, 0.15, 0.1);
  const spBadgeMesh = new THREE.Mesh(spBadgeGeom, paperWhiteMaterial);
  spBadgeMesh.position.set(0, 1.25, 0);
  spGroup.add(spBadgeMesh);
  scene.add(spGroup);

  // 5. Stack Overflow Guard Page
  const guardGroup = new THREE.Group();
  guardGroup.name = 'stack-overflow-guard';
  const guardPlateGeom = new THREE.BoxGeometry(1.4, 0.06, 0.9);
  const guardPlateMesh = new THREE.Mesh(guardPlateGeom, coralMaterial);
  guardPlateMesh.position.set(0, 1.48, 0);
  guardGroup.add(guardPlateMesh);

  // Hazard striped posts
  const postGeom = new THREE.CylinderGeometry(0.03, 0.03, 0.3, 12);
  [-0.6, 0.6].forEach((x) => {
    const post = new THREE.Mesh(postGeom, coralMaterial);
    post.position.set(x, 1.62, 0);
    guardGroup.add(post);
  });
  scene.add(guardGroup);

  // Lighting
  const light1 = new THREE.DirectionalLight(0xffffff, 1.3);
  light1.position.set(4, 5, 4);
  scene.add(light1);
  const light2 = new THREE.DirectionalLight(0x10b981, 0.5);
  light2.position.set(-3, 2, -2);
  scene.add(light2);

  await exportScene(scene, path.resolve('public/models/stack-data-structure/model.glb'));
}

// ==========================================
// 3. Circular Ring Queue & FIFO Buffer Model
// ==========================================
async function buildQueueModel() {
  const scene = new THREE.Scene();

  // Central platform
  const baseGeom = new THREE.CylinderGeometry(1.5, 1.6, 0.06, 36);
  const baseMesh = new THREE.Mesh(baseGeom, darkBaseMaterial);
  baseMesh.position.set(0, -0.2, 0);
  scene.add(baseMesh);

  // 1. Ring Buffer Storage Slots (8 discrete slots)
  const slotsGroup = new THREE.Group();
  slotsGroup.name = 'ring-buffer-slots';
  const numSlots = 8;
  const radius = 1.0;

  for (let i = 0; i < numSlots; i++) {
    const angle = (i * 2 * Math.PI) / numSlots;
    const x = radius * Math.cos(angle);
    const z = radius * Math.sin(angle);

    // Slot chassis cell
    const cellGeom = new THREE.BoxGeometry(0.38, 0.16, 0.38);
    const cellMesh = new THREE.Mesh(cellGeom, slateMaterial);
    cellMesh.position.set(x, 0.08, z);
    cellMesh.rotation.y = -angle;
    slotsGroup.add(cellMesh);

    // Payload item inside filled slots (slots 2, 3, 4, 5 filled)
    if (i >= 2 && i <= 5) {
      const payloadGeom = new THREE.BoxGeometry(0.24, 0.14, 0.24);
      const payloadMat = i === 2 ? cyanMaterial : i === 5 ? emeraldMaterial : paperWhiteMaterial;
      const payloadMesh = new THREE.Mesh(payloadGeom, payloadMat);
      payloadMesh.position.set(x, 0.23, z);
      payloadMesh.rotation.y = -angle;
      slotsGroup.add(payloadMesh);
    }
  }

  // Torus ring track connecting slots
  const trackGeom = new THREE.TorusGeometry(radius, 0.03, 16, 48);
  const trackMesh = new THREE.Mesh(trackGeom, darkBaseMaterial);
  trackMesh.rotation.x = Math.PI / 2;
  trackMesh.position.set(0, 0.08, 0);
  slotsGroup.add(trackMesh);
  scene.add(slotsGroup);

  // 2. Front Dequeue Pointer (Head, at slot 2: angle = 90 deg -> x=0, z=1.0)
  const frontGroup = new THREE.Group();
  frontGroup.name = 'queue-front-pointer';
  const frontArrow = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 16), cyanMaterial);
  frontArrow.rotation.x = Math.PI;
  frontArrow.position.set(0, 0.55, 1.0);
  frontGroup.add(frontArrow);
  const frontShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 16), cyanMaterial);
  frontShaft.position.set(0, 0.76, 1.0);
  frontGroup.add(frontShaft);
  scene.add(frontGroup);

  // 3. Rear Enqueue Pointer (Tail, at slot 5: angle = 225 deg -> x=-0.71, z=-0.71)
  const rearGroup = new THREE.Group();
  rearGroup.name = 'queue-rear-pointer';
  const rx = radius * Math.cos((5 * 2 * Math.PI) / 8);
  const rz = radius * Math.sin((5 * 2 * Math.PI) / 8);
  const rearArrow = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 16), emeraldMaterial);
  rearArrow.rotation.x = Math.PI;
  rearArrow.position.set(rx, 0.55, rz);
  rearGroup.add(rearArrow);
  const rearShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 16), emeraldMaterial);
  rearShaft.position.set(rx, 0.76, rz);
  rearGroup.add(rearShaft);
  scene.add(rearGroup);

  // 4. Modulo Wrap-Around Seam (between slot 7 and slot 0)
  const seamGroup = new THREE.Group();
  seamGroup.name = 'modulo-wrap-seam';
  const seamAngle = -Math.PI / 8; // midpoint
  const sx = radius * Math.cos(seamAngle);
  const sz = radius * Math.sin(seamAngle);
  const seamMarkerGeom = new THREE.TorusGeometry(0.2, 0.025, 16, 24, Math.PI);
  const seamMesh = new THREE.Mesh(seamMarkerGeom, violetMaterial);
  seamMesh.position.set(sx + 0.15, 0.18, sz);
  seamMesh.rotation.y = Math.PI / 4;
  seamGroup.add(seamMesh);
  scene.add(seamGroup);

  // 5. Capacity Sentinel & Lock-Free Sync Hub
  const hubGroup = new THREE.Group();
  hubGroup.name = 'queue-capacity-sentinel';
  const hubGeom = new THREE.CylinderGeometry(0.35, 0.4, 0.4, 24);
  const hubMesh = new THREE.Mesh(hubGeom, amberMaterial);
  hubMesh.position.set(0, 0.2, 0);
  hubGroup.add(hubMesh);

  const beaconGeom = new THREE.SphereGeometry(0.12, 16, 16);
  const beaconMesh = new THREE.Mesh(beaconGeom, paperWhiteMaterial);
  beaconMesh.position.set(0, 0.45, 0);
  hubGroup.add(beaconMesh);
  scene.add(hubGroup);

  // Lighting
  const light1 = new THREE.DirectionalLight(0xffffff, 1.4);
  light1.position.set(3, 5, 3);
  scene.add(light1);
  const light2 = new THREE.DirectionalLight(0x06b6d4, 0.6);
  light2.position.set(-3, 3, -3);
  scene.add(light2);

  await exportScene(scene, path.resolve('public/models/queue-data-structure/model.glb'));
}

// ==========================================
// 4. Contiguous Array & Dynamic Vector Growth Model
// ==========================================
async function buildArrayModel() {
  const scene = new THREE.Scene();

  // Bench bed
  const bedGeom = new THREE.BoxGeometry(3.6, 0.1, 1.2);
  const bedMesh = new THREE.Mesh(bedGeom, darkBaseMaterial);
  bedMesh.position.set(0.1, -0.4, 0);
  scene.add(bedMesh);

  // 1. Base Address Register Pointer (A[0] at x = -1.2)
  const baseGroup = new THREE.Group();
  baseGroup.name = 'base-address-pointer';
  const cell0Geom = new THREE.BoxGeometry(0.48, 0.38, 0.48);
  const cell0Mesh = new THREE.Mesh(cell0Geom, amberMaterial);
  cell0Mesh.position.set(-1.2, 0.15, 0);
  baseGroup.add(cell0Mesh);

  // Gold Base Pin & Arrow above A[0]
  const arrowGeom = new THREE.ConeGeometry(0.09, 0.22, 16);
  const arrowMesh = new THREE.Mesh(arrowGeom, amberMaterial);
  arrowMesh.rotation.x = Math.PI;
  arrowMesh.position.set(-1.2, 0.52, 0);
  baseGroup.add(arrowMesh);
  scene.add(baseGroup);

  // 2. Contiguous Indexed Data Cells (A[1], A[2], A[3])
  const dataGroup = new THREE.Group();
  dataGroup.name = 'contiguous-data-cells';
  const colors = [emeraldMaterial, cyanMaterial, violetMaterial];
  [-0.6, 0.0, 0.6].forEach((x, idx) => {
    const cGeom = new THREE.BoxGeometry(0.48, 0.38, 0.48);
    const cMesh = new THREE.Mesh(cGeom, colors[idx]);
    cMesh.position.set(x, 0.15, 0);
    dataGroup.add(cMesh);

    // Inner data payload plate
    const pGeom = new THREE.BoxGeometry(0.38, 0.05, 0.38);
    const pMesh = new THREE.Mesh(pGeom, paperWhiteMaterial);
    pMesh.position.set(x, 0.36, 0);
    dataGroup.add(pMesh);
  });
  scene.add(dataGroup);

  // 3. Direct Offset Arithmetic Unit (Formula Bus below cells)
  const busGroup = new THREE.Group();
  busGroup.name = 'offset-arithmetic-unit';
  const busBarGeom = new THREE.BoxGeometry(2.4, 0.08, 0.15);
  const busBarMesh = new THREE.Mesh(busBarGeom, slateMaterial);
  busBarMesh.position.set(-0.3, -0.15, 0.35);
  busGroup.add(busBarMesh);

  // Bus taps to each element
  [-1.2, -0.6, 0.0, 0.6].forEach((x) => {
    const tapGeom = new THREE.CylinderGeometry(0.02, 0.02, 0.25, 12);
    const tapMesh = new THREE.Mesh(tapGeom, amberMaterial);
    tapMesh.rotation.x = Math.PI / 4;
    tapMesh.position.set(x, -0.05, 0.2);
    busGroup.add(tapMesh);
  });
  scene.add(busGroup);

  // 4. Dynamic Geometric Expansion Reserve (Capacity Doubling Buffer)
  const reserveGroup = new THREE.Group();
  reserveGroup.name = 'vector-capacity-reserve';
  [1.2, 1.8].forEach((x) => {
    const resGeom = new THREE.BoxGeometry(0.48, 0.38, 0.48);
    const resMesh = new THREE.Mesh(resGeom, wireframeReserveMaterial);
    resMesh.position.set(x, 0.15, 0);
    reserveGroup.add(resMesh);
  });
  // Expansion arrow
  const expArrowGeom = new THREE.ConeGeometry(0.1, 0.25, 16);
  const expArrow = new THREE.Mesh(expArrowGeom, cyanMaterial);
  expArrow.rotation.z = -Math.PI / 2;
  expArrow.position.set(2.2, 0.15, 0);
  reserveGroup.add(expArrow);
  scene.add(reserveGroup);

  // 5. 64-Byte Cache Line Chunk
  const cacheGroup = new THREE.Group();
  cacheGroup.name = 'cache-line-window';
  // Bracket spanning A[0]..A[3]
  const bracketGeom = new THREE.BoxGeometry(2.45, 0.04, 0.6);
  const bracketMesh = new THREE.Mesh(bracketGeom, paperWhiteMaterial);
  bracketMesh.position.set(-0.3, 0.58, 0);
  cacheGroup.add(bracketMesh);

  // Left and right vertical clips
  const clipGeom = new THREE.BoxGeometry(0.04, 0.2, 0.6);
  const leftClip = new THREE.Mesh(clipGeom, paperWhiteMaterial);
  leftClip.position.set(-1.52, 0.48, 0);
  cacheGroup.add(leftClip);
  const rightClip = new THREE.Mesh(clipGeom, paperWhiteMaterial);
  rightClip.position.set(0.92, 0.48, 0);
  cacheGroup.add(rightClip);
  scene.add(cacheGroup);

  // Lighting
  const light1 = new THREE.DirectionalLight(0xffffff, 1.4);
  light1.position.set(2, 4, 4);
  scene.add(light1);
  const light2 = new THREE.DirectionalLight(0x38bdf8, 0.5);
  light2.position.set(-4, 2, -2);
  scene.add(light2);

  await exportScene(scene, path.resolve('public/models/array-data-structure/model.glb'));
}

async function run() {
  console.log('Generating DSA 3D models...');
  await buildTreeModel();
  await buildStackModel();
  await buildQueueModel();
  await buildArrayModel();
  console.log('All DSA models successfully generated!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

