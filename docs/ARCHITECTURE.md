# Architecture technique

Site statique en **JavaScript natif** (modules ES), **sans dépendance ni compilation**. Il est servi tel quel (GitHub Pages ou tout serveur statique).

```
index.html               Shell : en-tête, <main>, barre d'onglets
manifest.webmanifest     Manifeste PWA (nom, icônes, mode standalone)
sw.js                    Service worker : cache hors ligne
css/app.css              Styles (jetons de couleur, thème clair/sombre, mobile d'abord)
icons/                   Icônes (SVG + PNG 180/192/512)
js/
  main.js                Routeur (#/...) et toutes les vues
  ui.js                  Utilitaires d'interface : échappement, icônes, toasts, feuilles, steppers
  store.js               État persistant (localStorage), export/import
  anim.js                Moteur d'animation SVG (cinématique directe et inverse)
  bodymap.js             Carte des muscles face/dos
  planner.js             Générateur de plans et de séances rapides
  player.js              Lecteur de séance guidé (minuteur, sons, wake lock)
  data/exercises.js      Banque d'exercices (textes, muscles, matériel, niveaux…)
  data/anims.js          Images-clés des animations
tests/                   Tests unitaires (node --test)
tools/gallery.html       Galerie de vérification des animations (toutes les poses-clés)
tools/gen-catalogue.mjs  Génère docs/EXERCICES.md
```

## Routes

| Hash | Vue |
|---|---|
| `#/` | Accueil |
| `#/exercices`, `#/exercice/<id>` | Banque, fiche |
| `#/seances`, `#/seance/<id>` (`nouvelle`) | Liste, éditeur |
| `#/plans`, `#/plan/nouveau` | Plan actif, formulaire |
| `#/historique` | Suivi |
| `#/guide` | Guide intégré |

## Données (localStorage `rm.state.v1`)

```js
{
  version: 1,
  settings: { sound: true, vibrate: true, voice: false, theme: 'auto' | 'light' | 'dark' },
  profile:  { level: 1, goal: 'remise', equipment: ['pdc', 'halteres'], duration: 45 },
  sessions: [{ id, name, format: 'series' | 'circuit', rounds, restRound,
               items: [{ exId, sets, reps | time, rest }], updatedAt: '2026-01-01T10:00:00.000Z' }],
  plan: { id, createdAt, params: {weeks, perWeek, level, goal, equipment, duration}, splitLabel,
          weeks: [{ index, deload, label, tip, block, sessions: [{ id: 'w1s1', name, focus, format, rounds?, restRound?, items, estMin }] }] } | null,
  planDone: { 'w1s1': '2026-01-01T10:00:00.000Z' },
  history: [{ id, date, name, source: { type: 'plan' | 'custom', sessionId }, complete, durationSec,
              items: [{ exId, sets: [{ reps, load? } | { time }] }] }]
}
```

`store.js` fusionne toujours avec les valeurs par défaut au chargement (`migrate`). Un champ ajouté plus tard n'invalide donc pas les données existantes.

## Moteur d'animation (`js/anim.js`)

Le personnage est un squelette 2D : bassin, tronc, tête, deux bras (bras + avant-bras), deux jambes (cuisse + tibia + pied). Longueurs dans un repère 200×200 : tronc 46, bras 26 + 24, jambe 36 + 36. Les chevilles au sol sont à `y = 176`.

**Convention d'angle** (degrés, absolus) : `0` = vers le bas, `90` = vers l'avant (droite), `180` = vers le haut, `-90` = vers l'arrière. Le personnage regarde à droite (vue de profil).

Une animation :

```js
'push-up': {
  view: 'side',            // 'side' (défaut) ou 'front' (épaules et bassin élargis)
  dur: 1100, hold: 250,    // ms de transition / de pause sur chaque image-clé (défauts)
  noGround: false,         // masque la ligne de sol (exercices suspendus)
  bend: { a1: -1 },        // sens de pliage du coude/genou pour la cinématique inverse
  frames: [                // images-clés jouées en boucle : 0 → 1 → … → 0
    { hip: [98,145], t: 115, h1: [144,176], h2: [140,176], f1: [33,176], f2: [31,176], ft1: 10, ft2: 10 },
    { hip: [103,160], t: 102.7, h1: [144,176], h2: [140,176], f1: [33,176], f2: [31,176], ft1: 10, ft2: 10 },
  ],
  props: [ { type: 'db', at: 'hd1', front: true } ],
}
```

Pour chaque membre (`1` = côté proche, dessiné foncé ; `2` = côté éloigné, dessiné clair), on donne au choix :

- des **angles** `a1: [bras, avant-bras]`, `l1: [cuisse, tibia]` (cinématique directe) ;
- une **cible** `h1: [x, y]` pour la main, `f1: [x, y]` pour la cheville. La **cinématique inverse** à deux segments place alors le coude ou le genou. Elle sert à garder les appuis fixes : pieds au sol pendant un squat, mains sur la barre pendant une traction.

Si deux images-clés consécutives donnent une cible pour un même membre, la cible est interpolée et les appuis restent fixes. Sinon, ce sont les angles qui sont interpolés. `ft1` / `ft2` donnent l'angle du pied, `head` une inclinaison de la tête, `dur` / `hold` peuvent être précisés par image-clé.

**Accessoires** (`props`) : `db` (haltère, `orient: 'v'` pour vertical), `kb` (kettlebell), `plate` (disque de barre vu de profil, `r`), `wheel` (roue abdominale), `pad`, `band` (élastique entre `at` et `to` ou un point fixe), `cable` + `pulley`, `bar2` (barre entre les deux mains), `seg` (segment attaché), et les décors fixes `rect` et `line`. `at` désigne une articulation : `hip`, `neck`, `head`, `hd1`/`hd2` (mains), `hands` (milieu des mains), `el1`, `kn1`, `an1`, `to1` (orteils)… `dx` / `dy` décalent. `front: true` dessine l'accessoire devant le personnage.

Une seule boucle `requestAnimationFrame` anime toutes les vignettes visibles. Un `IntersectionObserver` met en pause celles qui sont hors écran, et les SVG retirés du DOM sont nettoyés. Avec `prefers-reduced-motion`, l'animation passe d'une pose à l'autre sans transition.

## Ajouter un exercice

1. Dans `js/data/anims.js`, ajoute une entrée avec le **même id**. Pars d'une pose de base (`STAND`, `SQUAT_LOW`, `PLANK_HIGH`, `LYING_BENCH`).
2. Ouvre `tools/gallery.html?only=<id>` avec un serveur local (`npm start`) pour vérifier les poses-clés et la boucle.
3. Dans `js/data/exercises.js`, ajoute `ex('<id>', { … })` avec les champs suivants :

| Champ | Description |
|---|---|
| `name`, `desc` | Nom et description courte |
| `group` | Clé de `GROUPS` (filtre de la banque, séance rapide) |
| `pattern` | Schéma moteur utilisé par le générateur de plans (voir METHODOLOGIE.md) |
| `equip` | Alternatives de matériel. `'barre+elastique'` = les deux sont nécessaires |
| `level` | 1 débutant, 2 intermédiaire, 3 avancé |
| `type` | `'reps'` (défaut) ou `'time'` (exercice tenu) |
| `muscles`, `secondary` | Clés de `MUSCLES` (carte des muscles) |
| `cues`, `mistakes` | Points clés (au moins 2) et erreurs fréquentes (au moins 1) |
| `easier`, `harder` | Ids des variantes (le générateur utilise `harder` pour progresser) |
| `defaults` | `{ sets, reps \| time, rest }` à l'ajout dans une séance |

4. Lance `npm test` (cohérence des données, animations dans le cadre) et `npm run catalogue`.
5. Incrémente `VERSION` dans `sw.js` si tu ajoutes un **nouveau fichier**.

## Tests

`npm test` lance `node --test` sur :

- `tests/exercises.test.mjs` : ids uniques, références valides (muscles, matériel, variantes), animation présente, articulations dans le cadre et sans NaN sur toute la boucle.
- `tests/planner.test.mjs` : générateur (toutes les combinaisons), décharge, progression, circuits, séance rapide, enchaînement des étapes du lecteur.

## Compatibilité

Navigateurs mobiles récents : Safari iOS 15+, Chrome Android. Les fonctions optionnelles (Wake Lock, vibration, synthèse vocale) sont détectées et ignorées si elles sont absentes.
