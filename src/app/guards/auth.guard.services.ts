import { Inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformServer } from '@angular/common';
import { CanActivate, Router } from '@angular/router';
import { Observable, of } from 'rxjs';
import { AngularFireAuth } from 'angularfire2/auth';
import { map, take, tap } from 'rxjs/operators';

@Injectable()
export class AuthGuards implements CanActivate {

    constructor(private afAuth: AngularFireAuth,
                private router: Router,
                @Inject(PLATFORM_ID) private platformId: Object) {}

    canActivate(): Observable<boolean> {
        // En SSR no hay sesión: se renderiza el "cascarón" y el navegador decide al hidratar.
        if (isPlatformServer(this.platformId)) { return of(true); }

        return this.afAuth.authState.pipe(
            take(1),
            map(user => !!user),
            tap(authenticated => {
                if (!authenticated) { this.router.navigate(['/login']); }
            })
        );
    }
}
