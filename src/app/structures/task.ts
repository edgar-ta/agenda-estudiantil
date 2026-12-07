export type Priority = 'alta' | 'media' | 'baja';

export const PRIORITIES: { value: Priority, label: string }[] = [
    { value: 'alta', label: 'Alta' },
    { value: 'media', label: 'Media' },
    { value: 'baja', label: 'Baja' }
];

export interface IChecklistItem {
    text: string;
    done: boolean;
}

export interface ITask {
    id?: string;
    subjectId: string | null;
    title: string;
    description: string;
    dueDate: Date;
    priority: Priority;
    done: boolean;
    items: IChecklistItem[];
    /** Lo escribe la Cloud Function; se reinicia al cambiar la fecha de entrega. */
    reminderSent: boolean;
    createdAt?: Date;
}

export function taskProgress(task: ITask): number {
    if (task.done) { return 100; }
    if (!task.items || !task.items.length) { return 0; }
    return Math.round(task.items.filter(i => i.done).length / task.items.length * 100);
}
