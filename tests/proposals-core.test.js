const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

global.window = global;
require('../assets/js/muscle-map-core.js');
require('../assets/js/proposals-core.js');
require('../assets/js/data.js');
require('../assets/js/student-import-core.js');

const core = globalThis.VALHALLA.proposalsCore;
const importer = globalThis.VALHALLA.studentImportCore;
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

// Datos falsos.
const COACH = 'coach-falso';
const ALUMNO = 'alumno-falso';
const library = [
  { id: 'lib-sent', name: 'Sentadilla falsa', primaryMuscle: 'quadriceps', secondaryMuscles: ['glutes', 'adductors'] },
  { id: 'lib-hack', name: 'Hack falso', primaryMuscle: 'quadriceps', secondaryMuscles: [] },
  { id: 'lib-hip', name: 'Hip thrust falso', primaryMuscle: 'glutes', secondaryMuscles: ['hamstrings'] },
  { id: 'lib-curl', name: 'Curl falso', primaryMuscle: 'biceps', secondaryMuscles: [] },
  { id: 'lib-press', name: 'Press falso', primaryMuscle: 'chest', secondaryMuscles: ['triceps', 'front_delts'] }
];

function baseState() {
  return {
    clients: [{ id: 'cli-1', full_name: 'Alumno Falso' }],
    exerciseLibrary: JSON.parse(JSON.stringify(library)),
    trainingsV08: {
      plans: [], programs: [], sessions: [], clientOverrides: [],
      assignments: [{ id: 'asig-1', programId: 'prog-1', clientId: 'cli-1', days: [{ id: 'dia-1', name: 'Lunes falso', exercises: [
        { id: 'ej-sent', libraryExerciseId: 'lib-sent', exerciseName: 'Sentadilla falsa', sets: 3, repMin: 8, repMax: 10, targetWeight: 40 },
        { id: 'ej-press', libraryExerciseId: 'lib-press', exerciseName: 'Press falso', sets: 2, repMin: 8, repMax: 10, targetWeight: 30 }
      ] }] }]
    }
  };
}

let counter = 0;
const createId = (prefix) => `${prefix}-${++counter}`;
const row = (exerciseId, n, weight, reps, extra = {}) => ({
  id: `fila-${exerciseId}-${n}-${extra.session_date || '2026-12-14'}`, owner_id: COACH, client_id: 'cli-1', auth_user_id: ALUMNO,
  assignment_id: 'asig-1', session_date: '2026-12-14', day_id: 'dia-1', exercise_id: exerciseId,
  set_type: 'S', set_number: n, weight, reps, rir: null, completed: true, ...extra
});
const merge = (state, rows) => importer.mergeStudentSets(state, rows, { coachId: COACH, createId, now: new Date('2026-12-15T10:00:00Z') });

test('zona: el principal del nuevo cae en el principal o en un secundario del reemplazado', () => {
  const sent = { libraryExerciseId: 'lib-sent', exerciseName: 'Sentadilla falsa' };
  assert.deepEqual(core.zonesOfExercise(sent, library), ['cuadriceps', 'gluteoMayor', 'aductores']);
  assert.equal(core.sameZone(library[1], sent, library), true, 'cuádriceps = principal');
  assert.equal(core.sameZone(library[2], sent, library), true, 'glúteo = secundario del reemplazado');
  assert.equal(core.sameZone(library[3], sent, library), false, 'bíceps: otra zona');
  assert.equal(core.sameZone({ muscle: 'quadriceps' }, sent, library), true, 'lo publicado trae "muscle"');
  assert.equal(core.sameZone({ primaryMuscle: 'chest' }, { libraryExerciseId: 'lib-press' }, library), true, 'pecho es una sola zona');
  assert.equal(core.sameZone({ primaryMuscle: '' }, sent, library), false, 'sin músculo no hay zona');
});

test('serie extra: solo S de sets+1 a sets+2', () => {
  const ex = { sets: 3 };
  assert.equal(core.isExtraSet(ex, 'S', 3), false);
  assert.equal(core.isExtraSet(ex, 'S', 4), true);
  assert.equal(core.isExtraSet(ex, 'S', 5), true);
  assert.equal(core.isExtraSet(ex, 'S', 6), false);
  assert.equal(core.isExtraSet(ex, 'A', 4), false);
  assert.equal(core.isExtraSet({}, 'S', 4), false, 'sin series planeadas no hay extra');
});

test('Traer registros: serie extra entra como hecha con extra: true y es propuesta', () => {
  const state = baseState();
  const summary = merge(state, [row('ej-sent', 1, 40, 10), row('ej-sent', 2, 40, 10), row('ej-sent', 3, 40, 9), row('ej-sent', 4, 40, 8), row('ej-sent', 5, 35, 10)]);
  assert.equal(summary.added, 5);
  assert.equal(summary.proposalSets, 2);
  const sets = state.trainingsV08.sessions[0].exercises[0].sets;
  assert.deepEqual(sets.map((entry) => Boolean(entry.extra)), [false, false, false, true, true]);
  assert.equal(state.trainingsV08.sessions[0].exercises[0].plannedSets, 3, 'el plan no cambia');
  const [proposal] = core.detect(state, 'cli-1');
  assert.equal(proposal.kind, 'extra');
  assert.equal(proposal.extraSets, 2);
  assert.equal(proposal.key, 'extra|cli-1|2026-12-14|dia-1|ej-sent');
  assert.equal(core.describe(proposal), 'Sentadilla falsa: +2 series (40 kg × 8, 35 kg × 10)');
  assert.equal(core.approveText(proposal), 'De aquí en adelante Sentadilla falsa con 5 series.');
  // Traer dos veces no duplica ni cambia la propuesta.
  const again = merge(state, [row('ej-sent', 4, 40, 8)]);
  assert.equal(again.added, 0);
  assert.equal(core.detect(state, 'cli-1').length, 1);
});

test('Traer registros: swap_for de la misma zona entra como ejercicio de la sesión; de otra zona se ignora', () => {
  const state = baseState();
  const summary = merge(state, [
    row('lib-hip', 1, 60, 10, { swap_for: 'ej-sent' }),
    row('lib-hip', 2, 70, 10, { swap_for: 'ej-sent' }),
    row('lib-curl', 1, 10, 12, { swap_for: 'ej-sent' }), // otra zona
    row('lib-hack', 6, 50, 10, { swap_for: 'ej-sent' }), // más de sets + 2
    row('lib-hack', 1, 50, 10, { swap_for: 'no-existe' }), // no es del día
    row('lib-nada', 1, 50, 10, { swap_for: 'ej-sent' }), // no está en la galería
    row('lib-hack', 1, 50, 10, { swap_for: 'ej-sent', set_type: 'A' }), // aproximación
    row('lib-hack', 1, 50, 10, { swap_for: 'ej-sent', day_id: 'libre' }) // libre
  ]);
  assert.equal(summary.added, 2);
  assert.equal(summary.ignored, 6);
  assert.equal(summary.proposalSets, 2);
  const exercise = state.trainingsV08.sessions[0].exercises[0];
  assert.equal(exercise.programExerciseId, 'lib-hip');
  assert.equal(exercise.libraryExerciseId, 'lib-hip', '"Última vez" y récords van por la galería');
  assert.equal(exercise.exerciseName, 'Hip thrust falso');
  assert.equal(exercise.swapFor, 'ej-sent');
  assert.equal(exercise.replacedExerciseName, 'Sentadilla falsa');
  assert.equal(exercise.plannedSets, 3, 'las series del reemplazado');
  assert.equal(exercise.targetWeight, 0);
  assert.equal(exercise.sets.some((entry) => entry.extra), false);
  const [proposal] = core.detect(state, 'cli-1');
  assert.equal(proposal.kind, 'swap');
  assert.equal(proposal.exerciseId, 'ej-sent');
  assert.equal(proposal.weight, 70);
  assert.equal(core.describe(proposal), 'Cambió Sentadilla falsa por Hip thrust falso (2 series · hasta 70 kg)');
  assert.equal(core.approveText(proposal), 'De aquí en adelante hará Hip thrust falso en vez de Sentadilla falsa.');
});

test('sin proposals-core (o filas de antes) todo sigue como antes', () => {
  const state = baseState();
  merge(state, [row('ej-sent', 1, 40, 10)]);
  assert.equal(core.detect(state, 'cli-1').length, 0);
  assert.equal('extra' in state.trainingsV08.sessions[0].exercises[0].sets[0], false);
});

test('decisiones: aprobar o rechazar saca de pendientes; más de 10 pendientes vencen las más viejas', () => {
  const state = baseState();
  const rows = [];
  for (let day = 1; day <= 12; day += 1) {
    rows.push(row('ej-sent', 4, 40, 8, { session_date: `2026-11-${String(day).padStart(2, '0')}` }));
  }
  merge(state, rows);
  const all = core.detect(state, 'cli-1');
  assert.equal(all.length, 12);
  assert.equal(all[0].date, '2026-11-12', 'las nuevas primero');
  let info = core.view(state, 'cli-1');
  assert.equal(info.pending.length, 10);
  assert.equal(info.expired, 2);
  assert.deepEqual(info.pending.map((item) => item.date).slice(-1), ['2026-11-03']);
  const decisions = core.withExpired(state.trainingsV08.studentProposals, all, '2026-12-15T10:00:00Z');
  assert.deepEqual(decisions.map((item) => [item.key.split('|')[2], item.status]), [['2026-11-02', 'expired'], ['2026-11-01', 'expired']]);
  assert.equal(core.withExpired(decisions, all).length, 2, 'guardar dos veces no duplica');
  state.trainingsV08.studentProposals = core.decide(decisions, { key: all[0].key, clientId: 'cli-1', status: 'approved', overrideId: 'ov-1', now: 'x' });
  state.trainingsV08.studentProposals = core.decide(state.trainingsV08.studentProposals, { key: all[1].key, clientId: 'cli-1', status: 'rejected', now: 'x' });
  info = core.view(state, 'cli-1');
  assert.equal(info.pending.length, 8);
  assert.equal(info.approved, 1);
  assert.equal(info.rejected, 1);
  assert.equal(info.expired, 2, 'una vencida no vuelve a pendiente al decidir otras');
  state.trainingsV08.studentProposals = core.decide(state.trainingsV08.studentProposals, { key: all[2].key, clientId: 'cli-1', status: 'dismissed', now: 'x' });
  info = core.view(state, 'cli-1');
  assert.equal(info.pending.length, 7);
  assert.equal(info.dismissed, 1, 'descartada sola al aprobar otra');
  assert.deepEqual(core.decide([], { key: 'k', clientId: 'c', status: 'otro' }), []);
});

test('app.js: lee swap_for con respaldo, doble progresión con las series del programa y tarjeta de la ficha', () => {
  const app = read('assets/js/app.js');
  assert.match(app, /\$\{STUDENT_SETS_COLUMNS\}, swap_for/);
  assert.match(app, /isMissingSwapColumn\(result\.error\)/);
  assert.match(app, /allReps\.slice\(0, planned\)/);
  assert.match(app, /\$\{renderClientProposals\(client\)\}/);
  assert.match(app, /data-proposal-approve/);
  assert.match(app, /scope: 'forward'/);
  assert.match(app, /applyProposalExpiry\(\)/);
  assert.match(app, /status: 'dismissed'/, 'al aprobar, las del mismo ejercicio que ya no aplican se descartan solas');
  assert.match(app, /Y \$\{stale\.length\} más/);
  const html = read('index.html');
  const at = html.indexOf('proposals-core.js');
  assert.ok(at > html.indexOf('muscle-map-core.js') && at < html.indexOf('student-import-core.js') && at < html.indexOf('assets/js/app.js'));
  assert.ok(read('service-worker.js').includes('proposals-core.js'));
});

test('b6_propuestas.sql: solo agrega (columna, funciones, políticas) y tiene su deshacer y su prueba', () => {
  const sql = read('supabase/b6_propuestas.sql');
  assert.match(sql, /add column if not exists swap_for text/i);
  assert.match(sql, /create or replace function public\.b6_extra_set_ok/i);
  assert.match(sql, /create or replace function public\.b6_swap_set_ok/i);
  assert.doesNotMatch(sql, /drop table|truncate|delete from/i);
  assert.doesNotMatch(sql, /create or replace function public\.b3_set_fits_program|create or replace function public\.b5_free_set_ok/i, 'no toca las de B3 ni B5');
  assert.match(read('supabase/b6_propuestas_deshacer.sql'), /drop column if exists swap_for/i);
  const prueba = read('supabase/b6_prueba_propuestas.sql');
  assert.match(prueba, /raise exception using errcode = 'B6RBK'/, 'todo se deshace');
  assert.equal((prueba.match(/jsonb_build_object\('n', [1-9]\d*,/g) || []).length, 27, '27 pruebas');
  assert.doesNotMatch(prueba, /@(?!example\.invalid)[a-z0-9-]+\.[a-z]/i, 'solo correos falsos');
});
