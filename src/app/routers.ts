import { Routes } from '@angular/router';
import { AuthGuards } from './guards/auth.guard.services';
import { LoginComponent } from './login/login.component';
import { SubjectsComponent } from './subjects/subjects.component';
import { SubjectDetailComponent } from './subjects/detail/subject-detail.component';

export const routes: Routes = [
    { path: 'login', component: LoginComponent },
    { path: 'materias', component: SubjectsComponent, canActivate: [AuthGuards] },
    { path: 'materias/:id', component: SubjectDetailComponent, canActivate: [AuthGuards] },
    { path: '', redirectTo: 'materias', pathMatch: 'full' },
    { path: '**', redirectTo: '' }
];
