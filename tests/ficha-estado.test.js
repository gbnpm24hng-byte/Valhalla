const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const app = read('assets/js/app.js');
const ficha = app.slice(app.indexOf('function renderClientFicha'), app.indexOf('function closeClientForm'));
const archived = ficha.slice(ficha.indexOf('if (archived) {'), ficha.indexOf('return `', ficha.indexOf('if (archived) {') + 20) + 1);
const archivedHtml = ficha.slice(ficha.indexOf('if (archived) {'), ficha.indexOf('</section>`;') + 12);

test('ficha inactiva: franja gris con Reactivar; sin publicar, invitar, mensaje, pago ni asistencia', () => {
  assert.match(ficha, /const archived = client\.client_status === 'inactive' \|\| client\.client_status === 'paused' \|\| client\.active === false/);
  assert.ok(archived.length > 0);
  assert.match(archivedHtml, /data-ficha-reactivate=/);
  assert.match(archivedHtml, /data-client-progress="\$\{id\}">Ver progreso/, 'Ver progreso habilitado');
  for (const hidden of ['renderStatus', 'renderSection', 'renderCoachMessageForm', 'data-coach-msg', 'renderClientPayLine', 'data-ficha-sheet', 'data-client-student-view', 'disabled', 'disponibles para alumnos activos']) {
    assert.ok(!archivedHtml.includes(hidden), `inactivo no muestra ${hidden}`);
  }
  assert.match(archivedHtml, /folds_/, 'conserva los plegables');
});

test('ficha activa: menú ⋯, una fila de 3 botones, mensaje plegado y franja Publicar solo con cambios', () => {
  const active = ficha.slice(ficha.indexOf('</section>`;') + 12);
  assert.match(active, /data-ficha-menu-toggle/);
  assert.match(active, /data-ficha-deactivate/);
  assert.match(active, /linked \? `<button class="client-account-danger"[^`]*data-invite-unlink/);
  assert.match(active, />Progreso<\/button>/);
  assert.match(active, />Vista alumno<\/button>/);
  assert.match(active, />Tarjeta del mes<\/button>/);
  assert.match(active, /msgOpen \? renderCoachMessageForm\(client\) : ''/);
  assert.match(active, /renderStatus\(client\.id, assignment, \{ hideWhenPublished: true \}\)/);
  assert.match(active, /renderPublishedLine\(client\.id, assignment\)/);
  assert.ok(!active.includes('client-ficha-pause-btn'), 'Pausar vive en el menú');
});

test('Desactivar pide confirmación y deja Inactivo; Reactivar vuelve a activo', () => {
  const handler = app.slice(app.indexOf("target.closest('[data-ficha-deactivate]')"), app.indexOf("target.closest('[data-coach-msg-toggle]')"));
  assert.match(handler, /window\.confirm\(/);
  assert.match(handler, /client_status: 'inactive'/);
  assert.match(handler, /client_status: 'active', active: true/);
});

test('publish.js: hideWhenPublished y la línea "Publicado hace…"', () => {
  const publish = read('assets/js/publish.js');
  assert.match(publish, /options\.hideWhenPublished && statusOf\(clientId, assignment\) === 'published'/);
  assert.match(publish, /window\.VALHALLA\.publish = \{ renderStatus, renderPublishedLine,/);
  assert.match(read('assets/js/invites.js'), /isLinked/);
});
