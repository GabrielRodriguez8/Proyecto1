// Lectura determinista de lo que devuelve el OCR y búsqueda tolerante a faltas.

export const normalizar = s => String(s ?? '').toLowerCase()
  .replace(/µ|μ/g, 'mc').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9%.,/]+/g, ' ').trim();

/**
 * Número en notación española. "1.000" = mil; "0,5" = medio.
 * "1,000" es ambiguo (¿uno o mil?) -> null: con las dosis no se adivina.
 */
export function numero(s) {
  if (/^\d+$/.test(s)) return Number(s);
  if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(s)) return Number(s.replaceAll('.', ''));
  if (/^[1-9]\d{0,2},\d{3}$/.test(s)) return null;
  if (/^\d+[.,]\d+$/.test(s)) return Number(s.replace(',', '.'));
  return null;
}

const UNIDADES = [
  [/^(mcg|microgramos?|ug)$/, 'mcg', 1], [/^(mg|miligramos?)$/, 'mcg', 1e3], [/^(g|gr|gramos?)$/, 'mcg', 1e6],
  [/^%$/, '%', 1], [/^(ui|u)\/ml$|^unidades\/ml$/, 'U/ml', 1], [/^mg\/ml$/, 'mg/ml', 1],
];

/** Dosis encontradas en un texto, en unidad base para comparar 1 g = 1.000 mg. */
export function dosisEnTexto(texto) {
  const re = /(\d+(?:[.,]\d+)*)\s*(microgramos?|miligramos?|gramos?|unidades\/ml|mg\/ml|ui\/ml|u\/ml|mcg|ug|mg|gr|g|%)(?![a-z0-9]|\/\s*\d*(?:[.,]\d+)?\s*ml)/g;
  const vistas = new Map(), limpio = normalizar(texto);
  for (const { 1: n, 2: u, index } of limpio.matchAll(re)) {
    // "500/125 mg": la unidad vale para las dos cifras. No se lee solo la segunda.
    const valor = /\d\s*\/\s*$/.test(limpio.slice(0, index)) ? null : numero(n);
    if (valor === null || valor <= 0) { vistas.set('ambigua', { ambigua: true }); continue; }
    const [, base, factor] = UNIDADES.find(([r]) => r.test(u));
    const cantidad = Math.round(valor * factor * 1000) / 1000;
    vistas.set(cantidad + base, { cantidad, base });
  }
  return [...vistas.values()];
}

export const mismaDosis = (a, b) => !!a && !!b && !a.ambigua && !b.ambigua && a.cantidad === b.cantidad && a.base === b.base;

export function distancia(a, b) {
  let fila = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const sig = [i];
    for (let j = 1; j <= b.length; j++)
      sig[j] = Math.min(sig[j - 1] + 1, fila[j] + 1, fila[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    fila = sig;
  }
  return fila[b.length];
}

/** Parecido 0..1 de una palabra buscada con la palabra más próxima de un texto. */
export function parecido(palabra, texto) {
  const p = normalizar(palabra);
  if (!p) return 0;
  return Math.max(0, ...normalizar(texto).split(' ').map(t => 1 - distancia(p, t) / Math.max(p.length, t.length)));
}

/** Cantidad en palabras. Con cuartos, porque las hojas de anticoagulante los usan. */
export function cantidadTexto(n, forma) {
  if (n == null) return 'Cantidad sin anotar';
  if (n === 0) return 'No toca';
  if (forma === 'pluma') return `${String(n).replace('.', ',')} unidades`;
  const [uno, varios, medio] = { comprimidos: ['comprimido', 'comprimidos', 'medio'], 'cápsulas': ['cápsula', 'cápsulas', 'media'] }[forma] ?? [];
  if (!uno) return `${String(n).replace('.', ',')} dosis`;
  const e = Math.floor(n), f = n - e, parte = { 0: '', 0.25: 'un cuarto', 0.5: medio, 0.75: 'tres cuartos' }[f];
  if (parte === undefined) return `${String(n).replace('.', ',')} ${varios}`;
  if (!e) return f === 0.5 ? `${medio[0].toUpperCase()}${medio.slice(1)} ${uno}` : `${parte[0].toUpperCase()}${parte.slice(1)} de ${uno}`;
  return `${e} ${e > 1 ? varios : uno}${parte ? ` y ${parte}` : ''}`;
}

/** Lo que suma en mg o microgramos, para cotejar con la hoja. Solo si la dosis de la caja es inequívoca. */
export function totalTexto(n, dosis) {
  if (!n || dosis?.base !== 'mcg') return '';
  const t = Math.round(n * dosis.cantidad * 1000) / 1000, es = x => x.toLocaleString('es-ES', { maximumFractionDigits: 3, useGrouping: 'always' });
  return dosis.cantidad < 1000 ? `${es(t)}\u00a0microgramos` : `${es(t / 1000)}\u00a0mg`;
}

const RELLENO = new Set('eh el la los las un una de del para con que es este esta esto mi quiero busco buscar pastilla pastillas medicina caja por favor'.split(' '));

/** Búsqueda por nombre o principio activo. Devuelve sugerencias; NUNCA elige por el usuario. */
export function buscar(consulta, catalogo, max = 6) {
  const palabras = normalizar(consulta).split(' ').filter(p => p.length > 1 && !RELLENO.has(p));
  if (!palabras.length) return [];
  return catalogo.map(m => {
    const campos = normalizar(`${m.nombre} ${m.principios.join(' ')} ${m.dosisTexto}`).split(' ');
    const notas = palabras.map(p => Math.max(...campos.map(c =>
      c === p ? 1 : c.startsWith(p) && p.length > 2 ? 0.95 : /\d/.test(p) ? 0 : 1 - distancia(p, c) / Math.max(p.length, c.length))));
    return { m, nota: notas.reduce((a, b) => a + b) / notas.length, peor: Math.min(...notas) };
  }).filter(r => r.nota >= 0.62 && r.peor >= 0.4).sort((a, b) => b.nota - a.nota).slice(0, max).map(r => r.m);
}

/** Dudas sencillas. Solo reconoce la intención; la respuesta sale de la ficha, nunca de aquí. */
export function intencion(pregunta) {
  const q = normalizar(pregunta);
  const reglas = [
    ['somnolencia', /suen|dorm|conduc|coche|somnol|adormil/], ['comida', /comer|comida|ayun|desayun|estomago|cena/],
    ['partir', /partir|parti|mitad|trocear|machac|tritur|abrir la capsula/], ['sol', /\bsol\b|solar|playa|broncea/],
    ['nevera', /nevera|frigo|frio|conserv|guardar/], ['alcohol', /alcohol|\bvino|cerveza|copa/], ['paraQue', /para que|sirve|que es/],
  ];
  return reglas.find(([, r]) => r.test(q))?.[0] ?? null;
}
