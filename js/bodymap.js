// Carte des muscles (face / dos) : met en couleur les muscles principaux et secondaires.

const BASE = (o) => `
  <circle class="base" cx="${50 + o}" cy="16" r="10"/>
  <rect class="base" x="${45 + o}" y="24" width="10" height="8" rx="3"/>
  <rect class="base" x="${30 + o}" y="32" width="40" height="64" rx="11"/>
  <rect class="base" x="${33 + o}" y="90" width="34" height="18" rx="7"/>
  <rect class="base" x="${18 + o}" y="35" width="12" height="40" rx="6"/>
  <rect class="base" x="${70 + o}" y="35" width="12" height="40" rx="6"/>
  <rect class="base" x="${15 + o}" y="72" width="11" height="32" rx="5.5"/>
  <rect class="base" x="${74 + o}" y="72" width="11" height="32" rx="5.5"/>
  <circle class="base" cx="${20 + o}" cy="108" r="5"/><circle class="base" cx="${80 + o}" cy="108" r="5"/>
  <rect class="base" x="${33 + o}" y="102" width="15" height="52" rx="7"/>
  <rect class="base" x="${52 + o}" y="102" width="15" height="52" rx="7"/>
  <rect class="base" x="${34 + o}" y="150" width="12" height="34" rx="6"/>
  <rect class="base" x="${54 + o}" y="150" width="12" height="34" rx="6"/>
  <ellipse class="base" cx="${40 + o}" cy="187" rx="6" ry="3"/><ellipse class="base" cx="${60 + o}" cy="187" rx="6" ry="3"/>`;

const pair = (m, cx, cy, rx, ry, o = 0) =>
  `<ellipse data-m="${m}" cx="${cx + o}" cy="${cy}" rx="${rx}" ry="${ry}"/><ellipse data-m="${m}" cx="${100 - cx + o}" cy="${cy}" rx="${rx}" ry="${ry}"/>`;

const FRONT = [
  pair('trapezes', 40, 33, 6, 3),
  pair('deltoides', 29, 42, 7.5, 7),
  pair('pectoraux', 41, 50, 10, 7.5),
  pair('biceps', 24, 60, 5, 11),
  pair('avantbras', 20.5, 86, 4.5, 12),
  '<rect data-m="abdominaux" x="43" y="60" width="14" height="32" rx="5"/>',
  pair('obliques', 36, 76, 4, 11),
  pair('abducteurs', 34.5, 104, 3.5, 6),
  pair('quadriceps', 40.5, 126, 6.5, 20),
  pair('adducteurs', 47, 113, 2.6, 10),
  pair('mollets', 39.5, 166, 4, 11),
].join('');

const BACK = [
  '<polygon data-m="trapezes" points="150,25 165,37 159,58 150,66 141,58 135,37"/>',
  pair('deltoides', 29, 42, 7.5, 7, 100),
  pair('dorsaux', 39, 66, 7.5, 15, 100),
  pair('triceps', 24, 59, 5, 12, 100),
  pair('avantbras', 20.5, 86, 4.5, 12, 100),
  '<rect data-m="lombaires" x="144" y="78" width="12" height="16" rx="4"/>',
  pair('abducteurs', 34, 98, 4, 6, 100),
  pair('fessiers', 42, 105, 8.5, 9, 100),
  pair('ischios', 41, 131, 6.5, 18, 100),
  pair('mollets', 40, 166, 5.5, 12, 100),
].join('');

export function bodyMapSVG(primary = [], secondary = []) {
  const svg = `<svg class="bodymap" viewBox="0 0 200 206" role="img" aria-label="Muscles sollicités">
    ${BASE(0)}${BASE(100)}${FRONT}${BACK}
    <text x="50" y="203" text-anchor="middle">Face</text><text x="150" y="203" text-anchor="middle">Dos</text></svg>`;
  return svg.replace(/data-m="(\w+)"/g, (_, m) => {
    const cls = primary.includes(m) ? 'm primary' : secondary.includes(m) ? 'm secondary' : 'm';
    return `class="${cls}" data-m="${m}"`;
  });
}
