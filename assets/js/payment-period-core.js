(function () {
  // v0.9.51 · Período de pago por clases (sin red ni pantalla; lo usa app.js).
  // Al tocar "Marcar pagado" empieza un período: paidAt = hoy. El período dura lo que ocurra
  // primero: las clases del período (clases por semana × 4, 12 si no hay dato, o "Clases por
  // pago" escrito a mano) o 28 días desde paidAt. Al terminar, el pago vuelve a "Pendiente".
  // Campos opcionales en el alumno: paidAt ('AAAA-MM-DD') y classesPerPayment (entero).
  // v0.9.56: classesUsedBefore (entero 0-99, "Clases ya usadas antes de anotar"): se suma a
  // las clases contadas (días con "Vino" o con series desde paidAt). Vale solo para el período
  // en curso: "Marcar pagado" (período nuevo) lo vuelve a 0. Sin el campo = 0, como antes.
  // Los campos viejos sessions_total / sessions_used ya no se usan (se conservan guardados).
  // Solo cambia payment_status: nunca toca finanzas, montos ni el historial de movimientos.

  const PERIOD_DAYS = 28;
  const DEFAULT_CLASSES = 12;
  const MAX_CLASSES = 99;
  const WARN_CLASSES = 2; // quedan 2 clases o menos → amarillo
  const WARN_DAYS = 3; // quedan 3 días o menos → amarillo
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

  function isDate(value) {
    if (!DATE_RE.test(String(value || ''))) {
      return false;
    }
    const date = new Date(`${value}T00:00:00`);
    return !Number.isNaN(date.getTime()) && toDate(date) === value;
  }

  function toDate(date) {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  }

  function addDays(value, days) {
    const date = new Date(`${value}T00:00:00`);
    date.setDate(date.getDate() + days);
    return toDate(date);
  }

  // Días entre dos fechas locales (b − a), sin problemas de cambio de hora.
  function daysBetween(a, b) {
    const [ya, ma, da] = a.split('-').map(Number);
    const [yb, mb, db] = b.split('-').map(Number);
    return Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / 86400000);
  }

  // "Clases por pago" escrito a mano: entero de 1 a 99; cualquier otra cosa = automático.
  function manualClasses(client) {
    const raw = client ? client.classesPerPayment : null;
    if (raw === null || raw === undefined || raw === '') {
      return null;
    }
    const value = Number(raw);
    return Number.isInteger(value) && value >= 1 && value <= MAX_CLASSES ? value : null;
  }

  function parseManualClasses(raw) {
    const text = String(raw ?? '').trim();
    if (!text) {
      return null;
    }
    const value = Number(text);
    return Number.isInteger(value) && value >= 1 && value <= MAX_CLASSES ? value : undefined;
  }

  // "Clases ya usadas antes de anotar": entero de 0 a 99 (cualquier otra cosa = 0).
  function usedBefore(client) {
    const value = Number(client ? client.classesUsedBefore : 0);
    return Number.isInteger(value) && value >= 0 && value <= MAX_CLASSES ? value : 0;
  }

  // Campo de Editar: vacío = 0; entero 0-99; otra cosa = undefined (inválido).
  function parseUsedBefore(raw) {
    const text = String(raw ?? '').trim();
    if (!text) {
      return 0;
    }
    const value = Number(text);
    return Number.isInteger(value) && value >= 0 && value <= MAX_CLASSES ? value : undefined;
  }

  // Clases del período: a mano; si no, clases por semana × 4; si no hay dato, 12.
  function classesForPeriod(client, perWeek) {
    const manual = manualClasses(client);
    if (manual) {
      return { total: manual, source: 'manual' };
    }
    const week = Math.floor(Number(perWeek) || 0);
    if (week >= 1 && week <= 7) {
      return { total: week * 4, source: 'week' };
    }
    return { total: DEFAULT_CLASSES, source: 'default' };
  }

  // Clases usadas: días con asistencia o sesión desde paidAt hasta hoy (un día cuenta una vez).
  function countUsed(dates, paidAt, today) {
    const unique = new Set();
    (dates ? Array.from(dates) : []).forEach((value) => {
      const date = String(value || '').slice(0, 10);
      if (isDate(date) && date >= paidAt && date <= today) {
        unique.add(date);
      }
    });
    return unique.size;
  }

  // v0.9.66: fin del período = paidAt + 28 días + los días en pausa que caen dentro del período
  // (client.pauses de pause-core.js: { from, until }, en pausa de from a until − 1). Una pausa que
  // empieza después de que el período terminó no lo alarga. La pausa en curso cuenta hasta su fecha
  // de vuelta; "Reanudar" la acorta (until = hoy) y el fin se recalcula. Sin pausas = paidAt + 28.
  function periodEnd(client, paidAt) {
    let end = addDays(paidAt, PERIOD_DAYS);
    let covered = paidAt; // hasta aquí ya se contaron días en pausa (sin contar dos veces)
    (Array.isArray(client?.pauses) ? client.pauses : [])
      .filter((entry) => entry && isDate(entry.from) && isDate(entry.until) && entry.until > entry.from)
      .sort((a, b) => a.from.localeCompare(b.from))
      .forEach((entry) => {
        const start = [entry.from, paidAt, covered].sort().pop();
        if (start < end && entry.until > start) {
          end = addDays(end, daysBetween(start, entry.until));
          covered = entry.until;
        }
      });
    return end;
  }

  // Estado del período de un alumno.
  //   kind 'none'      → no está pagado (o "Sin cobro")
  //   kind 'no-start'  → pagado sin fecha de inicio (lo decide el entrenador)
  //   kind 'active'    → pagado con período en curso
  //   kind 'due'       → pagado, pero el período ya terminó (debe volver a Pendiente)
  //   kind 'expired'   → pendiente porque el período terminó (paidAt quedó guardado)
  function evaluate(client, { today, perWeek = 0, dates = [] } = {}) {
    const status = String(client?.payment_status || '');
    const paidAt = isDate(client?.paidAt) ? client.paidAt : '';
    if (status === 'not_applicable') {
      return { kind: 'none' };
    }
    if (status !== 'paid') {
      return paidAt && status === 'pending' ? { kind: 'expired', paidAt } : { kind: 'none' };
    }
    if (!paidAt) {
      return { kind: 'no-start' };
    }
    const { total, source } = classesForPeriod(client, perWeek);
    const counted = countUsed(dates, paidAt, today);
    const before = usedBefore(client);
    const used = counted + before;
    // v0.9.66: los días en pausa dentro del período corren el fin (no vence por días en pausa).
    const endDate = periodEnd(client, paidAt); // ese día vuelve a Pendiente
    const pausedDays = daysBetween(addDays(paidAt, PERIOD_DAYS), endDate);
    const lastDay = addDays(endDate, -1); // último día cubierto ("hasta el …")
    const remaining = Math.max(0, total - used);
    const daysLeft = Math.max(0, daysBetween(today, endDate));
    const byClasses = used >= total;
    const byDays = today >= endDate;
    return {
      kind: byClasses || byDays ? 'due' : 'active',
      reason: byClasses ? 'classes' : byDays ? 'days' : '',
      paidAt,
      total,
      source,
      used,
      counted,
      before,
      remaining,
      lastDay,
      endDate,
      pausedDays,
      daysLeft,
      warn: remaining <= WARN_CLASSES || daysLeft <= WARN_DAYS
    };
  }

  const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function shortDate(value) {
    if (!isDate(value)) {
      return '';
    }
    const [, month, day] = value.split('-').map(Number);
    return `${day} ${MONTHS[month - 1]}`;
  }

  // "8 de 12 clases · hasta el 3 dic"
  function describe(info) {
    if (!info) {
      return '';
    }
    if (info.kind === 'no-start') {
      return 'Pagado · sin fecha de inicio';
    }
    if (info.kind === 'active' || info.kind === 'due') {
      return `${info.used} de ${info.total} clases · hasta el ${shortDate(info.lastDay)}`;
    }
    return '';
  }

  // v0.9.56: línea de la ficha, bajo el nombre. tone: 'ok' | 'warn' | 'muted' (sin rojo en la ficha).
  //   "Pago: 7 de 12 clases · vence el 30 nov" (vence = día en que vuelve a Pendiente)
  //   "Pago: Pendiente" y "Pago: Atrasado" (amarillo) · "Pago: Pagado · falta el inicio del pago"
  const STATUS_LINES = {
    pending: ['Pendiente', 'warn'],
    overdue: ['Atrasado', 'warn'], // la ficha no usa rojo (pw-alumnos)
    uncertain: ['En duda', 'warn'],
    not_applicable: ['Sin cobro', 'muted']
  };
  function headline(client, info) {
    const status = String(client?.payment_status || 'pending');
    if (status === 'paid') {
      if (!info || info.kind === 'no-start' || info.kind === 'none') {
        return { text: 'Pago: Pagado · falta el inicio del pago', tone: 'warn', kind: 'no-start' };
      }
      if (info.kind === 'due') {
        return { text: 'Pago: Pendiente', tone: 'warn', kind: 'due' };
      }
      return {
        text: `Pago: ${info.used} de ${info.total} clases · vence el ${shortDate(info.endDate)}`,
        tone: info.warn ? 'warn' : 'ok',
        kind: 'active'
      };
    }
    const [label, tone] = STATUS_LINES[status] || STATUS_LINES.pending;
    return { text: `Pago: ${label}`, tone, kind: 'status' };
  }

  // Aviso de Hoy para un alumno (o '' si no hay nada que avisar).
  function notice(info) {
    if (!info) {
      return '';
    }
    if (info.kind === 'expired' || info.kind === 'due') {
      return 'su pago venció';
    }
    if (info.kind !== 'active' || !info.warn) {
      return '';
    }
    if (info.remaining <= WARN_CLASSES) {
      return info.remaining === 1 ? 'le queda 1 clase' : `le quedan ${info.remaining} clases`;
    }
    return info.daysLeft <= 1 ? 'su pago vence mañana' : `su pago vence en ${info.daysLeft} días`;
  }

  // Al tocar "Marcar pagado" / "Volver a pendiente": solo agrega o quita paidAt.
  // v0.9.56: un período nuevo parte sin "clases ya usadas antes de anotar" (before opcional).
  function startPeriod(client, today, before = 0) {
    const next = { ...client, paidAt: today };
    delete next.classesUsedBefore;
    delete next.paymentAutoPending;
    const value = Number(before);
    if (Number.isInteger(value) && value > 0 && value <= MAX_CLASSES) {
      next.classesUsedBefore = value;
    }
    return next;
  }

  function closePeriod(client) {
    const next = { ...client };
    delete next.paidAt;
    delete next.paymentAutoPending;
    return next;
  }

  // ---- v0.9.65 · Pago que volvió a Pendiente solo, por las clases ----
  // Al pasar a Pendiente porque se usaron las clases, queda paymentAutoPending = { paidAt, date }.
  // Si después se quita una marca (o una sesión) y el conteo vuelve a quedar dentro del período,
  // vuelve a Pagado con el mismo paidAt. Cualquier cambio a mano del estado o del inicio del pago
  // borra la marca (startPeriod, closePeriod y keepsAutoPending al guardar Editar). Nunca se publica.

  // Pagado → Pendiente por la revisión automática (info = evaluate del alumno, kind 'due').
  function toAutoPending(client, info, today) {
    const next = { ...client, payment_status: 'pending', status: 'pending' };
    delete next.paymentAutoPending;
    if (info && info.reason === 'classes' && isDate(client?.paidAt)) {
      next.paymentAutoPending = { paidAt: client.paidAt, date: String(today || '') };
    }
    return next;
  }

  // ¿Este Pendiente lo puso la revisión automática con el inicio del pago que tiene ahora?
  function isAutoPending(client) {
    const mark = client ? client.paymentAutoPending : null;
    return Boolean(client && client.payment_status === 'pending' && mark && typeof mark === 'object'
      && isDate(client.paidAt) && mark.paidAt === client.paidAt);
  }

  // Vuelve a Pagado (mismo paidAt) si el conteo como Pagado ya no terminó; si no, null.
  //   paidInfo = evaluate({ ...client, payment_status: 'paid' })
  function restoreAutoPending(client, paidInfo) {
    if (!isAutoPending(client) || !paidInfo || paidInfo.kind !== 'active') {
      return null;
    }
    const next = { ...client, payment_status: 'paid', status: 'paid' };
    delete next.paymentAutoPending;
    return next;
  }

  // Guardar Editar: la marca sigue solo si no cambió ni el estado ni el inicio del pago.
  function keepsAutoPending({ prevStatus, nextStatus, prevPaidAt, nextPaidAt }) {
    return prevStatus === nextStatus && String(prevPaidAt || '') === String(nextPaidAt || '');
  }

  // Campo "Inicio del pago" de Editar: '' vacío, la fecha, o undefined si es inválida o futura.
  function parseStartDate(raw, today) {
    const text = String(raw ?? '').trim();
    if (!text) {
      return '';
    }
    return isDate(text) && text <= today ? text : undefined;
  }

  // paidAt al guardar desde Editar ('' = sin fecha de inicio):
  //  - pasa a Pagado: la fecha escrita si la cambió el entrenador; si no, hoy (como "Marcar pagado");
  //  - sigue Pagado: la fecha escrita (vacía = sin fecha de inicio);
  //  - deja de estar Pagado o cambia entre otros estados: se cierra el período;
  //  - sigue igual sin estar Pagado: se conserva (para el aviso "su pago venció").
  function startDateFromForm({ prevStatus, prevPaidAt, nextStatus, formDate, today }) {
    const previous = isDate(prevPaidAt) ? prevPaidAt : '';
    const typed = isDate(formDate) && formDate <= today ? formDate : '';
    if (nextStatus === 'paid') {
      if (prevStatus !== 'paid') {
        return typed && typed !== previous ? typed : today;
      }
      return typed;
    }
    return prevStatus === 'paid' || nextStatus !== prevStatus ? '' : previous;
  }

  window.VALHALLA = window.VALHALLA || {};
  window.VALHALLA.paymentPeriodCore = {
    PERIOD_DAYS,
    DEFAULT_CLASSES,
    MAX_CLASSES,
    isDate,
    addDays,
    manualClasses,
    parseManualClasses,
    usedBefore,
    parseUsedBefore,
    headline,
    classesForPeriod,
    countUsed,
    periodEnd,
    evaluate,
    describe,
    notice,
    shortDate,
    startPeriod,
    closePeriod,
    toAutoPending,
    isAutoPending,
    restoreAutoPending,
    keepsAutoPending,
    parseStartDate,
    startDateFromForm
  };
})();
