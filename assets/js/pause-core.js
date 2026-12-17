(function () {
  // v0.9.66 · Alumno "En pausa" (vacaciones, viaje, lesión). Puro: sin red ni pantalla; lo usa app.js.
  //
  // Campo opcional en el alumno: pauses = [{ from, until, reason? }] ('AAAA-MM-DD').
  //   from  = día en que empezó la pausa (hoy al tocar "Pausar")
  //   until = fecha de vuelta (obligatoria): ese día ya entrena; está en pausa de from a until − 1
  //   reason = 'vacation' | 'travel' | 'injury' (opcional)
  // "En pausa" se calcula con la fecha (from ≤ hoy < until): al llegar la fecha vuelve solo, sin
  // escribir nada. "Reanudar" deja until = hoy (o quita la pausa si empezó hoy).
  // Se guarda la lista (no solo la pausa actual) porque el período de pago usa los días en pausa
  // para no vencer por días (payment-period-core.js lee el mismo campo). Sube en coach_state con el
  // alumno; nunca se publica (publish-core FORBIDDEN_KEYS). Sin el campo todo funciona como antes.

  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const MAX_DAYS = 366;
  const MAX_ENTRIES = 24;
  const REASONS = { vacation: 'Vacaciones', travel: 'Viaje', injury: 'Lesión' };
  const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

  function toDate(date) {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  }

  function isDate(value) {
    if (!DATE_RE.test(String(value || ''))) {
      return false;
    }
    const date = new Date(`${value}T00:00:00`);
    return !Number.isNaN(date.getTime()) && toDate(date) === value;
  }

  function addDays(value, days) {
    const date = new Date(`${value}T00:00:00`);
    date.setDate(date.getDate() + days);
    return toDate(date);
  }

  function clean(entry) {
    if (!entry || typeof entry !== 'object' || !isDate(entry.from) || !isDate(entry.until) || entry.until <= entry.from) {
      return null;
    }
    const next = { from: entry.from, until: entry.until };
    if (Object.prototype.hasOwnProperty.call(REASONS, entry.reason)) {
      next.reason = entry.reason;
    }
    return next;
  }

  // Pausas válidas, ordenadas por inicio.
  function entries(client) {
    return (Array.isArray(client?.pauses) ? client.pauses : []).map(clean).filter(Boolean).sort((a, b) => a.from.localeCompare(b.from));
  }

  // La pausa de esa fecha (la última que la cubre) o null.
  function current(client, today) {
    const found = entries(client).filter((entry) => entry.from <= today && today < entry.until);
    return found[found.length - 1] || null;
  }

  function isPaused(client, today) {
    return Boolean(current(client, today));
  }

  // Fecha de vuelta válida: después de hoy y hasta un año.
  function validUntil(until, today) {
    return isDate(until) && until > today && until <= addDays(today, MAX_DAYS);
  }

  // Lista nueva al tocar "Pausar" (o cambiar la fecha de una pausa en curso). null si la fecha no sirve.
  function withPause(client, { today, until, reason } = {}) {
    if (!isDate(today) || !validUntil(until, today)) {
      return null;
    }
    const now = current(client, today);
    const same = (entry) => now && entry.from === now.from && entry.until === now.until;
    const rest = entries(client).filter((entry) => !same(entry) && !(entry.from >= today));
    const next = { from: now ? now.from : today, until };
    if (Object.prototype.hasOwnProperty.call(REASONS, reason)) {
      next.reason = reason;
    }
    return [...rest, next].sort((a, b) => a.from.localeCompare(b.from)).slice(-MAX_ENTRIES);
  }

  // Lista nueva al tocar "Reanudar": la pausa en curso termina hoy (si empezó hoy, se quita).
  function withResume(client, today) {
    const now = current(client, today);
    const list = entries(client);
    if (!now) {
      return list;
    }
    return list
      .map((entry) => (entry.from === now.from && entry.until === now.until ? (entry.from === today ? null : { ...entry, until: today }) : entry))
      .filter(Boolean);
  }

  function shortDate(value) {
    if (!isDate(value)) {
      return '';
    }
    const [, month, day] = value.split('-').map(Number);
    return `${day} ${MONTHS[month - 1]}`;
  }

  // "En pausa hasta 21 dic" (21 dic = fecha de vuelta).
  function label(pause) {
    return pause ? `En pausa hasta ${shortDate(pause.until)}` : '';
  }

  function reasonLabel(pause) {
    return pause && REASONS[pause.reason] ? REASONS[pause.reason] : '';
  }

  window.VALHALLA = window.VALHALLA || {};
  window.VALHALLA.pauseCore = {
    REASONS,
    MAX_DAYS,
    isDate,
    addDays,
    entries,
    current,
    isPaused,
    validUntil,
    withPause,
    withResume,
    shortDate,
    label,
    reasonLabel
  };
})();
