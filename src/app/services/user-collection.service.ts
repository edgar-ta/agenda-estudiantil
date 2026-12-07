import { AngularFirestore, AngularFirestoreCollection, QueryFn } from 'angularfire2/firestore';
import { AngularFireAuth } from 'angularfire2/auth';
import { Observable, of } from 'rxjs';
import { map, shareReplay, switchMap } from 'rxjs/operators';

/**
 * Colección users/{uid}/{name} del usuario actual.
 *
 * Con la persistencia offline de Firestore, la promesa de una escritura no se resuelve
 * hasta que el servidor la confirma; por eso los IDs se generan en el cliente y las
 * escrituras no se esperan para actualizar la interfaz (el caché local la refleja al instante).
 */
export abstract class UserCollectionService<T extends { id?: string }> {

    readonly items$: Observable<T[]>;

    constructor(protected afs: AngularFirestore,
                protected afAuth: AngularFireAuth,
                private name: string,
                queryFn?: QueryFn) {
        this.items$ = afAuth.authState.pipe(
            switchMap(user => {
                if (!user) { return of([] as T[]); }
                return this.afs.collection<T>(this.path(user.uid), queryFn).snapshotChanges().pipe(
                    map(actions => actions.map(a => this.fromDoc(a.payload.doc.data(), a.payload.doc.id)))
                );
            }),
            shareReplay(1)
        );
    }

    get(id: string): Observable<T | undefined> {
        return this.items$.pipe(map(items => items.find(i => i.id === id)));
    }

    add(item: T): string {
        const id = this.afs.createId();
        this.report(this.collection().doc(id).set(this.toDoc(item)));
        return id;
    }

    update(id: string, changes: Partial<T>): void {
        this.report(this.collection().doc(id).update(this.toDoc(changes)));
    }

    remove(id: string): void {
        this.report(this.collection().doc(id).delete());
    }

    protected collection(): AngularFirestoreCollection<T> {
        const user = this.afAuth.auth.currentUser;
        if (!user) { throw new Error('Se requiere una sesión iniciada para modificar datos.'); }
        return this.afs.collection<T>(this.path(user.uid));
    }

    /** Convierte un documento de Firestore al modelo (p. ej. Timestamp -> Date). */
    protected fromDoc(data: any, id: string): T {
        return { ...data, id };
    }

    /** Firestore no acepta `undefined` ni guardamos el id dentro del documento. */
    protected toDoc(item: Partial<T>): any {
        const doc: any = {};
        Object.keys(item).forEach(key => {
            const value = (item as any)[key];
            if (key !== 'id' && value !== undefined) { doc[key] = value; }
        });
        return doc;
    }

    protected report(write: Promise<any>): void {
        write.catch(error => console.error(`Error al guardar en "${this.name}".`, error));
    }

    private path(uid: string): string {
        return `users/${uid}/${this.name}`;
    }
}
