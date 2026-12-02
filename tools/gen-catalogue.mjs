// Génère docs/EXERCICES.md à partir de la banque d'exercices : `npm run catalogue`.
import { writeFileSync } from 'node:fs';
import { EXERCISES, GROUPS, MUSCLES, LEVELS, equipLabel } from '../js/data/exercises.js';

const fmt = (e) => (e.type === 'time' ? `${e.defaults.sets} × ${e.defaults.time} s` : `${e.defaults.sets} × ${e.defaults.reps}`);
let md = `# Catalogue des exercices\n\n_Fichier généré par \`npm run catalogue\` — ne pas modifier à la main._\n\n${EXERCISES.length} exercices, chacun avec une animation, la carte des muscles, les points clés et les erreurs fréquentes.\n`;
for (const [g, label] of Object.entries(GROUPS)) {
  const list = EXERCISES.filter((e) => e.group === g);
  md += `\n## ${label} (${list.length})\n\n| Exercice | Niveau | Matériel | Muscles principaux | Départ conseillé | Repos |\n|---|---|---|---|---|---|\n`;
  for (const e of list) md += `| ${e.name} | ${LEVELS[e.level]} | ${equipLabel(e)} | ${e.muscles.map((m) => MUSCLES[m]).join(', ')} | ${fmt(e)} | ${e.defaults.rest} s |\n`;
}
writeFileSync(new URL('../docs/EXERCICES.md', import.meta.url), md);
console.log(`docs/EXERCICES.md : ${EXERCISES.length} exercices`);
