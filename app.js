import * as THREE from "three";

const PALETTE = {
  ivory: 0xf4f1ea,
  stone: 0xe9e5dc,
  charcoal: 0x172321,
  emerald: 0x315c4c,
  emeraldSoft: 0x4b806b,
  gold: 0xb58b56,
  border: 0xd5d1c7,
};

const LEVEL_COLORS = {
  NONE: 0x23332f,
  FIRST_QUARTILE: 0x315c4c,
  SECOND_QUARTILE: 0x4b7d6a,
  THIRD_QUARTILE: 0x8fa398,
  FOURTH_QUARTILE: 0xb58b56,
};

// State & Reduced Motion
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
let isPaused = reducedMotionQuery.matches;
const motionToggleBtn = document.getElementById("motion-toggle");
const progressBar = document.getElementById("progress-bar");
const header = document.getElementById("site-header");
const contribStage = document.getElementById("contrib-stage");
const tooltip = document.getElementById("contrib-tooltip");
const tooltipDate = document.getElementById("tooltip-date");
const tooltipCount = document.getElementById("tooltip-count");
const resetOrbitBtn = document.getElementById("reset-orbit");

function syncMotionLabel() {
  if (!motionToggleBtn) return;
  motionToggleBtn.textContent = isPaused ? "Play 3D" : "Pause 3D";
}
syncMotionLabel();

motionToggleBtn?.addEventListener("click", () => {
  isPaused = !isPaused;
  syncMotionLabel();
});

reducedMotionQuery.addEventListener("change", (e) => {
  isPaused = e.matches;
  syncMotionLabel();
});

// Renderer & Scene
const canvas = document.getElementById("scene-canvas");
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const bgColorLight = new THREE.Color(PALETTE.ivory);
const bgColorDark = new THREE.Color(PALETTE.charcoal);
scene.background = bgColorLight.clone();
scene.fog = new THREE.Fog(PALETTE.ivory, 14, 34);

const camera = new THREE.PerspectiveCamera(
  42,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);
camera.position.set(5.2, 4.1, 8.6);

// Three-Point Architectural Lighting
const hemiLight = new THREE.HemisphereLight(0xfffaf0, 0x315c4c, 0.85);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xfff8ec, 2.0);
keyLight.position.set(7, 11, 7);
keyLight.castShadow = true;
keyLight.shadow.mapSize.width = 2048;
keyLight.shadow.mapSize.height = 2048;
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 35;
const d = 10;
keyLight.shadow.camera.left = -d;
keyLight.shadow.camera.right = d;
keyLight.shadow.camera.top = d;
keyLight.shadow.camera.bottom = -d;
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0xb58b56, 0.75);
rimLight.position.set(-8, 4, -6);
scene.add(rimLight);

const fillLight = new THREE.PointLight(0x4b806b, 1.4, 24);
fillLight.position.set(-4, 3, 5);
scene.add(fillLight);

// Materials
const matStone = new THREE.MeshStandardMaterial({
  color: PALETTE.ivory,
  roughness: 0.78,
  metalness: 0.04,
});
const matStoneMid = new THREE.MeshStandardMaterial({
  color: PALETTE.stone,
  roughness: 0.72,
  metalness: 0.06,
});
const matCharcoal = new THREE.MeshStandardMaterial({
  color: PALETTE.charcoal,
  roughness: 0.42,
  metalness: 0.25,
});
const matEmerald = new THREE.MeshStandardMaterial({
  color: PALETTE.emerald,
  roughness: 0.34,
  metalness: 0.28,
});
const matGold = new THREE.MeshStandardMaterial({
  color: PALETTE.gold,
  roughness: 0.24,
  metalness: 0.82,
});

// Helper: beveled architectural slab
function createSlab(width, height, depth, material) {
  const geo = new THREE.BoxGeometry(width, height, depth);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ======================================================
// HERO SCULPTURE — Layered 3D Architectural ML Stack
// ======================================================
const sculptureGroup = new THREE.Group();
sculptureGroup.position.set(2.4, -0.35, 0);
scene.add(sculptureGroup);

// Shadow-receiving floor plinth
const floorPlinth = createSlab(6.8, 0.42, 6.8, matStoneMid);
floorPlinth.position.y = -2.0;
sculptureGroup.add(floorPlinth);

// Architectural grid lines etched on plinth
const gridHelper = new THREE.GridHelper(6.4, 12, PALETTE.emerald, PALETTE.border);
gridHelper.position.y = -1.78;
gridHelper.material.opacity = 0.45;
gridHelper.material.transparent = true;
sculptureGroup.add(gridHelper);

// Rear Anchor Towers
const towerLeft = createSlab(0.85, 2.8, 0.85, matCharcoal);
towerLeft.position.set(-2.0, -0.4, -1.8);
sculptureGroup.add(towerLeft);

const towerRight = createSlab(0.7, 1.9, 0.7, matEmerald);
towerRight.position.set(2.1, -0.85, -1.7);
sculptureGroup.add(towerRight);

// Layer 1: Charcoal Foundation Slab
const layer1 = new THREE.Group();
const slab1 = createSlab(4.2, 0.38, 4.2, matCharcoal);
const inlay1 = createSlab(4.28, 0.06, 4.28, matGold);
inlay1.position.y = 0.14;
layer1.add(slab1, inlay1);
layer1.position.y = -0.9;
sculptureGroup.add(layer1);

// Layer 2: Deep Emerald Core Slab + Rising Computation Pillars
const layer2 = new THREE.Group();
const slab2 = createSlab(3.2, 0.44, 3.2, matEmerald);
layer2.add(slab2);
const pillarHeights = [0.65, 1.15, 0.85, 0.55, 1.35, 0.92, 0.7, 1.05, 0.8];
const pillarPositions = [
  [-0.8, -0.8],
  [0, -0.8],
  [0.8, -0.8],
  [-0.8, 0],
  [0, 0],
  [0.8, 0],
  [-0.8, 0.8],
  [0, 0.8],
  [0.8, 0.8],
];
pillarPositions.forEach(([x, z], i) => {
  const h = pillarHeights[i];
  const m = i === 4 ? matGold : i % 2 === 0 ? matStone : matStoneMid;
  const p = createSlab(0.32, h, 0.32, m);
  p.position.set(x, 0.22 + h / 2, z);
  layer2.add(p);
});
layer2.position.y = 0.05;
sculptureGroup.add(layer2);

// Layer 3: Precision Champagne Gold Crown + Gyroscopic Ring
const layer3 = new THREE.Group();
const crownCore = createSlab(1.25, 0.72, 1.25, matGold);
const crownCap = createSlab(0.68, 0.16, 0.68, matStone);
crownCap.position.y = 0.42;
const goldRing = new THREE.Mesh(
  new THREE.TorusGeometry(1.55, 0.045, 20, 90),
  matGold
);
goldRing.rotation.x = Math.PI / 2.25;
goldRing.castShadow = true;
layer3.add(crownCore, crownCap, goldRing);
layer3.position.y = 1.85;
sculptureGroup.add(layer3);

// Subtle Floating Architectural Nodes
const nodeMeshes = [];
const nodeGeo = new THREE.OctahedronGeometry(0.11, 0);
for (let i = 0; i < 8; i++) {
  const angle = (i / 8) * Math.PI * 2;
  const mat = i % 2 === 0 ? matGold : matEmerald;
  const node = new THREE.Mesh(nodeGeo, mat);
  node.position.set(Math.cos(angle) * 2.65, 0.5 + (i % 3) * 0.65, Math.sin(angle) * 2.65);
  node.castShadow = true;
  sculptureGroup.add(node);
  nodeMeshes.push({ mesh: node, angle, baseY: node.position.y });
}

// ======================================================
// INTERACTIVE 3D CONTRIBUTION SKYLINE (REAL IMRUP9 DATA)
// ======================================================
const contribGroup = new THREE.Group();
contribGroup.position.set(0, -14, 0);
scene.add(contribGroup);

const contribBase = createSlab(16.8, 0.35, 3.4, new THREE.MeshStandardMaterial({
  color: 0x111a18,
  roughness: 0.65,
  metalness: 0.2,
}));
contribBase.position.y = -0.18;
contribGroup.add(contribBase);

const contribBars = [];
const barGeo = new THREE.BoxGeometry(0.24, 1, 0.24);
barGeo.translate(0, 0.5, 0);

async function loadContributions() {
  try {
    const res = await fetch("./contributions.json");
    if (!res.ok) return;
    const json = await res.json();
    const cal = json?.data?.user?.contributionsCollection?.contributionCalendar;
    if (!cal) return;

    const totalEl = document.getElementById("total-contrib-count");
    if (totalEl) totalEl.textContent = cal.totalContributions.toLocaleString();

    const weeks = cal.weeks;
    const spacing = 0.3;
    const offsetX = -((weeks.length - 1) * spacing) / 2;
    const offsetZ = -((6) * spacing) / 2;

    weeks.forEach((week, wIdx) => {
      week.contributionDays.forEach((day, dIdx) => {
        const count = day.contributionCount || 0;
        const level = day.contributionLevel || "NONE";
        const targetH = count === 0 ? 0.08 : Math.min(0.25 + count * 0.24, 3.4);

        const mat = new THREE.MeshStandardMaterial({
          color: LEVEL_COLORS[level] ?? LEVEL_COLORS.NONE,
          roughness: level === "FOURTH_QUARTILE" ? 0.28 : 0.48,
          metalness: level === "FOURTH_QUARTILE" ? 0.65 : 0.18,
          emissive: level === "FOURTH_QUARTILE" ? 0x5c4221 : 0x000000,
          emissiveIntensity: 0.28,
        });

        const bar = new THREE.Mesh(barGeo, mat);
        bar.position.set(offsetX + wIdx * spacing, 0, offsetZ + dIdx * spacing);
        bar.scale.y = 0.08;
        bar.castShadow = true;
        bar.receiveShadow = true;
        bar.userData = {
          date: day.date,
          count,
          level,
          targetH,
          baseColor: mat.color.getHex(),
        };
        contribGroup.add(bar);
        contribBars.push(bar);
      });
    });
  } catch (err) {
    console.warn("Could not load contributions.json:", err);
  }
}
loadContributions();

// ======================================================
// SCROLL CHOREOGRAPHY & POINTER TRACKING
// ======================================================
let scrollProgress = 0;
let targetScroll = 0;
const pointer = { x: 0, y: 0, screenX: 0, screenY: 0 };
let hoveredBar = null;
const raycaster = new THREE.Raycaster();
const ndcPointer = new THREE.Vector2(-10, -10);

// Manual Drag Orbit for the 3D Contribution Skyline
let isDraggingContrib = false;
let dragStartX = 0;
let contribOrbitY = 0;
let targetContribOrbitY = 0;

contribStage?.addEventListener("pointerdown", (e) => {
  isDraggingContrib = true;
  dragStartX = e.clientX;
});
window.addEventListener("pointerup", () => {
  isDraggingContrib = false;
});
resetOrbitBtn?.addEventListener("click", () => {
  targetContribOrbitY = 0;
});

window.addEventListener("pointermove", (e) => {
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  pointer.screenX = e.clientX;
  pointer.screenY = e.clientY;
  ndcPointer.x = pointer.x;
  ndcPointer.y = pointer.y;

  if (isDraggingContrib) {
    const dx = e.clientX - dragStartX;
    dragStartX = e.clientX;
    targetContribOrbitY += dx * 0.006;
  }
});

function computeScroll() {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  targetScroll = Math.min(1, Math.max(0, window.scrollY / max));
  if (progressBar) {
    progressBar.style.width = `${targetScroll * 100}%`;
  }
  header?.classList.toggle("scrolled", window.scrollY > 40);

  // Dark header detection when overlapping dark bands
  const contribEl = document.getElementById("contributions");
  const footerEl = document.getElementById("connect");
  let overDark = false;
  if (contribEl) {
    const r = contribEl.getBoundingClientRect();
    if (r.top <= 72 && r.bottom >= 72) overDark = true;
  }
  if (footerEl) {
    const r = footerEl.getBoundingClientRect();
    if (r.top <= 72 && r.bottom >= 72) overDark = true;
  }
  header?.classList.toggle("on-dark", overDark);
}
window.addEventListener("scroll", computeScroll, { passive: true });
computeScroll();

// Interactive CSS 3D Tilt Cards
document.querySelectorAll(".tilt-card").forEach((card) => {
  card.addEventListener("pointermove", (e) => {
    if (isPaused) return;
    const rect = card.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    card.style.transform = `perspective(900px) rotateY(${px * 6}deg) rotateX(${-py * 6}deg) translateZ(6px)`;
  });
  card.addEventListener("pointerleave", () => {
    card.style.transform = "";
  });
});

// Resize
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
});

// Smooth helpers
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

function getBandWeight(elId) {
  const el = document.getElementById(elId);
  if (!el) return 0;
  const r = el.getBoundingClientRect();
  const vh = window.innerHeight;
  const visible = Math.min(r.bottom, vh) - Math.max(r.top, 0);
  return clamp(visible / (vh * 0.72), 0, 1);
}

// ======================================================
// MAIN ANIMATION LOOP
// ======================================================
const clock = new THREE.Clock();
let t = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!isPaused) {
    t += dt;
  }

  scrollProgress = lerp(scrollProgress, targetScroll, 0.08);
  contribOrbitY = lerp(contribOrbitY, targetContribOrbitY, 0.1);

  // Determine dark contribution band blend (0 = warm ivory, 1 = deep forest charcoal)
  const contribWeight = getBandWeight("contributions");
  const targetBg = bgColorLight.clone().lerp(bgColorDark, contribWeight);
  scene.background.lerp(targetBg, 0.09);
  scene.fog.color.copy(scene.background);

  // Position Hero Sculpture vs 3D Contribution Skyline based on scroll
  sculptureGroup.position.y = lerp(-0.35, 11.5, clamp((contribWeight - 0.1) * 1.4, 0, 1));
  sculptureGroup.position.x = lerp(2.4, -2.6, clamp(scrollProgress * 2.1, 0, 1));
  sculptureGroup.rotation.y =
    scrollProgress * Math.PI * 1.15 + pointer.x * 0.22 + (isPaused ? 0 : Math.sin(t * 0.28) * 0.06);
  sculptureGroup.rotation.x = pointer.y * 0.08;

  // Unfold architectural slabs physically as you scroll through Hero -> About -> Skills
  const explode = clamp(scrollProgress * 3.0, 0, 1.15);
  layer1.position.y = -0.9 - explode * 0.45 + (isPaused ? 0 : Math.sin(t * 0.9) * 0.05);
  layer2.position.y = 0.05 + explode * 0.25 + (isPaused ? 0 : Math.sin(t * 0.9 + 0.8) * 0.08);
  layer3.position.y = 1.85 + explode * 0.78 + (isPaused ? 0 : Math.sin(t * 0.9 + 1.6) * 0.11);
  goldRing.rotation.z = isPaused ? 0.2 : t * 0.22;

  nodeMeshes.forEach(({ mesh, angle, baseY }, i) => {
    const r = 2.65 + explode * 0.55;
    mesh.position.x = Math.cos(angle + (isPaused ? 0 : t * 0.12)) * r;
    mesh.position.z = Math.sin(angle + (isPaused ? 0 : t * 0.12)) * r;
    mesh.position.y = baseY + (isPaused ? 0 : Math.sin(t * 1.1 + i) * 0.12);
    mesh.rotation.y = isPaused ? 0 : t * 0.6;
  });

  // Shift key light subtly with pointer so specular gold highlights move physically
  keyLight.position.x = lerp(keyLight.position.x, 7 + pointer.x * 4.5, 0.06);
  keyLight.position.y = lerp(keyLight.position.y, 11 + pointer.y * 3, 0.06);

  // Move 3D Contribution Skyline smoothly into view inside dark band
  const targetContribY = lerp(-12, -0.55, contribWeight);
  contribGroup.position.y = lerp(contribGroup.position.y, targetContribY, 0.08);
  contribGroup.rotation.y = contribOrbitY + (isPaused ? 0 : Math.sin(t * 0.22) * 0.06);

  // Grow contribution bars upward organically when band becomes visible
  contribBars.forEach((bar) => {
    const target = contribWeight > 0.15 ? bar.userData.targetH : 0.08;
    bar.scale.y = lerp(bar.scale.y, target, 0.09);
  });

  // Smooth Camera Choreography
  const camX = lerp(5.2, 0, contribWeight * 0.85) + pointer.x * 0.45;
  const camY = lerp(4.1, 4.9, contribWeight) + pointer.y * 0.35;
  const camZ = lerp(8.6, 12.2, contribWeight);
  camera.position.x = lerp(camera.position.x, camX, 0.06);
  camera.position.y = lerp(camera.position.y, camY, 0.06);
  camera.position.z = lerp(camera.position.z, camZ, 0.06);
  camera.lookAt(0, lerp(0.15, 0.4, contribWeight), 0);

  // Raycast hover tooltips when viewing the 3D contribution skyline
  if (contribWeight > 0.45 && contribBars.length > 0) {
    raycaster.setFromCamera(ndcPointer, camera);
    const hits = raycaster.intersectObjects(contribBars, false);
    if (hits.length > 0) {
      const hit = hits[0].object;
      if (hoveredBar && hoveredBar !== hit) {
        hoveredBar.material.color.setHex(hoveredBar.userData.baseColor);
      }
      hoveredBar = hit;
      hit.material.color.setHex(0xf4f1ea);
      tooltip.hidden = false;
      tooltip.style.left = `${Math.min(window.innerWidth - 180, pointer.screenX + 14)}px`;
      tooltip.style.top = `${Math.max(12, pointer.screenY - 56)}px`;
      tooltipDate.textContent = hit.userData.date;
      const c = hit.userData.count;
      tooltipCount.textContent = `${c} contribution${c === 1 ? "" : "s"}`;
    } else {
      if (hoveredBar) {
        hoveredBar.material.color.setHex(hoveredBar.userData.baseColor);
        hoveredBar = null;
      }
      tooltip.hidden = true;
    }
  } else {
    if (hoveredBar) {
      hoveredBar.material.color.setHex(hoveredBar.userData.baseColor);
      hoveredBar = null;
    }
    tooltip.hidden = true;
  }

  renderer.render(scene, camera);
}
animate();
