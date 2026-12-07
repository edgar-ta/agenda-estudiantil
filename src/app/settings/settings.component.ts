import { Component, OnDestroy } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { AngularFireAuth } from 'angularfire2/auth';
import { SettingsService } from '../services/settings.service';
import { MessagingService, PushState } from '../services/messaging.service';
import { CLASS_LEAD_OPTIONS, IReminderSettings } from '../structures/settings';

const PUSH_TEXT: { [state: string]: string } = {
    on: 'Los recordatorios están activados en este dispositivo.',
    off: 'Los recordatorios están desactivados en este dispositivo.',
    busy: 'Procesando…',
    blocked: 'Las notificaciones están bloqueadas: permítelas en la configuración del sitio del navegador.',
    unsupported: 'Este navegador no admite notificaciones. En iPhone, agrega primero la app a la pantalla de inicio.',
    misconfigured: 'Falta configurar la clave VAPID de Firebase Cloud Messaging.'
};

@Component({
    selector: 'app-settings',
    templateUrl: 'settings.component.html'
})
export class SettingsComponent implements OnDestroy {

    classOptions = CLASS_LEAD_OPTIONS;
    settings$: Observable<IReminderSettings>;
    pushState$: Observable<PushState>;
    uid$: Observable<string | null>;
    saved = false;
    private savedTimer: any;

    constructor(private settings: SettingsService, messaging: MessagingService, afAuth: AngularFireAuth) {
        this.settings$ = settings.settings$;
        this.pushState$ = messaging.state$;
        this.uid$ = afAuth.authState.pipe(map(user => user ? user.uid : null));
    }

    ngOnDestroy(): void {
        clearTimeout(this.savedTimer);
    }

    pushText(state: PushState | null): string {
        return PUSH_TEXT[state || 'unsupported'];
    }

    save(current: IReminderSettings, changes: Partial<IReminderSettings>): void {
        this.settings.save({ ...current, ...changes });
        this.saved = true;
        clearTimeout(this.savedTimer);
        this.savedTimer = setTimeout(() => this.saved = false, 2500);
    }
}
