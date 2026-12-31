// Keeps the game on the phone: it opens at once, plays alone without a line, and shows our own page while the free server gets out of bed.
const V = '%V%';
const FILES = '%FILES%';
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then(async (c) => { await c.add('/'); for (const f of FILES) await c.add(f).catch(() => {}); }).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
async function page(req) {
  const live = fetch(req).then((r) => (r.ok && r.headers.get('x-app') === 'fasoolia' ? r : Promise.reject(r))), slow = new Promise((_, no) => setTimeout(no, 1600)); // the host answers with its own page while it wakes up; ours carries this header
  try { return await Promise.race([live, slow]); } catch { live.catch(() => {}); return (await caches.match('/', { ignoreSearch: true })) ?? live.catch((r) => (r instanceof Response ? r : Response.error())); }
}
self.addEventListener('fetch', (e) => { const url = new URL(e.request.url); if (e.request.method !== 'GET' || url.origin !== location.origin) return; if (e.request.mode === 'navigate') e.respondWith(page(e.request)); else if (url.pathname.startsWith('/a/')) e.respondWith(caches.match(e.request).then((r) => r ?? fetch(e.request))); });
