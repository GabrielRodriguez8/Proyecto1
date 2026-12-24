import { CATALOGO, CASOS, INTERACCIONES } from './data/demo.js';
import { evaluarLectura, calidadImagen, MOTIVOS } from './core/lectura.js';
import { leerCodigo, normalizarCn } from './core/codigos.js';
import { buscar, intencion, cantidadTexto, totalTexto } from './core/texto.js';
import { pedirCima, pedirProspecto } from './core/cima.js';
import { TITULOS, preguntarProspecto, paraVoz } from './core/prospecto.js';
import { MUESTRA } from './data/muestra.js';
import * as A from './core/agenda.js';
import * as S from './core/seguridad.js';
import { abrir, guardar } from './store.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const uid = () => crypto.randomUUID?.() ?? String(Date.now()) + Math.random().toString(36).slice(2);
const TRAZOS = {
  hoy: 'M5 4h14v17H5zM5 9h14M9 2v4M15 2v4', leer: 'M3 8V4h4M17 4h4v4M21 16v4h-4M7 20H3v-4M7 9v6M10 9v6M13 9v6M17 9v6', medicinas: 'M4.5 12.5l8-8a5 5 0 0 1 7 7l-8 8a5 5 0 0 1-7-7zM8.5 8.5l7 7',
  familia: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-6 7-6s7 2 7 6M16 4a4 4 0 0 1 0 7M18 15c3 1 4 3 4 6', ok: 'M4 12l6 6L20 6', ojo: 'M12 3L2 21h20zM12 10v5M12 18v.1', mal: 'M8 2h8l6 6v8l-6 6H8l-6-6V8zM8 8l8 8M16 8l-8 8',
  volver: 'M20 12H4M10 5l-7 7 7 7', ajustes: 'M4 6h16M4 12h16M4 18h16M8 4v4M16 10v4M10 16v4', voz: 'M4 9v6h4l6 5V4L8 9zM18 8c2 2 2 6 0 8', mic: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3', reloj: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 3', luz: 'M8 3h8v5l-2 3v10h-4V11L8 8z', nada: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
};
const ico = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${TRAZOS[n]}"/></svg>`;
const btn = (act, texto, { cls = '', d = '', icono = '', mas = '' } = {}) => `<button type="button" class="${cls}" data-act="${act}" data-d="${esc(d)}" ${mas}>${icono ? ico(icono) : ''}<span>${texto}</span></button>`;
const aviso = (tipo, titulo, texto = '') => `<div class="av ${tipo}">${ico(tipo === 'info' ? 'nada' : tipo)}<div><h3>${titulo}</h3>${texto ? `<p>${texto}</p>` : ''}</div></div>`;
const fechaLarga = d => d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
const fechaCorta = f => A.aFecha(f).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
const horaDe = d => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
const mayus = s => s[0].toUpperCase() + s.slice(1);
const capital = principios => mayus(principios.join(' y '));
const PIE = '<p class="pie">Esta app te ayuda a organizarte. No sustituye a tu médico ni a tu farmacéutico.</p>';

/* ---------- Estado ---------- */
const vacio = () => ({ v: 1, demo: false, perfil: { nombre: '', alergias: [] }, items: [], pautas: [], registros: {}, ocasionales: [],
  familia: { consentimiento: false, desde: null, contacto: '', critica: true, minutos: 30, envase: true }, ajustes: { texto: 0, voz: 0.85, sonido: true, vibrar: true } });
function ejemplo() {
  const s = vacio(), hoy = A.fechaLocal(new Date()), med = cn => CATALOGO.find(m => m.cn === cn);
  s.demo = true; s.perfil = { nombre: 'Carmen (ejemplo)', alergias: ['penicilinas'] };
  s.familia = { ...s.familia, consentimiento: true, desde: hoy, contacto: 'Ana (hija)' };
  const mas = (cn, horas, cantidad, critica, unidades, caducidad, otros) => {
    const id = 'i' + cn; s.items.push({ id, med: med(cn), foto: null, unidades, caducidad, lote: null });
    if (horas) s.pautas.push({ id: 'p' + cn, itemId: id, horas, dias: [0, 1, 2, 3, 4, 5, 6], cantidad, critica, activa: true, desde: A.sumarDias(hoy, -7), hasta: null, ...otros });
  };
  mas('000106', ['08:00'], 1, false, 22, A.sumarDias(hoy, 400)); mas('000109', ['09:00'], 1, false, 5, A.sumarDias(hoy, 21));
  mas('000102', [], 1, false, 31, A.sumarDias(hoy, 300), { tipo: 'sihacefalta', dias: [], minHoras: 8, max24: 3, motivo: 'para el dolor' });
  s.ocasionales.push({ id: 'o1', pautaId: 'p000102', nombre: 'Demofeb 1 g', principios: ['paracetamol'], cantidad: 1, descontado: 1, cuando: new Date(Date.now() - 9 * 36e5).toISOString() });
  // Un calendario como el de una hoja de anticoagulante: distinto cada día y con fecha de control.
  const calendario = Object.fromEntries(Array.from({ length: 13 }, (_, k) => [A.sumarDias(hoy, k - 7), [1, 0.75, 1, 1, 0.75, 1, 0.5][k % 7]]));
  mas('000107', ['18:00'], null, true, 40, A.sumarDias(hoy, 500), { tipo: 'variable', calendario, control: A.sumarDias(hoy, 6) });
  mas('000105', null, 0, false, 12, A.sumarDias(hoy, -40));
  conMuestra(s);
  // Lo anterior a la hora actual aparece ya anotado, para abrir la app "a mitad de día".
  for (const f of Array.from({ length: 8 }, (_, k) => A.sumarDias(hoy, k - 7))) for (const t of A.tomasDelDia(f, s.pautas, {})) if (Date.now() - t.prevista > 25 * 6e4) s.registros[t.id] = { estado: 'tomada', cantidad: t.cantidad, cuando: t.prevista.toISOString() };
  return s;
}
/** Una medicina real en los datos de ejemplo, para ver un prospecto oficial sin conexión. */
function conMuestra(x) { if (!x.items.some(i => i.id === 'muestra')) x.items.push({ id: 'muestra', med: MUESTRA.med, prospecto: MUESTRA.prospecto, foto: null, unidades: null, caducidad: null, lote: null }); x.muestra = true; }
let s, ui = { p: 'hoy', pila: [] }, borrador = null, camara = null, persistente = true;
const item = id => s.items.find(i => i.id === id);
const pautaDe = id => { const hoy = A.fechaLocal(new Date()); return s.pautas.filter(p => p.itemId === id && p.activa && (!p.hasta || p.hasta > hoy)).at(-1); };
/** Todo lo tomado, con horario o sin él: base para no repetir una sustancia demasiado pronto. */
const tomadas = () => [...s.ocasionales, ...Object.entries(s.registros).filter(([, r]) => r.estado === 'tomada').flatMap(([id, r]) => {
  const i = item(s.pautas.find(p => p.id === id.split('|')[0])?.itemId); return i ? [{ nombre: i.med.nombre, principios: i.med.principios, cuando: r.cuando }] : []; })];
const siHaceFalta = () => { const hoy = A.fechaLocal(new Date()); return s.pautas.filter(p => p.activa && p.tipo === 'sihacefalta' && p.desde <= hoy && (!p.hasta || p.hasta >= hoy)); };
const revisarPrn = p => A.revisarSiHaceFalta(p, item(p.itemId).med.principios, tomadas());
const cuandoFue = d => { const x = new Date(d), f = A.fechaLocal(x), hoy = A.fechaLocal(new Date()); return `${f === hoy ? 'hoy' : f === A.sumarDias(hoy, -1) ? 'ayer' : f === A.sumarDias(hoy, 1) ? 'mañana' : fechaLarga(x)} a las ${horaDe(x)}`; };
const diaTexto = f => mayus(A.aFecha(f).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }));
/** Descripción de una pauta en una frase, igual en todas las pantallas. */
function planTexto(p, forma) {
  if (!p || (p.tipo !== 'sihacefalta' && !p.horas.length)) return 'Sin horario. Solo guardada en casa.';
  const h = p.horas.map(x => x.replace(/^0/, '')).join(' y a las ');
  if (p.tipo === 'variable') return `A las ${h}. La cantidad cambia cada día.`;
  if (p.tipo === 'sihacefalta') return `Solo si hace falta, ${p.motivo}. ${cantidadTexto(p.cantidad, forma)} cada vez. Espera al menos ${String(p.minHoras).replace('.', ',')} horas. Como mucho ${p.max24} en 24 horas.`;
  return `${cantidadTexto(p.cantidad, forma)} a las ${h}. ${p.dias.length === 7 ? 'Todos los días.' : `${p.dias.length} días a la semana.`}`;
}
const toma = id => { const f = id.split('|')[1]; return A.tomasDelDia(f, s.pautas, s.registros).find(t => t.id === id); };
const caducado = i => S.estadoCaducidad(i.caducidad).estado === 'caducado';
const catalogoVivo = () => [...CATALOGO, ...s.items.map(i => i.med).filter(m => !CATALOGO.some(c => c.id === m.id))];
function salvar() {
  if (!persistente) return;
  guardar(s).catch(() => { persistente = false; dialogo('No se ha podido guardar', '<p>Tus últimos cambios no están guardados en este aparato. Apúntalos en papel y pide ayuda.</p>', btn('cerrar', 'Entendido', { cls: 'pri' })); });
}
const decir = t => { $('#vivo').textContent = ''; setTimeout(() => $('#vivo').textContent = t, 60); };

/* ---------- Navegación ---------- */
const RAIZ = [['hoy', 'Hoy'], ['leer', 'Leer'], ['medicinas', 'Botiquín'], ['familia', 'Familia']];
function ir(p, d = null, { raiz = false } = {}) {
  pararVoz(); pararCamara();
  ui.pila = raiz ? [] : [...ui.pila, { p: ui.p, d: ui.d }].slice(-20);
  ui.p = p; ui.d = d; pintar(true);
}
function volver() { pararVoz(); pararCamara(); const a = ui.pila.pop() ?? { p: 'hoy' }; ui.p = a.p; ui.d = a.d; pintar(true); }
function pintar(foco = false) {
  document.documentElement.dataset.texto = s.ajustes.texto;
  const esRaiz = RAIZ.some(([k]) => k === ui.p) && !ui.pila.length;
  $('#cabecera').innerHTML = `${esRaiz ? `<strong>${esc(mayus(new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric' })))}</strong>` : btn('volver', 'Volver', { icono: 'volver' })}${ui.p === 'ajustes' ? '' : btn('ir', 'Ajustes', { d: 'ajustes', icono: 'ajustes' })}`;
  $('#nav').innerHTML = RAIZ.map(([k, t]) => `<button type="button" data-act="raiz" data-d="${k}" ${ui.p === k ? 'aria-current="page"' : ''}>${ico(k)}<span>${t}</span></button>`).join('');
  $('#main').innerHTML = (s.demo && esRaiz ? '<p class="demo">Datos de ejemplo. No la uses para medicarte.</p>' : '') + (persistente ? '' : aviso('ojo', 'Aquí no se guarda nada', 'Este navegador no deja guardar datos. Al cerrar se perderán.')) + VISTAS[ui.p](ui.d);
  if (foco) { scrollTo(0, 0); const h = $('#main h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
  if (ui.p === 'leer') iniciarCamara();
  if (ui.p === 'pauta') verTipo();
  if (ui.p === 'ficha' && foco) traerProspecto(ui.d);
}
function dialogo(titulo, cuerpo, acciones, cls = '') {
  const d = $('#dialogo'); d.className = cls;
  d.innerHTML = `<h1 id="dlg-t" tabindex="-1">${titulo}</h1>${cuerpo}<div class="acc">${acciones}</div>`;
  if (!d.open) d.showModal();
  d.scrollTop = 0; $('#dlg-t').focus();
}
const cerrar = () => { pararSonido(); if ($('#dialogo').open) $('#dialogo').close(); };

/* ---------- Vistas ---------- */
const ESTADOS = { tomada: ['ok', 'Tomada'], no_tomada: ['mal', 'No tomada'], atrasada: ['ojo', 'Sin confirmar'], pospuesta: ['reloj', 'Pospuesta'], sin_dosis: ['ojo', 'Falta la cantidad'], descanso: ['nada', 'Hoy no toca'], pendiente: ['nada', 'Pendiente'] };
function cuando(t) {
  const m = Math.round((t.cuando - Date.now()) / 6e4), otro = t.fecha !== A.fechaLocal(new Date());
  if (m < -1) return m > -60 ? `Hace ${-m} minutos` : `Hace ${Math.floor(-m / 60)} h ${-m % 60} min`;
  if (m <= 1) return 'Ahora';
  if (otro) return t.fecha === A.sumarDias(A.fechaLocal(new Date()), 1) ? 'Mañana' : mayus(fechaLarga(t.prevista));
  return m < 60 ? `Dentro de ${m} minutos` : `Dentro de ${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
}
// La cifra y su unidad nunca se separan en dos líneas.
const nombreLargo = m => esc(m.nombre.replace(/(\d) (?=\S)/g, '$1\u00a0'));
function tarjeta(t, enAviso = false) {
  const i = item(t.itemId), otras = A.tomasDelDia(t.fecha, s.pautas, s.registros).filter(x => A.abierta(x) && x.id !== t.id && x.hora === t.hora).length;
  const falta = t.estado === 'sin_dosis', total = t.pauta.tipo === 'variable' ? totalTexto(t.cantidad, i.med.dosis) : '';
  return `<section class="prox" aria-label="Próxima toma"><p>${enAviso ? '' : 'Próxima toma. '}<strong>${cuando(t)}</strong></p><p class="hora">${horaDe(t.cuando)}</p>
    ${i.foto ? `<img src="${esc(i.foto)}" alt="Tu foto de ${esc(i.med.nombre)}">` : ''}
    <p class="nom">${nombreLargo(i.med)}</p><p>${esc(capital(i.med.principios))}</p>${falta ? `<p><strong>No sé cuánto te toca ${t.fecha === A.fechaLocal(new Date()) ? 'hoy' : 'ese día'}.</strong> Mira tu hoja de control. Si no la tienes, llama a tu centro de salud.</p>` : ''}<p>${falta ? '' : `<strong class="cant">${cantidadTexto(t.cantidad, i.med.forma)}</strong>${total ? ` (${total})` : ''}`}${!falta && i.med.info?.comida ? `. ${esc(i.med.info.comida)}` : ''}</p>
    ${caducado(i) ? '<p><strong>CADUCADA. No la tomes. Llama a tu farmacia.</strong></p>' : ''}
    <div class="acc">${caducado(i) ? '' : falta ? btn('cantidades', 'Anotar cantidades', { cls: 'pri', d: t.itemId }) : btn('tomar', 'Tomada', { cls: 'pri', d: t.id, icono: 'ok' })}
    <div class="fila">${falta ? '' : btn('posponer', 'Posponer 15 min', { d: t.id })}${btn('notomada', 'No la he tomado', { d: t.id })}</div></div>
    ${otras ? `<p style="margin:16px 0 0">Después, ${otras === 1 ? 'otra medicina' : `otras ${otras} medicinas`} a esta misma hora.</p>` : ''}</section>`;
}
function filaToma(t) {
  const [ic, txt] = ESTADOS[t.estado], i = item(t.itemId);
  return `<li><button type="button" data-act="corregir" data-d="${esc(t.id)}">${ico(ic)}<span><b>${t.hora.replace(/^0/, '')} · ${nombreLargo(i.med)}</b>${['descanso', 'sin_dosis'].includes(t.estado) ? '' : `${cantidadTexto(t.cantidad, i.med.forma)}. `}<span class="est ${t.estado}">${txt}</span></span></button></li>`;
}
const VISTAS = {
  hoy() {
    const t = A.proximaToma(s.pautas, s.registros), hoy = A.tomasDelDia(A.fechaLocal(new Date()), s.pautas, s.registros), a = ui.anotado;
    const arriba = a ? `<section class="prox"><p class="nom" style="margin-top:0">Anotado</p><p>${a.texto}</p><div class="acc">${btn('siguiente', 'Seguir', { cls: 'pri' })}${btn('deshacer', 'Deshacer', { d: a.id })}</div></section>`
      : t ? tarjeta(t) : s.items.length ? aviso('info', 'No tienes tomas programadas', 'Abre una medicina para ponerle horario.') : `${aviso('info', 'Aún no hay medicinas', 'Empieza leyendo una caja.')}${btn('raiz', 'Leer una caja', { cls: 'pri', d: 'leer', icono: 'leer' })}`;
    const f = A.FRANJAS.map(([k, n]) => [n, hoy.filter(x => x.franja === k)]).filter(([, x]) => x.length);
    const prn = siHaceFalta().map(p => { const i = item(p.itemId), r = revisarPrn(p), c = caducado(i); return `<li><button type="button" data-act="prn" data-d="${esc(p.id)}">${ico(c ? 'mal' : r.puede ? 'medicinas' : 'reloj')}<span><b>${nombreLargo(i.med)}</b>${esc(mayus(p.motivo))}. <span class="est ${c || !r.puede ? 'atrasada' : ''}">${c ? 'CADUCADA' : r.puede ? 'Ya podrías tomarla' : `Todavía no: ${cuandoFue(r.desde)}`}</span></span></button></li>`; }).join('');
    return `<h1 class="oculto">Hoy</h1>${arriba}${avisoCalendario()}${prn ? `<h2>Solo si te hace falta</h2><ul class="lista">${prn}</ul>` : ''}${f.map(([n, x]) => `<h2>${n}</h2><ul class="lista">${x.map(filaToma).join('')}</ul>`).join('')}${f.length ? '<p style="margin-top:16px">Toca una toma para corregirla.</p>' : ''}${PIE}`;
  },
  cantidades() {
    const b = borrador, m = b.med, hoy = A.fechaLocal(new Date()), pastillas = ['comprimidos', 'cápsulas'].includes(m.forma), paso = m.forma === 'cápsulas' ? 1 : 0.25;
    const op = Array.from({ length: Math.round(6 / paso) }, (_, k) => (k + 1) * paso);
    const filas = Array.from({ length: b.diasVista }, (_, k) => A.sumarDias(b.inicio, k)).map(f => { const v = b.calendario[f], id = 'c-' + f;
      return `<label for="${id}">${f === hoy ? 'Hoy, ' : f === A.sumarDias(hoy, 1) ? 'Mañana, ' : ''}${esc(f === hoy || f === A.sumarDias(hoy, 1) ? diaTexto(f).toLowerCase() : diaTexto(f))}</label>${pastillas ? `<select id="${id}" data-cal="${f}"><option value="">Sin anotar</option><option value="0" ${v === 0 ? 'selected' : ''}>No toca</option>${op.map(n => `<option value="${n}" ${v === n ? 'selected' : ''}>${corta(n, m.forma)}</option>`).join('')}</select><p class="tot" id="m-${f}">${sumaTexto(v, m)}</p>`
        : `<input id="${id}" data-cal="${f}" type="number" inputmode="decimal" min="0" max="100" step="0.5" value="${v ?? ''}">`}`; }).join('');
    return `<h1>¿Cuánto te toca cada día?</h1><p class="dato">${nombreLargo(m)}</p>${aviso('ojo', 'Comprueba el número de la caja', `Tu hoja tiene que hablar de esta misma caja: <strong>${nombreLargo({ nombre: m.dosisTexto })}</strong>. Si tienes otra caja en casa con otro número, no las mezcles.`)}
      <p>Copia tu hoja día a día. Si un día no se toma, elige «No toca».</p>${b.inicio > hoy ? '<p><strong>La toma de hoy ya está anotada y no cambia.</strong></p>' : ''}<form id="f-cant" novalidate>${filas}
      <div class="acc">${btn('masdias', 'Añadir 7 días más')}${b.diasVista < 14 ? '' : btn('repetir', 'Repetir la primera semana en los días vacíos')}</div>
      <label for="control">¿Cuándo es tu próximo control? (si lo sabes)</label><input id="control" type="date" min="${hoy}" value="${b.control ?? ''}"><p class="err" id="err" role="alert"></p><div class="acc"><button class="pri">Revisar antes de guardar</button></div></form>`;
  },
  leer() {
    const c = CASOS.find(x => x.id === ui.caso) ?? CASOS[0];
    return `<h1>Leer una caja</h1><p>Pon la caja dentro del marco amarillo.</p>
      <div class="cam" id="cam"><div class="caja" aria-hidden="true"><b>${esc(c.caja)}</b>${esc(c.pa)}</div><div class="marco"></div><p class="guia" id="guia" role="status">Ejemplo: ${esc(c.titulo.toLowerCase())}</p></div>
      <div class="acc"><div id="linterna"></div>${btn('simular', 'Leer esta caja', { cls: 'pri', d: c.id, icono: 'leer', mas: 'id="b-sim"' })}${btn('ir', 'Escribir o decir el nombre', { d: 'buscar', icono: 'mic' })}</div>
      <h2>Prueba situaciones difíciles</h2><p>Son lecturas simuladas para ver cómo responde el semáforo.</p>
      <div class="fila">${CASOS.map(x => btn('caso', esc(x.titulo), { d: x.id, mas: `aria-pressed="${x.id === c.id}"` })).join('')}</div>`;
  },
  resultado() {
    const r = ui.lectura, cat = [...catalogoVivo(), ...(ui.extra ?? [])], m = cat.find(x => x.id === r.medicamentoId), xs = r.candidatos.map(id => cat.find(x => x.id === id));
    const cab = { verde: ['ok', 'Lectura clara'], ambar: ['ojo', 'Revisa la caja'], rojo: ['mal', 'No es fiable'] }[r.nivel];
    const cad = S.estadoCaducidad(r.extraccion.caducidad), otros = `${btn('raiz', 'Hacer otra foto', { d: 'leer', icono: 'leer', cls: r.nivel === 'rojo' ? 'pri' : '' })}${btn('ir', 'Buscar por nombre', { d: 'buscar' })}`;
    const cuerpo = r.nivel === 'verde' ? `${cad.estado === 'caducado' ? aviso('mal', 'CADUCADA', `Caducó el ${fechaCorta(r.extraccion.caducidad)}. No la tomes. Llévala a la farmacia.`) : ''}
        <h2>¿Es esta tu caja?</h2>${datosMed(m)}<div class="acc">${btn('elegir', 'Sí, es mi caja', { cls: 'pri', d: m.id })}${btn('raiz', 'No, volver a leer', { d: 'leer' })}</div>`
      : r.nivel === 'ambar' ? `<h2>Mira tu caja. ¿Qué pone?</h2><p>Toca lo que sea <strong>exactamente igual</strong>. Si dudas, no elijas ninguno.</p>
        <div class="acc">${xs.map(x => btn('elegir', `${nombreLargo(x)}<br><span style="font-weight:400">${esc(capital(x.principios))}${x.dosis ? '' : '. Dosis: míralo en la caja'}</span>`, { d: x.id })).join('')}${btn('nose', 'Ninguno, o no lo sé', { cls: 'pri' })}</div>`
      : `<h2>Qué puedes hacer</h2><p>No te diré un nombre que no sé seguro. Haz otra foto, busca el nombre o enséñasela a tu farmacéutico.</p><div class="acc">${otros}</div>`;
    return `<div class="sem ${r.nivel}">${ico(cab[0])}<div><h1>${cab[1]}</h1></div></div><ul style="margin:20px 0">${r.motivos.map(k => `<li>${MOTIVOS[k]}</li>`).join('')}</ul>${ui.sinRed ? aviso('ojo', 'Sin conexión con la lista oficial', 'No he podido consultar CIMA. Inténtalo más tarde.') : ''}${cuerpo}`;
  },
  buscar() {
    return `<h1>Buscar una medicina</h1><label for="q">Nombre, o los 6 números del código nacional</label><input id="q" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(ui.q ?? '')}">
      <div class="acc">${btn('dictar', 'Decir el nombre', { icono: 'mic', d: 'q' })}</div><p id="dictado" role="status"></p><div id="resultados" aria-live="polite">${resultados(ui.q)}</div>`;
  },
  pauta() {
    const b = borrador, m = b.med, cad = S.estadoCaducidad(b.caducidad).estado === 'caducado';
    const base = { manana: '09:00', mediodia: '14:00', tarde: '18:00', noche: '22:00' };
    return `<h1>${b.itemId ? 'Cambiar horario' : 'Añadir medicina'}</h1><p class="dato">${nombreLargo(m)}</p><p>Copia lo que pone en tu receta o en tu hoja de tratamiento.</p><form id="f-pauta" novalidate>
      ${cad ? aviso('mal', 'CADUCADA', 'No se le puede poner horario.') : `<fieldset><legend>¿Cómo la tomas?</legend>${TIPOS.map(([k, t]) => `<label class="marca"><input type="radio" name="tipo" value="${k}" ${b.tipo === k ? 'checked' : ''}>${t}</label>`).join('')}</fieldset>
      ${m.principios.some(p => ['acenocumarol', 'warfarina'].includes(p)) ? aviso('info', 'Mira tu hoja de control', 'Con esta medicina la cantidad suele cambiar según el día.') : ''}
      <div data-tipo="variable" hidden><label for="hora1">¿A qué hora la tomas?</label><input id="hora1" type="time" value="${b.tipo === 'variable' ? b.horas[0] ?? '' : ''}"><p>Luego te preguntaré cuánto te toca cada día.</p></div>
      <div data-tipo="fija" hidden><fieldset><legend>¿A qué hora la tomas?</legend>${A.FRANJAS.map(([k, n]) => {
        const h = b.horas.find(x => A.franja(x) === k); return `<div class="marca"><input type="checkbox" id="h-${k}" ${h ? 'checked' : ''}><label for="h-${k}" style="margin:0">${n}</label><input type="time" id="t-${k}" aria-label="Hora de ${n.toLowerCase()}" value="${h ?? base[k]}"></div>`; }).join('')}</fieldset>
      <fieldset><legend>¿Qué días?</legend>${[1, 2, 3, 4, 5, 6, 0].map(d => `<label class="marca"><input type="checkbox" name="dia" value="${d}" ${b.dias.includes(d) ? 'checked' : ''}>${['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][d]}</label>`).join('')}</fieldset></div>
      <div data-tipo="fija sihacefalta" hidden><label for="cant">¿Cuánto cada vez? (${m.forma === 'pluma' ? 'unidades' : esc(m.forma || 'dosis')})</label><input id="cant" type="number" inputmode="decimal" min="0.5" max="${m.forma === 'pluma' ? 100 : 10}" step="0.5" value="${b.cantidad ?? ''}"></div>
      <div data-tipo="sihacefalta" hidden><label for="motivo">¿Para qué te la recetaron?</label><input id="motivo" autocomplete="off" placeholder="Por ejemplo: para el dolor" value="${esc(b.motivo ?? '')}">
      <label for="minh">¿Cuántas horas hay que esperar entre una toma y otra?</label><input id="minh" type="number" inputmode="decimal" min="1" max="72" step="0.5" value="${b.minHoras ?? ''}">
      <label for="max24">¿Cuántas veces como mucho en 24 horas?</label><input id="max24" type="number" inputmode="numeric" min="1" max="12" step="1" value="${b.max24 ?? ''}"><p>Si tu receta no lo pone, pregunta en la farmacia antes de seguir.</p></div>
      <label class="marca" data-tipo="fija variable" hidden><input type="checkbox" id="critica" ${b.critica ? 'checked' : ''}>Es muy importante no olvidarla</label>`}
      <label for="unid">¿Cuántas quedan en la caja? (si lo sabes)</label><input id="unid" type="number" inputmode="decimal" min="0" step="0.5" value="${b.unidades ?? ''}">
      <label for="cad">Fecha de caducidad (si la ves)</label><input id="cad" type="date" value="${b.caducidad ?? ''}">
      <p class="err" id="err" role="alert"></p><div class="acc"><button class="pri">Revisar antes de guardar</button></div></form>`;
  },
  revisar() {
    const b = borrador, m = b.med, av = avisosAlta(b), serio = av.some(a => a.serio), antes = b.itemId && pautaDe(b.itemId);
    const dias = b.tipo === 'variable' ? Object.keys(b.calendario).filter(f => f >= b.inicio && b.calendario[f] != null).sort() : [], ultimo = dias.at(-1), previo = antes?.tipo === 'variable' ? antes.calendario : {};
    const listaDias = dias.length ? `<h2>Compara cada día con tu hoja</h2><ul class="dias">${dias.map(f => `<li><span>${esc(diaTexto(f))}</span><strong>${cantidadTexto(b.calendario[f], m.forma)}${totalTexto(b.calendario[f], m.dosis) ? ` (${totalTexto(b.calendario[f], m.dosis)})` : ''}</strong>${previo[f] != null && previo[f] !== b.calendario[f] ? `<span>Antes: ${cantidadTexto(previo[f], m.forma)}</span>` : ''}</li>`).join('')}</ul>
      ${b.control ? `<p>Próximo control: <strong>${fechaCorta(b.control)}</strong>.</p>` : ''}${b.control && ultimo < A.sumarDias(b.control, -1) ? aviso('ojo', 'Faltan días hasta tu control', `Solo has anotado hasta el ${esc(diaTexto(ultimo).toLowerCase())}. Después no podré decirte cuánto te toca.`) : ''}
      <label class="marca"><input type="checkbox" class="req" id="comparado">He comparado cada día con mi hoja</label>` : '';
    return `<h1>¿Está todo bien?</h1>${datosMed(m)}${antes && planTexto(antes, m.forma) !== planTexto(b, m.forma) ? `<p class="et">Antes</p><p class="dato">${esc(planTexto(antes, m.forma))}</p>` : ''}<p class="et">${antes ? 'Ahora' : 'La tomarás así'}</p><p class="dato">${esc(planTexto(b, m.forma))}</p>${listaDias}
      ${b.empiezaManana ? aviso('info', 'Empieza mañana', 'Hoy ya has anotado alguna toma. Así evitamos una dosis doble.') : ''}${av.map(a => aviso(a.tipo, a.t, a.x)).join('')}
      ${serio ? '<label class="marca"><input type="checkbox" class="req" id="acepto">Lo consultaré con mi médico o farmacéutico antes de tomarla</label>' : ''}
      <div class="acc">${btn('guardar', 'Guardar', { cls: 'pri', mas: serio || dias.length ? 'disabled id="b-guardar"' : 'id="b-guardar"' })}${btn('volver', 'Corregir')}</div>`;
  },
  medicinas() {
    const xs = s.items.filter(i => !i.archivado);
    return `<h1>Mi botiquín</h1>${avisosBotiquin()}<ul class="lista">${xs.map(i => { const e = S.estadoCaducidad(i.caducidad); return `<li><button type="button" data-act="ficha" data-d="${esc(i.id)}">${i.foto ? `<img src="${esc(i.foto)}" alt="" width="72" height="72" style="object-fit:cover;border-radius:8px;flex:none">` : ico(e.estado === 'caducado' ? 'mal' : 'medicinas')}<span><b>${nombreLargo(i.med)}</b>${esc(capital(i.med.principios))}${e.estado === 'caducado' ? '. <span class="est atrasada">CADUCADA</span>' : ''}</span></button></li>`; }).join('')}</ul><div class="acc">${btn('raiz', 'Añadir una medicina', { cls: 'pri', d: 'leer', icono: 'leer' })}</div>${PIE}`;
  },
  ficha(id) {
    const i = item(id), m = i.med, n = m.info, e = S.estadoCaducidad(i.caducidad), p = pautaDe(id), q = S.diasRestantes(i, p ? [p] : []);
    const adv = n ? [n.ayunas && ['ojo', 'Antes de comer', n.comida], n.sueno && ['ojo', 'Da sueño', 'No conduzcas si te adormila. Cuidado con las caídas.'], n.sol && ['ojo', 'Cuidado con el sol', 'Usa protección y evita el sol fuerte.'], n.nevera && ['ojo', 'Nevera', n.nevera], ['info', 'Partir la pastilla', n.partir ?? 'No la partas sin preguntar antes en la farmacia.']].filter(Boolean).filter(a => m.forma !== 'pluma' || a[1] !== 'Partir la pastilla') : [];
    return `<h1>${nombreLargo(m)}</h1>${avisoEstado(m)}${e.estado === 'caducado' ? aviso('mal', 'CADUCADA', `Caducó el ${fechaCorta(i.caducidad)}. No la tomes. Llévala a la farmacia.`) : e.estado === 'pronto' ? aviso('ojo', 'Caduca pronto', `El ${fechaCorta(i.caducidad)}.`) : ''}
      ${i.foto ? `<img class="foto" src="${esc(i.foto)}" alt="Tu foto de la caja">` : ''}${datosMed(m)}
      ${n ? `<h2>En 10 segundos</h2><p class="dato" style="font-weight:400">${esc(n.para)} ${esc(n.como)}</p>
        ${botonVoz(id, 'pri')}
        <h2>Avisos</h2>${adv.map(a => aviso(a[0], a[1], esc(a[2]))).join('')}
        ${[['Para qué sirve', n.para], ['Cómo se suele tomar', n.como], ['Cuidado con…', n.cuidado], ['Cuándo consultar', n.consultar]].map(([t, x]) => `<h2>${t}</h2><p>${esc(x)}</p>`).join('')}`
      : (m.conduc ? aviso('ojo', 'Puede afectar al conducir', 'Lo avisa la ficha oficial. Pregunta antes de coger el coche.') : '') + `<div id="prospecto">${vistaProspecto(i)}</div>`}
      <h2>¿Tienes una duda?</h2><label for="duda">Por ejemplo: ¿esto da sueño?</label><input id="duda" autocomplete="off"><div class="acc fila">${btn('preguntar', 'Preguntar', { cls: 'pri', d: id })}${btn('dictar', 'Decirlo', { icono: 'mic', d: 'duda' })}</div><p id="dictado" role="status"></p><div id="respuesta" aria-live="polite"></div>
      <h2>Tu caja</h2><p>${esc(planTexto(p, m.forma))} ${p?.control ? `Próximo control: ${fechaCorta(p.control)}.` : ''} ${i.unidades != null ? `Quedan ${String(i.unidades).replace('.', ',')}${q != null ? `, para unos ${q} días` : ''}.` : ''} ${i.caducidad ? `Caduca el ${fechaCorta(i.caducidad)}.` : 'Caducidad sin anotar.'}</p>
      ${p?.tipo === 'variable' ? listaCantidades(p, m) : ''}<div class="acc">${p?.tipo === 'variable' ? btn('cantidades', 'Anotar cantidades de mi hoja', { cls: 'pri', d: id }) : ''}${btn('editar', p ? 'Cambiar horario' : 'Poner horario o caducidad', { d: id })}<label class="btn" for="foto" style="margin:0">${i.foto ? 'Cambiar la foto' : 'Hacer foto de la caja'}</label><input id="foto" class="oculto" type="file" accept="image/*" capture="environment" data-item="${esc(id)}">${btn('borrar', 'Quitar esta medicina', { cls: 'mal', d: id })}</div>
      <p class="pie">${m.fuente.tipo === 'cima' ? `Datos de CIMA (AEMPS), consultados el ${new Date(m.fuente.consultado).toLocaleDateString('es-ES')}. ${m.fuente.prospecto ? `<a href="${esc(m.fuente.prospecto)}" target="_blank" rel="noopener">Prospecto oficial</a>` : ''}` : 'Texto de demostración del 24 de diciembre de 2026, sin revisión clínica. Marca inventada.'} Esta app no sustituye a tu médico ni a tu farmacéutico.</p>`;
  },
  familia() {
    const f = s.familia, hoy = A.tomasDelDia(A.fechaLocal(new Date()), s.pautas, s.registros);
    if (!f.consentimiento) return `<h1>Familia</h1><p>Puedes dejar que una persona de confianza vea si has tomado tus medicinas. <strong>Tú decides</strong> y puedes quitarlo cuando quieras.</p><p>Verá: tus medicinas, si las has tomado y los avisos que elijas. No podrá cambiar nada.</p><label for="contacto">¿Quién será?</label><input id="contacto" autocomplete="off" value="${esc(f.contacto)}"><p class="err" id="err" role="alert"></p><div class="acc">${btn('consentir', 'Dar permiso', { cls: 'pri' })}${btn('ir', 'Hoja para el médico', { d: 'hoja' })}</div>${PIE}`;
    const exceso = s.ocasionales.filter(o => o.exceso && Date.now() - new Date(o.cuando) < 864e5), crit = f.critica ? A.criticasSinConfirmar(hoy, f.minutos) : [], poco = f.envase ? s.items.filter(i => { const p = pautaDe(i.id), d = p && S.diasRestantes(i, [p]); return d != null && d <= 7; }) : [];
    return `<h1>Familia</h1><p><strong>${esc(f.contacto)}</strong> puede ver, pero no cambiar nada. Permiso dado el ${fechaCorta(f.desde)}.</p>
      <h2>Lo que vería ahora</h2>${exceso.map(o => aviso('mal', 'Más de lo que dice la receta', `${esc(o.nombre)}, ${cuandoFue(o.cuando)}.`)).join('')}${crit.map(t => aviso('mal', 'Toma importante sin confirmar', `${nombreLargo(item(t.itemId).med)}, de las ${t.hora}.`)).join('')}${poco.map(i => aviso('ojo', 'Se acaba pronto', `${nombreLargo(i.med)}: para unos ${S.diasRestantes(i, [pautaDe(i.id)])} días.`)).join('')}
      <ul class="lista">${hoy.map(t => `<li class="av" style="margin:0">${ico(ESTADOS[t.estado][0])}<div><b>${t.hora.replace(/^0/, '')} · ${nombreLargo(item(t.itemId).med)}</b><span class="est ${t.estado}">${ESTADOS[t.estado][1]}</span></div></li>`).join('') || '<li>Hoy no hay tomas.</li>'}</ul>
      <h2>Qué avisos recibe</h2><label class="marca"><input type="checkbox" data-fam="critica" ${f.critica ? 'checked' : ''}>Una toma importante sin confirmar</label><label for="min">Avisar después de</label><select id="min" data-fam="minutos">${[15, 30, 60, 120].map(n => `<option value="${n}" ${n === f.minutos ? 'selected' : ''}>${n} minutos</option>`).join('')}</select><label class="marca"><input type="checkbox" data-fam="envase" ${f.envase ? 'checked' : ''}>Quedan 7 días o menos de una caja</label>
      ${aviso('ojo', 'Esto es un ensayo', 'Este prototipo todavía no envía nada a nadie.')}<div class="acc">${btn('ir', 'Hoja para el médico', { cls: 'pri', d: 'hoja' })}${btn('revocar', 'Quitar el permiso', { cls: 'mal' })}</div>${PIE}`;
  },
  hoja() {
    const xs = s.items.filter(i => !i.archivado && pautaDe(i.id)), resto = s.items.filter(i => !i.archivado && !pautaDe(i.id));
    return `<div class="hoja"><h1>Hoja para el médico</h1><p><strong>${esc(s.perfil.nombre || 'Nombre sin anotar')}</strong><br>Hecha el ${new Date().toLocaleString('es-ES', { dateStyle: 'long', timeStyle: 'short' })}</p>
      <h2>Alergias</h2><p><strong>${esc(s.perfil.alergias.map(mayus).join(', ') || 'Sin anotar. Hay que preguntar a la persona.')}</strong></p>
      <h2>Lo que toma</h2><dl>${xs.map(i => { const p = pautaDe(i.id); return `<div><dt>${nombreLargo(i.med)}</dt><dd>${esc(capital(i.med.principios))}. ${esc(planTexto(p, i.med.forma))}${p.critica ? ' Toma importante.' : ''}${hojaExtra(p, i)}</dd></div>`; }).join('') || '<dd>Nada anotado.</dd>'}</dl>
      ${resto.length ? `<h2>También tiene en casa</h2><p>${resto.map(i => nombreLargo(i.med) + (caducado(i) ? ' (caducada)' : '')).join(', ')}</p>` : ''}
      <p class="pie">Datos anotados por la persona o su familia, sin comprobar por un profesional. ${s.demo ? 'DATOS DE EJEMPLO.' : ''}</p></div><div class="acc noprint">${btn('imprimir', 'Imprimir o guardar en PDF', { cls: 'pri' })}${btn('copiar', 'Copiar el texto')}</div>`;
  },
  ajustes() {
    const a = s.ajustes, op = [...new Set(CATALOGO.flatMap(m => [...m.familias, ...m.principios]))].filter(x => !s.perfil.alergias.includes(x)).sort((x, y) => x.localeCompare(y, 'es'));
    return `<h1>Ajustes</h1><h2>Tamaño de la letra</h2><div class="fila">${['Grande', 'Más grande', 'Extra grande'].map((t, i) => btn('texto', t, { d: i, mas: `aria-pressed="${a.texto === i}"` })).join('')}</div>
      <h2>Velocidad de la voz</h2><div class="fila">${[[0.65, 'Muy lenta'], [0.85, 'Lenta'], [1, 'Normal']].map(([v, t]) => btn('voz', t, { d: v, mas: `aria-pressed="${a.voz === v}"` })).join('')}</div>
      <h2>Avisos de las tomas</h2><label class="marca"><input type="checkbox" data-aj="sonido" ${a.sonido ? 'checked' : ''}>Con sonido</label><label class="marca"><input type="checkbox" data-aj="vibrar" ${a.vibrar ? 'checked' : ''}>Con vibración</label>${aviso('ojo', 'Deja la app abierta', 'Esta versión de prueba solo avisa si está abierta en pantalla.')}${btn('probar', 'Probar un aviso')}
      <h2>Mis datos</h2><label for="nombre">Nombre</label><input id="nombre" autocomplete="off" value="${esc(s.perfil.nombre)}">
      <label for="alergia">Añadir una alergia</label><select id="alergia"><option value="">Elige…</option>${op.map(x => `<option value="${esc(x)}">${esc(mayus(x))}</option>`).join('')}</select><div class="acc">${s.perfil.alergias.map(x => btn('quitaralergia', `Quitar: ${esc(mayus(x))}`, { d: x })).join('')}</div>
      <h2>Borrar</h2><div class="acc">${s.demo ? btn('ejemplos', 'Recargar los ejemplos') + btn('empezar', 'Quitar los ejemplos y empezar vacío') : ''}${btn('borrartodo', 'Borrar todos mis datos', { cls: 'mal' })}</div><p>Tus datos están solo en este aparato, cifrados.</p>${PIE}`;
  },
};
const avisoEstado = m => ['revocada', 'suspendida'].includes(m.estado) ? aviso('mal', m.estado === 'revocada' ? 'Ya no está autorizada' : 'Autorización suspendida', 'Lo dice la lista oficial (CIMA). Habla con tu médico o farmacéutico antes de tomarla. No la dejes por tu cuenta.') : '';
const botonVoz = (d, cls = '') => `<div class="fila">${btn('leervoz', 'Leer en voz alta', { cls, d, icono: 'voz' })}${btn('pausa', 'Pausa', { mas: 'hidden' })}</div>`;
const fechaMs = n => new Date(n).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
// Solo cambia dónde se corta la línea: la cifra va siempre con su unidad.
const unida = x => esc(x).replace(/(\d) (?=(mg|g|mcg|µg|microgramos|miligramos|gramos|ml|unidades|comprimidos?|cápsulas?|horas|días)\b)/g, '$1\u00a0');
/** Texto literal del prospecto, por secciones. Tablas y dibujos se señalan, no se aplanan. */
function vistaProspecto(i) {
  const p = i.prospecto, url = i.med.fuente.prospecto, enlace = url ? `<p><a href="${esc(url)}" target="_blank" rel="noopener">Abrir el prospecto oficial completo</a></p>` : '';
  if (!p) return ui.cargando === i.id ? '<p role="status">Trayendo el prospecto oficial…</p>' : aviso('ojo', 'No tengo el prospecto', 'Necesito conexión para traerlo. Mientras tanto, pregunta en tu farmacia.') + btn('traer', 'Intentarlo otra vez', { d: i.id }) + enlace;
  if (!p.secciones.length) return aviso('ojo', 'Prospecto sin texto', 'La lista oficial no lo ofrece por partes. Ábrelo completo o pregunta en tu farmacia.') + enlace;
  const bloque = b => b.t === 'h' ? `<h3>${unida(b.x)}</h3>` : b.t === 'p' ? `<p>${unida(b.x)}</p>` : b.t === 'li' ? `<p class="punto"><span aria-hidden="${!b.n}">${b.n ? b.n + '.' : '•'}</span><span>${unida(b.x)}</span></p>`
    : `<p class="falta">${b.t === 'tabla' ? 'Aquí hay una tabla.' : 'Aquí hay un dibujo.'} ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">Verlo en el prospecto oficial</a>` : 'Mírala en el prospecto de papel.'}</p>`;
  return `<h2>Prospecto oficial</h2><p>Es el texto de la Agencia Española de Medicamentos, sin cambiar.${p.fecha ? ` Versión del ${fechaMs(p.fecha)}.` : ''}</p>
    ${i.cambiado && Date.now() - new Date(i.cambiado) < 30 * 864e5 ? aviso('ojo', 'El prospecto ha cambiado', `Hay una versión nueva desde el ${fechaMs(i.cambiado)}. Si tienes dudas, pregunta en tu farmacia.`) : ''}
    ${p.secciones.map(x => `<details ${x.seccion === '1' ? 'open' : ''}><summary>${TITULOS[x.seccion]}</summary>${botonVoz(`${i.id}#${x.seccion}`)}${x.seccion === '3' ? aviso('ojo', 'Sigue tu receta', 'Las cantidades de este texto son generales. La tuya es la que te dio tu médico.') : ''}<div class="lit">${x.bloques.map(bloque).join('')}</div></details>`).join('')}${enlace}`;
}
/** Trae o renueva el prospecto (cada 7 días). Si falla, se queda el guardado. */
async function traerProspecto(id) {
  const i = item(id), f = i?.med.fuente; if (f?.tipo !== 'cima' || !f.nregistro || ui.cargando === id) return;
  if (i.prospecto && Date.now() - new Date(i.prospecto.consultado) < 7 * 864e5) return;
  ui.cargando = id; if (!i.prospecto && $('#prospecto')) $('#prospecto').innerHTML = vistaProspecto(i);
  let p = null, antes = i.med.estado;
  try { p = await pedirProspecto(f.nregistro); } catch { /* se avisa en pantalla si no hay copia */ }
  ui.cargando = null;
  if (!s.items.includes(i)) return; // Se quitó mientras llegaba.
  if (p) {
    if (i.prospecto?.fecha && p.fecha && p.fecha > i.prospecto.fecha) i.cambiado = new Date().toISOString();
    if (p.secciones.length || !i.prospecto) i.prospecto = p;
    i.med.estado = p.estado; salvar();
  }
  if (ui.p !== 'ficha' || ui.d !== id || voz) return;
  if (p && p.estado !== antes) return pintar();
  if ($('#prospecto') && !$('#prospecto').contains(document.activeElement)) $('#prospecto').innerHTML = vistaProspecto(i);
}
// En el desplegable cabe poco: la frase corta va dentro y los mg debajo, siempre enteros.
const corta = (n, forma) => cantidadTexto(n, forma).replace(/ (de )?(comprimidos?|cápsulas?)(?= y |$)/, (x, de) => de || n % 1 && n > 1 ? '' : x);
const sumaTexto = (n, m) => totalTexto(n, m.dosis) ? `Son ${totalTexto(n, m.dosis)}` : '';
/** Próximos días anotados de una pauta variable. */
const listaCantidades = (p, m) => { const hoy = A.fechaLocal(new Date()), fs = Array.from({ length: 7 }, (_, k) => A.sumarDias(hoy, k)); return `<ul class="dias">${fs.map(f => `<li><span>${esc(diaTexto(f))}</span><strong>${cantidadTexto(p.calendario[f], m.forma)}${totalTexto(p.calendario[f], m.dosis) ? ` (${totalTexto(p.calendario[f], m.dosis)})` : ''}</strong></li>`).join('')}</ul>`; };
/** Lo que un médico necesita y la pauta sola no dice: cantidades por día, olvidos y uso real. */
function hojaExtra(p, i) {
  const hoy = A.fechaLocal(new Date());
  if (p.tipo === 'sihacefalta') { const n = h => tomadas().filter(e => e.principios.some(x => i.med.principios.includes(x)) && Date.now() - new Date(e.cuando) < h * 36e5).length; return ` <br>Tomas con ${esc(i.med.principios.join(' o '))}: ${n(24)} en las últimas 24 horas, ${n(168)} en 7 días.`; }
  if (p.tipo !== 'variable') return '';
  const no = Array.from({ length: 14 }, (_, k) => A.sumarDias(hoy, -1 - k)).flatMap(f => A.tomasDelDia(f, [p], s.registros)).filter(t => A.abierta(t) || t.estado === 'no_tomada');
  return `${listaCantidades(p, i.med)}${p.control ? `Próximo control: ${fechaCorta(p.control)}. ` : ''}Sin tomar o sin confirmar en 14 días: ${no.length ? esc(no.map(t => fechaCorta(t.fecha)).join('; ')) : 'ninguna'}.`;
}
/** Avisa antes de quedarse sin cantidades, no el mismo día. */
function avisoCalendario() {
  const hoy = A.fechaLocal(new Date());
  return s.pautas.filter(p => p.activa && p.tipo === 'variable' && (!p.hasta || p.hasta > hoy) && pautaDe(p.itemId) === p).map(p => {
    const m = item(p.itemId).med, fin = A.cubiertoHasta(p.calendario, hoy > p.desde ? hoy : p.desde), quedan = fin ? A.diasEntre(hoy, fin) : -1, ctrl = p.control ? A.diasEntre(hoy, p.control) : null;
    return `<div style="margin-top:16px">${ctrl != null && ctrl >= 0 && ctrl <= 2 ? aviso('ojo', ctrl ? (ctrl === 1 ? 'Mañana tienes control' : 'Tienes control en 2 días') : 'Hoy tienes control', `${nombreLargo(m)}. Lleva tu hoja. Cuando te den la nueva, anota aquí las cantidades.`) : ''}${fin && quedan <= 2 ? aviso('ojo', 'Se acaban las cantidades anotadas', `${nombreLargo(m)}: solo tengo hasta ${quedan === 0 ? 'hoy' : `el ${esc(diaTexto(fin).toLowerCase())}`}.`) + btn('cantidades', 'Anotar cantidades', { d: p.itemId }) : ''}</div>`;
  }).join('');
}
const TIPOS = [['fija', 'Siempre la misma cantidad, a sus horas'], ['variable', 'La cantidad cambia según el día'], ['sihacefalta', 'Solo si me hace falta'], ['guardar', 'No la tomo ahora. Solo la guardo']];
function verTipo() { const k = $('[name=tipo]:checked')?.value; document.querySelectorAll('[data-tipo]').forEach(e => { e.hidden = !e.dataset.tipo.split(' ').includes(k); }); }
const datosMed = m => `<p class="et">Nombre de la caja</p><p class="dato">${nombreLargo(m)}</p><p class="et">Principio activo (lo que hace efecto)</p><p class="dato">${esc(capital(m.principios))}</p><p class="et">Dosis y forma</p><p class="dato">${nombreLargo({ nombre: m.dosisTexto })}${m.forma ? `, ${esc(m.forma)}` : ''}</p>`;
function resultados(q) {
  if (!q || q.trim().length < 2) return '';
  if (normalizarCn(q) && !catalogoVivo().some(m => m.cn === normalizarCn(q))) return btn('cn', `Consultar el código ${normalizarCn(q)} en CIMA`, { cls: 'pri', d: normalizarCn(q) });
  const cn = normalizarCn(q), xs = cn ? catalogoVivo().filter(m => m.cn === cn) : buscar(q, catalogoVivo());
  return xs.length ? `<h2>¿Es una de estas?</h2><p>Compara el nombre y el número con tu caja.</p><div class="acc">${xs.map(m => btn('elegir', `${nombreLargo(m)}<br><span style="font-weight:400">${esc(capital(m.principios))}</span>`, { d: m.id })).join('')}</div>` : aviso('info', 'No la encuentro', 'Prueba con otras letras o pregunta en tu farmacia.');
}
function avisosBotiquin() {
  const ids = xs => xs.map(i => nombreLargo(i.med)).join(' y ');
  return S.duplicidades(s.items).map(d => aviso('mal', 'Posible medicina repetida', `${ids(d.items)} llevan lo mismo: ${esc(d.principio)}. No las tomes juntas sin preguntar.`)).join('')
    + S.interacciones(s.items, INTERACCIONES).map(r => aviso(r.grave ? 'mal' : 'ojo', 'Pregunta antes de juntarlas', `${ids(r.items)}. ${esc(r.texto)}`)).join('')
    + '<p>Solo revisamos una lista corta de mezclas. Si no ves un aviso, no significa que sea seguro. Pregunta en tu farmacia.</p>';
}
function avisosAlta(b) {
  const nuevo = { id: b.itemId ?? 'nuevo', med: b.med }, todos = [...s.items.filter(i => i.id !== b.itemId), nuevo], con = xs => xs.filter(i => i !== nuevo).map(i => nombreLargo(i.med)).join(' y '), v = [];
  if (S.alergiasDe(b.med, s.perfil.alergias).length) v.push({ tipo: 'mal', serio: true, t: 'ALERGIA', x: `Has anotado alergia a ${esc(S.alergiasDe(b.med, s.perfil.alergias).join(', '))}. No la tomes sin hablar con tu médico.` });
  if (['revocada', 'suspendida'].includes(b.med.estado)) v.push({ tipo: 'mal', serio: true, t: b.med.estado === 'revocada' ? 'Ya no está autorizada' : 'Autorización suspendida', x: 'Lo dice la lista oficial (CIMA). Habla con tu médico o farmacéutico antes de tomarla.' });
  if (S.estadoCaducidad(b.caducidad).estado === 'caducado') v.push({ tipo: 'mal', t: 'CADUCADA', x: 'No la tomes. Llévala a la farmacia.' });
  for (const d of S.duplicidades(todos)) if (d.items.includes(nuevo)) v.push({ tipo: 'mal', serio: true, t: 'Puede que ya la tomes', x: `${con(d.items)} también lleva ${esc(d.principio)}. Tomar las dos puede ser demasiado.` });
  for (const r of S.interacciones(todos, INTERACCIONES)) if (r.items.includes(nuevo)) v.push({ tipo: r.grave ? 'mal' : 'ojo', serio: r.grave, t: `Cuidado con ${con(r.items)}`, x: esc(r.texto) });
  return v;
}

/* ---------- Tomas ---------- */
function registrar(id, r) {
  const t = toma(id), i = item(t.itemId), previo = s.registros[id];
  if (i.unidades != null) { // El envase cuadra también al deshacer.
    if (previo?.estado === 'tomada') i.unidades += previo.descontado ?? 0;
    if (r?.estado === 'tomada') { r.descontado = Math.min(i.unidades, t.cantidad); i.unidades -= r.descontado; }
  }
  if (r) s.registros[id] = r; else delete s.registros[id];
  ultimoToque = Date.now(); salvar();
}
let ultimoToque = 0; // Tras anotar algo, 0,9 s sin aceptar toques: un temblor no puede confirmar ni deshacer nada.
function tomar(id, seguro = false) {
  const t = toma(id), i = item(t.itemId), r = A.revisarTomar(t, i, { pautas: s.pautas, registros: s.registros, caducado: caducado(i) });
  if (r.bloqueo === 'ya_tomada') return dialogo('Ya está anotada', '<p>Esta toma ya consta como tomada. No la tomes otra vez.</p>', btn('cerrar', 'Entendido', { cls: 'pri' }));
  if (r.bloqueo === 'caducado') return dialogo('Está caducada', '<p>No la tomes. Llama a tu farmacia para conseguir otra caja.</p>', btn('cerrar', 'Entendido', { cls: 'pri' }));
  if (r.bloqueo === 'sin_dosis') return dialogo('No sé cuánto te toca', '<p>Mira tu hoja de control y anota las cantidades. Si no la tienes, llama a tu centro de salud.</p>', btn('cantidades', 'Anotar cantidades', { cls: 'pri', d: i.id }) + btn('cerrar', 'Cerrar'));
  if (r.bloqueo === 'descanso') return dialogo('Hoy no toca', '<p>Según tu hoja, este día no se toma. Si ya la has tomado, llama hoy a tu centro de salud.</p>', btn('cerrar', 'Entendido', { cls: 'pri' }));
  // La misma sustancia tomada hace poco "por si hacía falta".
  const prn = s.pautas.filter(p => p.activa && p.tipo === 'sihacefalta' && item(p.itemId)?.med.principios.some(x => i.med.principios.includes(x))).sort((a, b) => b.minHoras - a.minHoras)[0], cerca = prn && A.revisarSiHaceFalta(prn, i.med.principios, tomadas());
  if (cerca && !cerca.puede && !seguro) return dialogo('Ya has tomado algo igual', `<p><strong>${esc(cerca.ultima.nombre)}</strong>, ${cuandoFue(cerca.ultima.cuando)}, lleva lo mismo: ${esc(i.med.principios.join(' y '))}.</p><p>Si <strong>aún no la has tomado</strong>, espera y llama a tu farmacia.</p>`, btn('cerrar', 'Volver sin anotar', { cls: 'pri' }) + btn('tomarseguro', 'Ya la he tomado', { d: id }));
  if (r.aviso && !seguro) return dialogo(r.aviso === 'muy_pronto' ? 'Todavía es pronto' : 'Ha pasado mucho tiempo',
    r.aviso === 'muy_pronto' ? `<p>Esta toma es a las <strong>${horaDe(t.prevista)}</strong>${t.fecha !== A.fechaLocal(new Date()) ? ` (${esc(fechaLarga(t.prevista))})` : ''}. ¿Seguro que ya la has tomado?</p>` : '<p>Si <strong>aún no la has tomado</strong>, llama antes a tu farmacia o a tu médico. No tomes dos dosis juntas.</p><p>Si <strong>ya la tomaste</strong>, anótalo aquí.</p>',
    btn('cerrar', 'Volver sin anotar', { cls: 'pri' }) + btn('tomarseguro', 'Ya la he tomado', { d: id }));
  registrar(id, { estado: 'tomada', cantidad: t.cantidad, cuando: new Date().toISOString() });
  anotar(id, `<strong>${nombreLargo(i.med)}</strong>: ${cantidadTexto(t.cantidad, i.med.forma).toLowerCase()}, a las ${horaDe(new Date())}.`);
}
function apuntarPrn(id, exceso = false) {
  const p = s.pautas.find(x => x.id === id), i = item(p.itemId), r = revisarPrn(p);
  if (caducado(i) || (!r.puede && !exceso)) return ACC.prn(id); // Pudo cambiar mientras el diálogo estaba abierto.
  const o = { id: uid(), pautaId: id, nombre: i.med.nombre, principios: i.med.principios, cantidad: p.cantidad, cuando: new Date().toISOString(), ...(r.puede ? {} : { exceso: true }) };
  if (i.unidades != null) { o.descontado = Math.min(i.unidades, p.cantidad); i.unidades -= o.descontado; }
  s.ocasionales = [...s.ocasionales.filter(x => Date.now() - new Date(x.cuando) < 90 * 864e5), o]; ultimoToque = Date.now(); salvar();
  anotar('prn:' + o.id, `<strong>${nombreLargo(i.med)}</strong>: ${cantidadTexto(p.cantidad, i.med.forma).toLowerCase()}, a las ${horaDe(new Date())}.${o.exceso ? ` <strong>Has tomado más de lo que dice tu receta.</strong> Llama ahora a Toxicología, <a href="tel:+34915620420">91 562 04 20</a>, a cualquier hora. Si te encuentras mal, llama al <a href="tel:112">112</a>.` : ''}`);
}
function quitarPrn(id) {
  const o = s.ocasionales.find(x => x.id === id); if (!o) return;
  const i = item(s.pautas.find(p => p.id === o.pautaId)?.itemId); if (i?.unidades != null) i.unidades += o.descontado ?? 0;
  s.ocasionales = s.ocasionales.filter(x => x !== o); ultimoToque = Date.now(); salvar();
}
function anotar(id, texto) { cerrar(); ui.anotado = { id, texto }; ui.p = 'hoy'; ui.pila = []; pintar(true); decir('Anotado'); }

/* ---------- Aviso a pantalla completa ---------- */
let sonido = null, avisada = '';
function pararSonido() { clearInterval(sonido?.t); sonido?.ctx.close?.().catch(() => {}); sonido = null; navigator.vibrate?.(0); }
function sonar() {
  pararSonido();
  const toque = ctx => {
    if (s.ajustes.vibrar) navigator.vibrate?.([500, 200, 500]);
    if (s.ajustes.sonido && ctx.currentTime !== undefined) for (const [f, d] of [[660, 0], [880, 0.35]]) { // Tonos medios: se oyen mejor con pérdida auditiva por edad.
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + d; o.frequency.value = f; o.connect(g).connect(ctx.destination);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32); o.start(t); o.stop(t + 0.33); }
  };
  try { const ctx = new AudioContext(); let n = 0; toque(ctx); sonido = { ctx, t: setInterval(() => ++n < 20 ? toque(ctx) : clearInterval(sonido?.t), 3000) }; } catch { /* sin audio: queda la pantalla */ }
}
function mostrarAviso(t) { dialogo('Es la hora de tu medicina', tarjeta(t, true), btn('silencio', 'Parar el sonido'), 'aviso'); sonar(); }
setInterval(() => {
  if (!s) return;
  const t = A.proximaToma(s.pautas, s.registros), pasado = t && Date.now() - t.cuando;
  if (t && pasado >= 0 && pasado < 12e4 && avisada !== t.id + t.cuando && !$('#dialogo').open) {
    avisada = t.id + t.cuando; ui.anotado = null; mostrarAviso(t);
    if (document.hidden && globalThis.Notification?.permission === 'granted') try { new Notification('Es la hora de tu medicina'); } catch { /* sin nombre del fármaco por privacidad */ }
  } else if (ui.p === 'hoy' && !$('#dialogo').open && !$('#main').contains(document.activeElement?.closest?.('button'))) pintar();
}, 15000);

/* ---------- Voz ---------- */
let voz = null;
function pararVoz() { if (voz) { voz.b.querySelector('span').textContent = 'Leer en voz alta'; voz.pausa.hidden = true; } voz = null; globalThis.speechSynthesis?.cancel(); reco?.abort(); reco = null; }
function leerVoz(d) {
  const sy = globalThis.speechSynthesis, misma = voz?.d === d, [id, sec] = d.split('#'), i = item(id), n = i.med.info;
  if (!sy) return dialogo('No puedo leer en voz alta', '<p>Este aparato no tiene voz. Pide a alguien que te lo lea.</p>', btn('cerrar', 'Entendido', { cls: 'pri' }));
  pararVoz(); if (misma) return;
  const partes = sec ? paraVoz(i.prospecto.secciones.find(x => x.seccion === sec))
    : [`${i.med.nombre}. Lleva ${i.med.principios.join(' y ')}.`, `Para qué sirve. ${n.para}`, `Cómo se suele tomar. ${n.como}`, `Cuidado. ${n.cuidado}`, `Cuándo consultar. ${n.consultar}`];
  const b = $(`[data-act=leervoz][data-d="${CSS.escape(d)}"]`), yo = voz = { d, b, pausa: b.nextElementSibling };
  partes.forEach((x, k) => { const u = new SpeechSynthesisUtterance(x); u.lang = 'es-ES'; u.rate = s.ajustes.voz; if (k === partes.length - 1) u.onend = () => { if (voz === yo) pararVoz(); }; sy.speak(u); });
  b.querySelector('span').textContent = 'Parar'; yo.pausa.hidden = false; yo.pausa.querySelector('span').textContent = 'Pausa';
}
let reco = null;
function dictar(destino) {
  const R = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition, est = $('#dictado');
  if (!R) return est.textContent = 'Aquí no puedo escucharte. Escríbelo, por favor.';
  reco?.abort(); reco = new R(); reco.lang = 'es-ES'; est.textContent = 'Te escucho. Habla despacio.';
  reco.onresult = e => { const r = e.results[0][0], q = $('#' + destino); if (!q) return; // Lo oído se escribe para que la persona lo vea; nunca se acepta solo.
    q.value = r.transcript; est.textContent = r.confidence && r.confidence < 0.6 ? `No te he oído bien. ¿Has dicho «${r.transcript}»?` : `He entendido: «${r.transcript}».`; if (destino === 'q') { ui.q = q.value; $('#resultados').innerHTML = resultados(ui.q); } };
  reco.onerror = () => { est.textContent = 'No te he oído. Prueba otra vez o escríbelo.'; };
  try { reco.start(); } catch { est.textContent = 'Aquí no puedo escucharte. Escríbelo, por favor.'; }
}

/* ---------- Cámara ---------- */
/** Punto de conexión del OCR: debe devolver {texto, confianza 0..1} o null. Sin OCR, el código solo da ámbar. */
const lectorTexto = { leer: async _lienzo => null };
function pararCamara() { clearTimeout(camara?.t); camara?.flujo?.getTracks().forEach(t => t.stop()); camara = null; }
async function iniciarCamara() {
  pararCamara();
  if (!navigator.mediaDevices?.getUserMedia || !globalThis.BarcodeDetector || ui.camaraNo) return; // Queda la simulación.
  const yo = camara = {}; let flujo;
  try { flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 } } }); } catch { ui.camaraNo = true; return; }
  if (camara !== yo || ui.p !== 'leer') return flujo.getTracks().forEach(t => t.stop());
  yo.flujo = flujo;
  const v = document.createElement('video'); v.playsInline = v.muted = true; v.srcObject = flujo; $('#cam .caja').replaceWith(v); $('#b-sim').hidden = true;
  await v.play().catch(() => {});
  const pista = flujo.getVideoTracks()[0];
  if (pista.getCapabilities?.().torch) $('#linterna').innerHTML = btn('linterna', 'Encender la linterna', { icono: 'luz' });
  const det = new BarcodeDetector({ formats: ['data_matrix', 'ean_13'] }), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  const mirar = async () => {
    if (camara !== yo || !$('#guia')) return;
    if (v.videoWidth) {
      c.width = 320; c.height = Math.round(320 * v.videoHeight / v.videoWidth); x.drawImage(v, 0, 0, c.width, c.height);
      const q = calidadImagen(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
      const guia = q.oscura ? 'Hay poca luz. Acércate a una ventana.' : q.reflejo ? 'Hay un reflejo. Inclina un poco la caja.' : q.borrosa ? 'Se ve borroso. No muevas la caja.' : 'Busca el código de la caja.';
      if ($('#guia').textContent !== guia) $('#guia').textContent = guia;
      const cods = await det.detect(v).catch(() => []), cod = cods.find(k => k.format === 'data_matrix') ?? cods[0];
      if (cod && camara === yo) { const ocr = await lectorTexto.leer(v).catch(() => null); if (camara === yo) return evaluar({ codigo: { formato: cod.format, valor: cod.rawValue }, ocr, calidad: q }); }
    }
    yo.t = setTimeout(mirar, 400);
  };
  mirar();
}
async function evaluar(entrada) {
  const c = entrada.codigo && leerCodigo(entrada.codigo); ui.extra = []; ui.sinRed = false;
  if (c?.ok && c.cn && !catalogoVivo().some(m => m.cn === c.cn)) { const m = await oficial(c.cn); if (m) ui.extra = [m]; }
  ui.lectura = evaluarLectura(entrada, [...catalogoVivo(), ...ui.extra]); ir('resultado');
}
async function oficial(cn) { try { return await pedirCima(cn); } catch { ui.sinRed = true; return null; } }

/* ---------- Acciones ---------- */
/** Primer día editable: hoy, o mañana si la toma de hoy ya está anotada (lo tomado no se reescribe). */
function prepararCalendario() {
  const b = borrador, hoy = A.fechaLocal(new Date()), p = b.itemId && pautaDe(b.itemId), hecha = p?.tipo === 'variable' && p.horas.some(h => s.registros[`${p.id}|${hoy}|${h}`]?.estado);
  b.inicio = b.empiezaManana || hecha ? A.sumarDias(hoy, 1) : hoy;
  const ult = Object.keys(b.calendario).filter(f => f >= b.inicio).sort().at(-1); b.diasVista = Math.max(7, Math.ceil(((ult ? A.diasEntre(b.inicio, ult) : 0) + 1) / 7) * 7);
}
function editar(med, i = null, ex = {}, destino = 'pauta') {
  const p = i && pautaDe(i.id);
  borrador = { med, itemId: i?.id ?? null, horas: p?.horas ?? [], dias: p?.dias ?? [0, 1, 2, 3, 4, 5, 6], cantidad: p?.cantidad ?? null, tipo: p?.tipo ?? (p || !i ? 'fija' : 'guardar'), calendario: { ...p?.calendario }, control: p?.control ?? null, minHoras: p?.minHoras ?? null, max24: p?.max24 ?? null, motivo: p?.motivo ?? '', critica: p?.critica ?? false, unidades: i?.unidades ?? null, caducidad: i ? i.caducidad : ex.caducidad ?? null, lote: i ? i.lote : ex.lote ?? null };
  if (destino === 'pauta') ir('pauta');
}
const ACC = {
  ir: d => ir(d), raiz: d => { ui.anotado = null; ir(d, null, { raiz: true }); }, volver, cerrar, ficha: d => ir('ficha', d),
  tomar: d => tomar(d), tomarseguro: d => tomar(d, true), siguiente() { ui.anotado = null; pintar(true); },
  prn(d) {
    const p = s.pautas.find(x => x.id === d), i = item(p.itemId), r = revisarPrn(p), mia = s.ocasionales.filter(o => o.pautaId === d).at(-1), cad = caducado(i);
    const otra = r.ultima ? `<p>La última vez: <strong>${cuandoFue(r.ultima.cuando)}</strong>${r.ultima.nombre !== i.med.nombre ? ` (${esc(r.ultima.nombre)}, que lleva lo mismo)` : ''}. En 24 horas: ${r.en24} de ${p.max24}.</p>` : '<p>No has anotado ninguna todavía.</p>';
    const prox = A.tomasDelDia(A.fechaLocal(new Date()), s.pautas, s.registros).find(t => A.abierta(t) && t.itemId !== i.id && item(t.itemId).med.principios.some(x => i.med.principios.includes(x)) && t.prevista - Date.now() < p.minHoras * 36e5);
    const fin = (mia ? btn('quitarprn', `Quitar la de ${cuandoFue(mia.cuando)}`, { d: mia.id }) : '');
    if (cad) return dialogo('Está caducada', '<p>No la tomes. Llama a tu farmacia para conseguir otra caja.</p>', btn('cerrar', 'Entendido', { cls: 'pri' }));
    if (!r.puede) return dialogo('Todavía no', `<p><strong>${nombreLargo(i.med)}</strong></p><p>${r.motivo === 'maximo' ? `Ya has llegado al máximo de tu receta: ${p.max24} en 24 horas.` : `Tu receta dice esperar al menos ${String(p.minHoras).replace('.', ',')} horas.`} Podrás desde <strong>${cuandoFue(r.desde)}</strong>.</p>${otra}<p>Si no aguantas hasta entonces, llama a tu médico o a tu farmacia.</p>`, btn('cerrar', 'Entendido, espero', { cls: 'pri' }) + btn('prnexceso', 'Ya la he tomado', { d }) + fin);
    dialogo('¿La vas a tomar ahora?', `<p><strong>${nombreLargo(i.med)}</strong>, ${esc(p.motivo)}</p><p class="dato">${cantidadTexto(p.cantidad, i.med.forma)}</p>${otra}${prox ? aviso('mal', 'Espera: hoy te toca otra igual', `${nombreLargo(item(prox.itemId).med)}, a las ${horaDe(prox.prevista)}, lleva lo mismo. Pregunta antes en tu farmacia.`) : ''}`, btn('prnsi', 'Sí, anotar que la tomo', { cls: prox ? '' : 'pri', d, icono: 'ok' }) + btn('cerrar', 'No', { cls: prox ? 'pri' : '' }) + fin);
  },
  prnsi: d => apuntarPrn(d), prnexceso: d => dialogo('¿Ya la has tomado?', '<p>Anótala solo si <strong>ya la has tomado</strong>. Es importante que quede apuntada.</p>', btn('cerrar', 'No la he tomado', { cls: 'pri' }) + btn('prnexcesosi', 'Sí, ya la he tomado', { cls: 'mal', d })), prnexcesosi: d => apuntarPrn(d, true),
  quitarprn: d => dialogo('¿Quitar esta anotación?', '<p>Hazlo solo si <strong>no la tomaste</strong>. Si la quitas, no la contaré para la siguiente.</p>', btn('cerrar', 'No, dejarla', { cls: 'pri' }) + btn('quitarprnsi', 'Sí, no la tomé', { cls: 'mal', d })), quitarprnsi(d) { quitarPrn(d); cerrar(); ui.anotado = null; pintar(true); decir('Anotación quitada'); },
  cantidades(d) {
    const i = item(d), p = pautaDe(d); cerrar(); if (p?.tipo !== 'variable') return editar(i.med, i);
    editar(i.med, i, {}, 'cantidades');
    borrador.empiezaManana = p.desde > A.fechaLocal(new Date()); prepararCalendario(); ui.anotado = null; ir('cantidades');
  },
  masdias() { borrador.diasVista = Math.min(56, borrador.diasVista + 7); const f = A.sumarDias(borrador.inicio, borrador.diasVista - 7); pintar(); $('#c-' + f)?.focus(); },
  repetir() { const b = borrador; let n = 0; for (let k = 7; k < b.diasVista; k++) { const f = A.sumarDias(b.inicio, k), v = b.calendario[A.sumarDias(b.inicio, k % 7)]; if (b.calendario[f] == null && v != null) { b.calendario[f] = v; n++; } } pintar(); $('[data-act=repetir]')?.focus(); $('#err').textContent = n ? `He rellenado ${n} días. Compáralos con tu hoja.` : 'No había días vacíos que rellenar.'; },
  deshacer(d) { if (d.startsWith('prn:')) quitarPrn(d.slice(4)); else registrar(d, null); ui.anotado = null; cerrar(); pintar(true); decir('Deshecho'); },
  posponer(d) {
    const t = toma(d), n = A.posponer(t, s.pautas, s.registros);
    if (!n) return dialogo('No se puede retrasar más', '<p>Ya ha pasado una hora o está cerca la siguiente toma. Tómala ahora si toca, o llama a tu farmacia si tienes dudas.</p>', btn('cerrar', 'Entendido', { cls: 'pri' }));
    if (t.prevista - Date.now() > 15 * 6e4) return dialogo('Aún no toca', `<p>Te avisaré a las ${horaDe(t.cuando)}. No hace falta posponerla.</p>`, btn('cerrar', 'Entendido', { cls: 'pri' }));
    registrar(d, { pospuestaA: n.toISOString() }); cerrar(); ui.anotado = { id: d, texto: `Te aviso otra vez a las <strong>${horaDe(n)}</strong>.` }; pintar(true);
  },
  notomada(d) { const i = item(toma(d).itemId); dialogo('¿Por qué no la has tomado?', `<p><strong>${nombreLargo(i.med)}</strong></p>`, ['Se me olvidó', 'Me sentaba mal', 'No me quedan', 'Me lo dijo el médico'].map(x => btn('motivo', x, { d: d + '#' + x })).join('') + btn('cerrar', 'Volver sin anotar', { cls: 'pri' })); },
  motivo(d) { const [id, motivo] = d.split('#'), t = toma(id); registrar(id, { estado: 'no_tomada', motivo, cuando: new Date().toISOString() }); anotar(id, `No tomada: ${motivo.toLowerCase()}. <strong>No tomes doble cantidad para compensar.</strong>${t.pauta.critica && motivo !== 'Me lo dijo el médico' ? ' Es una toma importante: llama hoy a tu médico o farmacia.' : ''}`); },
  corregir(d) { const t = toma(d), i = item(t.itemId); if (['descanso', 'sin_dosis'].includes(t.estado)) return tomar(d); dialogo(`${nombreLargo(i.med)}`, `<p>Toma de las ${horaDe(t.prevista)}. Ahora consta como: <strong>${ESTADOS[t.estado][1]}</strong>.</p>`, (t.estado !== 'tomada' && !caducado(i) ? btn('tomar', 'Anotar como tomada', { d }) : '') + (t.estado !== 'no_tomada' ? btn('notomada', 'Anotar como no tomada', { d }) : '') + (A.abierta(t) ? '' : btn('deshacer', 'Quitar la anotación', { d })) + btn('cerrar', 'Dejarlo como está', { cls: 'pri' })); },
  caso(d) { ui.caso = d; pintar(); $(`[data-act=caso][data-d=${d}]`)?.focus(); }, simular: d => evaluar(CASOS.find(c => c.id === d).entrada),
  async linterna() { const t = camara?.flujo?.getVideoTracks()[0]; if (!t) return; camara.luz = !camara.luz; await t.applyConstraints({ advanced: [{ torch: camara.luz }] }).catch(() => {}); $('#linterna span').textContent = camara.luz ? 'Apagar la linterna' : 'Encender la linterna'; },
  elegir(d) {
    const ex = ui.p === 'resultado' ? ui.lectura.extraccion : {}, m = [...catalogoVivo(), ...(ui.extra ?? [])].find(x => x.id === d);
    const ya = s.items.find(i => i.med.id === d && !i.archivado); if (ya) return dialogo('Ya la tienes guardada', `<p>${nombreLargo(m)} ya está en tus medicinas.</p>`, btn('verya', 'Ver su ficha', { cls: 'pri', d: ya.id }) + btn('cerrar', 'Cerrar'));
    // Caducidad y lote pertenecen al envase leído: solo valen si se eligió la medicina de ese código.
    editar(m, null, ex.codigoNacional === m.cn ? ex : {});
  },
  verya(d) { cerrar(); ir('ficha', d); }, nose: () => dialogo('Bien hecho: si dudas, no elijas', '<p>Haz otra foto con más luz, o enseña la caja a tu farmacéutico.</p>', btn('otrafoto', 'Hacer otra foto', { cls: 'pri' }) + btn('cerrar', 'Cerrar')),
  otrafoto() { cerrar(); ir('leer', null, { raiz: true }); },
  async cn(d) { $('#resultados').innerHTML = '<p>Consultando CIMA…</p>'; ui.extra = []; const m = await oficial(d); if (!$('#resultados')) return; if (m) ui.extra = [m]; $('#resultados').innerHTML = m ? `<h2>¿Es esta?</h2>${datosMed(m)}${btn('elegir', 'Sí, es mi caja', { cls: 'pri', d: m.id })}` : aviso('ojo', ui.sinRed ? 'No he podido consultar CIMA' : 'Ese código no aparece en CIMA', ui.sinRed ? 'Comprueba la conexión e inténtalo más tarde.' : 'Revisa los números o pregunta en tu farmacia.'); },
  dictar, editar: d => editar(item(d).med, item(d)),
  guardar() {
    const b = borrador, hoy = A.fechaLocal(new Date()); let i = b.itemId && item(b.itemId);
    if (!i) s.items.push(i = { id: uid(), med: b.med, foto: null }); // Copia de la medicina: consultable sin conexión.
    Object.assign(i, { unidades: b.unidades, caducidad: b.caducidad, lote: b.lote });
    const p = pautaDe(i.id), claves = ['tipo', 'horas', 'dias', 'cantidad', 'minHoras', 'max24', 'motivo'], igual = p && claves.every(k => JSON.stringify(k === 'tipo' ? p.tipo ?? 'fija' : p[k] || null) === JSON.stringify(b[k] || null));
    const extra = b.tipo === 'variable' ? { calendario: b.calendario, control: b.control } : b.tipo === 'sihacefalta' ? { minHoras: b.minHoras, max24: b.max24, motivo: b.motivo } : {};
    if (igual) Object.assign(p, { critica: b.critica }, extra);
    else {
      if (p) { if (b.empiezaManana) p.hasta = hoy; else p.activa = false; }
      if (b.tipo !== 'guardar') s.pautas.push({ id: uid(), itemId: i.id, tipo: b.tipo, ...extra, horas: b.horas, dias: b.dias, cantidad: b.cantidad, critica: b.critica, activa: true, desde: b.empiezaManana ? A.sumarDias(hoy, 1) : hoy, hasta: null,
        // `creada` evita que una medicina NUEVA nazca con olvidos. Al cambiar una que ya tenías, la toma pendiente de hoy no puede desaparecer.
        creada: p ? p.creada : new Date().toISOString() });
    }
    salvar(); borrador = null; ir('ficha', i.id, { raiz: true }); ui.pila = [{ p: 'medicinas' }]; pintar(); decir('Guardado');
  },
  borrar(d) { dialogo('¿Quitar esta medicina?', `<p><strong>${nombreLargo(item(d).med)}</strong></p><p>Dejará de avisarte. No dejes un tratamiento sin hablar con tu médico.</p>`, btn('cerrar', 'No, dejarla', { cls: 'pri' }) + btn('borrarsi', 'Sí, quitarla', { cls: 'mal', d })); },
  borrarsi(d) { const ps = s.pautas.filter(p => p.itemId === d).map(p => p.id);
    // Lo tomado en 24 horas se conserva: si vuelve a añadirla, u otra igual, tiene que contar.
    const i = item(d); s.ocasionales.push(...Object.entries(s.registros).filter(([k, r]) => ps.includes(k.split('|')[0]) && r.estado === 'tomada' && Date.now() - new Date(r.cuando) < 864e5).map(([, r]) => ({ id: uid(), pautaId: null, nombre: i.med.nombre, principios: i.med.principios, cantidad: r.cantidad ?? null, cuando: r.cuando })));
    s.ocasionales = s.ocasionales.filter(o => !ps.includes(o.pautaId) || Date.now() - new Date(o.cuando) < 864e5); s.items = s.items.filter(i => i.id !== d); s.pautas = s.pautas.filter(p => p.itemId !== d); for (const k of Object.keys(s.registros)) if (ps.includes(k.split('|')[0])) delete s.registros[k]; salvar(); cerrar(); ui.anotado = null; ir('medicinas', null, { raiz: true }); decir('Medicina quitada'); },
  leervoz: leerVoz, pausa() { if (!voz) return; const t = voz.pausa.querySelector('span'), seguir = t.textContent !== 'Pausa'; if (seguir) speechSynthesis.resume(); else speechSynthesis.pause(); t.textContent = seguir ? 'Pausa' : 'Seguir leyendo'; },
  traer: traerProspecto,
  preguntar(d) {
    const m = item(d).med, n = m.info, k = intencion($('#duda').value);
    if (!n) {
      const p = item(d).prospecto, { trozos, mas } = preguntarProspecto(p, $('#duda').value, k);
      $('#respuesta').innerHTML = !p ? aviso('ojo', 'Aún no tengo el prospecto', 'Pregunta a tu farmacéutico.') : trozos.length ? `<h3>Esto dice el prospecto oficial</h3>${trozos.map(t => `<blockquote>${t.contexto.map(c => `<p><strong>${esc(c)}</strong></p>`).join('')}<p>${unida(t.x)}</p><p>Parte: ${TITULOS[t.seccion]}</p></blockquote>`).join('')}${mas ? '<p>Hay más. Abre esa parte del prospecto para leerlo entero.</p>' : ''}<p>Si no te queda claro, pregunta a tu farmacéutico.</p>`
        : aviso('info', 'No lo encuentro en el prospecto', 'Eso no significa que no haya problema. Pregunta a tu farmacéutico.');
      return;
    }
    const no = 'No tengo ese dato comprobado. Pregunta a tu farmacéutico.';
    const r = { somnolencia: n.sueno ? 'Sí, puede dar sueño. No conduzcas si te adormila.' : 'No tengo un aviso de sueño para esta medicina, pero cada persona es distinta. Si te notas adormilado, no conduzcas y consulta.', comida: n.comida, partir: n.partir ?? 'No la partas sin preguntar antes en la farmacia.', sol: n.sol ? 'Sí, ten cuidado con el sol. La piel se quema antes.' : null, nevera: n.nevera, paraQue: n.para }[k] ?? no;
    $('#respuesta').innerHTML = aviso('info', esc(m.nombre), esc(r));
  },
  consentir() { const c = $('#contacto').value.trim(); if (!c) { $('#err').textContent = 'Escribe quién será.'; return $('#contacto').focus(); } dialogo(`¿Dar permiso a ${esc(c)}?`, '<p>Podrá ver tus medicinas y si las has tomado. No podrá cambiar nada. Puedes quitar el permiso cuando quieras.</p>', btn('consentirsi', 'Sí, doy permiso', { cls: 'pri', d: c }) + btn('cerrar', 'No')); },
  consentirsi(d) { Object.assign(s.familia, { consentimiento: true, contacto: d, desde: A.fechaLocal(new Date()) }); salvar(); cerrar(); pintar(true); },
  revocar: () => dialogo('¿Quitar el permiso?', `<p>${esc(s.familia.contacto)} dejará de ver tus medicinas.</p>`, btn('cerrar', 'No, dejarlo', { cls: 'pri' }) + btn('revocarsi', 'Sí, quitarlo', { cls: 'mal' })),
  revocarsi() { Object.assign(s.familia, { consentimiento: false, desde: null, contacto: '' }); salvar(); cerrar(); pintar(true); },
  imprimir: () => print(), async copiar() { try { await navigator.clipboard.writeText($('.hoja').innerText); dialogo('Copiado', '<p>Ya puedes pegarlo en un mensaje.</p>', btn('cerrar', 'Cerrar', { cls: 'pri' })); } catch { dialogo('No se ha podido copiar', '<p>Mantén el dedo sobre el texto para seleccionarlo.</p>', btn('cerrar', 'Cerrar', { cls: 'pri' })); } },
  texto(d) { s.ajustes.texto = +d; salvar(); pintar(); $(`[data-act=texto][data-d="${d}"]`).focus(); }, voz(d) { s.ajustes.voz = +d; salvar(); pintar(); $(`[data-act=voz][data-d="${d}"]`).focus(); },
  probar() { const t = A.proximaToma(s.pautas, s.registros); if (globalThis.Notification?.permission === 'default') Notification.requestPermission().catch(() => {}); if (t) { dialogo('Así te avisaré', `<p>Es solo una prueba. La próxima toma será ${esc(item(t.itemId).med.nombre)}.</p>`, btn('cerrar', 'Parar', { cls: 'pri' })); sonar(); } else dialogo('No hay tomas', '<p>Añade antes una medicina con horario.</p>', btn('cerrar', 'Entendido', { cls: 'pri' })); },
  silencio: pararSonido, quitaralergia(d) { dialogo('¿Quitar esta alergia?', `<p><strong>${esc(mayus(d))}</strong>. Dejaremos de avisarte.</p>`, btn('cerrar', 'No, dejarla', { cls: 'pri' }) + btn('quitaralergiasi', 'Sí, quitarla', { cls: 'mal', d })); },
  quitaralergiasi(d) { s.perfil.alergias = s.perfil.alergias.filter(x => x !== d); salvar(); cerrar(); pintar(); },
  ejemplos: () => dialogo('¿Recargar los ejemplos?', '<p>Se perderá lo que hayas probado en esta demostración.</p>', btn('ejemplossi', 'Sí, recargar', { cls: 'pri' }) + btn('cerrar', 'No')), ejemplossi() { const a = s.ajustes; s = ejemplo(); s.ajustes = a; borrador = null; ui = { p: 'hoy', pila: [] }; salvar(); cerrar(); pintar(true); decir('Ejemplos recargados'); },
  empezar: () => dialogo('¿Empezar vacío?', '<p>Se quitarán las medicinas de ejemplo.</p>', btn('vaciar', 'Sí, empezar', { cls: 'pri' }) + btn('cerrar', 'No')),
  borrartodo: () => dialogo('¿Borrar todos tus datos?', '<p>Se borrarán tus medicinas, horarios, fotos y alergias. <strong>No se pueden recuperar.</strong></p>', btn('cerrar', 'No, conservarlos', { cls: 'pri' }) + btn('vaciar', 'Sí, borrar todo', { cls: 'mal' })),
  vaciar() { const a = s.ajustes; s = vacio(); s.ajustes = a; borrador = null; ui = { p: 'hoy', pila: [] }; salvar(); cerrar(); pintar(true); decir('Datos borrados'); },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled && Math.abs(Date.now() - ultimoToque) > 900) ACC[b.dataset.act](b.dataset.d); });
$('#dialogo').addEventListener('close', pararSonido);
document.addEventListener('input', e => { if (e.target.id === 'q') { ui.q = e.target.value; $('#resultados').innerHTML = resultados(ui.q); } });
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.fam) { s.familia[t.dataset.fam] = t.type === 'checkbox' ? t.checked : +t.value; salvar(); const id = t.dataset.fam; pintar(); $(`[data-fam=${id}]`).focus(); }
  if (t.dataset.aj) { s.ajustes[t.dataset.aj] = t.checked; salvar(); }
  if (t.id === 'nombre') { s.perfil.nombre = t.value.trim(); salvar(); }
  if (t.id === 'alergia' && t.value) { s.perfil.alergias.push(t.value); salvar(); pintar(); $('#alergia').focus(); decir('Alergia anotada'); }
  if (t.classList.contains('req')) $('#b-guardar').disabled = [...document.querySelectorAll('.req')].some(x => !x.checked);
  if (t.name === 'tipo') verTipo();
  if (t.dataset.cal) { if (t.value === '') delete borrador.calendario[t.dataset.cal]; else borrador.calendario[t.dataset.cal] = +t.value; const o = $('#m-' + t.dataset.cal); if (o) o.textContent = sumaTexto(borrador.calendario[t.dataset.cal], borrador.med); }
  if (t.id === 'control') borrador.control = t.value || null;
  if (t.id === 'foto' && t.files[0]) try {
    const id = t.dataset.item, im = await createImageBitmap(t.files[0]), k = Math.min(1, 900 / Math.max(im.width, im.height)), c = document.createElement('canvas');
    c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); item(id).foto = c.toDataURL('image/jpeg', 0.8); salvar(); pintar(); // Al redibujar se pierden GPS y demás metadatos.
  } catch { dialogo('No puedo abrir esa foto', '<p>Prueba con otra.</p>', btn('cerrar', 'Entendido', { cls: 'pri' })); }
});
document.addEventListener('submit', e => {
  e.preventDefault(); const b = borrador, v = id => $('#' + id)?.value ?? '', mal = (t, id) => { $('#err').textContent = t; $('#' + id)?.focus(); }, num = id => v(id) && $('#' + id).checkValidity() ? +v(id) : null;
  const hoy = A.fechaLocal(new Date());
  if (e.target.id === 'f-cant') {
    const roto = [...document.querySelectorAll('[data-cal]')].find(x => !x.checkValidity()); if (roto) return mal('Revisa esta cantidad.', roto.id);
    if ($('#control').validity.badInput || (b.control && b.control < hoy)) return mal('Revisa la fecha del control.', 'control');
    const hueco = A.huecoEn(b.calendario, b.inicio); if (hueco) return mal(`Falta el ${diaTexto(hueco).toLowerCase()}. Si ese día no se toma, elige «No toca».`, 'c-' + hueco);
    return ir('revisar');
  }
  if ($('#cad').validity.badInput) return mal('La fecha de caducidad no está completa.', 'cad');
  b.caducidad = v('cad') || null; b.unidades = v('unid') === '' ? null : +v('unid');
  if (b.unidades !== null && !(b.unidades >= 0)) return mal('Revisa cuántas quedan.', 'unid');
  const tipo = $('[name=tipo]:checked')?.value ?? 'guardar'; // Caducada: no hay formulario de horario.
  if (tipo !== 'guardar' && S.estadoCaducidad(b.caducidad).estado === 'caducado') return mal('Está caducada: no se le puede poner horario. Elige «Solo la guardo».', 'cad');
  // Se parte de cero en cada tipo: nada de la pauta anterior se cuela en la nueva.
  const n = { tipo, horas: [], dias: tipo === 'variable' ? [0, 1, 2, 3, 4, 5, 6] : [], cantidad: null, minHoras: null, max24: null, motivo: null, critica: tipo !== 'sihacefalta' && tipo !== 'guardar' && $('#critica').checked };
  if (tipo === 'fija') {
    const sel = A.FRANJAS.filter(([k]) => $('#h-' + k).checked); n.horas = sel.map(([k]) => v('t-' + k)).sort();
    if (!sel.length) return mal('Marca al menos una hora.', 'h-manana');
    if (n.horas.some(h => !h)) return mal('Falta una hora.', 't-' + sel.find(([k]) => !v('t-' + k))[0]);
    if (new Set(n.horas).size < n.horas.length) return mal('Has puesto la misma hora dos veces.', 't-' + sel[0][0]);
    n.dias = [...document.querySelectorAll('[name=dia]:checked')].map(x => +x.value).sort(); if (!n.dias.length) return mal('Marca al menos un día.', 'h-manana');
  }
  if (tipo === 'variable') { if (!v('hora1')) return mal('Pon la hora a la que la tomas.', 'hora1'); n.horas = [v('hora1')]; }
  if (tipo === 'fija' || tipo === 'sihacefalta') { n.cantidad = num('cant'); if (!n.cantidad) return mal('Escribe cuánto tomas cada vez, como en tu receta.', 'cant'); }
  if (tipo === 'sihacefalta') {
    n.motivo = v('motivo').trim().replace(/^./, c => c.toLowerCase()); if (!n.motivo) return mal('Escribe para qué te la recetaron.', 'motivo');
    if (!(n.minHoras = num('minh'))) return mal('Escribe cuántas horas hay que esperar. Está en tu receta.', 'minh');
    if (!(n.max24 = num('max24'))) return mal('Escribe cuántas veces como mucho en 24 horas.', 'max24');
    if ((n.max24 - 1) * n.minHoras >= 24) return mal(`Esos números no cuadran: cada ${String(n.minHoras).replace('.', ',')} horas no caben ${n.max24} tomas en 24 horas. Revisa tu receta.`, 'max24');
  }
  Object.assign(b, n);
  // Si hoy ya hay algo anotado con CUALQUIER horario de esta medicina, el nuevo empieza mañana.
  const ids = s.pautas.filter(p => p.itemId === b.itemId).map(p => p.id);
  b.empiezaManana = ids.some(id => Object.keys(s.registros).some(k => k.startsWith(`${id}|${hoy}|`)) || s.ocasionales.some(o => o.pautaId === id && A.fechaLocal(new Date(o.cuando)) === hoy));
  if (tipo === 'variable') { prepararCalendario(); return ir('cantidades'); }
  ir('revisar');
});

/* ---------- Arranque ---------- */
try {
  const r = await abrir(); s = r.estado ?? ejemplo(); if (!r.estado) salvar(); else if (s.demo && !s.muestra) { conMuestra(s); salvar(); }
} catch (e) {
  // Datos ilegibles o navegador sin almacén: nunca se sobrescribe lo guardado.
  persistente = false; s = ejemplo();
}
s.ocasionales ??= []; // Datos guardados con una versión anterior.
pintar();
try { // El botón "atrás" del móvil hace lo mismo que Volver.
  history.pushState(1, ''); addEventListener('popstate', () => { if ($('#dialogo').open) cerrar(); else if (ui.pila.length) volver(); else return history.back(); history.pushState(1, ''); });
} catch { /* visor sin historial */ }
navigator.serviceWorker?.register('sw.js').catch(() => {});
