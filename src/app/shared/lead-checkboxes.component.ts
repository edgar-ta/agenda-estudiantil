import { Component, EventEmitter, Input, Output } from '@angular/core';
import { TASK_LEAD_OPTIONS } from '../structures/settings';

/** Casillas para elegir una o varias anticipaciones de aviso de tareas. */
@Component({
    selector: 'app-lead-checkboxes',
    template: `
    <div class="lead-options" role="group" [attr.aria-label]="label">
        <label class="lead-option" *ngFor="let option of options">
            <input type="checkbox" [checked]="selected.indexOf(option.value) >= 0" [disabled]="disabled"
                   (change)="toggle(option.value)">
            <span>{{ option.label }}</span>
            <span class="lead-option__sent" *ngIf="sent.indexOf(option.value) >= 0">enviado</span>
        </label>
    </div>`
})
export class LeadCheckboxesComponent {
    @Input() selected: number[] = [];
    @Input() sent: number[] = [];
    @Input() disabled = false;
    @Input() label = 'Anticipación de los avisos';
    @Output() selectedChange = new EventEmitter<number[]>();

    options = TASK_LEAD_OPTIONS;

    toggle(value: number): void {
        const next = this.selected.indexOf(value) >= 0
            ? this.selected.filter(v => v !== value)
            : [...this.selected, value];
        this.selectedChange.emit(next.sort((a, b) => b - a));
    }
}
