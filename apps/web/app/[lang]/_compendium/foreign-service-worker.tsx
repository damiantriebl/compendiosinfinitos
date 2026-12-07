"use client";

import { useEffect } from "react";

/** Marca de la recarga, para no entrar en un bucle si el service worker no se deja borrar. */
const RELOADED = "ci-sw-cleanup-reloaded";

/**
 * Compendios no usa service workers. Si encuentra uno en el origen, es de otra app que corrió en el mismo puerto (en
 * `localhost:3000`, por ejemplo una PWA levantada con `next start`) y hay que sacarlo: suele cachear `/_next/static`
 * con cache-first, y como Turbopack en dev reusa las mismas URLs con contenido nuevo, el navegador mezcla el HTML
 * actual con CSS y JS de otra versión (la página se ve con «el diseño viejo»).
 *
 * Lo desregistra, borra Cache Storage y, si la página ya estaba controlada por él, recarga una vez para que todo
 * vuelva a pedirse a la red.
 */
export function ForeignServiceWorkerCleanup() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const controlled = navigator.serviceWorker.controller !== null;
    void (async () => {
      const registrations = await navigator.serviceWorker.getRegistrations();
      if (registrations.length === 0 && !controlled) {
        sessionStorage.removeItem(RELOADED);
        return;
      }
      await Promise.all(registrations.map((r) => r.unregister()));
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if (controlled && !sessionStorage.getItem(RELOADED)) {
        sessionStorage.setItem(RELOADED, "1");
        location.reload();
      }
    })();
  }, []);
  return null;
}
