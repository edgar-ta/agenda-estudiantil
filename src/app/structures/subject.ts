export interface ISubject {
    id?: string;
    name: string;
    teacher: string;
    room: string;
    color: string;
    /** Minutos de anticipación para sus clases; null/ausente = configuración general. */
    classReminder?: number | null;
    /** false = sin avisos para las clases de esta materia. */
    remindersEnabled?: boolean;
}

export const SUBJECT_COLORS = [
    '#a64b4b', '#c0793a', '#b39a3a', '#4f7965',
    '#3f7a8c', '#4a5f9a', '#6f5394', '#8a4f78'
];
