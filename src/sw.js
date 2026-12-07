/*
 * Service worker combinado de la app.
 *  1. Angular (ngsw-worker.js): caché de la app para que abra sin conexión.
 *     Solo existe en builds de producción; en `ng serve` se omite.
 *  2. Firebase Cloud Messaging: recordatorios en segundo plano (ver más abajo).
 */
try {
  importScripts('ngsw-worker.js');
} catch (e) {
  console.warn('[sw] ngsw-worker.js no está disponible (¿modo desarrollo?).');
}
