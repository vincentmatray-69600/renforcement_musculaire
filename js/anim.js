// Moteur d'animation SVG des exercices.
//
// Un personnage "fil de fer" est décrit par des images-clés (poses). Chaque pose
// donne la position du bassin (hip), l'angle du tronc (t) et, pour chaque membre,
// soit des angles absolus (cinématique directe), soit une cible à atteindre
// (cinématique inverse à deux segments). Le moteur interpole entre les poses.
//
// Convention d'angle (degrés) : 0 = vers le bas, 90 = vers l'avant (droite),
// 180 = vers le haut, -90 = vers l'arrière (gauche). Le personnage regarde à droite.
// Voir docs/ARCHITECTURE.md pour le format complet.

const LEN = { torso: 46, neck: 5, head: 9, upper: 26, fore: 24, thigh: 36, shin: 36, foot: 11 };
const HALF = { front: { sh: 13, hip: 7 }, side: { sh: 0, hip: 0 } };
const NS = 'http://www.w3.org/2000/svg';

const rad = (d) => (d * Math.PI) / 180;
const vec = (a, l) => [Math.sin(rad(a)) * l, Math.cos(rad(a)) * l];
const angOf = (dx, dy) => (Math.atan2(dx, dy) * 180) / Math.PI;
const add = (p, q) => [p[0] + q[0], p[1] + q[1]];
const lerp = (a, b, u) => a + (b - a) * u;
const lerp2 = (p, q, u) => [lerp(p[0], q[0], u), lerp(p[1], q[1], u)];
const ease = (u) => 0.5 - Math.cos(Math.PI * u) / 2;

/** Cinématique inverse 2 segments. Retourne [angle segment 1, angle segment 2]. */
export function ik(root, target, a, b, s) {
  const dx = target[0] - root[0];
  const dy = target[1] - root[1];
  const th = angOf(dx, dy);
  let d = Math.hypot(dx, dy);
  d = Math.min(Math.max(d, Math.abs(a - b) + 0.01), a + b - 0.01);
  const c = (a * a + d * d - b * b) / (2 * a * d);
  const A = (Math.acos(Math.min(1, Math.max(-1, c))) * 180) / Math.PI;
  const j1 = th + s * A;
  const mid = add(root, vec(j1, a));
  return [j1, angOf(target[0] - mid[0], target[1] - mid[1])];
}

const LIMBS = [
  { key: 'a1', target: 'h1', root: 'sh1', side: 1, arm: true },
  { key: 'a2', target: 'h2', root: 'sh2', side: 2, arm: true },
  { key: 'l1', target: 'f1', root: 'hp1', side: 1, arm: false },
  { key: 'l2', target: 'f2', root: 'hp2', side: 2, arm: false },
];

function bendFor(anim, limb) {
  const custom = anim.bend && anim.bend[limb.key];
  if (custom !== undefined) return custom;
  if (anim.view === 'front') return limb.side === 1 ? (limb.arm ? -1 : 1) : limb.arm ? 1 : -1;
  return limb.arm ? -1 : 1;
}

function roots(p, view) {
  const h = HALF[view] || HALF.side;
  const neck = add(p.hip, vec(p.t, LEN.torso));
  const o1 = vec(p.t - 90, 1);
  const o2 = vec(p.t + 90, 1);
  return {
    neck,
    sh1: add(neck, [o1[0] * h.sh, o1[1] * h.sh]),
    sh2: add(neck, [o2[0] * h.sh, o2[1] * h.sh]),
    hp1: add(p.hip, [o1[0] * h.hip, o1[1] * h.hip]),
    hp2: add(p.hip, [o2[0] * h.hip, o2[1] * h.hip]),
  };
}

const limbLens = (limb) => (limb.arm ? [LEN.upper, LEN.fore] : [LEN.thigh, LEN.shin]);

/** Résout une pose-clé : calcule les angles de chaque membre. */
function resolveFrame(anim, f) {
  const r = roots(f, anim.view);
  const out = {};
  for (const limb of LIMBS) {
    if (f[limb.target]) {
      const [a, b] = limbLens(limb);
      out[limb.key] = ik(r[limb.root], f[limb.target], a, b, bendFor(anim, limb));
    } else {
      out[limb.key] = f[limb.key] || [0, 0];
    }
  }
  return out;
}

/** Pose interpolée entre les images-clés A et B (u dans [0,1]). Retourne les articulations. */
function solve(anim, A, B, rA, rB, u) {
  const p = { hip: lerp2(A.hip, B.hip, u), t: lerp(A.t, B.t, u), head: lerp(A.head || 0, B.head || 0, u) };
  const r = roots(p, anim.view);
  const J = { hip: p.hip, neck: r.neck, sh1: r.sh1, sh2: r.sh2, hp1: r.hp1, hp2: r.hp2 };
  J.head = add(r.neck, vec(p.t + p.head, LEN.neck + LEN.head));
  const front = anim.view === 'front';
  for (const limb of LIMBS) {
    const [la, lb] = limbLens(limb);
    let ang;
    if (A[limb.target] && B[limb.target]) {
      ang = ik(r[limb.root], lerp2(A[limb.target], B[limb.target], u), la, lb, bendFor(anim, limb));
    } else {
      const x = rA[limb.key];
      const y = rB[limb.key];
      ang = [lerp(x[0], y[0], u), lerp(x[1], y[1], u)];
    }
    const j1 = add(r[limb.root], vec(ang[0], la));
    const j2 = add(j1, vec(ang[1], lb));
    if (limb.arm) {
      J['el' + limb.side] = j1;
      J['hd' + limb.side] = j2;
    } else {
      J['kn' + limb.side] = j1;
      J['an' + limb.side] = j2;
      const key = 'ft' + limb.side;
      const defFoot = front ? (limb.side === 1 ? 90 : -90) : 90;
      J['to' + limb.side] = add(j2, vec(lerp(A[key] ?? defFoot, B[key] ?? defFoot, u), front ? 6 : LEN.foot));
    }
  }
  J.hands = lerp2(J.hd1, J.hd2, 0.5);
  return J;
}

function el(tag, attrs, parent) {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(n);
  return n;
}
function setLine(n, a, b) {
  n.setAttribute('x1', a[0].toFixed(1));
  n.setAttribute('y1', a[1].toFixed(1));
  n.setAttribute('x2', b[0].toFixed(1));
  n.setAttribute('y2', b[1].toFixed(1));
}
const translate = (n, p) => n.setAttribute('transform', `translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})`);

// ---- Accessoires (haltères, barres, bancs, câbles…) ------------------------------

function pt(J, spec) {
  const base = J[spec.at] || [0, 0];
  return [base[0] + (spec.dx || 0), base[1] + (spec.dy || 0)];
}

function makeProp(g, spec) {
  switch (spec.type) {
    case 'rect':
      el('rect', { x: spec.x, y: spec.y, width: spec.w, height: spec.h, rx: spec.r ?? 2, class: 'prop-fill' }, g);
      return null;
    case 'line':
      el('line', { x1: spec.x1, y1: spec.y1, x2: spec.x2, y2: spec.y2, class: 'prop', 'stroke-width': spec.w || 4 }, g);
      return null;
    case 'pulley':
      el('circle', { cx: spec.x, cy: spec.y, r: 4, class: 'prop' }, g);
      return null;
    case 'db': {
      const grp = el('g', { class: 'p-db' }, g);
      if (spec.orient === 'v') {
        el('rect', { x: -5, y: -11, width: 10, height: 5, rx: 1.5 }, grp);
        el('rect', { x: -5, y: 6, width: 10, height: 5, rx: 1.5 }, grp);
        el('rect', { x: -1.5, y: -7, width: 3, height: 14 }, grp);
      } else {
        el('rect', { x: -11, y: -5, width: 5, height: 10, rx: 1.5 }, grp);
        el('rect', { x: 6, y: -5, width: 5, height: 10, rx: 1.5 }, grp);
        el('rect', { x: -7, y: -1.5, width: 14, height: 3 }, grp);
      }
      return (J) => translate(grp, pt(J, spec));
    }
    case 'kb': {
      const grp = el('g', { class: 'p-kb' }, g);
      el('circle', { cx: 0, cy: 9, r: 7.5 }, grp);
      el('path', { d: 'M-4 3 Q-5 -2 0 -2 Q5 -2 4 3', fill: 'none', 'stroke-width': 2.5 }, grp);
      return (J) => translate(grp, pt(J, spec));
    }
    case 'plate': {
      const grp = el('g', { class: 'p-plate' }, g);
      el('circle', { cx: 0, cy: 0, r: spec.r || 13 }, grp);
      el('circle', { cx: 0, cy: 0, r: 2.5, class: 'hole' }, grp);
      return (J) => translate(grp, pt(J, spec));
    }
    case 'wheel':
    case 'pad': {
      const c = el('circle', { r: spec.r || (spec.type === 'wheel' ? 8 : 5), class: 'p-' + spec.type }, g);
      return (J) => {
        const p = pt(J, spec);
        c.setAttribute('cx', p[0].toFixed(1));
        c.setAttribute('cy', p[1].toFixed(1));
      };
    }
    case 'seg': {
      const n = el('line', { class: 'prop', 'stroke-width': spec.w || 5 }, g);
      return (J) => {
        const p = pt(J, spec);
        const h = vec(spec.angle, (spec.len || 30) / 2);
        setLine(n, [p[0] - h[0], p[1] - h[1]], [p[0] + h[0], p[1] + h[1]]);
      };
    }
    case 'cable':
    case 'band': {
      const n = el('line', { class: spec.type === 'band' ? 'p-band' : 'p-cable' }, g);
      return (J) => {
        const a = pt(J, spec);
        const b = spec.to ? pt(J, { at: spec.to, dx: spec.tdx, dy: spec.tdy }) : [spec.x, spec.y];
        setLine(n, a, b);
      };
    }
    case 'bar2': {
      // barre tenue entre les deux mains (vue de face)
      const n = el('line', { class: 'prop', 'stroke-width': 4 }, g);
      return (J) => {
        const a = J.hd1;
        const b = J.hd2;
        const ext = spec.ext ?? 10;
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const L = Math.hypot(dx, dy) || 1;
        setLine(n, [a[0] + (dx / L) * -ext, a[1] + (dy / L) * -ext], [b[0] + (dx / L) * ext, b[1] + (dy / L) * ext]);
      };
    }
    default:
      return null;
  }
}

// ---- Construction du SVG ----------------------------------------------------------

function buildFigure(svg, anim) {
  const front = anim.view === 'front';
  const back = el('g', {}, svg);
  if (!anim.noGround) el('line', { x1: 4, y1: 181, x2: 196, y2: 181, class: 'ground' }, back);
  const propsBack = el('g', {}, svg);
  const far = el('g', { class: front ? 'fig' : 'fig fig-far' }, svg);
  const body = el('g', { class: 'fig' }, svg);
  const near = el('g', { class: 'fig' }, svg);
  const propsFront = el('g', {}, svg);

  const L = (parent, w) => el('line', { 'stroke-width': w }, parent);
  const parts = {
    upper2: L(far, 7), fore2: L(far, 6), thigh2: L(far, 8), shin2: L(far, 7), foot2: L(far, 5),
    torso: L(body, 11), shoulders: front ? L(body, 8) : null, pelvis: front ? L(body, 9) : null,
    head: el('circle', { r: LEN.head, class: 'fig-head' }, body),
    thigh1: L(near, 8), shin1: L(near, 7), foot1: L(near, 5), upper1: L(near, 7), fore1: L(near, 6),
  };
  const updaters = [];
  for (const spec of anim.props || []) {
    const u = makeProp(spec.front ? propsFront : propsBack, spec);
    if (u) updaters.push(u);
  }
  return (J) => {
    setLine(parts.upper2, J.sh2, J.el2);
    setLine(parts.fore2, J.el2, J.hd2);
    setLine(parts.thigh2, J.hp2, J.kn2);
    setLine(parts.shin2, J.kn2, J.an2);
    setLine(parts.foot2, J.an2, J.to2);
    setLine(parts.torso, J.hip, J.neck);
    if (parts.shoulders) setLine(parts.shoulders, J.sh1, J.sh2);
    if (parts.pelvis) setLine(parts.pelvis, J.hp1, J.hp2);
    parts.head.setAttribute('cx', J.head[0].toFixed(1));
    parts.head.setAttribute('cy', J.head[1].toFixed(1));
    setLine(parts.thigh1, J.hp1, J.kn1);
    setLine(parts.shin1, J.kn1, J.an1);
    setLine(parts.foot1, J.an1, J.to1);
    setLine(parts.upper1, J.sh1, J.el1);
    setLine(parts.fore1, J.el1, J.hd1);
    for (const u of updaters) u(J);
  };
}

// ---- Chronologie --------------------------------------------------------------------

function timeline(anim) {
  const frames = anim.frames;
  const resolved = frames.map((f) => resolveFrame(anim, f));
  const holds = frames.map((f) => f.hold ?? anim.hold ?? 250);
  const durs = frames.map((f, i) => (f.dur ?? anim.dur ?? 1100) + holds[i]);
  const total = durs.reduce((s, d) => s + d, 0);
  return { frames, resolved, holds, durs, total };
}

const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function jointsAt(anim, tl, timeMs) {
  const { frames, resolved, holds, durs, total } = tl;
  const n = frames.length;
  if (n === 1) return solve(anim, frames[0], frames[0], resolved[0], resolved[0], 0);
  let t = ((timeMs % total) + total) % total;
  let i = 0;
  while (i < n - 1 && t > durs[i]) t -= durs[i++];
  let u = t <= holds[i] ? 0 : Math.min(1, (t - holds[i]) / (durs[i] - holds[i]));
  if (reduced) u = u < 0.5 ? 0 : 1;
  const j = (i + 1) % n;
  return solve(anim, frames[i], frames[j], resolved[i], resolved[j], ease(u));
}

/** Articulations à l'instant `timeMs` (utilisé par les tests et l'outil de galerie). */
export function posesAt(anim, timeMs) {
  return jointsAt(anim, timeline(anim), timeMs);
}

/** Articulations exactement sur l'image-clé k. */
export function keyPose(anim, k) {
  const tl = timeline(anim);
  return solve(anim, tl.frames[k], tl.frames[k], tl.resolved[k], tl.resolved[k], 0);
}

// ---- Boucle partagée -------------------------------------------------------------------

const active = new Set();
let rafId = 0;

function tick(now) {
  for (const a of [...active]) {
    if (!a.svg.isConnected) {
      active.delete(a);
      continue;
    }
    if (a.visible && a.playing) a.draw(jointsAt(a.anim, a.tl, now - a.start));
  }
  rafId = active.size ? requestAnimationFrame(tick) : 0;
}

const io =
  typeof IntersectionObserver === 'function'
    ? new IntersectionObserver((entries) => {
        for (const e of entries) if (e.target.__anim) e.target.__anim.visible = e.isIntersecting;
      })
    : null;

/**
 * Crée une animation dans `container`.
 * Options : label (accessibilité), still (image fixe sur la pose-clé 2).
 */
export function createAnimation(container, anim, { label = '', still = false, frame } = {}) {
  const svg = el('svg', { viewBox: '0 0 200 200', class: 'ex-anim', role: 'img', 'aria-label': label });
  container.appendChild(svg);
  const draw = buildFigure(svg, anim);
  const tl = timeline(anim);
  const k = frame ?? (tl.frames.length > 1 ? 1 : 0);
  draw(solve(anim, tl.frames[k], tl.frames[k], tl.resolved[k], tl.resolved[k], 0));
  const state = { svg, anim, tl, draw, start: performance.now(), visible: !io, playing: !still };
  svg.__anim = state;
  if (!still) {
    if (io) io.observe(svg);
    active.add(state);
    if (!rafId) rafId = requestAnimationFrame(tick);
  }
  return {
    svg,
    setPlaying(v) {
      state.playing = v;
    },
    destroy() {
      active.delete(state);
      if (io) io.unobserve(svg);
      svg.remove();
    },
  };
}

export const _internal = { LEN, resolveFrame, solve, vec, timeline };
