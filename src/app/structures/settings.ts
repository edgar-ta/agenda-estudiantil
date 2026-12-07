/** Anticipaciones disponibles, en minutos. */
export const TASK_LEAD_OPTIONS = [
    { value: 2880, label: '2 días antes' },
    { value: 1440, label: '1 día antes' },
    { value: 180, label: '3 horas antes' },
    { value: 60, label: '1 hora antes' },
    { value: 30, label: '30 minutos antes' },
    { value: 15, label: '15 minutos antes' },
    { value: 5, label: '5 minutos antes' }
];

export const CLASS_LEAD_OPTIONS = [
    { value: 10, label: '10 minutos antes' },
    { value: 5, label: '5 minutos antes' }
];

/** Configuración general en users/{uid}.settings (la Cloud Function usa los mismos valores por defecto). */
export interface IReminderSettings {
    taskLeads: number[];
    classLead: number;
}

export const DEFAULT_SETTINGS: IReminderSettings = {
    taskLeads: [1440],
    classLead: 10
};

export function describeTaskLeads(leads: number[]): string {
    if (!leads.length) { return 'sin avisos'; }
    return TASK_LEAD_OPTIONS.filter(o => leads.indexOf(o.value) >= 0).map(o => o.label).join(', ');
}

export function describeClassLead(lead: number): string {
    const option = CLASS_LEAD_OPTIONS.find(o => o.value === lead);
    return option ? option.label : `${lead} minutos antes`;
}
