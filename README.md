# Agenda Estudiantil

PWA para estudiantes: horario de clases semanal, tareas con checklist de pendientes y
recordatorios push con Firebase Cloud Messaging.

- **Hoy** (`/`): clases del día en línea de tiempo, entregas del día, atrasadas y próximos 7 días (`?fecha=YYYY-MM-DD` para otro día).
- **Horario** (`/horario`): vista semanal L–V o L–D, con navegación entre semanas. Arrastra (o toca) un espacio libre para crear una clase y asignarla a una materia existente o nueva.
- **Materias** (`/materias`): materias con color, profesor y salón, y sus bloques semanales con periodo de vigencia.
- **Tareas** (`/tareas`): filtros por estado y materia; detalle editable desde su encabezado, checklist y barra de progreso.
- **Recordatorios** (`/ajustes`): tareas 2 días, 1 día, 3 h, 1 h, 30, 15 o 5 min antes (varios a la vez); clases 10 o 5 min antes. Cada tarea y cada materia puede usar la configuración general, personalizarla o desactivar sus avisos.
- **Offline**: la app abre sin conexión (service worker) y se puede leer y editar; Firestore sincroniza al volver la red.

## Stack

| Parte | Tecnología |
|---|---|
| App | Angular 7.1 + Angular Universal (SSR con Express), angularfire2 5 / Firebase 5 |
| PWA | `@angular/service-worker` + `src/sw.js` (SW combinado: ngsw + FCM) |
| Push | SDK compat de Firebase 10 cargado desde la CDN (página y SW) |
| Backend | Cloud Functions (Node 24) programada cada 2 min, Firestore |

## Configuración de Firebase (una sola vez)

1. **Credenciales**: pega la configuración web de tu proyecto en
   [`src/environments/firebase.config.ts`](src/environments/firebase.config.ts)
   (Consola > Configuración del proyecto > Tus apps > SDK). Es el único lugar; el service worker la recibe desde ahí.
2. **Clave VAPID**: Consola > Configuración del proyecto > Cloud Messaging > *Certificados push web* > Generar par de claves.
   Copia la clave pública en `fcmVapidKey` del mismo archivo.
3. **Authentication**: habilita el proveedor *Google* y agrega tus dominios en *Dominios autorizados* (`localhost` ya viene).
4. **Firestore**: crea la base de datos (modo producción).
5. **Plan Blaze**: necesario para Cloud Functions y Cloud Scheduler.
6. **Proyecto del CLI**: reemplaza `REEMPLAZAR_CON_TU_PROYECTO_BLAZE` en `.firebaserc` (o ejecuta `firebase use --add`).

### Desplegar reglas, índices y la función

```bash
firebase login
firebase deploy --only firestore:rules,firestore:indexes
cd functions && npm install && cd ..
firebase deploy --only functions
```

Los índices `collectionGroup` tardan unos minutos en construirse; mientras tanto la función registra errores
`FAILED_PRECONDITION` en los logs (`firebase functions:log`).

## Desarrollo

> **Versiones de Node:** la app (Angular 7) usa **Node 14**; `functions/` declara `"engines": {"node": "24"}`
> y tu gestor de versiones cambia a Node 24 automáticamente dentro de esa carpeta.

```bash
npm install
npm start               # http://localhost:4200 (sin caché offline: ngsw solo existe en producción)
npm run build:ssr       # build de producción (cliente + servidor)
npm run serve:ssr       # http://localhost:4000 con SSR, service worker y caché offline
```

Para probar la PWA y las notificaciones usa `build:ssr` + `serve:ssr` (los service workers requieren
`localhost` o HTTPS). En Chrome DevTools > Application puedes revisar el manifest, el service worker y simular *Offline*.

### Probar una notificación sin esperar al scheduler

1. Activa la campana en la app y acepta el permiso.
2. En Firestore, copia un token de `users/{uid}.fcmTokens`.
3. Envía un mensaje **solo con `data`** (`title`, `body`, `url`), por ejemplo con la Admin SDK
   o desde Google Cloud > Cloud Scheduler > *Forzar ejecución* del job de `sendReminders`
   teniendo una clase que empiece en los próximos 10 minutos.

## Despliegue en Vercel (sitio estático)

Angular 7 no compila con las versiones de Node que ofrece Vercel (necesita Node 14), así que el build
se hace localmente y se sube solo el resultado con `vercel deploy --prebuilt`. En Vercel no hay SSR;
la PWA, el login, Firestore y las notificaciones funcionan igual porque se ejecutan en el navegador
y en Cloud Functions.

- `npm run build:vercel` → `ng build --prod` + `tools/vercel-output.js`, que genera `.vercel/output`
  (Build Output API v3): fallback a `index.html` para las rutas de la app, `no-cache` para el service
  worker y el manifest, y caché de un año para los archivos con hash.
- `vercel.json` desactiva los despliegues automáticos por Git (el build remoto fallaría).

**Una sola vez** (el CLI de Vercel necesita Node ≥ 18):

```bash
nvm use 24.22.3
npx vercel@latest login
npx vercel@latest link        # elige el proyecto de Vercel existente
nvm use 14.21.3
```

En Firebase > Authentication > Configuración > **Dominios autorizados**, agrega el dominio de Vercel
(p. ej. `tu-proyecto.vercel.app`); si no, el login con Google falla en producción.

**Cada despliegue:**

```bash
npm run build:vercel                          # con Node 14
nvm use 24.22.3
npx vercel@latest deploy --prebuilt --prod
nvm use 14.21.3
```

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
