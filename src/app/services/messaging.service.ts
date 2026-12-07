import { Inject, Injectable, NgZone, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { BehaviorSubject, Subject } from 'rxjs';
import { environment } from '../../environments/environment';
import { UserService } from './user.service';
import { FIREBASE_COMPAT_VERSION, registerServiceWorker } from '../shared/sw-registration';

/**
 * unsupported: el navegador no soporta push (p. ej. Safari en iPhone sin instalar la app).
 * misconfigured: falta la clave VAPID en firebase.config.ts.
 * blocked: el usuario negó el permiso.
 */
export type PushState = 'unsupported' | 'misconfigured' | 'blocked' | 'off' | 'busy' | 'on';

export interface PushMessage {
    title: string;
    body: string;
    url: string;
}

const TOKEN_KEY = 'fcm.token';

/**
 * Firebase Cloud Messaging en la página. Se usa el SDK compat v10 desde la CDN porque
 * el registro de tokens de Firebase 5 (el que usa angularfire2) ya no funciona.
 */
@Injectable()
export class MessagingService {

    readonly state$ = new BehaviorSubject<PushState>('unsupported');
    readonly messages$ = new Subject<PushMessage>();

    private isBrowser: boolean;
    private sdk: Promise<any> | null = null;

    constructor(@Inject(PLATFORM_ID) platformId: Object,
                private users: UserService,
                private zone: NgZone) {
        this.isBrowser = isPlatformBrowser(platformId);
        this.state$.next(this.initialState());
    }

    /** Tras iniciar sesión: si ya había permiso, refresca el token (FCM puede rotarlo). */
    sync(uid: string): void {
        if (this.state$.value === 'on' || (this.state$.value === 'off' && Notification.permission === 'granted')) {
            this.subscribe(uid).catch(error => console.warn('No se pudo actualizar el token de FCM.', error));
        }
    }

    async enable(uid: string): Promise<void> {
        this.state$.next('busy');
        try {
            const permission = await Notification.requestPermission();
            if (permission !== 'granted') {
                this.state$.next(permission === 'denied' ? 'blocked' : 'off');
                return;
            }
            await this.subscribe(uid);
        } catch (error) {
            console.error('No se pudieron activar las notificaciones.', error);
            this.state$.next('off');
            throw error;
        }
    }

    /** Invalida el token y lo quita del perfil (al desactivar o al cerrar sesión). */
    async disable(uid: string): Promise<void> {
        const token = this.isBrowser ? localStorage.getItem(TOKEN_KEY) : null;
        if (!token) { return; }
        this.state$.next('busy');
        const work = Promise.all([
            this.load().then(messaging => messaging.deleteToken()).catch(() => null),
            this.users.removeToken(uid, token).catch(() => null)
        ]);
        // Sin conexión estas promesas no terminan: no bloquear el cierre de sesión.
        await Promise.race([work, new Promise(resolve => setTimeout(resolve, 4000))]);
        localStorage.removeItem(TOKEN_KEY);
        this.state$.next(this.initialState());
    }

    private async subscribe(uid: string): Promise<void> {
        const messaging = await this.load();
        const serviceWorkerRegistration = await registerServiceWorker();
        if (!serviceWorkerRegistration) { throw new Error('Service worker no disponible.'); }

        const token: string = await messaging.getToken({ vapidKey: environment.vapidKey, serviceWorkerRegistration });
        const previous = localStorage.getItem(TOKEN_KEY);
        if (previous && previous !== token) {
            this.users.removeToken(uid, previous).catch(() => null);
        }
        // Sin await: con persistencia offline se confirma al volver la conexión.
        this.users.addToken(uid, token).catch(error => console.error('No se pudo guardar el token.', error));
        localStorage.setItem(TOKEN_KEY, token);
        this.state$.next('on');
    }

    private load(): Promise<any> {
        if (!this.sdk) {
            const base = `https://www.gstatic.com/firebasejs/${FIREBASE_COMPAT_VERSION}`;
            this.sdk = loadScript(`${base}/firebase-app-compat.js`)
                .then(() => loadScript(`${base}/firebase-messaging-compat.js`))
                .then(() => {
                    const fb = (window as any).firebase;
                    const app = fb.apps.length ? fb.app() : fb.initializeApp(environment.firebase);
                    const messaging = fb.messaging(app);
                    // Con la app en primer plano no se muestra notificación del sistema: se avisa en la UI.
                    messaging.onMessage((payload: any) => {
                        const data = payload.data || {};
                        this.zone.run(() => this.messages$.next({
                            title: data.title || 'Agenda Estudiantil',
                            body: data.body || '',
                            url: data.url || '/'
                        }));
                    });
                    return messaging;
                });
            this.sdk.catch(() => this.sdk = null);
        }
        return this.sdk;
    }

    private initialState(): PushState {
        if (!this.isBrowser) { return 'unsupported'; }
        const supported = 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
        if (!supported) { return 'unsupported'; }
        if (!environment.vapidKey || environment.vapidKey.indexOf('REEMPLAZAR') === 0) { return 'misconfigured'; }
        if (Notification.permission === 'denied') { return 'blocked'; }
        return Notification.permission === 'granted' && localStorage.getItem(TOKEN_KEY) ? 'on' : 'off';
    }
}

function loadScript(src: string): Promise<void> {
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error(`No se pudo cargar ${src}`));
        document.head.appendChild(script);
    });
}
