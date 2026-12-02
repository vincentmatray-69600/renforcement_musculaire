# Renfo — musculation & renforcement musculaire

Application web mobile (PWA) pour s'entraîner en musculation et en renforcement musculaire :

- **Banque de 76 exercices** illustrés par une **animation** (personnage animé en SVG), une **carte des muscles** sollicités, les points clés, les erreurs fréquentes et des variantes plus faciles ou plus difficiles.
- **Séances sur mesure** : choix des exercices (ou des groupes musculaires avec la « séance rapide »), du nombre de **séries**, de **répétitions** (ou de durée), du **temps de repos**, en séries classiques ou en **circuit**.
- **Plans d'entraînement** : tu choisis le nombre de **semaines** (1 à 24), de **séances par semaine** (1 à 6), l'objectif, le niveau, la durée des séances et ton matériel. L'app construit des séances cohérentes et une **progression** par cycles de 4 semaines (avec semaine de décharge).
- **Mode séance guidé** : animation de l'exercice, minuteur de repos, bips, vibration, annonces vocales en option, écran maintenu allumé.
- **Suivi** : historique des séances, répétitions et charges, graphique hebdomadaire, export / import des données.
- Fonctionne **hors connexion**, s'installe sur l'écran d'accueil, aucune inscription : les données restent sur le téléphone.

<p align="center">
  <img src="docs/img/accueil.png" width="200" alt="Accueil">
  <img src="docs/img/exercices.png" width="200" alt="Banque d'exercices">
  <img src="docs/img/fiche.png" width="200" alt="Fiche exercice">
  <img src="docs/img/seance.png" width="200" alt="Séance guidée">
</p>

## Démarrer

L'application est un site statique, sans étape de compilation.

```bash
npm start            # serveur local sur http://localhost:8080 (python3 requis)
npm test             # tests unitaires (Node 18+)
npm run catalogue    # régénère docs/EXERCICES.md
```

Ouvre ensuite `http://localhost:8080` dans le navigateur, ou depuis ton téléphone sur le même réseau (`http://<ip-de-ton-pc>:8080`).

## Mise en ligne (GitHub Pages)

Le workflow `.github/workflows/pages.yml` lance les tests puis publie le site. Il suffit d'activer Pages une fois : **Settings → Pages → Source : GitHub Actions**. Détails dans [docs/DEPLOIEMENT.md](docs/DEPLOIEMENT.md).

## Documentation

| Document | Contenu |
|---|---|
| [docs/GUIDE-UTILISATEUR.md](docs/GUIDE-UTILISATEUR.md) | Utiliser l'app : exercices, séances, plans, séance guidée, suivi, installation |
| [docs/METHODOLOGIE.md](docs/METHODOLOGIE.md) | Comment les plans sont construits : répartition, choix des exercices, progression, décharge |
| [docs/EXERCICES.md](docs/EXERCICES.md) | Catalogue complet des exercices (généré) |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Organisation du code, format des données et des animations, ajouter un exercice |
| [docs/DEPLOIEMENT.md](docs/DEPLOIEMENT.md) | Hébergement, mise à jour du cache hors ligne |

## Avertissement

Les contenus sont fournis à titre informatif et ne remplacent pas l'avis d'un professionnel de santé ou d'un coach. En cas de douleur, de blessure ou de problème de santé, consulte avant de t'entraîner.
