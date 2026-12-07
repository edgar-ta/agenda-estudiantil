import * as moment from 'moment';
import 'moment/locale/es';
import { IClassBlock } from '../structures/class-block';

moment.locale('es');

export const DAYS = [
    { value: 1, short: 'Lun', long: 'Lunes' },
    { value: 2, short: 'Mar', long: 'Martes' },
    { value: 3, short: 'Mié', long: 'Miércoles' },
    { value: 4, short: 'Jue', long: 'Jueves' },
    { value: 5, short: 'Vie', long: 'Viernes' },
    { value: 6, short: 'Sáb', long: 'Sábado' },
    { value: 7, short: 'Dom', long: 'Domingo' }
];

/** 1 = lunes ... 7 = domingo */
export function dayOfWeek(date: Date): number {
    const d = date.getDay();
    return d === 0 ? 7 : d;
}

export function toISODate(date: Date): string {
    return moment(date).format('YYYY-MM-DD');
}

export function fromISODate(value: string): Date {
    return moment(value, 'YYYY-MM-DD').toDate();
}

export function startOfWeek(date: Date): Date {
    return moment(date).startOf('day').subtract(dayOfWeek(date) - 1, 'days').toDate();
}

export function addDays(date: Date, days: number): Date {
    return moment(date).add(days, 'days').toDate();
}

export function isSameDay(a: Date, b: Date): boolean {
    return moment(a).isSame(b, 'day');
}

export function minutesOf(time: string): number {
    const [h, m] = time.split(':').map(Number);
    return h * 60 + m;
}

/** ¿El bloque se imparte en esa fecha (día de la semana y vigencia)? */
export function classOccursOn(block: IClassBlock, date: Date): boolean {
    if (block.dayOfWeek !== dayOfWeek(date)) { return false; }
    const iso = toISODate(date);
    if (block.termStart && iso < block.termStart) { return false; }
    if (block.termEnd && iso > block.termEnd) { return false; }
    return true;
}

export function formatDate(date: Date, format: string): string {
    return moment(date).format(format);
}

export function fromNow(date: Date): string {
    return moment(date).fromNow();
}
