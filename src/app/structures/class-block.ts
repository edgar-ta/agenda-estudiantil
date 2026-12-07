/** Bloque de clase que se repite cada semana. */
export interface IClassBlock {
    id?: string;
    subjectId: string;
    /** 1 = lunes ... 7 = domingo */
    dayOfWeek: number;
    /** 'HH:mm' (24 h) */
    start: string;
    end: string;
    /** Vigencia opcional, 'YYYY-MM-DD' */
    termStart: string | null;
    termEnd: string | null;
    /** Lo escribe la Cloud Function para no repetir el aviso del día. */
    lastNotifiedDate?: string;
}
