import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generatePlan, buildQuickSession, GOALS, estimateMinutes, weekPhase } from '../js/planner.js';
import { BY_ID, isAvailable } from '../js/data/exercises.js';
import { buildSteps } from '../js/player.js';

const EQUIP_SETS = [['pdc'], ['pdc', 'halteres'], ['pdc', 'elastique'], ['pdc', 'kettlebell', 'barre'], ['pdc', 'halteres', 'kettlebell', 'elastique', 'barre', 'salle']];

test('toutes les combinaisons produisent un plan cohérent', () => {
  for (const goal of Object.keys(GOALS))
    for (let perWeek = 1; perWeek <= 6; perWeek++)
      for (const level of [1, 2, 3])
        for (const equipment of EQUIP_SETS)
          for (const duration of [30, 60]) {
            const p = generatePlan({ weeks: 5, perWeek, level, goal, equipment, duration });
            assert.equal(p.weeks.length, 5);
            for (const w of p.weeks) {
              assert.equal(w.sessions.length, perWeek);
              for (const s of w.sessions) {
                const tag = `${goal}/${perWeek}/${level}/${equipment}/${s.name}`;
                assert.ok(s.items.length >= 3, `trop peu d'exercices : ${tag}`);
                const ids = s.items.map((i) => i.exId);
                assert.equal(new Set(ids).size, ids.length, `doublon : ${tag}`);
                for (const it of s.items) {
                  assert.ok(isAvailable(BY_ID[it.exId], equipment), `matériel ${it.exId} : ${tag}`);
                  assert.ok(it.sets >= 1 && it.rest >= 0);
                  assert.ok(it.reps > 0 || it.time > 0);
                }
              }
            }
          }
});

test('semaine de décharge toutes les 4 semaines, volume réduit', () => {
  const p = generatePlan({ weeks: 8, perWeek: 3, level: 2, goal: 'hypertrophie', equipment: ['pdc', 'halteres'], duration: 60 });
  assert.deepEqual(p.weeks.map((w) => w.deload), [false, false, false, true, false, false, false, true]);
  const vol = (w) => w.sessions.reduce((s, x) => s + x.items.reduce((a, i) => a + i.sets, 0), 0);
  assert.ok(vol(p.weeks[3]) < vol(p.weeks[2]));
  assert.ok(vol(p.weeks[2]) > vol(p.weeks[0]));
  // pas de décharge pour un plan court
  assert.ok(generatePlan({ weeks: 3, perWeek: 2, level: 1, goal: 'remise', equipment: ['pdc'] }).weeks.every((w) => !w.deload));
});

test('progression des répétitions sur le bloc', () => {
  const p = generatePlan({ weeks: 3, perWeek: 2, level: 2, goal: 'hypertrophie', equipment: ['pdc', 'salle'], duration: 45 });
  const first = (w) => p.weeks[w].sessions[0].items.find((i) => i.reps);
  assert.ok(first(1).reps >= first(0).reps && first(2).reps >= first(1).reps);
});

test('variantes plus difficiles au bloc suivant (poids du corps)', () => {
  const p = generatePlan({ weeks: 5, perWeek: 3, level: 1, goal: 'remise', equipment: ['pdc'], duration: 45 });
  const ids = (w) => p.weeks[w].sessions.flatMap((s) => s.items.map((i) => i.exId));
  assert.notDeepEqual(ids(0), ids(4));
});

test('circuit : format, tours et repos courts', () => {
  const p = generatePlan({ weeks: 1, perWeek: 2, level: 2, goal: 'endurance', equipment: ['pdc'], duration: 30 });
  for (const s of p.weeks[0].sessions) {
    assert.equal(s.format, 'circuit');
    assert.ok(s.rounds >= 2);
    assert.ok(s.items.every((i) => i.rest <= 30));
  }
});

test('paramètres hors bornes ramenés dans les limites', () => {
  const p = generatePlan({ weeks: 99, perWeek: 12, level: 7, goal: 'inconnu' });
  assert.equal(p.params.weeks, 24);
  assert.equal(p.params.perWeek, 6);
  assert.equal(p.params.level, 3);
  assert.equal(p.params.goal, 'remise');
});

test('weekPhase', () => {
  assert.equal(weekPhase(3, 8).deload, true);
  assert.equal(weekPhase(4, 8).block, 1);
});

test('séance rapide par groupes musculaires', () => {
  const s = buildQuickSession({ groups: ['bras', 'epaules'], equipment: ['halteres'], level: 1, goal: 'hypertrophie', duration: 45 });
  assert.equal(s.items.length, 5);
  for (const it of s.items) assert.ok(['bras', 'epaules'].includes(BY_ID[it.exId].group));
  assert.ok(estimateMinutes(s) > 10);
});

test('lecteur : enchaînement des étapes', () => {
  const series = { format: 'series', items: [{ exId: 'push-up', sets: 3, reps: 10, rest: 60 }, { exId: 'plank', sets: 2, time: 30, rest: 45 }] };
  const { steps } = buildSteps(series);
  assert.equal(steps.filter((s) => s.kind === 'work').length, 5);
  assert.equal(steps.filter((s) => s.kind === 'rest').length, 4);
  const circuit = { format: 'circuit', rounds: 3, restRound: 90, items: [{ exId: 'squat-pdc', reps: 15, sets: 1, rest: 15 }, { exId: 'burpee', reps: 10, sets: 1, rest: 15 }] };
  const c = buildSteps(circuit).steps;
  assert.equal(c.filter((s) => s.kind === 'work').length, 6);
  assert.equal(c.filter((s) => s.kind === 'rest' && s.dur === 90).length, 2);
});
