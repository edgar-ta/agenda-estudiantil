import { Component, Inject, OnDestroy, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { DomSanitizer } from '@angular/platform-browser';
import { BehaviorSubject, combineLatest, Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { SubjectsService } from '../services/subjects.service';
import { ClassesService } from '../services/classes.service';
import { TasksService } from '../services/tasks.service';
import { IClassBlock } from '../structures/class-block';
import { ISubject } from '../structures/subject';
import { addDays, classOccursOn, DAYS, formatDate, isSameDay, minutesOf, startOfWeek, toISODate } from '../shared/dates';

const HOUR_HEIGHT = 56;
const STORAGE_KEY = 'horario.soloLunesAViernes';

interface PositionedBlock {
    block: IClassBlock;
    subject?: ISubject;
    top: number;
    height: number;
    left: number;
    width: number;
}

interface ViewState {
    weekStart: Date;
    weekdaysOnly: boolean;
    now: Date;
}

@Component({
    selector: 'app-schedule',
    templateUrl: 'schedule.component.html'
})
export class ScheduleComponent implements OnDestroy {

    vm$: Observable<any>;
    private state: BehaviorSubject<ViewState>;
    private timer: any;
    private isBrowser: boolean;

    constructor(subjects: SubjectsService,
                classes: ClassesService,
                tasks: TasksService,
                sanitizer: DomSanitizer,
                @Inject(PLATFORM_ID) platformId: Object) {
        this.isBrowser = isPlatformBrowser(platformId);
        const now = new Date();
        this.state = new BehaviorSubject<ViewState>({
            weekStart: startOfWeek(now),
            weekdaysOnly: this.isBrowser && localStorage.getItem(STORAGE_KEY) === 'true',
            now
        });

        if (this.isBrowser) {
            // Mueve la línea de "ahora" cada minuto (no en SSR: bloquearía el render).
            this.timer = setInterval(() => this.patch({ now: new Date() }), 60000);
        }

        this.vm$ = combineLatest(this.state, subjects.items$, classes.items$, tasks.items$).pipe(
            map(([state, subjectList, blocks, taskList]) => {
                const subjectById: { [id: string]: ISubject } = {};
                subjectList.forEach(s => subjectById[s.id!] = s);

                const count = state.weekdaysOnly ? 5 : 7;
                const dates = Array.from({ length: count }, (_, i) => addDays(state.weekStart, i));
                const weekBlocks = blocks.filter(b => dates.some(d => classOccursOn(b, d)));

                // Rango de horas visible: el de las clases, o 7:00–15:00 por defecto.
                let first = 7, last = 15;
                if (weekBlocks.length) {
                    first = Math.min(...weekBlocks.map(b => Math.floor(minutesOf(b.start) / 60)));
                    last = Math.max(...weekBlocks.map(b => Math.ceil(minutesOf(b.end) / 60)));
                }
                const height = (last - first) * HOUR_HEIGHT;
                const toPx = (minutes: number) => (minutes - first * 60) / 60 * HOUR_HEIGHT;

                const days = dates.map((date, i) => ({
                    iso: toISODate(date),
                    short: DAYS[i].short,
                    long: formatDate(date, 'dddd D [de] MMMM'),
                    number: date.getDate(),
                    isToday: isSameDay(date, state.now),
                    dueCount: taskList.filter(t => !t.done && isSameDay(t.dueDate, date)).length,
                    blocks: this.layout(blocks.filter(b => classOccursOn(b, date)), subjectById, toPx)
                }));

                const nowMinutes = state.now.getHours() * 60 + state.now.getMinutes();
                const nowTop = nowMinutes >= first * 60 && nowMinutes <= last * 60 ? toPx(nowMinutes) : null;

                // repeat()/minmax() no pasan el sanitizador de estilos de Angular 7.
                const columns = sanitizer.bypassSecurityTrustStyle(
                    `56px repeat(${count}, minmax(${state.weekdaysOnly ? 96 : 84}px, 1fr))`);

                return {
                    columns,
                    days,
                    height,
                    nowTop,
                    weekdaysOnly: state.weekdaysOnly,
                    hasClasses: blocks.length > 0,
                    hours: Array.from({ length: last - first + 1 }, (_, i) => ({
                        label: `${first + i}:00`,
                        top: i * HOUR_HEIGHT
                    })),
                    rangeLabel: `Semana del ${formatDate(dates[0], 'D MMM')} al ${formatDate(dates[count - 1], 'D MMM YYYY')}`
                };
            })
        );
    }

    ngOnDestroy(): void {
        clearInterval(this.timer);
    }

    moveWeek(delta: number): void {
        this.patch({ weekStart: addDays(this.state.value.weekStart, delta * 7) });
    }

    goToday(): void {
        this.patch({ weekStart: startOfWeek(new Date()) });
    }

    setWeekdaysOnly(value: boolean): void {
        if (this.isBrowser) { localStorage.setItem(STORAGE_KEY, String(value)); }
        this.patch({ weekdaysOnly: value });
    }

    private patch(changes: Partial<ViewState>): void {
        this.state.next({ ...this.state.value, ...changes });
    }

    /** Posiciona los bloques de un día; los que se empalman se reparten en carriles. */
    private layout(blocks: IClassBlock[],
                   subjectById: { [id: string]: ISubject },
                   toPx: (minutes: number) => number): PositionedBlock[] {
        const sorted = blocks.slice().sort((a, b) => minutesOf(a.start) - minutesOf(b.start));
        const result: PositionedBlock[] = [];
        let cluster: { item: PositionedBlock, lane: number }[] = [];
        let laneEnds: number[] = [];
        let clusterEnd = -1;

        const closeCluster = () => {
            cluster.forEach(c => {
                c.item.width = 100 / laneEnds.length;
                c.item.left = c.lane * c.item.width;
            });
            cluster = [];
            laneEnds = [];
        };

        sorted.forEach(block => {
            const start = minutesOf(block.start), end = minutesOf(block.end);
            if (start >= clusterEnd) { closeCluster(); }
            let lane = laneEnds.findIndex(laneEnd => laneEnd <= start);
            if (lane < 0) { lane = laneEnds.length; laneEnds.push(end); } else { laneEnds[lane] = end; }
            clusterEnd = Math.max(clusterEnd, end);

            const item: PositionedBlock = {
                block,
                subject: subjectById[block.subjectId],
                top: toPx(start),
                height: Math.max(toPx(end) - toPx(start), 22),
                left: 0,
                width: 100
            };
            cluster.push({ item, lane });
            result.push(item);
        });
        closeCluster();
        return result;
    }
}
