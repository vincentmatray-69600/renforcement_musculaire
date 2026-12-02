// Générateur de plans d'entraînement et de séances rapides.
// Logique documentée dans docs/METHODOLOGIE.md.
import { EXERCISES, BY_ID, isAvailable } from './data/exercises.js';

export const GOALS = {
  remise: {
    label: 'Remise en forme',
    desc: 'Retrouver de la forme, renforcer tout le corps, améliorer la santé.',
    main: [10, 15], acc: [12, 15], sets: 3, rest: 60, time: 30, format: 'series', finisher: true,
  },
  hypertrophie: {
    label: 'Prise de muscle',
    desc: 'Développer le volume musculaire (hypertrophie).',
    main: [8, 12], acc: [10, 15], sets: 3, rest: 90, time: 40, format: 'series',
  },
  force: {
    label: 'Force',
    desc: 'Soulever plus lourd : séries courtes, charges élevées, longues récupérations.',
    main: [4, 6], acc: [8, 12], sets: 4, rest: 150, time: 30, format: 'series',
  },
  endurance: {
    label: 'Endurance & tonification',
    desc: 'Circuits enchaînés, peu de repos : condition physique et endurance musculaire.',
    main: [12, 20], acc: [15, 20], sets: 3, rest: 20, restRound: 90, time: 40, format: 'circuit',
  },
};

export const SPLITS = {
  1: ['full_a'],
  2: ['full_a', 'full_b'],
  3: ['full_a', 'full_b', 'full_c'],
  4: ['upper_a', 'lower_a', 'upper_b', 'lower_b'],
  5: ['push', 'pull', 'legs', 'upper_b', 'lower_b'],
  6: ['push', 'pull', 'legs', 'push_b', 'pull_b', 'legs_b'],
};

export const SPLIT_LABELS = {
  1: 'Full body (corps entier)',
  2: 'Full body A / B',
  3: 'Full body A / B / C',
  4: 'Haut du corps / Bas du corps (×2)',
  5: 'Push / Pull / Jambes + Haut / Bas',
  6: 'Push / Pull / Jambes (×2)',
};

// Chaque créneau liste les schémas moteurs acceptés, par ordre de préférence.
const T = {
  full_a: { name: 'Full body A', focus: 'Corps entier', slots: [['squat'], ['push_h'], ['pull_v', 'pull_h'], ['hinge', 'glute'], ['push_v', 'shoulder_iso'], ['core'], ['biceps', 'triceps'], ['rear_delt', 'calf']] },
  full_b: { name: 'Full body B', focus: 'Corps entier', slots: [['hinge', 'glute'], ['push_v', 'push_h'], ['pull_h', 'pull_v'], ['lunge', 'squat'], ['shoulder_iso', 'rear_delt'], ['core'], ['triceps', 'biceps'], ['glute']] },
  full_c: { name: 'Full body C', focus: 'Corps entier', slots: [['lunge', 'squat'], ['push_h'], ['pull_v', 'pull_h'], ['glute', 'hinge'], ['push_v', 'shoulder_iso'], ['core'], ['biceps', 'triceps'], ['calf']] },
  upper_a: { name: 'Haut du corps A', focus: 'Pectoraux, dos, épaules, bras', slots: [['push_h'], ['pull_h', 'pull_v'], ['push_v'], ['pull_v', 'pull_h'], ['shoulder_iso'], ['biceps'], ['triceps'], ['rear_delt'], ['core']] },
  upper_b: { name: 'Haut du corps B', focus: 'Dos, épaules, pectoraux, bras', slots: [['pull_v', 'pull_h'], ['push_v', 'push_h'], ['pull_h'], ['push_h'], ['rear_delt', 'shoulder_iso'], ['triceps'], ['biceps'], ['core']] },
  lower_a: { name: 'Bas du corps A', focus: 'Quadriceps, fessiers, ischios', slots: [['squat'], ['hinge', 'glute'], ['lunge'], ['glute'], ['leg_iso', 'calf'], ['core'], ['calf']] },
  lower_b: { name: 'Bas du corps B', focus: 'Fessiers, ischios, quadriceps', slots: [['hinge', 'glute'], ['lunge', 'squat'], ['squat'], ['glute'], ['leg_iso', 'calf'], ['core'], ['calf']] },
  push: { name: 'Push (poussée)', focus: 'Pectoraux, épaules, triceps', slots: [['push_h'], ['push_v'], ['push_h'], ['shoulder_iso'], ['triceps'], ['shoulder_iso'], ['core']] },
  pull: { name: 'Pull (tirage)', focus: 'Dos, arrière d\'épaule, biceps', slots: [['pull_v', 'pull_h'], ['pull_h'], ['pull_v', 'pull_h'], ['rear_delt', 'shoulder_iso'], ['biceps'], ['biceps'], ['core']] },
  legs: { name: 'Jambes', focus: 'Quadriceps, fessiers, ischios, mollets', slots: [['squat'], ['hinge', 'glute'], ['lunge'], ['glute'], ['leg_iso', 'calf'], ['calf'], ['core']] },
};
T.push_b = { ...T.push, name: 'Push B' };
T.pull_b = { ...T.pull, name: 'Pull B' };
T.legs_b = { ...T.legs, name: 'Jambes B' };

const MAIN_PATTERNS = new Set(['squat', 'hinge', 'lunge', 'push_h', 'push_v', 'pull_h', 'pull_v']);
const SLOTS_BY_DURATION = { 30: 4, 45: 5, 60: 6, 75: 7 };
const WORK_SEC_PER_REP = 3.5;

const EQUIP_RANK = {
  heavy: { salle: 0, halteres: 1, kettlebell: 1, barre: 1, elastique: 3, pdc: 2 },
  light: { pdc: 0, kettlebell: 1, halteres: 1, elastique: 1, barre: 1, salle: 2 },
};

function rankEquip(e, have, goal) {
  const table = goal === 'force' || goal === 'hypertrophie' ? EQUIP_RANK.heavy : EQUIP_RANK.light;
  let best = 9;
  for (const opt of e.equip) {
    const keys = opt.split('+');
    if (keys.every((k) => have.includes(k))) best = Math.min(best, Math.max(...keys.map((k) => table[k] ?? 5)));
  }
  return best;
}

/** Candidats pour un schéma moteur, triés du plus adapté au moins adapté. */
export function candidates(pattern, { equipment, level, goal }) {
  const pool = EXERCISES.filter((e) => e.pattern === pattern && isAvailable(e, equipment));
  let ok = pool.filter((e) => e.level <= level);
  if (!ok.length) ok = pool.filter((e) => e.level <= level + 1);
  return ok.sort(
    (a, b) =>
      Math.abs(level - a.level) - Math.abs(level - b.level) ||
      rankEquip(a, equipment, goal) - rankEquip(b, equipment, goal) ||
      a.id.localeCompare(b.id),
  );
}

/** Variante plus difficile après `steps` blocs de progression (exercices au poids du corps). */
function progressed(e, steps, ctx) {
  let cur = e;
  for (let i = 0; i < steps; i++) {
    const h = cur.harder && BY_ID[cur.harder];
    if (!h || !isAvailable(h, ctx.equipment) || h.level > ctx.level + 1) break;
    if (!cur.equip.includes('pdc') && !h.equip.includes('pdc')) break;
    cur = h;
  }
  return cur;
}

/** Paramètres d'une semaine selon sa position dans le bloc de 4 semaines. */
export function weekPhase(w, totalWeeks) {
  const phase = w % 4;
  const deload = totalWeeks >= 4 && phase === 3;
  const labels = ['Prise en main', 'Progression', 'Intensification', 'Récupération (décharge)'];
  const tips = [
    'Concentre-toi sur la technique. Garde environ 3 répétitions en réserve à chaque série.',
    'Même charges, plus de répétitions. Garde environ 2 répétitions en réserve.',
    'Une série de plus. Finis tes séries à 1-2 répétitions de l\'échec.',
    'Volume réduit pour récupérer et assimiler les progrès. Charges légères, sensations faciles.',
  ];
  return { phase: deload ? 3 : Math.min(phase, 2), deload, block: Math.floor(w / 4), label: labels[deload ? 3 : Math.min(phase, 2)], tip: tips[deload ? 3 : Math.min(phase, 2)] };
}

function itemFor(e, goalKey, wk, levelNum) {
  const g = GOALS[goalKey];
  const main = MAIN_PATTERNS.has(e.pattern);
  // Un exercice qu'on ne peut pas charger (poids du corps, élastique) ne se travaille
  // pas en séries très courtes : en objectif Force on l'amène plutôt à 6-10 reps.
  const loadable = e.equip.some((o) => /salle|halteres|kettlebell/.test(o));
  let [lo, hi] = main ? g.main : g.acc;
  if (goalKey === 'force' && main && !loadable) [lo, hi] = [6, 10];
  let sets = g.sets + (levelNum === 1 ? -1 : 0) + (wk.phase === 2 && !wk.deload ? 1 : 0);
  if (wk.deload) sets -= 1;
  if (!main && g.format === 'series') sets = Math.min(sets, 3);
  sets = Math.max(2, sets);
  const pick = [lo, Math.round((lo + hi) / 2), hi][wk.phase] ?? lo;
  const reps = wk.deload ? lo : pick;
  const time = Math.max(15, g.time + (wk.deload ? -10 : wk.phase * 5));
  let rest = g.rest;
  if (g.format === 'series' && !main) rest = Math.max(30, Math.round((g.rest * 0.66) / 15) * 15);
  const item = { exId: e.id, sets, rest };
  if (e.type === 'time') item.time = time;
  else item.reps = reps;
  return item;
}

/** Durée estimée (minutes) d'une séance, échauffement de 5 min inclus. */
export function estimateMinutes(s) {
  const work = (it) => (it.time ? it.time : (it.reps || 10) * WORK_SEC_PER_REP);
  let sec = 300;
  if (s.format === 'circuit') {
    const rounds = s.rounds || 3;
    const lap = s.items.reduce((acc, it) => acc + work(it) + (it.rest || 0), 0);
    sec += rounds * lap + (rounds - 1) * (s.restRound || 90);
  } else {
    for (const it of s.items) sec += it.sets * (work(it) + it.rest) + 30;
  }
  return Math.round(sec / 60);
}

/** Construit une séance à partir d'un modèle. */
function buildSession(tplKey, ctx, wk, sessionIndex) {
  const tpl = T[tplKey];
  const g = GOALS[ctx.goal];
  let nSlots = SLOTS_BY_DURATION[ctx.duration] || 6;
  if (g.format === 'circuit') nSlots = Math.min(nSlots + 1, 8);
  // Rotation : un même schéma moteur utilisé plusieurs fois dans la semaine
  // prend le candidat suivant, pour varier les exercices d'une séance à l'autre.
  const used = new Set();
  const local = {};
  const pick = (slot) => {
    for (const pattern of slot) {
      const list = candidates(pattern, ctx).filter((e) => !used.has(e.id));
      if (!list.length) continue;
      const n = (ctx.weekUsage[pattern] || 0) + (local[pattern] || 0);
      local[pattern] = (local[pattern] || 0) + 1;
      const e = list[n % list.length];
      used.add(e.id);
      return e;
    }
    return null;
  };
  const exs = [];
  for (const slot of tpl.slots) {
    if (exs.length >= nSlots) break;
    const e = pick(slot);
    if (e) exs.push(e);
  }
  // Matériel limité : si le modèle ne trouve pas assez d'exercices, on complète
  // avec des schémas proches pour garder une séance suffisante.
  const FALLBACK = ['pull_h', 'core', 'glute', 'hinge', 'lunge', 'push_h', 'squat', 'cardio'];
  for (const pattern of FALLBACK) {
    if (exs.length >= Math.min(nSlots, 4)) break;
    const e = pick([pattern]);
    if (e) exs.push(e);
  }
  const finisher = (g.finisher && ctx.duration >= 45) || g.format === 'circuit';
  if (finisher) {
    const c = pick(['cardio']);
    if (c) {
      if (g.format === 'circuit') exs.splice(Math.min(2, exs.length), 0, c);
      else exs.push(c);
    }
  }
  for (const k in local) ctx.weekUsage[k] = (ctx.weekUsage[k] || 0) + local[k];

  // Variante plus difficile à chaque nouveau bloc, sauf si elle est déjà dans la séance.
  const final = [];
  for (const e of exs) {
    const v = progressed(e, wk.block, ctx);
    final.push(final.includes(v) || exs.includes(v) ? e : v);
  }
  const items = final.map((e) => itemFor(e, ctx.goal, wk, ctx.level));
  const session = {
    id: `w${wk.index + 1}s${sessionIndex + 1}`,
    name: tpl.name,
    focus: tpl.focus,
    format: g.format,
    items,
  };
  if (g.format === 'circuit') {
    session.rounds = Math.max(2, g.sets + (wk.phase === 2 && !wk.deload ? 1 : 0) - (wk.deload ? 1 : 0) - (ctx.level === 1 ? 1 : 0));
    session.restRound = g.restRound;
    for (const it of items) {
      it.rest = g.rest;
      it.sets = 1;
    }
  }
  session.estMin = estimateMinutes(session);
  return session;
}

/**
 * Génère un plan complet.
 * @param {{weeks:number, perWeek:number, level:1|2|3, goal:string, equipment:string[], duration:30|45|60|75}} p
 */
export function generatePlan(p) {
  const params = {
    weeks: clamp(+p.weeks || 4, 1, 24),
    perWeek: clamp(+p.perWeek || 3, 1, 6),
    level: clamp(+p.level || 1, 1, 3),
    goal: GOALS[p.goal] ? p.goal : 'remise',
    equipment: p.equipment && p.equipment.length ? [...new Set(['pdc', ...p.equipment])] : ['pdc'],
    duration: SLOTS_BY_DURATION[p.duration] ? +p.duration : 45,
  };
  const split = SPLITS[params.perWeek];
  const weeks = [];
  for (let w = 0; w < params.weeks; w++) {
    const wk = { index: w, ...weekPhase(w, params.weeks) };
    // weekUsage est remis à zéro chaque semaine : les mêmes séances reviennent
    // d'une semaine à l'autre, ce qui permet de mesurer la progression.
    const ctx = { ...params, weekUsage: {} };
    const sessions = split.map((key, i) => buildSession(key, ctx, wk, i));
    weeks.push({ index: w, deload: wk.deload, label: wk.label, tip: wk.tip, block: wk.block, sessions });
  }
  return {
    id: 'plan-' + Date.now().toString(36),
    createdAt: new Date().toISOString(),
    params,
    splitLabel: SPLIT_LABELS[params.perWeek],
    weeks,
  };
}

/**
 * Séance rapide à partir de groupes musculaires.
 * @param {{groups:string[], equipment:string[], level:number, goal:string, duration:number, format?:string}} p
 */
export function buildQuickSession(p) {
  const goal = GOALS[p.goal] ? p.goal : 'remise';
  const level = clamp(+p.level || 1, 1, 3);
  const equipment = [...new Set(['pdc', ...(p.equipment || [])])];
  const n = SLOTS_BY_DURATION[p.duration] || 5;
  const groups = p.groups && p.groups.length ? p.groups : ['jambes', 'pectoraux', 'dos', 'abdos'];
  const pools = groups.map((g) =>
    EXERCISES.filter((e) => e.group === g && isAvailable(e, equipment) && e.level <= level).sort(
      (a, b) => Number(MAIN_PATTERNS.has(b.pattern)) - Number(MAIN_PATTERNS.has(a.pattern)) || Math.abs(level - a.level) - Math.abs(level - b.level) || a.id.localeCompare(b.id),
    ),
  );
  const picked = [];
  let round = 0;
  while (picked.length < n && pools.some((pl) => pl.length > round)) {
    for (const pl of pools) {
      if (picked.length >= n) break;
      const e = pl[round];
      if (e && !picked.includes(e)) picked.push(e);
    }
    round++;
  }
  const format = p.format || GOALS[goal].format;
  const wk = { phase: 1, deload: false };
  const items = picked.map((e) => itemFor(e, goal, wk, level));
  const s = { name: 'Séance rapide', format, items };
  if (format === 'circuit') {
    s.rounds = 3;
    s.restRound = 90;
    for (const it of items) {
      it.sets = 1;
      it.rest = 20;
    }
  }
  s.estMin = estimateMinutes(s);
  return s;
}

/** Valeurs par défaut d'un item lorsqu'on ajoute un exercice à une séance perso. */
export function defaultItem(e) {
  const d = e.defaults || {};
  const it = { exId: e.id, sets: d.sets || 3, rest: d.rest ?? 60 };
  if (e.type === 'time') it.time = d.time || 30;
  else it.reps = d.reps || 10;
  return it;
}

function clamp(v, a, b) {
  return Math.min(b, Math.max(a, v));
}
