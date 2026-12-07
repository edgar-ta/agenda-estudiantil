import {BrowserModule} from '@angular/platform-browser';
import {NgModule} from '@angular/core';
import {RouterModule} from '@angular/router';
import {AppComponent} from './base/app.component';
import {HomeComponent} from './home/home.component';
import {TransferHttpCacheModule} from '@nguniversal/common';
import { environment } from '../environments/environment';
import { AngularFireModule } from 'angularfire2';
import {AngularFirestoreModule } from 'angularfire2/firestore';
import {AngularFireAuthModule}from 'angularfire2/auth';
import{routes} from './routers'
import{AuthGuards} from './guards/auth.guard.services'
import { AuthService } from './services/auth.services';
import{UserServices} from  './services/user.sevice';
import { LoginComponent } from './login/login.component';
import { ListCreatorComponent } from './creator/list.creator.component';
import { FormsModule } from '@angular/forms';
import{ListService}from './services/lists.service'
import { ListComponent } from './creator/list/list.component';
import { TodoCreatorComponent } from './todo/creator/todos.creator.component';
import { TodoService } from './services/todos.service';
import { TodoCardComponent } from './todo/card/todo.card.component';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { OwlDateTimeModule, OwlNativeDateTimeModule } from 'ng-pick-datetime';
@NgModule({
  declarations: [
    AppComponent,
    HomeComponent,
    LoginComponent,
    ListCreatorComponent,
    ListComponent,
    TodoCreatorComponent,
    TodoCardComponent
  ],
  imports: [

    
    BrowserModule.withServerTransition({appId: 'my-app'}),
    RouterModule.forRoot(routes),
    TransferHttpCacheModule,
    AngularFireModule.initializeApp(environment.firebase),
    AngularFireAuthModule,
    AngularFirestoreModule,
    FormsModule,
    BrowserAnimationsModule,
    OwlDateTimeModule, OwlNativeDateTimeModule
  ],
  providers: [AuthService, AuthGuards, UserServices, ListService, TodoService],
  bootstrap: [AppComponent]
})
export class AppModule { }
