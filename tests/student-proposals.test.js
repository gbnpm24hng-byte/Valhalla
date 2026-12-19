const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

global.window = global;
require('../assets/js/decimal-core.js');
require('../assets/js/muscle-map-core.js');
require('../assets/js/self-log-core.js');
require('../assets/js/proposals-core.js');

const selfLog = globalThis.VALHALLA.selfLogCore;
const core = globalThis.VALHALLA.proposalsCore;
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

function memoryStorage() {
  const data = new Map();
  return { getItem: (key) => (data.has(key) ? data.get(key) : null), setItem: (key, value) => data.set(key, String(value)) };
}

// Datos falsos (lo publicado al alumno).
const sentadilla = { id: 'ej-sent', name: 'Sentadilla falsa', libraryId: 'lib-sent', sets: 3, repMin: 8, repMax: 10, primaryMuscle: 'quadriceps', secondaryMuscles: ['glutes'] };
const library = [
  { id: 'lib-sent', name: 'Sentadilla falsa', muscle: 'quadriceps' },
  { id: 'lib-hack', name: 'Hack falso', muscle: 'quadriceps', image: 'hack.webp' },
  { id: 'lib-hip', name: 'Hip thrust falso', muscle: 'glutes' },
  { id: 'lib-curl', name: 'Curl falso', muscle: 'biceps' },
  { id: 'lib-sin', name: 'Sin músculo falso' }
];
const row = (n, extra = {}) => ({ setType: 'S', setNumber: n, weightText: '40', repsText: '8', rirText: '', ...extra });

test('serie extra: se acepta hasta sets + 2 solo con { extra: true }; el RIR sigue pedido solo en la última del programa', () => {
  assert.equal(selfLog.MAX_EXTRA, 2);
  assert.match(selfLog.validateExercise(sentadilla, [row(4)]).errors[0], /no está en tu rutina/, 'sin la opción, como antes');
  assert.deepEqual(selfLog.validateExercise(sentadilla, [row(4)], { extra: true }).errors, []);
  assert.deepEqual(selfLog.validateExercise(sentadilla, [row(5)], { extra: true }).errors, []);
  assert.match(selfLog.validateExercise(sentadilla, [row(6)], { extra: true }).errors[0], /no está en tu rutina/, 'la 3ª extra no');
  assert.match(selfLog.validateExercise(sentadilla, [row(3)], { extra: true }).errors[0], /Falta el RIR en la serie 3/);
});

test('cola y fila: la propuesta y swap_for viajan solo cuando corresponde', () => {
  const base = { ownerId: 'o', clientId: 'c', assignmentId: 'a', sessionDate: '2026-12-14', dayId: 'd', exerciseId: 'lib-hack' };
  const [plain] = selfLog.queueEntries([], { ...base, exerciseId: 'ej-sent' }, [{ setType: 'S', setNumber: 1, weight: 40, reps: 8, rir: null }]);
  assert.equal('proposal' in plain, false);
  assert.equal('swap_for' in selfLog.toRow(plain), false, 'una serie normal no manda swap_for');
  const [extra] = selfLog.queueEntries([], { ...base, exerciseId: 'ej-sent', proposal: 'extra' }, [{ setType: 'S', setNumber: 4, weight: 40, reps: 8, rir: null }]);
  assert.equal(extra.proposal, 'extra');
  assert.equal('swap_for' in selfLog.toRow(extra), false);
  const [swap] = selfLog.queueEntries([], { ...base, proposal: 'swap', swapFor: 'ej-sent' }, [{ setType: 'S', setNumber: 1, weight: 50, reps: 10, rir: null }]);
  assert.equal(selfLog.toRow(swap).swap_for, 'ej-sent');
  assert.equal(selfLog.toRow(swap).exercise_id, 'lib-hack');
});

test('rechazo de la base: una propuesta dice "Tu coach aún no activa esto"; una serie normal, como antes', () => {
  assert.match(selfLog.describeUploadError({ code: '42501', message: 'new row violates row-level security policy' }, { proposal: true }), /^Tu coach aún no activa esto/);
  assert.match(selfLog.describeUploadError({ code: 'PGRST204', message: "Could not find the 'swap_for' column" }, { proposal: true }), /^Tu coach aún no activa esto/);
  assert.match(selfLog.describeUploadError({ code: '42501', message: 'x' }), /^La base no aceptó esta serie/);
});

test('Cambiar ejercicio: galería de la misma zona (principal o secundario), sin el propio ni los sin músculo', () => {
  assert.deepEqual(core.swapCandidates(library, sentadilla).map((item) => item.id), ['lib-hack', 'lib-hip']);
  assert.deepEqual(core.swapCandidates(library, { id: 'x', primaryMuscle: 'biceps', secondaryMuscles: [] }).map((item) => item.id), ['lib-curl']);
  assert.deepEqual(core.swapCandidates(library, { id: 'x' }), [], 'sin músculos publicados no hay cambios');
});

test('el cambio elegido vive en el teléfono por cuenta; lo anotado (base o cola) manda', () => {
  const storage = memoryStorage();
  const key = core.swapKey('asig', '2026-12-14', 'dia', 'ej-sent');
  assert.equal(key, 'asig|2026-12-14|dia|ej-sent');
  assert.equal(core.writeSwaps(storage, 'u1', { [key]: 'lib-hack', 'asig|2026-11-01|dia|ej-sent': 'lib-hip' }, '2026-12-14'), true);
  assert.deepEqual(core.readSwaps(storage, 'u1'), { [key]: 'lib-hack' }, 'lo de hace más de 10 días se olvida');
  assert.deepEqual(core.readSwaps(storage, 'u2'), {}, 'otra cuenta no ve nada');
  const fromSets = core.swapsFromSets({
    assignmentId: 'asig', date: '2026-12-14',
    setRows: [{ assignment_id: 'asig', session_date: '2026-12-14', day_id: 'dia', exercise_id: 'lib-hip', swap_for: 'ej-sent' }, { assignment_id: 'asig', session_date: '2026-12-14', day_id: 'dia', exercise_id: 'ej-curl' }],
    outbox: [{ assignmentId: 'asig', sessionDate: '2026-12-14', dayId: 'dia', exerciseId: 'lib-x', swapFor: 'ej-remo', status: 'rejected' }]
  });
  assert.deepEqual(fromSets, { 'dia|ej-sent': 'lib-hip' });
});

test('student-view: botones solo con can_self_log, filas extra marcadas, swap_for con respaldo y resumen', () => {
  const sv = read('assets/js/student-view.js');
  assert.match(sv, /return Boolean\(ctx\.canLog && !logState\.preview && proposalsApi\(\) && day && !day\.free\)/);
  assert.match(sv, /data-sv-extra-add/);
  assert.match(sv, /Serie extra · propuesta/);
  assert.match(sv, /Propuesta: en vez de/);
  assert.match(sv, /data-sv-swap-pick/);
  assert.match(sv, /readSets\(`\$\{SET_COLUMNS\}, swap_for`\)/);
  assert.match(sv, /Enviaste \$\{sent\} \$\{sent === 1 \? 'propuesta' : 'propuestas'\} a tu coach/);
  assert.match(sv, /describeUploadError\(result\.error, \{ proposal: Boolean\(item\.proposal\) \}\)/);
  // Con propuestas no se salta solo: tarjeta "✓ Listo" con Siguiente / Ver resumen; sin ellas, como antes.
  assert.match(sv, /function renderExerciseDone\(ctx, selection, exercise\)/);
  assert.match(sv, /if \(canPropose\(ctxAfter, dayAfter\) && exercise && loggable\(exercise\)\) \{[\s\S]*?\} else if \(!wasComplete && dayComplete\(ctxAfter, dayAfter\)\) \{\s*logState\.screen = 'summary';/);
});
