import { Component, Inject, OnDestroy, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { AngularFireAuth } from 'angularfire2/auth';
import { Subscription } from 'rxjs';
import { distinctUntilChanged, filter, map } from 'rxjs/operators';
import { AuthService } from '../services/auth.services';
import { MessagingService, PushMessage } from '../services/messaging.service';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html'
})
export class AppComponent implements OnDestroy {

  offline = false;
  toast: PushMessage | null = null;

  private subscriptions = new Subscription();
  private toastTimer: any;

  constructor(public afAuth: AngularFireAuth,
              private auth: AuthService,
              private messaging: MessagingService,
              private router: Router,
              @Inject(PLATFORM_ID) platformId: Object) {
    if (!isPlatformBrowser(platformId)) { return; }

    // Refresca el token de FCM al iniciar sesión (si ya había permiso).
    this.subscriptions.add(afAuth.authState.pipe(
      filter(user => !!user),
      map(user => user!.uid),
      distinctUntilChanged()
    ).subscribe(uid => messaging.sync(uid)));

    // Recordatorios recibidos con la app en primer plano.
    this.subscriptions.add(messaging.messages$.subscribe(message => {
      this.toast = message;
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => this.toast = null, 10000);
    }));

    this.offline = !navigator.onLine;
    const update = () => this.offline = !navigator.onLine;
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    this.subscriptions.add(() => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    });
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
    clearTimeout(this.toastTimer);
  }

  async logout(uid: string) {
    // Primero se quita el token: después de cerrar sesión las reglas ya no lo permiten.
    await this.messaging.disable(uid);
    await this.auth.logout();
    this.router.navigate(['/login']);
  }
}
