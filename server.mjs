// Servidor mínimo sin dependencias: sirve la app y hace de puente con CIMA.
// Por aquí solo pasa el código nacional o el número de registro: ni nombres, ni pautas, ni ningún dato de la persona.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { montarProspecto } from './public/core/prospecto.js';

const RAIZ = join(fileURLToPath(new URL('.', import.meta.url)), 'public');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const CABECERAS = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=()',
};
const cache = new Map(), DIA = 864e5;

const pedir = ruta => fetch('https://cima.aemps.es/cima/rest/' + ruta, { signal: AbortSignal.timeout(7000), headers: { Accept: 'application/json' } });

/** Prospecto ya convertido a texto literal: ni HTML ajeno ni imágenes llegan a la app. */
async function prospecto(n) {
  const c = cache.get('p' + n);
  if (c && Date.now() - c.t < DIA) return c;
  const [m, s] = await Promise.all([pedir(`medicamento?nregistro=${n}`), pedir(`docSegmentado/contenido/2?nregistro=${n}`)]);
  if (!m.ok || !s.ok) throw new Error('CIMA no disponible');
  const [tm, ts] = [await m.text(), await s.text()];
  const p = montarProspecto(tm.trim() ? JSON.parse(tm) : null, ts.trim() ? JSON.parse(ts) : null, new Date().toISOString());
  const v = { t: Date.now(), estado: p ? 200 : 404, cuerpo: JSON.stringify(p ?? { encontrado: false }) };
  if (cache.size > 5000) cache.clear();
  cache.set('p' + n, v);
  return v;
}

async function cima(cn) {
  const c = cache.get(cn);
  if (c && Date.now() - c.t < DIA) return c;
  const r = await pedir(`medicamento?cn=${cn}`);
  const texto = await r.text();
  let v;
  if (r.status === 404 || r.status === 204 || (r.ok && !texto.trim())) v = { t: Date.now(), estado: 404, cuerpo: '{"encontrado":false}' };
  else if (r.ok) { JSON.parse(texto); v = { t: Date.now(), estado: 200, cuerpo: texto }; }
  else throw new Error('CIMA respondió ' + r.status);
  if (cache.size > 5000) cache.clear();
  cache.set(cn, v);
  return v;
}

export const servidor = createServer(async (q, r) => {
  const enviar = (n, cuerpo, tipo = 'application/json') => { r.writeHead(n, { ...CABECERAS, 'Content-Type': tipo, 'Cache-Control': 'no-cache' }); r.end(cuerpo); };
  try {
    if (q.method !== 'GET') return enviar(405, '{}');
    const ruta = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    const cn = ruta.match(/^\/api\/cima\/cn\/(\d{6})$/)?.[1];
    if (cn) {
      try { const c = await cima(cn); return enviar(c.estado, c.cuerpo); }
      catch { return enviar(502, '{"error":"cima_no_disponible"}'); }
    }
    const reg = ruta.match(/^\/api\/cima\/prospecto\/(\d{4,12})$/)?.[1];
    if (reg) {
      try { const c = await prospecto(reg); return enviar(c.estado, c.cuerpo); }
      catch { return enviar(502, '{"error":"cima_no_disponible"}'); }
    }
    if (ruta.startsWith('/api/')) return enviar(404, '{}');
    const f = normalize(join(RAIZ, ruta === '/' ? 'index.html' : ruta));
    if (!f.startsWith(RAIZ + sep)) return enviar(404, '{}');
    enviar(200, await readFile(f), TIPOS[extname(f)] ?? 'application/octet-stream');
  } catch { enviar(404, '{}'); }
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const puerto = Number(process.env.PORT) || 8080;
  // Solo este equipo por defecto. Para probar en un móvil hace falta HTTPS (la cámara lo exige).
  servidor.listen(puerto, process.env.HOST || '127.0.0.1', () => console.log(`Mis medicinas: http://localhost:${puerto}`));
}
