import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISES, BY_ID, MUSCLES, GROUPS, EQUIPMENT, isAvailable } from '../js/data/exercises.js';
import { ANIMS } from '../js/data/anims.js';
import { posesAt } from '../js/anim.js';

test('identifiants uniques et animation associée', () => {
  const ids = EXERCISES.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const e of EXERCISES) {
    assert.ok(e.anim, `animation manquante : ${e.id}`);
    assert.ok(e.anim.frames.length >= 1);
  }
  for (const id of Object.keys(ANIMS)) assert.ok(BY_ID[id], `animation orpheline : ${id}`);
});

test('champs valides', () => {
  for (const e of EXERCISES) {
    assert.ok(GROUPS[e.group], `${e.id}: groupe ${e.group}`);
    for (const m of [...e.muscles, ...e.secondary]) assert.ok(MUSCLES[m], `${e.id}: muscle ${m}`);
    for (const opt of e.equip) for (const k of opt.split('+')) assert.ok(EQUIPMENT[k], `${e.id}: matériel ${k}`);
    assert.ok([1, 2, 3].includes(e.level));
    assert.ok(e.cues.length >= 2 && e.mistakes.length >= 1, `${e.id}: conseils`);
    assert.ok(e.defaults.sets > 0 && e.defaults.rest >= 0);
    assert.ok(e.type === 'time' ? e.defaults.time > 0 : e.defaults.reps > 0, `${e.id}: defaults`);
    for (const k of ['easier', 'harder']) if (e[k]) assert.ok(BY_ID[e[k]], `${e.id}: ${k} → ${e[k]}`);
  }
});

test('au moins 60 exercices, tous les groupes couverts', () => {
  assert.ok(EXERCISES.length >= 60);
  for (const g of Object.keys(GROUPS)) assert.ok(EXERCISES.some((e) => e.group === g), g);
});

test('disponibilité selon le matériel (y compris combinaisons)', () => {
  assert.equal(isAvailable(BY_ID['band-pull-up'], ['barre']), false);
  assert.equal(isAvailable(BY_ID['band-pull-up'], ['barre', 'elastique']), true);
  assert.equal(isAvailable(BY_ID['goblet-squat'], ['kettlebell']), true);
});

test('les animations restent dans le cadre et sont numériquement saines', () => {
  for (const [id, a] of Object.entries(ANIMS)) {
    for (let t = 0; t < 8000; t += 137) {
      const J = posesAt(a, t);
      for (const [k, p] of Object.entries(J)) {
        assert.ok(Number.isFinite(p[0]) && Number.isFinite(p[1]), `${id} ${k} NaN`);
        assert.ok(p[0] > -15 && p[0] < 215 && p[1] > -15 && p[1] < 205, `${id} ${k} hors cadre ${p}`);
      }
    }
  }
});
