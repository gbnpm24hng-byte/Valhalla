(function () {
  // v0.9.65 · Calendario de asistencia de la ficha ("Marcar asistencia"). Puro: sin red ni pantalla.
  // Usa las mismas marcas de siempre (client.training_attendance, attendance-core.js) y el mismo
  // conteo del pago (payment-period-core.js): aquí solo se arma el mes y se decide el siguiente toque.
  //
  // Cada toque en un día: vacío → 'attended' (✓ Vino) → 'no_show' (✗ No vino, nunca descuenta) → vacío.
  // Un día con series anotadas ya cuenta como Vino (punto) y no se cambia desde aquí (locked).
  // Días futuros: no se tocan. Meses futuros: no se abren.

  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
  const MONTH_NAMES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const WEEKDAY_LETTERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  const WEEKDAY_NAMES = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

  function pad(value) {
    return String(value).padStart(2, '0');
  }

  function isMonth(value) {
    return MONTH_RE.test(String(value || ''));
  }

  function monthOf(date) {
    return String(date || '').slice(0, 7);
  }

  // '2026-12' + (−1) → '2026-11'.
  function shiftMonth(month, delta) {
    const [year, mon] = month.split('-').map(Number);
    const index = year * 12 + (mon - 1) + Number(delta || 0);
    return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
  }

  // Mes a mostrar: el pedido si es válido y no es futuro; si no, el de hoy.
  function clampMonth(month, today) {
    const current = monthOf(today);
    return isMonth(month) && month <= current ? month : current;
  }

  function monthTitle(month) {
    const [year, mon] = month.split('-').map(Number);
    return `${MONTH_NAMES[mon - 1]} ${year}`;
  }

  function daysInMonth(month) {
    const [year, mon] = month.split('-').map(Number);
    return new Date(year, mon, 0).getDate();
  }

  // 1 = lunes … 7 = domingo.
  function weekdayOf(date) {
    return new Date(`${date}T00:00:00`).getDay() || 7;
  }

  // Siguiente marca al tocar un día ('' = quitar la marca). null = no se cambia (día con series).
  function nextStatus(status, withSets) {
    if (withSets) {
      return null;
    }
    if (status === 'attended') {
      return 'no_show';
    }
    if (status === 'no_show') {
      return '';
    }
    return 'attended'; // vacío o 'rescheduled'
  }

  // Lo que muestra un día: con series siempre es Vino; si no, la marca guardada (la última de esa fecha).
  function dayStatus(entry, withSets) {
    if (withSets) {
      return 'attended';
    }
    return entry && ['attended', 'no_show', 'rescheduled'].includes(entry.status) ? entry.status : '';
  }

  function statusText(status) {
    return status === 'attended' ? 'Vino' : status === 'no_show' ? 'No vino' : status === 'rescheduled' ? 'Reagendada' : 'sin marcar';
  }

  // Mes armado en semanas de lunes a domingo (null = casilla fuera del mes).
  //   entries: client.training_attendance · setDates: fechas con series (clases) · weekdays: [1..7]
  //   paidAt: inicio del pago ('' si no hay)
  function build({ month, today, entries = [], setDates = [], weekdays = [], paidAt = '' } = {}) {
    const shown = clampMonth(month, today);
    const sets = new Set(Array.from(setDates || []).map((value) => String(value || '').slice(0, 10)));
    const days = new Set((weekdays || []).map(Number));
    const marks = new Map();
    (Array.isArray(entries) ? entries : []).forEach((entry) => {
      if (entry && DATE_RE.test(String(entry.date || ''))) {
        marks.set(entry.date, entry); // la última de esa fecha, como attendance-core.entryFor
      }
    });
    const total = daysInMonth(shown);
    const cells = [];
    for (let day = 1; day <= total; day += 1) {
      const date = `${shown}-${pad(day)}`;
      const withSets = sets.has(date);
      const entry = marks.get(date) || null;
      const status = dayStatus(entry, withSets);
      const future = date > today;
      cells.push({
        date,
        day,
        weekday: weekdayOf(date),
        status,
        otherClass: Boolean(entry && entry.otherClass && status === 'attended'),
        withSets,
        scheduled: days.has(weekdayOf(date)),
        payStart: Boolean(paidAt) && date === paidAt,
        today: date === today,
        future,
        locked: withSets
      });
    }
    const lead = cells.length ? cells[0].weekday - 1 : 0;
    const padded = [...Array(lead).fill(null), ...cells];
    while (padded.length % 7) {
      padded.push(null);
    }
    const weeks = [];
    for (let index = 0; index < padded.length; index += 7) {
      weeks.push(padded.slice(index, index + 7));
    }
    return {
      month: shown,
      title: monthTitle(shown),
      prevMonth: shiftMonth(shown, -1),
      nextMonth: shown < monthOf(today) ? shiftMonth(shown, 1) : '',
      weeks,
      counts: {
        attended: cells.filter((cell) => cell.status === 'attended').length,
        noShow: cells.filter((cell) => cell.status === 'no_show').length
      }
    };
  }

  // "martes 2 dic: Vino, con series, inicio del pago" (para lectores de pantalla).
  const SHORT_MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function cellLabel(cell) {
    if (!cell) {
      return '';
    }
    const month = Number(cell.date.slice(5, 7));
    const parts = [statusText(cell.status)];
    if (cell.otherClass) parts.push('en otra clase');
    if (cell.withSets) parts.push('con series');
    if (cell.scheduled) parts.push('día de su horario');
    if (cell.payStart) parts.push('inicio del pago');
    if (cell.future) parts.push('todavía no');
    return `${WEEKDAY_NAMES[cell.weekday - 1]} ${cell.day} ${SHORT_MONTHS[month - 1]}: ${parts.join(', ')}`;
  }

  // Línea de arriba del calendario, con el mismo conteo de la ficha (payment-period-core.evaluate).
  //   info: evaluate() del alumno · paidInfo: evaluate() como si estuviera Pagado (para un pago
  //   que ya volvió a Pendiente: muestra lo que usó desde su inicio) · shortDate: '2 dic'.
  //   "Pago: 7 de 12 clases · desde 2 dic · vence 30 dic"
  function payLine(client, info, paidInfo, shortDate) {
    const status = String(client?.payment_status || 'pending');
    const counted = (value) => value && (value.kind === 'active' || value.kind === 'due');
    if (status === 'paid') {
      if (counted(info)) {
        const text = `Pago: ${info.used} de ${info.total} clases · desde ${shortDate(info.paidAt)} · vence ${shortDate(info.endDate)}`;
        return { text, tone: info.kind === 'due' || info.warn ? 'warn' : 'ok' };
      }
      return { text: 'Pago: Pagado · falta el inicio del pago', tone: 'warn' };
    }
    if (status === 'pending' && counted(paidInfo)) {
      return { text: `Pago: Pendiente · ${paidInfo.used} de ${paidInfo.total} clases desde ${shortDate(paidInfo.paidAt)}`, tone: 'warn' };
    }
    const labels = { pending: 'Pendiente', overdue: 'Atrasado', uncertain: 'En duda', not_applicable: 'Sin cobro' };
    return { text: `Pago: ${labels[status] || 'Pendiente'}`, tone: status === 'not_applicable' ? 'muted' : 'warn' };
  }

  window.VALHALLA = window.VALHALLA || {};
  window.VALHALLA.attendanceCalendarCore = {
    WEEKDAY_LETTERS,
    isMonth,
    monthOf,
    shiftMonth,
    clampMonth,
    monthTitle,
    nextStatus,
    dayStatus,
    statusText,
    build,
    cellLabel,
    payLine
  };
})();
