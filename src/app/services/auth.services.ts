import { Injectable } from "@angular/core";
import { AngularFireAuth } from "angularfire2/auth";

import * as firebase from 'firebase/app';
import 'firebase/auth';

import { Observable } from "rxjs";
import { map, take, filter } from "rxjs/operators";

import { IUser } from "../structures/users";
import { UserServices } from "./user.sevice";
@Injectable()
export class AuthService{

    constructor(private afAuth : AngularFireAuth, private userS:UserServices){}

    getUser(): Observable<IUser> {
        return this.afAuth.authState.pipe(
        take(1),
        filter(user => !!user),
        map(user => user as IUser)
);
}

    login() : Promise<void>{
      return  this.afAuth.auth.signInWithPopup(new firebase.auth.GoogleAuthProvider())
        .then(result=>{
            return this.userS.add({uid: result.user!.uid, email: result.user!.email! })
        }).catch(console.log);
    }
}