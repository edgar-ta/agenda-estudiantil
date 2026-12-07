let registration: Promise<ServiceWorkerRegistration | null> | null = null;

/**
 * Registra el service worker combinado (Angular + FCM) una sola vez.
 * Se usa desde main.ts y desde el servicio de mensajería.
 */
export function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
    if (!registration) {
        if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
            registration = Promise.resolve(null);
        } else {
            registration = navigator.serviceWorker
                .register('/sw.js', { updateViaCache: 'none' } as RegistrationOptions)
                .catch(error => {
                    console.error('No se pudo registrar el service worker.', error);
                    return null;
                });
        }
    }
    return registration;
}
