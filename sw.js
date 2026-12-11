/* CAM-CACHE-01 — actualización automática controlada.
   No elimina localStorage ni IndexedDB; solo administra Cache Storage. */
const CACHE_NAME = "tecchnex-cam-inspecciones-v25-lab-v1-16-12-photo-identity-canonical-v2";
const ARCHIVOS_BASE = [
  "./",
  "./index.html",
  "./manifest.json",
  "./tecchnex-banner-compacto.jpg",
  "./adapters/contrato-adaptador.js",
  "./tecchnex-inspecciones-config.js",
  "./tecchnex-inspecciones-license-gate.js",
  "./cam-inspecciones-export-adapter-v1.js",
  "./cam-inspecciones-export-audit-ui-v1.js",
  "./cam-inspecciones-sync-recovery-adapter-v1.js?v=5",
  "./cam-inspecciones-sync-client-v1.js?v=1.38",
  "./cam-inspecciones-sync-package-v1-8.js",
  "./cam-inspecciones-sync-package-ui-v1-8.js?v=1.12"
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // La instalación no falla si un recurso opcional no está disponible.
    await Promise.all(ARCHIVOS_BASE.map(async ruta => {
      try {
        const respuesta = await fetch(ruta, { cache: "reload" });
        if (respuesta.ok) await cache.put(ruta, respuesta);
      } catch (error) {
        // Se recuperará por red cuando el recurso esté disponible.
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const nombres = await caches.keys();
    await Promise.all(nombres
      .filter(nombre => (nombre.startsWith("inspecciones-seguridad-") || nombre.startsWith("tecchnex-cam-inspecciones-v25-lab-")) && nombre !== CACHE_NAME)
      .map(nombre => caches.delete(nombre)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const solicitud = event.request;
  const url = new URL(solicitud.url);
  if (solicitud.method !== "GET" || url.origin !== self.location.origin) return;

  // HTML/navegación: red primero para evitar servir una versión antigua.
  if (solicitud.mode === "navigate" || url.pathname.endsWith(".html") || url.pathname.endsWith("/")) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const respuesta = await fetch(solicitud, { cache: "no-store" });
        if (respuesta && respuesta.ok) await cache.put(solicitud, respuesta.clone());
        return respuesta;
      } catch (error) {
        return (await cache.match(solicitud)) || (await cache.match("./index.html")) || Response.error();
      }
    })());
    return;
  }

  // Recursos estáticos: red primero para evitar ejecutar JavaScript obsoleto.
  // Si no hay conexión, se utiliza la última copia válida de Cache Storage.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const respuesta = await fetch(solicitud, { cache: "no-store" });
      if (respuesta && respuesta.ok) {
        await cache.put(solicitud, respuesta.clone());
        return respuesta;
      }
      const guardada = await cache.match(solicitud);
      return guardada || respuesta || Response.error();
    } catch (error) {
      return (await cache.match(solicitud)) || Response.error();
    }
  })());
});
