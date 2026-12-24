// Contrato JSON estricto del lector y de la explicación. Es la única fuente de verdad del formato.
const nulo = t => ({ type: [t, 'null'] });
const obj = properties => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties });

export const ESQUEMA_LECTURA = obj({
  version: { const: '1.0' },
  nivel: { enum: ['verde', 'ambar', 'rojo'] },
  motivos: { type: 'array', items: { type: 'string' } },
  extraccion: obj({ // Solo reglas deterministas: ningún modelo de lenguaje escribe aquí.
    codigoNacional: { type: ['string', 'null'], pattern: '^\\d{6}$' },
    gtin: { type: ['string', 'null'], pattern: '^\\d{14}$' },
    caducidad: { type: ['string', 'null'], pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
    lote: nulo('string'),
    textoLeido: { type: 'string' },
    confianzaOcr: { type: ['number', 'null'], minimum: 0, maximum: 1 },
  }),
  medicamentoId: nulo('string'), // Solo con nivel verde.
  candidatos: { type: 'array', items: { type: 'string' } }, // Con ámbar elige la persona.
  requiereConfirmacion: { const: true }, // Siempre: ni siquiera el verde se guarda solo.
});

export const ESQUEMA_EXPLICACION = obj({
  version: { const: '1.0' },
  medicamentoId: { type: 'string' },
  documento: obj({ tipo: { enum: ['prospecto', 'ficha_tecnica'] }, url: { type: 'string', pattern: '^https://cima\\.aemps\\.es/' },
    fechaDocumento: { type: 'string' }, consultado: { type: 'string' }, huella: { type: 'string', pattern: '^[a-f0-9]{64}$' } }),
  bloques: { type: 'array', items: obj({
    tipo: { enum: ['para_que_sirve', 'como_se_toma', 'cuidado_con', 'cuando_consultar'] },
    texto: { type: 'string', maxLength: 280 },
    seccion: { type: 'string', pattern: '^\\d+(\\.\\d+)?$' },
    cita: { type: 'string', minLength: 12 }, // Fragmento LITERAL del documento oficial.
  }) },
});

/** Validador del subconjunto de JSON Schema usado arriba. Devuelve la lista de errores. */
export function validar(e, v, ruta = '$') {
  const tipo = v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
  if ('const' in e) return v === e.const ? [] : [`${ruta}: valor no permitido`];
  if (e.enum) return e.enum.includes(v) ? [] : [`${ruta}: valor no permitido`];
  if (e.type && ![].concat(e.type).includes(tipo)) return [`${ruta}: se esperaba ${e.type}, llegó ${tipo}`];
  const err = [];
  if (tipo === 'string') {
    if (e.pattern && !new RegExp(e.pattern).test(v)) err.push(`${ruta}: formato incorrecto`);
    if (e.maxLength && v.length > e.maxLength) err.push(`${ruta}: demasiado largo`);
    if (e.minLength && v.length < e.minLength) err.push(`${ruta}: demasiado corto`);
  }
  if (tipo === 'number' && (!Number.isFinite(v) || v < (e.minimum ?? -Infinity) || v > (e.maximum ?? Infinity))) err.push(`${ruta}: fuera de rango`);
  if (tipo === 'array' && e.items) v.forEach((x, i) => err.push(...validar(e.items, x, `${ruta}[${i}]`)));
  if (tipo === 'object') {
    for (const k of e.required ?? []) if (!Object.hasOwn(v, k)) err.push(`${ruta}.${k}: falta`);
    for (const k of Object.keys(v)) {
      if (Object.hasOwn(e.properties, k)) err.push(...validar(e.properties[k], v[k], `${ruta}.${k}`));
      else if (e.additionalProperties === false) err.push(`${ruta}.${k}: campo inesperado`);
    }
  }
  return err;
}

/** Además de la forma, comprueba las reglas de seguridad. */
export function validarLectura(l) {
  const err = validar(ESQUEMA_LECTURA, l);
  if (err.length) return err;
  if (l.nivel === 'verde' && !l.medicamentoId) err.push('verde sin medicamento');
  if (l.nivel !== 'verde' && l.medicamentoId) err.push('solo el verde puede proponer un medicamento');
  if (l.nivel === 'ambar' && !l.candidatos.length) err.push('ámbar sin candidatos');
  if (l.nivel === 'rojo' && l.candidatos.length) err.push('rojo no puede sugerir medicamentos');
  return err;
}

const plano = s => s.replace(/\s+/g, ' ').trim().toLowerCase();
/**
 * Filtro anti-invención para la salida del LLM: solo pasan los bloques cuya cita aparece
 * literalmente en la sección que dicen citar. Lo demás se descarta y se cuenta.
 * No demuestra que el resumen sea fiel a la cita: eso lo cubre la revisión clínica.
 */
export function filtrarExplicacion(ex, secciones) {
  const errores = validar(ESQUEMA_EXPLICACION, ex);
  if (errores.length) return { ok: false, errores, bloques: [], descartados: 0 };
  const bloques = ex.bloques.filter(b => plano(secciones[b.seccion] ?? '').includes(plano(b.cita)));
  return { ok: bloques.length > 0, errores: [], bloques, descartados: ex.bloques.length - bloques.length };
}
