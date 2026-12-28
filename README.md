# Picnook

Fix images without uploading them. Compress, convert, resize, and clean pictures, or make website icons, for one file or a whole folder. Everything happens in your browser, on your device.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-dark.png">
  <img src="docs/screenshot-light.png" alt="Picnook compressing four images, with a before-and-after divider over a colour test image and the total saved beside it." width="1280">
</picture>

**Live site:** <https://rezalabs.github.io/picnook/>

## What it does

| Tool | What it is for |
| --- | --- |
| **Compress** | A quality you set, or a file size you name. PNG palettes are reduced, SVG is minified, and a file is never made larger in its own format. |
| **Convert** | JPEG, PNG, WebP, and AVIF where the browser can write it, from anything the browser can open. |
| **Resize** | Exact pixels, a percentage, a maximum, or ready-made social sizes, with a crop you can drag. Turns and mirrors too. |
| **Clean** | Lists the location, device, names, and dates inside a file, then removes them without touching the picture. |
| **Icons** | `favicon.ico`, five PNG icons, a web manifest, and the HTML to paste, in one ZIP. |
| **Compare** | Drawings or photos side by side, with names hidden and shuffled if wanted. Pick one and carry it on. |

Every tool except Icons works on all open images at once. Images can be chosen, dropped anywhere, dropped as a folder, or pasted (SVG code included), and a result can go straight on to the next tool.

## How it works

Pictures are decoded and encoded by the browser in a Web Worker: `createImageBitmap`, `OffscreenCanvas`, and `convertToBlob`. There is no image library and no server. Picnook adds what browsers lack: a palette PNG encoder, a ZIP writer, and readers for JPEG, PNG, and WebP metadata.

- **Formats depend on the browser.** Each one is asked what it can write, and the rest is switched off with a reason. Few can write AVIF, and only Safari opens HEIC among common browsers.
- **Cleaning does not re-encode** JPEG, PNG, or WebP. Metadata segments are left out and the compressed picture is copied byte for byte. The colour profile and orientation stay, since the picture needs them. Other formats are redrawn as PNG.
- **Animations** keep their first frame only, and the tool says so.

## Requirements

- Node.js 24 or later. The release is built and tested on Node 26 LTS; 24 is the supported floor.
- A browser with `OffscreenCanvas`, Web Workers, and `createImageBitmap`. `OffscreenCanvas` has been widely available since March 2023, and where a browser lacks an encoder for the format you asked for, the tool says so instead of writing a file in another format.

## Getting started

```bash
git clone https://github.com/rezalabs/picnook.git
cd picnook
npm ci
npm run dev
```

Open [http://localhost:19317](http://localhost:19317).

### Build and preview

```bash
npm run build
npm run start
```

`npm run build` writes a static export to `out/`. `npm run start` serves that directory on port 15485 with `serve`.

## Configuration

The build reads two optional environment variables. Both have defaults that suit local development, and [`.env.example`](./.env.example) lists them for a local file.

| Variable | Default | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_BASE_PATH` | empty | Path prefix for the site and its assets. Set it to `picnook` for the GitHub Pages project site. |
| `NEXT_PUBLIC_SITE_URL` | `https://rezalabs.github.io` | Origin used for canonical URLs, the sitemap, and social metadata. The base path is appended to it. |

```bash
# Build the same artifact GitHub Pages serves
NEXT_PUBLIC_BASE_PATH=picnook npm run build
```

The Docker image takes the same two values as build arguments, which is how a self-hosted instance points its canonical URLs at its own origin:

```bash
docker build --build-arg NEXT_PUBLIC_SITE_URL=https://images.example.com .
```

## Deployment

**GitHub Pages.** `.github/workflows/pages.yml` builds the export with the base path from `actions/configure-pages` and deploys it on every push to `main`. The workflow needs the repository's Pages source set to "GitHub Actions", which is a one-time setting in the repository.

**Docker.** The image builds the export and serves it with nginx, which answers unknown addresses with the site's own 404 page. The image runs as the unprivileged `nginx` user. The Compose service adds a read-only root filesystem, no Linux capabilities, and no privilege escalation.

```bash
docker compose up -d
```

The site is then at [http://localhost:27418](http://localhost:27418). The published address is loopback only, so nothing is exposed to the network; change the `ports` entry in `docker-compose.yml` to publish it elsewhere. `docker compose down` stops the container.

**Any static host.** Copy `out/` to the host. The export is files only, so nginx, Apache, S3, Netlify, and similar platforms serve it as-is. Keep `trailingSlash` in mind: every route is a directory with an `index.html`.

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Development server with Turbopack on port 19317 |
| `npm run build` | Static export into `out/` |
| `npm run start` | Serve `out/` locally on port 15485 |
| `npm run test` | Run the test suite in watch mode |
| `npm run test:run` | Run the test suite once, as CI does |
| `npm run test:ui` | Open the Vitest test runner UI on port 15839 |
| `npm run lint` | Run ESLint |
| `npm run type-check` | Run the TypeScript compiler without emitting |
| `npm run knip` | Report unused files, exports, and dependencies |

## Privacy

Picnook collects nothing: no analytics, no cookies, no account. A content security policy makes the browser refuse background connections to other servers. Three things are stored on the device: a copy of the site for offline use, a light or dark theme if one is chosen, and any tool settings that were changed (never images or file names). The site is served by GitHub Pages, whose infrastructure records requests as any web host does.

## Development Process

This project is built by [RezaLabs](https://rezalabs.com) with heavy assistance from large language models. Architecture, implementation, tests, and documentation are drafted through iterative prompting, and RezaLabs reviews every change before it lands.

- RezaLabs reviews and approves every commit and every release. AI proposes changes, and RezaLabs accepts, rejects, or rewrites them.
- RezaLabs owns every result. A defect is a failure of review, and RezaLabs fixes it as its own.
- The goal is deliberate: to show what AI-assisted engineering produces when it is held to strict standards of correctness, testing, and documentation.

## Contributing

RezaLabs does not accept outside contributions to this project. Pull requests, issues, and discussions are turned off.

Report security vulnerabilities privately as described in [`SECURITY.md`](./SECURITY.md).

## Support

If this project saves you time, you can support its continued development on [Ko-fi](https://ko-fi.com/rezalabs).

## Third-party notices

The built site bundles third-party code and fonts under their own licenses. [THIRD-PARTY-NOTICES.md](./THIRD-PARTY-NOTICES.md) lists them and reproduces the required notices. Release notes live in [CHANGELOG.md](./CHANGELOG.md).

## License

MIT License: see [`LICENSE`](./LICENSE).

Copyright (c) 2026 RezaLabs
