import { Component } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { combineLatest, Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { SubjectsService } from '../services/subjects.service';
import { TasksService } from '../services/tasks.service';
import { ITask } from '../structures/task';
import { ISubject } from '../structures/subject';
import { TaskFormValue } from '../shared/task-form.component';

type StatusFilter = 'pending' | 'done' | 'all';

@Component({
    selector: 'app-tasks',
    templateUrl: 'tasks.component.html'
})
export class TasksComponent {

    creating = false;
    statusOptions: { value: StatusFilter, label: string }[] = [
        { value: 'pending', label: 'Pendientes' },
        { value: 'done', label: 'Terminadas' },
        { value: 'all', label: 'Todas' }
    ];
    vm$: Observable<any>;

    constructor(private route: ActivatedRoute,
                private router: Router,
                subjects: SubjectsService,
                private tasks: TasksService) {
        // Los filtros viven en la URL (?estado=&materia=) para poder compartir/volver.
        this.vm$ = combineLatest(route.queryParamMap, subjects.items$, tasks.items$).pipe(
            map(([params, subjectList, taskList]) => {
                const status = (params.get('estado') || 'pending') as StatusFilter;
                const subjectFilter = params.get('materia') || '';
                const subjectById: { [id: string]: ISubject } = {};
                subjectList.forEach(s => subjectById[s.id!] = s);

                let filtered = taskList.filter(t =>
                    (status === 'all' || (status === 'done') === t.done) &&
                    (!subjectFilter || (subjectFilter === 'none' ? !subjectById[t.subjectId || ''] : t.subjectId === subjectFilter)));
                if (status === 'done') { filtered = filtered.slice().reverse(); }

                return {
                    status,
                    subjectFilter,
                    subjects: subjectList,
                    subjectById,
                    tasks: filtered,
                    pendingCount: taskList.filter(t => !t.done).length,
                    defaultSubjectId: subjectById[subjectFilter] ? subjectFilter : null
                };
            })
        );
    }

    setFilter(changes: { status?: StatusFilter, subject?: string }): void {
        const params = this.route.snapshot.queryParamMap;
        const status = changes.status !== undefined ? changes.status : params.get('estado');
        const subject = changes.subject !== undefined ? changes.subject : params.get('materia');
        this.router.navigate([], {
            relativeTo: this.route,
            queryParams: {
                estado: status && status !== 'pending' ? status : null,
                materia: subject || null
            }
        });
    }

    create(value: TaskFormValue): void {
        const id = this.tasks.create(value);
        this.creating = false;
        this.router.navigate(['/tareas', id]);
    }

    trackById(_: number, task: ITask): string {
        return task.id!;
    }
}
