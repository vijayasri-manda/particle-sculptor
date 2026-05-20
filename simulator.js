/**
 * simulator.js
 * WebGL particle engine — Three.js r128 (CDN, global THREE).
 * Manages scene, camera, points, frame loop, annotations.
 */

import { updateParticle } from './particle-behavior.js';

/* THREE is loaded as a classic script before this module, so it lives
   on window. Grab a local alias so linters are happy. */
const T = window.THREE;

const PARTICLE_COUNT = 22000;
const POINT_SIZE     = 2.2;   // base size in pixels (shader multiplies)

// ── Reusable scratch objects (zero GC in hot loop) ──────────────
const _pos   = new T.Vector3();
const _col   = new T.Color();

// ── Scene setup ─────────────────────────────────────────────────
const renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
// r128 uses outputEncoding, not outputColorSpace
renderer.outputEncoding = T.sRGBEncoding || 3001;
document.getElementById('canvas-container').appendChild(renderer.domElement);

const scene  = new T.Scene();
scene.fog    = new T.FogExp2(0x000000, 0.008);

const camera = new T.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 0, 90);

// ── Orbit controls (loaded via CDN, attached to THREE namespace) ─
let controls;
function initControls() {
  controls = new T.OrbitControls(camera, renderer.domElement);
  controls.enableDamping    = true;
  controls.dampingFactor    = 0.06;
  controls.autoRotate       = true;
  controls.autoRotateSpeed  = 0.35;
  controls.minDistance      = 10;
  controls.maxDistance      = 300;
}

// ── Particle geometry ────────────────────────────────────────────
const geometry  = new T.BufferGeometry();
const positions = new Float32Array(PARTICLE_COUNT * 3);
const colors    = new Float32Array(PARTICLE_COUNT * 3);
const sizes     = new Float32Array(PARTICLE_COUNT);

for (let k = 0; k < PARTICLE_COUNT; k++) sizes[k] = POINT_SIZE;

geometry.setAttribute('position', new T.BufferAttribute(positions, 3));
geometry.setAttribute('color',    new T.BufferAttribute(colors,    3));
geometry.setAttribute('size',     new T.BufferAttribute(sizes,     1));

// ── Custom shader material ───────────────────────────────────────
const material = new T.ShaderMaterial({
  vertexColors: true,
  transparent:  true,
  depthWrite:   false,
  blending:     T.AdditiveBlending,

  uniforms: {
    uPixelRatio: { value: renderer.getPixelRatio() },
    uGlow:       { value: 1.0 },
  },

  vertexShader: `
    attribute float size;
    varying vec3 vColor;
    uniform float uPixelRatio;
    uniform float uGlow;
    void main() {
      vColor = color;
      vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
      float dist = length(mvPos.xyz);
      gl_PointSize = size * uPixelRatio * uGlow * (120.0 / dist);
      gl_Position  = projectionMatrix * mvPos;
    }
  `,

  fragmentShader: `
    varying vec3 vColor;
    void main() {
      vec2 uv   = gl_PointCoord - 0.5;
      float r   = dot(uv, uv);
      if (r > 0.25) discard;
      float alpha = (1.0 - r * 4.0);
      alpha = alpha * alpha;
      gl_FragColor = vec4(vColor * (0.8 + alpha * 0.6), alpha * 0.92);
    }
  `,
});

const points = new T.Points(geometry, material);
scene.add(points);

// ── Starfield background ─────────────────────────────────────────
(function addStars() {
  const sg = new T.BufferGeometry();
  const sp = new Float32Array(3000 * 3);
  for (let k = 0; k < 3000 * 3; k++) sp[k] = (Math.random() - 0.5) * 800;
  sg.setAttribute('position', new T.BufferAttribute(sp, 3));
  const sm = new T.PointsMaterial({ color: 0xffffff, size: 0.4, sizeAttenuation: true, transparent: true, opacity: 0.35 });
  scene.add(new T.Points(sg, sm));
})();

// ── Controls state (read by behavior) ───────────────────────────
export const ctrlState = {
  speed:      1.0,
  chaos:      0.8,
  spread:     30,
  twist:      1.0,
  colorMode:  0,
  glow:       1.0,
  autoRotate: true,
  shape:      0,       // float: integer = shape index, fraction = morph blend
  morphSpeed: 0.0,     // auto-morph speed (0 = manual)
};

// ── Auto-morph accumulator (lives outside hot loop) ─────────────
let _morphAccum = 0.0;
export function tickMorph(dt) {
  if (ctrlState.morphSpeed > 0.001) {
    _morphAccum += dt * ctrlState.morphSpeed * 0.4;
    ctrlState.shape = _morphAccum % 8.0;
  }
}

// ── Annotation system ────────────────────────────────────────────
const annotationMap = {};

export function annotate(id, worldPos, label) {
  if (!annotationMap[id]) {
    const el = document.createElement('div');
    el.className = 'annotation';
    el.innerHTML = `<div class="annotation-dot"></div><div class="annotation-label">${label}</div>`;
    document.body.appendChild(el);
    annotationMap[id] = { el, worldPos: worldPos.clone() };
  } else {
    // Update existing annotation
    annotationMap[id].worldPos.copy(worldPos);
    annotationMap[id].el.querySelector('.annotation-label').textContent = label;
  }
}

function updateAnnotations() {
  const w = window.innerWidth, h = window.innerHeight;
  for (const key in annotationMap) {
    const { el, worldPos } = annotationMap[key];
    const v = worldPos.clone().project(camera);
    const x = (v.x *  0.5 + 0.5) * w;
    const y = (v.y * -0.5 + 0.5) * h;
    const behind = v.z > 1.0;
    el.style.opacity  = behind ? '0' : '1';
    el.style.left     = x + 'px';
    el.style.top      = y + 'px';
  }
}

// ── HUD ──────────────────────────────────────────────────────────
export function setInfo(title, desc) {
  document.getElementById('hud-title').textContent = title;
  document.getElementById('hud-desc').textContent  = desc;
}

// ── Stats ────────────────────────────────────────────────────────
const fpsEl    = document.getElementById('stat-fps');
const countEl  = document.getElementById('stat-count');
countEl.textContent = PARTICLE_COUNT.toLocaleString();

let lastTime = performance.now(), frameCount = 0;
function updateFPS(now) {
  frameCount++;
  if (now - lastTime >= 500) {
    fpsEl.textContent = Math.round(frameCount * 1000 / (now - lastTime));
    frameCount = 0;
    lastTime   = now;
  }
}

// ── Frame loop ───────────────────────────────────────────────────
const posAttr = geometry.attributes.position;
const colAttr = geometry.attributes.color;

let startTime = performance.now();
let _lastNow  = performance.now();

function animate(now) {
  requestAnimationFrame(animate);

  const time = (now - startTime) * 0.001;
  const dt   = Math.min((now - (_lastNow || now)) * 0.001, 0.1);
  _lastNow   = now;

  tickMorph(dt);

  // Update glow uniform
  material.uniforms.uGlow.value = ctrlState.glow;

  // Hot loop — zero allocations
  for (let k = 0; k < PARTICLE_COUNT; k++) {
    updateParticle(k, PARTICLE_COUNT, _pos, _col, time, ctrlState);

    posAttr.setXYZ(k, _pos.x, _pos.y, _pos.z);
    colAttr.setXYZ(k, _col.r, _col.g, _col.b);
  }

  posAttr.needsUpdate = true;
  colAttr.needsUpdate = true;

  if (controls) {
    controls.autoRotate = ctrlState.autoRotate;
    controls.update();
  }

  updateAnnotations();
  updateFPS(now);
  renderer.render(scene, camera);
}

// ── Resize ───────────────────────────────────────────────────────
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  material.uniforms.uPixelRatio.value = renderer.getPixelRatio();
});

// ── Boot ─────────────────────────────────────────────────────────
export function boot() {
  initControls();
  requestAnimationFrame(animate);

  // Hide loading screen
  setTimeout(() => {
    const ld = document.getElementById('loading');
    ld.classList.add('hidden');
    setTimeout(() => ld.remove(), 700);
  }, 600);
}
