/* =====================================================================
   Service worker del control de acceso y de regalos (PWA)
   - Guarda la aplicación para que abra aunque falle internet.
   - Primero intenta la red (para recibir actualizaciones) y, si no hay,
     usa la copia guardada.
   - NUNCA guarda ni responde llamadas a Supabase: los ingresos siempre
     requieren confirmación real del servidor.
   Al publicar cambios en acceso.html o js/acceso.js, sube VERSION.
   ===================================================================== */
const VERSION = 'acceso-v2';
const ARCHIVOS = [
  'acceso.html', 'regalos.html', 'css/acceso.css', 'js/acceso.js', 'js/acceso-logica.js',
  'js/config.js', 'js/invitados.js', 'vendor/supabase.min.js', 'vendor/jsQR.min.js',
  'manifest-acceso.webmanifest', 'manifest-regalos.webmanifest',
  'assets/icons/acceso-192.png', 'assets/icons/acceso-512.png', 'assets/icons/regalos-192.png', 'assets/icons/regalos-512.png',
  'assets/icons/favicon.svg'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('acceso-') && k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;            // Supabase, fuentes, etc.: siempre red
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) { const copia = res.clone(); caches.open(VERSION).then((c) => c.put(req, copia)); }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true })
        .then((r) => r || caches.match(url.pathname.endsWith('regalos.html') ? 'regalos.html' : 'acceso.html')))
  );
});
