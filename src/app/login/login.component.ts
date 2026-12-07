import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AngularFireAuth } from 'angularfire2/auth';
import { filter, take } from 'rxjs/operators';
import { AuthService } from '../services/auth.services';

@Component({
    selector: 'app-login',
    templateUrl: 'login.component.html'
})
export class LoginComponent implements OnInit {

    loading = false;
    error = '';

    constructor(private auth: AuthService, private afAuth: AngularFireAuth, private router: Router) {}

    ngOnInit(): void {
        // Si ya hay sesión (o se vuelve de un redirect), ir directo a la app.
        this.afAuth.authState.pipe(filter(user => !!user), take(1))
            .subscribe(() => this.router.navigate(['/']));
    }

    login() {
        this.loading = true;
        this.error = '';
        this.auth.login()
            .catch(() => this.error = 'No se pudo iniciar sesión. Inténtalo de nuevo.')
            .then(() => this.loading = false);
    }
}
