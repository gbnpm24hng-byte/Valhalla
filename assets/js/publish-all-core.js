(function () {
  // v0.9.71 · "Publicar a todos" (Hoy y Programas). Puro: sin red ni pantalla; lo usa app.js.
  //
  // Publica con la MISMA función que "Publicar al alumno" de la ficha (publish.js publish): aquí solo
  // se elige a quién, se publica uno por uno y se arman los textos. Nunca publica solo: lo dispara el
  // entrenador con el botón.
  //
  // A quién: alumnos activos y sin pausa hoy (app.js getClassClients), con cuenta de la app vinculada
  // (invites.isLinked), con programa asignado y con algo sin publicar: estado 'pending' (cambios sin
  // publicar) o 'never' (aún no publicado), la misma regla del pie de Programas (publish.statusOf).

  const PENDING = new Set(['pending', 'never']);

  function plural(count, singular, pluralForm) {
    return `${count} ${count === 1 ? singular : pluralForm}`;
  }

  // items: [{ client, assignment, linked, status }] -> los que se publicarían, en el mismo orden.
  function pick(items) {
    return (Array.isArray(items) ? items : []).filter((item) => item && item.client && item.client.id
      && item.assignment && item.assignment.id && item.linked === true && PENDING.has(item.status));
  }

  // ¿Se puede publicar? { ok, reason }. online = navigator.onLine; session = hay publicación en la nube
  // (publish.js cargado con sesión de entrenador); known = se pudo consultar lo publicado; busy = ya se
  // está publicando (aquí o en la ficha).
  function availability({ online = true, session = true, known = true, loadError = '', busy = false } = {}) {
    if (!online) return { ok: false, reason: 'Sin conexión: se activa al volver la conexión.' };
    if (!session) return { ok: false, reason: 'Para publicar, inicia sesión con conexión.' };
    if (!known) return { ok: false, reason: loadError ? `No se pudo consultar lo publicado (${loadError}).` : 'Consultando lo publicado…' };
    if (busy) return { ok: false, reason: 'Publicando…' };
    return { ok: true, reason: '' };
  }

  function noticeText(count) {
    return `${plural(count, 'alumno', 'alumnos')} con cambios sin publicar`;
  }

  // "Publicando 3 de 5…" (index = el que se está publicando, desde 1).
  function progressText(index, total) {
    return `Publicando ${index} de ${total}…`;
  }

  // "Listo: 5 publicados" · "4 publicados, 1 falló" (el botón "Ver" va aparte).
  function resultText(okCount, failedCount) {
    if (!failedCount) return `Listo: ${plural(okCount, 'publicado', 'publicados')}`;
    return `${plural(okCount, 'publicado', 'publicados')}, ${failedCount} ${failedCount === 1 ? 'falló' : 'fallaron'}`;
  }

  // Motivo corto de una falla (los mensajes completos son los de publish.js).
  function failReason(result) {
    const message = String(result?.message || '');
    if (result?.locked) return 'versión nueva de la app';
    if (/no respondió|conexión/i.test(message)) return 'sin conexión';
    if (/permiso/i.test(message)) return 'sin permiso';
    if (/no permitidos/i.test(message)) return 'datos no permitidos';
    if (/No se encontró/i.test(message)) return 'sin programa';
    return 'rechazado';
  }

  // Publica uno por uno. targets: [{ clientId, name }]. publishOne(target) -> { ok, locked?, message? }
  // (app.js vuelve a leer la asignación y llama a publish.publish). onProgress(index, total) antes de
  // cada uno. Con "versión nueva de la app" se detiene: los que faltan quedan como fallidos.
  async function run(targets, publishOne, onProgress) {
    const list = Array.isArray(targets) ? targets : [];
    const ok = [];
    const failed = [];
    for (let index = 0; index < list.length; index += 1) {
      const target = list[index];
      if (typeof onProgress === 'function') onProgress(index + 1, list.length);
      let result;
      try {
        result = await publishOne(target);
      } catch (error) {
        result = { ok: false, message: 'No se pudo publicar. Inténtalo de nuevo.' };
      }
      if (result && result.ok) {
        ok.push(target);
        continue;
      }
      failed.push({ ...target, reason: failReason(result) });
      if (result && result.locked) {
        list.slice(index + 1).forEach((rest) => failed.push({ ...rest, reason: 'versión nueva de la app' }));
        break;
      }
    }
    return { ok, failed, locked: failed.some((item) => item.reason === 'versión nueva de la app') };
  }

  window.VALHALLA = window.VALHALLA || {};
  window.VALHALLA.publishAllCore = { pick, availability, noticeText, progressText, resultText, failReason, run };
})();
