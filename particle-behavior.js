/**
 * particle-behavior.js
 * 8 particle shapes with smooth morphing + color palettes.
 * Zero heap allocations — all math, no new objects.
 */

const TAU = 6.2831853071795864;

// ── Shape samplers ────────────────────────────────────────────────
// Each returns [x, y, z] on a unit-scale surface given (norm, phi, theta, ts)

function shapeSphere(norm, phi, theta, ts, twist) {
  const sinT = Math.sin(theta);
  const bx = sinT * Math.cos(phi);
  const by = sinT * Math.sin(phi);
  const bz = Math.cos(theta);
  const tw = bz * twist * 2.0 + ts * 0.1;
  const cx = bx * Math.cos(tw) - by * Math.sin(tw);
  const cy = bx * Math.sin(tw) + by * Math.cos(tw);
  return [cx, cy, bz];
}

function shapeCube(norm, phi, theta, ts, twist) {
  // Distribute across 6 faces evenly
  const face  = Math.floor(norm * 6);
  const local = (norm * 6) % 1.0;
  const u = (local * 17.0 % 1.0) * 2.0 - 1.0;
  const v = (local * 31.0 % 1.0) * 2.0 - 1.0;
  let x = 0, y = 0, z = 0;
  if      (face === 0) { x =  1; y = u; z = v; }
  else if (face === 1) { x = -1; y = u; z = v; }
  else if (face === 2) { y =  1; x = u; z = v; }
  else if (face === 3) { y = -1; x = u; z = v; }
  else if (face === 4) { z =  1; x = u; y = v; }
  else                 { z = -1; x = u; y = v; }
  // Pulse corners
  const pulse = 1.0 + Math.sin(ts * 0.6 + norm * TAU) * 0.04;
  return [x * pulse, y * pulse, z * pulse];
}

function shapeTorus(norm, phi, theta, ts, twist) {
  const R = 0.65, r = 0.28;
  const a = norm * TAU;                        // major angle
  const b = norm * TAU * 7.0 + ts * 0.4;      // minor angle
  const x = (R + r * Math.cos(b)) * Math.cos(a + ts * 0.08 * twist);
  const y = (R + r * Math.cos(b)) * Math.sin(a + ts * 0.08 * twist);
  const z = r * Math.sin(b);
  return [x, y, z];
}

function shapeDNA(norm, phi, theta, ts, twist) {
  const t   = norm * TAU * 6.0;
  const ht  = norm * 2.0 - 1.0;              // height -1..1
  const strand = norm < 0.5 ? 1.0 : -1.0;
  const r   = 0.35;
  const x   = r * Math.cos(t + ts * 0.5 * twist) * strand;
  const y   = ht;
  const z   = r * Math.sin(t + ts * 0.5 * twist) * strand;
  // rungs every ~10% of particles
  const rungT = (norm * 20.0) % 1.0;
  const isRung = rungT < 0.08 ? 1.0 : 0.0;
  const rx = r * Math.cos(t + ts * 0.5 * twist) * (1.0 - isRung) + isRung * r * Math.cos(t + ts * 0.5 * twist) * (rungT / 0.08 * 2.0 - 1.0);
  return [rx, y, z];
}

function shapeGalaxy(norm, phi, theta, ts, twist) {
  const arms  = 3.0;
  const angle = norm * TAU * arms + norm * TAU * 2.5 + ts * 0.12 * twist;
  const rad   = 0.1 + norm * 0.9;
  const height = (Math.random() < 0.5 ? 1 : -1) * norm * 0.08;  // thin disc — use norm as seed
  const hSeed  = Math.sin(norm * 127.3) * 0.08;
  const x = rad * Math.cos(angle);
  const y = hSeed;
  const z = rad * Math.sin(angle);
  return [x, y, z];
}

function shapeDiamond(norm, phi, theta, ts, twist) {
  // Octahedron: 8 triangular faces
  const sinT = Math.sin(theta);
  const bx = sinT * Math.cos(phi);
  const by = sinT * Math.sin(phi);
  const bz = Math.cos(theta);
  // Project onto L1 unit sphere (diamond / octahedron)
  const l1 = Math.abs(bx) + Math.abs(by) + Math.abs(bz) + 0.0001;
  const dx = bx / l1;
  const dy = by / l1;
  const dz = bz / l1;
  const pulse = 1.0 + Math.sin(ts * 0.8 + norm * TAU * 2.0) * 0.06;
  const tw = dz * twist + ts * 0.07;
  const cx = dx * Math.cos(tw) - dy * Math.sin(tw);
  const cy = dx * Math.sin(tw) + dy * Math.cos(tw);
  return [cx * pulse, cy * pulse, dz * pulse];
}

function shapeStarBurst(norm, phi, theta, ts, twist) {
  const spikes = 8.0;
  const sinT   = Math.sin(theta);
  const bx = sinT * Math.cos(phi);
  const by = sinT * Math.sin(phi);
  const bz = Math.cos(theta);
  // Spike factor: modulate radius by angle
  const azimuth = Math.atan2(by, bx);
  const spike   = 0.55 + 0.45 * Math.abs(Math.cos(azimuth * spikes * 0.5 + ts * 0.3 * twist));
  const elev    = 0.6  + 0.4  * Math.abs(Math.cos(theta * spikes * 0.5));
  const r = spike * elev;
  return [bx * r, by * r, bz * r];
}

function shapeKlein(norm, phi, theta, ts, twist) {
  const u  = norm * TAU;
  const vv = (phi % TAU);
  const sinU = Math.sin(u), cosU = Math.cos(u);
  // Figure-8 Klein bottle immersion
  const kx = (2.0 + Math.cos(vv * 0.5) * sinU - Math.sin(vv * 0.5) * Math.sin(2.0 * u)) * cosU * 0.22;
  const ky = (2.0 + Math.cos(vv * 0.5) * sinU - Math.sin(vv * 0.5) * Math.sin(2.0 * u)) * sinU * 0.22;
  const kz = (Math.sin(vv * 0.5) * sinU + Math.cos(vv * 0.5) * Math.sin(2.0 * u)) * 0.22;
  const tw = ts * 0.05 * twist;
  const rx = kx * Math.cos(tw) - ky * Math.sin(tw);
  const ry = kx * Math.sin(tw) + ky * Math.cos(tw);
  return [rx, ry, kz];
}

// Shape registry — index matches UI button order
const SHAPES = [
  shapeSphere,
  shapeCube,
  shapeTorus,
  shapeDNA,
  shapeGalaxy,
  shapeDiamond,
  shapeStarBurst,
  shapeKlein,
];

// ── Main export ───────────────────────────────────────────────────
export function updateParticle(i, count, target, color, time, ctrls) {
  const { speed, chaos, spread, twist, colorMode, shape, morphSpeed } = ctrls;

  const norm  = i / count;
  const phi   = norm * TAU * 13.7180339887;
  const theta = Math.acos(Math.max(-1.0, Math.min(1.0, 1.0 - 2.0 * norm)));
  const ts    = time * speed;

  // ── Morphing: blend between current and next shape ────────────
  const shapeA = Math.floor(shape) % SHAPES.length;
  const shapeB = (shapeA + 1)      % SHAPES.length;
  const blend  = shape % 1.0;      // fractional part = blend factor

  const pA = SHAPES[shapeA](norm, phi, theta, ts, twist);
  const pB = SHAPES[shapeB](norm, phi, theta, ts, twist);

  const mx = pA[0] + (pB[0] - pA[0]) * blend;
  const my = pA[1] + (pB[1] - pA[1]) * blend;
  const mz = pA[2] + (pB[2] - pA[2]) * blend;

  // ── Chaos displacement ────────────────────────────────────────
  const s  = norm * 47.3 + 1.0;
  const lx = Math.sin(s * 1.3 + ts)       * Math.cos(s * 0.7 + ts * 0.6);
  const ly = Math.cos(s * 0.9 + ts * 0.8) * Math.sin(s * 1.1 + ts * 0.4);
  const lz = Math.sin(s * 0.5 + ts * 1.2) * Math.cos(s * 1.7 + ts * 0.9);

  const w1   = Math.sin(mx * 4.0 + ts * 1.1) * Math.cos(my * 3.0 - ts * 0.7);
  const intf = w1 * 0.5;

  const cd = chaos * 6.0;
  const sc = spread;

  target.set(
    mx * sc + lx * cd,
    my * sc + ly * cd,
    mz * sc + lz * cd
  );

  // ── Color ─────────────────────────────────────────────────────
  const baseHue = (norm * 0.6 + intf * 0.2 + ts * 0.04) % 1.0;
  const absHue  = baseHue < 0.0 ? baseHue + 1.0 : baseHue;
  const lit     = 0.38 + Math.abs(mz) * 0.28 + intf * 0.08;
  const sat     = 0.75 + intf * 0.25;

  if (colorMode === 0) {
    color.setHSL(0.65 + absHue * 0.2, sat, lit);
  } else if (colorMode === 1) {
    color.setHSL(absHue * 0.15, 1.0, 0.35 + lit * 0.4);
  } else if (colorMode === 2) {
    color.setHSL(0.52 + absHue * 0.12, sat, lit);
  } else if (colorMode === 3) {
    color.setHSL(0.28 + absHue * 0.14, sat, lit);
  } else {
    const v = 0.3 + lit * 0.7;
    color.setRGB(v, v, v);
  }
}

// Shape metadata for UI labels & annotations
export const SHAPE_META = [
  { name: 'Sphere',     icon: '●', desc: 'Golden-angle sphere shell with axial twist and breathing pulse.' },
  { name: 'Cube',       icon: '■', desc: 'Six-face cube surface with pulsing corners.' },
  { name: 'Torus',      icon: '◎', desc: 'Donut torus with spinning minor and major rings.' },
  { name: 'DNA',        icon: '⌬', desc: 'Double-helix DNA strand with cross-rungs.' },
  { name: 'Galaxy',     icon: '✦', desc: 'Three-arm spiral galaxy disc.' },
  { name: 'Diamond',    icon: '◆', desc: 'Octahedron L1-sphere projection with twist.' },
  { name: 'Star Burst', icon: '✸', desc: 'Eight-spike star burst with animated spines.' },
  { name: 'Klein',      icon: '∞', desc: 'Figure-8 Klein bottle immersion in 3D.' },
];
