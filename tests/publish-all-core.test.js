const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

global.window = global;
require('../assets/js/publish-all-core.js');

const core = globalThis.VALHALLA.publishAllCore;
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

// Datos falsos.
const item = (id, extra = {}) => ({ client: { id }, assignment: { id: `asig-${id}` }, linked: true, status: 'pending', ...extra });

test('a quién: con cuenta vinculada, programa y algo sin publicar (cambios o nunca publicado)', () => {
  const picked = core.pick([
    item('a'),
    item('b', { status: 'never' }),
    item('c', { status: 'published' }),
    item('d', { linked: false }),
    item('e', { assignment: null }),
    item('f', { status: 'unknown' }),
    null
  ]);
  assert.deepEqual(picked.map((entry) => entry.client.id), ['a', 'b']);
  assert.deepEqual(core.pick(undefined), []);
});

test('disponible: sin conexión, sin sesión, consultando o publicando = desactivado con explicación', () => {
  assert.deepEqual(core.availability({}), { ok: true, reason: '' });
  assert.match(core.availability({ online: false }).reason, /^Sin conexión/);
  assert.match(core.availability({ session: false }).reason, /inicia sesión con conexión/);
  assert.match(core.availability({ known: false }).reason, /Consultando/);
  assert.match(core.availability({ known: false, loadError: 'sin conexión' }).reason, /No se pudo consultar lo publicado \(sin conexión\)/);
  assert.equal(core.availability({ busy: true }).ok, false);
});

test('textos: aviso, avance y resultado', () => {
  assert.equal(core.noticeText(1), '1 alumno con cambios sin publicar');
  assert.equal(core.noticeText(5), '5 alumnos con cambios sin publicar');
  assert.equal(core.progressText(3, 5), 'Publicando 3 de 5…');
  assert.equal(core.resultText(5, 0), 'Listo: 5 publicados');
  assert.equal(core.resultText(1, 0), 'Listo: 1 publicado');
  assert.equal(core.resultText(4, 1), '4 publicados, 1 falló');
  assert.equal(core.resultText(3, 2), '3 publicados, 2 fallaron');
});

test('publica uno por uno, informa el avance y junta las fallas con su motivo', async () => {
  const order = [];
  const progress = [];
  const targets = ['a', 'b', 'c'].map((id) => ({ clientId: id, name: `Alumno ${id}` }));
  const outcome = await core.run(targets, async (target) => {
    order.push(`inicio ${target.clientId}`);
    await new Promise((resolve) => setTimeout(resolve, 5));
    order.push(`fin ${target.clientId}`);
    return target.clientId === 'b' ? { ok: false, message: 'El servidor no respondió. No se publicó; inténtalo de nuevo.' } : { ok: true };
  }, (index, total) => progress.push(`${index}/${total}`));
  assert.deepEqual(order, ['inicio a', 'fin a', 'inicio b', 'fin b', 'inicio c', 'fin c'], 'nunca dos a la vez');
  assert.deepEqual(progress, ['1/3', '2/3', '3/3']);
  assert.deepEqual(outcome.ok.map((target) => target.clientId), ['a', 'c']);
  assert.deepEqual(outcome.failed, [{ clientId: 'b', name: 'Alumno b', reason: 'sin conexión' }]);
  assert.equal(outcome.locked, false);
});

test('versión nueva de la app: se detiene y los que faltan quedan como fallidos; un error no corta', async () => {
  const targets = ['a', 'b', 'c'].map((id) => ({ clientId: id, name: id }));
  const locked = await core.run(targets, async (target) => (target.clientId === 'a' ? { ok: false, locked: true, message: 'x' } : { ok: true }));
  assert.equal(locked.ok.length, 0);
  assert.deepEqual(locked.failed.map((entry) => entry.clientId), ['a', 'b', 'c']);
  assert.equal(locked.locked, true);
  const thrown = await core.run(targets, async (target) => { if (target.clientId === 'a') throw new Error('x'); return { ok: true }; });
  assert.deepEqual(thrown.failed.map((entry) => entry.reason), ['rechazado']);
  assert.equal(thrown.ok.length, 2);
});

test('app.js: misma publicación de la ficha, solo con el botón; Hoy y Programas; "Traer registros" reintenta', () => {
  const app = read('assets/js/app.js');
  assert.match(app, /return assignment \? publishApi\.publish\(target\.clientId, assignment\.id\)/, 'publish.js publish, como la ficha');
  assert.equal((app.match(/runPublishAll\(/g) || []).length, 3, 'definición + botón + Reintentar: nada lo llama solo');
  assert.match(app, /publishAllApi\.pick\(getClassClients\(getTodayLocalDate\(\)\)/, 'activos y sin pausa hoy');
  assert.match(app, /linked: Boolean\(invitesApi\?\.isLinked\?\.\(client\.id\)\)/);
  assert.match(app, /\[\['todayPublishAll', 'today'\], \['prPublishAll', 'programs'\]\]/);
  // Reintento: un intento que no leyó no cuenta para el minuto.
  assert.match(app, /if \(!cloudReady\(\) \|\| studentImportUi\.running\) \{\s*studentImportUi\.lastAutoAt = 0;\s*scheduleAutoImportRetry\(\);/);
  assert.match(app, /if \(status === 'ok'\) \{[\s\S]*?\}\s*studentImportUi\.lastAutoAt = 0;\s*scheduleAutoImportRetry\(\);/);
  const html = read('index.html');
  assert.match(html, /<div id="todayPublishAll" class="hidden"><\/div>/);
  assert.match(html, /<div id="prPublishAll" class="hidden"><\/div>\s*<div class="pr-search-row">/);
  assert.match(html, /publish-all-core\.js\?v=/);
  assert.match(read('service-worker.js'), /publish-all-core\.js\?v=/);
});
