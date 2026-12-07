import 'zone.js/dist/zone-node';
import { enableProdMode } from '@angular/core';

// Express Engine
import { ngExpressEngine } from '@nguniversal/express-engine';
// Import module map for lazy loading
import { provideModuleMap } from '@nguniversal/module-map-ngfactory-loader';

import * as express from 'express';
import { join } from 'path';

// grpc 1.20.0 (versión fija de @firebase/firestore 5) no trae binario para Node >= 12.
// El SSR nunca abre conexiones a Firestore (en el servidor no hay sesión ni consultas),
// así que si el binario no carga se sustituye por un stub que solo falla si alguien lo usa.
try {
  require('grpc');
} catch (error) {
  const Module = require('module');
  const unavailable = () => { throw new Error('grpc no está disponible en el servidor SSR.'); };
  const grpcStub = { load: unavailable, Metadata: unavailable, credentials: { createSsl: unavailable, createInsecure: unavailable } };
  const originalLoad = Module._load;
  Module._load = function (request: string, ...rest: any[]) {
    return request === 'grpc' ? grpcStub : originalLoad.call(this, request, ...rest);
  };
  console.warn('[ssr] grpc no disponible para esta versión de Node; se usa un stub (Firestore no se usa en SSR).');
}

// Faster server renders w/ Prod mode (dev mode never needed)
enableProdMode();

// Express server
const app = express();

const PORT = process.env.PORT || 4000;
const DIST_FOLDER = join(process.cwd(), 'dist');

// * NOTE :: leave this as require() since this file is built Dynamically from webpack
const { AppServerModuleNgFactory, LAZY_MODULE_MAP } = require('./server/main');

// Our Universal express-engine (found @ https://github.com/angular/universal/tree/master/modules/express-engine)
app.engine('html', ngExpressEngine({
  bootstrap: AppServerModuleNgFactory,
  providers: [
    provideModuleMap(LAZY_MODULE_MAP)
  ]
}));

app.set('view engine', 'html');
app.set('views', join(DIST_FOLDER, 'browser'));

// Example Express Rest API endpoints
// app.get('/api/**', (req, res) => { });

// El service worker y el manifest nunca deben quedar en caché HTTP: de lo contrario
// la PWA no detecta versiones nuevas.
const NO_CACHE_FILES = ['/sw.js', '/ngsw-worker.js', '/ngsw.json', '/safety-worker.js',
  '/worker-basic.min.js', '/manifest.webmanifest'];
app.get(NO_CACHE_FILES, express.static(join(DIST_FOLDER, 'browser'), {
  setHeaders: res => res.setHeader('Cache-Control', 'no-cache')
}));

// Server static files from /browser
app.get('*.*', express.static(join(DIST_FOLDER, 'browser'), {
  maxAge: '1y'
}));

// All regular routes use the Universal engine
app.get('*', (req, res) => {
  res.render('index', { req });
});

// Start up the Node server
app.listen(PORT, () => {
  console.log(`Node Express server listening on http://localhost:${PORT}`);
});
