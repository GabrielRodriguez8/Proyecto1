// Convierte la respuesta de CIMA en nuestro modelo. Lo que CIMA no diga se queda vacío: no se rellena.
import { dosisEnTexto, normalizar } from './texto.js';
import { estadoCima } from './prospecto.js';

const FAMILIAS = [['J01C', 'penicilinas'], ['M01A', 'antiinflamatorios']]; // Grupos ATC para avisar de alergias.
function forma(d) {
  const f = normalizar(d.formaFarmaceutica?.nombre), s = normalizar(d.formaFarmaceuticaSimplificada?.nombre);
  return f.includes('pluma') ? 'pluma' : s === 'comprimido' ? 'comprimidos' : s === 'capsula' ? 'cápsulas' : (d.formaFarmaceutica?.nombre ?? '').toLowerCase();
}

export function desdeCima(d, cn, consultado) {
  if (!d?.nregistro || !d?.nombre) return null;
  const pres = (d.presentaciones ?? []).find(p => String(p.cn) === String(cn));
  if (cn && !pres) return null; // El código pedido tiene que figurar en la respuesta.
  // El VTM nombra la sustancia sin la sal ("levotiroxina", no "levotiroxina sodica"): así se detectan las repetidas.
  // principiosActivos.cantidad NO sirve como dosis: puede ser el peso de la sal (573,96 mg en una caja de 500 mg).
  const principios = (d.vtm?.nombre ? d.vtm.nombre.split('+') : (d.principiosActivos ?? []).map(p => p.nombre)).map(normalizar).filter(Boolean);
  if (!principios.length) return null;
  const doc = t => (d.docs ?? []).find(x => x.tipo === t);
  const enlace = u => /^https:\/\/cima\.aemps\.es\//.test(u ?? '') ? u : null;
  const dosis = dosisEnTexto(d.nombre), atc = (d.atcs ?? []).map(a => a.codigo);
  return {
    id: 'cima-' + (cn ?? d.nregistro), cn: cn ? String(cn) : null, nombre: d.nombre, principios,
    dosisTexto: d.dosis ? String(d.dosis) : 'Míralo en la caja', dosis: principios.length === 1 && dosis.length === 1 && !dosis[0].ambigua ? dosis[0] : null,
    forma: forma(d), envase: null, generico: normalizar(d.nombre).startsWith(principios[0].split(' ')[0]), familias: FAMILIAS.filter(([c]) => atc.some(a => a?.startsWith(c))).map(([, f]) => f), info: null, conduc: d.conduc === true, estado: estadoCima(d.estado),
    fuente: { tipo: 'cima', nregistro: d.nregistro, consultado, prospecto: enlace(doc(2)?.urlHtml ?? doc(2)?.url), fechaProspecto: doc(2)?.fecha ?? null },
  };
}

/** Prospecto oficial en texto literal, o null si CIMA no lo tiene por secciones. */
export async function pedirProspecto(nregistro) {
  const r = await fetch(`api/cima/prospecto/${nregistro}`, { signal: AbortSignal.timeout(16000) });
  if (r.status === 404 && (await r.json().catch(() => null))?.encontrado === false) return null;
  if (!r.ok) throw new Error('cima ' + r.status);
  const p = await r.json();
  if (p?.nregistro !== nregistro || !Array.isArray(p.secciones)) throw new Error('prospecto de otra medicina');
  return p;
}

export async function pedirCima(cn) {
  const r = await fetch(`api/cima/cn/${cn}`, { signal: AbortSignal.timeout(8000) });
  // Solo nuestro servidor puede afirmar que el código no existe; un 404 cualquiera es un fallo de conexión.
  if (r.status === 404 && (await r.json().catch(() => null))?.encontrado === false) return null;
  if (!r.ok) throw new Error('cima ' + r.status);
  return desdeCima(await r.json(), cn, new Date().toISOString());
}
