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
import { addDays, classOccursOn, dayOfWeek, DAYS, formatDate, isSameDay, minutesOf, startOfWeek, toISODate } from '../shared/dates';
import { ClassSelection } from './class-dialog.component';

const HOUR_HEIGHT = 56;
const STORAGE_KEY = 'horario.soloLunesAViernes';
const SNAP_MINUTES = 15;
const DEFAULT_DURATION = 60;

/** Selección en curso (arrastre o toque) sobre una columna del horario. */
interface DragSelection {
    iso: string;
    dayOfWeek: number;
    anchor: number;
    start: number;
    end: number;
    pointerId: number;
    pointerType: string;
    startY: number;
    moved: boolean;
}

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
    selection: DragSelection | null = null;
    dialog: ClassSelection | null = null;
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

                // Rango visible: 7:00–21:00 (para poder seleccionar bloques nuevos),
                // ampliado si hay clases fuera de ese horario.
                let first = 7, last = 21;
                if (weekBlocks.length) {
                    first = Math.min(first, ...weekBlocks.map(b => Math.floor(minutesOf(b.start) / 60)));
                    last = Math.max(last, ...weekBlocks.map(b => Math.ceil(minutesOf(b.end) / 60)));
                }
                const height = (last - first) * HOUR_HEIGHT;
                const toPx = (minutes: number) => (minutes - first * 60) / 60 * HOUR_HEIGHT;

                const days = dates.map((date, i) => ({
                    iso: toISODate(date),
                    dayOfWeek: dayOfWeek(date),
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
                    first,
                    last,
                    subjects: subjectList,
                    allBlocks: blocks,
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

    // ----- Selección de bloques para crear clases -----

    /** Botón "Agregar clase": hoy (o lunes en fin de semana con vista L–V), 7:00–8:00. */
    openDialog(): void {
        let day = dayOfWeek(new Date());
        if (this.state.value.weekdaysOnly && day > 5) { day = 1; }
        this.dialog = { dayOfWeek: day, start: '07:00', end: '08:00' };
    }

    closeDialog(): void {
        this.dialog = null;
        this.selection = null;
    }

    onPointerDown(event: PointerEvent, day: { iso: string, dayOfWeek: number }, vm: any): void {
        if (event.button !== 0 || (event.target as HTMLElement).closest('.week__block')) { return; }
        const minute = this.minuteAt(event, vm);
        this.selection = {
            iso: day.iso, dayOfWeek: day.dayOfWeek, anchor: minute, start: minute,
            end: Math.min(minute + SNAP_MINUTES, vm.last * 60),
            pointerId: event.pointerId, pointerType: event.pointerType,
            startY: event.clientY, moved: false
        };
        // En táctil no se captura el puntero: así el navegador puede seguir haciendo scroll.
        if (event.pointerType !== 'touch') {
            (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
            event.preventDefault();
        }
    }

    onPointerMove(event: PointerEvent, vm: any): void {
        const sel = this.selection;
        if (!sel || sel.pointerId !== event.pointerId) { return; }
        if (Math.abs(event.clientY - sel.startY) > 6) { sel.moved = true; }
        if (sel.pointerType === 'touch') { return; }
        const minute = this.minuteAt(event, vm);
        sel.start = Math.min(sel.anchor, minute);
        sel.end = Math.max(sel.anchor + SNAP_MINUTES, minute + (minute > sel.anchor ? SNAP_MINUTES : 0));
        sel.end = Math.min(sel.end, vm.last * 60);
    }

    onPointerUp(event: PointerEvent, vm: any): void {
        const sel = this.selection;
        if (!sel || sel.pointerId !== event.pointerId) { return; }
        if (sel.pointerType === 'touch' && sel.moved) {
            this.selection = null; // fue un scroll, no un toque
            return;
        }
        if (!sel.moved) {
            // Clic o toque: bloque de una hora desde el punto seleccionado.
            sel.start = sel.anchor;
            sel.end = Math.min(sel.anchor + DEFAULT_DURATION, vm.last * 60);
        }
        this.dialog = { dayOfWeek: sel.dayOfWeek, start: hhmm(sel.start), end: hhmm(sel.end) };
    }

    onPointerCancel(): void {
        if (!this.dialog) { this.selection = null; }
    }

    selectionTop(vm: any): number {
        return (this.selection!.start - vm.first * 60) / 60 * HOUR_HEIGHT;
    }

    selectionHeight(): number {
        return (this.selection!.end - this.selection!.start) / 60 * HOUR_HEIGHT;
    }

    selectionLabel(): string {
        return `${hhmm(this.selection!.start)}–${hhmm(this.selection!.end)}`;
    }

    /** Minuto del día bajo el puntero, ajustado a intervalos de 15 min. */
    private minuteAt(event: PointerEvent, vm: any): number {
        const column = (event.currentTarget as HTMLElement).getBoundingClientRect();
        const raw = vm.first * 60 + (event.clientY - column.top) / HOUR_HEIGHT * 60;
        const snapped = Math.floor(raw / SNAP_MINUTES) * SNAP_MINUTES;
        return Math.max(vm.first * 60, Math.min(snapped, vm.last * 60 - SNAP_MINUTES));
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

function hhmm(minutes: number): string {
    const h = Math.floor(minutes / 60), m = minutes % 60;
    return `${h < 10 ? '0' : ''}${h}:${m < 10 ? '0' : ''}${m}`;
}
