# VALHALLA — guía para Claude

PWA estática (HTML/CSS/JS sin build) de Vikingos Radical, publicada en GitHub Pages desde un repo PÚBLICO (nunca claves ni datos de clientes).
Guarda primero en localStorage y sincroniza con Supabase (coach_state + tablas de alumno protegidas con RLS).

## Mapa de assets/js
- data.js — estado local, normalización, importar/exportar respaldo.
- app.js — interfaz del entrenador: clientes, entrenamientos, Modo Grupo, biblioteca, finanzas, nutrición.
- finance.js — cálculos de finanzas.
- config.js — Project URL y clave publishable (lo único público permitido).
- supabase.js, auth.js — cliente de Supabase y sesión. auth-gate.js — pantalla de acceso, roles coach/student, modo sin conexión.
- sync-core.js, cloud-sync.js — qué se sube (lista cerrada, sin finanzas) y guardado automático con versión y conflictos.
  Ojo: importState/loadState NO son idempotentes (inventan id/createdAt/updatedAt si faltan; p. ej. series de
  Modo Grupo sin createdAt). Para verificar una carga desde la nube usar syncCore.verifyCloudLoad (lo escrito
  tal cual + lo leído salvo esos campos), nunca comparar dos normalizaciones con compare().identical.
- publish-core.js, publish.js — "Publicar al alumno" (copia campo por campo desde una lista cerrada).
- publish-all-core.js — v0.9.71 "Publicar a todos" (Hoy y Programas, arriba de la lista): aviso "N alumnos con cambios
  sin publicar" = activos sin pausa hoy (getClassClients) con cuenta vinculada (invites.isLinked), programa y estado
  'pending' o 'never' (publish.statusOf, misma regla que el pie de Programas). Publica uno por uno con publish.publish
  (la de la ficha; nada más publica): "Publicando 3 de 5…" → "Listo: 5 publicados" o "4 publicados, 1 falló" + Ver
  (quién y por qué) + "Reintentar" solo esos; "versión nueva de la app" detiene el resto. Sin conexión / sin sesión /
  consultando: botón desactivado con explicación (publish.sessionState; sin conexión queda el último número). Nunca
  publica solo. Lo prueba pw-publicar-todos.
- student-view.js — vista de alumno de solo lectura. v0.9.52: renderPreview = "Vista alumno" del entrenador
  (ficha y Modo Grupo "⋯"): lo publicado leído con publish.loadPreview, encima de la pantalla, franja
  "Así lo ve NOMBRE · Volver", nunca escribe (ni caché, ni cola, ni student_sets). La pantalla vieja #studentTraining se quitó.
- labels.js — tabla única de etiquetas en español y categorías del armador.
- client-overrides-core.js — cambios de ejercicio de UN alumno (Modo Grupo: "Solo hoy" / "De aquí en adelante"),
  guardados en trainingsV08.clientOverrides y aplicados encima de su asignación (nunca tocan el programa común).
- swap-reason-core.js — v0.9.53: motivo opcional del cambio, override.reason = { kind: pain|busy|other, zones?, side?, note? }
  (sube en coach_state, nunca se publica), textos (tarjeta, Historial/Progreso, Hoy, Ficha), reemplazos sugeridos de la
  misma zona (muscle-map-core.js) y CAUTION_BY_ZONE = única lista de ejercicios que van "al final" según la molestia.
- group-draft-core.js — borrador de Modo Grupo (lo escrito sin confirmar), solo en el teléfono:
  clave propia valhalla_group_draft:<cuenta>, fuera del estado; no sube a la nube ni sale en respaldos.
- group-round-core.js — Modo Grupo compacto v2: series hechas (peso y reps), −/+ (2,5 kg / 1 rep), coma decimal,
  siguiente alumno en orden circular, vuelta y Cierre de ronda. Solo arma valores del borrador; el peso propuesto lo da getGroupProposedWeight (app.js).
  v0.9.63: ghostFor (el gris), fillAsPlanned ("✓ Como lo planeado": llena solo casillas vacías) y draftFromSets ("Corregir").
  app.js: "✓ Como lo planeado" (compacta y lista) guarda con confirmGroupExercise({ quick }) = mismo camino y mismo
  student_sets; sin RIR queda Mantener y el Cierre de ronda lo pregunta (groupSessionUi.quickRir; la lista no tiene cierre).
  "Deshacer" 8 s (undoGroupQuick: series, peso objetivo, cola de student_sets; lo ya subido vuelve al valor del alumno o vacío).
  "Corregir" = borrador con correcting (id del ejercicio guardado) + correctFrom; el objetivo vuelve a exercise.targetWeight
  (el de antes) salvo que el ejercicio tenga una sesión posterior; se guarda sobre el mismo ejercicio (solo lo cambiado va a
  student_sets). "Eliminar" pregunta; nunca borra series del alumno (isStudentSet o studentSetId): quedan sin revisar.
- set-check-core.js — v0.9.64 "anotar mejor" (después de decimal-core.js; lo usan app.js y student-view.js):
  check/ask = aviso de peso raro (peso ≥ 3× o ≤ ⅓ de la última vez con última vez > 0, o > 400 kg; reps > 40):
  "¿75 kg? La última vez fueron 7,5 kg" · "Sí, 75" / "Era 7,5" (= el valor de la última vez). Los límites (400 kg,
  40 reps) preguntan SIEMPRE: sin última vez "¿750 kg? Es más de 400 kg" · "Era 75" (sin el último dígito).
  "Como lo planeado" pregunta antes de completar las series que faltan. Sin RIR y sin nada escrito a mano (ni por el
  alumno), la doble progresión NO aplica (noProgression → Mantener); sí con RIR contestado o algo escrito a mano.
  Se revisa en Modo Grupo (✓ S hecha, Como lo planeado, Confirmar de la lista, cierre de ronda, Guardar corrección),
  Edición avanzada (saveTrainingSetEntry) y la app del alumno (saveRow). sideText/isPerSide = ejercicio
  perSide: true ("10-12 por lado"; programa, galería como valor por defecto, ejercicio guardado de Modo Grupo; se
  publica solo si es true; normalizeLibraryExercise lo conserva). suggest = doble progresión antes del RIR:
  repMax o más en TODAS las series efectivas = Subir ("Subir: llegó a 12 en todas"), solo con repMin ≥ 3 y repMax > repMin.
  En app.js: getGroupSuggestion / renderGroupProgressionReason (cierre de ronda, filas de un toque y lista).
- blocks-core.js — Bloques fase 1 (v0.9.44): ejercicio por tiempo (measure 'time', durationSeconds; series con seconds;
  en student_sets los segundos van en reps) y superseries (day.blocks + blockId, de 2 a 4 seguidos, series = vueltas).
  Todo opcional. Fase 2 (circuitos) = otro type en BLOCK_TYPES. Se carga antes de data.js.
- student-import-core.js — "Traer registros" (B3.3): junta student_sets en las sesiones sin pisar lo del entrenador.
  v0.9.71: el automático (app.js autoImportStudentSets, al quedar "sincronizado", máx. 1 por minuto) no cuenta un
  intento que no llegó a leer (nube no lista, sin sesión, error de red, ya corriendo): reintenta cada 2 s (hasta 15) y
  al volver la conexión. Lo prueba pw-traer-solo (lecturas que fallan con 57014; supabase-js ya reintenta red y 503).
- coach-sets-core.js — B3.4: Modo Grupo prellena con lo del alumno; al confirmar escribe en student_sets solo lo
  corregido o no registrado (coach_validated). Lo pendiente vive en valhalla_coach_sets:<cuenta>, fuera del estado.
- settings-core.js — Ajustes: fecha del último respaldo en valhalla_last_export_at (fuera del estado, no sube a la nube)
  y revisión del archivo antes de "Restaurar" (archivo de programa o sin alumnos = bloqueado).
- monthly-card-core.js — Tarjeta del mes (v0.9.47): trainingsV08.monthlyCards { 'AAAA-MM': { clientId: { message, sentAt } } }
  (sube con trainingsV08) y los números del mes con los cálculos que le pasa app.js. Se carga antes de data.js.
  monthly-card.js — dibujo en canvas 1080 × 1350 y envío (compartir el PNG o descargar + wa.me).
- invite-core.js — B4 invitaciones (v0.9.49): forma del código (8, sin 0/O/1/I/L), link ?invitacion=, mensaje de
  WhatsApp y textos de error. invites.js — "Cuenta de la app" en la ficha (Invitar, Copiar mensaje, WhatsApp,
  Nueva invitación, Anular, Quitar acceso = client_links.active=false). El alumno crea su cuenta con código en
  auth-gate.js ("Tengo un código"). Nube: supabase/b4_invitaciones.sql (solo agrega); sin ese SQL "Invitar" avisa.
  El código nunca se guarda en texto (solo su hash en la nube) ni entra al estado local.
  v0.9.54: con cuenta activa, interruptor "Puede anotar sus series" = update solo de client_links.can_self_log
  (owner_id = coach, client_id, active = true; lo permite client_links_coach_all). Prender pide confirmación; si falla
  vuelve al estado anterior con aviso. selfLogLabel() da "puede anotar" / "solo ver" a la franja de "Vista alumno".
  v0.9.60: con cuenta activa, "Enviar enlace de la app" = wa.me (con teléfono si hay) con buildAppLinkMessage
  (APP_LINK fijo, primer nombre, cómo guardarlo en inicio). Lo prueba pw-anotar (paso 1b).
- payment-period-core.js — v0.9.51: período de pago por clases. "Marcar pagado" guarda paidAt = hoy; el pago vuelve
  solo a Pendiente al usar las clases (classesPerPayment a mano o clases por semana × 4; 12 sin dato) o a los 28 días.
  Revisión al abrir (con la nube al día) y al guardar (persist y saveSessionState en app.js). paidAt y classesPerPayment
  suben con los alumnos en coach_state; nunca se publican. Pagado sin paidAt = "sin fecha de inicio" y nunca cambia
  solo (no se deduce de finanzas). En Editar, "Inicio del pago" corrige paidAt a mano (startDateFromForm).
- decimal-core.js — v0.9.55: lector ÚNICO de pesos y decimales (parse: "7.5" = "7,5" = 7,5; un solo separador;
  el punto nunca es de miles; vacío null, inválido NaN). Todo campo de peso/decimales es type="text"
  inputmode="decimal" (Chrome en español leía "7.5" como 75 en type="number"); no volver a type="number".
  app.js lee con readDecimal/showDecimal; group-round-core, self-log-core y client-overrides-core lo usan.
  Se carga justo después de config.js.
- weight-review-core.js — v0.9.55: Ajustes → "Revisar pesos": series con peso entre 7,5 y 12,5 veces la mediana
  del alumno en ese ejercicio en OTRAS fechas (mediana por fecha, solo series S; mínimo 2 fechas). "Corregir"
  divide solo el peso ÷10 (serie del alumno pasa a loggedBy coach, como en el editor de series); "Está bien"
  = weightCheck 'ok' en la serie (sube en coach_state; keepUnknown lo conserva).
- Modo Grupo v0.9.55 (app.js): "Empezar clase" parte solo con los presentes si se marcó asistencia en Hoy
  (groupPresentFromAttendance); "Terminar clase" pregunta una vez por los que no anotaron nada; "No vino" en
  cada fila del cierre. "No vino" = recordAgendaStatus 'no_show' con noDiscount (solo registra la ausencia,
  reason "No vino (Modo Grupo)"; NO descuenta sessions_used ni cuenta para el período de pago) y saca al
  alumno de la clase (solo lo suyo sin guardar).
  "Corregir" de Revisar pesos recalcula personalRecord de ese alumno en ese ejercicio
  (recomputeExercisePersonalRecords, la regla del editor de series: peso > mejor de las sesiones anteriores).
- attendance-core.js — v0.9.56: asistencia = UNA marca por alumno y fecha en training_attendance ('attended' "Vino",
  'no_show' "No vino" con noDiscount, 'rescheduled'; otherClass/classLabel = "Vino a otra clase"); la agenda la busca
  por fecha (entryFor), no solo por sessionKey. "Cambiar de clase · Solo un día" = client.classMoves [{ date, time,
  modality, groupSize?, slotKey? }] (getAgendaSlotsForDate lo pone en esa clase ese día); "Desde ahora" cambia
  training_days / schedule_notes / service / training_modality / training_group_size. Se carga antes de data.js.
  En app.js todo guarda por markClientAttendance / setClientClassMove → updateClientLocal (saveSessionState).
  Hoy: lista ✓ Vino / ✗ No vino (tocar de nuevo quita) y "+ Agregar alumno a esta clase" (Solo un día + Vino).
  Ficha: "Marcar asistencia", "Cambiar de clase", línea "Pago: 7 de 12 clases · vence el 30 nov" y "Mensaje del coach".
  sessions_total / sessions_used ya NO se usan ni se escriben (se conservan; resetClientSessionMonth no se llama).
  payment-period-core: classesUsedBefore ("Clases ya usadas antes de anotar") se suma a las fechas contadas;
  "Marcar pagado" (startPeriod) lo vuelve a 0; headline() da la línea de la ficha (sin rojo).
- attendance-calendar-core.js — v0.9.65: "Marcar asistencia" de la ficha = calendario del mes (◀ mes anterior,
  ▶ nunca a un mes futuro; días futuros deshabilitados). Toque: vacío → ✓ Vino → ✗ No vino → vacío, con
  markClientAttendance (las mismas marcas de training_attendance; "No vino" con noDiscount). Día con series =
  Vino con punto, no se cambia (avisa). Borde = días de su horario (getClientAgendaWeekdays); "$" = paidAt.
  Arriba payLine con el mismo getClientPaymentPeriod: "Pago: 7 de 12 clases · desde 2 dic · vence 30 dic".
  El formulario de antes (fecha + clase) queda detrás de "Vino a otra clase…" (sheet.form, parte en 'other').
  Lo prueba pw-calendario-asistencia; pw-semana-2 abre el formulario por ese botón.
  Pendiente automático (payment-period-core): al pasar a Pendiente POR LAS CLASES queda
  client.paymentAutoPending = { paidAt, date } (sube en coach_state, nunca se publica). applyPaymentPeriods lo
  devuelve a Pagado (mismo paidAt) si el conteo vuelve a quedar dentro (se quitó una marca en el calendario o en Hoy).
  Un cambio a mano lo borra: startPeriod, closePeriod y Editar si cambia estado o inicio (keepsAutoPending).
- pause-core.js — v0.9.66: "En pausa" con fecha de vuelta. client.pauses = [{ from, until, reason? }] (reason
  vacation|travel|injury; sube en coach_state, nunca se publica). En pausa = from ≤ hoy < until: vuelve solo ese día
  sin escribir nada; "Reanudar" deja until = hoy (o quita la pausa si empezó hoy). En app.js getClassClients(fecha) =
  activos sin pausa esa fecha: agenda (getAgendaSlotsForDate → tarjetas, Mi semana, Sin hora), "Hace 7 días",
  "Pagos", "registros nuevos" (antes salía cualquiera, también Inactivo), "+ Agregar alumno" y Modo Grupo
  (si ya estaba elegido, sigue). Progreso, programas y Tarjeta del mes siguen con getActiveTrainingClients.
  Alumnos: etiqueta gris "En pausa hasta 21 dic"; ficha: "Pausar" (hoja) / "Reanudar". Pago:
  payment-period-core.periodEnd = paidAt + 28 + días en pausa dentro del período (no vence por días en pausa);
  el conteo de clases y paymentAutoPending no cambian. Lo prueba pw-pausa.
- Ficha del alumno v0.9.67 (renderClientFicha en app.js): archivado (Inactivo, "Pausado" a mano o active false) =
  franja gris "Inactivo · última sesión 1 dic" + "Reactivar" (client_status active, active true), tarjetas,
  "Ver progreso" (solo lectura: trainingUi.readOnlyProgressId, sesiones sin abrir) y plegables; nada más.
  Activo: menú "⋯" (clientUi.menuId: Pausar/Reanudar, Desactivar = confirm → client_status inactive, Quitar acceso
  si invites.isLinked, con los atributos data-invite-*), fila Progreso · Vista alumno · Tarjeta del mes,
  "✎ Mensaje del coach" plegado (clientUi.coachMsgOpenId; guardar lo pliega) y Publicar con
  publish.renderStatus(..., { hideWhenPublished: true }) + publish.renderPublishedLine bajo el nombre.
  Lo prueba pw-ficha-estado (capturas ficha-activo-390 / ficha-inactivo-390).
- coach-note-core.js — v0.9.68 "Nota del coach" de un ejercicio para UN alumno: trainingsV08.coachNotes
  [{ clientId, exerciseId, text, updatedAt }] (sube con trainingsV08; keepUnknown la conserva). Nace del Comentario de
  Modo Grupo con "Visible para el alumno (Nota del coach)" (afterComment; privado o borrado la quita solo si era ese
  texto) y queda hasta "Quitar" (línea 📌 en la tarjeta, otros días). Se publica en student_programs:
  day.exercises[].coachNote (publish-core addCoachNotes, sin frases "Interno:"); cambia la huella → franja Publicar.
  El alumno la ve en la pantalla del ejercicio y en la lista del programa (student-view coachNoteHtml).
  El comentario de la sesión sigue igual (student_progress solo si visible). La casilla viene MARCADA en un comentario
  nuevo. Ejercicio "Solo hoy": no crea nota (no se publica) y la tarjeta dice "esta nota no le llega (cambio solo hoy)".
  Lo prueba pw-nota-coach.
- proposals-core.js — v0.9.69 Propuestas del alumno (B6, pasos 1-3: solo lado del entrenador; la app del alumno aún no
  propone). "Traer registros" (student-import-core) junta como hechas: serie S número sets+1 o sets+2 = set.extra true;
  fila con swap_for (ejercicio de la galería en vez de uno del día) = ejercicio de la sesión con swapFor y
  replacedExerciseName (programExerciseId = libraryExerciseId = id de la galería: récords y "Última vez" van por él).
  swap_for vale solo si es S, número 1 a sets+2 (máx. 10) y MISMA ZONA (sameZone: principal del nuevo = zona del
  principal o de un secundario del reemplazado; pecho = una zona); si no, se ignora. app.js lee student_sets con
  swap_for y, si la base no tiene la columna (sin b6), vuelve a leer sin ella. Doble progresión (getGroupSuggestion)
  solo con las series del programa. Ficha: tarjeta "Propuestas (N)" (renderClientProposals): Aprobar = cambio
  "De aquí en adelante" replace solo para el alumno (extra: el mismo ejercicio con más series; cambio: el nuevo con el
  peso máximo que usó; override.fromProposal) → franja Publicar; Rechazar = solo el registro del día; "Ya no aplica"
  (otro programa o ejercicio ya cambiado) = Descartar. Al aprobar, las otras pendientes del mismo ejercicio y día que
  quedan sin aplicar se descartan solas (dismissed) y la tarjeta dice "✓ Aprobada: … Y 2 más descartadas"
  (clientUi.proposalsNote, hasta cerrar la ficha). Decisiones en trainingsV08.studentProposals [{ key, clientId,
  status approved|rejected|expired|dismissed, decidedAt, overrideId? }] (sube con trainingsV08, nunca se publica). Más de 10
  pendientes por alumno: las más viejas "vencidas" (se guardan al traer registros). SQL listo SIN correr:
  supabase/b6_propuestas.sql (+ _deshacer, b6_prueba_propuestas.sql 27 pruebas). Lo prueba pw-propuestas.
  v0.9.70 (pasos 5 y 6, app del alumno; b6 ya corrido en el proyecto real): solo con can_self_log, fuera de "Vista
  alumno" y del entrenamiento libre (canPropose en student-view.js). "+ Serie extra" bajo sus series (máx. 2 = MAX_EXTRA
  de self-log-core; validateExercise(..., { extra: true }); fila "Serie extra · propuesta"). "↺ Cambiar ejercicio" (sin
  series anotadas): galería publicada de la misma zona (proposals-core swapCandidates, con imagen); al elegir, la pantalla
  dice "Propuesta: en vez de X" ("Volver a X" hasta anotar) y las series suben con exercise_id = id de la galería y
  swap_for. El cambio sin series vive en valhalla_swaps:<cuenta> (10 días, fuera del estado); lo anotado (swap_for en
  la base o la cola) manda. Rechazo de la base a una propuesta = "Tu coach aún no activa esto" (describeUploadError
  { proposal }) y lo anotado queda. Resumen: "Enviaste N propuestas a tu coach". Con propuestas no se salta solo al
  terminar las series planificadas (del ejercicio ni del día): tarjeta "✓ Listo" (renderExerciseDone) con "+ Serie extra"
  arriba y botón grande "Siguiente: X ▶" / "Ver resumen ✓"; sin can_self_log, como antes. Lo prueba pw-propuestas-alumno.
- student-messages-core.js — v0.9.56: mensajes de la vista del alumno (máximo 2 en Hoy: coach, récord del último día,
  semana completa = días entrenados ≥ días con ejercicios del programa, racha 2/4/8; en Ejercicio: subió kg / reps /
  mismo peso) y saludo con el primer nombre. client.coachMessage (≤140) sube en coach_state y se publica en
  student_programs.data.coachMessage solo si hay texto (publish-core buildPublication extras).
- routine-choice-core.js — v0.9.57: "Cambiar día" en la vista del alumno ("Lunes — C" + lista de rutinas con
  "✓ hecha esta semana" = series S suyas o sesión publicada con ese dayName, de lunes a domingo). Sugerencia (solo con
  can_self_log; apagado = la del calendario como antes, con "Cambiar día" igual): la primera rutina con ejercicios
  que no hizo esta semana; si hizo todas, la del calendario. Si ya tiene series en la
  fecha, sigue en ese día. Elegir una ya hecha pregunta "¿Repetirla?". Sin cambios en la nube: student_sets ya
  guarda day_id. app.js: "hizo C" en la ficha (Última sesión) y en Progreso (sessionRoutineLabel). Se carga antes de app.js.
- exercise-images-core.js — v0.9.58: imagen de cómo se hace (assets/images/ejercicios/*.webp; FILES = copia de
  imagenes-ejercicios.json, la prueba revisa que coincidan). imageFor: image publicado (solo de FILES) → galería
  enlazada (libraryExerciseId → su nombre) → nombre, sin tildes ni mayúsculas. Se publica solo image = archivo.
  Alumno: arriba en la tarjeta de músculos; Modo Grupo: "Ver cómo se hace" (visor, se cierra tocando);
  Galería: miniatura. service-worker: caché aparte valhalla-ejercicios-v1 (al verlas, no se borra al subir versión).
- free-training-core.js — v0.9.59 (B5): "Entrenamiento libre" del alumno (solo con can_self_log y si lo publicado trae
  data.library = galería con SOLO id, name, muscle, image; publish-core también agrega libraryId al ejercicio enlazado).
  Series en student_sets con day_id 'libre' y exercise_id = id de la galería; la base las acepta solo con
  supabase/b5_entrenamiento_libre.sql (S, 1 a 10, ids de data.library). Hasta 8 ejercicios; lo elegido sin series vive
  en valhalla_free_training:<cuenta> (fuera del estado). sameExercise junta programa y libre (galería enlazada, si no
  nombre) para récords y "Última vez". Racha sí; "Semana completa", "✓ hecha" y sugerencia no. Coach: "Traer registros"
  crea la sesión con freeTraining: true; getClientClassDates la deja fuera (pago y asistencia); ficha y Progreso "· libre".
- week-grid-core.js — v0.9.61: "Mi semana" en Hoy (antes de "Más"): Lun a Vie × 08 a 20, ocupado / libre / fuera de
  horario. Clases = getAgendaSlotsForDate (misma lectura de hora que las tarjetas, con "Solo un día"); cada clase 60 min
  (11:15 marca 11 y 12). Sáb/dom muestran la semana siguiente. Horario de trabajo (Ajustes) = trainingsV08.workHours
  { days: { 1..5: [{ from, to }] } } (sube con trainingsV08; sin él todo lo no ocupado es libre; el formulario propone
  el sugerido pero no cuenta hasta "Guardar horario"). shareData = solo días, horas y libre sí/no.
  v0.9.62: tocar una celda abre su menú (cellMenu). En el mismo workHours, todo opcional: blocked [{ day, hour }]
  (todas las semanas), weekBlocked [{ date, hour }] (solo esa fecha), extra [{ date, hour }] (hora fuera de horario
  disponible solo esa fecha). Bloqueada = gris con rayas, no sale en la imagen; una clase manda sobre todo.
  Fechas de hace más de 35 días se descartan al escribir. "Quitar" en Ajustes quita solo days (withoutDays).
  week-grid.js — imagen 1080 × 1350 "Horas disponibles" (logo, semana, firma; sin nombres) y compartir/descargar.
- Galería v0.9.56: músculos Abductores (glúteo medio), Aductores (zona nueva 'aductores' de figura-esculpida.svg),
  Deltoides lateral, Trapecio, Lumbar. labels.js entiende los nombres anteriores (Trapecios, Erectores espinales).
- onboarding.js — formulario público de ingreso (?onboarding=1), sin login.
- cloud-data.js — capa de tablas antiguas, desactivada. supabase/ — migración A0 y prueba de RLS (SQL);
  B4: b4_invitaciones.sql, b4_invitaciones_deshacer.sql y b4_prueba_invitaciones.sql (36 pruebas, todo se deshace).

## Reglas fijas
- No hacer commit ni push sin confirmación explícita.
- Nunca tocar ni leer seed-data/ (datos reales, en .gitignore), por ningún motivo: tampoco para buscar nombres.
  La búsqueda de nombres reales antes del commit se hace solo sobre el diff, con una lista genérica de nombres.
- Agregar archivos uno por uno; nunca `git add -A`.
- Antes del commit: correr la suite y las baterías; mostrar `git status` y `git diff --cached --stat`;
  buscar secretos (sb_secret, service_role, password, contraseña, JWT) y nombres de clientes.
- Nunca pedir contraseñas ni la secret key. Nunca escribir en el Supabase real: probar con Supabase simulado y datos falsos.
- Lo publicado al alumno nunca incluye datos de pago (monthly_value, payment_status, amount, renewal_*)
  ni personales (teléfono, correo, lesiones, observaciones).
- Si cambia cualquier archivo que sirve la app (JS, CSS o HTML), subir la versión de la caché en
  service-worker.js, el número visible del encabezado (index.html) y APP_VERSION en sync-core.js
  (candado de versión: una app más vieja que la última que guardó en coach_state no guarda en la nube).
  tests/version-lock.test.js revisa que las tres coincidan.
- data.js conserva los campos que no conoce (keepUnknown): no quitarlo, es lo que evita que
  guardar desde una versión borre datos de otra.
- Reporte final corto: hash, un renglón por resultado de pruebas y solo lo que requiera decisión del usuario.

## Tests
& "C:\Users\sebal\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" --test

Baterías de Playwright (A1 caídas y login, A2, A3, B, Modo Grupo, Fichas…): en la carpeta hermana
..\valhalla-pruebas-privadas (fuera del repo). CONTIENEN NOMBRES REALES: nunca copiarlas al repo.
Instalación y uso en su LEEME.md (playwright-core, Chrome y serve-local.js en 127.0.0.1:8765, que bloquea seed-data/).

## Al compactar
Conservar: qué archivos se cambiaron, qué pruebas pasaron (con sus números) y qué quedó pendiente o sin confirmar.
