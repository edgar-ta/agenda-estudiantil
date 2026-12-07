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
            reminderSent: false,
            createdAt: new Date()
        });
    }

    /** Si cambia la fecha de entrega, el recordatorio vuelve a quedar pendiente. */
    update(id: string, changes: Partial<ITask>): void {
        if (changes.dueDate) { changes = { ...changes, reminderSent: false }; }
        super.update(id, changes);
    }

    protected fromDoc(data: any, id: string): ITask {
        return {
            ...data,
            id,
            items: data.items || [],
            dueDate: data.dueDate && data.dueDate.toDate ? data.dueDate.toDate() : data.dueDate,
            createdAt: data.createdAt && data.createdAt.toDate ? data.createdAt.toDate() : data.createdAt
        };
    }
}
