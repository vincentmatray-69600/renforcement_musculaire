# Guide utilisateur

## Installer l'app sur le téléphone

1. Ouvre l'adresse du site (voir [DEPLOIEMENT.md](DEPLOIEMENT.md)).
2. **iPhone (Safari)** : bouton *Partager* → *Sur l'écran d'accueil*.
   **Android (Chrome)** : menu ⋮ → *Installer l'application* (ou *Ajouter à l'écran d'accueil*).
3. L'app s'ouvre alors en plein écran et fonctionne sans connexion.

## Les 5 onglets

| Onglet | Rôle |
|---|---|
| **Accueil** | Prochaine séance du plan, statistiques rapides, séance rapide, exercice du jour, guide |
| **Exercices** | La banque : recherche, filtres (groupe musculaire, matériel, niveau) |
| **Séances** | Tes séances personnalisées et la séance rapide |
| **Plans** | Création et suivi d'un plan sur plusieurs semaines |
| **Suivi** | Historique, graphique des séances par semaine |

Le bouton en haut à droite ouvre les **réglages** : sons, vibrations, annonces vocales, thème clair ou sombre, sauvegarde.

## Fiche exercice

- **Animation** en boucle, avec *Pause* et *Ralenti*. Le côté du corps le plus proche est foncé, l'autre est clair. Les accessoires (haltères, barre, élastique, banc…) sont dessinés en couleur.
- **Recommandation de départ** : séries, répétitions (ou durée) et repos.
- **Carte des muscles** : muscles principaux en orange foncé, secondaires en orange clair.
- **Points clés** et **erreurs fréquentes**.
- **Variantes** : version plus facile ou plus difficile.
- **Ajouter à une séance** : à une séance existante ou à une nouvelle.

## Créer une séance

1. *Séances* → **Nouvelle séance**, ou **Ajouter à une séance** depuis une fiche exercice.
2. Choisis le **format** :
   - **Séries classiques** : toutes les séries d'un exercice, avec le repos entre les séries, puis l'exercice suivant.
   - **Circuit** : une série de chaque exercice à la suite, avec une courte transition, puis on recommence. Tu règles le **nombre de tours** et le **repos entre les tours**.
3. Pour chaque exercice, règle **séries**, **répétitions** (ou **durée** pour les exercices tenus, comme la planche) et **repos** avec les boutons − / +.
4. Réordonne avec ↑ ↓ et retire avec la corbeille.

### Séance rapide (par groupes musculaires)

*Séance rapide* → choisis les groupes musculaires (jambes, dos, bras…), l'objectif, la durée et le format. L'app pioche les exercices adaptés à ton matériel et à ton niveau (ceux du dernier plan créé). La séance est ensuite modifiable comme les autres.

## Créer un plan

*Plans* → remplis le formulaire :

| Choix | Valeurs |
|---|---|
| Objectif | Remise en forme · Prise de muscle · Force · Endurance & tonification |
| Niveau | Débutant · Intermédiaire · Avancé |
| Durée du plan | 1 à 24 semaines |
| Séances par semaine | 1 à 6 (la répartition s'affiche : full body, haut/bas, push/pull/jambes) |
| Durée d'une séance | 30 · 45 · 60 · 75 min |
| Matériel | Poids du corps (toujours inclus), haltères, kettlebell, élastique, barre de traction, salle |

Le plan affiche chaque semaine avec son **rôle** (prise en main, progression, intensification, décharge) et un conseil. Pour chaque séance :

- **Démarrer** lance la séance guidée. Une fois terminée, elle est cochée.
- **Marquer faite** permet de cocher une séance faite sans l'app.
- L'icône de **copie** l'ajoute à *Mes séances* pour la modifier librement.

*Comment ça marche* résume la logique du plan. Le détail est dans [METHODOLOGIE.md](METHODOLOGIE.md).

## Séance guidée

1. **Prépare-toi** : 10 secondes (ou *C'est parti* pour commencer tout de suite).
2. **Exercice** : animation, nombre de répétitions, consigne principale. Note les **répétitions faites** et la **charge** (pré-remplie avec la dernière utilisée), puis *Série terminée*. Pour un exercice en durée, le minuteur démarre seul.
3. **Repos** : compte à rebours avec bips sur les 3 dernières secondes, puis vibration. *+15 s* pour prolonger, *Passer* pour enchaîner. L'exercice suivant est affiché.
4. **Fin** : durée, nombre de séries, tonnage. La séance est enregistrée dans l'historique.

La croix permet de quitter : les séries déjà faites sont enregistrées comme séance *interrompue*.

> Sur iPhone, le son passe par le haut-parleur seulement si le mode silencieux est désactivé. La vibration n'est pas disponible sur iOS.

## Suivi et sauvegarde

- *Suivi* : nombre de séances, de séries, de minutes, graphique des 8 dernières semaines, journal détaillé (répétitions × charge pour chaque série).
- **Réglages → Exporter** télécharge un fichier `.json`. **Importer** le restaure, par exemple sur un nouveau téléphone.
- Les données sont stockées **uniquement dans le navigateur** du téléphone. Effacer les données du navigateur les supprime : exporte régulièrement.
