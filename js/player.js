// Lecteur de séance guidé : enchaîne exercices et repos avec minuteur, bips, vibrations,
// écran maintenu allumé, et enregistre la séance dans l'historique.
import { BY_ID } from './data/exercises.js';
import { createAnimation } from './anim.js';
import { state, save, uid, lastLoad } from './store.js';
import { esc, html, icon, fmtDuration, confirmSheet } from './ui.js';

// ---------- Construction des étapes ----------

/** Transforme une séance en liste linéaire d'étapes (travail / repos). */
export function buildSteps(session) {
  const steps = [{ kind: 'ready', dur: 10 }];
  const items = session.items.filter((it) => BY_ID[it.exId]);
  if (session.format === 'circuit') {
    const rounds = session.rounds || 3;
    for (let r = 1; r <= rounds; r++) {
      items.forEach((it, i) => {
        steps.push({ kind: 'work', i, round: r, rounds });
        const lastInRound = i === items.length - 1;
        if (lastInRound && r === rounds) return;
        const dur = lastInRound ? session.restRound || 90 : it.rest || 0;
        if (dur > 0) steps.push({ kind: 'rest', dur, label: lastInRound ? `Fin du tour ${r}` : 'Transition' });
      });
    }
  } else {
    items.forEach((it, i) => {
      for (let s = 1; s <= it.sets; s++) {
        steps.push({ kind: 'work', i, set: s, sets: it.sets });
        const last = i === items.length - 1 && s === it.sets;
        if (!last && it.rest > 0) steps.push({ kind: 'rest', dur: it.rest, label: s === it.sets ? 'Exercice suivant' : 'Repos' });
      }
    });
  }
  return { steps, items };
}

// ---------- Sons / vibrations / voix / écran ----------

let audioCtx = null;
function beep(freq = 880, ms = 120, vol = 0.25) {
  if (!state.settings.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.frequency.value = freq;
    o.type = 'sine';
    g.gain.setValueAtTime(vol, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + ms / 1000);
    o.connect(g).connect(audioCtx.destination);
    o.start();
    o.stop(audioCtx.currentTime + ms / 1000);
  } catch {
    /* audio indisponible */
  }
}
function buzz(pattern) {
  if (state.settings.vibrate && navigator.vibrate) navigator.vibrate(pattern);
}
function say(text) {
  if (!state.settings.voice || !('speechSynthesis' in window)) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'fr-FR';
    speechSynthesis.speak(u);
  } catch {
    /* synthèse vocale indisponible */
  }
}

let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen');
    else if (!on && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch {
    /* refusé ou non supporté */
  }
}

// ---------- Lecteur ----------

/**
 * Lance la séance. `source` = {type:'plan'|'custom'|'quick', sessionId?}.
 * `onFinish(entry)` est appelé après l'enregistrement.
 */
export function startPlayer(session, source, onFinish) {
  const { steps, items } = buildSteps(session);
  if (!items.length) return;
  const results = items.map((it) => ({ exId: it.exId, sets: [] }));
  const startedAt = Date.now();
  let idx = 0;
  let timer = null;
  let endAt = 0;
  let remaining = 0;
  let paused = false;
  let anim = null;

  const root = html(`<div class="player" role="dialog" aria-modal="true" aria-label="Séance en cours"></div>`);
  document.body.appendChild(root);
  document.body.style.overflow = 'hidden';
  keepAwake(true);
  const onVis = () => document.visibilityState === 'visible' && keepAwake(true);
  document.addEventListener('visibilitychange', onVis);

  function cleanup() {
    clearInterval(timer);
    anim?.destroy();
    keepAwake(false);
    document.removeEventListener('visibilitychange', onVis);
    document.body.style.overflow = '';
    root.remove();
  }

  function topBar() {
    const pct = Math.round((idx / (steps.length - 1 || 1)) * 100);
    return `<div class="top">
      <button class="icon-btn" data-quit aria-label="Quitter la séance">${icon('x')}</button>
      <div class="progress" aria-label="Progression ${pct}%"><i style="width:${pct}%"></i></div>
      <span class="small muted" data-elapsed>${fmtDuration((Date.now() - startedAt) / 1000)}</span></div>`;
  }

  function nextWorkStep(from) {
    for (let k = from + 1; k < steps.length; k++) if (steps[k].kind === 'work') return steps[k];
    return null;
  }

  function ring(total) {
    const C = 2 * Math.PI * 54;
    return `<div class="timer-ring"><svg viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="54"/>
      <circle class="fg" cx="60" cy="60" r="54" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="0" data-total="${total}"/></svg>
      <div class="val" data-val>${total}</div></div>`;
  }

  function updateRing() {
    const fg = root.querySelector('.timer-ring .fg');
    const val = root.querySelector('[data-val]');
    if (!fg || !val) return;
    const total = +fg.dataset.total;
    const C = 2 * Math.PI * 54;
    fg.setAttribute('stroke-dashoffset', (C * (1 - remaining / total)).toFixed(1));
    val.textContent = fmtDuration(Math.ceil(remaining));
    const el = root.querySelector('[data-elapsed]');
    if (el) el.textContent = fmtDuration((Date.now() - startedAt) / 1000);
  }

  function runTimer(seconds, onEnd) {
    clearInterval(timer);
    remaining = seconds;
    endAt = Date.now() + seconds * 1000;
    paused = false;
    let lastBeep = Math.ceil(seconds);
    updateRing();
    timer = setInterval(() => {
      if (paused) return;
      remaining = Math.max(0, (endAt - Date.now()) / 1000);
      const s = Math.ceil(remaining);
      if (s !== lastBeep && s <= 3 && s > 0) beep(660, 90);
      lastBeep = s;
      updateRing();
      if (remaining <= 0) {
        clearInterval(timer);
        beep(990, 350);
        buzz([200, 80, 200]);
        onEnd();
      }
    }, 200);
  }

  function togglePause(btn) {
    paused = !paused;
    if (paused) remaining = Math.max(0, (endAt - Date.now()) / 1000);
    else endAt = Date.now() + remaining * 1000;
    btn.innerHTML = paused ? `${icon('play')} Reprendre` : `${icon('pause')} Pause`;
  }

  function go(n) {
    idx = n;
    clearInterval(timer);
    anim?.destroy();
    anim = null;
    if (idx >= steps.length) return finish();
    const st = steps[idx];
    if (st.kind === 'ready') renderReady(st);
    else if (st.kind === 'rest') renderRest(st);
    else renderWork(st);
  }

  function renderReady(st) {
    const first = BY_ID[items[0].exId];
    root.className = 'player rest';
    root.innerHTML = `${topBar()}<div class="stage">
      <div class="phase">Prépare-toi</div>
      <div class="name">${esc(session.name || 'Séance')}</div>
      ${ring(st.dur)}
      <p class="next">Premier exercice : <b>${esc(first.name)}</b></p></div>
      <div class="actions"><button class="btn block" data-skip>${icon('play')} C'est parti</button></div>`;
    bindCommon();
    root.querySelector('[data-skip]').onclick = () => go(idx + 1);
    say(`Préparez-vous. Premier exercice : ${first.name}`);
    runTimer(st.dur, () => go(idx + 1));
  }

  function renderRest(st) {
    const nx = nextWorkStep(idx);
    const ne = nx ? BY_ID[items[nx.i].exId] : null;
    const nit = nx ? items[nx.i] : null;
    root.className = 'player rest';
    root.innerHTML = `${topBar()}<div class="stage">
      <div class="phase">${esc(st.label || 'Repos')}</div>
      ${ring(st.dur)}
      ${ne ? `<p class="next">Ensuite : <b>${esc(ne.name)}</b> — ${nit.time ? `${nit.time} s` : `${nit.reps} reps`}${nx.set ? ` · série ${nx.set}/${nx.sets}` : ` · tour ${nx.round}/${nx.rounds}`}</p>
      <div class="anim-box" data-anim style="width:min(40vw,150px,22vh)"></div>` : ''}
      </div>
      <div class="actions"><div class="grid-2"><button class="btn secondary" data-add>+15 s</button><button class="btn secondary" data-pause>${icon('pause')} Pause</button></div>
      <button class="btn block" data-skip>${icon('skip')} Passer le repos</button></div>`;
    bindCommon();
    if (ne) anim = createAnimation(root.querySelector('[data-anim]'), ne.anim, { label: ne.name });
    root.querySelector('[data-add]').onclick = () => {
      endAt += 15000;
      remaining += 15;
      const fg = root.querySelector('.timer-ring .fg');
      fg.dataset.total = Math.max(+fg.dataset.total, Math.ceil(remaining));
      updateRing();
    };
    root.querySelector('[data-pause]').onclick = (e) => togglePause(e.currentTarget);
    root.querySelector('[data-skip]').onclick = () => go(idx + 1);
    say(`Repos ${st.dur} secondes.${ne ? ` Ensuite, ${ne.name}.` : ''}`);
    runTimer(st.dur, () => go(idx + 1));
  }

  function renderWork(st) {
    const it = items[st.i];
    const e = BY_ID[it.exId];
    const timed = !!it.time;
    const where = st.set ? `Série ${st.set} / ${st.sets}` : `Tour ${st.round} / ${st.rounds} · exercice ${st.i + 1}/${items.length}`;
    root.className = 'player';
    root.innerHTML = `${topBar()}<div class="stage">
      <div class="phase">${esc(where)}</div>
      <div class="anim-box" data-anim></div>
      <div class="name">${esc(e.name)}</div>
      ${timed ? ring(it.time) : `<div class="target">${it.reps} <small>répétitions</small></div>`}
      <p class="cue">${esc(e.cues[0] || '')}</p>
      ${timed ? '' : `<div class="log">
        <label>Reps faites<input type="number" inputmode="numeric" min="0" value="${it.reps}" data-reps></label>
        <label>Charge (kg)<input type="number" inputmode="decimal" min="0" step="0.5" placeholder="—" value="${esc(lastLoad(e.id))}" data-load></label></div>`}
      </div>
      <div class="actions">
      ${timed ? `<div class="grid-2"><button class="btn secondary" data-pause>${icon('pause')} Pause</button><button class="btn" data-done>${icon('check')} Terminé</button></div>` : `<button class="btn block" data-done>${icon('check')} Série terminée</button>`}
      </div>`;
    bindCommon();
    anim = createAnimation(root.querySelector('[data-anim]'), e.anim, { label: e.name });
    say(`${e.name}. ${timed ? `${it.time} secondes` : `${it.reps} répétitions`}`);
    beep(880, 150);
    const done = () => {
      if (timed) {
        const did = Math.round(it.time - (remaining || 0));
        results[st.i].sets.push({ time: Math.max(0, did) });
      } else {
        const reps = parseInt(root.querySelector('[data-reps]').value, 10);
        const load = parseFloat(String(root.querySelector('[data-load]').value).replace(',', '.'));
        const rec = { reps: Number.isFinite(reps) ? reps : it.reps };
        if (Number.isFinite(load) && load > 0) rec.load = load;
        results[st.i].sets.push(rec);
      }
      go(idx + 1);
    };
    root.querySelector('[data-done]').onclick = done;
    if (timed) {
      root.querySelector('[data-pause]').onclick = (ev) => togglePause(ev.currentTarget);
      runTimer(it.time, () => {
        remaining = 0;
        done();
      });
    }
  }

  function bindCommon() {
    root.querySelector('[data-quit]').onclick = async () => {
      const wasPaused = paused;
      paused = true;
      const hasWork = results.some((r) => r.sets.length);
      const ok = await confirmSheet('Quitter la séance ?', hasWork ? 'Les séries déjà faites seront enregistrées dans ton historique.' : 'Aucune série n\'a encore été enregistrée.', 'Quitter', true);
      if (ok) {
        if (hasWork) record(false);
        cleanup();
      } else {
        paused = wasPaused;
        if (!paused) endAt = Date.now() + remaining * 1000;
      }
    };
  }

  function record(complete) {
    const entry = {
      id: uid('log'),
      date: new Date().toISOString(),
      name: session.name || 'Séance',
      source,
      complete,
      durationSec: Math.round((Date.now() - startedAt) / 1000),
      items: results.filter((r) => r.sets.length),
    };
    state.history.push(entry);
    if (complete && source?.type === 'plan' && source.sessionId) state.planDone[source.sessionId] = entry.date;
    save();
    return entry;
  }

  function finish() {
    const entry = record(true);
    const sets = entry.items.reduce((s, r) => s + r.sets.length, 0);
    const reps = entry.items.reduce((s, r) => s + r.sets.reduce((a, x) => a + (x.reps || 0), 0), 0);
    const vol = entry.items.reduce((s, r) => s + r.sets.reduce((a, x) => a + (x.reps || 0) * (x.load || 0), 0), 0);
    keepAwake(false);
    root.className = 'player rest';
    root.innerHTML = `<div class="stage">
      <div class="phase">Séance terminée</div>
      <div class="name">Bravo ! 💪</div>
      <div class="stat-tiles">
        <div class="stat-tile"><b>${fmtDuration(entry.durationSec)}</b><span>Durée</span></div>
        <div class="stat-tile"><b>${sets}</b><span>Séries</span></div>
        <div class="stat-tile"><b>${vol ? Math.round(vol) + ' kg' : reps}</b><span>${vol ? 'Tonnage' : 'Répétitions'}</span></div>
      </div>
      <p class="muted">Séance enregistrée dans ton historique.${source?.type === 'plan' ? ' Elle est cochée dans ton plan.' : ''}</p></div>
      <div class="actions"><button class="btn block" data-close>Terminer</button></div>`;
    say('Séance terminée. Bravo !');
    buzz([300, 100, 300]);
    root.querySelector('[data-close]').onclick = () => {
      cleanup();
      onFinish?.(entry);
    };
  }

  go(0);
}
