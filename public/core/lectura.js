// Semáforo de confianza. Regla de oro: ante la duda, se baja de color; jamás se sube.
import { leerCodigo } from './codigos.js';
import { normalizar, dosisEnTexto, mismaDosis, parecido } from './texto.js';
import { validarLectura } from './contrato.js';

export const UMBRAL = { ocr: 0.85, nombre: 0.8, margen: 0.12 };

export const MOTIVOS = {
  coincide: 'El código y el texto de la caja dicen lo mismo.',
  codigo_danado: 'El código está dañado o no se lee entero.',
  codigo_no_encontrado: 'Este código no está en nuestra lista de medicinas.',
  contradiccion_nombre: 'El código dice una medicina y el texto de la caja dice otra.',
  contradiccion_dosis: 'El código y la caja no dicen la misma dosis.',
  falta_texto: 'He leído el código, pero no el nombre ni la dosis de la caja.',
  falta_dosis: 'No veo bien la dosis.',
  dosis_ambigua: 'Hay un número de dosis que puede leerse de dos maneras.',
  dosis_combinada: 'Esta medicina lleva varias sustancias, o su dosis no está clara en la lista oficial.',
  dosis_no_existe: 'La dosis que leo no corresponde a esta medicina.',
  nombres_parecidos: 'Hay medicinas con nombres muy parecidos.',
  sin_codigo: 'He leído el texto, pero no el código de la caja.',
  texto_dudoso: 'Las letras no se leen con claridad.',
  imagen_oscura: 'Hay poca luz.', imagen_borrosa: 'La foto está borrosa.', imagen_reflejo: 'Hay un reflejo que tapa la caja.',
  ilegible: 'No consigo leer esta caja.',
};

/** Parecido del envase leído con una medicina: exige marca, o principio activo si es genérico. */
function notaNombre(m, texto) {
  const marca = m.generico ? m.principios[0] : m.nombre.split(' ')[0];
  const nota = parecido(marca, texto);
  // La caja también lleva impreso el principio activo: confirma o desempata nombres casi iguales.
  const pa = Math.max(...m.principios.map(p => parecido(p.split(' ')[0], texto)));
  return { nota, pa };
}

export function evaluarLectura({ codigo = null, ocr = null, calidad = null }, catalogo) {
  const cod = codigo ? leerCodigo(codigo) : null;
  const texto = ocr?.texto ?? '';
  const base = {
    version: '1.0', nivel: 'rojo', motivos: [],
    extraccion: { codigoNacional: cod?.cn ?? null, gtin: cod?.gtin ?? null, caducidad: cod?.caducidad ?? null,
      lote: cod?.lote ?? null, textoLeido: texto, confianzaOcr: ocr?.confianza ?? null },
    medicamentoId: null, candidatos: [], requiereConfirmacion: true,
  };
  const fin = (nivel, motivos, mas = {}) => {
    const r = { ...base, nivel, motivos, ...mas };
    const err = validarLectura(r);
    // Un fallo nuestro tampoco puede acabar en un medicamento equivocado.
    return err.length ? { ...base, motivos: ['ilegible'] } : r;
  };

  const avisosImagen = ['oscura', 'borrosa', 'reflejo'].filter(k => calidad?.[k]).map(k => 'imagen_' + k);
  const dosis = dosisEnTexto(texto);
  const ambigua = dosis.some(d => d.ambigua);
  const ocrFiable = !!normalizar(texto) && (ocr?.confianza ?? 0) >= UMBRAL.ocr;

  // 1) Hay código válido: manda, pero el texto tiene que confirmarlo.
  if (cod?.ok) {
    const m = cod.cn && catalogo.find(x => x.cn === cod.cn);
    if (!m) return fin('rojo', ['codigo_no_encontrado', ...avisosImagen]);
    const hermanas = catalogo.filter(x => x.nombre.split(' ')[0] === m.nombre.split(' ')[0] && x.principios.join() === m.principios.join());
    const dudar = motivos => fin('ambar', [...motivos, ...avisosImagen], { candidatos: hermanas.map(x => x.id) });
    if (!normalizar(texto)) return dudar(['falta_texto']);
    const n = notaNombre(m, texto);
    const rival = Math.max(0, ...catalogo.filter(x => x.principios.join() !== m.principios.join()).map(x => notaNombre(x, texto).pa));
    if (rival >= UMBRAL.nombre && n.pa < rival) return fin('rojo', ['contradiccion_nombre', ...avisosImagen]);
    // Si otra marca encaja mejor que la del código (Demofen frente a Demofeb), tampoco vale.
    const otraMarca = Math.max(0, ...catalogo.filter(x => x.nombre.split(' ')[0] !== m.nombre.split(' ')[0]).map(x => x.generico ? 0 : notaNombre(x, texto).nota));
    if (otraMarca >= UMBRAL.nombre && (m.generico || otraMarca > n.nota)) return fin('rojo', ['contradiccion_nombre', ...avisosImagen]);
    if (otraMarca >= UMBRAL.nombre && otraMarca === n.nota) return dudar(['nombres_parecidos']);
    if (n.nota < UMBRAL.nombre) return ocrFiable ? fin('rojo', ['contradiccion_nombre', ...avisosImagen]) : dudar(['texto_dudoso']);
    if (!m.dosis) return dudar(['dosis_combinada']); // Varios principios activos: siempre la comprueba la persona.
    if (ambigua) return dudar(['dosis_ambigua']);
    if (!dosis.length) return dudar(['falta_dosis']);
    if (!dosis.some(d => mismaDosis(d, m.dosis))) return ocrFiable ? fin('rojo', ['contradiccion_dosis', ...avisosImagen]) : dudar(['texto_dudoso']);
    if (dosis.length > m.principios.length) return dudar(['dosis_ambigua']);
    if (!ocrFiable) return dudar(['texto_dudoso']);
    if (avisosImagen.length) return dudar([]);
    return fin('verde', ['coincide'], { medicamentoId: m.id, candidatos: [m.id] });
  }

  // 2) Sin código fiable (blíster, caja rota): como mucho ámbar, y elige la persona.
  const previo = cod ? ['codigo_danado'] : ['sin_codigo'];
  if (!normalizar(texto) || (ocr?.confianza ?? 0) < 0.5) return fin('rojo', ['ilegible', ...(cod ? previo : []), ...avisosImagen]);
  const notas = catalogo.map(m => ({ m, ...notaNombre(m, texto) }))
    .filter(x => x.nota >= UMBRAL.nombre).sort((a, b) => b.nota - a.nota);
  if (!notas.length) return fin('rojo', ['ilegible', ...avisosImagen]);
  // Compiten nombres casi idénticos con distinto principio activo: solo vale si la caja nombra el principio.
  let posibles = notas.filter(x => notas[0].nota - x.nota <= UMBRAL.margen);
  if (new Set(posibles.map(x => x.m.principios.join())).size > 1) {
    const conPa = posibles.filter(x => x.pa >= UMBRAL.nombre);
    if (!conPa.length || new Set(conPa.map(x => x.m.principios.join())).size > 1) return fin('rojo', ['nombres_parecidos', ...previo, ...avisosImagen]);
    posibles = conPa;
  }
  const motivos = [...previo];
  if (ambigua) motivos.push('dosis_ambigua');
  else if (!dosis.length) motivos.push('falta_dosis');
  else if (!posibles.some(x => dosis.some(d => mismaDosis(d, x.m.dosis)))) return fin('rojo', ['dosis_no_existe', ...previo, ...avisosImagen]);
  if (!ocrFiable) motivos.push('texto_dudoso');
  // Se ofrecen TODAS las concentraciones, no solo la leída: la persona compara con su caja.
  return fin('ambar', [...motivos, ...avisosImagen], { candidatos: posibles.map(x => x.m.id) });
}

/** Calidad del fotograma (RGBA) antes de leer: luz media, reflejos quemados y nitidez (varianza del laplaciano). */
export function calidadImagen(datos, ancho, alto) {
  const g = new Float32Array(ancho * alto);
  let suma = 0, quemados = 0;
  for (let i = 0; i < g.length; i++) {
    g[i] = 0.299 * datos[i * 4] + 0.587 * datos[i * 4 + 1] + 0.114 * datos[i * 4 + 2];
    suma += g[i]; if (g[i] > 250) quemados++;
  }
  let n = 0, media = 0, m2 = 0;
  for (let y = 1; y < alto - 1; y++) for (let x = 1; x < ancho - 1; x++) {
    const i = y * ancho + x, l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - ancho] - g[i + ancho];
    n++; const d = l - media; media += d / n; m2 += d * (l - media);
  }
  const luz = suma / g.length, nitidez = n ? m2 / n : 0;
  // Umbrales iniciales: hay que calibrarlos con fotos reales antes de publicar.
  return { oscura: luz < 50, borrosa: nitidez < 60, reflejo: quemados / g.length > 0.12, luz, nitidez };
}
