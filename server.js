// Servidor de Pachanga para Render (Web Service).
// - Sirve los archivos del juego (la PWA).
// - Tiene su propio servidor de salas online (PeerJS) en /peerjs, así no dependemos del servidor público gratuito.
// - Variable de entorno JUGAR_ONLINE: activa o apaga el modo Online.
//     "false", "0", "no" u "off"  -> Online apagado
//     cualquier otro valor o vacía -> Online encendido
// Render define PORT automáticamente.
const path = require('path');
const http = require('http');
const express = require('express');
const { ExpressPeerServer } = require('peer');

const PORT = process.env.PORT || 3000;
const ONLINE = !/^(false|0|no|off)$/i.test(String(process.env.JUGAR_ONLINE || '').trim());
const ROOT = __dirname;

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // Render está detrás de un proxy https
const server = http.createServer(app);

// El juego pregunta aquí si hay servidor propio y si el modo Online está activo.
app.get('/config.json', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ online: ONLINE, peer: ONLINE ? { path: '/peerjs' } : null });
});

// Para el "Health Check Path" de Render.
app.get('/healthz', (req, res) => res.send('ok'));

if (ONLINE) {
  const peerServer = ExpressPeerServer(server, {
    path: '/',
    proxied: true,          // detrás del proxy de Render
    allow_discovery: false, // nadie puede listar las salas abiertas
    alive_timeout: 60000,
    expire_timeout: 3000    // avisa antes cuando alguien escribe un código que no existe
  });
  app.use('/peerjs', peerServer);
}

// Solo se publican los archivos del juego (no server.js, package.json ni node_modules).
const PUBLIC = ['/index.html', '/Pachanga.html', '/manifest.webmanifest', '/sw.js'];
const PUBLIC_DIRS = ['/css/', '/script/', '/fonts/', '/icons/'];
const serveFiles = express.static(ROOT, { dotfiles: 'ignore', index: false });
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const p = decodeURIComponent(req.path);
  if (p === '/') return res.sendFile(path.join(ROOT, 'index.html'));
  if (PUBLIC.includes(p) || PUBLIC_DIRS.some(d => p.startsWith(d))) {
    if (p === '/sw.js') res.set('Cache-Control', 'no-cache'); // que los teléfonos vean pronto las versiones nuevas
    return serveFiles(req, res, next);
  }
  next();
});
app.use((req, res) => res.status(404).send('No encontrado'));

server.listen(PORT, () => {
  console.log(`Pachanga en el puerto ${PORT} · modo Online ${ONLINE ? 'ACTIVO' : 'APAGADO'} (JUGAR_ONLINE=${process.env.JUGAR_ONLINE ?? ''})`);
});
