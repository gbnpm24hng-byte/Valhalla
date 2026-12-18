(function () {
  // v0.9.68 · "Nota del coach" de un ejercicio, para UN alumno. Nace del "Comentario" de Modo Grupo con
  // "Visible para el alumno" y queda hasta que el entrenador la borre (no depende de la sesión).
  // trainingsV08.coachNotes = [{ clientId, exerciseId, text, updatedAt }] (sube con trainingsV08; data.js
  // la conserva con keepUnknown). exerciseId = id del ejercicio en su programa (con sus cambios "de aquí
  // en adelante"). Se publica en student_programs.data: day.exercises[].coachNote (solo si hay texto
  // publicable: sin las frases "Interno: …", como las notas de técnica).
  const MAX_TEXT = 300;

  function list(value) {
    return Array.isArray(value) ? value : [];
  }

  function clean(value) {
    return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);
  }

  function valid(note) {
    return Boolean(note && typeof note === 'object' && typeof note.clientId === 'string' && note.clientId
      && typeof note.exerciseId === 'string' && note.exerciseId && clean(note.text));
  }

  function find(notes, clientId, exerciseId) {
    return list(notes).find((note) => valid(note) && note.clientId === clientId && note.exerciseId === exerciseId) || null;
  }

  // Lista nueva con la nota puesta (texto) o quitada (texto vacío). Nunca cambia la recibida.
  function withNote(notes, { clientId, exerciseId, text, now }) {
    const rest = list(notes).filter((note) => !(note && note.clientId === clientId && note.exerciseId === exerciseId));
    const value = clean(text);
    if (!clientId || !exerciseId || !value) {
      return rest;
    }
    return [...rest, { clientId, exerciseId, text: value, updatedAt: now || new Date().toISOString() }];
  }

  // { exerciseId: texto } de un alumno (lo que recibe publish-core).
  function mapFor(notes, clientId) {
    const out = {};
    list(notes).forEach((note) => {
      if (valid(note) && note.clientId === clientId) {
        out[note.exerciseId] = clean(note.text);
      }
    });
    return out;
  }

  // Al guardar el comentario del ejercicio en Modo Grupo: visible = la nota pasa a ser ese texto;
  // privado o borrado = se quita solo si la nota era ese mismo comentario (una nota anterior distinta queda).
  function afterComment(notes, { clientId, exerciseId, previousText, text, visible, now }) {
    if (visible && clean(text)) {
      return withNote(notes, { clientId, exerciseId, text, now });
    }
    const current = find(notes, clientId, exerciseId);
    if (current && clean(previousText) && clean(current.text) === clean(previousText)) {
      return withNote(notes, { clientId, exerciseId, text: '' });
    }
    return list(notes);
  }

  const api = { MAX_TEXT, find, withNote, mapFor, afterComment, clean };
  if (typeof window !== 'undefined') {
    window.VALHALLA = window.VALHALLA || {};
    window.VALHALLA.coachNoteCore = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})();
