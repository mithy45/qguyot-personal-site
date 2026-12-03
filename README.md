# personal-site

Blog/CV personnel (Astro + GitHub Pages).

## Avant de déployer — TODO

- [ ] Remplacer les `TODO:` dans `src/layouts/BaseLayout.astro` (nom, liens GitHub/LinkedIn)
- [ ] Remplir `src/pages/about.astro` (vraie bio, timeline de postes)
- [ ] Remplir la section hero/contact de `src/pages/index.astro`
- [ ] Mettre à jour les liens `TODO-username` vers le repo `fleet-agents-toolkit` dans `src/content/patterns/*.md`
- [ ] Dans `astro.config.mjs` : renseigner `site` (et `base` si déploiement en project page)
- [ ] GitHub : Settings → Pages → Source = "GitHub Actions" (le workflow `.github/workflows/deploy.yml` s'en occupe ensuite à chaque push sur `main`)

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
