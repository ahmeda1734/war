// Keeps the page on the phone, so somebody who comes back sees our own «waking up» screen at once while the
// free server gets out of bed, and not the host's. Only the page is kept here; the game itself is live.
// The server fills in %V% (a hash of all files) and %FILES%.
const V = '%V%';
const FILES = %FILES%;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(['/', ...FILES])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

async function page(req) {
  // the host answers with its own page while it wakes up; ours carries this header
  const live = fetch(req).then(r => (r.ok && r.headers.get('x-app') === 'mafia-almahalla' ? r : Promise.reject(r)));
  const slow = new Promise((_, no) => setTimeout(no, 1600));
  try {
    return await Promise.race([live, slow]);
  } catch {
    live.catch(() => {});
    return (await caches.match('/')) ?? live.catch(r => (r instanceof Response ? r : Response.error()));
  }
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (e.request.mode === 'navigate') e.respondWith(page(e.request));
  else if (url.pathname.startsWith('/a/')) e.respondWith(caches.match(e.request).then(r => r ?? fetch(e.request)));
});
