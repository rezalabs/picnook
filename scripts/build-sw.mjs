/**
 * Finishes the static export: copies the license and third-party notices into
 * it, then writes out/sw.js listing every file the site needs so it keeps
 * working offline. The cache is named after the content, so a new build
 * replaces the old one completely and the two can never mix.
 */
import { createHash } from 'node:crypto';
import { copyFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const OUT = 'out';
const SKIP = /(^|\/)(sw\.js|og-image\.(png|svg)|robots\.txt|sitemap\.xml|404\/index\.html)$|\.map$/;

for (const file of ['LICENSE', 'THIRD-PARTY-NOTICES.md']) {
    copyFileSync(file, join(OUT, file));
}

const files = readdirSync(OUT, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(OUT, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .filter((file) => !SKIP.test(file))
    .sort();

const hash = createHash('sha256');
for (const file of files) hash.update(file).update(readFileSync(join(OUT, file)));
const version = hash.digest('hex').slice(0, 12);
// Pages are cached under the address people visit: compress/, not compress/index.html.
const urls = files.map((file) => file.replace(/(^|\/)index\.html$/, '$1') || './');

writeFileSync(join(OUT, 'sw.js'), `const CACHE = 'picnook-${version}';
const FILES = ${JSON.stringify(urls)};

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(CACHE)
        .then((cache) => cache.addAll(FILES.map((file) => new Request(new URL(file, self.registration.scope), { cache: 'reload' }))))
        .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
    event.waitUntil(caches.keys()
        .then((keys) => Promise.all(keys.filter((key) => key.startsWith('picnook-') && key !== CACHE).map((key) => caches.delete(key))))
        .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
    const url = new URL(event.request.url);
    if (event.request.method !== 'GET' || url.origin !== location.origin) return;
    const cached = () => caches.match(event.request, { ignoreSearch: true });
    // Files under _next/static never change, so the copy is as good as the original.
    if (url.pathname.includes('/_next/static/')) {
        event.respondWith(cached().then((hit) => hit || fetch(event.request)));
        return;
    }
    // Everything else comes fresh, and from the copy when there is no connection.
    event.respondWith(fetch(event.request).catch(async () => (await cached()) || Response.error()));
});
`);
console.log(`sw.js: ${urls.length} files, version ${version}`);
