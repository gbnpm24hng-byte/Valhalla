(function () {
  // v0.9.69 · Propuestas del alumno (B6, pasos 1-3: lado del entrenador). Solo lógica, sin pantalla.
  //
  // El alumno que "puede anotar sus series" propone en su sesión (lo escribe en student_sets):
  //   * extra: hasta 2 series S más que las del programa (set_number = sets+1 o sets+2).
  //   * swap:  cambiar un ejercicio del día por uno de la galería de la misma zona
  //            (exercise_id = id de la galería, swap_for = id del ejercicio del programa).
  // "Traer registros" (student-import-core.js) las junta en la sesión de ese día como hechas:
  //   * serie extra   → la serie lleva extra: true.
  //   * cambio        → el ejercicio de la sesión lleva swapFor (id del reemplazado) y replacedExerciseName.
  // Aquí se detectan desde las sesiones y se cruzan con las decisiones del entrenador:
  //   trainingsV08.studentProposals = [{ key, clientId, status, decidedAt, overrideId? }]
  //   status: 'approved' (se aplicó "de aquí en adelante"), 'rejected' (queda solo el registro del día)
  //   o 'expired' (más de MAX_PENDING pendientes: las más viejas vencen)
  //   o 'dismissed' (al aprobar otra del mismo ejercicio, las que quedaron sin aplicar se descartan solas).
  // Sube con trainingsV08 (keepUnknown la conserva). Nunca se publica.

  const MAX_EXTRA = 2;
  const MAX_PENDING = 10;
  const MAX_SETS = 10;
  const STATUSES = ['approved', 'rejected', 'expired', 'dismissed'];
  const FREE_DAY_ID = 'libre';

  function list(value) {
    return Array.isArray(value) ? value : [];
  }

  function muscleMap() {
    return (typeof window !== 'undefined' && window.VALHALLA && window.VALHALLA.muscleMap) || null;
  }

  function fold(value) {
    return String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  }

  // ---- Zona ----
  // Músculo de la galería → zona de la figura (muscle-map-core). El pecho es una sola zona ('pecho'):
  // superior e inferior se deciden por el nombre y aquí no hace falta separarlos.
  function zoneOf(muscle) {
    const key = String(muscle || '');
    if (key === 'chest') return 'pecho';
    const map = muscleMap();
    return (map && map.MUSCLE_ZONE[key]) || '';
  }

  // Ejercicio de la galería de este ejercicio (por id enlazado; si no, por nombre).
  function libraryItemFor(exercise, library) {
    const items = list(library).filter(Boolean);
    const id = String(exercise?.libraryExerciseId || '');
    const name = fold(exercise?.exerciseName || exercise?.name);
    return (id && items.find((item) => item.id === id))
      || (name && items.find((item) => fold(item.name) === name || fold(item.normalizedName) === name))
      || null;
  }

  // Zonas del ejercicio reemplazado: la del principal y las de los secundarios.
  function zonesOfExercise(exercise, library) {
    const item = libraryItemFor(exercise, library) || exercise || {};
    const muscles = [item.primaryMuscle, ...list(item.secondaryMuscles)];
    return [...new Set(muscles.map(zoneOf).filter(Boolean))];
  }

  // Misma zona: el músculo principal del nuevo cae en la zona del principal O de un secundario del reemplazado.
  function sameZone(newItem, replaced, library) {
    const zone = zoneOf(newItem?.primaryMuscle ?? newItem?.muscle);
    return Boolean(zone) && zonesOfExercise(replaced, library).includes(zone);
  }

  // ---- Lo que acepta "Traer registros" (el mismo límite que pondrá b6_propuestas.sql) ----
  function plannedSetsOf(exercise) {
    // En la sesión, sets es la lista de series hechas: lo planeado está en plannedSets.
    const value = Number(Array.isArray(exercise?.sets) ? exercise?.plannedSets : (exercise?.sets ?? exercise?.plannedSets));
    return Number.isInteger(value) && value >= 1 ? value : 0;
  }

  // Serie extra: S de número sets+1 a sets+MAX_EXTRA.
  function isExtraSet(exercise, setType, setNumber) {
    const planned = plannedSetsOf(exercise);
    const number = Number(setNumber);
    return String(setType) === 'S' && planned > 0 && number > planned && number <= planned + MAX_EXTRA;
  }

  // Fila con swap_for: S, número 1 a sets+2 (máximo 10), ejercicio de la galería de la misma zona
  // que un ejercicio del día. Devuelve { ok, reason }.
  function checkSwapRow({ row, replaced, libraryItem, library }) {
    if (!row || String(row.day_id || '') === FREE_DAY_ID) return { ok: false, reason: 'libre' };
    if (String(row.set_type) !== 'S') return { ok: false, reason: 'tipo' };
    if (!replaced) return { ok: false, reason: 'sin ejercicio del día' };
    if (!libraryItem) return { ok: false, reason: 'no está en la galería' };
    const limit = Math.min(MAX_SETS, (plannedSetsOf(replaced) || 1) + MAX_EXTRA);
    const number = Number(row.set_number);
    if (!Number.isInteger(number) || number < 1 || number > limit) return { ok: false, reason: 'número de serie' };
    if (!sameZone(libraryItem, replaced, library)) return { ok: false, reason: 'otra zona' };
    return { ok: true, reason: '' };
  }

  // ---- Detectar ----
  function setsOf(exercise) {
    return list(exercise?.sets).filter((entry) => entry && String(entry.setType || 'S').toUpperCase() === 'S');
  }

  function bestWeight(sets) {
    return sets.reduce((max, entry) => Math.max(max, Number(entry.weight) || 0), 0);
  }

  function keyFor(kind, clientId, date, dayId, exerciseId) {
    return [kind, clientId, date, dayId, exerciseId].join('|');
  }

  // Propuestas de un alumno (todas, sin mirar decisiones), de la más nueva a la más vieja.
  function detect(state, clientId) {
    const out = [];
    list(state?.trainingsV08?.sessions).forEach((session) => {
      if (!session || session.clientId !== clientId || session.freeTraining || session.programDayId === FREE_DAY_ID) return;
      list(session.exercises).forEach((exercise) => {
        if (!exercise) return;
        const base = {
          clientId,
          date: String(session.date || ''),
          sessionId: session.id,
          assignmentId: session.programAssignmentId || '',
          programId: session.programId || '',
          dayId: session.programDayId || '',
          dayName: session.programDayName || ''
        };
        const sets = setsOf(exercise);
        if (exercise.swapFor) {
          out.push({
            ...base,
            kind: 'swap',
            key: keyFor('swap', clientId, base.date, base.dayId, exercise.swapFor),
            exerciseId: String(exercise.swapFor),
            exerciseName: exercise.replacedExerciseName || 'Ejercicio',
            newLibraryId: exercise.libraryExerciseId || exercise.programExerciseId || '',
            newName: exercise.exerciseName || 'Ejercicio',
            setCount: sets.length,
            weight: bestWeight(sets),
            sets: sets.map((entry) => ({ weight: Number(entry.weight) || 0, reps: entry.reps ?? null }))
          });
          return;
        }
        const extra = sets.filter((entry) => entry.extra === true);
        if (extra.length) {
          out.push({
            ...base,
            kind: 'extra',
            key: keyFor('extra', clientId, base.date, base.dayId, exercise.programExerciseId),
            exerciseId: String(exercise.programExerciseId || ''),
            exerciseName: exercise.exerciseName || 'Ejercicio',
            plannedSets: plannedSetsOf(exercise),
            extraSets: Math.min(MAX_EXTRA, extra.length),
            sets: extra.map((entry) => ({ weight: Number(entry.weight) || 0, reps: entry.reps ?? null }))
          });
        }
      });
    });
    return out.sort((a, b) => b.date.localeCompare(a.date) || a.key.localeCompare(b.key));
  }

  // ---- Decisiones ----
  function findDecision(decisions, key) {
    return list(decisions).find((item) => item && item.key === key) || null;
  }

  function decide(decisions, { key, clientId, status, overrideId = '', now = new Date().toISOString() }) {
    if (!key || !STATUSES.includes(status)) return list(decisions).slice();
    const entry = { key, clientId, status, decidedAt: now, ...(overrideId ? { overrideId } : {}) };
    return [...list(decisions).filter((item) => item && item.key !== key), entry];
  }

  // Pendientes de más de MAX_PENDING: las más viejas pasan a 'expired'. Devuelve la lista nueva
  // (la misma si no cambia nada).
  function withExpired(decisions, proposals, now = new Date().toISOString()) {
    const byClient = new Map();
    list(proposals).filter((item) => !findDecision(decisions, item.key)).forEach((item) => {
      if (!byClient.has(item.clientId)) byClient.set(item.clientId, []);
      byClient.get(item.clientId).push(item);
    });
    let next = list(decisions);
    byClient.forEach((pending) => {
      pending.sort((a, b) => b.date.localeCompare(a.date) || a.key.localeCompare(b.key))
        .slice(MAX_PENDING)
        .forEach((item) => { next = decide(next, { key: item.key, clientId: item.clientId, status: 'expired', now }); });
    });
    return next;
  }

  // Lo que muestra la ficha: { pending (≤ MAX_PENDING, nuevas primero), expired, approved, rejected }.
  // Vence en pantalla aunque todavía no se haya guardado (lo guarda "Traer registros").
  function view(state, clientId) {
    const proposals = detect(state, clientId);
    const decisions = withExpired(state?.trainingsV08?.studentProposals, proposals);
    const count = { approved: 0, rejected: 0, expired: 0, dismissed: 0 };
    const pending = [];
    proposals.forEach((item) => {
      const decision = findDecision(decisions, item.key);
      if (decision) {
        count[decision.status] = (count[decision.status] || 0) + 1;
      } else {
        pending.push(item);
      }
    });
    return { pending, ...count };
  }

  // "Lun 14 dic · Sentadilla: +1 serie (40 kg × 12)" / "Cambió Prensa por Hack (3 series · 60 kg)".
  function setText(entry) {
    const weight = Number(entry.weight) || 0;
    const reps = entry.reps === null || entry.reps === undefined || entry.reps === '' ? '—' : String(entry.reps);
    return weight > 0 ? `${String(weight).replace('.', ',')} kg × ${reps}` : `${reps} reps`;
  }

  function describe(proposal) {
    if (proposal.kind === 'swap') {
      const series = `${proposal.setCount} ${proposal.setCount === 1 ? 'serie' : 'series'}`;
      return `Cambió ${proposal.exerciseName} por ${proposal.newName} (${series}${proposal.weight > 0 ? ` · hasta ${String(proposal.weight).replace('.', ',')} kg` : ''})`;
    }
    const plural = proposal.extraSets === 1 ? 'serie' : 'series';
    return `${proposal.exerciseName}: +${proposal.extraSets} ${plural} (${proposal.sets.map(setText).join(', ')})`;
  }

  // Lo que hará "Aprobar".
  function approveText(proposal) {
    if (proposal.kind === 'swap') {
      return `De aquí en adelante hará ${proposal.newName} en vez de ${proposal.exerciseName}.`;
    }
    const total = Math.min(MAX_SETS, (proposal.plannedSets || 0) + proposal.extraSets);
    return `De aquí en adelante ${proposal.exerciseName} con ${total} series.`;
  }

  // ---- App del alumno (v0.9.70) ----
  // Galería publicada (data.library: id, name, muscle, image) de la misma zona que el ejercicio
  // publicado (primaryMuscle / secondaryMuscles). Sin el propio ejercicio. Por nombre.
  function swapCandidates(library, exercise) {
    const own = String(exercise?.libraryId || '');
    return list(library)
      .filter((item) => item && item.id && item.id !== own && item.name && sameZone(item, exercise, []))
      .sort((a, b) => String(a.name).localeCompare(String(b.name), 'es'));
  }

  // Cambio elegido sin series: vive en el teléfono (valhalla_swaps:<cuenta>), por programa, fecha,
  // día y ejercicio reemplazado. Lo anotado (swap_for en la base o en la cola) manda.
  const SWAP_PREFIX = 'valhalla_swaps:';
  const SWAP_KEEP_DAYS = 10;

  function swapKey(assignmentId, date, dayId, exerciseId) {
    return [assignmentId, date, dayId, exerciseId].join('|');
  }

  function readSwaps(storage, userId) {
    if (!userId) return {};
    try {
      const parsed = JSON.parse(storage.getItem(SWAP_PREFIX + userId) || 'null');
      return parsed && typeof parsed === 'object' && parsed.swaps && typeof parsed.swaps === 'object' ? parsed.swaps : {};
    } catch (error) {
      return {};
    }
  }

  // Guarda (y olvida lo de hace más de 10 días). today: AAAA-MM-DD.
  function writeSwaps(storage, userId, swaps, today) {
    if (!userId) return false;
    const limit = new Date(`${today}T12:00:00Z`);
    limit.setUTCDate(limit.getUTCDate() - SWAP_KEEP_DAYS);
    const min = limit.toISOString().slice(0, 10);
    const kept = {};
    Object.keys(swaps || {}).forEach((key) => {
      const date = key.split('|')[1] || '';
      if (date >= min && swaps[key]) kept[key] = swaps[key];
    });
    try {
      storage.setItem(SWAP_PREFIX + userId, JSON.stringify({ version: 1, swaps: kept }));
      return true;
    } catch (error) {
      return false;
    }
  }

  // Cambios ya anotados en esa fecha (base y cola, sin los rechazados): { 'dayId|exerciseId': libraryId }.
  function swapsFromSets({ assignmentId, date, setRows = [], outbox = [] }) {
    const out = {};
    list(setRows).forEach((row) => {
      if (row && row.swap_for && row.assignment_id === assignmentId && row.session_date === date) out[`${row.day_id}|${row.swap_for}`] = row.exercise_id;
    });
    list(outbox).forEach((item) => {
      if (item && item.swapFor && item.status !== 'rejected' && item.assignmentId === assignmentId && item.sessionDate === date) out[`${item.dayId}|${item.swapFor}`] = item.exerciseId;
    });
    return out;
  }

  const api = {
    MAX_EXTRA,
    MAX_PENDING,
    MAX_SETS,
    STATUSES,
    zoneOf,
    libraryItemFor,
    zonesOfExercise,
    sameZone,
    plannedSetsOf,
    isExtraSet,
    checkSwapRow,
    detect,
    findDecision,
    decide,
    withExpired,
    view,
    describe,
    approveText,
    SWAP_PREFIX,
    swapCandidates,
    swapKey,
    readSwaps,
    writeSwaps,
    swapsFromSets
  };
  if (typeof window !== 'undefined') {
    window.VALHALLA = window.VALHALLA || {};
    window.VALHALLA.proposalsCore = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})();
