import { Injectable } from "@angular/core";
import { AngularFirestore, AngularFirestoreCollection, DocumentChangeAction } from "angularfire2/firestore";
import { ITodo, TStatus } from "../structures/todos";
import * as firebase from "firebase";
import { Observable } from "rxjs";
import { map, share } from "rxjs/operators";

export interface TodoCounts {
    pending: number;
    completed: number;
}

@Injectable()
export class TodoService{
    private collection! : AngularFirestoreCollection<ITodo>;
    private ref! : Observable<DocumentChangeAction<ITodo>[]>
    private listId! : string;
    constructor(private afs : AngularFirestore){}

    getCounts(listId: string): Observable<TodoCounts> {
        return this.afs.collection('lists')
            .doc(listId)
            .collection<ITodo>('todos')
            .valueChanges()
            .pipe(
                map(todos => todos.reduce((counts, todo) => {
                    if (todo.status === TStatus.Created) {
                        counts.pending++;
                    } else if (todo.status === TStatus.Completed) {
                        counts.completed++;
                    }
                    return counts;
                }, { pending: 0, completed: 0 }))
            );
    }

    setCollection(listId : string){
        this.listId=listId;
        this.collection=this.afs.collection('lists')
        .doc(listId)
        .collection('todos', (ref)=>{
            return ref.where('status', '==', 0)
        });
        this.ref = this.collection.snapshotChanges().pipe(share());
    }
    getFromList(listId: string): Observable<ITodo[]>{
        if(!this.collection || this.listId !== listId){
            this.setCollection(listId);
        }
        return this.ref.pipe(
            map(actions =>
                actions.map(item =>{
                    const data = item.payload.doc.data() as ITodo;
                    const id = item.payload.doc.id;
                    
                    return{...data, id} as ITodo;
                })
            )
        )
    }
    add(listId : string, todo : ITodo) : Promise<any>{
        if(!this.collection || this.listId != listId)this.setCollection(listId);
        const createdAt = firebase.firestore.FieldValue.serverTimestamp();
        todo.createdAt=createdAt;
        return this.collection.add(todo);
    }
    update(listId: string, todo: ITodo):Promise<void>{
        if(!this.collection || this.listId != listId)this.setCollection(listId);

        return this.collection.doc(todo.id!).update({status: todo.status});
    }
}