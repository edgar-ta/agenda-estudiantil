import { Component, Input } from '@angular/core';
import { MessagingService, PushState } from '../services/messaging.service';

const HINTS: { [state: string]: string } = {
    unsupported: 'Este navegador no admite notificaciones. En iPhone, primero agrega la app a la pantalla de inicio.',
    misconfigured: 'Falta configurar la clave VAPID de Firebase Cloud Messaging.',
    blocked: 'Las notificaciones están bloqueadas. Permítelas en la configuración del sitio del navegador.',
    off: 'Activar recordatorios',
    busy: 'Procesando…',
    on: 'Recordatorios activados (toca para desactivar)'
};

/** Botón de campana para activar/desactivar los recordatorios push. */
@Component({
    selector: 'app-push-toggle',
    template: `
    <ng-container *ngIf="messaging.state$ | async as state">
        <button type="button" [class]="variant === 'button' ? (state === 'on' ? 'btn btn-secondary' : 'btn btn-primary') : 'nav-logout'"
                (click)="toggle(state)" [disabled]="state === 'busy'"
                [attr.title]="hint(state)" [attr.aria-label]="hint(state)">
            <i class="fa" [class.fa-bell]="state === 'on'" [class.fa-bell-o]="state === 'off' || state === 'busy'"
               [class.fa-bell-slash-o]="state === 'unsupported' || state === 'blocked' || state === 'misconfigured'"
               aria-hidden="true"></i>
            <span *ngIf="variant === 'button'">{{ state === 'on' ? 'Desactivar' : 'Activar recordatorios' }}</span>
        </button>
    </ng-container>`
})
export class PushToggleComponent {
    @Input() uid!: string;
    @Input() variant: 'icon' | 'button' = 'icon';

    constructor(public messaging: MessagingService) {}

    hint(state: PushState): string {
        return HINTS[state];
    }

    toggle(state: PushState): void {
        if (state === 'off') {
            this.messaging.enable(this.uid).catch(() => alert('No se pudieron activar las notificaciones. Inténtalo de nuevo.'));
        } else if (state === 'on') {
            if (confirm('¿Desactivar los recordatorios en este dispositivo?')) { this.messaging.disable(this.uid); }
        } else if (state !== 'busy') {
            alert(HINTS[state]);
        }
    }
}
