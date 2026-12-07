// Genera .vercel/output (Build Output API v3) a partir de dist/browser para desplegar
// en Vercel como sitio estático con `vercel deploy --prebuilt`.
// Angular 7 no compila con las versiones de Node que ofrece Vercel, por eso el build es local.
// Compatible con Node 14 (sin fs.cpSync ni fs.rmSync).
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const source = path.join(root, 'dist', 'browser');
const output = path.join(root, '.vercel', 'output');

if (!fs.existsSync(path.join(source, 'ngsw.json'))) {
  console.error('No se encontró un build de producción en dist/browser (falta ngsw.json). Ejecuta primero: ng build --prod');
  process.exit(1);
}

function remove(dir) {
  if (!fs.existsSync(dir)) { return; }
  for (const entry of fs.readdirSync(dir)) {
    const p = path.join(dir, entry);
    if (fs.lstatSync(p).isDirectory()) { remove(p); } else { fs.unlinkSync(p); }
  }
  fs.rmdirSync(dir);
}

function copy(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from)) {
    const src = path.join(from, entry);
    const dest = path.join(to, entry);
    if (fs.lstatSync(src).isDirectory()) { copy(src, dest); } else { fs.copyFileSync(src, dest); }
  }
}

remove(output);
copy(source, path.join(output, 'static'));

const config = {
  version: 3,
  routes: [
    // El service worker y el manifest nunca deben quedar en caché: así la PWA detecta versiones nuevas.
    {
      src: '^/(sw\.js|ngsw-worker\.js|ngsw\.json|safety-worker\.js|worker-basic\.min\.js|manifest\.webmanifest)$',
      headers: { 'Cache-Control': 'no-cache' },
      continue: true
    },
    // Archivos con hash en el nombre (main.<hash>.js, fuentes, etc.): caché de un año.
    {
      src: '^/.+\.[0-9a-f]{16,}\.(js|css|woff2?|ttf|eot|svg)$',
      headers: { 'Cache-Control': 'public, max-age=31536000, immutable' },
      continue: true
    },
    { handle: 'filesystem' },
    // Rutas de la app (/horario, /tareas/:id, ...) -> index.html. Lo que tenga extensión y no exista da 404.
    { src: '^/[^.]*$', dest: '/index.html' }
  ]
};
fs.writeFileSync(path.join(output, 'config.json'), JSON.stringify(config, null, 2) + '\n');

const count = (dir) => fs.readdirSync(dir).reduce((n, e) => {
  const p = path.join(dir, e);
  return n + (fs.lstatSync(p).isDirectory() ? count(p) : 1);
}, 0);
console.log(`.vercel/output listo: ${count(path.join(output, 'static'))} archivos estáticos.`);
