/* Service Worker — фоновый помощник браузера: хранит файлы игры на устройстве, чтобы она работала без интернета.
   Сборка (tools/build.py) подставляет версию и список файлов. Новая версия = новый sw.js → браузер его скачивает,
   игра показывает «Есть новая версия», и по нажатию «Atualizar» новая версия включается (сообщение 'skip').

   Кеши (хранилища файлов):
   - papagaio-core-<версия> — игра, шрифты, значки; при новой версии старый удаляется;
   - papagaio-audio-v2 — звуковые пакеты (аудиоспрайт: много mp3 подряд в одном файле); имя файла = отпечаток содержимого,
     поэтому пакет не меняется и хранится между версиями; пакеты, которых больше нет в игре, удаляются. */
const VERSION = "3e4cc36b23";
const CORE = 'papagaio-core-' + VERSION;
const AUDIO = 'papagaio-audio-v2';
const FILES = ["index.html", "manifest.webmanifest", "fonts/caveat-cyrillic-ext.woff2", "fonts/caveat-cyrillic.woff2", "fonts/caveat-latin-ext.woff2", "fonts/caveat-latin.woff2", "fonts/fonts.css", "fonts/fredoka-latin-ext.woff2", "fonts/fredoka-latin.woff2", "fonts/nunito-cyrillic-ext.woff2", "fonts/nunito-cyrillic.woff2", "fonts/nunito-latin-ext.woff2", "fonts/nunito-latin.woff2", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable.svg", "icons/icon.svg", "icons/maskable-192.png", "icons/maskable-512.png"];
const PACKS = ["2f2755fbbcd1.mp3", "b98cb7090dc8.mp3", "1cd20248e533.mp3", "d0efea60d367.mp3", "2d71b2922d86.mp3", "d7b37df8b9da.mp3", "4aeb987aa925.mp3", "0048ff7e9a19.mp3", "6aa62d0d2d44.mp3", "6719241b7521.mp3", "cecfbadbd656.mp3", "c38992facffc.mp3", "0fd4a3c7046b.mp3", "cabad668a705.mp3"];   // имена звуковых пакетов этой версии

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CORE).then(c => c.addAll(FILES)));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys())
      if ((k.startsWith('papagaio-core-') && k !== CORE) || (k.startsWith('papagaio-audio-') && k !== AUDIO)) await caches.delete(k);
    const a = await caches.open(AUDIO);   // старые пакеты (после пересборки звуков) больше не нужны
    for (const r of await a.keys()) if (!PACKS.includes(new URL(r.url).pathname.split('/').pop())) await a.delete(r);
    await self.clients.claim();
  })());
});

self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const scope = new URL(self.registration.scope);
  if (!url.pathname.startsWith(scope.pathname)) return;
  const rel = url.pathname.slice(scope.pathname.length);

  if (rel.startsWith('audio/')){            // звук: сначала из хранилища, иначе скачать и сохранить
    e.respondWith((async () => {
      const c = await caches.open(AUDIO), hit = await c.match(req, { ignoreSearch:true });
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok) c.put(req, r.clone());
      return r;
    })());
    return;
  }
  // игра, шрифты, значки: из хранилища текущей версии; страница игры — по адресу «/play/» и «/play/index.html»
  const key = (req.mode === 'navigate' || rel === '') ? 'index.html' : rel;
  e.respondWith((async () => {
    const c = await caches.open(CORE), hit = await c.match(key, { ignoreSearch:true });
    if (hit) return hit;
    try { return await fetch(req); }
    catch (err){ const idx = req.mode === 'navigate' && await c.match('index.html'); if (idx) return idx; throw err; }
  })());
});
