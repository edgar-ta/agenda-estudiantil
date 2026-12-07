import { Component, ElementRef, OnDestroy, ViewChild } from '@angular/core';
import * as moment from 'moment';
import { ActivatedRoute, Router } from '@angular/router';
import { combineLatest, Observable } from 'rxjs';
import { map, switchMap } from 'rxjs/operators';
import { SubjectsService } from '../../services/subjects.service';
import { SettingsService } from '../../services/settings.service';
import { describeTaskLeads } from '../../structures/settings';
import { TasksService } from '../../services/tasks.service';
import { ITask, Priority, PRIORITIES, taskProgress } from '../../structures/task';
import { formatDate, fromNow } from '../../shared/dates';

@Component({
    selector: 'app-task-detail',
    templateUrl: 'task-detail.component.html'
})
export class TaskDetailComponent implements OnDestroy {

    vm$: Observable<any>;
    priorities = PRIORITIES;
    newItem = '';
    editing = false;
    draft: { title: string, subjectId: string | null, priority: Priority, date: string, time: string, description: string } | null = null;
    saved = false;
    private taskId = '';
    private savedTimer: any;

    constructor(route: ActivatedRoute,
                private router: Router,
                subjects: SubjectsService,
                settings: SettingsService,
                private tasks: TasksService) {
        this.vm$ = route.paramMap.pipe(
            map(params => this.taskId = params.get('id') || ''),
            switchMap(id => combineLatest(tasks.get(id), subjects.items$, settings.settings$)),
            map(([task, subjectList, reminderSettings]) => {
                if (!task) { return { task: null, subjects: subjectList }; }
                const doneItems = task.items.filter(i => i.done).length;
                return {
                    task,
                    settings: reminderSettings,
                    globalLeadsLabel: describeTaskLeads(reminderSettings.taskLeads),
                    subjects: subjectList,
                    subject: subjectList.find(s => s.id === task.subjectId),
                    dueLabel: `${formatDate(task.dueDate, 'dddd D [de] MMMM, HH:mm')} (${fromNow(task.dueDate)})`,
                    doneItems,
                    progress: taskProgress(task),
                    allItemsDone: task.items.length > 0 && doneItems === task.items.length
                };
            })
        );
    }

    ngOnDestroy(): void {
        clearTimeout(this.savedTimer);
    }

    toggleDone(task: ITask): void {
        this.tasks.update(this.taskId, { done: !task.done });
    }

    addItem(task: ITask): void {
        const text = this.newItem.trim();
        if (!text) { return; }
        this.tasks.update(this.taskId, { items: [...task.items, { text, done: false }] });
        this.newItem = '';
    }

    toggleItem(task: ITask, index: number): void {
        const items = task.items.map((item, i) => i === index ? { ...item, done: !item.done } : item);
        this.tasks.update(this.taskId, { items });
    }

    removeItem(task: ITask, index: number): void {
        this.tasks.update(this.taskId, { items: task.items.filter((_, i) => i !== index) });
    }

    /** Enfoca el título al entrar en modo edición. */
    @ViewChild('titleInput') set titleInput(input: ElementRef<HTMLInputElement> | undefined) {
        if (input) { setTimeout(() => input.nativeElement.focus()); }
    }

    startEdit(task: ITask): void {
        const due = moment(task.dueDate);
        this.draft = {
            title: task.title,
            subjectId: task.subjectId,
            priority: task.priority,
            date: due.format('YYYY-MM-DD'),
            time: due.format('HH:mm'),
            description: task.description || ''
        };
        this.editing = true;
    }

    cancelEdit(): void {
        this.editing = false;
        this.draft = null;
    }

    saveEdit(task: ITask): void {
        if (!this.draft) { return; }
        const dueDate = moment(`${this.draft.date} ${this.draft.time}`, 'YYYY-MM-DD HH:mm').toDate();
        const changes: Partial<ITask> = {
            title: this.draft.title.trim(),
            subjectId: this.draft.subjectId,
            priority: this.draft.priority,
            description: this.draft.description.trim()
        };
        // Solo si cambió: una fecha nueva reinicia los recordatorios ya enviados.
        if (dueDate.getTime() !== task.dueDate.getTime()) { changes.dueDate = dueDate; }
        this.tasks.update(this.taskId, changes);
        this.cancelEdit();
        this.saved = true;
        clearTimeout(this.savedTimer);
        this.savedTimer = setTimeout(() => this.saved = false, 2500);
    }

    setRemindersEnabled(enabled: boolean): void {
        this.tasks.update(this.taskId, { remindersEnabled: enabled });
    }

    useGlobalReminders(): void {
        this.tasks.update(this.taskId, { reminders: null });
    }

    /** Al personalizar se parte de la configuración general. */
    customizeReminders(globalLeads: number[]): void {
        this.tasks.update(this.taskId, { reminders: globalLeads.slice() });
    }

    setReminders(leads: number[]): void {
        this.tasks.update(this.taskId, { reminders: leads });
    }

    remove(task: ITask): void {
        if (!confirm(`¿Eliminar "${task.title}"?`)) { return; }
        this.tasks.remove(this.taskId);
        this.router.navigate(['/tareas']);
    }
}
