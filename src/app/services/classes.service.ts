import { Injectable } from '@angular/core';
import { AngularFirestore } from 'angularfire2/firestore';
import { AngularFireAuth } from 'angularfire2/auth';
import { take } from 'rxjs/operators';
import { IClassBlock } from '../structures/class-block';
import { UserCollectionService } from './user-collection.service';
import { minutesOf } from '../shared/dates';

@Injectable()
export class ClassesService extends UserCollectionService<IClassBlock> {
    constructor(afs: AngularFirestore, afAuth: AngularFireAuth) {
        super(afs, afAuth, 'classes');
    }

    /** Elimina todos los bloques de una materia. */
    removeBySubject(subjectId: string): void {
        this.items$.pipe(take(1)).subscribe(blocks => {
            blocks.filter(b => b.subjectId === subjectId).forEach(b => this.remove(b.id!));
        });
    }

    static sort(blocks: IClassBlock[]): IClassBlock[] {
        return blocks.slice().sort((a, b) =>
            a.dayOfWeek - b.dayOfWeek || minutesOf(a.start) - minutesOf(b.start));
    }
}
