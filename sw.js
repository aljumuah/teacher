/* يحفظ صفحة الموقع والخطوط وصفحات المصحف في الجوال ليفتح بدون إنترنت.
   لا يحفظ بيانات الطلاب، ولا يتدخل في الإرسال إلى الخادم. */
const SHELL = 'tq-shell-8ff88cd2', EXT = 'tq-ext-1';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
const OLD = ['tq-shell-c4b0fc11', 'tq-shell-cbd8ef39'];   // نسختان بلا تحديث تلقائي: تُعاد صفحتهما مرة واحدة
const H2C = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
const HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdnjs.cloudflare.com', 'files.quran.app', 'android.quran.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
  caches.open(EXT).then(c => c.add(H2C)).catch(() => { });   // أداة «صورة للقروب»
});
self.addEventListener('activate', e => {
  let first = false;
  e.waitUntil(caches.keys().then(ks => { first = ks.some(k => OLD.includes(k)); return ks; }).then(ks => Promise.all(ks.filter(k => k.startsWith('tq-') && k !== SHELL && k !== EXT).map(k => caches.delete(k)))).then(() => self.clients.claim())
    .then(() => { if (first) self.clients.matchAll({ type: 'window' }).then(cs => cs.forEach(w => w.navigate(w.url).catch(() => { }))); }));   // بلا انتظار: الانتظار هنا يجمّد الصفحة
});
/* مواقع أخرى على نفس العنوان قد تمسح المحفوظ: عند كل فتح بالإنترنت يُكمَل الناقص */
async function heal(c) {
  for (const u of FILES) if (!(await c.match(u))) await c.add(new Request(u, { cache: 'reload' })).catch(() => { });
  const x = await caches.open(EXT); if (!(await x.match(H2C))) await x.add(H2C).catch(() => { });
}
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.origin === location.origin) {   // من الجوال فورًا، وتتحدّث من الشبكة في الخلفية
    if (!url.href.startsWith(self.registration.scope)) return;
    const key = req.mode === 'navigate' ? './index.html' : req;
    e.respondWith(caches.open(SHELL).then(async c => {
      const hit = await c.match(key, { ignoreSearch: true });
      const net = fetch(req.mode === 'navigate' ? new Request(req.url, { cache: 'no-cache' }) : req, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(key, r.clone()); return r; }).catch(() => null);
      if (req.mode === 'navigate') e.waitUntil(net.then(r => r && r.ok && heal(c)));
      if (hit) { e.waitUntil(net); return hit; }
      return (await net) || new Response('غير متصل', { status: 503 });
    }));
  } else if (HOSTS.includes(url.host)) {
    e.respondWith(caches.open(EXT).then(async c => {
      const hit = await c.match(req, { ignoreVary: true });
      if (hit) return hit;
      try { const r = await fetch(req); if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; } catch (x) { return Response.error(); }
    }));
  }
});
