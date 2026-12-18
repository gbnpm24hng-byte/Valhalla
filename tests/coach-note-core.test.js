const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

global.window = global;
require('../assets/js/coach-note-core.js');
require('../assets/js/publish-core.js');

const notes = globalThis.VALHALLA.coachNoteCore;
const publish = globalThis.VALHALLA.publishCore;
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const NOW = '2026-12-18T12:00:00.000Z';

// Datos falsos.
const assignment = {
  id: 'asig-1', clientId: 'cli-a', programName: 'Programa falso',
  days: [{ id: 'd1', name: 'Lunes', exercises: [
    { id: 'ej-sent', exerciseName: 'Sentadilla falsa', sets: 3, repMin: 8, repMax: 10 },
    { id: 'ej-remo', exerciseName: 'Remo falso', sets: 3, repMin: 8, repMax: 10 }
  ] }]
};

test('poner, cambiar y quitar la nota de un alumno en un ejercicio (sin tocar las otras)', () => {
  let list = notes.withNote([], { clientId: 'cli-a', exerciseId: 'ej-sent', text: '  Baja   lento  ', now: NOW });
  assert.deepEqual(list, [{ clientId: 'cli-a', exerciseId: 'ej-sent', text: 'Baja lento', updatedAt: NOW }]);
  list = notes.withNote(list, { clientId: 'cli-b', exerciseId: 'ej-sent', text: 'Otra', now: NOW });
  list = notes.withNote(list, { clientId: 'cli-a', exerciseId: 'ej-sent', text: 'Rodillas afuera', now: NOW });
  assert.deepEqual(notes.mapFor(list, 'cli-a'), { 'ej-sent': 'Rodillas afuera' });
  assert.deepEqual(notes.mapFor(list, 'cli-b'), { 'ej-sent': 'Otra' });
  list = notes.withNote(list, { clientId: 'cli-a', exerciseId: 'ej-sent', text: '' });
  assert.deepEqual(notes.mapFor(list, 'cli-a'), {});
  assert.equal(list.length, 1);
  assert.equal(notes.withNote([], { clientId: 'cli-a', exerciseId: 'ej', text: 'x'.repeat(400) })[0].text.length, 300);
  assert.deepEqual(notes.mapFor('basura', 'cli-a'), {});
  assert.deepEqual(notes.mapFor([null, { clientId: 'cli-a' }, { clientId: 'cli-a', exerciseId: 'e', text: '  ' }], 'cli-a'), {});
});

test('comentario de Modo Grupo: visible = nota; privado o borrado quita la nota solo si era ese texto', () => {
  const base = { clientId: 'cli-a', exerciseId: 'ej-sent', now: NOW };
  let list = notes.afterComment([], { ...base, previousText: '', text: 'Baja lento', visible: true });
  assert.equal(notes.find(list, 'cli-a', 'ej-sent').text, 'Baja lento');
  assert.deepEqual(notes.afterComment(list, { ...base, previousText: '', text: 'Privado de hoy', visible: false }), list, 'un comentario privado de otro día no borra la nota');
  assert.deepEqual(notes.afterComment(list, { ...base, previousText: 'Baja lento', text: 'Baja lento', visible: false }), [], 'desmarcar "Visible" la quita');
  assert.deepEqual(notes.afterComment(list, { ...base, previousText: 'Baja lento', text: '', visible: false }), [], 'Borrar la quita');
  assert.deepEqual(notes.afterComment(list, { ...base, previousText: 'Otro texto', text: '', visible: false }), list, 'borrar otro comentario no la quita');
});

test('publicación: coachNote en el ejercicio solo con texto publicable; sin notas, igual que antes', () => {
  const plain = publish.buildPublication(assignment, [], [], {});
  const withEmpty = publish.buildPublication(assignment, [], [], { coachNotes: {} });
  assert.deepEqual(withEmpty.program, plain.program, 'sin notas el programa (y su huella) no cambia');
  const pub = publish.buildPublication(assignment, [], [], { coachNotes: { 'ej-sent': 'Baja lento. Interno: ojo rodilla.', 'ej-remo': 'Interno: solo para mí', 'no-existe': 'x' } });
  const [sent, remo] = pub.program.days[0].exercises;
  assert.equal(sent.coachNote, 'Baja lento.');
  assert.equal('coachNote' in remo, false, 'una nota solo interna no se publica');
  assert.deepEqual(publish.findForbiddenKeys(pub), []);
  assert.equal(JSON.stringify(pub).includes('no-existe'), false);
});

test('app.js, publish.js y la vista del alumno usan la nota; el script carga antes de publish.js y app.js', () => {
  const app = read('assets/js/app.js');
  assert.match(app, /coachNoteApi\.afterComment\(state\.trainingsV08\.coachNotes/);
  assert.match(app, /data-group-note-remove/);
  assert.match(app, /Visible para el alumno \(Nota del coach\)/);
  assert.match(app, /visible: current \? Boolean\(current\.visibleToStudent\) : true/, 'la casilla viene marcada en un comentario nuevo');
  assert.match(app, /esta nota no le llega \(cambio solo hoy\)/);
  assert.match(read('assets/js/publish.js'), /coachNoteCore\.mapFor\(v08\.coachNotes, clientId\)/);
  const sv = read('assets/js/student-view.js');
  assert.match(sv, /Nota del coach:<\/strong>/);
  assert.equal((sv.match(/\$\{coachNoteHtml\(exercise/g) || []).length, 2, 'pantalla del ejercicio y lista del programa');
  const html = read('index.html');
  const at = html.indexOf('coach-note-core.js');
  assert.ok(at > 0 && at < html.indexOf('assets/js/publish.js') && at < html.indexOf('assets/js/app.js'));
  assert.ok(read('service-worker.js').includes('coach-note-core.js'));
});
