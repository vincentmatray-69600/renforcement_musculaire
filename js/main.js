// Point d'entrée : routeur par hash + vues de l'application.
import { EXERCISES, BY_ID, GROUPS, EQUIPMENT, MUSCLES, LEVELS, equipLabel } from './data/exercises.js';
import { createAnimation } from './anim.js';
import { bodyMapSVG } from './bodymap.js';
import { GOALS, SPLIT_LABELS, generatePlan, buildQuickSession, defaultItem, estimateMinutes } from './planner.js';
import { state, save, uid, exportData, importData, resetAll, nextPlanSession, planProgress } from './store.js';
import { startPlayer } from './player.js';
import { esc, html, icon, toast, sheet, confirmSheet, stepper, fmtRest, fmtDuration, levelBars } from './ui.js';

const $main = document.getElementById('main');
const $title = document.getElementById('title');
const $back = document.getElementById('back');
const $settings = document.getElementById('settings');

// ---------------------------------------------------------------- utilitaires

function anim(container, e, opts = {}) {
  return createAnimation(container, e.anim, { label: `Animation : ${e.name}`, ...opts });
}
function mountAnims(root) {
  root.querySelectorAll('[data-anim-id]').forEach((n) => {
    const e = BY_ID[n.dataset.animId];
    if (e && !n.firstChild) anim(n, e, { still: n.hasAttribute('data-still') });
  });
}
const itemTarget = (it) => (it.time ? `${it.time} s` : `${it.reps} reps`);
const itemLine = (it, circuit) => {
  const e = BY_ID[it.exId];
  return `${esc(e?.name || it.exId)} — ${circuit ? itemTarget(it) : `${it.sets} × ${itemTarget(it)}`}${circuit ? '' : ` · repos ${fmtRest(it.rest)}`}`;
};
function sessionSummary(s) {
  const n = s.items.length;
  return s.format === 'circuit'
    ? `Circuit · ${s.rounds || 3} tours · ${n} exercices · ~${estimateMinutes(s)} min`
    : `${n} exercices · ~${estimateMinutes(s)} min`;
}
function applyTheme() {
  const t = state.settings.theme;
  if (t === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', t);
}
function setHeader(title, back = null) {
  $title.textContent = title;
  document.title = title === 'Renfo' ? 'Renfo — musculation & renforcement' : `${title} · Renfo`;
  $back.classList.toggle('hidden', !back);
  $back.onclick = () => (history.length > 1 ? history.back() : (location.hash = back || '#/'));
}
function setTab(name) {
  document.querySelectorAll('.tabbar a').forEach((a) => a.toggleAttribute('aria-current', a.dataset.tab === name));
  document.querySelectorAll('.tabbar a[aria-current]').forEach((a) => a.setAttribute('aria-current', 'page'));
}
function play(session, source) {
  startPlayer(session, source, () => render());
}

// ---------------------------------------------------------------- routeur

const routes = [
  [/^#?\/?$/, viewHome, 'home'],
  [/^#\/exercices$/, viewBank, 'bank'],
  [/^#\/exercice\/([\w-]+)$/, viewExercise, 'bank'],
  [/^#\/seances$/, viewSessions, 'sessions'],
  [/^#\/seance\/([\w-]+)$/, viewEditor, 'sessions'],
  [/^#\/plans$/, viewPlans, 'plans'],
  [/^#\/plan\/nouveau$/, viewPlanForm, 'plans'],
  [/^#\/historique$/, viewHistory, 'history'],
  [/^#\/guide$/, viewGuide, 'home'],
];

let lastHash = '';
function render() {
  const h = location.hash || '#/';
  for (const [re, fn, tab] of routes) {
    const m = h.match(re);
    if (m) {
      setTab(tab);
      if (h !== lastHash) window.scrollTo(0, 0);
      lastHash = h;
      $main.innerHTML = '';
      fn(...m.slice(1));
      mountAnims($main);
      return;
    }
  }
  location.hash = '#/';
}

// ---------------------------------------------------------------- accueil

function weekStart(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}

function viewHome() {
  setHeader('Renfo');
  const nx = nextPlanSession();
  const pr = planProgress();
  const ws = weekStart().getTime();
  const thisWeek = state.history.filter((h) => new Date(h.date).getTime() >= ws).length;
  const totalMin = Math.round(state.history.reduce((s, h) => s + (h.durationSec || 0), 0) / 60);
  const dayIdx = Math.floor(Date.now() / 86400000) % EXERCISES.length;
  const tip = EXERCISES[dayIdx];

  let hero;
  if (state.plan && nx) {
    hero = `<section class="hero">
      <p class="small" style="margin:0;font-weight:700;text-transform:uppercase;letter-spacing:.06em">Prochaine séance · Semaine ${nx.week.index + 1}</p>
      <h2 style="margin:4px 0 2px;font-size:1.4rem">${esc(nx.session.name)}</h2>
      <p class="small" style="margin:0">${esc(sessionSummary(nx.session))}</p>
      <div class="progress" aria-label="Plan réalisé à ${pr.pct}%"><i style="width:${pr.pct}%"></i></div>
      <div class="row"><button class="btn" data-start>${icon('play')} Démarrer</button><a class="small" style="color:#fff" href="#/plans">Voir le plan (${pr.done}/${pr.total})</a></div>
    </section>`;
  } else if (state.plan) {
    hero = `<section class="hero"><h2>Plan terminé 🎉</h2><p>Tu as réalisé les ${pr.total} séances. Crée un nouveau plan pour continuer à progresser.</p><a class="btn" href="#/plan/nouveau">Nouveau plan</a></section>`;
  } else {
    hero = `<section class="hero"><h2>Construis ton plan</h2><p>Choisis ton objectif, ton nombre de semaines et de séances : l'app compose des séances cohérentes et progressives.</p><a class="btn" href="#/plan/nouveau">${icon('calendar')} Créer mon plan</a></section>`;
  }

  $main.innerHTML = `${hero}
    <div class="stat-tiles">
      <div class="stat-tile"><b>${thisWeek}</b><span>Cette semaine</span></div>
      <div class="stat-tile"><b>${state.history.length}</b><span>Séances</span></div>
      <div class="stat-tile"><b>${totalMin}</b><span>Minutes</span></div>
    </div>
    <div class="grid-2">
      <button class="btn secondary" data-quick>${icon('bolt')} Séance rapide</button>
      <a class="btn secondary" href="#/seance/nouvelle">${icon('plus')} Créer une séance</a>
    </div>
    <div class="section-title"><h2>Exercice du jour</h2><a class="small" href="#/exercices">Tout voir</a></div>
    <a class="list-item" href="#/exercice/${tip.id}"><div class="mini" data-anim-id="${tip.id}"></div>
      <div class="body"><strong>${esc(tip.name)}</strong><span>${esc(GROUPS[tip.group])} · ${esc(tip.desc)}</span></div>${icon('chev')}</a>
    <div class="section-title"><h2>Bien démarrer</h2></div>
    <a class="list-item" href="#/guide"><div class="mini" style="display:grid;place-items:center;color:var(--accent)">${icon('book')}</div>
      <div class="body"><strong>Guide d'utilisation</strong><span>Séries, répétitions, repos, progression, sécurité…</span></div>${icon('chev')}</a>`;
  $main.querySelector('[data-start]')?.addEventListener('click', () => play(nx.session, { type: 'plan', sessionId: nx.session.id }));
  $main.querySelector('[data-quick]').onclick = openQuickSession;
}

// ---------------------------------------------------------------- banque d'exercices

const bankFilter = { q: '', group: '', equip: '', level: 0 };

function filterExercises(f) {
  const q = f.q
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
  return EXERCISES.filter((e) => {
    if (f.group && e.group !== f.group) return false;
    if (f.equip && !e.equip.some((o) => o.split('+').includes(f.equip))) return false;
    if (f.level && e.level !== f.level) return false;
    if (q) {
      const hay = [e.name, GROUPS[e.group], ...e.muscles.map((m) => MUSCLES[m])]
        .join(' ')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '');
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function filtersHTML(f) {
  const chip = (key, val, label) => `<button class="chip" data-f="${key}" data-v="${val}" aria-pressed="${String(f[key]) === String(val)}">${esc(label)}</button>`;
  return `<input class="search" type="search" placeholder="Rechercher un exercice ou un muscle" value="${esc(f.q)}" aria-label="Rechercher" data-q>
    <div class="chips">${chip('group', '', 'Tous')}${Object.entries(GROUPS).map(([k, v]) => chip('group', k, v)).join('')}</div>
    <div class="chips">${chip('equip', '', 'Tout matériel')}${Object.entries(EQUIPMENT).map(([k, v]) => chip('equip', k, v)).join('')}</div>
    <div class="chips">${chip('level', 0, 'Tous niveaux')}${Object.entries(LEVELS).map(([k, v]) => chip('level', k, v)).join('')}</div>`;
}

function bindFilters(root, f, refresh) {
  root.querySelector('[data-q]').addEventListener('input', (ev) => {
    f.q = ev.target.value;
    refresh();
  });
  root.querySelectorAll('[data-f]').forEach((b) =>
    b.addEventListener('click', () => {
      const k = b.dataset.f;
      f[k] = k === 'level' ? +b.dataset.v : b.dataset.v;
      root.querySelectorAll(`[data-f="${k}"]`).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      refresh();
    }),
  );
}

function exCard(e, { selectable = false, selected = false } = {}) {
  const tagName = selectable ? 'button' : 'a';
  const href = selectable ? `type="button" data-pick="${e.id}" aria-pressed="${selected}"` : `href="#/exercice/${e.id}"`;
  return `<${tagName} class="ex-card ${selected ? 'selected' : ''}" ${href}>
    <div class="thumb" data-anim-id="${e.id}"></div><span class="check">${icon('check')}</span>
    <div class="meta"><strong>${esc(e.name)}</strong><span>${esc(GROUPS[e.group])} · ${levelBars(e.level)}</span></div></${tagName}>`;
}

function viewBank() {
  setHeader('Exercices');
  $main.innerHTML = `${filtersHTML(bankFilter)}<p class="small muted" data-count></p><div class="ex-grid" data-grid></div>`;
  const grid = $main.querySelector('[data-grid]');
  const refresh = () => {
    const list = filterExercises(bankFilter);
    $main.querySelector('[data-count]').textContent = `${list.length} exercice${list.length > 1 ? 's' : ''}`;
    grid.innerHTML = list.length ? list.map((e) => exCard(e)).join('') : `<div class="empty">Aucun exercice ne correspond à ces filtres.</div>`;
    mountAnims(grid);
  };
  bindFilters($main, bankFilter, refresh);
  refresh();
}

function viewExercise(id) {
  const e = BY_ID[id];
  if (!e) return (location.hash = '#/exercices');
  setHeader(e.name, '#/exercices');
  const d = e.defaults;
  const variant = (vid, label) => {
    const v = BY_ID[vid];
    return v ? `<a class="list-item" href="#/exercice/${v.id}"><div class="mini" data-anim-id="${v.id}" data-still></div><div class="body"><span>${label}</span><strong>${esc(v.name)}</strong></div>${icon('chev')}</a>` : '';
  };
  $main.innerHTML = `
    <div class="hero-anim" data-hero></div>
    <div class="anim-ctrl"><button class="btn secondary small" data-toggle>${icon('pause')} Pause</button><button class="btn secondary small" data-slow>Ralenti</button></div>
    <h1>${esc(e.name)}</h1>
    <div class="tags" style="margin-bottom:10px"><span class="tag accent">${esc(GROUPS[e.group])}</span><span class="tag">${esc(LEVELS[e.level])}</span><span class="tag">${esc(equipLabel(e))}</span></div>
    <p>${esc(e.desc)}</p>
    <div class="card"><h3>Recommandation de départ</h3>
      <div class="def-grid"><div><b>${d.sets}</b><span>Séries</span></div><div><b>${e.type === 'time' ? d.time + ' s' : d.reps}</b><span>${e.type === 'time' ? 'Durée' : 'Répétitions'}</span></div><div><b>${fmtRest(d.rest)}</b><span>Repos</span></div></div>
      <button class="btn block" style="margin-top:12px" data-add>${icon('plus')} Ajouter à une séance</button></div>
    <div class="card"><h3>Muscles sollicités</h3>${bodyMapSVG(e.muscles, e.secondary)}
      <div class="legend"><span><i style="background:var(--muscle-primary)"></i>Principaux</span><span><i style="background:var(--muscle-secondary)"></i>Secondaires</span></div>
      <p class="small muted" style="margin:8px 0 0;text-align:center">${e.muscles.map((m) => esc(MUSCLES[m])).join(', ')}${e.secondary.length ? ` · <span>${e.secondary.map((m) => esc(MUSCLES[m])).join(', ')}</span>` : ''}</p></div>
    <div class="card"><h3>Points clés</h3><ul class="clean cues">${e.cues.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></div>
    <div class="card"><h3>Erreurs fréquentes</h3><ul class="clean cues mistakes">${e.mistakes.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></div>
    ${e.easier || e.harder ? `<div class="section-title"><h2>Variantes</h2></div>${variant(e.easier, 'Plus facile')}${variant(e.harder, 'Plus difficile')}` : ''}`;
  let speed = 1;
  let a = anim($main.querySelector('[data-hero]'), e);
  let playing = true;
  $main.querySelector('[data-toggle]').onclick = (ev) => {
    playing = !playing;
    a.setPlaying(playing);
    ev.currentTarget.innerHTML = playing ? `${icon('pause')} Pause` : `${icon('play')} Lecture`;
  };
  $main.querySelector('[data-slow]').onclick = (ev) => {
    speed = speed === 1 ? 2 : 1;
    const slowed = { ...e.anim, dur: (e.anim.dur ?? 1100) * speed, hold: (e.anim.hold ?? 250) * speed, frames: e.anim.frames.map((f) => ({ ...f, dur: f.dur ? f.dur * speed : undefined, hold: f.hold ? f.hold * speed : undefined })) };
    a.destroy();
    a = createAnimation($main.querySelector('[data-hero]'), slowed, { label: e.name });
    a.setPlaying(playing);
    ev.currentTarget.textContent = speed === 1 ? 'Ralenti' : 'Vitesse normale';
  };
  $main.querySelector('[data-add]').onclick = () => openAddToSession([e.id]);
}

/** Feuille « ajouter à une séance » : choisir une séance existante ou en créer une. */
function openAddToSession(ids) {
  const s = sheet(
    'Ajouter à une séance',
    `<button class="btn block" data-new>${icon('plus')} Nouvelle séance</button>
     ${state.sessions.length ? '<div class="section-title"><h2>Mes séances</h2></div>' : ''}
     ${state.sessions.map((x) => `<button class="list-item" data-sid="${x.id}"><div class="body"><strong>${esc(x.name)}</strong><span>${x.items.length} exercices</span></div>${icon('plus')}</button>`).join('')}`,
  );
  const add = (sess) => {
    for (const id of ids) sess.items.push(defaultItem(BY_ID[id]));
    sess.updatedAt = new Date().toISOString();
    save();
    s.close();
    toast(`Ajouté à « ${sess.name} »`);
    location.hash = `#/seance/${sess.id}`;
  };
  s.body.querySelector('[data-new]').onclick = () => {
    const sess = newSession();
    add(sess);
  };
  s.body.querySelectorAll('[data-sid]').forEach((b) => (b.onclick = () => add(state.sessions.find((x) => x.id === b.dataset.sid))));
}

// ---------------------------------------------------------------- séances perso

function newSession(partial = {}) {
  const sess = { id: uid('s'), name: `Séance ${state.sessions.length + 1}`, format: 'series', rounds: 3, restRound: 90, items: [], updatedAt: new Date().toISOString(), ...partial };
  state.sessions.push(sess);
  save();
  return sess;
}

function viewSessions() {
  setHeader('Mes séances');
  const list = [...state.sessions].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  $main.innerHTML = `
    <div class="grid-2" style="margin-bottom:14px"><a class="btn" href="#/seance/nouvelle">${icon('plus')} Nouvelle séance</a><button class="btn secondary" data-quick>${icon('bolt')} Séance rapide</button></div>
    <p class="small muted">Compose tes propres séances : choisis les exercices, le nombre de séries, de répétitions et le temps de repos, en séries classiques ou en circuit.</p>
    ${list.length ? list.map((s) => `<a class="list-item" href="#/seance/${s.id}"><div class="mini" ${s.items[0] ? `data-anim-id="${s.items[0].exId}" data-still` : ''}></div><div class="body"><strong>${esc(s.name)}</strong><span>${esc(sessionSummary(s))}</span></div>${icon('chev')}</a>`).join('')
    : `<div class="empty">${icon('list')}<p>Aucune séance pour l'instant.</p></div>`}`;
  $main.querySelector('[data-quick]').onclick = openQuickSession;
}

function openQuickSession() {
  const p = state.profile;
  const sel = new Set(['jambes', 'pectoraux', 'dos', 'abdos']);
  let duration = p.duration || 45;
  let format = 'series';
  let goal = p.goal;
  const s = sheet(
    'Séance rapide',
    `<p class="small muted">Choisis les groupes musculaires : l'app compose une séance avec ton matériel (${esc(p.equipment.map((k) => EQUIPMENT[k]).join(', '))}) et ton niveau (${esc(LEVELS[p.level])}).</p>
    <span class="field-label">Groupes musculaires</span>
    <div class="chips wrap" style="margin-bottom:14px">${Object.entries(GROUPS).map(([k, v]) => `<button class="chip" data-g="${k}" aria-pressed="${sel.has(k)}">${esc(v)}</button>`).join('')}</div>
    <span class="field-label">Objectif</span>
    <div class="segmented" data-seg="goal">${Object.entries(GOALS).map(([k, v]) => `<button data-v="${k}" aria-pressed="${k === goal}">${esc(v.label.split(' ')[0])}</button>`).join('')}</div>
    <span class="field-label">Durée</span>
    <div class="segmented" data-seg="duration">${[30, 45, 60].map((d) => `<button data-v="${d}" aria-pressed="${d === duration}">${d} min</button>`).join('')}</div>
    <span class="field-label">Format</span>
    <div class="segmented" data-seg="format"><button data-v="series" aria-pressed="true">Séries classiques</button><button data-v="circuit" aria-pressed="false">Circuit</button></div>
    <button class="btn block" data-go>${icon('bolt')} Générer la séance</button>`,
  );
  s.body.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => {
    sel.has(b.dataset.g) ? sel.delete(b.dataset.g) : sel.add(b.dataset.g);
    b.setAttribute('aria-pressed', String(sel.has(b.dataset.g)));
  }));
  s.body.querySelectorAll('[data-seg]').forEach((seg) =>
    seg.querySelectorAll('button').forEach((b) => (b.onclick = () => {
      seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      if (seg.dataset.seg === 'duration') duration = +b.dataset.v;
      else if (seg.dataset.seg === 'format') format = b.dataset.v;
      else goal = b.dataset.v;
    })),
  );
  s.body.querySelector('[data-go]').onclick = () => {
    if (!sel.size) return toast('Choisis au moins un groupe musculaire');
    const q = buildQuickSession({ groups: [...sel], equipment: p.equipment, level: p.level, goal, duration, format });
    if (!q.items.length) return toast('Aucun exercice disponible avec ce matériel');
    const names = [...sel].map((g) => GROUPS[g]).join(' + ');
    const sess = newSession({ ...q, name: `Rapide · ${names}` });
    s.close();
    location.hash = `#/seance/${sess.id}`;
  };
}

function viewEditor(id) {
  if (id === 'nouvelle') {
    const sess = newSession();
    history.replaceState(null, '', `#/seance/${sess.id}`);
    id = sess.id;
  }
  const sess = state.sessions.find((x) => x.id === id);
  if (!sess) return (location.hash = '#/seances');
  setHeader('Éditer la séance', '#/seances');
  const touch = () => {
    sess.updatedAt = new Date().toISOString();
    save();
    const est = $main.querySelector('[data-est]');
    if (est) est.textContent = sessionSummary(sess);
  };

  const draw = () => {
    const circuit = sess.format === 'circuit';
    $main.innerHTML = `
      <label class="field"><span>Nom de la séance</span><input class="input" data-name value="${esc(sess.name)}" maxlength="60"></label>
      <span class="field-label">Format</span>
      <div class="segmented" data-format><button data-v="series" aria-pressed="${!circuit}">Séries classiques</button><button data-v="circuit" aria-pressed="${circuit}">Circuit</button></div>
      <p class="small muted" style="margin-top:-6px">${circuit ? 'Circuit : on enchaîne tous les exercices (une série chacun) puis on recommence pour le nombre de tours choisi.' : 'Séries classiques : toutes les séries d\'un exercice, puis l\'exercice suivant.'}</p>
      ${circuit ? `<div class="big-stepper"><span>Nombre de tours</span><span data-rounds></span></div><div class="big-stepper"><span>Repos entre les tours</span><span data-rr></span></div>` : ''}
      <div class="section-title"><h2>Exercices</h2><span class="small muted" data-est>${esc(sessionSummary(sess))}</span></div>
      <div data-items></div>
      <button class="btn ghost block" data-addex>${icon('plus')} Ajouter des exercices</button>
      <div style="height:12px"></div>
      <button class="btn block" data-play ${sess.items.length ? '' : 'disabled'}>${icon('play')} Démarrer la séance</button>
      <div style="height:24px"></div>
      <div class="grid-2"><button class="btn secondary" data-dup>${icon('copy')} Dupliquer</button><button class="btn danger" data-del>${icon('trash')} Supprimer</button></div>`;

    $main.querySelector('[data-name]').addEventListener('input', (ev) => {
      sess.name = ev.target.value || 'Séance';
      touch();
    });
    $main.querySelectorAll('[data-format] button').forEach((b) => (b.onclick = () => {
      sess.format = b.dataset.v;
      if (sess.format === 'circuit') {
        sess.rounds = sess.rounds || 3;
        sess.restRound = sess.restRound || 90;
      }
      touch();
      draw();
    }));
    if (circuit) {
      $main.querySelector('[data-rounds]').appendChild(stepper({ value: sess.rounds || 3, min: 1, max: 10, label: 'Tours', onChange: (v) => { sess.rounds = v; touch(); } }));
      $main.querySelector('[data-rr]').appendChild(stepper({ value: sess.restRound || 90, min: 0, max: 300, step: 15, fmt: fmtRest, label: 'Repos entre tours', onChange: (v) => { sess.restRound = v; touch(); } }));
    }
    const box = $main.querySelector('[data-items]');
    if (!sess.items.length) box.innerHTML = `<div class="empty">Aucun exercice. Ajoute-en depuis la banque.</div>`;
    sess.items.forEach((it, i) => {
      const e = BY_ID[it.exId];
      if (!e) return;
      const row = html(`<div class="item-editor">
        <div class="top"><div class="mini" data-anim-id="${e.id}" data-still></div><strong>${i + 1}. ${esc(e.name)}</strong>
          <div class="tools"><button class="icon-btn" data-up aria-label="Monter" ${i === 0 ? 'disabled' : ''}>${icon('up')}</button><button class="icon-btn" data-down aria-label="Descendre" ${i === sess.items.length - 1 ? 'disabled' : ''}>${icon('down')}</button><button class="icon-btn" data-rm aria-label="Retirer">${icon('trash')}</button></div></div>
        <div class="controls"><div data-c1></div><div data-c2></div><div data-c3></div></div></div>`);
      const c = (sel, label, st) => {
        const cell = row.querySelector(sel);
        cell.innerHTML = `<span class="stepper-label">${label}</span>`;
        cell.appendChild(st);
      };
      if (!circuit) c('[data-c1]', 'Séries', stepper({ value: it.sets, min: 1, max: 10, label: 'Séries', onChange: (v) => { it.sets = v; touch(); } }));
      else row.querySelector('[data-c1]').innerHTML = `<span class="stepper-label">Tours</span><b>${sess.rounds || 3}</b>`;
      if (it.time) c('[data-c2]', 'Durée', stepper({ value: it.time, min: 5, max: 300, step: 5, fmt: (v) => `${v}s`, label: 'Durée', onChange: (v) => { it.time = v; touch(); } }));
      else c('[data-c2]', 'Reps', stepper({ value: it.reps, min: 1, max: 100, label: 'Répétitions', onChange: (v) => { it.reps = v; touch(); } }));
      c('[data-c3]', circuit ? 'Transition' : 'Repos', stepper({ value: it.rest, min: 0, max: 300, step: circuit ? 5 : 15, fmt: (v) => (v < 60 ? `${v}s` : `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`), label: 'Repos', onChange: (v) => { it.rest = v; touch(); } }));
      row.querySelector('[data-up]').onclick = () => { [sess.items[i - 1], sess.items[i]] = [sess.items[i], sess.items[i - 1]]; touch(); draw(); };
      row.querySelector('[data-down]').onclick = () => { [sess.items[i + 1], sess.items[i]] = [sess.items[i], sess.items[i + 1]]; touch(); draw(); };
      row.querySelector('[data-rm]').onclick = () => { sess.items.splice(i, 1); touch(); draw(); };
      box.appendChild(row);
    });
    mountAnims($main);
    $main.querySelector('[data-addex]').onclick = () => openPicker((ids) => {
      for (const x of ids) sess.items.push(defaultItem(BY_ID[x]));
      touch();
      draw();
    });
    $main.querySelector('[data-play]').onclick = () => play(sess, { type: 'custom', sessionId: sess.id });
    $main.querySelector('[data-dup]').onclick = () => {
      const copy = newSession({ ...structuredClone(sess), id: uid('s'), name: `${sess.name} (copie)` });
      toast('Séance dupliquée');
      location.hash = `#/seance/${copy.id}`;
    };
    $main.querySelector('[data-del]').onclick = async () => {
      if (!(await confirmSheet('Supprimer la séance ?', `« ${sess.name} » sera supprimée définitivement.`, 'Supprimer', true))) return;
      state.sessions = state.sessions.filter((x) => x.id !== sess.id);
      save();
      location.hash = '#/seances';
    };
  };
  draw();
}

/** Sélecteur multi-exercices (feuille). */
function openPicker(onDone) {
  const f = { q: '', group: '', equip: '', level: 0 };
  const picked = [];
  const s = sheet('Ajouter des exercices', `${filtersHTML(f)}<div class="ex-grid" data-grid></div><div style="position:sticky;bottom:0;padding-top:12px;background:var(--bg)"><button class="btn block" data-ok disabled>Ajouter</button></div>`);
  const grid = s.body.querySelector('[data-grid]');
  const ok = s.body.querySelector('[data-ok]');
  const refresh = () => {
    grid.innerHTML = filterExercises(f).map((e) => exCard(e, { selectable: true, selected: picked.includes(e.id) })).join('');
    mountAnims(grid);
  };
  grid.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-pick]');
    if (!b) return;
    const id = b.dataset.pick;
    const k = picked.indexOf(id);
    if (k >= 0) picked.splice(k, 1);
    else picked.push(id);
    b.classList.toggle('selected', k < 0);
    b.setAttribute('aria-pressed', String(k < 0));
    ok.disabled = !picked.length;
    ok.textContent = picked.length ? `Ajouter ${picked.length} exercice${picked.length > 1 ? 's' : ''}` : 'Ajouter';
  });
  ok.onclick = () => {
    s.close();
    onDone(picked);
  };
  bindFilters(s.body, f, refresh);
  refresh();
}

// ---------------------------------------------------------------- plans

function viewPlans() {
  const p = state.plan;
  if (!p) return viewPlanForm();
  setHeader('Mon plan');
  const pr = planProgress();
  const nx = nextPlanSession();
  const g = GOALS[p.params.goal];
  const openWeek = nx ? nx.week.index : -1;
  $main.innerHTML = `
    <div class="card">
      <h2 style="margin-bottom:4px">${esc(g.label)} · ${p.params.weeks} semaine${p.params.weeks > 1 ? 's' : ''}</h2>
      <p class="small muted" style="margin-bottom:8px">${p.params.perWeek} séance${p.params.perWeek > 1 ? 's' : ''}/semaine · ${esc(p.splitLabel)} · ${esc(LEVELS[p.params.level])} · ~${p.params.duration} min</p>
      <div class="progress"><i style="width:${pr.pct}%"></i></div>
      <p class="small muted" style="margin:6px 0 10px">${pr.done} / ${pr.total} séances réalisées</p>
      <div class="grid-2"><button class="btn secondary small" data-how>${icon('info')} Comment ça marche</button><button class="btn ghost small" data-new>Nouveau plan</button></div>
    </div>
    ${p.weeks.map((w) => `<details class="week" ${w.index === openWeek ? 'open' : ''}>
      <summary><span>Semaine ${w.index + 1}</span><span class="tag ${w.deload ? 'ok' : 'accent'}">${esc(w.label)}</span>
      <span class="small muted">${w.sessions.filter((s) => state.planDone[s.id]).length}/${w.sessions.length}</span>${icon('chev', 'chev')}</summary>
      <div class="sessions"><p class="small muted">${esc(w.tip)}</p>
      ${w.sessions.map((s) => {
        const done = !!state.planDone[s.id];
        return `<div class="session-card ${done ? 'done' : ''}">
          <div class="row"><strong style="flex:1">${esc(s.name)}</strong>${done ? `<span class="tag ok">${icon('check').replace('<svg', '<svg width="12" height="12"')} Faite</span>` : ''}</div>
          <div class="small muted">${esc(s.focus)} · ${esc(sessionSummary(s))}</div>
          <ol>${s.items.map((it) => `<li><a href="#/exercice/${it.exId}">${itemLine(it, s.format === 'circuit')}</a></li>`).join('')}</ol>
          <div class="row"><button class="btn small" data-play="${s.id}">${icon('play')} Démarrer</button><button class="btn secondary small" data-done="${s.id}">${done ? 'Décocher' : 'Marquer faite'}</button><button class="icon-btn" data-copy="${s.id}" aria-label="Copier dans mes séances pour la personnaliser">${icon('copy')}</button></div>
        </div>`;
      }).join('')}</div></details>`).join('')}`;
  const find = (sid) => p.weeks.flatMap((w) => w.sessions).find((s) => s.id === sid);
  $main.querySelectorAll('[data-play]').forEach((b) => (b.onclick = () => play(find(b.dataset.play), { type: 'plan', sessionId: b.dataset.play })));
  $main.querySelectorAll('[data-done]').forEach((b) => (b.onclick = () => {
    const sid = b.dataset.done;
    if (state.planDone[sid]) delete state.planDone[sid];
    else state.planDone[sid] = new Date().toISOString();
    save();
    render();
  }));
  $main.querySelectorAll('[data-copy]').forEach((b) => (b.onclick = () => {
    const s = find(b.dataset.copy);
    const w = p.weeks.find((x) => x.sessions.includes(s));
    const copy = newSession({ ...structuredClone(s), id: uid('s'), name: `${s.name} (S${w.index + 1})` });
    toast('Copiée dans « Mes séances »');
    location.hash = `#/seance/${copy.id}`;
  }));
  $main.querySelector('[data-how]').onclick = () => sheet('Comment fonctionne ton plan', howPlanHTML(p));
  $main.querySelector('[data-new]').onclick = async () => {
    if (await confirmSheet('Créer un nouveau plan ?', 'Le plan actuel sera remplacé. Ton historique de séances est conservé.', 'Continuer')) location.hash = '#/plan/nouveau';
  };
}

function howPlanHTML(p) {
  const g = GOALS[p.params.goal];
  return `<div class="doc">
    <p><b>Répartition :</b> ${esc(p.splitLabel)}. Chaque séance suit un ordre logique : les gros mouvements polyarticulaires (squat, charnière de hanche, poussées, tirages) en premier, quand tu es frais, puis les exercices d'isolation et le gainage.</p>
    <p><b>Objectif ${esc(g.label)} :</b> ${esc(g.desc)} Fourchette de répétitions des exercices principaux : ${g.main[0]}–${g.main[1]}${g.format === 'circuit' ? ', en circuit avec des transitions courtes.' : '.'}</p>
    <h2>Cycle de 4 semaines</h2>
    <table class="simple"><tr><th>Semaine</th><th>Ce qui change</th></tr>
      <tr><td>1 · Prise en main</td><td>Bas de la fourchette de reps, ~3 reps en réserve.</td></tr>
      <tr><td>2 · Progression</td><td>Plus de répétitions avec la même charge.</td></tr>
      <tr><td>3 · Intensification</td><td>Haut de la fourchette + 1 série sur les exercices principaux.</td></tr>
      <tr><td>4 · Décharge</td><td>Volume réduit pour récupérer et assimiler.</td></tr></table>
    <h2>D'un cycle à l'autre</h2>
    <ul><li>Exercices avec charge : reviens au bas de la fourchette avec <b>+2,5 à 5 %</b> de charge.</li>
    <li>Exercices au poids du corps : l'app passe automatiquement à la <b>variante plus difficile</b> quand elle existe.</li>
    <li>Mêmes séances chaque semaine : c'est voulu, pour pouvoir mesurer tes progrès.</li></ul>
    <p class="small muted">Détails complets dans le guide (Accueil → Guide d'utilisation).</p></div>`;
}

function viewPlanForm() {
  setHeader('Nouveau plan', state.plan ? '#/plans' : null);
  const p = { weeks: 8, perWeek: 3, ...state.profile };
  const equip = new Set(p.equipment);
  $main.innerHTML = `
    <p class="muted">Réponds à quelques questions : l'app construit un plan progressif avec la banque d'exercices.</p>
    <span class="field-label">Objectif</span>
    <div data-goals style="margin-bottom:14px">${Object.entries(GOALS).map(([k, v]) => `<button class="list-item" data-goal="${k}" aria-pressed="${k === p.goal}" style="${k === p.goal ? 'outline:2px solid var(--accent)' : ''}"><div class="body"><strong>${esc(v.label)}</strong><span>${esc(v.desc)}</span></div>${k === p.goal ? icon('check') : ''}</button>`).join('')}</div>
    <span class="field-label">Niveau</span>
    <div class="segmented" data-level>${Object.entries(LEVELS).map(([k, v]) => `<button data-v="${k}" aria-pressed="${+k === p.level}">${esc(v)}</button>`).join('')}</div>
    <div class="big-stepper"><span><b>Durée du plan</b><br><span class="small muted">en semaines</span></span><span data-weeks></span></div>
    <div class="big-stepper"><span><b>Séances par semaine</b><br><span class="small muted" data-split>${esc(SPLIT_LABELS[p.perWeek])}</span></span><span data-per></span></div>
    <span class="field-label">Durée d'une séance</span>
    <div class="segmented" data-dur>${[30, 45, 60, 75].map((d) => `<button data-v="${d}" aria-pressed="${d === p.duration}">${d} min</button>`).join('')}</div>
    <span class="field-label">Matériel disponible</span>
    <div class="chips wrap" style="margin-bottom:18px">${Object.entries(EQUIPMENT).map(([k, v]) => `<button class="chip" data-eq="${k}" aria-pressed="${equip.has(k)}" ${k === 'pdc' ? 'disabled' : ''}>${esc(v)}</button>`).join('')}</div>
    <button class="btn block" data-gen>${icon('calendar')} Générer mon plan</button>`;
  const segBind = (sel, fn) => $main.querySelectorAll(`${sel} button`).forEach((b) => (b.onclick = () => {
    $main.querySelectorAll(`${sel} button`).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    fn(b.dataset.v);
  }));
  $main.querySelectorAll('[data-goal]').forEach((b) => (b.onclick = () => {
    p.goal = b.dataset.goal;
    $main.querySelectorAll('[data-goal]').forEach((x) => {
      const on = x === b;
      x.setAttribute('aria-pressed', String(on));
      x.style.outline = on ? '2px solid var(--accent)' : '';
      x.querySelector('svg')?.remove();
      if (on) x.insertAdjacentHTML('beforeend', icon('check'));
    });
  }));
  segBind('[data-level]', (v) => (p.level = +v));
  segBind('[data-dur]', (v) => (p.duration = +v));
  $main.querySelector('[data-weeks]').appendChild(stepper({ value: p.weeks, min: 1, max: 24, label: 'Semaines', onChange: (v) => (p.weeks = v) }));
  $main.querySelector('[data-per]').appendChild(stepper({ value: p.perWeek, min: 1, max: 6, label: 'Séances par semaine', onChange: (v) => {
    p.perWeek = v;
    $main.querySelector('[data-split]').textContent = SPLIT_LABELS[v];
  } }));
  $main.querySelectorAll('[data-eq]').forEach((b) => (b.onclick = () => {
    const k = b.dataset.eq;
    equip.has(k) ? equip.delete(k) : equip.add(k);
    b.setAttribute('aria-pressed', String(equip.has(k)));
  }));
  $main.querySelector('[data-gen]').onclick = () => {
    const equipment = [...new Set(['pdc', ...equip])];
    state.profile = { level: p.level, goal: p.goal, equipment, duration: p.duration };
    state.plan = generatePlan({ weeks: p.weeks, perWeek: p.perWeek, level: p.level, goal: p.goal, equipment, duration: p.duration });
    state.planDone = {};
    save();
    toast('Plan créé !');
    location.hash = '#/plans';
    if (location.hash === '#/plans') render();
  };
}

// ---------------------------------------------------------------- historique

function viewHistory() {
  setHeader('Historique');
  const hist = [...state.history].reverse();
  const totalSets = state.history.reduce((s, h) => s + h.items.reduce((a, i) => a + i.sets.length, 0), 0);
  const totalMin = Math.round(state.history.reduce((s, h) => s + (h.durationSec || 0), 0) / 60);
  const ws = weekStart();
  const weeks = [];
  for (let k = 7; k >= 0; k--) {
    const start = new Date(ws);
    start.setDate(start.getDate() - k * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    const n = state.history.filter((h) => {
      const d = new Date(h.date);
      return d >= start && d < end;
    }).length;
    weeks.push({ label: `${start.getDate()}/${start.getMonth() + 1}`, n });
  }
  const max = Math.max(1, ...weeks.map((w) => w.n));
  const fmtDate = (iso) => new Date(iso).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
  $main.innerHTML = `
    <div class="stat-tiles">
      <div class="stat-tile"><b>${state.history.length}</b><span>Séances</span></div>
      <div class="stat-tile"><b>${totalSets}</b><span>Séries</span></div>
      <div class="stat-tile"><b>${totalMin}</b><span>Minutes</span></div>
    </div>
    <div class="card"><h3>Séances par semaine</h3>
      <div class="bars" role="img" aria-label="Séances par semaine sur les 8 dernières semaines">${weeks.map((w) => `<div><b>${w.n || ''}</b><i style="height:${(w.n / max) * 70}%"></i><span>${w.label}</span></div>`).join('')}</div></div>
    <div class="section-title"><h2>Journal</h2></div>
    ${hist.length ? hist.map((h) => `<details class="week"><summary><span style="flex:1;min-width:0"><span style="display:block">${esc(h.name)}</span><span class="small muted" style="font-weight:500">${esc(fmtDate(h.date))} · ${fmtDuration(h.durationSec)}${h.complete === false ? ' · interrompue' : ''}</span></span>${icon('chev', 'chev')}</summary>
      <div class="sessions"><table class="simple"><tr><th>Exercice</th><th>Séries</th></tr>
      ${h.items.map((i) => `<tr><td>${esc(BY_ID[i.exId]?.name || i.exId)}</td><td>${i.sets.map((s) => (s.time != null ? `${s.time}s` : `${s.reps}${s.load ? `×${s.load}kg` : ''}`)).join(' · ')}</td></tr>`).join('')}</table>
      <button class="btn danger small" style="margin-top:10px" data-del="${h.id}">${icon('trash')} Supprimer</button></div></details>`).join('')
    : `<div class="empty">${icon('chart')}<p>Tes séances terminées apparaîtront ici.</p></div>`}`;
  $main.querySelectorAll('[data-del]').forEach((b) => (b.onclick = async () => {
    if (!(await confirmSheet('Supprimer cette séance de l\'historique ?', 'Cette action est définitive.', 'Supprimer', true))) return;
    state.history = state.history.filter((h) => h.id !== b.dataset.del);
    save();
    render();
  }));
}

// ---------------------------------------------------------------- guide

function viewGuide() {
  setHeader('Guide', '#/');
  $main.innerHTML = `<div class="doc">
    <h1>Guide d'utilisation</h1>
    <h2>1. Explorer les exercices</h2>
    <p>L'onglet <b>Exercices</b> regroupe ${EXERCISES.length} mouvements animés. Filtre par groupe musculaire, matériel ou niveau. Chaque fiche montre l'animation (pause / ralenti), les muscles sollicités, les points clés, les erreurs fréquentes et les variantes plus faciles ou plus difficiles.</p>
    <h2>2. Composer une séance</h2>
    <ul><li><b>Séance perso</b> : ajoute les exercices de ton choix, puis règle séries, répétitions (ou durée) et repos.</li>
    <li><b>Séance rapide</b> : choisis des groupes musculaires, l'app compose la séance pour toi.</li>
    <li><b>Séries classiques</b> : toutes les séries d'un exercice, puis le suivant. <b>Circuit</b> : une série de chaque exercice à la suite, répétée sur plusieurs tours.</li></ul>
    <h2>3. Suivre un plan</h2>
    <p>Dans <b>Plans</b>, indique ton objectif, ton niveau, le nombre de semaines (1 à 24), de séances par semaine (1 à 6), la durée et ton matériel. L'app répartit le travail (full body, haut/bas, push/pull/jambes) et fait progresser le volume sur des cycles de 4 semaines, avec une semaine de décharge.</p>
    <h2>4. Pendant la séance</h2>
    <p>Le mode guidé affiche l'exercice animé, le nombre de répétitions, puis lance le minuteur de repos (bips et vibration à la fin, écran maintenu allumé). Note les répétitions faites et la charge : elle sera pré-remplie la fois suivante.</p>
    <h2>Vocabulaire</h2>
    <table class="simple">
      <tr><th>Répétition</th><td>Une exécution complète du mouvement.</td></tr>
      <tr><th>Série</th><td>Un groupe de répétitions enchaînées sans pause.</td></tr>
      <tr><th>Repos</th><td>Temps de récupération entre deux séries. Plus long pour la force (2-3 min), plus court pour l'endurance (20-45 s).</td></tr>
      <tr><th>Reps en réserve</th><td>Nombre de répétitions que tu pourrais encore faire à la fin d'une série. 2 en réserve = série exigeante mais propre.</td></tr>
      <tr><th>Décharge</th><td>Semaine plus légère qui permet au corps de récupérer et de progresser.</td></tr>
      <tr><th>Surcharge progressive</th><td>Augmenter peu à peu les répétitions, les séries ou la charge : c'est le moteur du progrès.</td></tr>
    </table>
    <h2>Progresser</h2>
    <ul><li>Quand tu réussis toutes les répétitions prévues avec une bonne technique, augmente la charge de 2,5 à 5 % la séance suivante.</li>
    <li>Sans charge : ajoute des répétitions, ralentis la descente (3 s) ou passe à la variante plus difficile.</li>
    <li>La régularité compte plus que l'intensité d'une seule séance.</li></ul>
    <h2>Sécurité</h2>
    <ul><li>Échauffe-toi 5 à 10 minutes (cardio léger, mobilité, séries légères).</li>
    <li>La technique passe avant la charge. Une douleur articulaire vive = on arrête l'exercice.</li>
    <li>En cas de problème de santé, de blessure ou de reprise après une longue pause, demande l'avis d'un professionnel de santé.</li></ul>
    <h2>Tes données</h2>
    <p>Tout est enregistré uniquement sur ton téléphone. Utilise <b>Réglages → Exporter</b> pour sauvegarder ou changer d'appareil.</p>
    <h2>Installer l'app</h2>
    <p><b>iPhone</b> : dans Safari, bouton Partager → « Sur l'écran d'accueil ». <b>Android</b> : menu de Chrome → « Installer l'application ». Elle fonctionne ensuite hors connexion.</p>
  </div>`;
}

// ---------------------------------------------------------------- réglages

function openSettings() {
  const st = state.settings;
  const toggle = (key, label, desc) => `<label class="list-item" style="cursor:pointer"><div class="body"><strong>${label}</strong><span>${desc}</span></div><input type="checkbox" data-set="${key}" ${st[key] ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--accent)"></label>`;
  const s = sheet(
    'Réglages',
    `${toggle('sound', 'Sons', 'Bips pendant les comptes à rebours')}
    ${toggle('vibrate', 'Vibrations', 'À la fin des minuteurs (Android)')}
    ${toggle('voice', 'Annonces vocales', 'Nom de l\'exercice et durée du repos')}
    <span class="field-label" style="margin-top:12px">Thème</span>
    <div class="segmented" data-theme>${[['auto', 'Auto'], ['light', 'Clair'], ['dark', 'Sombre']].map(([k, v]) => `<button data-v="${k}" aria-pressed="${st.theme === k}">${v}</button>`).join('')}</div>
    <span class="field-label">Sauvegarde</span>
    <div class="grid-2" style="margin-bottom:10px"><button class="btn secondary" data-export>Exporter</button><button class="btn secondary" data-import>Importer</button></div>
    <input type="file" accept="application/json,.json" data-file hidden>
    <a class="btn secondary block" href="#/guide" data-guide>${icon('book')} Guide d'utilisation</a>
    <div style="height:18px"></div>
    <button class="btn danger block" data-reset>Tout effacer</button>
    <p class="small muted" style="margin-top:14px;text-align:center">Renfo · ${EXERCISES.length} exercices · données stockées sur cet appareil</p>`,
  );
  s.body.querySelectorAll('[data-set]').forEach((c) => (c.onchange = () => {
    st[c.dataset.set] = c.checked;
    save();
  }));
  s.body.querySelectorAll('[data-theme] button').forEach((b) => (b.onclick = () => {
    s.body.querySelectorAll('[data-theme] button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    st.theme = b.dataset.v;
    save();
    applyTheme();
  }));
  s.body.querySelector('[data-guide]').onclick = () => s.close();
  s.body.querySelector('[data-export]').onclick = () => {
    const blob = new Blob([exportData()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `renfo-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const file = s.body.querySelector('[data-file]');
  s.body.querySelector('[data-import]').onclick = () => file.click();
  file.onchange = async () => {
    const f = file.files[0];
    if (!f) return;
    if (!(await confirmSheet('Importer cette sauvegarde ?', 'Les données actuelles seront remplacées.', 'Importer'))) return;
    try {
      importData(await f.text());
      toast('Sauvegarde importée');
      s.close();
      applyTheme();
      render();
    } catch {
      toast('Fichier invalide');
    }
  };
  s.body.querySelector('[data-reset]').onclick = async () => {
    if (!(await confirmSheet('Tout effacer ?', 'Séances, plan et historique seront supprimés de cet appareil.', 'Tout effacer', true))) return;
    resetAll();
    s.close();
    applyTheme();
    location.hash = '#/';
    render();
  };
}

// ---------------------------------------------------------------- démarrage

$settings.onclick = openSettings;
window.addEventListener('hashchange', render);
applyTheme();
render();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

