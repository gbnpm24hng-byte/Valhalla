const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

global.window = global;
require('../assets/js/attendance-core.js');
require('../assets/js/payment-period-core.js');
require('../assets/js/attendance-calendar-core.js');

const cal = globalThis.VALHALLA.attendanceCalendarCore;
const att = globalThis.VALHALLA.attendanceCore;
const period = globalThis.VALHALLA.paymentPeriodCore;
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

// Datos falsos. Hoy: jueves 17 de diciembre de 2026.
const TODAY = '2026-12-17';
const cellOf = (month, date) => month.weeks.flat().find((cell) => cell && cell.date === date);

test('ciclo de un toque: vacío → Vino → No vino → vacío; con series no cambia', () => {
  assert.equal(cal.nextStatus('', false), 'attended');
  assert.equal(cal.nextStatus('attended', false), 'no_show');
  assert.equal(cal.nextStatus('no_show', false), '');
  assert.equal(cal.nextStatus('rescheduled', false), 'attended');
  assert.equal(cal.nextStatus('', true), null);
  assert.equal(cal.nextStatus('attended', true), null);
  assert.equal(cal.dayStatus({ status: 'no_show' }, true), 'attended', 'un día con series se ve como Vino');
  assert.equal(cal.dayStatus(null, false), '');
});

test('el ciclo con las marcas de attendance-core: tres toques vuelven a la lista de antes', () => {
  let client = { training_attendance: [{ date: '2026-12-01', status: 'attended', sessionKey: 'x' }] };
  const tap = (date) => {
    const next = cal.nextStatus(cal.dayStatus(att.entryFor(client, date), false), false);
    client = { ...client, training_attendance: att.withMark(client, { date, status: next }) };
    return att.entryFor(client, date)?.status || '';
  };
  assert.equal(tap('2026-12-03'), 'attended');
  assert.equal(tap('2026-12-03'), 'no_show');
  assert.equal(att.entryFor(client, '2026-12-03').noDiscount, true, '"No vino" nunca descuenta');
  assert.equal(tap('2026-12-03'), '');
  assert.deepEqual(client.training_attendance.map((entry) => entry.date), ['2026-12-01'], 'no toca otras fechas');
});

test('mes: semanas de lunes a domingo, horario con borde, series, inicio del pago y futuro', () => {
  const month = cal.build({
    month: '2026-12',
    today: TODAY,
    entries: [{ date: '2026-12-03', status: 'attended' }, { date: '2026-12-04', status: 'no_show' }, { date: '2026-12-08', status: 'no_show' }],
    setDates: ['2026-12-08', '2026-11-30'],
    weekdays: [2, 4],
    paidAt: '2026-12-02'
  });
  assert.equal(month.title, 'Diciembre 2026');
  assert.equal(month.prevMonth, '2026-11');
  assert.equal(month.nextMonth, '', 'no hay mes siguiente: sería futuro');
  assert.equal(month.weeks[0][0], null, 'diciembre 2026 parte en martes');
  assert.equal(month.weeks[0][1].date, '2026-12-01');
  assert.ok(month.weeks.every((week) => week.length === 7));
  assert.equal(cellOf(month, '2026-12-01').scheduled, true, 'martes = su día');
  assert.equal(cellOf(month, '2026-12-02').scheduled, false);
  assert.equal(cellOf(month, '2026-12-02').payStart, true);
  assert.equal(cellOf(month, '2026-12-03').status, 'attended');
  assert.equal(cellOf(month, '2026-12-04').status, 'no_show');
  const withSets = cellOf(month, '2026-12-08');
  assert.deepEqual([withSets.status, withSets.withSets, withSets.locked], ['attended', true, true]);
  assert.equal(cellOf(month, TODAY).today, true);
  assert.equal(cellOf(month, TODAY).future, false);
  assert.equal(cellOf(month, '2026-12-18').future, true);
  assert.deepEqual(month.counts, { attended: 2, noShow: 1 });
  assert.match(cal.cellLabel(withSets), /^martes 8 dic: Vino, con series, día de su horario$/);
});

test('mes anterior sí; mes futuro no (vuelve al de hoy)', () => {
  assert.equal(cal.clampMonth('2026-11', TODAY), '2026-11');
  assert.equal(cal.clampMonth('2027-01', TODAY), '2026-12');
  assert.equal(cal.clampMonth('basura', TODAY), '2026-12');
  assert.equal(cal.clampMonth(undefined, TODAY), '2026-12');
  assert.equal(cal.shiftMonth('2026-01', -1), '2025-12');
  assert.equal(cal.shiftMonth('2026-12', 1), '2027-01');
  const november = cal.build({ month: '2026-11', today: TODAY });
  assert.equal(november.nextMonth, '2026-12');
  assert.equal(november.weeks.flat().filter(Boolean).every((cell) => !cell.future), true);
  assert.equal(cal.build({ month: '2027-03', today: TODAY }).month, '2026-12');
});

test('línea del pago: el mismo conteo de payment-period-core (ajuste 4 + 3 días = 7 de 12)', () => {
  const client = {
    payment_status: 'paid',
    paidAt: '2026-12-02',
    classesPerPayment: 12,
    classesUsedBefore: 4,
    training_attendance: [
      { date: '2026-12-03', status: 'attended' },
      { date: '2026-12-04', status: 'no_show', noDiscount: true },
      { date: '2026-12-10', status: 'attended' }
    ]
  };
  const dates = [...client.training_attendance.filter((entry) => entry.status === 'attended').map((entry) => entry.date), '2026-12-15', '2026-12-10'];
  const info = period.evaluate(client, { today: TODAY, dates });
  const line = cal.payLine(client, info, null, period.shortDate);
  assert.equal(line.text, 'Pago: 7 de 12 clases · desde 2 dic · vence 30 dic');
  assert.equal(line.tone, 'ok');
  assert.equal(info.used, 7, 'el No vino no cuenta y el día repetido cuenta una vez');

  const pending = { ...client, payment_status: 'pending' };
  const paidView = period.evaluate({ ...pending, payment_status: 'paid' }, { today: TODAY, dates });
  assert.equal(cal.payLine(pending, period.evaluate(pending, { today: TODAY, dates }), paidView, period.shortDate).text, 'Pago: Pendiente · 7 de 12 clases desde 2 dic');
  assert.equal(cal.payLine({ payment_status: 'paid' }, { kind: 'no-start' }, null, period.shortDate).text, 'Pago: Pagado · falta el inicio del pago');
  assert.equal(cal.payLine({ payment_status: 'not_applicable' }, { kind: 'none' }, null, period.shortDate).text, 'Pago: Sin cobro');
});

test('app.js: el calendario usa markClientAttendance y el conteo de la ficha; index carga el núcleo', () => {
  const app = read('assets/js/app.js');
  const fn = app.slice(app.indexOf('function renderAttendanceCalendar'), app.indexOf('function renderCoachMessageForm'));
  assert.match(fn, /getClientPaymentPeriod\(/);
  assert.match(fn, /getClientClassDates\(/);
  const handler = app.slice(app.indexOf("target.closest('[data-ficha-cal-day]')"), app.indexOf("target.closest('[data-ficha-cal-month]')"));
  assert.match(handler, /markClientAttendance\(clientId, date, next/);
  assert.doesNotMatch(handler, /training_attendance\s*=/, 'no escribe la lista por su cuenta');
  const html = read('index.html');
  assert.ok(html.indexOf('attendance-calendar-core.js') > html.indexOf('attendance-core.js'));
  assert.ok(html.indexOf('attendance-calendar-core.js') < html.indexOf('assets/js/app.js'));
});

test('Pendiente automático por las clases: quitar una marca lo devuelve a Pagado con el mismo inicio', () => {
  const client = { payment_status: 'paid', paidAt: '2026-12-02', classesPerPayment: 3, training_attendance: [] };
  const three = ['2026-12-03', '2026-12-08', '2026-12-10'];
  const due = period.evaluate(client, { today: TODAY, dates: three });
  assert.equal(due.kind, 'due');
  const auto = period.toAutoPending(client, due, TODAY);
  assert.equal(auto.payment_status, 'pending');
  assert.deepEqual(auto.paymentAutoPending, { paidAt: '2026-12-02', date: TODAY });
  assert.equal(period.isAutoPending(auto), true);
  // Con las 3 marcas sigue terminado: no vuelve.
  assert.equal(period.restoreAutoPending(auto, period.evaluate({ ...auto, payment_status: 'paid' }, { today: TODAY, dates: three })), null);
  // Se quita una marca: vuelve a Pagado, mismo paidAt, sin la marca.
  const back = period.restoreAutoPending(auto, period.evaluate({ ...auto, payment_status: 'paid' }, { today: TODAY, dates: three.slice(0, 2) }));
  assert.equal(back.payment_status, 'paid');
  assert.equal(back.paidAt, '2026-12-02');
  assert.equal('paymentAutoPending' in back, false);
});

test('Pendiente automático: por los 28 días no se marca; un cambio a mano la borra', () => {
  const client = { payment_status: 'paid', paidAt: '2026-11-01', classesPerPayment: 12 };
  const byDays = period.evaluate(client, { today: TODAY, dates: [] });
  assert.equal(byDays.reason, 'days');
  assert.equal('paymentAutoPending' in period.toAutoPending(client, byDays, TODAY), false);
  const auto = { payment_status: 'pending', paidAt: '2026-12-02', paymentAutoPending: { paidAt: '2026-12-02', date: TODAY } };
  assert.equal('paymentAutoPending' in period.startPeriod(auto, TODAY), false, '"Marcar pagado"');
  assert.equal('paymentAutoPending' in period.closePeriod(auto), false);
  assert.equal(period.isAutoPending({ ...auto, paidAt: '2026-12-05' }), false, 'otro inicio del pago');
  assert.equal(period.isAutoPending({ ...auto, payment_status: 'overdue' }), false, 'otro estado');
  assert.equal(period.keepsAutoPending({ prevStatus: 'pending', nextStatus: 'pending', prevPaidAt: '2026-12-02', nextPaidAt: '2026-12-02' }), true);
  assert.equal(period.keepsAutoPending({ prevStatus: 'pending', nextStatus: 'overdue', prevPaidAt: '2026-12-02', nextPaidAt: '2026-12-02' }), false);
  assert.equal(period.keepsAutoPending({ prevStatus: 'pending', nextStatus: 'pending', prevPaidAt: '2026-12-02', nextPaidAt: '' }), false);
  assert.ok(read('assets/js/publish-core.js').includes("'paymentAutoPending'"), 'nunca se publica');
});
