// État persistant de l'application (localStorage, sur l'appareil uniquement).
// Format décrit dans docs/ARCHITECTURE.md § « Données ».

const KEY = 'rm.state.v1';

const DEFAULT = () => ({
  version: 1,
  settings: { sound: true, vibrate: true, voice: false, theme: 'auto' },
  profile: { level: 1, goal: 'remise', equipment: ['pdc'], duration: 45 },
  sessions: [],
  plan: null,
  planDone: {},
  history: [],
});

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return migrate(JSON.parse(raw));
  } catch {
    /* stockage indisponible ou corrompu : on repart d'un état vide */
  }
  return DEFAULT();
}

function migrate(s) {
  const d = DEFAULT();
  return {
    ...d,
    ...s,
    settings: { ...d.settings, ...(s.settings || {}) },
    profile: { ...d.profile, ...(s.profile || {}) },
    sessions: Array.isArray(s.sessions) ? s.sessions : [],
    history: Array.isArray(s.history) ? s.history : [],
    planDone: s.planDone && typeof s.planDone === 'object' ? s.planDone : {},
  };
}

export const state = load();

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function uid(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function exportData() {
  return JSON.stringify({ app: 'renforcement-musculaire', exportedAt: new Date().toISOString(), ...state }, null, 2);
}

/** Remplace l'état par un export. Lève une erreur si le fichier n'est pas reconnu. */
export function importData(text) {
  const data = JSON.parse(text);
  if (!data || typeof data !== 'object' || data.version !== 1 || !Array.isArray(data.history)) {
    throw new Error('Fichier non reconnu');
  }
  const next = migrate(data);
  delete next.app;
  delete next.exportedAt;
  for (const k of Object.keys(state)) delete state[k];
  Object.assign(state, next);
  save();
}

export function resetAll() {
  for (const k of Object.keys(state)) delete state[k];
  Object.assign(state, DEFAULT());
  save();
}

/** Dernière charge utilisée pour un exercice (pour pré-remplir le lecteur). */
export function lastLoad(exId) {
  for (let i = state.history.length - 1; i >= 0; i--) {
    const it = state.history[i].items?.find((x) => x.exId === exId);
    const withLoad = it?.sets?.filter((s) => s.load);
    if (withLoad?.length) return withLoad[withLoad.length - 1].load;
  }
  return '';
}

/** Prochaine séance du plan non réalisée. */
export function nextPlanSession() {
  const p = state.plan;
  if (!p) return null;
  for (const w of p.weeks) for (const s of w.sessions) if (!state.planDone[s.id]) return { week: w, session: s };
  return null;
}

export function planProgress() {
  const p = state.plan;
  if (!p) return { done: 0, total: 0, pct: 0 };
  let total = 0;
  let done = 0;
  for (const w of p.weeks)
    for (const s of w.sessions) {
      total++;
      if (state.planDone[s.id]) done++;
    }
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
}
