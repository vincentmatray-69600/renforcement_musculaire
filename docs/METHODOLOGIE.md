# Méthodologie des plans d'entraînement

Le générateur se trouve dans `js/planner.js`. Il applique des principes classiques d'entraînement en force et en renforcement musculaire : mouvements fondamentaux, surcharge progressive, cycles avec décharge.

## 1. Répartition selon le nombre de séances

| Séances / semaine | Répartition | Pourquoi |
|---|---|---|
| 1 | Full body | Chaque muscle travaillé au moins une fois |
| 2 | Full body A / B | Chaque muscle 2 fois par semaine, avec des exercices différents |
| 3 | Full body A / B / C | Fréquence élevée, idéale pour débuter et progresser vite |
| 4 | Haut / Bas × 2 | Plus de volume par groupe, 48 h de récupération entre deux séances du même groupe |
| 5 | Push / Pull / Jambes + Haut / Bas | Fréquence ≈ 2 par groupe avec 5 séances |
| 6 | Push / Pull / Jambes × 2 | Volume maximal, pour les pratiquants réguliers |

## 2. Composition d'une séance

Chaque modèle de séance est une liste de **créneaux**. Chaque créneau correspond à un **schéma moteur** :

| Schéma | Exemples |
|---|---|
| `squat` | Squat, goblet squat, presse à cuisses |
| `hinge` (charnière de hanche) | Soulevé de terre, roumain, swing |
| `lunge` (unilatéral) | Fentes, squat bulgare, step-up |
| `glute` | Hip thrust, pont fessier, abduction |
| `push_h` / `push_v` | Pompes, développé couché / développé militaire, pike push-up |
| `pull_h` / `pull_v` | Rowings / tractions, tirage vertical, pull-over |
| `shoulder_iso`, `rear_delt` | Élévations latérales / face pull, écartés élastique |
| `biceps`, `triceps`, `calf`, `leg_iso` | Isolation |
| `core`, `cardio` | Gainage, abdos / burpees, jumping jacks… |

Ordre : les **gros mouvements polyarticulaires d'abord**, quand on est frais, puis l'isolation et le gainage.

Le **nombre de créneaux** dépend de la durée choisie : 30 min → 4 exercices, 45 → 5, 60 → 6, 75 → 7. L'objectif *Remise en forme* ajoute un **finisher cardio** dès 45 min. L'objectif *Endurance* transforme la séance en **circuit** et y insère un exercice cardio.

### Choix des exercices

Pour chaque créneau, les candidats sont les exercices :

1. du bon schéma moteur,
2. réalisables avec le **matériel déclaré** (certains demandent une combinaison, par exemple barre de traction + élastique),
3. de **niveau ≤ au tien**. S'il n'y en a aucun, on accepte le niveau juste au-dessus.

Ils sont triés par proximité de niveau, puis par type de matériel. Pour la force et la prise de muscle, on préfère le matériel qu'on peut **charger** (barre, haltères). Pour l'endurance, on préfère le poids du corps et la kettlebell.

Quand un même schéma revient plusieurs fois dans la semaine, l'app prend le **candidat suivant**, pour varier les exercices d'une séance à l'autre. Les séances sont **identiques d'une semaine à l'autre** dans un cycle : c'est ce qui permet de mesurer ses progrès.

Si le matériel est trop limité pour remplir une séance (par exemple un jour « Pull » au poids du corps seul), des schémas proches la complètent jusqu'à 4 exercices au minimum.

## 3. Paramètres selon l'objectif

| Objectif | Reps (exercices principaux) | Reps (accessoires) | Séries | Repos | Durée (exercices tenus) |
|---|---|---|---|---|---|
| Remise en forme | 10–15 | 12–15 | 3 | 60 s | 30 s |
| Prise de muscle | 8–12 | 10–15 | 3 | 90 s | 40 s |
| Force | 4–6 | 8–12 | 4 | 150 s | 30 s |
| Endurance (circuit) | 12–20 | 15–20 | 3 tours | 20 s de transition, 90 s entre tours | 40 s |

Ajustements :

- **Débutant** : une série de moins (minimum 2).
- **Accessoires** : 3 séries au maximum, repos réduit d'environ un tiers.
- **Force** : un exercice qu'on ne peut pas charger (pompes, tractions…) passe en 6–10 répétitions, car des séries de 4 n'auraient pas de sens.

## 4. Progression : cycles de 4 semaines

| Semaine du cycle | Nom | Répétitions | Séries | Effort visé |
|---|---|---|---|---|
| 1 | Prise en main | bas de la fourchette | base | ~3 reps en réserve |
| 2 | Progression | milieu de la fourchette | base | ~2 reps en réserve |
| 3 | Intensification | haut de la fourchette | +1 | 1–2 reps en réserve |
| 4 | Décharge | bas de la fourchette | −1 | facile |

- La décharge n'est appliquée que si le plan dure **au moins 4 semaines**.
- Les durées des exercices tenus augmentent de 5 s par semaine, et baissent de 10 s en décharge.
- **D'un cycle à l'autre** :
  - exercices chargés : on revient au bas de la fourchette avec **+2,5 à 5 % de charge** (double progression) ;
  - exercices au poids du corps : l'app passe automatiquement à la **variante plus difficile** (`harder`) si elle est réalisable avec ton matériel et ton niveau (+1 au maximum). Par exemple : pompes inclinées → pompes → pompes déclinées.

## 5. Estimation de la durée

Durée = 5 min d'échauffement + Σ séries × (travail + repos) + 30 s de mise en place par exercice. Le travail compte 3,5 s par répétition. Pour un circuit : tours × (Σ travail + transitions) + repos entre les tours.

## 6. Séance rapide

Les exercices sont pris tour à tour dans chaque groupe musculaire choisi, en commençant par les polyarticulaires. Les paramètres sont ceux de la semaine « Progression » de l'objectif choisi.

## 7. Tests

`tests/planner.test.mjs` vérifie toutes les combinaisons (objectifs × 1–6 séances × niveaux × jeux de matériel × durées) : nombre de séances, au moins 3 exercices, pas de doublon, matériel disponible, présence et volume réduit de la décharge, progression des répétitions, passage aux variantes, format circuit.
