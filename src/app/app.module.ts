import { BrowserModule } from '@angular/platform-browser';
import { NgModule, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { TransferHttpCacheModule } from '@nguniversal/common';
import { AngularFireModule } from 'angularfire2';
import { AngularFirestoreModule, EnablePersistenceToken, FirestoreSettingsToken } from 'angularfire2/firestore';
import { AngularFireAuthModule } from 'angularfire2/auth';

import { environment } from '../environments/environment';
import { routes } from './routers';
import { AuthGuards } from './guards/auth.guard.services';
import { AuthService } from './services/auth.services';
import { UserService } from './services/user.service';
import { SubjectsService } from './services/subjects.service';
import { ClassesService } from './services/classes.service';
import { TasksService } from './services/tasks.service';
import { MessagingService } from './services/messaging.service';
import { SettingsService } from './services/settings.service';
import { PushToggleComponent } from './shared/push-toggle.component';
import { AppComponent } from './base/app.component';
import { LoginComponent } from './login/login.component';
import { TaskRowComponent } from './shared/task-row.component';
import { TodayComponent } from './today/today.component';
import { ScheduleComponent } from './schedule/schedule.component';
import { ClassDialogComponent } from './schedule/class-dialog.component';
import { TaskFormComponent } from './shared/task-form.component';
import { TasksComponent } from './tasks/tasks.component';
import { TaskDetailComponent } from './tasks/detail/task-detail.component';
import { SettingsComponent } from './settings/settings.component';
import { LeadCheckboxesComponent } from './shared/lead-checkboxes.component';
import { SubjectFormComponent } from './shared/subject-form.component';
import { SubjectsComponent } from './subjects/subjects.component';
import { SubjectDetailComponent } from './subjects/detail/subject-detail.component';

@NgModule({
  declarations: [
    AppComponent,
    LoginComponent,
    SubjectFormComponent,
    TaskRowComponent,
    SettingsComponent,
    LeadCheckboxesComponent,
    PushToggleComponent,
    TaskFormComponent,
    TasksComponent,
    TaskDetailComponent,
    TodayComponent,
    ScheduleComponent,
    ClassDialogComponent,
    SubjectsComponent,
    SubjectDetailComponent
  ],
  imports: [
    BrowserModule.withServerTransition({ appId: 'agenda-estudiantil' }),
    RouterModule.forRoot(routes),
    TransferHttpCacheModule,
    AngularFireModule.initializeApp(environment.firebase),
    AngularFireAuthModule,
    AngularFirestoreModule,
    FormsModule,
    BrowserAnimationsModule
  ],
  providers: [
    // Persistencia offline (leer y escribir sin conexión) solo en el navegador; en SSR no aplica.
    { provide: EnablePersistenceToken, useFactory: isPlatformBrowser, deps: [PLATFORM_ID] },
    // timestampsInSnapshots ya es el comportamiento por defecto en Firebase 5.8+.
    { provide: FirestoreSettingsToken, useValue: {} },
    AuthService, AuthGuards, UserService, SubjectsService, ClassesService, TasksService, MessagingService, SettingsService],
  bootstrap: [AppComponent]
})
export class AppModule { }
