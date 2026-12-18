(function () {
  // Fase B1: arma lo que se publica al alumno en student_programs y student_progress.
  // Regla (supabase/A0_CRITERIOS_ACEPTACION.md): se COPIA campo por campo desde una
  // lista cerrada. Nunca se copia un objeto completo, nunca se usa spread y nunca se
  // "copia todo y se borra lo prohibido". Un campo nuevo no se publica hasta que
  // alguien lo agregue aquí a propósito.

  // Claves que jamás pueden aparecer en lo publicado, a ningún nivel.
  const FORBIDDEN_KEYS = [
    'monthly_value', 'payment_status', 'amount', 'renewal_date', 'renewal_day', 'payments',
    'movements', 'accounts', 'phone', 'phone_number', 'email', 'injuries', 'observations',
    'emergency_contact', 'emergency_phone', 'birth_date', 'avoid_exercises', 'intake_comment',
    // v0.9.51: período de pago del alumno. v0.9.56: clases ya usadas antes de anotar.
    'paidAt', 'classesPerPayment', 'classesUsedBefore',
    // v0.9.65: Pendiente automático que puede volver a Pagado.
    'paymentAutoPending',
    // v0.9.66: pausas del alumno (fechas y motivo, p. ej. lesión).
    'pauses'
  ];

  // Tipos de serie que acepta la base (student_sets). La app también acepta 'T', pero
  // nunca la crea; si apareciera, esa serie no se publica y se informa.
  const PUBLISHABLE_SET_TYPES = ['A', 'S'];

  const MAX_TEXT = 500;

  // Notas internas que no se publican al alumno. Se revisa frase por frase: se quita
  // solo la frase interna y se conserva el resto de la nota de técnica.
  // Convención para el entrenador: empezar una frase con "Interno:" o "Nota interna"
  // la deja solo para él.
  const INTERNAL_NOTE_PATTERNS = [
    /^\s*\(?\s*(interno|interna|nota interna|solo coach|solo entrenador)\b/i,
    /no incluid[oa]s? en los datos/i,
    /datos recibidos/i,
    /\b(por|a) (completar|confirmar|revisar|definir)\b/i,
    /\b(pendiente|falta) (de )?(dato|datos|confirmar|completar|revisar)\b/i,
    /sin datos registrados/i,
    /sin series registradas/i,
    /carga individual por alumno/i,
    /cambiado desde/i,
    // Solo "reps/series/pesos/cargas registrad(o/a)s:" seguido de dos puntos. No cubre
    // frases como "60 kg registrado como asistencia/lastre", que sí sirven al alumno.
    /\b(reps|repeticiones|series|pesos?|cargas?) registrad[oa]s?\s*:/i
  ];

  function isInternalNote(sentence) {
    return INTERNAL_NOTE_PATTERNS.some((pattern) => pattern.test(sentence));
  }

  // Devuelve la nota sin las frases internas.
  function studentNote(value) {
    if (value === null || value === undefined) {
      return '';
    }
    return String(value)
      .split(/\n+|(?<=[.!?;])\s+/)
      .map((sentence) => sentence.trim())
      .filter((sentence) => sentence && !isInternalNote(sentence))
      .join(' ')
      .slice(0, MAX_TEXT);
  }

  // Comentario de un ejercicio de la sesión: privado por defecto. Se publica solo con
  // visibleToStudent === true y, como las notas de técnica, sin las frases internas
  // ("Interno: …") frase por frase.
  const MAX_COMMENT = 300;
  function publishableComment(comment) {
    if (!comment || typeof comment !== 'object' || comment.visibleToStudent !== true) {
      return '';
    }
    return studentNote(comment.text).slice(0, MAX_COMMENT);
  }

  // Enlace de video de técnica: solo https:// con un dominio real. Devuelve el enlace limpio
  // o '' si no sirve. Se usa al guardar en la galería, al publicar y al mostrarlo al alumno.
  const MAX_VIDEO_URL = 500;
  function safeVideoUrl(value) {
    if (typeof value !== 'string') {
      return '';
    }
    const candidate = value.trim();
    if (candidate.length > MAX_VIDEO_URL || !/^https:\/\/\S+$/i.test(candidate)) {
      return '';
    }
    try {
      const url = new URL(candidate);
      const valid = url.protocol === 'https:' && url.hostname.includes('.') && !url.username && !url.password;
      return valid ? candidate : '';
    } catch (error) {
      return '';
    }
  }

  function foldName(value) {
    return String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  }

  // Ejercicio de la galería enlazado: por libraryExerciseId y, si no, por nombre.
  // library: solo ejercicios activos (un ejercicio eliminado de la galería no aporta nada).
  function libraryMatchFor(exercise, library) {
    const libraryId = exercise?.libraryExerciseId || '';
    const name = foldName(exercise?.exerciseName || exercise?.name);
    return (libraryId && library.find((item) => item.id === libraryId))
      || (name && library.find((item) => foldName(item.name) === name || foldName(item.normalizedName) === name))
      || null;
  }

  // Video del ejercicio de la galería enlazado.
  function videoUrlFor(exercise, library) {
    const match = libraryMatchFor(exercise, library);
    return match ? safeVideoUrl(match.videoUrl) : '';
  }

  // v0.9.37: músculos del ejercicio de la galería enlazado (misma búsqueda que el video), solo
  // claves conocidas y solo si dan alguna zona de la figura (muscle-map-core.js).
  function musclesFor(exercise, library) {
    const muscleMap = (typeof window !== 'undefined' && window.VALHALLA && window.VALHALLA.muscleMap) || null;
    const match = libraryMatchFor(exercise, library);
    return match && muscleMap ? muscleMap.publishableMuscles(match, exercise?.exerciseName || exercise?.name) : null;
  }

  function text(value, max = MAX_TEXT) {
    return value === null || value === undefined ? '' : String(value).slice(0, max);
  }

  function numberOrNull(value) {
    if (value === null || value === undefined || value === '') {
      return null;
    }
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  function list(value) {
    return Array.isArray(value) ? value : [];
  }

  // Serie prescrita del programa: etiqueta, peso, repeticiones y RIR.
  function pickPrescribedSet(entry) {
    return {
      label: text(entry?.label, 20),
      weight: numberOrNull(entry?.weight),
      reps: numberOrNull(entry?.reps),
      rir: numberOrNull(entry?.rir)
    };
  }

  // Ejercicio del programa: nombre, series, repeticiones, carga objetivo, nota de técnica y,
  // solo si la galería tiene un enlace válido, videoUrl (sin video, la clave no existe y el
  // programa queda idéntico al de antes). Igual con primaryMuscle y secondaryMuscles (v0.9.37):
  // solo si el ejercicio de la galería tiene músculos con zona en la figura.
  function pickProgramExercise(exercise, library) {
    const picked = {
      id: text(exercise?.id, 120),
      name: text(exercise?.exerciseName || exercise?.name, 120),
      sets: numberOrNull(exercise?.sets),
      repMin: numberOrNull(exercise?.repMin ?? exercise?.repRangeMin),
      repMax: numberOrNull(exercise?.repMax ?? exercise?.repRangeMax),
      targetWeight: numberOrNull(exercise?.targetWeight),
      techniqueNotes: studentNote(exercise?.notes),
      approximations: list(exercise?.approximations).map(pickPrescribedSet),
      effectiveSets: list(exercise?.effectiveSets).map(pickPrescribedSet)
    };
    const videoUrl = videoUrlFor(exercise, library);
    if (videoUrl) {
      picked.videoUrl = videoUrl;
    }
    // v0.9.58: imagen de cómo se hace (exercise-images-core.js): solo el nombre del archivo y solo si hay.
    const images = (typeof window !== 'undefined' && window.VALHALLA && window.VALHALLA.exerciseImages) || null;
    const image = images ? images.imageFor(exercise, library) : null;
    if (image) {
      picked.image = image.file;
    }
    // v0.9.59: id del ejercicio de la galería enlazado (por libraryExerciseId o por nombre), para
    // juntar "Última vez" y récords con el Entrenamiento libre. Solo si hay.
    const linked = libraryMatchFor(exercise, library);
    if (linked && linked.id) {
      picked.libraryId = text(linked.id, 120);
    }
    const muscles = musclesFor(exercise, library);
    if (muscles) {
      picked.primaryMuscle = text(muscles.primaryMuscle, 40);
      picked.secondaryMuscles = muscles.secondaryMuscles.map((item) => text(item, 40));
    }
    // v0.9.64: "por lado" (las reps se anotan por lado). Solo si está marcado: sin eso, igual que antes.
    if (exercise?.perSide === true) {
      picked.perSide = true;
    }
    // v0.9.44: por tiempo (measure y durationSeconds) y superserie (blockId). Solo si los tiene:
    // un ejercicio de repeticiones suelto se publica igual que antes.
    if (exercise?.measure === 'time') {
      picked.measure = 'time';
      const seconds = numberOrNull(exercise?.durationSeconds);
      if (seconds !== null) {
        picked.durationSeconds = seconds;
      }
    }
    if (exercise?.blockId) {
      picked.blockId = text(exercise.blockId, 120);
    }
    return picked;
  }

  // Bloque del día (superserie): id, tipo, vueltas y descanso al final.
  const PUBLISHABLE_BLOCK_TYPES = ['superset'];
  function pickBlock(block) {
    return {
      id: text(block?.id, 120),
      type: text(block?.type, 20),
      rounds: numberOrNull(block?.rounds),
      restSeconds: numberOrNull(block?.restSeconds)
    };
  }

  // v0.9.45 · Circuito (circuits-core.js): se publica como una entrada más de day.exercises, en su
  // lugar del día, con su id y sets: 2. Así la base acepta el resultado del alumno en student_sets
  // (S1 y S2, ver circuits-core.js) sin cambiar nada en Supabase. Lista cerrada: formato, sus números,
  // nombre y estaciones (nombre, cantidad, unidad y video de la galería). Una app vieja lo ve como un
  // ejercicio llamado "Circuito · AMRAP 12 min".
  const CIRCUIT_NUMBER_FIELDS = ['rounds', 'restSeconds', 'minutes', 'workSeconds', 'pauseSeconds', 'capMinutes'];
  const CIRCUIT_FORMATS = ['rounds', 'emom', 'amrap', 'tabata', 'fortime'];
  const STATION_UNITS = ['reps', 'seconds', 'meters'];
  function circuitsApi() {
    return (typeof window !== 'undefined' && window.VALHALLA && window.VALHALLA.circuitsCore) || null;
  }

  function pickStation(station, library) {
    const picked = { name: text(station?.name, 120) };
    const quantity = numberOrNull(station?.quantity);
    if (quantity !== null) {
      picked.quantity = quantity;
      if (STATION_UNITS.includes(station?.unit)) {
        picked.unit = station.unit;
      }
    }
    const videoUrl = station?.libraryExerciseId ? videoUrlFor({ libraryExerciseId: station.libraryExerciseId, exerciseName: station.name }, library) : '';
    if (videoUrl) {
      picked.videoUrl = videoUrl;
    }
    return picked;
  }

  function pickCircuitExercise(block, library) {
    const circuit = { format: text(block?.format, 20) };
    const name = text(block?.name, 120);
    if (name) {
      circuit.name = name;
    }
    CIRCUIT_NUMBER_FIELDS.forEach((field) => {
      const value = numberOrNull(block?.[field]);
      if (value !== null) {
        circuit[field] = value;
      }
    });
    circuit.stations = list(block?.stations).map((station) => pickStation(station, library)).filter((station) => station.name);
    const api = circuitsApi();
    return {
      id: text(block?.id, 120),
      name: `Circuito · ${api ? api.formatHeadline(block) : 'circuito'}`.slice(0, 120),
      sets: api ? api.STUDENT_SETS : 2,
      repMin: null,
      repMax: null,
      targetWeight: null,
      techniqueNotes: '',
      approximations: [],
      effectiveSets: [],
      circuit
    };
  }

  // Los ejercicios del día con cada circuito en su lugar (at = ejercicios antes de él).
  function pickDayEntries(day, library) {
    const exercises = list(day?.exercises).map((exercise) => pickProgramExercise(exercise, library));
    const circuits = list(day?.blocks)
      .map((block, order) => ({ block, order }))
      .filter((item) => item.block && item.block.id && item.block.type === 'circuit' && CIRCUIT_FORMATS.includes(item.block.format));
    if (!circuits.length) {
      return exercises;
    }
    const at = (block) => {
      const value = Number(block.at);
      return Number.isFinite(value) ? Math.min(Math.max(value, 0), exercises.length) : exercises.length;
    };
    circuits.sort((a, b) => at(a.block) - at(b.block) || a.order - b.order);
    const out = [];
    let next = 0;
    for (let index = 0; index <= exercises.length; index += 1) {
      while (next < circuits.length && at(circuits[next].block) <= index) {
        out.push(pickCircuitExercise(circuits[next].block, library));
        next += 1;
      }
      if (index < exercises.length) {
        out.push(exercises[index]);
      }
    }
    return out;
  }

  function pickProgramDay(day, index, library) {
    const picked = {
      id: text(day?.id, 120),
      name: text(day?.name, 120) || `Día ${index + 1}`,
      order: numberOrNull(day?.order) ?? index + 1,
      exercises: pickDayEntries(day, library)
    };
    const blocks = list(day?.blocks).filter((block) => block && block.id && PUBLISHABLE_BLOCK_TYPES.includes(block.type)).map(pickBlock);
    if (blocks.length) {
      picked.blocks = blocks;
    }
    return picked;
  }

  // v0.9.59 · Entrenamiento libre: la galería que ve el alumno (data.library). Por cada ejercicio
  // activo SOLO id, nombre, músculo principal (clave conocida de la figura) e imagen (archivo).
  // La base (supabase/b5_entrenamiento_libre.sql) acepta series con day_id 'libre' solo de estos ids.
  const MAX_LIBRARY = 600;
  function pickLibraryItem(item) {
    const picked = { id: text(item?.id, 120), name: text(item?.name, 120) };
    const muscleMap = (typeof window !== 'undefined' && window.VALHALLA && window.VALHALLA.muscleMap) || null;
    const muscles = muscleMap ? muscleMap.publishableMuscles({ primaryMuscle: item?.primaryMuscle }, item?.name) : null;
    if (muscles && muscles.primaryMuscle) {
      picked.muscle = text(muscles.primaryMuscle, 40);
    }
    const images = (typeof window !== 'undefined' && window.VALHALLA && window.VALHALLA.exerciseImages) || null;
    const image = images ? images.imageFor({ name: item?.name, normalizedName: item?.normalizedName }, null) : null;
    if (image) {
      picked.image = image.file;
    }
    return picked;
  }

  function buildPublishedLibrary(activeLibrary) {
    const seen = new Set();
    const out = [];
    list(activeLibrary).forEach((item) => {
      const picked = pickLibraryItem(item);
      if (!picked.id || !picked.name.trim() || seen.has(picked.id) || out.length >= MAX_LIBRARY) {
        return;
      }
      seen.add(picked.id);
      out.push(picked);
    });
    return out.sort((a, b) => foldName(a.name).localeCompare(foldName(b.name)));
  }

  // Programa publicado a partir de una asignación (días, ejercicios, series, cargas).
  // v0.9.59: con la galería (library) para el Entrenamiento libre, si hay ejercicios activos.
  function buildPublishedProgram(assignment, library) {
    const activeLibrary = list(library).filter((item) => item && item.active !== false);
    const program = {
      schema: 1,
      assignmentId: text(assignment?.id, 120),
      programName: text(assignment?.programName, 120) || 'Programa',
      days: list(assignment?.days).map((day, index) => pickProgramDay(day, index, activeLibrary))
    };
    const published = buildPublishedLibrary(activeLibrary);
    if (published.length) {
      program.library = published;
    }
    return program;
  }

  // Historial de series de una sesión del cliente. Las series de tipo no publicable
  // ('T') se omiten y se cuentan.
  function buildPublishedSession(session) {
    let omittedSets = 0;
    const exercises = list(session?.exercises).map((exercise) => {
      const sets = [];
      list(exercise?.sets).forEach((entry, index) => {
        const type = String(entry?.setType || entry?.set_type || 'S').trim().toUpperCase();
        if (!PUBLISHABLE_SET_TYPES.includes(type)) {
          omittedSets += 1;
          return;
        }
        const published = {
          setNumber: numberOrNull(entry?.setNumber) ?? index + 1,
          type,
          weight: numberOrNull(entry?.weight),
          reps: numberOrNull(entry?.reps),
          rir: numberOrNull(entry?.rir),
          completed: entry?.completed !== false
        };
        // v0.9.44: serie por tiempo (solo si tiene segundos).
        const seconds = numberOrNull(entry?.seconds);
        if (seconds !== null) {
          published.seconds = seconds;
        }
        sets.push(published);
      });
      const record = {
        name: text(exercise?.exerciseName, 120),
        targetWeight: numberOrNull(exercise?.targetWeight),
        techniqueNotes: studentNote(exercise?.coachNotes),
        sets
      };
      if (exercise?.measure === 'time') {
        record.measure = 'time';
      }
      // Solo si el entrenador lo marcó visible (y no es "Interno:"). Sin comentario, el
      // registro queda igual que antes.
      const comment = publishableComment(exercise?.comment);
      if (comment) {
        record.comment = comment;
      }
      return record;
    }).filter((exercise) => exercise.sets.length > 0);
    const record = {
      schema: 1,
      sessionId: text(session?.id, 120),
      date: text(session?.date, 10),
      title: text(session?.title, 120),
      dayName: text(session?.programDayName, 120),
      exercises
    };
    // v0.9.45: resultado de cada circuito ("AMRAP 12 · 5 rondas + 12"). Solo etiqueta y resultado:
    // la nota del entrenador no se publica. Sin circuitos, el registro queda igual que antes.
    const api = circuitsApi();
    const circuits = api ? list(session?.circuits).map((entry) => {
      const result = api.formatResult({ format: entry?.format, minutes: entry?.totalRounds, rounds: entry?.totalRounds }, entry);
      return { label: text(entry?.label, 60), result: text(result, 60) };
    }).filter((entry) => entry.label && entry.result) : [];
    if (circuits.length) {
      record.circuits = circuits;
    }
    return { record, omittedSets };
  }

  // v0.9.56: "Mensaje del coach" de la ficha (hasta 140 caracteres). Va dentro del programa
  // publicado solo si hay texto: sin mensaje, el programa (y su huella) queda igual que antes.
  const MAX_COACH_MESSAGE = 140;
  function publishableCoachMessage(value) {
    return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, MAX_COACH_MESSAGE) : '';
  }

  // v0.9.68: "Nota del coach" de cada ejercicio (coach-note-core.js): { exerciseId: texto }. Va en el
  // ejercicio como coachNote, sin frases "Interno: …" y solo si queda texto: sin notas, igual que antes.
  function addCoachNotes(program, notes) {
    if (!notes || typeof notes !== 'object' || Array.isArray(notes)) {
      return;
    }
    list(program.days).forEach((day) => list(day.exercises).forEach((exercise) => {
      if (!exercise.id || exercise.circuit || !Object.prototype.hasOwnProperty.call(notes, exercise.id)) {
        return;
      }
      const note = studentNote(notes[exercise.id]).slice(0, MAX_COMMENT);
      if (note) {
        exercise.coachNote = note;
      }
    }));
  }

  // Todo lo que se publica para un cliente: su programa activo y su historial.
  // extras.coachMessage (opcional): el mensaje del coach de la ficha.
  // extras.coachNotes (opcional, v0.9.68): { exerciseId: texto } de ese alumno.
  function buildPublication(assignment, sessions, library, extras = {}) {
    const program = buildPublishedProgram(assignment, library);
    const coachMessage = publishableCoachMessage(extras?.coachMessage);
    if (coachMessage) {
      program.coachMessage = coachMessage;
    }
    addCoachNotes(program, extras?.coachNotes);
    let omittedSets = 0;
    const progress = list(sessions)
      .map(buildPublishedSession)
      .map((item) => {
        omittedSets += item.omittedSets;
        return item.record;
      })
      .filter((record) => record.sessionId && (record.exercises.length > 0 || (record.circuits || []).length > 0))
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return { program, progress, omittedSets };
  }

  // Busca claves prohibidas en profundidad. Devuelve las rutas encontradas.
  function findForbiddenKeys(value, path = '$') {
    const found = [];
    if (Array.isArray(value)) {
      value.forEach((item, index) => found.push(...findForbiddenKeys(item, `${path}[${index}]`)));
    } else if (value && typeof value === 'object') {
      Object.keys(value).forEach((key) => {
        if (FORBIDDEN_KEYS.includes(key)) {
          found.push(`${path}.${key}`);
        }
        found.push(...findForbiddenKeys(value[key], `${path}.${key}`));
      });
    }
    return found;
  }

  window.VALHALLA = window.VALHALLA || {};
  window.VALHALLA.publishCore = {
    FORBIDDEN_KEYS,
    PUBLISHABLE_SET_TYPES,
    buildPublishedProgram,
    buildPublishedLibrary,
    buildPublishedSession,
    buildPublication,
    findForbiddenKeys,
    studentNote,
    publishableComment,
    publishableCoachMessage,
    MAX_COACH_MESSAGE,
    safeVideoUrl
  };
})();
