import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AngularFireAuth } from 'angularfire2/auth';
import { AuthService } from '../services/auth.services';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html'
})
export class AppComponent {

  constructor(public afAuth: AngularFireAuth,
              private auth: AuthService,
              private router: Router) {}

  logout() {
    this.auth.logout().then(() => this.router.navigate(['/login']));
  }
}
