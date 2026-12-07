import { Injectable } from '@angular/core';
import { AngularFirestore } from 'angularfire2/firestore';
import { AngularFireAuth } from 'angularfire2/auth';
import { ITask } from '../structures/task';
import { UserCollectionService } from './user-collection.service';

@Injectable()
export class TasksService extends UserCollectionService<ITask> {
    constructor(afs: AngularFirestore, afAuth: AngularFireAuth) {
        super(afs, afAuth, 'tasks', ref => ref.orderBy('dueDate'));
    }

    create(task: Pick<ITask, 'title' | 'subjectId' | 'description' | 'dueDate' | 'priority'>): string {
        return this.add({
            ...task,
            done: false,
            items: [],
            reminders: null,
            remindersEnabled: true,
            sentReminders: [],
            createdAt: new Date()
        });
    }

    /** Si cambia la fecha de entrega, los recordatorios vuelven a quedar pendientes. */
    update(id: string, changes: Partial<ITask>): void {
        if (changes.dueDate) { changes = { ...changes, sentReminders: [] }; }
        super.update(id, changes);
    }

    protected fromDoc(data: any, id: string): ITask {
        return {
            ...data,
            id,
            items: data.items || [],
            reminders: Array.isArray(data.reminders) ? data.reminders : null,
            remindersEnabled: data.remindersEnabled !== false,
            sentReminders: data.sentReminders || [],
            dueDate: data.dueDate && data.dueDate.toDate ? data.dueDate.toDate() : data.dueDate,
            createdAt: data.createdAt && data.createdAt.toDate ? data.createdAt.toDate() : data.createdAt
        };
    }
}
