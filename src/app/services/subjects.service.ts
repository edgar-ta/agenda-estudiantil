import { Injectable } from '@angular/core';
import { AngularFirestore } from 'angularfire2/firestore';
import { AngularFireAuth } from 'angularfire2/auth';
import { ISubject } from '../structures/subject';
import { UserCollectionService } from './user-collection.service';

@Injectable()
export class SubjectsService extends UserCollectionService<ISubject> {
    constructor(afs: AngularFirestore, afAuth: AngularFireAuth) {
        super(afs, afAuth, 'subjects', ref => ref.orderBy('name'));
    }
}
