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
      const estado = r.estado ?? (ahora - prevista > LIMITES.atrasadaMin * 6e4 && ahora >= cuando ? 'atrasada' : r.pospuestaA ? 'pospuesta' : 'pendiente');
      return { id, pauta: p, itemId: p.itemId, fecha, hora, prevista, cuando, estado, registro: r, franja: franja(hora) };
    })).filter(t => !t.pauta.creada || t.prevista >= new Date(t.pauta.creada)) // Lo anterior al alta no es un olvido.
    .sort((a, b) => a.prevista - b.prevista);
}

export const abierta = t => !['tomada', 'no_tomada'].includes(t.estado);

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
  if (caducado) return { bloqueo: 'caducado' };
  if (t.prevista - ahora > LIMITES.adelantoMin * 6e4) return { aviso: 'muy_pronto' };
  const sig = siguienteDeLaPauta(t, pautas, registros, ahora), retraso = ahora - t.prevista;
  if (retraso > LIMITES.muyTardeMin * 6e4 || (sig && retraso > 30 * 6e4 && sig.prevista - ahora < retraso)) return { aviso: 'muy_tarde' };
  return {};
}

/** Posponer 15 minutos, como mucho hasta 60 min después de la hora prevista y nunca más allá de la siguiente toma. */
export function posponer(t, pautas, registros, ahora = new Date()) {
  if (!abierta(t)) return null;
  const nueva = new Date(Math.max(+ahora, +t.cuando) + LIMITES.posponerMin * 6e4);
  const sig = siguienteDeLaPauta(t, pautas, registros, ahora);
  if (nueva - t.prevista > LIMITES.posponerMax * 6e4 || (sig && nueva >= sig.prevista)) return null;
  return nueva;
}

/** Tomas críticas sin confirmar para el cuidador. */
export const criticasSinConfirmar = (tomas, minutos, ahora = new Date()) =>
  tomas.filter(t => t.pauta.critica && abierta(t) && ahora - t.prevista >= minutos * 6e4);
