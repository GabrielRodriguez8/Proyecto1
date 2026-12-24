// Comprobaciones del botiquín. Avisan para consultar; nunca indican cambiar un tratamiento.
import { fechaLocal, diasEntre, sumarDias } from './agenda.js';

const activos = b => b.filter(x => !x.archivado);

/** Mismo principio activo en dos envases distintos (aunque la marca o la dosis cambien). */
export function duplicidades(botiquin) {
  const por = new Map();
  for (const x of activos(botiquin)) for (const p of x.med.principios) por.set(p, [...(por.get(p) ?? []), x]);
  return [...por].filter(([, xs]) => xs.length > 1).map(([principio, items]) => ({ principio, items }));
}

export function interacciones(botiquin, reglas) {
  const xs = activos(botiquin);
  return reglas.flatMap(r => {
    const a = xs.find(x => x.med.principios.includes(r.a)), b = xs.find(x => x.med.principios.includes(r.b));
    return a && b ? [{ ...r, items: [a, b] }] : [];
  });
}

/** Alergias por principio activo o por familia (p. ej. "penicilinas"). */
export const alergiasDe = (med, alergias) => alergias.filter(a => med.principios.includes(a) || (med.familias ?? []).includes(a));

export function estadoCaducidad(caducidad, ahora = new Date(), aviso = 30) {
  if (!caducidad) return { estado: 'desconocida' };
  const dias = diasEntre(fechaLocal(ahora), caducidad);
  return { estado: dias < 0 ? 'caducado' : dias <= aviso ? 'pronto' : 'bien', dias };
}

/** Días de envase que quedan, o null si no se sabe. */
export function diasRestantes(item, pautas, ahora = new Date()) {
  if (item.unidades == null) return null;
  const v = pautas.find(p => p.itemId === item.id && p.activa && p.tipo === 'variable');
  if (v) { // Solo se afirma lo que cubre el calendario copiado.
    let quedan = item.unidades, d = 0;
    for (let f = fechaLocal(ahora); v.calendario[f] != null; f = sumarDias(f, 1), d++) if ((quedan -= v.calendario[f]) < 0) return d;
    return null;
  }
  const alDia = pautas.filter(p => p.itemId === item.id && p.activa)
    .reduce((s, p) => s + p.horas.length * p.cantidad * (p.dias.length / 7), 0);
  return alDia ? Math.floor(item.unidades / alDia) : null;
}
