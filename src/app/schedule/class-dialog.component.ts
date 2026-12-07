import { Component, ElementRef, EventEmitter, Input, OnInit, Output, ViewChild } from '@angular/core';
import { SubjectsService } from '../services/subjects.service';
import { ClassesService } from '../services/classes.service';
import { ISubject, SUBJECT_COLORS } from '../structures/subject';
import { IClassBlock } from '../structures/class-block';
import { DAYS, minutesOf } from '../shared/dates';

export interface ClassSelection {
    dayOfWeek: number;
    start: string;
    end: string;
}

/** Diálogo para registrar una clase semanal a partir de un bloque seleccionado en el horario. */
@Component({
    selector: 'app-class-dialog',
    template: `
    <div class="modal-backdrop" (click)="close()" (keydown.escape)="close()">
        <form class="modal card" role="dialog" aria-modal="true" aria-labelledby="class-dialog-title"
              (click)="$event.stopPropagation()" (ngSubmit)="save()" #form="ngForm">
            <div class="modal__header">
                <h2 id="class-dialog-title">Nueva clase</h2>
                <button type="button" class="icon-button" (click)="close()" aria-label="Cerrar">
                    <i class="fa fa-times" aria-hidden="true"></i>
                </button>
            </div>

            <div class="form-grid">
                <label class="form-label">Día
                    <select class="form-control" name="day" [(ngModel)]="model.dayOfWeek" #firstField>
                        <option *ngFor="let day of days" [ngValue]="day.value">{{ day.long }}</option>
                    </select>
                </label>
                <label class="form-label">Inicio
                    <input type="time" class="form-control" name="start" [(ngModel)]="model.start" required>
                </label>
                <label class="form-label">Fin
                    <input type="time" class="form-control" name="end" [(ngModel)]="model.end" required>
                </label>
            </div>

            <span class="form-label">Materia</span>
            <div class="segmented" role="radiogroup" aria-label="Materia" style="margin: 8px 0 14px;">
                <button type="button" role="radio" [attr.aria-checked]="mode === 'existing'" [class.is-selected]="mode === 'existing'"
                        [disabled]="!subjects.length" (click)="mode = 'existing'">Existente</button>
                <button type="button" role="radio" [attr.aria-checked]="mode === 'new'" [class.is-selected]="mode === 'new'"
                        (click)="mode = 'new'">Nueva materia</button>
            </div>

            <select class="form-control" name="subjectId" *ngIf="mode === 'existing'" [(ngModel)]="subjectId"
                    aria-label="Materia existente" required>
                <option *ngFor="let subject of subjects" [ngValue]="subject.id">{{ subject.name }}</option>
            </select>

            <ng-container *ngIf="mode === 'new'">
                <div class="form-grid">
                    <label class="form-label">Nombre
                        <input class="form-control" name="name" [(ngModel)]="newSubject.name" required maxlength="80"
                               placeholder="Ej. Aplicaciones Web Progresivas">
                    </label>
                    <label class="form-label">Profesor <span>(opcional)</span>
                        <input class="form-control" name="teacher" [(ngModel)]="newSubject.teacher" maxlength="80">
                    </label>
                    <label class="form-label">Salón <span>(opcional)</span>
                        <input class="form-control" name="room" [(ngModel)]="newSubject.room" maxlength="40">
                    </label>
                </div>
                <div class="swatches" role="radiogroup" aria-label="Color de la materia">
                    <button type="button" class="swatch" *ngFor="let color of colors"
                            role="radio" [attr.aria-checked]="newSubject.color === color" [attr.aria-label]="color"
                            [class.is-selected]="newSubject.color === color" [style.background]="color"
                            (click)="newSubject.color = color"></button>
                </div>
            </ng-container>

            <details class="term-details">
                <summary>Periodo de vigencia <span class="text-muted">(opcional)</span></summary>
                <div class="form-grid">
                    <label class="form-label">Inicio del periodo
                        <input type="date" class="form-control" name="termStart" [(ngModel)]="termStart">
                    </label>
                    <label class="form-label">Fin del periodo
                        <input type="date" class="form-control" name="termEnd" [(ngModel)]="termEnd">
                    </label>
                </div>
            </details>

            <p class="form-error" *ngIf="error">{{ error }}</p>
            <p class="form-warning" *ngIf="overlapWarning() as warning">
                <i class="fa fa-exclamation-triangle" aria-hidden="true"></i> {{ warning }}
            </p>

            <div class="form-actions">
                <button type="button" class="btn btn-secondary" (click)="close()">Cancelar</button>
                <button type="submit" class="btn btn-primary" [disabled]="!form.valid">
                    <i class="fa fa-plus" aria-hidden="true"></i> Guardar clase
                </button>
            </div>
        </form>
    </div>`
})
export class ClassDialogComponent implements OnInit {
    @Input() selection!: ClassSelection;
    @Input() subjects: ISubject[] = [];
    @Input() blocks: IClassBlock[] = [];
    @Output() closed = new EventEmitter<void>();

    @ViewChild('firstField') firstField?: ElementRef<HTMLSelectElement>;

    days = DAYS;
    colors = SUBJECT_COLORS;
    model: ClassSelection = { dayOfWeek: 1, start: '07:00', end: '08:00' };
    mode: 'existing' | 'new' = 'existing';
    subjectId: string | null = null;
    newSubject: ISubject = { name: '', teacher: '', room: '', color: SUBJECT_COLORS[0] };
    termStart = '';
    termEnd = '';
    error = '';

    constructor(private subjectsService: SubjectsService, private classes: ClassesService) {}

    ngOnInit(): void {
        this.model = { ...this.selection };
        this.mode = this.subjects.length ? 'existing' : 'new';
        this.subjectId = this.subjects.length ? this.subjects[0].id! : null;
        this.newSubject.color = SUBJECT_COLORS[Math.floor(Math.random() * SUBJECT_COLORS.length)];
        setTimeout(() => this.firstField && this.firstField.nativeElement.focus());
    }

    overlapWarning(): string {
        const clash = ClassesService.findOverlap(this.blocks, this.model.dayOfWeek, this.model.start, this.model.end);
        if (!clash) { return ''; }
        const subject = this.subjects.find(s => s.id === clash.subjectId);
        return `Se empalma con ${subject ? subject.name : 'otra materia'} (${clash.start}–${clash.end}).`;
    }

    save(): void {
        const { dayOfWeek, start, end } = this.model;
        if (minutesOf(end) <= minutesOf(start)) {
            this.error = 'La hora de fin debe ser posterior a la de inicio.';
            return;
        }
        if (this.termStart && this.termEnd && this.termEnd < this.termStart) {
            this.error = 'El fin del periodo debe ser posterior a su inicio.';
            return;
        }
        if (this.mode === 'new' && !this.newSubject.name.trim()) {
            this.error = 'Escribe el nombre de la materia.';
            return;
        }

        const subjectId = this.mode === 'new'
            ? this.subjectsService.add({
                name: this.newSubject.name.trim(),
                teacher: this.newSubject.teacher.trim(),
                room: this.newSubject.room.trim(),
                color: this.newSubject.color
            })
            : this.subjectId!;

        this.classes.add({
            subjectId,
            dayOfWeek, start, end,
            termStart: this.termStart || null,
            termEnd: this.termEnd || null
        });
        this.close();
    }

    close(): void {
        this.closed.emit();
    }
}
