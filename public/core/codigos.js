// Extracción determinista de códigos de envase. Aquí no hay IA ni aproximaciones:
// o el código cuadra (dígito de control incluido) o se rechaza.

const FNC1 = '\x1d';
const FIJOS = { '01': 14, '11': 6, '15': 6, '17': 6 };
const VARIABLES = { '10': 20, '21': 20, '712': 20 };

/** Dígito de control GS1 (EAN-13, GTIN-14) sobre los dígitos previos. */
export function digitoControl(cuerpo) {
  const suma = [...cuerpo].reverse().reduce((s, d, i) => s + Number(d) * (i % 2 ? 1 : 3), 0);
  return String((10 - (suma % 10)) % 10);
}

/**
 * EAN-13 español de medicamento: 847000 + código nacional (6) + control.
 * Devuelve el código nacional de 6 cifras o null.
 */
export function codigoNacionalDeEan(ean) {
  if (!/^\d{13}$/.test(ean) || !ean.startsWith('847000')) return null;
  return digitoControl(ean.slice(0, 12)) === ean[12] ? ean.slice(6, 12) : null;
}

/** Acepta el CN escrito a mano: 6 cifras, o 7 con el dígito de control (con punto o sin él). */
export function normalizarCn(texto) {
  const n = String(texto).replace(/[\s.-]/g, '');
  if (/^\d{6}$/.test(n)) return n;
  if (/^\d{7}$/.test(n)) return codigoNacionalDeEan('847000' + n);
  return null;
}

/** AAMMDD de GS1 -> AAAA-MM-DD. Día 00 significa "último día del mes". */
export function fechaGs1(s) {
  if (!/^\d{6}$/.test(s)) return null;
  const a = 2000 + Number(s.slice(0, 2)), m = Number(s.slice(2, 4)), d = Number(s.slice(4));
  if (m < 1 || m > 12) return null;
  const ultimo = new Date(a, m, 0).getDate();
  if (d > ultimo) return null;
  return `${a}-${String(m).padStart(2, '0')}-${String(d || ultimo).padStart(2, '0')}`;
}

/** Lee un DataMatrix GS1. Devuelve {ok, cn, gtin, caducidad, lote, serie} o {ok:false, motivo}. */
export function leerDataMatrix(crudo) {
  let s = String(crudo).replace(/^\]d2/, '');
  if (s.startsWith(FNC1)) s = s.slice(1);
  const ai = {};
  while (s) {
    if (s[0] === FNC1) { s = s.slice(1); continue; }
    const fijo = Object.keys(FIJOS).find(k => s.startsWith(k));
    const variable = !fijo && Object.keys(VARIABLES).find(k => s.startsWith(k));
    const clave = fijo || variable;
    if (!clave) return { ok: false, motivo: 'codigo_desconocido' };
    if (clave in ai) return { ok: false, motivo: 'codigo_repetido' };
    s = s.slice(clave.length);
    const fin = fijo ? FIJOS[fijo] : (s.indexOf(FNC1) < 0 ? s.length : s.indexOf(FNC1));
    const valor = s.slice(0, fin);
    if ((fijo && !new RegExp(`^\\d{${FIJOS[fijo]}}$`).test(valor)) ||
        (variable && (!valor || valor.length > VARIABLES[variable])))
      return { ok: false, motivo: 'codigo_incompleto' };
    ai[clave] = valor;
    s = s.slice(fin);
  }
  const gtin = ai['01'];
  if (!gtin || digitoControl(gtin.slice(0, 13)) !== gtin[13]) return { ok: false, motivo: 'control_incorrecto' };
  const cnGtin = gtin[0] === '0' ? codigoNacionalDeEan(gtin.slice(1)) : null;
  const cn712 = ai['712'] ? normalizarCn(ai['712']) : null;
  if (ai['712'] && !cn712) return { ok: false, motivo: 'control_incorrecto' };
  if (cnGtin && cn712 && cnGtin !== cn712) return { ok: false, motivo: 'codigos_contradictorios' };
  const caducidad = ai['17'] ? fechaGs1(ai['17']) : null;
  if (ai['17'] && !caducidad) return { ok: false, motivo: 'fecha_imposible' };
  return { ok: true, cn: cn712 || cnGtin, gtin, caducidad, lote: ai['10'] || null, serie: ai['21'] || null };
}

/** Punto único de entrada para cualquier código leído por la cámara. */
export function leerCodigo({ formato, valor }) {
  if (formato === 'data_matrix') return leerDataMatrix(valor);
  if (formato === 'ean_13') {
    const cn = codigoNacionalDeEan(valor);
    return cn ? { ok: true, cn, gtin: '0' + valor, caducidad: null, lote: null, serie: null }
              : { ok: false, motivo: 'control_incorrecto' };
  }
  return { ok: false, motivo: 'formato_no_admitido' };
}
