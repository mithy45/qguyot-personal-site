# personal-site

Blog/CV personnel (Astro + GitHub Pages).

## État

Déployé sur <https://mithy45.github.io/qguyot-personal-site/> (GitHub Pages via Actions).

Reste à personnaliser quand tu veux :

- [ ] **`src/pages/about.astro`** — la timeline « Parcours » est un squelette avec des `[…]` : remplace par tes vraies dates, postes et contextes (le reste de la page est rédigé).
- [x] Identité (nom, liens GitHub/LinkedIn), hero, contact, liens vers le repo d'agents, `site`/`base` Astro, et déploiement Pages : faits.

## Commandes

| Commande | Action |
| --- | --- |
| `npm install` | Installe les dépendances |
| `npm run dev` | Lance le serveur de dev sur `localhost:4321` |
| `npm run build` | Build de prod dans `./dist/` |
| `npm run preview` | Preview du build localement |

## Structure

- `src/content/patterns/*.md` — les 6 case studies (patterns), rendues sur `/patterns` et `/patterns/[slug]`
- `src/content/posts/*.md` — articles de blog, rendus sur `/blog` et `/blog/[slug]`
- `src/layouts/BaseLayout.astro` — layout commun (header, footer, styles)
- `.github/workflows/deploy.yml` — build + déploiement GitHub Pages à chaque push sur `main`
