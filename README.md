# Agenda Estudiantil

PWA para estudiantes: horario de clases semanal, tareas con checklist de pendientes y
recordatorios push con Firebase Cloud Messaging.

- **Hoy** (`/`): clases del día en línea de tiempo, entregas del día, atrasadas y próximos 7 días (`?fecha=YYYY-MM-DD` para otro día).
- **Horario** (`/horario`): vista semanal L–V o L–D, con navegación entre semanas. Arrastra (o toca) un espacio libre para crear una clase y asignarla a una materia existente o nueva.
- **Materias** (`/materias`): materias con color, profesor y salón, y sus bloques semanales con periodo de vigencia.
- **Tareas** (`/tareas`): filtros por estado y materia; detalle editable desde su encabezado, checklist y barra de progreso.
- **Recordatorios** (`/ajustes`): tareas 2 días, 1 día, 3 h, 1 h, 30, 15 o 5 min antes (varios a la vez); clases 10 o 5 min antes. Cada tarea y cada materia puede usar la configuración general, personalizarla o desactivar sus avisos.
- **Offline**: la app abre sin conexión (service worker) y se puede leer y editar; Firestore sincroniza al volver la red.

## Arquitectura

| Parte | Tecnología | Dónde corre |
|---|---|---|
| App | Angular 7.1, angularfire2 5 / Firebase 5 | Vercel (sitio estático) |
| PWA | `@angular/service-worker` + `src/sw.js` (SW combinado: ngsw + FCM) | Navegador |
| Push | SDK compat de Firebase 10 cargado desde la CDN (página y SW) | Navegador |
| Datos y login | Firestore + Firebase Authentication (Google) | Firebase |
| Recordatorios | Cloud Function `sendReminders` (Node 24), cada 2 min | Firebase (plan Blaze) |
| SSR (opcional) | Angular Universal + Express (`server.ts`) | Solo local |

## Versiones de Node

| Tarea | Node |
|---|---|
| App Angular (`npm start`, `build:ssr`, `build:vercel`) | **14** (Angular 7 no funciona con Node moderno) |
| Cloud Functions y **CLI de Firebase** | **≥ 20** (`functions/` declara Node 24; tu gestor cambia de versión al entrar a esa carpeta) |
| CLI de Vercel | **≥ 18** |

Con nvm: `nvm use 14.21.3` / `nvm use 24.22.3`. Vuelve siempre a Node 14 para trabajar en la app.

## Configuración de Firebase (una sola vez)

1. **Credenciales**: pega la configuración web del proyecto en
   [`src/environments/firebase.config.ts`](src/environments/firebase.config.ts)
   (Consola > Configuración del proyecto > Tus apps > SDK). Es el único lugar; el service worker la recibe desde ahí.
2. **Clave VAPID**: Consola > Configuración del proyecto > Cloud Messaging > *Certificados push web* > Generar par de claves.
   Copia la clave pública en `fcmVapidKey` del mismo archivo.
3. **Authentication**: habilita el proveedor *Google* (ver [Autenticación en producción](#autenticación-en-producción)).
4. **Firestore**: crea la base de datos (modo producción).
5. **Plan Blaze**: necesario para Cloud Functions y Cloud Scheduler.
6. **Proyecto del CLI**: el ID del proyecto va en `.firebaserc` (o ejecuta `firebase use --add`).

### Desplegar reglas, índices y la función

Desde la carpeta `functions/` (usa Node 24 automáticamente):

```bash
cd functions
npm install
firebase login
firebase deploy --only firestore:rules,firestore:indexes,functions
```

Los índices `collectionGroup` tardan unos minutos en construirse; mientras tanto la función registra errores
`FAILED_PRECONDITION`. Revisa con `firebase functions:log --only sendReminders`.

## Desarrollo local

```bash
npm install
npm start               # http://localhost:4200 (sin caché offline: ngsw solo existe en producción)
npm run build:ssr       # build de producción con SSR (cliente + servidor)
npm run serve:ssr       # http://localhost:4000 con SSR, service worker y caché offline
```

Para probar la PWA y las notificaciones usa una build de producción (`build:ssr` + `serve:ssr`): los service
workers requieren `localhost` o HTTPS. En Chrome DevTools > Application puedes revisar el manifest, el service
worker y simular *Offline*.

### Probar las notificaciones

1. Activa la campana en la app y acepta el permiso (debe quedar en `users/{uid}.fcmTokens`).
2. Crea una clase que empiece en los próximos 10 minutos, o una tarea que venza dentro de alguna de tus anticipaciones.
3. Espera la siguiente ejecución (cada 2 min) o fuerza una: Google Cloud > Cloud Scheduler >
   job `firebase-schedule-sendReminders-us-central1` > *Forzar ejecución*.
4. Con la pestaña visible el aviso aparece dentro de la app; con la pestaña en segundo plano o cerrada, como
   notificación del sistema. Si no llega nada, revisa el permiso del sitio y que Windows no esté en *No molestar*.

La campana se activa **por sitio y por navegador**: activarla en `localhost` no registra el sitio de Vercel.
En los logs (`firebase functions:log --only sendReminders`), cada ejecución indica cuántas clases y tareas
encontró (`classesFound`, `tasksFound`), cuántas todavía no alcanzan su anticipación (`classesNotYet`,
`tasksNotYet`), cuántas tienen los avisos desactivados y cuántos avisos se omitieron porque el usuario no
tiene ningún dispositivo con la campana activada (`skippedNoTokens`).

## Despliegue en Vercel (sitio estático)

Angular 7 no compila con las versiones de Node que ofrece Vercel, así que el build se hace localmente
y se sube solo el resultado con `vercel deploy --prebuilt`. En Vercel no hay SSR; la PWA, el login,
Firestore y las notificaciones funcionan igual porque se ejecutan en el navegador y en Firebase.

- `npm run build:vercel` → `ng build --prod` + `tools/vercel-output.js`, que genera `.vercel/output`
  (Build Output API v3): fallback a `index.html` para las rutas de la app, `no-cache` para el service
  worker y el manifest, y caché de un año para los archivos con hash.
- `vercel.json` desactiva los despliegues automáticos por Git (el build remoto fallaría).
- Proyecto de Vercel: **`agenda-estudiantil`** (enlazado en `.vercel/`, que no se versiona).

**Enlazar (una sola vez por equipo de cómputo):**

```bash
nvm use 24.22.3
npx vercel@latest login
npx vercel@latest link        # elige el proyecto agenda-estudiantil
nvm use 14.21.3
```

**Cada despliegue:**

```bash
npm run build:vercel                          # con Node 14
nvm use 24.22.3
npx vercel@latest deploy --prebuilt --prod
nvm use 14.21.3
```

## Autenticación en producción

El login es con Google mediante Firebase Authentication (popup; si el navegador bloquea el popup, redirect).
Para que funcione en el dominio de Vercel:

1. **Dominios autorizados (obligatorio)**: Firebase Console > Authentication > Configuración >
   *Dominios autorizados* > *Agregar dominio*: el dominio de producción de Vercel
   **`agenda-estudiantil-hazel.vercel.app`**. Para confirmarlo: Vercel > proyecto > *Domains*, o
   `npx vercel@latest inspect <url-del-deploy>` (sección *Aliases*). No supongas el dominio por el nombre del
   proyecto: `agenda-estudiantil.vercel.app` pertenece a otra app ajena a este proyecto.
   Sin esto, el login falla con `auth/unauthorized-domain`.
   - Se agrega solo el nombre de dominio, sin `https://` ni rutas.
   - No admite comodines: las URLs de *preview* de Vercel (`agenda-estudiantil-<hash>-….vercel.app`) no
     funcionarán salvo que las agregues una por una. Prueba el login en el dominio de producción.
   - Si después usas un dominio propio, agrégalo también.
2. **Proveedor de Google habilitado**: Authentication > *Método de acceso* > Google, con un correo de soporte.
3. **Restricciones de la API key (solo si las configuraste)**: si en Google Cloud > APIs y servicios >
   Credenciales la *Browser key* tiene restricción por sitios web (HTTP referrers), agrega
   `https://agenda-estudiantil-hazel.vercel.app/*`. Si no tiene restricciones, no hay nada que hacer.

No hace falta tocar el cliente OAuth de Google Cloud: el inicio de sesión pasa por
`<proyecto>.firebaseapp.com/__/auth/handler`, que Firebase ya tiene registrado.

**Limitación conocida:** el `authDomain` es `firebaseapp.com`, distinto del dominio de Vercel. En navegadores
que bloquean el almacenamiento de terceros (Safari, y Chrome en modo estricto), el inicio de sesión por
*redirect* puede no completarse; el *popup*, que es el método principal, sí funciona. Si fuera necesario, la
solución es servir `/__/auth/*` desde el propio dominio (rewrite en Vercel hacia `firebaseapp.com`) y usar ese
dominio como `authDomain`.

## Modelo de datos (Firestore)

```
users/{uid}                 { uid, email, name, fcmTokens: string[],
                              settings: { taskLeads: number[] (min), classLead: 5|10 } }
users/{uid}/subjects/{id}   { name, teacher, room, color, classReminder: 5|10|null, remindersEnabled }
users/{uid}/classes/{id}    { subjectId, dayOfWeek (1=lun…7=dom), start "HH:mm", end "HH:mm",
                              termStart "YYYY-MM-DD"|null, termEnd|null, lastNotifiedDate? }
users/{uid}/tasks/{id}      { subjectId|null, title, description, dueDate, priority (alta|media|baja),
                              done, items: [{ text, done }], createdAt,
                              reminders: number[]|null (null = ajustes), remindersEnabled,
                              sentReminders: number[] (los escribe la función) }
```

Las reglas (`firestore.rules`) solo permiten a cada usuario leer y escribir su propio árbol `users/{uid}`.

## Notas técnicas

- **FCM desde la CDN**: Firebase 5 (el que usa angularfire2) ya no puede registrar tokens, así que la mensajería
  usa el SDK compat 10.x (`FIREBASE_COMPAT_VERSION` en `src/app/shared/sw-registration.ts`).
- **Mensajes solo-data**: ngsw y el SDK de FCM mostrarían cada uno su propia notificación si el mensaje trae
  `notification`; por eso la función envía solo `data` y `sw.js` muestra la notificación una vez.
- **Escrituras offline**: con persistencia, la promesa de una escritura no se resuelve hasta que el servidor
  la confirma; los IDs se generan en el cliente y la UI no espera esas promesas.
- **SSR y grpc**: `@firebase/firestore` 5 fija `grpc@1.20.0`, sin binario para Node ≥ 12. `server.ts` lo sustituye
  por un stub si no carga; el SSR nunca consulta Firestore (no hay sesión en el servidor).
- **Íconos**: generados con `node tools/make-icons.js src/assets/icons`.
