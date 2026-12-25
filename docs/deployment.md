# Deployment

Live site: https://azzy-techno.github.io/Fast-3d/ (the 2D website) with the 3D tour at https://azzy-techno.github.io/Fast-3d/3d/

GitHub Pages is configured with **GitHub Actions** as the source. `.github/workflows/deploy-pages.yml`
runs on every push to `main` (and on manual dispatch): it installs the locked dependencies, runs
`npm run site` with `BASE_PATH=/<repository name>/` and publishes `_site/` (the website from `web/`, plus the tour in
`3d/`). Addresses of the tour from before it moved (`/#electrical`, `/?view=list`) are forwarded by the home page.

- Settings: https://github.com/azzy-techno/Fast-3d/settings/pages
- Workflow: https://github.com/azzy-techno/Fast-3d/actions/workflows/deploy-pages.yml

All asset URLs go through Vite's base path, so the same build works under a project path or, built
without `BASE_PATH`, at a domain root. The tour makes no external requests. The website loads Google Analytics and posts its contact form to the CRM, as
fast-arabia.com does; after sending, the CRM returns the visitor to fast-arabia.com. Search engines are pointed at
fast-arabia.com as the original address of every page.

The baked 3D assets in `public/` are committed, so the workflow does not need Blender. Re-bake locally
(see the README) only when a scene script changes.

## Before publishing

```powershell
$env:BASE_PATH='/Fast-3d/'; npm run site
node tools/links.mjs
node tools/serve.mjs                       # then, in another terminal:
npm test
$env:BASE='http://127.0.0.1:4173/Fast-3d'; $env:OUT='../_site'; npm test --prefix web
```

`tools/serve.mjs` gzips the same file types GitHub Pages does (including `.glb`), so transfer sizes
measured locally match the published site closely.
