import { Routes } from '@angular/router';
import { AuthGuards } from './guards/auth.guard.services';
import { LoginComponent } from './login/login.component';

export const routes: Routes = [
    { path: 'login', component: LoginComponent },
    { path: '**', redirectTo: 'login' }
];
