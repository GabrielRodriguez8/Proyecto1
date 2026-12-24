import test from 'node:test';
import assert from 'node:assert/strict';
import { leerDataMatrix, normalizarCn, fechaGs1, digitoControl, leerCodigo } from '../public/core/codigos.js';
import { cantidadTexto, totalTexto, numero, dosisEnTexto, buscar, intencion, mismaDosis } from '../public/core/texto.js';
import { evaluarLectura, calidadImagen } from '../public/core/lectura.js';
import { validarLectura, filtrarExplicacion } from '../public/core/contrato.js';
import * as A from '../public/core/agenda.js';
import * as S from '../public/core/seguridad.js';
import { desdeCima } from '../public/core/cima.js';
import { readFileSync } from 'node:fs';
import { aBloques, montarProspecto, preguntarProspecto, estadoCima, paraVoz } from '../public/core/prospecto.js';
import { MUESTRA } from '../public/data/muestra.js';
import { CATALOGO, CASOS, INTERACCIONES } from '../public/data/demo.js';

const ean = cn => { const c = '847000' + cn; return c + digitoControl(c); };
const leer = e => evaluarLectura(e, CATALOGO);
const caja = (cn, texto, confianza = 0.95, calidad = {}) => leer({ codigo: { formato: 'ean_13', valor: ean(cn) }, ocr: { texto, confianza }, calidad });

test('códigos: control, fechas y contradicciones', () => {
  assert.equal(digitoControl('400638133393'), '1'); // EAN de referencia público
  assert.equal(fechaGs1('280200'), '2028-02-29');
  assert.equal(fechaGs1('271301'), null);
  assert.equal(normalizarCn('000102'), '000102');
  assert.equal(normalizarCn('0001029'.slice(0, 6) + ((+ean('000102')[12] + 1) % 10)), null);
  const ok = leerDataMatrix(`010${ean('000102')}1728063010L42\x1d712000102`);
  assert.deepEqual([ok.cn, ok.caducidad, ok.lote], ['000102', '2028-06-30', 'L42']);
  assert.equal(leerDataMatrix(`010${ean('000102')}712000101`).motivo, 'codigos_contradictorios');
  assert.equal(leerDataMatrix('0108470').ok, false);
  assert.equal(leerCodigo({ formato: 'qr_code', valor: 'x' }).ok, false);
});

test('dosis: unidades, miles españoles y ambigüedad', () => {
  assert.equal(numero('1.000'), 1000); assert.equal(numero('0,5'), 0.5);
  assert.equal(numero('0.125'), 0.125); assert.equal(numero('1,000'), null);
  assert.ok(mismaDosis(dosisEnTexto('1 g')[0], dosisEnTexto('1.000 mg')[0]));
  assert.ok(mismaDosis(dosisEnTexto('50 µg')[0], dosisEnTexto('0,05 mg')[0]));
  assert.ok(!mismaDosis(dosisEnTexto('50 mg')[0], dosisEnTexto('50 mcg')[0]));
  assert.equal(dosisEnTexto('100 U/ml')[0].base, 'U/ml');
  assert.equal(dosisEnTexto('2 %')[0].base, '%');
  assert.deepEqual(dosisEnTexto('40 comprimidos'), []);
});

test('casos de demostración dan el color esperado', () => {
  const color = Object.fromEntries(CASOS.map(c => [c.id, leer(c.entrada).nivel]));
  assert.deepEqual(color, { clara: 'verde', blister: 'ambar', luz: 'ambar', cruzada: 'rojo', rota: 'rojo', caducada: 'verde' });
});

test('cajas casi idénticas: misma marca, distinta concentración', () => {
  assert.equal(caja('000102', 'DEMOFEB 1 g paracetamol').medicamentoId, 'demo-000102');
  const r = caja('000102', 'DEMOFEB 650 mg paracetamol');
  assert.equal(r.nivel, 'rojo'); assert.ok(r.motivos.includes('contradiccion_dosis'));
  assert.deepEqual(caja('000107', 'DEMOCOAG acenocumarol').candidatos, ['demo-000107', 'demo-000108']);
  assert.equal(caja('000114', 'DEMOTIR 50 mg levotiroxina').nivel, 'rojo'); // mg donde son microgramos
  assert.notEqual(caja('000107', 'DEMOCOAG 1 mg 4 mg acenocumarol').nivel, 'verde');
});

test('nombres que se parecen (Demofeb / Demofen)', () => {
  assert.equal(leer({ ocr: { texto: 'DEMOFE8', confianza: 0.9 } }).nivel, 'rojo');
  const r = leer({ ocr: { texto: 'DEMOFE8 paracetamol 1 g', confianza: 0.9 } });
  assert.equal(r.nivel, 'ambar');
  assert.ok(r.candidatos.every(id => CATALOGO.find(m => m.id === id).principios[0] === 'paracetamol'));
  assert.equal(caja('000102', 'DEMOFEN ibuprofeno 1 g').nivel, 'rojo');
  assert.equal(caja('000102', 'DEMOFEN 1 g').nivel, 'rojo');
});

test('envases dañados y poca luz nunca dan verde', () => {
  for (const k of ['oscura', 'borrosa', 'reflejo']) assert.equal(caja('000102', 'DEMOFEB 1 g paracetamol', 0.95, { [k]: true }).nivel, 'ambar');
  assert.notEqual(caja('000102', 'DEMOFEB 1 g paracetamol', 0.7).nivel, 'verde');
  assert.notEqual(leer({ codigo: { formato: 'ean_13', valor: '84700000' }, ocr: { texto: 'DEMOFEB 1 g paracetamol', confianza: 0.99 } }).nivel, 'verde');
  assert.equal(leer({}).nivel, 'rojo');
  assert.equal(caja('999999', 'DEMOFEB 1 g').nivel, 'rojo');
});

test('barrido: ningún código + texto de OTRA medicina da verde', () => {
  for (const a of CATALOGO) for (const b of CATALOGO) {
    const r = caja(a.cn, `${b.nombre} ${b.principios[0]} ${b.dosisTexto}`, 0.99);
    assert.deepEqual(validarLectura(r), []);
    if (a === b) assert.equal(r.medicamentoId, a.id); else assert.notEqual(r.nivel, 'verde', `${a.nombre} / ${b.nombre}`);
  }
});

test('contrato: invariantes y filtro de citas', () => {
  const r = leer(CASOS[0].entrada);
  assert.ok(validarLectura({ ...r, extra: 1 }).length);
  assert.ok(validarLectura({ ...r, nivel: 'rojo' }).length);
  assert.ok(validarLectura({ ...r, requiereConfirmacion: false }).length);
  const b = { tipo: 'cuidado_con', texto: 'Puede dar sueño.', seccion: '4.7', cita: 'puede producir somnolencia' };
  const ex = { version: '1.0', medicamentoId: 'x', documento: { tipo: 'ficha_tecnica', url: 'https://cima.aemps.es/x', fechaDocumento: '2026-01-01', consultado: '2026-12-24', huella: 'a'.repeat(64) }, bloques: [b, { ...b, cita: 'cura todos los males' }, { ...b, seccion: '9' }] };
  const f = filtrarExplicacion(ex, { '4.7': 'Este medicamento puede  producir\nsomnolencia.' });
  assert.deepEqual([f.bloques.length, f.descartados], [1, 2]);
});

test('voz con ruido y faltas: sugiere, no elige', () => {
  assert.equal(buscar('paracetamos', CATALOGO)[0].principios[0], 'paracetamol');
  assert.equal(buscar('hibuprofeno', CATALOGO)[0].principios[0], 'ibuprofeno');
  assert.equal(buscar('eh el omeprasol', CATALOGO)[0]?.principios[0], 'omeprazol');
  assert.ok(buscar('demofe', CATALOGO).some(m => m.principios[0] === 'ibuprofeno') && buscar('demofe', CATALOGO).some(m => m.principios[0] === 'paracetamol'));
  assert.deepEqual(buscar('television', CATALOGO), []);
  assert.equal(intencion('¿Esto da sueño?'), 'somnolencia'); assert.equal(intencion('¿va antes de comer?'), 'comida');
  assert.equal(intencion('¿puedo doblar la dosis?'), null);
});

test('CIMA: fichas reales del 24-12-2026', () => {
  const crudo = JSON.parse(readFileSync(new URL('./fixtures/cima-2026-12-24.json', import.meta.url)));
  const m = n => { const d = crudo.find(x => x.nregistro === n); return desdeCima(d, d.presentaciones[0].cn, '2026-12-24'); };
  assert.deepEqual(m('64014').principios, ['levotiroxina']);
  assert.deepEqual(m('64014').dosis, { cantidad: 100, base: 'mcg' });
  assert.deepEqual(m('70310').dosis, { cantidad: 1e6, base: 'mcg' });
  assert.deepEqual([m('00134033').dosis.base, m('00134033').forma, m('00134033').conduc], ['U/ml', 'pluma', true]);
  const aug = m('81482');
  assert.equal(aug.dosis, null); assert.deepEqual(aug.principios, ['amoxicilina', 'acido clavulanico']);
  assert.deepEqual(S.alergiasDe(aug, ['penicilinas']), ['penicilinas']);
  assert.equal(desdeCima(crudo[0], '000101', ''), null); // el código pedido no está en la ficha
  // Antigripal + paracetamol: se detecta la repetida aunque la caja no lo deje claro
  assert.equal(S.duplicidades([{ med: m('58242') }, { med: CATALOGO[0] }])[0].principio, 'paracetamol');
  const lee = (x, texto) => evaluarLectura({ codigo: { formato: 'ean_13', valor: ean(x.cn) }, ocr: { texto, confianza: 0.95 } }, [...CATALOGO, x]);
  assert.equal(lee(m('58994'), 'SINTROM 1 mg acenocumarol').nivel, 'verde');
  assert.equal(lee(m('58994'), 'SINTROM 4 mg acenocumarol').nivel, 'rojo');
  assert.equal(lee(aug, 'AUGMENTINE 500 mg/125 mg amoxicilina').nivel, 'ambar');
});

test('dosis combinadas: nunca se lee solo una cifra', () => {
  assert.deepEqual(dosisEnTexto('500 MG/125 MG').map(d => d.cantidad), [500000, 125000]);
  assert.ok(dosisEnTexto('500/125 mg').every(d => d.ambigua));
  assert.deepEqual(dosisEnTexto('100 mg/5 ml'), []);
  assert.equal(dosisEnTexto('100 mg/ml')[0].base, 'mg/ml');
});

const pauta = (o = {}) => ({ id: 'p', itemId: 'i', horas: ['08:00', '20:00'], dias: [0, 1, 2, 3, 4, 5, 6], cantidad: 1, critica: true, activa: true, desde: '2026-01-01', hasta: null, ...o });
const en = (h, f = '2026-12-24') => A.aFecha(f, h);

test('agenda: estados, cambio de medianoche y cambio de hora', () => {
  const p = [pauta({ horas: ['23:30'] })];
  assert.equal(A.proximaToma(p, {}, en('00:05', '2026-12-25')).fecha, '2026-12-24');
  assert.equal(A.tomasDelDia('2026-12-24', [pauta()], {}, en('08:40'))[0].estado, 'atrasada');
  const nueva = [pauta({ creada: en('17:00').toISOString() })]; // Alta a las 17:00: la de las 8:00 no cuenta como olvidada
  assert.deepEqual(A.tomasDelDia('2026-12-24', nueva, {}, en('17:01')).map(t => t.hora), ['20:00']);
  assert.equal(A.diasEntre('2026-03-28', '2026-03-30'), 2);
  assert.equal(A.sumarDias('2026-12-31', 1), '2027-01-01');
});

test('agenda: doble toma, muy pronto, muy tarde y posponer con límite', () => {
  const ps = [pauta()], ctx = (registros, ahora) => ({ pautas: ps, registros, ahora });
  const t = (h, r = {}) => A.tomasDelDia('2026-12-24', ps, r, en(h))[0];
  const hecha = { 'p|2026-12-24|08:00': { estado: 'tomada' } };
  assert.equal(A.revisarTomar(t('08:01', hecha), {}, ctx(hecha, en('08:01'))).bloqueo, 'ya_tomada');
  assert.deepEqual(A.revisarTomar(t('08:10'), {}, ctx({}, en('08:10'))), {});
  assert.equal(A.revisarTomar(t('06:00'), {}, ctx({}, en('06:00'))).aviso, 'muy_pronto');
  assert.equal(A.revisarTomar(t('15:00'), {}, ctx({}, en('15:00'))).aviso, 'muy_tarde');
  assert.equal(A.revisarTomar(t('08:00'), {}, { ...ctx({}, en('08:00')), caducado: true }).bloqueo, 'caducado');
  let r = {}, n = 0;
  for (let x; (x = A.posponer(t('08:00', r), ps, r, en('08:00'))); n++) r = { 'p|2026-12-24|08:00': { pospuestaA: x.toISOString() } };
  assert.equal(n, 4);
  assert.equal(A.posponer(t('08:00', hecha), ps, hecha, en('08:00')), null);
});

test('botiquín: duplicados, interacciones, alergias, caducidad y envase', () => {
  const it = id => ({ id, med: CATALOGO.find(m => m.id === 'demo-' + id) });
  const b = [it('000102'), it('000103'), it('000105'), it('000107')];
  assert.equal(S.duplicidades(b)[0].principio, 'paracetamol');
  assert.equal(S.interacciones(b, INTERACCIONES).length, 1);
  assert.deepEqual(S.alergiasDe(it('000117').med, ['penicilinas']), ['penicilinas']);
  assert.equal(S.estadoCaducidad('2026-12-24', en('23:00')).estado, 'pronto');
  assert.equal(S.estadoCaducidad('2026-12-23', en('00:01')).estado, 'caducado');
  assert.equal(S.diasRestantes({ id: 'i', unidades: 7 }, [pauta()]), 3);
});

test('calidad de imagen: detecta oscuridad, desenfoque y reflejo', () => {
  const img = f => { const d = new Uint8ClampedArray(40 * 40 * 4); for (let i = 0; i < 1600; i++) d.fill(f(i % 40, i / 40 | 0), i * 4, i * 4 + 3); return calidadImagen(d, 40, 40); };
  assert.ok(img(() => 10).oscura); assert.ok(img(x => 100 + x).borrosa);
  assert.ok(img((x, y) => y < 10 ? 255 : 120).reflejo);
  const buena = img((x, y) => (x >> 2) + (y >> 2) & 1 ? 200 : 60);
  assert.ok(!buena.oscura && !buena.borrosa && !buena.reflejo);
});

const PROS = JSON.parse(readFileSync(new URL('./fixtures/prospectos-2026-12-24.json', import.meta.url)));
const pros = n => montarProspecto({ nregistro: n, docs: [], estado: {} }, PROS.find(x => x.nregistro === n).secciones, '2026-12-24');

test('prospecto: el texto coincide letra por letra con el HTML de CIMA', () => {
  const junto = t => t.normalize('NFKD').replace(/[\s•·▪◦–-]/g, '');
  const ent = t => t.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  let n = 0;
  for (const p of PROS) for (const s of p.secciones) {
    const original = junto(ent(s.contenido.replace(/<table[\s\S]*?<\/table>/gi, '').replace(/<span[^>]*wingdings[^>]*>[^<]*<\/span>/gi, '').replace(/<[^>]+>/g, '')));
    const nuestro = junto(aBloques(s.contenido).map(b => b.x ?? '').join(''));
    assert.equal(nuestro, original, `${p.nregistro} sección ${s.seccion}`); n += nuestro.length;
  }
  assert.ok(n > 50000);
});

test('prospecto: trampas que cambiarían el sentido', () => {
  assert.equal(aBloques('<p>10<sup>6</sup> y 5 mg/m<span style="vertical-align:super">2</span></p>')[0].x, '10⁶ y 5 mg/m²');
  assert.deepEqual(aBloques('<p>Antes</p><table><tr><td><p>75</p></td><td>200 mg</td></tr></table><p>Después</p>').map(b => b.x ?? b.t), ['Antes', 'tabla', 'Después']);
  assert.deepEqual(aBloques('<ol start="3"><li><p>Lávese</p><p>Séquese</p></li><li>Abra</li></ol>'), [{ t: 'li', x: 'Lávese', n: 3 }, { t: 'p', x: 'Séquese' }, { t: 'li', x: 'Abra', n: 4 }]);
  assert.deepEqual(aBloques('<p><strong>Si pesa &lt; 40 kg</strong></p><script>alert(1)</script>'), [{ t: 'h', x: 'Si pesa < 40 kg' }]);
  assert.equal(aBloques('<p>si pesa < 40 kg</p>')[0].x, 'si pesa < 40 kg');
  assert.deepEqual(aBloques('<p>Paso 1<img src="data:x"></p>').map(b => b.t), ['h', 'imagen'].map((t, i) => i ? t : 'p'));
  assert.deepEqual(montarProspecto({ nregistro: '1' }, { error: 'No existen secciones' }, '').secciones, []);
});

test('prospecto: preguntas con cita literal y su contexto', () => {
  const textos = n => pros(n).secciones.flatMap(s => s.bloques.map(b => b.x));
  for (const [n, q] of [['64014', '¿va antes de comer?'], ['58994', '¿puedo beber alcohol?'], ['81482', '¿estoy embarazada?']]) {
    const { trozos } = preguntarProspecto(pros(n), q, intencion(q)); assert.ok(trozos.length, q);
    for (const t of trozos) for (const x of [t.x, ...t.contexto]) assert.ok(textos(n).includes(x));
  }
  const primero = (n, q) => { const t = preguntarProspecto(pros(n), q, intencion(q)).trozos[0]; return [...t.contexto, t.x].join(' '); };
  assert.match(primero('58994', '¿puedo beber alcohol?'), /Debe evitar el consumo de alcohol/);
  assert.match(primero('81482', '¿estoy embarazada?'), /[Ee]mbaraz/); assert.match(primero('58994', 'me he olvidado una dosis'), /olvid/);
  const r = preguntarProspecto({ secciones: [{ seccion: '2', bloques: [{ t: 'h', x: 'No tome X:' }, { t: 'li', x: 'si está embarazada' }] }] }, 'embarazada', null);
  assert.deepEqual(r.trozos[0].contexto, ['No tome X:']);
  assert.deepEqual(preguntarProspecto(pros('58994'), 'televisión', null).trozos, []);
  assert.deepEqual(preguntarProspecto(pros('58994'), 'puedo tomar esto', null).trozos, []);
});

test('CIMA: estado, muestra y voz', () => {
  const t = Date.UTC(2026, 11, 24);
  assert.equal(estadoCima({ aut: 1, susp: 1570744800000 }, t), 'suspendida'); assert.equal(estadoCima({ aut: 1, rev: 1646925033000 }, t), 'revocada');
  assert.equal(estadoCima({ aut: 1, rev: t + 1 }, t), 'autorizada'); assert.equal(estadoCima(undefined, t), 'autorizada');
  assert.equal(MUESTRA.prospecto.nregistro, MUESTRA.med.fuente.nregistro);
  for (const s of MUESTRA.prospecto.secciones) {
    const v = paraVoz(s); assert.ok(v.every(x => x.length <= 225));
    const j = x => x.replace(/\s/g, ''); for (const b of s.bloques) if (b.x) assert.ok(j(v.join('')).includes(j(b.x)));
  }
});

const variable = (calendario, o) => pauta({ tipo: 'variable', horas: ['18:00'], cantidad: null, calendario, ...o });

test('cantidad variable: sale del calendario y nunca se supone', () => {
  const p = [variable({ '2026-12-24': 0.75, '2026-12-25': 0 })], d = (f, r = {}) => A.tomasDelDia(f, p, r, en('10:00', f))[0];
  assert.equal(d('2026-12-24').cantidad, 0.75);
  assert.equal(d('2026-12-25').estado, 'descanso'); assert.ok(!A.abierta(d('2026-12-25')));
  assert.equal(d('2026-12-26').estado, 'sin_dosis'); assert.ok(A.abierta(d('2026-12-26')));
  const ctx = { pautas: p, registros: {}, ahora: en('18:05', '2026-12-26') };
  assert.equal(A.revisarTomar(d('2026-12-26'), {}, ctx).bloqueo, 'sin_dosis');
  assert.equal(A.revisarTomar(d('2026-12-25'), {}, ctx).bloqueo, 'descanso');
  assert.equal(A.posponer(d('2026-12-26'), p, {}, ctx.ahora), null);
  // El día de descanso se salta: la próxima es el 26, y dice que falta la cantidad.
  assert.equal(A.proximaToma(p, {}, en('10:00', '2026-12-25')).estado, 'sin_dosis');
  // Lo ya tomado conserva su cantidad aunque luego cambie el calendario.
  assert.equal(d('2026-12-24', { 'p|2026-12-24|18:00': { estado: 'tomada', cantidad: 1 } }).cantidad, 1);
});

test('cantidad variable: huecos, cobertura, envase y texto', () => {
  const c = { '2026-12-30': 1, '2026-12-31': 0.5, '2027-01-01': 1, '2027-01-03': 1 };
  assert.equal(A.cubiertoHasta(c, '2026-12-30'), '2027-01-01'); assert.equal(A.cubiertoHasta(c, '2027-01-02'), null);
  assert.equal(A.huecoEn(c, '2026-12-30'), '2027-01-02'); assert.equal(A.huecoEn({}, '2026-12-30'), '2026-12-30');
  assert.equal(A.huecoEn({ '2026-12-30': 0 }, '2026-12-30'), null); // 0 = no toca, no es un hueco
  const hoy = en('09:00', '2026-12-30');
  assert.equal(S.diasRestantes({ id: 'i', unidades: 1.5 }, [variable(c)], hoy), 2); assert.equal(S.diasRestantes({ id: 'i', unidades: 50 }, [variable(c)], hoy), null);
  assert.deepEqual([0, 0.25, 0.5, 0.75, 1, 1.25, 2.5, 3].map(n => cantidadTexto(n, 'comprimidos')), ['No toca', 'Un cuarto de comprimido', 'Medio comprimido', 'Tres cuartos de comprimido', '1 comprimido', '1 comprimido y un cuarto', '2 comprimidos y medio', '3 comprimidos']);
  assert.equal(cantidadTexto(0.5, 'cápsulas'), 'Media cápsula'); assert.equal(cantidadTexto(null, 'comprimidos'), 'Cantidad sin anotar');
  assert.equal(totalTexto(0.5, { cantidad: 4000, base: 'mcg' }), '2\u00a0mg'); assert.equal(totalTexto(0.75, { cantidad: 1000, base: 'mcg' }), '0,75\u00a0mg');
  assert.equal(totalTexto(1.5, { cantidad: 50, base: 'mcg' }), '75\u00a0microgramos'); assert.equal(totalTexto(1, null), '');
});

test('si hace falta: intervalo, máximo en 24 h y misma sustancia en otra caja', () => {
  const p = { minHoras: 8, max24: 3 }, ev = (h, f = '2026-12-24', principios = ['paracetamol']) => ({ cuando: en(h, f).toISOString(), principios });
  const r = (xs, h) => A.revisarSiHaceFalta(p, ['paracetamol'], xs, en(h));
  assert.ok(r([], '10:00').puede);
  assert.deepEqual([r([ev('08:00')], '15:59').puede, r([ev('08:00')], '16:00').puede], [false, true]);
  assert.equal(+r([ev('08:00')], '10:00').desde, +en('16:00'));
  assert.ok(r([ev('08:00', '2026-12-24', ['ibuprofeno'])], '09:00').puede);
  assert.equal(r([ev('09:00', '2026-12-24', ['paracetamol', 'cafeina'])], '10:00').motivo, 'intervalo'); // antigripal
  const tres = [ev('23:00', '2026-12-23'), ev('07:00'), ev('15:00')];
  assert.deepEqual([r(tres, '22:59').puede, r(tres, '23:00').puede], [false, true]);
  assert.equal(r([ev('23:30', '2026-12-23'), ev('07:00'), ev('15:00')], '23:10').motivo, 'maximo');
  assert.equal(r([...tres, ev('15:10')], '23:05').puede, false); // ventana móvil, no "por día"
  assert.equal(+r([...tres, ev('15:10')], '23:05').desde, +en('07:00', '2026-12-25')); // manda el límite que acaba más tarde
});
