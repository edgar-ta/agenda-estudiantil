import { Injectable } from '@angular/core';
import { AngularFirestore } from 'angularfire2/firestore';
import * as firebase from 'firebase/app';
import 'firebase/firestore';

@Injectable()
export class UserService {

    constructor(private afs: AngularFirestore) {}

    /** Crea o actualiza el perfil sin borrar campos existentes (p. ej. fcmTokens). */
    upsert(user: firebase.User): Promise<void> {
        return this.doc(user.uid).set({
            uid: user.uid,
            email: user.email,
            name: user.displayName
        }, { merge: true });
    }

    addToken(uid: string, token: string): Promise<void> {
        return this.doc(uid).set({
            fcmTokens: firebase.firestore.FieldValue.arrayUnion(token)
        }, { merge: true });
    }

    removeToken(uid: string, token: string): Promise<void> {
        return this.doc(uid).set({
            fcmTokens: firebase.firestore.FieldValue.arrayRemove(token)
        }, { merge: true });
    }

    private doc(uid: string) {
        return this.afs.collection('users').doc(uid).ref;
    }
}
