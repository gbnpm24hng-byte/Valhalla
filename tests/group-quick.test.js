// v0.9.63: "✓ Como lo planeado" (fillAsPlanned) y "Corregir" (draftFromSets) en Modo Grupo.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

global.window = global;
require('../assets/js/group-round-core.js');
require('../assets/js/coach-sets-core.js');
require('../assets/js/group-draft-core.js');

const core = globalThis.VALHALLA.groupRoundCore;
const coachSets = globalThis.VALHALLA.coachSetsCore;
const drafts = globalThis.VALHALLA.groupDraftCore;

const plan = (extra = {}) => ({ timed: false, lastSets: [], targetWeight: 40, repMin: 10, ...extra });

test('completa todas las series vacías con lo precargado (última vez > serie anterior > objetivo)', () => {
  const draft = { setCount: 3 };
  const { fill, missing } = core.fillAsPlanned(draft, plan({ lastSets: [{ weight: '42.5', reps: '8' }] }));
  assert.deepEqual(missing, []);
  assert.deepEqual(fill, { s1Weight: '42.5', s1Reps: '8', s2Weight: '42.5', s2Reps: '8', s3Weight: '42.5', s3Reps: '8' });
  const sinHistorial = core.fillAsPlanned({ setCount: 2 }, plan());
  assert.deepEqual(sinHistorial.fill, { s1Weight: '40', s1Reps: '10', s2Weight: '40', s2Reps: '10' });
});

test('lo corregido a mano (y lo del alumno) no se toca: solo se llenan las casillas vacías', () => {
  const draft = { setCount: 3, s1Weight: '45', s1Reps: '6', s2Reps: '9' };
  const { fill, missing } = core.fillAsPlanned(draft, plan());
  assert.deepEqual(missing, []);
  assert.equal(fill.s1Weight, undefined);
  assert.equal(fill.s1Reps, undefined);
  assert.equal(fill.s2Reps, undefined);
  // La S2 sin peso toma el de la S1 de hoy (la serie anterior), no el objetivo.
  assert.equal(fill.s2Weight, '45');
  assert.equal(fill.s3Weight, '45');
  assert.equal(fill.s3Reps, '9');
});

test('sin nada que precargar dice qué series faltan y no inventa', () => {
  const { missing } = core.fillAsPlanned({ setCount: 2 }, plan({ targetWeight: undefined, repMin: undefined }));
  assert.deepEqual(missing, [1, 2]);
  // Peso 0 (sin carga) sí es un valor.
  const bodyweight = core.fillAsPlanned({ setCount: 1 }, plan({ targetWeight: 0 }));
  assert.deepEqual(bodyweight.missing, []);
  assert.equal(bodyweight.fill.s1Weight, '0');
});

test('por tiempo: con su tiempo y marcadas como hechas', () => {
  const { fill, missing } = core.fillAsPlanned({ setCount: 2, measure: 'time', s1Seconds: '35' }, plan({ timed: true, durationSeconds: 40 }));
  assert.deepEqual(missing, []);
  assert.deepEqual(fill, { s1Done: '1', s2Seconds: '35', s2Done: '1' });
  const sinTiempo = core.fillAsPlanned({ setCount: 1, measure: 'time' }, plan({ timed: true }));
  assert.deepEqual(sinTiempo.missing, [1]);
});

test('ghostFor es la misma regla del gris de la vista compacta', () => {
  assert.deepEqual(core.ghostFor({}, 1, plan({ lastSets: [{ weight: 30, reps: 12 }] })), { weight: '30', reps: '12' });
  assert.deepEqual(core.ghostFor({ s1Weight: '50', s1Reps: '5' }, 2, plan()), { weight: '50', reps: '5' });
  assert.deepEqual(core.ghostFor({}, 1, plan({ timed: true, durationSeconds: 45 })), { seconds: '45' });
});

test('Corregir: las casillas salen de lo guardado (aproximaciones, series, RIR de la última)', () => {
  const sets = [
    { setNumber: 1, weight: 20, reps: null, setType: 'A' },
    { setNumber: 2, weight: 40, reps: 10, setType: 'S', rir: null },
    { setNumber: 3, weight: 42.5, reps: 8, setType: 'S', rir: null },
    { setNumber: 4, weight: 42.5, reps: null, setType: 'S', rir: 2 }
  ];
  assert.deepEqual(core.draftFromSets(sets), {
    setCount: 3, warmups: '20 kg', s1Weight: '40', s1Reps: '10', s2Weight: '42.5', s2Reps: '8', s3Weight: '42.5', s3Reps: '', rir: '2'
  });
  assert.deepEqual(core.draftFromSets([{ setNumber: 1, weight: 0, seconds: 40, setType: 'S' }], { timed: true }),
    { setCount: 1, s1Seconds: '40', s1Done: '1', rir: '' });
});

test('Corregir sin cambios: no se escribe nada en student_sets y lo del alumno sigue suyo', () => {
  const saved = [
    { setNumber: 1, weight: 40, reps: 10, setType: 'S', rir: null, loggedBy: 'student', coachValidated: true },
    { setNumber: 2, weight: 40, reps: 10, setType: 'S', rir: null, loggedBy: 'coach', coachValidated: true }
  ];
  const draft = core.draftFromSets(saved);
  const confirmed = [1, 2].map((n) => ({ setNumber: n, weight: Number(draft[`s${n}Weight`]), reps: Number(draft[`s${n}Reps`]), setType: 'S', rir: null }));
  const result = coachSets.planConfirm({ previous: saved, confirmed, write: true, mark: true });
  assert.deepEqual(result.changes, []);
  assert.equal(result.sets[0].loggedBy, 'student');
  // Corregir solo la S2: se escribe solo esa.
  confirmed[1].reps = 8;
  const changed = coachSets.planConfirm({ previous: saved, confirmed, write: true, mark: true });
  assert.deepEqual(changed.changes.map((item) => item.setNumber), [2]);
  assert.equal(changed.sets[0].loggedBy, 'student');
});

test('el borrador del teléfono conserva la corrección abierta (correcting y correctFrom)', () => {
  const snapshot = drafts.buildSnapshot({
    ownerId: 'cuenta', today: '2026-11-30',
    ui: { sessionDate: '2026-11-30', selectedClientIds: ['a'], dayChoices: {}, drafts: { 'a::ej': { setCount: 1, s1Weight: '40', correcting: 'tx-exercise-12345678-1234-1234-1234-123456789012', correctFrom: '42.5', otro: 'x' } } }
  });
  assert.equal(snapshot.drafts['a::ej'].correcting, 'tx-exercise-12345678-1234-1234-1234-123456789012');
  assert.equal(snapshot.drafts['a::ej'].correctFrom, '42.5');
  assert.equal(snapshot.drafts['a::ej'].otro, undefined);
});

test('app.js: "✓ Como lo planeado" guarda por confirmGroupExercise (mismo camino que serie por serie)', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'app.js'), 'utf8');
  const quick = source.slice(source.indexOf('function quickConfirmGroupExercise'), source.indexOf('function getGroupQuickNextClient'));
  assert.match(quick, /confirmGroupExercise\(clientId, planExerciseId, \{ quick: true, render: false, noProgression: !handTyped && !hadRir \}\)/);
  assert.doesNotMatch(quick, /state\.trainingsV08\.sessions\.push|queueCoachSets/);
  assert.match(source, /const GROUP_UNDO_MS = 8000;/);
});
