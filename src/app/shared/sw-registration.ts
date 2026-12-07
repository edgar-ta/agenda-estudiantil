import { environment } from '../../environments/environment';

/** Versión del SDK compat de Firebase que se carga desde la CDN (página y service worker). */
export const FIREBASE_COMPAT_VERSION = '10.14.1';

let registration: Promise<ServiceWorkerRegistration | null> | null = null;

/**
 * Registra el service worker combinado (Angular + FCM) una sola vez.
 * La configuración de Firebase viaja en la URL del script para no duplicarla en sw.js.
 */
export function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
    if (!registration) {
        if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
            registration = Promise.resolve(null);
        } else {
            const { apiKey, authDomain, projectId, messagingSenderId, appId } = environment.firebase;
            const params: { [key: string]: string } = { apiKey, authDomain, projectId, messagingSenderId, appId, v: FIREBASE_COMPAT_VERSION };
            const query = Object.keys(params).map(k => `${k}=${encodeURIComponent(params[k])}`).join('&');
            registration = navigator.serviceWorker
                .register(`/sw.js?${query}`, { updateViaCache: 'none' } as RegistrationOptions)
                .catch(error => {
                    console.error('No se pudo registrar el service worker.', error);
                    return null;
                });
        }
    }
    return registration;
}
