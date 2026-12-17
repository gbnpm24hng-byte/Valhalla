const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

global.window = global;
require('../assets/js/pause-core.js');
require('../assets/js/payment-period-core.js');

const pause = globalThis.VALHALLA.pauseCore;
const period = globalThis.VALHALLA.paymentPeriodCore;
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

// Datos falsos. Hoy: jueves 17 de diciembre de 2026.
const TODAY = '2026-12-17';

test('pausar: fecha de vuelta obligatoria (desde mañana, hasta un año) y motivo opcional', () => {
  assert.equal(pause.withPause({}, { today: TODAY, until: '' }), null);
  assert.equal(pause.withPause({}, { today: TODAY, until: TODAY }), null, 'hoy no es fecha de vuelta');
  assert.equal(pause.withPause({}, { today: TODAY, until: '2026-12-16' }), null);
  assert.equal(pause.withPause({}, { today: TODAY, until: '2028-01-01' }), null, 'más de un año');
  assert.deepEqual(pause.withPause({}, { today: TODAY, until: '2026-12-21' }), [{ from: TODAY, until: '2026-12-21' }]);
  assert.deepEqual(pause.withPause({}, { today: TODAY, until: '2026-12-21', reason: 'injury' }), [{ from: TODAY, until: '2026-12-21', reason: 'injury' }]);
  assert.deepEqual(pause.withPause({}, { today: TODAY, until: '2026-12-21', reason: 'otra cosa' }), [{ from: TODAY, until: '2026-12-21' }]);
});

test('en pausa de from a until − 1; el día de vuelta ya no (vuelve solo, sin escribir nada)', () => {
  const client = { pauses: [{ from: TODAY, until: '2026-12-21', reason: 'vacation' }] };
  assert.equal(pause.isPaused(client, '2026-12-16'), false);
  assert.equal(pause.isPaused(client, TODAY), true);
  assert.equal(pause.isPaused(client, '2026-12-20'), true);
  assert.equal(pause.isPaused(client, '2026-12-21'), false);
  assert.equal(pause.label(pause.current(client, TODAY)), 'En pausa hasta 21 dic');
  assert.equal(pause.reasonLabel(pause.current(client, TODAY)), 'Vacaciones');
  assert.equal(pause.isPaused({}, TODAY), false, 'sin el campo, nunca');
  assert.equal(pause.isPaused({ pauses: 'basura' }, TODAY), false);
  assert.equal(pause.isPaused({ pauses: [{ from: '2026-12-20', until: '2026-12-10' }] }, '2026-12-15'), false);
});

test('Reanudar: termina hoy (o se quita si empezó hoy); pausar de nuevo cambia la fecha y conserva el inicio', () => {
  const started = { pauses: [{ from: '2026-12-14', until: '2026-12-21' }] };
  assert.deepEqual(pause.withResume(started, TODAY), [{ from: '2026-12-14', until: TODAY }]);
  assert.equal(pause.isPaused({ pauses: pause.withResume(started, TODAY) }, TODAY), false);
  assert.deepEqual(pause.withResume({ pauses: [{ from: TODAY, until: '2026-12-21' }] }, TODAY), []);
  assert.deepEqual(pause.withResume({}, TODAY), []);
  assert.deepEqual(pause.withPause(started, { today: TODAY, until: '2026-12-28' }), [{ from: '2026-12-14', until: '2026-12-28' }]);
  const history = { pauses: [{ from: '2026-10-01', until: '2026-10-05' }] };
  assert.deepEqual(pause.withPause(history, { today: TODAY, until: '2026-12-21' }), [{ from: '2026-10-01', until: '2026-10-05' }, { from: TODAY, until: '2026-12-21' }]);
});

test('pago: los días en pausa dentro del período corren el vencimiento (no vence por días en pausa)', () => {
  // Pagó el 2 dic (vence el 30 dic). Pausa del 17 al 21 dic (4 días) → vence el 3 ene.
  const base = { payment_status: 'paid', paidAt: '2026-12-02', classesPerPayment: 12 };
  assert.equal(period.evaluate(base, { today: TODAY }).endDate, '2026-12-30');
  const paused = { ...base, pauses: [{ from: TODAY, until: '2026-12-21' }] };
  const info = period.evaluate(paused, { today: TODAY });
  assert.equal(info.endDate, '2027-01-03');
  assert.equal(info.lastDay, '2027-01-02');
  assert.equal(info.pausedDays, 4);
  assert.equal(period.headline(paused, info).text, 'Pago: 0 de 12 clases · vence el 3 ene');
  // Una pausa larga que pasa la fecha de vencimiento: no vence mientras dure.
  const long = { ...base, pauses: [{ from: '2026-12-20', until: '2027-01-20' }] };
  assert.equal(period.evaluate(long, { today: '2027-01-10' }).kind, 'active');
  assert.equal(period.evaluate(long, { today: '2027-01-10' }).endDate, '2027-01-30', '30 dic + 31 días');
  // Reanudar antes (until = hoy) acorta lo agregado.
  const resumed = { ...base, pauses: pause.withResume({ pauses: [{ from: '2026-12-14', until: '2026-12-21' }] }, TODAY) };
  assert.equal(period.evaluate(resumed, { today: TODAY }).endDate, '2027-01-02');
  // Pausas fuera del período no lo alargan (antes de pagar o después de vencer).
  assert.equal(period.periodEnd({ pauses: [{ from: '2026-11-01', until: '2026-11-20' }] }, '2026-12-02'), '2026-12-30');
  assert.equal(period.periodEnd({ pauses: [{ from: '2027-01-05', until: '2027-01-20' }] }, '2026-12-02'), '2026-12-30');
  // Una pausa que empezó antes del pago cuenta solo desde el pago; dos pausas que se pisan, una vez.
  assert.equal(period.periodEnd({ pauses: [{ from: '2026-11-28', until: '2026-12-05' }] }, '2026-12-02'), '2027-01-02');
  assert.equal(period.periodEnd({ pauses: [{ from: '2026-12-10', until: '2026-12-15' }, { from: '2026-12-12', until: '2026-12-17' }] }, '2026-12-02'), '2027-01-06');
});

test('pago: la pausa no cambia el conteo de clases ni el Pendiente automático', () => {
  const client = { payment_status: 'paid', paidAt: '2026-12-02', classesPerPayment: 3, pauses: [{ from: TODAY, until: '2026-12-21' }] };
  const dates = ['2026-12-03', '2026-12-08', '2026-12-10'];
  const info = period.evaluate(client, { today: TODAY, dates });
  assert.equal(info.kind, 'due');
  assert.equal(info.reason, 'classes');
  const auto = period.toAutoPending(client, info, TODAY);
  assert.deepEqual(auto.paymentAutoPending, { paidAt: '2026-12-02', date: TODAY });
  const back = period.restoreAutoPending(auto, period.evaluate({ ...auto, payment_status: 'paid' }, { today: TODAY, dates: dates.slice(0, 2) }));
  assert.equal(back.payment_status, 'paid');
  assert.deepEqual(back.pauses, client.pauses, 'la pausa se conserva');
});

test('app.js: agenda, avisos de Hoy y Modo Grupo dejan fuera a los que están en pausa; nunca se publica', () => {
  const app = read('assets/js/app.js');
  const slots = app.slice(app.indexOf('function getAgendaSlotsForDate'), app.indexOf('function renderAgendaSlot'));
  assert.match(slots, /getClassClients\(dateValue\)\.forEach/);
  const inactive = app.slice(app.indexOf('function getInactiveTrainingClients'), app.indexOf('function getInitials'));
  assert.match(inactive, /getClassClients\(todayValue\)/);
  const overview = app.slice(app.indexOf('function renderTodayOverview'), app.indexOf("const classesEl = document.getElementById('todayClasses')"));
  assert.match(overview, /classIds\.has\(id\)/, 'registros nuevos: solo activos y sin pausa');
  assert.match(overview, /!isClientPausedOn\(client, todayValue\)/, 'Pagos');
  assert.match(app, /const offered = activeClients\.filter\(\(client\) => !isClientPausedOn\(client, groupDate\)/, 'Modo Grupo');
  assert.ok(read('assets/js/publish-core.js').includes("'pauses'"));
  const html = read('index.html');
  assert.ok(html.indexOf('pause-core.js') > 0 && html.indexOf('pause-core.js') < html.indexOf('assets/js/app.js'));
});
