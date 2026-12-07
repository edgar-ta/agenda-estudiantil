import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { ISubject, SUBJECT_COLORS } from '../structures/subject';

/** Formulario reutilizable para crear o editar una materia. */
@Component({
    selector: 'app-subject-form',
    template: `
    <form (ngSubmit)="submit()" #form="ngForm">
        <div class="form-grid">
            <label class="form-label">Nombre
                <input class="form-control" name="name" [(ngModel)]="model.name" required maxlength="80"
                       placeholder="Ej. Aplicaciones Web Progresivas">
            </label>
            <label class="form-label">Profesor <span>(opcional)</span>
                <input class="form-control" name="teacher" [(ngModel)]="model.teacher" maxlength="80">
            </label>
            <label class="form-label">Salón <span>(opcional)</span>
                <input class="form-control" name="room" [(ngModel)]="model.room" maxlength="40">
            </label>
        </div>
        <span class="form-label">Color</span>
        <div class="swatches" role="radiogroup" aria-label="Color de la materia">
            <button type="button" class="swatch" *ngFor="let color of colors"
                    role="radio" [attr.aria-checked]="model.color === color" [attr.aria-label]="color"
                    [class.is-selected]="model.color === color" [style.background]="color"
                    (click)="model.color = color"></button>
        </div>
        <div class="form-actions">
            <button type="button" class="btn btn-secondary" *ngIf="cancelable" (click)="cancel.emit()">Cancelar</button>
            <button type="submit" class="btn btn-primary" [disabled]="!form.valid || !model.name.trim()">{{ submitLabel }}</button>
        </div>
    </form>`
})
export class SubjectFormComponent implements OnChanges {
    @Input() subject?: ISubject;
    @Input() submitLabel = 'Guardar';
    @Input() cancelable = false;
    @Output() save = new EventEmitter<ISubject>();
    @Output() cancel = new EventEmitter<void>();

    colors = SUBJECT_COLORS;
    model: ISubject = this.empty();

    private lastKey = '';

    /** Solo reinicia el formulario si los datos de la materia cambiaron de verdad
     *  (Firestore emite objetos nuevos en cada snapshot). */
    ngOnChanges(): void {
        const key = JSON.stringify(this.subject || null);
        if (key === this.lastKey) { return; }
        this.lastKey = key;
        this.model = this.subject ? { ...this.subject } : this.empty();
    }

    submit(): void {
        this.save.emit({
            name: this.model.name.trim(),
            teacher: (this.model.teacher || '').trim(),
            room: (this.model.room || '').trim(),
            color: this.model.color
        });
    }

    private empty(): ISubject {
        return { name: '', teacher: '', room: '', color: SUBJECT_COLORS[Math.floor(Math.random() * SUBJECT_COLORS.length)] };
    }
}
