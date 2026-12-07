import { Component, Inject, OnDestroy, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { BehaviorSubject, combineLatest, Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { SubjectsService } from '../services/subjects.service';
import { ClassesService } from '../services/classes.service';
import { TasksService } from '../services/tasks.service';
import { MessagingService, PushState } from '../services/messaging.service';
import { AngularFireAuth } from 'angularfire2/auth';
import { ISubject } from '../structures/subject';
import { addDays, classOccursOn, formatDate, fromISODate, isSameDay, minutesOf, toISODate } from '../shared/dates';

/** Vista de día: clases y entregas de una fecha (por defecto, hoy). */
@Component({
    selector: 'app-today',
    templateUrl: 'today.component.html'
})
export class TodayComponent implements OnDestroy {

    vm$: Observable<any>;
    pushState$: Observable<PushState>;
    uid$: Observable<string | null>;
    private now = new BehaviorSubject<Date>(new Date());
    private timer: any;

    constructor(route: ActivatedRoute,
                private router: Router,
                subjects: SubjectsService,
                classes: ClassesService,
                tasks: TasksService,
                messaging: MessagingService,
                afAuth: AngularFireAuth,
                @Inject(PLATFORM_ID) platformId: Object) {
        this.pushState$ = messaging.state$;
        this.uid$ = afAuth.authState.pipe(map(user => user ? user.uid : null));

        if (isPlatformBrowser(platformId)) {
            this.timer = setInterval(() => this.now.next(new Date()), 60000);
        }

        const date$ = route.queryParamMap.pipe(map(params => {
            const value = params.get('fecha');
            return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? fromISODate(value) : new Date();
        }));

        this.vm$ = combineLatest(date$, this.now, subjects.items$, classes.items$, tasks.items$).pipe(
            map(([date, now, subjectList, blocks, taskList]) => {
                const subjectById: { [id: string]: ISubject } = {};
                subjectList.forEach(s => subjectById[s.id!] = s);

                const isToday = isSameDay(date, now);
                const nowMinutes = now.getHours() * 60 + now.getMinutes();
                const dayIsPast = !isToday && date < now;

                const classItems = ClassesService.sort(blocks.filter(b => classOccursOn(b, date))).map(block => {
                    let status = dayIsPast ? 'past' : 'upcoming';
                    if (isToday && minutesOf(block.end) <= nowMinutes) { status = 'past'; }
                    if (isToday && minutesOf(block.start) <= nowMinutes && nowMinutes < minutesOf(block.end)) { status = 'current'; }
                    return { block, subject: subjectById[block.subjectId], status };
                });

                const pending = taskList.filter(t => !t.done);
                const weekAhead = addDays(now, 8);
                const tomorrowStart = addDays(new Date(now.getFullYear(), now.getMonth(), now.getDate()), 1);

                return {
                    subjectById,
                    isToday,
                    title: isToday ? 'Hoy' : capitalize(formatDate(date, 'dddd')),
                    subtitle: capitalize(formatDate(date, 'dddd D [de] MMMM [de] YYYY')),
                    prev: toISODate(addDays(date, -1)),
                    next: toISODate(addDays(date, 1)),
                    classes: classItems,
                    // Las del día seleccionado (incluye terminadas, para ver el avance).
                    due: taskList.filter(t => isSameDay(t.dueDate, date) && (!isToday || t.dueDate >= now || t.done)),
                    overdue: isToday ? pending.filter(t => t.dueDate < now) : [],
                    upcoming: isToday ? pending.filter(t => t.dueDate >= tomorrowStart && t.dueDate < weekAhead) : []
                };
            })
        );
    }

    ngOnDestroy(): void {
        clearInterval(this.timer);
    }

    go(iso: string | null): void {
        this.router.navigate(['/'], { queryParams: iso ? { fecha: iso } : {} });
    }
}

function capitalize(text: string): string {
    return text.charAt(0).toUpperCase() + text.slice(1);
}
