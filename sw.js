// Optional: put beside ATTCC's page on its site (https, or localhost), and the page opens without a connection too.
// The newest page is asked for each time; the copy kept here is used when there is no answer, or none soon.
const KEEP = 'attcc', WAIT = 2500;
const nameOf = url => { const u = new URL(url); return u.origin + u.pathname.replace(/index\.html?$/, '') };      // (no ?query, which can hold what is yours)
// (kept only if it is the app: not an error, a sign-in page or another page of the site)
const keep = async (url, res) => {
  if (!res.ok || res.redirected || !/text\/html/.test(res.headers.get('content-type'))) return;
  const text = await res.text();
  if (text.includes('<title>ATTCC')) await (await caches.open(KEEP)).put(nameOf(url), new Response(text, {headers: {'content-type': 'text/html; charset=utf-8'}}));
};
const kept = async url => (await caches.open(KEEP)).match(nameOf(url));

// the page that put this here is kept at once, so the very next time can be without a connection
addEventListener('install', e => e.waitUntil((async () => {
  for (const c of await clients.matchAll({includeUncontrolled: true, type: 'window'})) await keep(c.url, await fetch(c.url.split(/[?#]/)[0], {cache: 'no-cache'}));
  await skipWaiting();
})()));
addEventListener('activate', e => e.waitUntil(clients.claim()));
// only opening a page is answered here: everything else goes on as if this weren't there
addEventListener('fetch', e => {
  if (e.request.mode != 'navigate' || e.request.method != 'GET') return;
  const {url} = e.request, net = fetch(e.request);
  e.waitUntil(net.then(r => keep(url, r.clone())).catch(() => {}));
  e.respondWith((async () => {
    const had = await kept(url);
    if (!had) return net;
    return Promise.race([net.then(r => r.status >= 400 ? had : r, () => had), new Promise(ok => setTimeout(ok, WAIT, had))]);
  })());
});
