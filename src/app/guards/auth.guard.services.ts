import { Injectable } from "@angular/core";
import { ActivatedRouteSnapshot, CanActivate, RouterStateSnapshot, Router } from "@angular/router";
import { Observable } from "rxjs";
import { AngularFireAuth } from "angularfire2/auth";
import { take, map, tap } from "rxjs/operators";
@Injectable()
export class AuthGuards implements CanActivate{

    constructor(private afAuth : AngularFireAuth, private router : Router){}


    canActivate( router : ActivatedRouteSnapshot, state : RouterStateSnapshot):Observable<boolean> {
        return this.afAuth.authState.pipe(take(1),map(user => !! user),
        tap((authenticated : boolean)=>{
            if(!authenticated)this.router.navigate(['/login'])
        })
    );
    }
}