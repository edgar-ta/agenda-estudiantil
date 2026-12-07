import { Injectable } from '@angular/core';
import { AngularFirestore } from 'angularfire2/firestore';
import { AngularFireAuth } from 'angularfire2/auth';
import { Observable, of } from 'rxjs';
import { map, shareReplay, switchMap } from 'rxjs/operators';
import { DEFAULT_SETTINGS, IReminderSettings } from '../structures/settings';

/** Configuración general de recordatorios del usuario (users/{uid}.settings). */
@Injectable()
export class SettingsService {

    readonly settings$: Observable<IReminderSettings>;

    constructor(private afs: AngularFirestore, private afAuth: AngularFireAuth) {
        this.settings$ = afAuth.authState.pipe(
            switchMap(user => user
                ? afs.doc<any>(`users/${user.uid}`).valueChanges().pipe(
                    map(doc => ({ ...DEFAULT_SETTINGS, ...(doc && doc.settings) })))
                : of(DEFAULT_SETTINGS)),
            shareReplay(1)
        );
    }

    /** Sin await: con persistencia offline se confirma al volver la conexión. */
    save(settings: IReminderSettings): void {
        const user = this.afAuth.auth.currentUser;
        if (!user) { return; }
        this.afs.doc(`users/${user.uid}`).set({ settings }, { merge: true })
            .catch(error => console.error('No se pudo guardar la configuración.', error));
    }
}
