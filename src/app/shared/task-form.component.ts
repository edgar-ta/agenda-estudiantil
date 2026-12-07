import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import * as moment from 'moment';
import { ITask, Priority, PRIORITIES } from '../structures/task';
import { ISubject } from '../structures/subject';

export type TaskFormValue = Pick<ITask, 'title' | 'subjectId' | 'description' | 'dueDate' | 'priority'>;

/** Formulario reutilizable para crear o editar los datos generales de una tarea. */
@Component({
    selector: 'app-task-form',
    template: `
    <form (ngSubmit)="submit()" #form="ngForm">
        <label class="form-label">Título
            <input class="form-control" name="title" [(ngModel)]="model.title" required maxlength="120"
                   placeholder="Ej. Reporte de práctica 3">
        </label>
        <div class="form-grid">
            <label class="form-label">Materia
                <select class="form-control" name="subject" [(ngModel)]="model.subjectId">
                    <option [ngValue]="null">Sin materia</option>
                    <option *ngFor="let subject of subjects" [ngValue]="subject.id">{{ subject.name }}</option>
                </select>
            </label>
            <label class="form-label">Fecha de entrega
                <input type="date" class="form-control" name="date" [(ngModel)]="model.date" required>
            </label>
            <label class="form-label">Hora
                <input type="time" class="form-control" name="time" [(ngModel)]="model.time" required>
            </label>
            <label class="form-label">Prioridad
                <select class="form-control" name="priority" [(ngModel)]="model.priority">
                    <option *ngFor="let p of priorities" [ngValue]="p.value">{{ p.label }}</option>
                </select>
            </label>
        </div>
        <label class="form-label">Descripción <span>(opcional)</span>
            <textarea class="form-control" name="description" [(ngModel)]="model.description" maxlength="2000"></textarea>
        </label>
        <div class="form-actions">
            <button type="button" class="btn btn-secondary" *ngIf="cancelable" (click)="cancel.emit()">Cancelar</button>
            <button type="submit" class="btn btn-primary" [disabled]="!form.valid || !model.title.trim()">{{ submitLabel }}</button>
        </div>
    </form>`
})
export class TaskFormComponent implements OnChanges {
    @Input() task?: ITask;
    @Input() subjects: ISubject[] = [];
    @Input() defaultSubjectId: string | null = null;
    @Input() submitLabel = 'Guardar';
    @Input() cancelable = false;
    @Output() save = new EventEmitter<TaskFormValue>();
    @Output() cancel = new EventEmitter<void>();

    priorities = PRIORITIES;
    model = this.toModel();
    private lastKey = '';

    /** Solo reinicia si cambian los campos del formulario (no el checklist ni el estado). */
    ngOnChanges(): void {
        const t = this.task;
        const key = JSON.stringify(t ? [t.title, t.subjectId, t.description, t.dueDate, t.priority] : this.defaultSubjectId);
        if (key === this.lastKey) { return; }
        this.lastKey = key;
        this.model = this.toModel();
    }

    submit(): void {
        this.save.emit({
            title: this.model.title.trim(),
            subjectId: this.model.subjectId,
            description: (this.model.description || '').trim(),
            priority: this.model.priority,
            dueDate: moment(`${this.model.date} ${this.model.time}`, 'YYYY-MM-DD HH:mm').toDate()
        });
    }

    private toModel() {
        const t = this.task;
        const due = t ? moment(t.dueDate) : moment().add(1, 'day');
        return {
            title: t ? t.title : '',
            subjectId: t ? t.subjectId : this.defaultSubjectId,
            description: t ? t.description : '',
            priority: (t ? t.priority : 'media') as Priority,
            date: due.format('YYYY-MM-DD'),
            time: t ? due.format('HH:mm') : '23:59'
        };
    }
}
