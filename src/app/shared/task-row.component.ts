import { Component, Input } from '@angular/core';
import { TasksService } from '../services/tasks.service';
import { ITask, taskProgress } from '../structures/task';
import { ISubject } from '../structures/subject';
import { formatDate, fromNow } from './dates';

/** Fila compacta de una tarea, usada en "Hoy" y en la lista de tareas. */
@Component({
    selector: 'app-task-row',
    template: `
    <div class="task-row card" [class.is-done]="task.done" [class.is-overdue]="isOverdue()">
        <button type="button" class="task-check" (click)="toggle()"
                [attr.aria-pressed]="task.done"
                [attr.aria-label]="task.done ? 'Marcar como pendiente' : 'Marcar como terminada'">
            <i class="fa" [class.fa-check-circle]="task.done" [class.fa-circle-thin]="!task.done" aria-hidden="true"></i>
        </button>
        <a class="task-row__body" [routerLink]="['/tareas', task.id]">
            <span class="task-row__title">
                <span class="priority-flag priority-{{ task.priority }}" [attr.title]="'Prioridad ' + task.priority"></span>
                {{ task.title }}
            </span>
            <span class="task-row__meta">
                <span class="subject-chip" *ngIf="subject" [style.border-color]="subject.color">{{ subject.name }}</span>
                <span class="subject-chip" *ngIf="!subject">Sin materia</span>
                <span><i class="fa fa-clock-o" aria-hidden="true"></i> {{ due() }}</span>
                <span *ngIf="task.items.length">
                    <i class="fa fa-list-ul" aria-hidden="true"></i> {{ doneItems() }}/{{ task.items.length }}
                </span>
            </span>
            <span class="progress" *ngIf="task.items.length && !task.done" aria-hidden="true">
                <span class="progress__bar" [style.width.%]="progress()"></span>
            </span>
        </a>
    </div>`
})
export class TaskRowComponent {
    @Input() task!: ITask;
    @Input() subject?: ISubject;

    constructor(private tasks: TasksService) {}

    toggle(): void {
        this.tasks.update(this.task.id!, { done: !this.task.done });
    }

    due(): string {
        return `${formatDate(this.task.dueDate, 'ddd D MMM, HH:mm')} · ${fromNow(this.task.dueDate)}`;
    }

    isOverdue(): boolean {
        return !this.task.done && this.task.dueDate < new Date();
    }

    doneItems(): number {
        return this.task.items.filter(i => i.done).length;
    }

    progress(): number {
        return taskProgress(this.task);
    }
}
