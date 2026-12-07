import { Injectable } from "@angular/core";
import { Observable, ReplaySubject } from "rxjs";
import { AngularFirestore, AngularFirestoreCollection } from "angularfire2/firestore";
import { AuthService } from "./auth.services";
import { IList } from "../structures/lista";
import * as firebase from 'firebase/app';
import { map } from "rxjs/operators";
@Injectable()
export class ListService{

    public uid! : string;
    public listsCollection! : AngularFirestoreCollection<IList>;
    private listsSubject = new ReplaySubject<IList[]>(1);
    public lists: Observable<IList[]> = this.listsSubject.asObservable();
    constructor(public afs : AngularFirestore, private auth : AuthService){
        this.auth.getUser().subscribe(user =>{
            this.uid=user.uid;

            if(this.uid)this.setCollection();
        })
    }
    setCollection(){
        this.listsCollection = this.afs.collection('users').doc(this.uid).collection<IList>('lists');

        this.listsCollection.snapshotChanges().pipe(
            map(actions =>
                actions.map(item=>{
                    const data = item.payload.doc.data() as IList;
                    const id = item.payload.doc.id;

                    return {...data, id}
                })
            )
        ).subscribe(
            lists => this.listsSubject.next(lists),
            error => console.error('No se pudieron cargar las listas.', error)
        );
    }
    add(list:IList):Promise<any>{
        if(!this.listsCollection)throw Error('Asignar un valor a la coleccion antes de tratar de guaradar un nuevo docuemnto');
    const createdAt = firebase.firestore.FieldValue.serverTimestamp();

    list.createdAt=createdAt;
    return this.listsCollection.add(list);
    }
}