# Déploiement

## GitHub Pages (recommandé)

Le workflow `.github/workflows/pages.yml` :

1. lance les tests (`npm test`) ;
2. publie le contenu du dépôt sur GitHub Pages.

Il se déclenche à chaque push sur `main` (et peut être lancé à la main depuis l'onglet *Actions*).

**À faire une seule fois** : dans le dépôt GitHub, **Settings → Pages → Build and deployment → Source : « GitHub Actions »**.

Après fusion sur `main`, l'adresse est de la forme :

```
https://<utilisateur>.github.io/renforcement_musculaire/
```

Tous les chemins de l'app sont relatifs : elle fonctionne dans ce sous-dossier sans configuration.

> Un dépôt privé ne peut publier sur GitHub Pages qu'avec certains abonnements GitHub. Sinon, rends le dépôt public ou utilise un autre hébergeur statique (Netlify, Cloudflare Pages, Vercel…) en déposant simplement le dossier.

## Mise à jour et cache hors ligne

Le service worker (`sw.js`) sert les fichiers depuis le cache, puis les met à jour en arrière-plan. Une nouvelle version s'affiche donc **à la deuxième ouverture** de l'app.

- Si tu modifies la **liste des fichiers** (ajout ou suppression), mets à jour `FILES` et incrémente `VERSION` (`renfo-v2`, …).
- Pour forcer une mise à jour sur le téléphone : ferme complètement l'app, puis rouvre-la deux fois.

## En local

```bash
npm start   # http://localhost:8080
```

Le service worker ne s'active que sur `http://localhost` ou en HTTPS. Pour tester sur le téléphone en local, utilise l'IP du PC : l'app fonctionne, mais sans mode hors ligne (pas de HTTPS).
