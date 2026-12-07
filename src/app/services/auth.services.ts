import { Inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { AngularFireAuth } from 'angularfire2/auth';
import * as firebase from 'firebase/app';
import 'firebase/auth';
import { UserService } from './user.service';

@Injectable()
export class AuthService {

    constructor(private afAuth: AngularFireAuth,
                private users: UserService,
                @Inject(PLATFORM_ID) platformId: Object) {
        if (isPlatformBrowser(platformId)) {
            // Cubre tanto el popup como el redirect (útil en la PWA instalada).
            this.afAuth.authState.subscribe(user => {
                if (user) { this.users.upsert(user).catch(console.error); }
            });
        }
    }

    login(): Promise<any> {
        const provider = new firebase.auth.GoogleAuthProvider();
        return this.afAuth.auth.signInWithPopup(provider).catch(error => {
            const popupUnavailable = ['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'];
            if (popupUnavailable.indexOf(error.code) >= 0) {
                return this.afAuth.auth.signInWithRedirect(provider);
            }
            throw error;
        });
    }

    logout(): Promise<void> {
        return this.afAuth.auth.signOut();
    }
}
