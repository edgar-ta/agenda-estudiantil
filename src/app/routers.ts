import { Routes } from '@angular/router';
import { AuthGuards } from './guards/auth.guard.services';
import { LoginComponent } from './login/login.component';
import { TodayComponent } from './today/today.component';
import { ScheduleComponent } from './schedule/schedule.component';
import { TasksComponent } from './tasks/tasks.component';
import { TaskDetailComponent } from './tasks/detail/task-detail.component';
import { SubjectsComponent } from './subjects/subjects.component';
import { SubjectDetailComponent } from './subjects/detail/subject-detail.component';

export const routes: Routes = [
    { path: 'login', component: LoginComponent },
    { path: '', component: TodayComponent, pathMatch: 'full', canActivate: [AuthGuards] },
    { path: 'horario', component: ScheduleComponent, canActivate: [AuthGuards] },
    { path: 'materias', component: SubjectsComponent, canActivate: [AuthGuards] },
    { path: 'materias/:id', component: SubjectDetailComponent, canActivate: [AuthGuards] },
    { path: 'tareas', component: TasksComponent, canActivate: [AuthGuards] },
    { path: 'tareas/:id', component: TaskDetailComponent, canActivate: [AuthGuards] },
    { path: '**', redirectTo: '' }
];
