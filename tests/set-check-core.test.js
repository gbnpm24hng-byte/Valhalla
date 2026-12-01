// v0.9.64: aviso de peso raro, "por lado" y doble progresión (set-check-core.js). Solo datos falsos.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

global.window = global;
require('../assets/js/decimal-core.js');
const core = require('../assets/js/set-check-core.js');

test('peso 3 veces mayor o menor que la última vez: pregunta con "Sí, 75" y "Era 7,5"', () => {
  const problem = core.check({ weight: '75', reps: '10' }, { weight: 7.5, reps: 10 });
  assert.deepEqual(problem, { field: 'weight', typed: 75, previous: 7.5, text: '¿75 kg? La última vez fueron 7,5 kg', yes: 'Sí, 75', alt: 'Era 7,5' });
  assert.equal(core.check({ weight: '7,5' }, { weight: 75 }).text, '¿7,5 kg? La última vez fueron 75 kg');
  assert.equal(core.check({ weight: '7.5' }, { weight: 75 }).typed, 7.5);
  // Justo bajo 3 veces: no pregunta.
  assert.equal(core.check({ weight: '119' }, { weight: 40 }), null);
  assert.equal(core.check({ weight: '120' }, { weight: 40 }).field, 'weight');
  assert.equal(core.check({ weight: '14' }, { weight: 40 }), null);
  assert.equal(core.check({ weight: '13' }, { weight: 40 }).field, 'weight');
});

test('reps sobre 40 o peso sobre 400 preguntan SIEMPRE; sin última vez lo demás no pregunta', () => {
  assert.equal(core.check({ weight: '40', reps: '120' }, { weight: 40, reps: 12 }).text, '¿120 reps? La última vez fueron 12');
  assert.equal(core.check({ weight: '40', reps: '40' }, { weight: 40, reps: 12 }), null);
  assert.equal(core.check({ weight: '420' }, { weight: 300 }).field, 'weight');
  // Sin última vez: 75 kg no pregunta; 750 kg y 120 reps sí (el otro botón, sin el último dígito).
  assert.equal(core.check({ weight: '75', reps: '10' }, null), null);
  assert.deepEqual(core.check({ weight: '750', reps: '10' }, null), { field: 'weight', typed: 750, previous: 75, text: '¿750 kg? Es más de 400 kg', yes: 'Sí, 750', alt: 'Era 75' });
  assert.deepEqual(core.check({ weight: '40', reps: '120' }, null), { field: 'reps', typed: 120, previous: 12, text: '¿120 reps? Es más de 40', yes: 'Sí, 120', alt: 'Era 12' });
  // Última vez sin ese dato (0 kg o sin reps): también los límites.
  assert.equal(core.check({ weight: '75' }, { weight: 0, reps: 10 }), null);
  assert.equal(core.check({ weight: '450' }, { weight: 0, reps: 10 }).text, '¿450 kg? Es más de 400 kg');
  assert.equal(core.check({ weight: '20', reps: '50' }, { weight: 20, reps: null }).text, '¿50 reps? Es más de 40');
  // Solo el campo pedido.
  assert.equal(core.check({ weight: '75', reps: '120' }, { weight: 7.5, reps: 12 }, { fields: ['reps'] }).field, 'reps');
});

test('la serie de referencia: la misma de la última vez o, si hubo menos, la última con datos', () => {
  const last = [{ weight: '40', reps: '12' }, { weight: '42.5', reps: '10' }];
  assert.deepEqual(core.referenceFor(last, 2), last[1]);
  assert.deepEqual(core.referenceFor(last, 3), last[1]);
  assert.equal(core.referenceFor([], 1), null);
});

test('por lado: "10-12 por lado" solo con perSide true', () => {
  assert.equal(core.sideText('10-12', { perSide: true }), '10-12 por lado');
  assert.equal(core.sideText('10-12', {}), '10-12');
  assert.equal(core.sideText('10-12 por lado', { perSide: true }), '10-12 por lado');
});

test('doble progresión: 3 × 12 en 10-12 = Subir con motivo; 12, 12, 11 no; rango 1-15 no aplica', () => {
  assert.deepEqual(core.suggest({ rir: 2, reps: [12, 12, 12], repMin: 10, repMax: 12 }), { decision: 'up', reason: 'Subir: llegó a 12 en todas' });
  assert.deepEqual(core.suggest({ rir: 2, reps: ['12', '12', '11'], repMin: 10, repMax: 12 }), { decision: 'keep', reason: '' });
  assert.deepEqual(core.suggest({ rir: 2, reps: [15, 15, 15], repMin: 1, repMax: 15 }), { decision: 'keep', reason: '' });
  assert.deepEqual(core.suggest({ rir: 3, reps: [10, 10], repMin: 10, repMax: 12 }), { decision: 'up', reason: '' });
  assert.deepEqual(core.suggest({ rir: '', reps: [], repMin: 10, repMax: 12 }), { decision: '', reason: '' });
  // Sin repMax real (igual al mínimo) o una serie sin reps: no aplica.
  assert.equal(core.topOfRange({ reps: [10, 10], repMin: 10, repMax: 10 }), '');
  assert.equal(core.topOfRange({ reps: [12, null], repMin: 10, repMax: 12 }), '');
});

test('app.js: "Como lo planeado" sin RIR ni nada escrito a mano no aplica la doble progresión', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'app.js'), 'utf8');
  assert.match(source, /noProgression: !handTyped && !hadRir/);
  assert.match(source, /decision = \(options\.noProgression \? '' : getGroupSuggestedDecision\(draft\.rir, planExercise, draft\)\) \|\| 'keep';/);
});

test('ask sin pantalla responde "sí" (no bloquea en Node)', async () => {
  assert.equal(await core.ask({ text: 'x', yes: 'Sí', alt: 'Era' }, { doc: null }), 'yes');
});

test('publicado: perSide solo si está marcado; la galería lo conserva; index carga el núcleo antes de app.js', () => {
  require('../assets/js/publish-core.js');
  const source = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'publish-core.js'), 'utf8');
  assert.match(source, /if \(exercise\?\.perSide === true\) \{\s*picked\.perSide = true;/);
  require('../assets/js/data.js');
  const data = globalThis.VALHALLA.data;
  assert.equal(data.normalizeLibraryExercise({ id: 'l1', name: 'Estocada falsa', perSide: true }).perSide, true);
  assert.equal('perSide' in data.normalizeLibraryExercise({ id: 'l2', name: 'Sentadilla falsa' }), false);
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(html.indexOf('set-check-core.js') > html.indexOf('decimal-core.js'));
  assert.ok(html.indexOf('set-check-core.js') < html.indexOf('student-view.js'));
  assert.ok(html.indexOf('set-check-core.js') < html.indexOf('/app.js'));
});
