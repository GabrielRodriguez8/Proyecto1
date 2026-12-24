// Prospecto oficial de CIMA -> bloques de texto LITERAL. Aquí no se resume ni se reescribe nada.
// Lo que no se puede pasar a texto sin riesgo (tablas, imágenes) se sustituye por un aviso y se remite al original.
import { normalizar } from './texto.js';

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const entidades = s => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (t, e) => e[0] !== '#' ? ENT[e.toLowerCase()] ?? t
  : String.fromCodePoint(Math.min(0x10ffff, e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1))));
const SUPER = '⁰¹²³⁴⁵⁶⁷⁸⁹', SUB = '₀₁₂₃₄₅₆₇₈₉';
const BLOQUE = new Set('p div li ul ol h1 h2 h3 h4 h5 h6 tr table section'.split(' '));
const VACIAS = new Set('br img hr input meta link col wbr'.split(' '));

/** HTML de una sección -> [{t:'h'|'p'|'li', x, n?} | {t:'tabla'} | {t:'imagen'}] */
export function aBloques(html) {
  const res = [], pila = [], listas = [];
  let texto = '', negrita = true, punto = null;
  const cerrar = () => {
    const x = texto.replace(/\s+/g, ' ').trim(); texto = '';
    if (x) {
      const m = x.match(/^[•·▪◦–-]\s+(.+)$/);
      if (punto) { res.push({ t: 'li', x: m ? m[1] : x, ...(punto.n ? { n: punto.n } : {}) }); punto = null; }
      else if (m) res.push({ t: 'li', x: m[1] });
      else res.push({ t: negrita && x.length < 160 ? 'h' : 'p', x });
    }
    negrita = true;
  };
  const suelto = t => { cerrar(); if (res.at(-1)?.t !== t) res.push({ t }); };
  for (const [tok, fin, nombre, attrs] of String(html).replace(/<!--[\s\S]*?-->|<(style|script)\b[\s\S]*?<\/\1>/gi, '').matchAll(/<(\/?)([a-z][a-z0-9]*)\b([^>]*)>|[^<]+|</gi)) {
    if (!nombre) {
      if (pila.some(p => p.tabla)) continue;
      if (pila.some(p => p.simbolo)) { texto += ' '; continue; } // Dibujos de Wingdings: llegan como "?".
      let x = entidades(tok); const nivel = pila.findLast(p => p.nivel)?.nivel;
      if (nivel) x = x.replace(/\d/g, d => (nivel === 'super' ? SUPER : SUB)[d]);
      if (x.trim() && !pila.some(p => p.negrita)) negrita = false;
      texto += x; continue;
    }
    const n = nombre.toLowerCase();
    if (fin) {
      const i = pila.findLastIndex(p => p.n === n); if (i < 0) continue;
      const enTabla = pila.some(p => p.tabla);
      if (BLOQUE.has(n) && !enTabla) cerrar();
      if (n === 'ul' || n === 'ol') listas.pop();
      if (n === 'li') punto = null;
      pila.length = i; continue;
    }
    const enTabla = pila.some(p => p.tabla);
    if (n === 'img') { if (!enTabla) suelto('imagen'); continue; }
    if (n === 'br') { texto += ' '; continue; }
    if (VACIAS.has(n) || /\/\s*$/.test(attrs)) continue;
    if (BLOQUE.has(n) && !enTabla) cerrar();
    if (n === 'table' && !enTabla) suelto('tabla');
    if (n === 'ol') listas.push({ n: Number(attrs.match(/\bstart="?(\d+)/i)?.[1] ?? 1) }); else if (n === 'ul') listas.push(null);
    if (n === 'li') { const l = listas.at(-1); punto = { n: l ? l.n++ : null }; }
    pila.push({ n, tabla: n === 'table', negrita: n === 'strong' || n === 'b' || /^h\d$/.test(n) || /font-weight:\s*(bold|[6-9]00)/i.test(attrs),
      simbolo: /font-family:\s*['"]?(wingdings|webdings)/i.test(attrs), nivel: n === 'sup' || /vertical-align:\s*super/i.test(attrs) ? 'super' : n === 'sub' || /vertical-align:\s*sub/i.test(attrs) ? 'sub' : null });
  }
  cerrar();
  return res;
}

/** Estado en CIMA. Una fecha futura todavía no ha entrado en vigor. */
export const estadoCima = (e, ahora = Date.now()) => e?.rev && e.rev <= ahora ? 'revocada' : e?.susp && e.susp <= ahora ? 'suspendida' : 'autorizada';

/** Une la ficha y las secciones de CIMA. Devuelve null si no hay un prospecto por secciones utilizable. */
export function montarProspecto(med, secciones, consultado) {
  if (!med?.nregistro) return null;
  const doc = (med.docs ?? []).find(d => d.tipo === 2);
  const xs = Array.isArray(secciones) ? secciones.filter(x => /^[1-6]$/.test(x.seccion) && x.contenido)
    .map(x => ({ seccion: x.seccion, titulo: String(x.titulo ?? ''), bloques: aBloques(x.contenido) })).filter(x => x.bloques.length) : [];
  return { nregistro: med.nregistro, estado: estadoCima(med.estado), fecha: doc?.fecha ?? null, consultado, secciones: xs };
}

export const TITULOS = { 1: 'Para qué sirve', 2: 'Antes de tomarla: cuidado con…', 3: 'Cómo se toma', 4: 'Posibles efectos adversos', 5: 'Cómo guardarla', 6: 'Qué lleva la caja' };

const TEMAS = {
  somnolencia: /somnol|suen[oa]|adormi|conduc|conduz|maquinas/, comida: /comida|aliment|ayun|desayun|estomago vacio/,
  alcohol: /alcohol/,
  partir: /\bparti|\bparta|divid|fraccion|ranura|tritur|machac|mastic|mastiq|\bmitad/, sol: /fotosens|luz solar|\bsol\b|rayos uva/, nevera: /nevera|refriger|temperatura|congel|conserv/,
};
const COMUNES = new Set('puedo puede debo tengo esto esta este para como cuando donde porque tomar tomo tome toma medicina medicamento pastilla pastillas cual cuanto cuantos hacer hago pasa algo dice prospecto sobre tiene bueno malo beber bebo comer como mezclar junto estoy estaba estar soy tenido quiero saber hace sirve'.split(' '));

/**
 * Busca en el prospecto y devuelve fragmentos literales con su contexto.
 * Un punto de una lista nunca va suelto: "si está embarazada" sin "No tome este medicamento:" diría otra cosa.
 */
export function preguntarProspecto(p, pregunta, tema, max = 4) {
  if (!p?.secciones?.length) return { trozos: [], mas: false };
  if (tema === 'paraQue') { const s = p.secciones.find(x => x.seccion === '1'); return { trozos: s ? [{ seccion: '1', contexto: [], x: s.bloques.filter(b => b.x).slice(0, 3).map(b => b.x).join(' ') }] : [], mas: true }; }
  const raices = normalizar(pregunta).replace(/[.,/%]/g, ' ').split(' ').filter(w => w.length > 3 && !COMUNES.has(w)).map(w => w.slice(0, Math.min(6, Math.max(4, w.length - 2))));
  const nota = t => tema ? +TEMAS[tema].test(t) : raices.filter(r => ` ${t}`.includes(' ' + r)).length;
  const trozos = [];
  for (const s of p.secciones) {
    if (tema === 'nevera' && s.seccion !== '5') continue;
    let titulo = null, intro = null, sub = null;
    for (const b of s.bloques) {
      if (b.t === 'h') { titulo = b.x; intro = sub = null; } else if (b.t === 'p') { intro = b.x; sub = null; }
      // Cuenta también el apartado: "Embarazo y lactancia" vale aunque el párrafo no repita la palabra.
      const v = b.x && b.t !== 'h' ? nota(normalizar(b.x)) * 1.5 + nota(normalizar(titulo)) : 0;
      if (v) trozos.push({ nota: v, seccion: s.seccion, contexto: [titulo, ...(b.t === 'li' ? [intro, sub] : [])].filter(Boolean), x: b.x });
      if (b.t === 'li' && /:$/.test(b.x)) sub = b.x; // Punto que introduce otros puntos.
    }
  }
  trozos.sort((a, b) => b.nota - a.nota); // Primero lo que más se acerca; a igualdad, el orden del prospecto.
  return { trozos: trozos.slice(0, max), mas: trozos.length > max };
}

/** Frases cortas para la voz: los navegadores cortan las lecturas largas. */
export function paraVoz(s) {
  return [`${TITULOS[s.seccion]}.`, ...s.bloques.flatMap(b => b.t === 'tabla' ? ['Aquí hay una tabla que no puedo leerte. Mírala en el prospecto oficial.'] : b.t === 'imagen' ? ['Aquí hay un dibujo.']
    : (b.n ? `${b.n}. ` : '').concat(b.x).match(/.{1,220}(?:[.;:,)]\s|\s|$)|\S{221,}/g) ?? [])].map(x => x.trim()).filter(Boolean);
}
