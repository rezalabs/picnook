# AGENTS.md

Project-specific guidance for Picnook.

- Never run `npm run build` while `npm run dev` is running: both share `.next`, and the dev server breaks with ENOENT errors on `app-build-manifest.json`. Stop the dev server first and confirm port 19317 is free, because ending the npm process can leave Next's `start-server.js` child listening. Deleting a route while the dev server runs likewise leaves a stale `.next/types/app/<route>` file that fails `npm run type-check` until the server stops and `.next` is removed.
- The site is a static export (`output: 'export'`), so server features do not exist: `redirect()` and `permanentRedirect()` run client-side, and `next.config` redirects are unsupported. A route that moves keeps a client-side redirect page with a canonical and `noindex`.
- GitHub Pages serves the site from `https://rezalabs.github.io/picnook/`, so a build for that host needs `NEXT_PUBLIC_BASE_PATH=picnook`. `NEXT_PUBLIC_SITE_URL` defaults to `https://rezalabs.github.io`, and the base path is appended to it for canonical URLs. Both are read in `src/utils/site.ts` and `NEXT_PUBLIC_BASE_PATH` is also read in `next.config.ts`; `.github/workflows/pages.yml` passes the base path and origin from `actions/configure-pages`.
- `npm run build` runs `scripts/build-sw.mjs` after the export. It copies `LICENSE` and `THIRD-PARTY-NOTICES.md` into `out/`, then writes `out/sw.js` with a list of every file, so a file added to `out/` afterwards is not available offline.
- SVG from users or models is untrusted. Show it through an `<img>` only; never insert its markup into the page. `repairSvg` must return a healthy file unchanged.
- Production pages carry a content security policy (`src/app/layout.tsx`) that blocks other origins. Do not add fonts, scripts, or requests from another host; they will fail in production and not in development.
- All encoding goes through `useJobs`, which runs one job at a time and cancels by replacing the worker. Do not post to the worker directly.
- Removing metadata must not re-encode JPEG, PNG, or WebP, and the report must never say "none found" for a format that was not parsed. `src/utils/files.test.ts` holds both.
