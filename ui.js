/**
 * ui.js
 * Wires all panel controls to ctrlState in simulator.js.
 */

import { ctrlState, setInfo, annotate, boot } from './simulator.js';
import { SHAPE_META } from './particle-behavior.js';

const T = window.THREE;

// ── Slider helper ────────────────────────────────────────────────
function makeSlider(id, stateKey, displayFn) {
  const input = document.getElementById(id);
  const valEl = document.getElementById(id + '-val');
  if (!input) return;

  function sync() {
    const min = parseFloat(input.min);
    const max = parseFloat(input.max);
    const val = parseFloat(input.value);
    ctrlState[stateKey] = val;
    if (valEl) valEl.textContent = displayFn ? displayFn(val) : val.toFixed(2);
    const pct = ((val - min) / (max - min) * 100).toFixed(1) + '%';
    input.style.setProperty('--fill', pct);
  }

  input.addEventListener('input', sync);
  sync();
}

makeSlider('ctrl-speed',      'speed',      v => v.toFixed(2));
makeSlider('ctrl-chaos',      'chaos',      v => v.toFixed(2));
makeSlider('ctrl-spread',     'spread',     v => Math.round(v));
makeSlider('ctrl-twist',      'twist',      v => v.toFixed(2));
makeSlider('ctrl-glow',       'glow',       v => v.toFixed(2));
makeSlider('ctrl-morph-speed','morphSpeed', v => v.toFixed(2));

// ── Shape selector ───────────────────────────────────────────────
const shapeGrid = document.getElementById('shape-grid');

// Annotation positions per shape (world-space)
const SHAPE_ANNOTATIONS = [
  [new T.Vector3(0, 32, 0), 'North Pole'],
  [new T.Vector3(32, 32, 32), 'Corner'],
  [new T.Vector3(0, 0, 28), 'Outer Ring'],
  [new T.Vector3(0, 30, 0), 'Helix Top'],
  [new T.Vector3(28, 0, 0), 'Spiral Arm'],
  [new T.Vector3(0, 32, 0), 'Apex'],
  [new T.Vector3(28, 0, 0), 'Spike Tip'],
  [new T.Vector3(0, 0, 0),  'Self-Intersection'],
];

let activeShapeBtn = null;

function selectShape(idx) {
  ctrlState.shape = idx;

  // Update button states
  document.querySelectorAll('.shape-btn').forEach((b, k) => {
    b.classList.toggle('active', k === idx);
  });

  // Update HUD
  const m = SHAPE_META[idx];
  setInfo(m.name + ' Swarm', m.desc + ' Drag to orbit · Scroll to zoom.');

  // Update annotation
  const [pos, label] = SHAPE_ANNOTATIONS[idx];
  annotate('shape-point', pos, label);
  annotate('core', new T.Vector3(0, 0, 0), 'Origin');
}

SHAPE_META.forEach((meta, idx) => {
  const btn = document.createElement('button');
  btn.className    = 'shape-btn';
  btn.dataset.idx  = idx;
  btn.innerHTML    = `<span class="shape-icon">${meta.icon}</span><span class="shape-name">${meta.name}</span>`;
  btn.addEventListener('click', () => selectShape(idx));
  shapeGrid.appendChild(btn);
});

// ── Color swatches ───────────────────────────────────────────────
const swatches = document.querySelectorAll('.swatch');
swatches.forEach((sw, idx) => {
  sw.addEventListener('click', () => {
    swatches.forEach(s => s.classList.remove('active'));
    sw.classList.add('active');
    ctrlState.colorMode = idx;
  });
});
swatches[0].classList.add('active');

// ── Presets ──────────────────────────────────────────────────────
const PRESETS = {
  nebula:   { speed: 0.6,  chaos: 0.5,  spread: 35, twist: 0.8, glow: 1.2, colorMode: 0, shape: 0, morphSpeed: 0.0 },
  inferno:  { speed: 1.8,  chaos: 1.4,  spread: 22, twist: 1.6, glow: 1.5, colorMode: 1, shape: 2, morphSpeed: 0.0 },
  abyss:    { speed: 0.4,  chaos: 1.8,  spread: 40, twist: 2.5, glow: 0.8, colorMode: 2, shape: 7, morphSpeed: 0.0 },
  crystal:  { speed: 1.0,  chaos: 0.3,  spread: 28, twist: 0.4, glow: 1.0, colorMode: 4, shape: 5, morphSpeed: 0.0 },
  morph:    { speed: 0.8,  chaos: 0.6,  spread: 30, twist: 1.0, glow: 1.1, colorMode: 0, shape: 0, morphSpeed: 0.5 },
};

const SLIDER_ID_MAP = {
  speed: 'ctrl-speed', chaos: 'ctrl-chaos', spread: 'ctrl-spread',
  twist: 'ctrl-twist', glow: 'ctrl-glow', morphSpeed: 'ctrl-morph-speed',
};

function syncSliderUI(key, val) {
  const inputId = SLIDER_ID_MAP[key];
  if (!inputId) return;
  const input = document.getElementById(inputId);
  const valEl = document.getElementById(inputId + '-val');
  if (!input) return;
  input.value = val;
  const min = parseFloat(input.min), max = parseFloat(input.max);
  const pct = ((val - min) / (max - min) * 100).toFixed(1) + '%';
  input.style.setProperty('--fill', pct);
  if (valEl) valEl.textContent = Number.isInteger(val) ? val : val.toFixed(2);
}

function applyPreset(name) {
  const p = PRESETS[name];
  if (!p) return;
  Object.assign(ctrlState, p);
  for (const [key, val] of Object.entries(p)) syncSliderUI(key, val);
  if (p.colorMode !== undefined) {
    swatches.forEach(s => s.classList.remove('active'));
    if (swatches[p.colorMode]) swatches[p.colorMode].classList.add('active');
  }
  if (p.shape !== undefined) selectShape(Math.floor(p.shape));
  document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
  document.querySelector(`.preset-btn[data-preset="${name}"]`)?.classList.add('active');
}

document.querySelectorAll('.preset-btn').forEach(btn => {
  btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
});

// ── Toggle: auto-rotate ──────────────────────────────────────────
const rotBtn = document.getElementById('toggle-rotate');
rotBtn.addEventListener('click', () => {
  ctrlState.autoRotate = !ctrlState.autoRotate;
  rotBtn.textContent   = ctrlState.autoRotate ? '⟳ Auto-Rotate ON' : '⟳ Auto-Rotate OFF';
  rotBtn.classList.toggle('on', ctrlState.autoRotate);
});
rotBtn.classList.add('on');

// ── Boot ─────────────────────────────────────────────────────────
selectShape(0);
annotate('core', new T.Vector3(0, 0, 0), 'Origin');
boot();
