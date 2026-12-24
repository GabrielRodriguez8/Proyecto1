// Agenda de tomas. Las tomas se calculan a partir de la pauta y solo se guarda lo que pasó con ellas,
// así funciona sin conexión y no puede haber dos registros para la misma toma.

export const FRANJAS = [['manana', 'Mañana'], ['mediodia', 'Mediodía'], ['tarde', 'Tarde'], ['noche', 'Noche']];
const p2 = n => String(n).padStart(2, '0');
export const fechaLocal = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const aFecha = (f, h = '12:00') => { const [a, m, d] = f.split('-'), [hh, mm] = h.split(':'); return new Date(+a, m - 1, +d, +hh, +mm); };
export const sumarDias = (f, n) => { const d = aFecha(f); d.setDate(d.getDate() + n); return fechaLocal(d); };
export const diasEntre = (a, b) => Math.round((aFecha(b) - aFecha(a)) / 864e5);
export const franja = h => { const n = +h.slice(0, 2); return n >= 6 && n < 12 ? 'manana' : n >= 12 && n < 16 ? 'mediodia' : n >= 16 && n < 21 ? 'tarde' : 'noche'; };

// Límites ORGANIZATIVOS (no clínicos): configurables, a validar por un farmacéutico.
export const LIMITES = { posponerMin: 15, posponerMax: 60, adelantoMin: 60, atrasadaMin: 30, muyTardeMin: 240 };

/** Tomas de un día concreto con su estado actual. */
export function tomasDelDia(fecha, pautas, registros, ahora = new Date()) {
  const dia = aFecha(fecha).getDay();
  return pautas.filter(p => p.activa && p.dias.includes(dia) && p.desde <= fecha && (!p.hasta || fecha <= p.hasta))
    .flatMap(p => p.horas.map(hora => {
      const id = `${p.id}|${fecha}|${hora}`, r = registros[id] ?? {}, prevista = aFecha(fecha, hora);
      const cuando = r.pospuestaA ? new Date(r.pospuestaA) : prevista;
      // Pauta variable: la cantidad sale SOLO del calendario copiado. Sin dato no se supone nada.
      const cantidad = r.estado === 'tomada' && r.cantidad != null ? r.cantidad : p.tipo === 'variable' ? p.calendario[fecha] ?? null : p.cantidad;
      const estado = r.estado ?? (cantidad === null ? 'sin_dosis' : cantidad === 0 ? 'descanso' : ahora - prevista > LIMITES.atrasadaMin * 6e4 && ahora >= cuando ? 'atrasada' : r.pospuestaA ? 'pospuesta' : 'pendiente');
      return { id, pauta: p, cantidad, itemId: p.itemId, fecha, hora, prevista, cuando, estado, registro: r, franja: franja(hora) };
    })).filter(t => !t.pauta.creada || t.prevista >= new Date(t.pauta.creada)) // Lo anterior al alta no es un olvido.
    .sort((a, b) => a.prevista - b.prevista);
}

export const abierta = t => !['tomada', 'no_tomada', 'descanso'].includes(t.estado);

/** Próxima toma. Mira también ayer (una toma de las 23:30 sigue pendiente a las 00:05) y los 7 días siguientes. */
export function proximaToma(pautas, registros, ahora = new Date()) {
  const hoy = fechaLocal(ahora);
  const ayer = tomasDelDia(sumarDias(hoy, -1), pautas, registros, ahora).filter(t => ahora - t.prevista < 6 * 36e5);
  for (let i = 0; i <= 7; i++) {
    const t = [...(i ? [] : ayer), ...tomasDelDia(sumarDias(hoy, i), pautas, registros, ahora)].filter(abierta).sort((a, b) => a.cuando - b.cuando)[0];
    if (t) return t;
  }
  return null;
}

/** Toma siguiente de la misma pauta, para no juntar dos dosis. */
export function siguienteDeLaPauta(t, pautas, registros, ahora) {
  for (let i = 0; i <= 7; i++) {
    const s = tomasDelDia(sumarDias(t.fecha, i), [t.pauta], registros, ahora).find(x => x.prevista > t.prevista);
    if (s) return s;
  }
  return null;
}

/**
 * ¿Se puede marcar como tomada con un solo toque? Si no, devuelve el motivo para pedir confirmación.
 * 'ya_tomada' no se puede saltar: evita el doble registro por temblor o por olvido.
 */
export function revisarTomar(t, item, { pautas, registros, ahora = new Date(), caducado = false }) {
  if (t.estado === 'tomada') return { bloqueo: 'ya_tomada' };
  if (t.estado === 'sin_dosis' || t.estado === 'descanso' || t.cantidad == null) return { bloqueo: t.estado === 'descanso' ? 'descanso' : 'sin_dosis' };
  if (caducado) return { bloqueo: 'caducado' };
  if (t.prevista - ahora > LIMITES.adelantoMin * 6e4) return { aviso: 'muy_pronto' };
  const sig = siguienteDeLaPauta(t, pautas, registros, ahora), retraso = ahora - t.prevista;
  if (retraso > LIMITES.muyTardeMin * 6e4 || (sig && retraso > 30 * 6e4 && sig.prevista - ahora < retraso)) return { aviso: 'muy_tarde' };
  return {};
}

/** Posponer 15 minutos, como mucho hasta 60 min después de la hora prevista y nunca más allá de la siguiente toma. */
export function posponer(t, pautas, registros, ahora = new Date()) {
  if (!abierta(t) || t.estado === 'sin_dosis') return null;
  const nueva = new Date(Math.max(+ahora, +t.cuando) + LIMITES.posponerMin * 6e4);
  const sig = siguienteDeLaPauta(t, pautas, registros, ahora);
  if (nueva - t.prevista > LIMITES.posponerMax * 6e4 || (sig && nueva >= sig.prevista)) return null;
  return nueva;
}

/** Tomas críticas sin confirmar para el cuidador. */
export const criticasSinConfirmar = (tomas, minutos, ahora = new Date()) =>
  tomas.filter(t => t.pauta.critica && abierta(t) && ahora - t.prevista >= minutos * 6e4);

/** Último día con cantidad anotada seguido desde `hoy` (null si ni siquiera hay para hoy). */
export function cubiertoHasta(calendario, hoy) {
  let f = hoy, ultimo = null;
  while (calendario[f] != null) { ultimo = f; f = sumarDias(f, 1); }
  return ultimo;
}

/** Primer hueco entre el primer día y el último anotado: casi siempre es un descuido al copiar. */
export function huecoEn(calendario, desde) {
  const fin = Object.keys(calendario).filter(f => f >= desde && calendario[f] != null).sort().at(-1);
  if (!fin) return desde;
  for (let f = desde; f <= fin; f = sumarDias(f, 1)) if (calendario[f] == null) return f;
  return null;
}

/**
 * Medicina "solo si hace falta". Cuenta CUALQUIER toma con el mismo principio activo, de esta caja o de otra,
 * con horario o sin él. `pauta.minHoras` y `pauta.max24` se copian de la receta: no hay valores por defecto.
 */
export function revisarSiHaceFalta(pauta, principios, eventos, ahora = new Date()) {
  const H = 36e5, xs = eventos.filter(e => e.principios.some(p => principios.includes(p))).map(e => ({ ...e, t: +new Date(e.cuando) })).sort((a, b) => b.t - a.t);
  const en24 = xs.filter(e => ahora - e.t < 24 * H), libre = [];
  if (xs[0] && ahora - xs[0].t < pauta.minHoras * H) libre.push(['intervalo', xs[0].t + pauta.minHoras * H]);
  if (en24.length >= pauta.max24) libre.push(['maximo', en24[pauta.max24 - 1].t + 24 * H]);
  const [motivo, desde] = libre.sort((a, b) => b[1] - a[1])[0] ?? [];
  return { puede: !motivo, motivo: motivo ?? null, desde: desde ? new Date(desde) : null, ultima: xs[0] ?? null, en24: en24.length };
}
