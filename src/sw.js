/*
 * Service worker combinado de la app.
 *  1. Angular (ngsw-worker.js): caché de la app para que abra sin conexión.
 *     Solo existe en builds de producción; en `ng serve` se omite.
 *  2. Firebase Cloud Messaging: recordatorios en segundo plano (ver más abajo).
 */
try {
  importScripts('ngsw-worker.js');
} catch (e) {
  console.warn('[sw] ngsw-worker.js no está disponible (¿modo desarrollo?).');
}

/*
 * Firebase Cloud Messaging (SDK compat desde la CDN).
 * La Cloud Function envía mensajes solo con `data` (sin `notification`) para que ni
 * ngsw ni FCM muestren la notificación por su cuenta: la mostramos aquí una sola vez.
 */
var params = new URL(self.location.href).searchParams;
var firebaseConfig = {
  apiKey: params.get('apiKey'),
  authDomain: params.get('authDomain'),
  projectId: params.get('projectId'),
  messagingSenderId: params.get('messagingSenderId'),
  appId: params.get('appId')
};

if (firebaseConfig.apiKey && firebaseConfig.messagingSenderId) {
  try {
    var sdk = 'https://www.gstatic.com/firebasejs/' + (params.get('v') || '10.14.1');
    importScripts(sdk + '/firebase-app-compat.js', sdk + '/firebase-messaging-compat.js');
    firebase.initializeApp(firebaseConfig);
    firebase.messaging().onBackgroundMessage(function (payload) {
      var data = payload.data || {};
      return self.registration.showNotification(data.title || 'Agenda Estudiantil', {
        body: data.body || '',
        icon: '/assets/icons/icon-192.png',
        badge: '/assets/icons/icon-192.png',
        tag: data.tag || undefined,
        data: { url: data.url || '/' }
      });
    });
  } catch (e) {
    console.warn('[sw] No se pudo iniciar Firebase Messaging.', e);
  }
}

// Al tocar la notificación: enfocar la app abierta y navegar, o abrir una ventana nueva.
self.addEventListener('notificationclick', function (event) {
  var url = event.notification.data && event.notification.data.url;
  if (!url) { return; }
  event.notification.close();
  var target = new URL(url, self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (windows) {
      for (var i = 0; i < windows.length; i++) {
        var client = windows[i];
        if (new URL(client.url).origin === self.location.origin && 'focus' in client) {
          return client.focus().then(function (focused) {
            return focused && 'navigate' in focused ? focused.navigate(target) : focused;
          });
        }
      }
      return self.clients.openWindow(target);
    })
  );
});
