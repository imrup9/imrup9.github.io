import * as THREE from "three";

const PALETTE = {
  ivory: 0xf4f1ea,
  stone: 0xe9e5dc,
  bg: 0x101816,
  bgDeep: 0x0b1110,
  charcoal: 0x172321,
  emerald: 0x315c4c,
  emeraldSoft: 0x4b806b,
  gold: 0xc9a16b,
};

const LEVEL_COLORS = {
  NONE: 0x1e2d29,
  FIRST_QUARTILE: 0x315c4c,
  SECOND_QUARTILE: 0x4b7d6a,
  THIRD_QUARTILE: 0x8fa398,
  FOURTH_QUARTILE: 0xc9a16b,
};

// DOM References
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const motionToggleBtn = document.getElementById("motion-toggle");
const progressBar = document.getElementById("progress-bar");
const header = document.getElementById("site-header");
const siteMenu = document.getElementById("site-menu");
const contribStage = document.getElementById("contrib-stage");
const contribFallback = document.getElementById("contrib-fallback");
const contribReadout = document.getElementById("contrib-readout");
const contribStatus = document.getElementById("contrib-status");
const heroFallback = document.getElementById("hero-fallback");
const tooltip = document.getElementById("contrib-tooltip");
const tooltipDate = document.getElementById("tooltip-date");
const tooltipCount = document.getElementById("tooltip-count");
const resetOrbitBtn = document.getElementById("reset-orbit");
const canvas = document.getElementById("scene-canvas");

let isPaused = reducedMotionQuery.matches;
let isTabHidden = document.hidden;
let webglReady = false;
let contribDaysData = [];
let contribTotal = 0;

function syncMotionLabel() {
  if (!motionToggleBtn) return;
  motionToggleBtn.textContent = isPaused ? "Play 3D" : "Pause 3D";
}
syncMotionLabel();

// Close mobile popover cleanly when an anchor link is activated
siteMenu?.addEventListener("click", (e) => {
  const link = e.target.closest("a");
  if (!link) return;
  if (typeof siteMenu.hidePopover === "function" && siteMenu.matches(":popover-open")) {
    siteMenu.hidePopover();
  }
});

// Scroll Progress & Header State
let targetScroll = 0;
let scrollProgress = 0;

function computeScroll() {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  targetScroll = Math.min(1, Math.max(0, window.scrollY / max));
  if (progressBar) {
    progressBar.style.transform = `scaleX(${targetScroll})`;
  }
  header?.classList.toggle("scrolled", window.scrollY > 36);
}
window.addEventListener("scroll", computeScroll, { passive: true });
computeScroll();

// Scroll-Reveal Entrances (compositor-only opacity + transform)
const revealTargets = document.querySelectorAll(
  ".hero-copy, .section-heading, .card, .pillar-card, .project-card, .contrib-header, .contrib-stage, .footer-inner"
);
revealTargets.forEach((el) => el.classList.add("reveal"));
if ("IntersectionObserver" in window && !reducedMotionQuery.matches) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08, rootMargin: "0px 0px -30px 0px" }
  );
  revealTargets.forEach((el) => observer.observe(el));
} else {
  revealTargets.forEach((el) => el.classList.add("is-visible"));
}

// Damped CSS 3D Tilt Cards (desktop fine pointer only)
if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
  document.querySelectorAll(".tilt-card").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      if (isPaused) return;
      const rect = card.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width - 0.5;
      const py = (e.clientY - rect.top) / rect.height - 0.5;
      card.style.transition =
        "border-color 0.28s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.28s cubic-bezier(0.22, 1, 0.36, 1)";
      card.style.transform = `perspective(960px) rotateY(${px * 4.5}deg) rotateX(${-py * 4.5}deg) translate3d(0, -2px, 4px)`;
    });
    card.addEventListener("pointerleave", () => {
      card.style.transition =
        "transform 0.6s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.28s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.28s cubic-bezier(0.22, 1, 0.36, 1)";
      card.style.transform = "";
    });
  });
}

// Shared Contribution Heatmap Static Fallback
function renderStaticHeatmap(days, message) {
  if (!contribFallback) return;
  contribFallback.hidden = false;
  contribFallback.textContent = "";

  if (message) {
    const p = document.createElement("p");
    p.className = "fallback-error";
    p.textContent = message;
    contribFallback.appendChild(p);
    return;
  }

  const grid = document.createElement("div");
  grid.className = "heatmap-grid";
  grid.setAttribute("role", "grid");
  grid.setAttribute("aria-label", "GitHub contribution heatmap");

  days.forEach((day) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "heatmap-cell";
    btn.dataset.level = day.level || "NONE";
    const label = `${day.date}: ${day.count} contribution${day.count === 1 ? "" : "s"}`;
    btn.setAttribute("aria-label", label);
    btn.addEventListener("mouseenter", () => {
      if (contribReadout) contribReadout.textContent = label;
    });
    btn.addEventListener("focus", () => {
      if (contribReadout) contribReadout.textContent = label;
    });
    btn.addEventListener("click", () => {
      if (contribReadout) contribReadout.textContent = label;
    });
    grid.appendChild(btn);
  });

  contribFallback.appendChild(grid);
}

// Load & Validate contributions.json (handles stale/missing data cleanly)
async function loadContributionData() {
  try {
    const res = await fetch("./contributions.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const cal = json?.data?.user?.contributionsCollection?.contributionCalendar;
    if (!cal || !Array.isArray(cal.weeks) || cal.weeks.length === 0) {
      throw new Error("Invalid contribution calendar payload");
    }

    contribTotal = Number(cal.totalContributions) || 0;
    const totalEl = document.getElementById("total-contrib-count");
    const weeksEl = document.getElementById("total-weeks-count");
    if (totalEl) totalEl.textContent = contribTotal.toLocaleString();
    if (weeksEl) weeksEl.textContent = String(cal.weeks.length);

    const parsed = [];
    cal.weeks.forEach((week, wIdx) => {
      (week.contributionDays || []).forEach((day, dIdx) => {
        parsed.push({
          wIdx,
          dIdx,
          date: day.date || "Unknown date",
          count: Number(day.contributionCount) || 0,
          level: day.contributionLevel || "NONE",
        });
      });
    });
    contribDaysData = parsed;

    // Check data freshness
    const lastDay = parsed[parsed.length - 1];
    if (lastDay?.date && contribStatus) {
      const lastTs = Date.parse(`${lastDay.date}T00:00:00Z`);
      const ageDays = Number.isFinite(lastTs)
        ? Math.floor((Date.now() - lastTs) / 86400000)
        : 0;
      contribStatus.textContent =
        ageDays > 7
          ? `Snapshot as of ${lastDay.date} (${ageDays}d old)`
          : `Data updated through ${lastDay.date}`;
    }

    if (webglReady && typeof buildInstancedSkyline === "function") {
      buildInstancedSkyline(cal.weeks.length, parsed);
    } else {
      renderStaticHeatmap(parsed);
    }
  } catch (err) {
    console.warn("Contribution data unavailable:", err);
    if (contribStatus) {
      contribStatus.textContent = "Live contribution snapshot unavailable.";
    }
    const totalEl = document.getElementById("total-contrib-count");
    if (totalEl) totalEl.textContent = "—";
    renderStaticHeatmap([], "Contribution data could not be loaded. View activity on github.com/imrup9.");
  }
}

// ======================================================
// WEBGL DETECTION & GRACEFUL FALLBACK
// ======================================================
function hasWebGLSupport() {
  if (!canvas) return false;
  try {
    return Boolean(
      canvas.getContext("webgl2", { antialias: true, powerPreference: "high-performance" }) ||
        canvas.getContext("webgl", { antialias: true })
    );
  } catch {
    return false;
  }
}

let buildInstancedSkyline = null;
let rafId = null;

function activateFallback(reason) {
  webglReady = false;
  document.documentElement.classList.add("no-webgl");
  if (heroFallback) heroFallback.hidden = false;
  if (motionToggleBtn) motionToggleBtn.hidden = true;
  if (reason && contribStatus && !contribStatus.textContent) {
    contribStatus.textContent = reason;
  }
  if (contribDaysData.length > 0) {
    renderStaticHeatmap(contribDaysData);
  }
}

if (!hasWebGLSupport()) {
  activateFallback("WebGL unavailable — showing interactive 2D contribution heatmap.");
  loadContributionData();
} else {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    webglReady = true;
  } catch (err) {
    console.warn("Three.js WebGL initialization failed:", err);
    activateFallback("WebGL unavailable — showing interactive 2D contribution heatmap.");
    loadContributionData();
  }

  if (webglReady && renderer) {
    const isSmallScreen = () => window.innerWidth < 960;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSmallScreen() ? 1.5 : 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = null;
      activateFallback("Graphics context paused — showing 2D heatmap fallback.");
    });

    const scene = new THREE.Scene();
    const bgColorBase = new THREE.Color(PALETTE.bg);
    const bgColorDeep = new THREE.Color(PALETTE.bgDeep);
    scene.background = bgColorBase.clone();
    scene.fog = new THREE.Fog(PALETTE.bg, 13, 34);

    const camera = new THREE.PerspectiveCamera(
      42,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );
    camera.position.set(5.2, 4.1, 8.6);

    // Three-Point Dark Studio Architectural Lighting
    const hemiLight = new THREE.HemisphereLight(0xf4f1ea, 0x172321, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4df, 2.4);
    keyLight.position.set(7, 11, 7);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = isSmallScreen() ? 1024 : 2048;
    keyLight.shadow.mapSize.height = isSmallScreen() ? 1024 : 2048;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 35;
    const d = 10;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(PALETTE.gold, 1.35);
    rimLight.position.set(-8, 5, -6);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(PALETTE.emeraldSoft, 2.5, 28);
    fillLight.position.set(-4, 2.5, 5.5);
    scene.add(fillLight);

    // Materials
    const matCharcoal = new THREE.MeshStandardMaterial({
      color: PALETTE.charcoal,
      roughness: 0.42,
      metalness: 0.25,
    });
    const matEmeraldCeramic = new THREE.MeshStandardMaterial({
      color: PALETTE.emerald,
      roughness: 0.48,
      metalness: 0.14,
      side: THREE.DoubleSide,
    });
    const matBrushedGold = new THREE.MeshStandardMaterial({
      color: PALETTE.gold,
      roughness: 0.22,
      metalness: 0.86,
    });

    // ======================================================
    // HERO SCULPTURE — Sculpted 3D Torus-Knot Neural Ribbon
    // ======================================================
    const sculptureGroup = new THREE.Group();
    sculptureGroup.position.set(2.35, 0.15, 0);
    scene.add(sculptureGroup);

    class TorusKnotCurve extends THREE.Curve {
      constructor(p = 2, q = 3, majorR = 1.65, minorR = 0.62, zScale = 0.95) {
        super();
        this.p = p;
        this.q = q;
        this.majorR = majorR;
        this.minorR = minorR;
        this.zScale = zScale;
      }
      getPoint(t, target = new THREE.Vector3()) {
        const phi = t * Math.PI * 2;
        const r = this.majorR + this.minorR * Math.cos(this.q * phi);
        return target.set(
          r * Math.cos(this.p * phi),
          r * Math.sin(this.p * phi),
          this.minorR * Math.sin(this.q * phi) * this.zScale
        );
      }
    }

    const mainCurve = new TorusKnotCurve(2, 3, 1.55, 0.62, 1.05);
    const segments = isSmallScreen() ? 160 : 220;
    const ribbonWidth = 0.44;
    const railOffset = ribbonWidth * 0.5;
    const innerRailScale = 0.78;

    const ribbonPositions = [];
    const ribbonIndices = [];
    const edgeAPoints = [];
    const edgeBPoints = [];
    const innerRailPoints = [];
    const ribCenters = [];

    const center = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const binormal = new THREE.Vector3();
    const worldUp = new THREE.Vector3(0, 0, 1);

    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      mainCurve.getPoint(u, center);
      mainCurve.getTangent(u, tangent).normalize();

      normal.crossVectors(tangent, worldUp);
      if (normal.lengthSq() < 0.0001) normal.set(1, 0, 0);
      normal.normalize();
      const twist = u * Math.PI * 4;
      binormal.crossVectors(tangent, normal).normalize();
      const twisted = normal
        .clone()
        .multiplyScalar(Math.cos(twist))
        .add(binormal.clone().multiplyScalar(Math.sin(twist)))
        .normalize();
      const outVec = new THREE.Vector3().crossVectors(tangent, twisted).normalize();

      const pA = center.clone().addScaledVector(twisted, railOffset);
      const pB = center.clone().addScaledVector(twisted, -railOffset);
      const pIn = center.clone().multiplyScalar(innerRailScale).addScaledVector(outVec, 0.22);

      ribbonPositions.push(pA.x, pA.y, pA.z, pB.x, pB.y, pB.z);
      edgeAPoints.push(pA);
      edgeBPoints.push(pB);
      innerRailPoints.push(pIn);

      if (i < segments && i % 4 === 0) {
        ribCenters.push([pA.clone(), pIn.clone()]);
        ribCenters.push([pB.clone(), pIn.clone()]);
      }
      if (i < segments) {
        const a = i * 2;
        ribbonIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }

    const ribbonGeo = new THREE.BufferGeometry();
    ribbonGeo.setAttribute("position", new THREE.Float32BufferAttribute(ribbonPositions, 3));
    ribbonGeo.setIndex(ribbonIndices);
    ribbonGeo.computeVertexNormals();
    const ribbonMesh = new THREE.Mesh(ribbonGeo, matEmeraldCeramic);
    ribbonMesh.castShadow = true;
    ribbonMesh.receiveShadow = true;
    sculptureGroup.add(ribbonMesh);

    const railACurve = new THREE.CatmullRomCurve3(edgeAPoints.slice(0, -1), true);
    const railBCurve = new THREE.CatmullRomCurve3(edgeBPoints.slice(0, -1), true);
    const innerCurve = new THREE.CatmullRomCurve3(innerRailPoints.slice(0, -1), true);

    const tubeSegs = isSmallScreen() ? 140 : 200;
    const railAMesh = new THREE.Mesh(new THREE.TubeGeometry(railACurve, tubeSegs, 0.048, 10, true), matBrushedGold);
    const railBMesh = new THREE.Mesh(new THREE.TubeGeometry(railBCurve, tubeSegs, 0.048, 10, true), matBrushedGold);
    const innerRailMesh = new THREE.Mesh(new THREE.TubeGeometry(innerCurve, tubeSegs, 0.032, 8, true), matBrushedGold);
    railAMesh.castShadow = true;
    railBMesh.castShadow = true;
    innerRailMesh.castShadow = true;
    sculptureGroup.add(railAMesh, railBMesh, innerRailMesh);

    // Instanced Radial Ribs (1 draw call instead of 100+)
    const ribGeo = new THREE.CylinderGeometry(0.018, 0.018, 1, 6);
    const ribInstanced = new THREE.InstancedMesh(ribGeo, matBrushedGold, ribCenters.length);
    ribInstanced.castShadow = true;
    const dummy = new THREE.Object3D();
    const upAxis = new THREE.Vector3(0, 1, 0);
    const dir = new THREE.Vector3();
    let ribCount = 0;
    ribCenters.forEach(([start, end]) => {
      dir.subVectors(end, start);
      const len = dir.length();
      if (len < 0.05) return;
      dummy.position.copy(start).addScaledVector(dir, 0.5);
      dummy.scale.set(1, len, 1);
      dummy.quaternion.setFromUnitVectors(upAxis, dir.normalize());
      dummy.updateMatrix();
      ribInstanced.setMatrixAt(ribCount++, dummy.matrix);
    });
    ribInstanced.count = ribCount;
    ribInstanced.instanceMatrix.needsUpdate = true;
    sculptureGroup.add(ribInstanced);

    const charcoalCurve = new TorusKnotCurve(3, 5, 1.72, 0.58, 1.15);
    const charcoalStrand = new THREE.Mesh(
      new THREE.TubeGeometry(charcoalCurve, tubeSegs + 20, 0.055, 10, true),
      matCharcoal
    );
    charcoalStrand.castShadow = true;
    sculptureGroup.add(charcoalStrand);

    const shadowFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      new THREE.ShadowMaterial({ color: 0x050908, opacity: 0.25 })
    );
    shadowFloor.rotation.x = -Math.PI / 2;
    shadowFloor.position.y = -2.65;
    shadowFloor.receiveShadow = true;
    sculptureGroup.add(shadowFloor);

    // ======================================================
    // INSTANCED 3D CONTRIBUTION SKYLINE (1 DRAW CALL)
    // ======================================================
    const contribGroup = new THREE.Group();
    contribGroup.position.set(0, -14, 0);
    scene.add(contribGroup);

    const contribBase = new THREE.Mesh(
      new THREE.BoxGeometry(16.8, 0.34, 3.4),
      new THREE.MeshStandardMaterial({ color: 0x0d1513, roughness: 0.65, metalness: 0.2 })
    );
    contribBase.position.y = -0.17;
    contribBase.receiveShadow = true;
    contribGroup.add(contribBase);

    const barGeo = new THREE.BoxGeometry(0.24, 1, 0.24);
    barGeo.translate(0, 0.5, 0);
    const barMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.38,
      metalness: 0.26,
    });

    let contribMesh = null;
    let barMeta = [];
    let barCurrentHeights = [];
    let hoveredInstance = -1;
    const tempColor = new THREE.Color();
    const tempHighlight = new THREE.Color(PALETTE.ivory);
    const tempMatrix = new THREE.Matrix4();
    const tempPos = new THREE.Vector3();
    const tempScale = new THREE.Vector3(1, 0.08, 1);
    const tempQuat = new THREE.Quaternion();

    buildInstancedSkyline = (weekCount, days) => {
      if (contribMesh) {
        contribGroup.remove(contribMesh);
        contribMesh.dispose?.();
      }
      contribBase.scale.x = Math.max(1, (weekCount * 0.3 + 0.9) / 16.8);

      contribMesh = new THREE.InstancedMesh(barGeo, barMat, days.length);
      contribMesh.castShadow = true;
      contribMesh.receiveShadow = true;

      const spacing = 0.3;
      const offsetX = -((weekCount - 1) * spacing) / 2;
      const offsetZ = -(6 * spacing) / 2;

      barMeta = [];
      barCurrentHeights = new Float32Array(days.length);

      days.forEach((day, idx) => {
        const targetH = day.count === 0 ? 0.08 : Math.min(0.25 + day.count * 0.24, 3.4);
        const x = offsetX + day.wIdx * spacing;
        const z = offsetZ + day.dIdx * spacing;
        const baseHex = LEVEL_COLORS[day.level] ?? LEVEL_COLORS.NONE;

        barCurrentHeights[idx] = 0.08;
        barMeta.push({ ...day, x, z, targetH, baseHex });

        tempPos.set(x, 0, z);
        tempScale.set(1, 0.08, 1);
        tempMatrix.compose(tempPos, tempQuat, tempScale);
        contribMesh.setMatrixAt(idx, tempMatrix);
        contribMesh.setColorAt(idx, tempColor.setHex(baseHex));
      });

      contribMesh.instanceMatrix.needsUpdate = true;
      if (contribMesh.instanceColor) contribMesh.instanceColor.needsUpdate = true;
      contribGroup.add(contribMesh);
    };

    // Pointer, Touch, and Keyboard Orbit Controls
    const pointer = { x: 0, y: 0, screenX: 0, screenY: 0 };
    const smoothPointer = { x: 0, y: 0 };
    const ndcPointer = new THREE.Vector2(-10, -10);
    const raycaster = new THREE.Raycaster();
    let pointerDirty = false;

    let isDraggingContrib = false;
    let dragStartX = 0;
    let dragMoved = false;
    let contribOrbitY = 0;
    let targetContribOrbitY = 0;

    contribStage?.addEventListener("pointerdown", (e) => {
      isDraggingContrib = true;
      dragMoved = false;
      dragStartX = e.clientX;
      contribStage.setPointerCapture?.(e.pointerId);
    });

    contribStage?.addEventListener("pointermove", (e) => {
      if (isDraggingContrib) {
        const dx = e.clientX - dragStartX;
        if (Math.abs(dx) > 2) dragMoved = true;
        dragStartX = e.clientX;
        targetContribOrbitY += dx * 0.007;
      }
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
      pointer.screenX = e.clientX;
      pointer.screenY = e.clientY;
      ndcPointer.set(pointer.x, pointer.y);
      pointerDirty = true;
    });

    const endDrag = (e) => {
      if (isDraggingContrib && !dragMoved && e?.type === "pointerup") {
        // Treat clean tap as raycast inspection on mobile
        pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
        pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
        pointer.screenX = e.clientX;
        pointer.screenY = e.clientY;
        ndcPointer.set(pointer.x, pointer.y);
        pointerDirty = true;
      }
      isDraggingContrib = false;
    };
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", () => {
      isDraggingContrib = false;
    });

    // Global gentle lighting parallax
    window.addEventListener(
      "pointermove",
      (e) => {
        if (isDraggingContrib) return;
        pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
        pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
      },
      { passive: true }
    );

    // Keyboard Orbit Controls for accessibility
    contribStage?.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        targetContribOrbitY -= 0.22;
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        targetContribOrbitY += 0.22;
      } else if (e.key === "Home" || e.key === "r" || e.key === "R") {
        targetContribOrbitY = 0;
      }
    });

    resetOrbitBtn?.addEventListener("click", () => {
      targetContribOrbitY = 0;
      if (contribReadout) {
        contribReadout.textContent = "Angle reset · Hover or tap any column for exact count";
      }
    });

    // Clear hover cleanly
    function clearHover() {
      if (hoveredInstance !== -1 && contribMesh && contribMesh.instanceColor) {
        contribMesh.setColorAt(hoveredInstance, tempColor.setHex(barMeta[hoveredInstance].baseHex));
        contribMesh.instanceColor.needsUpdate = true;
        hoveredInstance = -1;
      }
      if (tooltip) tooltip.hidden = true;
    }

    // Resize Handler
    function handleResize() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 960 ? 1.5 : 2));
      const small = w < 960;
      const s = small ? 0.72 : w >= 1600 ? 1.08 : 1.0;
      sculptureGroup.scale.setScalar(s);
    }
    window.addEventListener("resize", handleResize);
    handleResize();

    // Helpers
    const lerp = (a, b, k) => a + (b - a) * k;
    const damp = (a, b, lambda, dt) => THREE.MathUtils.damp(a, b, lambda, dt);
    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

    function getBandWeight(elId) {
      const el = document.getElementById(elId);
      if (!el) return 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const visible = Math.min(r.bottom, vh) - Math.max(r.top, 0);
      return clamp(visible / (vh * 0.7), 0, 1);
    }

    const clock = new THREE.Clock();
    let t = 0;

    function renderFrame() {
      const dt = Math.min(clock.getDelta(), 0.05);
      if (!isPaused) t += dt;

      smoothPointer.x = damp(smoothPointer.x, pointer.x, 4.5, dt);
      smoothPointer.y = damp(smoothPointer.y, pointer.y, 4.5, dt);
      scrollProgress = damp(scrollProgress, targetScroll, 4.2, dt);
      contribOrbitY = damp(contribOrbitY, targetContribOrbitY, 5.5, dt);

      const contribWeight = getBandWeight("contributions");
      const targetBg = bgColorBase.clone().lerp(bgColorDeep, contribWeight);
      scene.background.lerp(targetBg, 1 - Math.exp(-4.5 * dt));
      scene.fog.color.copy(scene.background);

      // Sculpture framing balanced for desktop, tablet, and mobile
      const small = window.innerWidth < 960;
      const baseHeroX = small ? 0 : 2.5;
      const targetSculptY =
        lerp(small ? -1.45 : 0.32, 11.5, clamp((contribWeight - 0.1) * 1.4, 0, 1)) +
        (isPaused ? 0 : Math.sin(t * 0.72) * 0.14);
      const targetSculptX = small ? 0 : lerp(baseHeroX, -2.5, clamp(scrollProgress * 2.1, 0, 1));

      sculptureGroup.position.y = damp(sculptureGroup.position.y, targetSculptY, 4.8, dt);
      sculptureGroup.position.x = damp(sculptureGroup.position.x, targetSculptX, 4.5, dt);
      sculptureGroup.rotation.y = damp(
        sculptureGroup.rotation.y,
        scrollProgress * Math.PI * 1.35 + smoothPointer.x * 0.3 + (isPaused ? 0 : t * 0.14),
        4.5,
        dt
      );
      sculptureGroup.rotation.x = damp(
        sculptureGroup.rotation.x,
        smoothPointer.y * 0.14 + Math.sin(scrollProgress * Math.PI) * 0.25 + (isPaused ? 0 : Math.sin(t * 0.42) * 0.06),
        4.5,
        dt
      );

      charcoalStrand.rotation.z = isPaused ? 0 : -t * 0.11;
      innerRailMesh.rotation.z = isPaused ? 0 : t * 0.055;

      keyLight.position.x = damp(keyLight.position.x, 7 + smoothPointer.x * 4.5, 3.8, dt);
      keyLight.position.y = damp(keyLight.position.y, 11 + smoothPointer.y * 3.2, 3.8, dt);

      // Instanced 3D Contribution Skyline — centered inside #contrib-stage window
      const targetContribY = lerp(-12, small ? 0.6 : -0.35, contribWeight);
      contribGroup.position.y = damp(contribGroup.position.y, targetContribY, 4.8, dt);
      contribGroup.rotation.y = contribOrbitY + (isPaused ? 0 : Math.sin(t * 0.2) * 0.04);

      if (contribMesh && barMeta.length > 0) {
        let matrixDirty = false;
        const grow = contribWeight > 0.15;
        for (let i = 0; i < barMeta.length; i++) {
          const m = barMeta[i];
          const targetH = grow ? m.targetH : 0.08;
          const prevH = barCurrentHeights[i];
          const nextH = damp(prevH, targetH, 5.2, dt);
          if (Math.abs(nextH - prevH) > 0.001) {
            barCurrentHeights[i] = nextH;
            tempPos.set(m.x, 0, m.z);
            tempScale.set(1, nextH, 1);
            tempMatrix.compose(tempPos, tempQuat, tempScale);
            contribMesh.setMatrixAt(i, tempMatrix);
            matrixDirty = true;
          }
        }
        if (matrixDirty) contribMesh.instanceMatrix.needsUpdate = true;
      }

      // Camera Choreography (pulls back so all 53 weeks fit cleanly inside stage frame)
      const camX = lerp(small ? 0 : 5.1, 0, contribWeight * 0.92) + smoothPointer.x * (small ? 0.2 : 0.4);
      const camY = lerp(small ? 3.2 : 4.0, small ? 8.2 : 7.2, contribWeight) + smoothPointer.y * 0.3;
      const camZ = lerp(small ? 10.6 : 8.8, small ? 22.0 : 16.4, contribWeight);
      camera.position.x = damp(camera.position.x, camX, 3.6, dt);
      camera.position.y = damp(camera.position.y, camY, 3.6, dt);
      camera.position.z = damp(camera.position.z, camZ, 3.6, dt);
      camera.lookAt(0, lerp(0.15, small ? 1.5 : 1.0, contribWeight), 0);

      // Demand-driven raycasting against single InstancedMesh
      if (contribWeight > 0.4 && contribMesh) {
        if (pointerDirty) {
          pointerDirty = false;
          raycaster.setFromCamera(ndcPointer, camera);
          const hits = raycaster.intersectObject(contribMesh, false);
          if (hits.length > 0 && hits[0].instanceId !== undefined) {
            const id = hits[0].instanceId;
            const info = barMeta[id];
            if (hoveredInstance !== -1 && hoveredInstance !== id && contribMesh.instanceColor) {
              contribMesh.setColorAt(hoveredInstance, tempColor.setHex(barMeta[hoveredInstance].baseHex));
            }
            hoveredInstance = id;
            contribMesh.setColorAt(id, tempHighlight);
            if (contribMesh.instanceColor) contribMesh.instanceColor.needsUpdate = true;

            const text = `${info.date}: ${info.count} contribution${info.count === 1 ? "" : "s"}`;
            if (contribReadout) contribReadout.textContent = text;
            if (tooltip && tooltipDate && tooltipCount) {
              tooltip.hidden = false;
              tooltip.style.left = `${Math.min(window.innerWidth - 190, Math.max(12, pointer.screenX + 14))}px`;
              tooltip.style.top = `${Math.max(12, pointer.screenY - 56)}px`;
              tooltipDate.textContent = info.date;
              tooltipCount.textContent = `${info.count} contribution${info.count === 1 ? "" : "s"}`;
            }
          } else {
            clearHover();
          }
        }
      } else if (hoveredInstance !== -1) {
        clearHover();
      }

      renderer.render(scene, camera);
    }

    function loop() {
      if (isTabHidden) {
        rafId = null;
        return;
      }
      rafId = requestAnimationFrame(loop);
      renderFrame();
    }

    // Pause WebGL loop cleanly when tab is inactive
    document.addEventListener("visibilitychange", () => {
      isTabHidden = document.hidden;
      if (isTabHidden) {
        if (rafId !== null) cancelAnimationFrame(rafId);
        rafId = null;
      } else if (webglReady && rafId === null) {
        clock.getDelta(); // Flush elapsed time so animation doesn't jump
        loop();
      }
    });

    // Motion Toggle & Reduced Motion listener
    motionToggleBtn?.addEventListener("click", () => {
      isPaused = !isPaused;
      syncMotionLabel();
    });
    reducedMotionQuery.addEventListener("change", (e) => {
      isPaused = e.matches;
      syncMotionLabel();
    });

    // Kick off data load and animation loop
    loadContributionData();
    loop();
  }
}
