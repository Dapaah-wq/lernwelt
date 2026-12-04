// Offline-Unterstützung: immer zuerst das Netz, sonst die gespeicherte Kopie.
const CACHE = 'lernwelt-v5';
const V = '20261204a';
const FILES = ['./', 'index.html', 'style.css?v=' + V, 'data.js?v=' + V, 'laura-texte.js?v=' + V, 'app.js?v=' + V, 'manifest.webmanifest', 'icon.svg', 'icon-512.png'];
// Laura-Aufnahmen gleich mit speichern, damit sie offline da sind:
// Online-Ordner (laura-packs.json, laura-pack-N.bin) oder Mac-Ordner audio/laura/
const cacheLaura = (c) => fetch('laura-packs.json').then((r) => (r.ok ? r.json() : Promise.reject()))
  .then((p) => c.addAll(['laura-manifest.json', 'laura-packs.json', ...p.packs.map((f) => 'laura-' + f)]))
  .catch(() => fetch('audio/laura/manifest.json').then((r) => r.json())
    .then((m) => c.addAll(['audio/laura/manifest.json', ...new Set(Object.values(m))].map((f) => 'audio/laura/' + f))).catch(() => {}));
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES).then(() => cacheLaura(c))).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  // immer beim Server nachfragen (no-cache), damit Änderungen sofort ankommen
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request)));
});
