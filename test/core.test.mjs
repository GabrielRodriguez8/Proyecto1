import test from 'node:test';
import assert from 'node:assert/strict';
import { leerDataMatrix, normalizarCn, fechaGs1, digitoControl, leerCodigo } from '../public/core/codigos.js';
import { numero, dosisEnTexto, buscar, intencion, mismaDosis } from '../public/core/texto.js';
import { evaluarLectura, calidadImagen } from '../public/core/lectura.js';
import { validarLectura, filtrarExplicacion } from '../public/core/contrato.js';
import * as A from '../public/core/agenda.js';
import * as S from '../public/core/seguridad.js';
import { desdeCima } from '../public/core/cima.js';
import { readFileSync } from 'node:fs';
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
