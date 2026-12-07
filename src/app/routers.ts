import { HomeComponent } from "./home/home.component";
import {AuthGuards} from './guards/auth.guard.services';
import { ListCreatorComponent } from './creator/list.creator.component';
import { LoginComponent } from "./login/login.component";
import { ListComponent } from "./creator/list/list.component";

export const routes = [
      { path: '', component: HomeComponent, pathMatch: 'full', CanActivate:[AuthGuards]},
      { path: 'login', component: LoginComponent},
      {path: 'new', component:ListCreatorComponent,CanActivate:[AuthGuards]},
     { path: 'lists/:id', component: ListComponent},
    ]