(function () {
  if (window.VALHALLA?.onboarding?.active) {
    return;
  }

  const dataApi = window.VALHALLA.data;
  const financeApi = window.VALHALLA.finance;
  const supabaseApi = window.VALHALLA.supabase;
  const cloudDataApi = window.VALHALLA.cloudData;
  // Etiquetas en español para mostrar códigos de la biblioteca (labels.js).
  const labelsApi = window.VALHALLA.labels;
  const publishCoreApi = window.VALHALLA.publishCore;
  // "Importar programa" del armador: valida el archivo y arma un programa nuevo (program-import-core.js).
  const programImportApi = window.VALHALLA.programImport;
  // Series registradas por los alumnos (student-import-core.js).
  const studentImportApi = window.VALHALLA.studentImportCore;
  // B3.4: Modo Grupo con lo del alumno y lo que se escribe en student_sets (coach-sets-core.js).
  const coachSetsApi = window.VALHALLA.coachSetsCore;
  // Cambios de ejercicio de un alumno, aparte de su programa (client-overrides-core.js).
  const overridesApi = window.VALHALLA.clientOverrides;
  // v0.9.53: motivo del cambio (molestia, máquina ocupada, otro) y reemplazos sugeridos (swap-reason-core.js).
  const swapReasonApi = window.VALHALLA.swapReason;
  // v0.9.57: qué rutina hizo en cada sesión ("Lun 16 nov · hizo C"), routine-choice-core.js.
  const routineChoiceApi = window.VALHALLA.routineChoice || null;
  // v0.9.59: Entrenamiento libre del alumno (free-training-core.js). No es una clase.
  const freeTrainingApi = window.VALHALLA.freeTraining || null;
  const isFreeTrainingSession = (session) => Boolean(freeTrainingApi && freeTrainingApi.isFreeSession(session));
  // v0.9.58: imagen de cómo se hace cada ejercicio (exercise-images-core.js).
  const exerciseImagesApi = window.VALHALLA.exerciseImages || null;
  // Borrador de Modo Grupo guardado solo en este teléfono (group-draft-core.js).
  const groupDraftApi = window.VALHALLA.groupDraftCore;
  // Modo Grupo compacto v2: series hechas, rotación entre alumnos y cierre de ronda (group-round-core.js).
  const groupRoundApi = window.VALHALLA.groupRoundCore;
  // v0.9.44 · Bloques fase 1: ejercicios por tiempo y superseries (blocks-core.js).
  const blocksApi = window.VALHALLA.blocksCore;
  // v0.9.45 · Bloques fase 2: circuitos (circuits-core.js; los guarda blocks-core en day.blocks).
  const circuitsApi = window.VALHALLA.circuitsCore;
  // v0.9.51 · Período de pago por clases (payment-period-core.js).
  const periodApi = window.VALHALLA.paymentPeriodCore;
  // v0.9.55 · Lector único de pesos y decimales ("7.5" y "7,5" = 7,5; decimal-core.js) y
  // "Revisar pesos" de Ajustes (weight-review-core.js).
  const decimalApi = window.VALHALLA.decimal;
  // v0.9.64: aviso de peso raro, "por lado" y doble progresión (set-check-core.js).
  const setCheckApi = window.VALHALLA.setCheck || null;
  const weightReviewApi = window.VALHALLA.weightReview;
  // Lee un campo de peso/decimales: vacío o inválido -> fallback.
  function readDecimal(value, fallback = 0) {
    return decimalApi.parseOr(value, fallback);
  }
  // Muestra un peso en un campo de texto: con coma ("7,5"); vacío si no hay número.
  function showDecimal(value) {
    return decimalApi.format(value);
  }
  // ready: ya se hizo la revisión al abrir (con la nube al día, si hay nube).
  const paymentCheck = { ready: false };
  // Ejercicio (del programa o hecho en una sesión) por tiempo: measure 'time'.
  function isTimedExercise(exercise) {
    return exercise?.measure === 'time';
  }

  // v0.9.56 · Asistencia ("Vino", "No vino", "Vino a otra clase") y cambios de clase
  // ("Solo un día" / "Desde ahora") (attendance-core.js).
  const attendanceApi = window.VALHALLA.attendanceCore;
  // v0.9.65 · "Marcar asistencia" de la ficha = calendario del mes (attendance-calendar-core.js).
  const attendanceCalendarApi = window.VALHALLA.attendanceCalendarCore || null;
  // v0.9.66 · Alumno "En pausa" con fecha de vuelta (pause-core.js).
  const pauseApi = window.VALHALLA.pauseCore || null;
  const coachNoteApi = window.VALHALLA.coachNoteCore || null; // v0.9.68: "Nota del coach" por ejercicio
  const proposalsApi = window.VALHALLA.proposalsCore || null; // v0.9.69: propuestas del alumno (serie extra / cambio)
  // v0.9.61 · "Mi semana" en Hoy y "Mi horario de trabajo" en Ajustes (week-grid-core.js / week-grid.js).
  const weekApi = window.VALHALLA.weekGridCore;
  const weekImage = window.VALHALLA.weekGrid;

  const state = dataApi.loadState();
  // v0.9.56: "Sesiones mensuales" / "Sesiones usadas" (sessions_total, sessions_used) ya no se usan:
  // las clases del pago se cuentan con la asistencia desde "Inicio del pago". Ya no se reinician
  // cada mes (dataApi.resetClientSessionMonth queda, sin usar): sus valores guardados no cambian.
  const nutritionUi = {
    selectedClientId: state.clients[0]?.id || '',
    editingPlanId: null,
    dailyDate: getTodayLocalDate()
  };
  const trainingUi = {
    selectedClientId: '',
    programDayClientId: '',
    selectedProgramDayId: '',
    selectedExercise: '',
    activeSessionId: '',
    activeExerciseId: '',
    editingSetNumber: null,
    editingExerciseId: '',
    editingTemplateId: '',
    editingTemplateExerciseId: '',
    activeTrainingView: 'today',
    editingProgramId: '',
    editingProgramDayId: '',
    editingProgramExerciseId: '',
    programExerciseDraft: null
  };
  const planningUi = {
    selectedClientIds: [],
    objective: 'Fuerza',
    duration: 4,
    frequency: 3,
    currentDayIndex: 0,
    draftProgram: null
  };
  const groupSessionUi = {
    selectedClientIds: [],
    sessionDate: getTodayLocalDate(),
    // true solo si el entrenador eligió otra fecha en esta visita a Modo Grupo.
    dateIsManual: false,
    // Sesión del programa elegida a mano por alumno en Modo Grupo (id del día).
    dayChoices: {},
    // Acordeón de alumnos: clientId -> abierto/cerrado.
    openClients: {},
    drafts: {},
    message: '',
    // Galería abierta para cambiar o agregar un ejercicio a UN alumno (o null).
    picker: null,
    // Sesión anterior en solo lectura: clientId -> posición (0 = la más reciente).
    history: {},
    // Aviso por alumno después de cambiar o agregar un ejercicio.
    clientNotices: {},
    // Comentario que se está escribiendo: { clientId, planExerciseId, text, visible } o null.
    commentEditor: null,
    // Borrador recuperado: aviso a mostrar, o borrador de otro día que espera la elección
    // (mientras espera, Modo Grupo queda bloqueado: no se puede escribir ni elegir alumnos).
    draftNotice: '',
    pendingDraft: null,
    // "Descartar lo no confirmado" esperando confirmación.
    cancelAsk: false,
    // Vista: 'compact' (fila de alumnos + un ejercicio a la vez) o 'list' (todo en lista).
    // Lo de aquí abajo vive solo en memoria: no entra al borrador ni al estado.
    layout: 'compact',
    // Vista compacta: alumno elegido, ejercicio en que quedó cada uno ({ id, index }),
    // panel "⋯" abierto por alumno y lista de alumnos del grupo desplegada (null = automático).
    activeClientId: '',
    focus: {},
    moreOpen: {},
    clientsOpen: null,
    // Cierre de ronda abierto: { items: [{ clientId, planExerciseId }], ask, skipped, absentAsk } o null.
    round: null,
    // v0.9.55 · "Terminar clase" con alumnos sin ningún dato: { ids } esperando la respuesta, o null.
    endAsk: null,
    // Línea pequeña sobre lo traído de los alumnos (sin conexión, error o dos sesiones el mismo día).
    importNotice: '',
    // v0.9.45 · Circuito abierto para todo el grupo ({ blockId } o null), su reloj por circuito
    // ({ running, startedAt, accumulatedMs }), lo escrito por alumno y el aviso al guardar.
    circuitView: null,
    circuitTimers: {},
    circuitDrafts: {},
    circuitNotice: '',
    // v0.9.63 · "✓ Como lo planeado": guardados sin RIR que el cierre de ronda pregunta
    // ([{ clientId, planExerciseId, decision, proposedWeight, rir, manual }]), el "Deshacer" de
    // 8 segundos ({ token, expiresAt, text, result, … } o null), "Eliminar" esperando el sí
    // ('alumno::ejercicio' o '') y el alumno al que bajar en la lista después de un toque.
    quickRir: [],
    undo: null,
    deleteAsk: '',
    listScrollTo: ''
  };
  // Cuenta dueña del borrador (el borrador queda ligado a ella) y si ya se revisó al abrir.
  let groupDraftOwner = '';
  let groupDraftChecked = false;
  // B3.3: traer lo que registran los alumnos (student_sets) a las sesiones del entrenador.
  const studentImportUi = {
    running: false,
    lastAutoAt: 0,
    // v0.9.71: intento automático que no llegó a leer = no cuenta; se reintenta (ver autoImportStudentSets).
    autoRetries: 0,
    retryTimer: 0,
    message: '',
    tone: '',
    // Lo nuevo de la última vez que se trajeron registros (solo en memoria; lo muestra Hoy):
    // { count, clientIds } o null si no llegó nada nuevo.
    lastNew: null
  };
  const STUDENT_IMPORT_AUTO_MS = 60000;
  // Sección a la vista (para marcar el botón activo de la barra inferior).
  let currentSection = '';
  // B3.4: vínculos de alumnos (client_links) leídos de la nube, solo en memoria. Mientras no
  // se leen, lo confirmado queda pendiente y se decide al subir.
  const studentLinks = { loaded: false, ownerId: '', byClient: new Map() };
  const coachSetsUi = { flushing: false };
  const GROUP_IMPORT_OFFLINE = 'Sin conexión: no se trajeron registros de alumnos';
  // v0.9.38: Programas en 3 pantallas. Solo estado de la pantalla (en memoria); lo que se
  // guarda sigue siendo el programa y sus asignaciones de siempre.
  const programsUi = {
    showArchived: false, // v0.9.41: "Ver archivados (N)" abierto
    notice: '', // aviso de una línea arriba de la lista (p. ej. tras archivar)
    // v0.9.48: archivar varios desde la lista. selecting = modo "Seleccionar"; selected = ids marcados;
    // undoIds = los recién archivados que "Deshacer" devuelve (vive mientras dura el aviso).
    selecting: false,
    selected: [],
    undoIds: [],
    view: 'list', // 'list' | 'program' | 'pick'
    tab: 'programs', // 'programs' | 'gallery'
    search: '',
    programId: '',
    dayIndex: 0,
    pickSearch: '',
    pickZone: 'all',
    picked: [],
    pickMode: 'exercise', // v0.9.44: 'exercise' | 'superset' (la galería arma una superserie de 2 a 4)
    // Días de la semana elegidos para un programa sin alumnos (el programa no tiene ese campo:
    // se usan al asignar y se pierden al cerrar la app).
    weekdays: {}
  };
  const routineBuilder = {
    screen: 'day',
    activeDayIndex: 0,
    category: null,
    exerciseId: null,
    editingIndex: null,
    search: '',
    showMoreOptions: false,
    draft: {
      sets: 3,
      repMin: 8,
      repMax: 12,
      targetWeight: '',
      approximations: [],
      zone: '',
      restSeconds: 90,
      notes: ''
    }
  };
  const clientUi = {
    search: '',
    filter: 'all',
    editingId: null,
    detailId: '',
    detailType: '',
    folds: {},
    formOpen: false,
    saving: false,
    notice: '',
    noticeTone: 'neutral',
    records: (state.clients || []).map((client) => normalizeClientRecord(client)),
    loading: false
  };
  const cloudUi = {
    sessionActive: false,
    ownerId: '',
    authUserId: ''
  };

  const els = {
    cloudModeBadge: document.getElementById('cloudModeBadge'),
    authPanel: document.getElementById('authPanel'),
    nav: document.querySelector('.nav'),
    sections: {
      home: document.getElementById('home'),
      register: document.getElementById('register'),
      clients: document.getElementById('clients'),
      trainings: document.getElementById('trainings'),
      nutrition: document.getElementById('nutrition'),
      settings: document.getElementById('settings')
    },
    metrics: {
      initialCash: document.getElementById('initialCash'),
      incomes: document.getElementById('incomes'),
      expenses: document.getElementById('expenses'),
      available: document.getElementById('available'),
      projection: document.getElementById('projection'),
      savings: document.getElementById('saving'),
      pending: document.getElementById('pending')
    },
    advice: document.getElementById('advice'),
    upcoming: document.getElementById('upcoming'),
    dashboardCards: document.getElementById('dashboardCards'),
    movementsTable: document.getElementById('movementsTable'),
    form: document.getElementById('movementForm'),
    formMessage: document.getElementById('formMessage'),
    segmentFilter: document.getElementById('segmentFilter'),
    categorySelect: document.getElementById('category'),
    accountSelect: document.getElementById('accountId'),
    quickCategories: document.getElementById('quickCategories'),
    accountSettings: document.getElementById('accountSettings'),
    accountSettingsMessage: document.getElementById('accountSettingsMessage'),
    clientList: document.getElementById('clientList'),
    clientListView: document.getElementById('clientListView'),
    clientListCard: document.getElementById('clientListCard'),
    clientDetailView: document.getElementById('clientDetailView'),
    clientFormHome: document.getElementById('clientFormHome'),
    clientFormPanel: document.getElementById('clientFormPanel'),
    clientForm: document.getElementById('clientForm'),
    clientFormTitle: document.getElementById('clientFormTitle'),
    clientFormMessage: document.getElementById('clientFormMessage'),
    clientMessage: document.getElementById('clientMessage'),
    clientSearch: document.getElementById('clientSearch'),
    clientNewBtn: document.getElementById('newClientBtn'),
    clientCancelBtn: document.getElementById('clientCancelBtn'),
    clientSubmitBtn: document.getElementById('clientSubmitBtn'),
    clientCount: document.getElementById('clientCount'),
    routineForm: document.getElementById('routineForm'),
    routineMessage: document.getElementById('routineMessage'),
    trainingClientNotice: document.getElementById('trainingClientNotice'),
    trainingViewTabs: document.getElementById('trainingViewTabs'),
    trainingViewMessage: document.getElementById('trainingViewMessage'),
    trainingTodayView: document.getElementById('trainingTodayView'),
    trainingAgendaDate: document.getElementById('trainingAgendaDate'),
    trainingAgendaToday: document.getElementById('trainingAgendaToday'),
    trainingAgendaUpcoming: document.getElementById('trainingAgendaUpcoming'),
    programDaySelect: document.getElementById('programDaySelect'),
    programDayMessage: document.getElementById('programDayMessage'),
    trainingPlanningView: document.getElementById('trainingPlanningView'),
    prProgramList: document.getElementById('prProgramList'),
    prProgramRoot: document.getElementById('prProgramRoot'),
    prProgramFooter: document.getElementById('prProgramFooter'),
    prPickRoot: document.getElementById('prPickRoot'),
    trainingProgressView: document.getElementById('trainingProgressView'),
    trainingGroupView: document.getElementById('trainingGroupView'),
    groupSessionClients: document.getElementById('groupSessionClients'),
    groupSessionDate: document.getElementById('groupSessionDate'),
    groupSessionMessage: document.getElementById('groupSessionMessage'),
    groupSessionRows: document.getElementById('groupSessionRows'),
    importWhatsAppBtn: document.getElementById('importWhatsAppBtn'),
    whatsAppImportPanel: document.getElementById('whatsAppImportPanel'),
    whatsAppImportText: document.getElementById('whatsAppImportText'),
    parseWhatsAppImportBtn: document.getElementById('parseWhatsAppImportBtn'),
    cancelWhatsAppImportBtn: document.getElementById('cancelWhatsAppImportBtn'),
    whatsAppImportMessage: document.getElementById('whatsAppImportMessage'),
    clientAge: document.getElementById('clientAge'),
    clientTrainingExperience: document.getElementById('clientTrainingExperience'),
    clientAvoidExercises: document.getElementById('clientAvoidExercises'),
    clientIntakeComment: document.getElementById('clientIntakeComment'),
    studentId: document.getElementById('studentId'),
    sessionCreateMode: document.getElementById('sessionCreateMode'),
    sessionTemplateId: document.getElementById('sessionTemplateId'),
    trainingSessionId: document.getElementById('trainingSessionId'),
    createSessionBtn: document.getElementById('createSessionBtn'),
    duplicateSessionBtn: document.getElementById('duplicateSessionBtn'),
    saveAsTemplateBtn: document.getElementById('saveAsTemplateBtn'),
    coachExerciseList: document.getElementById('coachExerciseList'),
    restPreset: document.getElementById('restPreset'),
    restInput: document.getElementById('rest'),
    routineDate: document.getElementById('routineDate'),
    routineName: document.getElementById('routineName'),
    sessionStatus: document.getElementById('sessionStatus'),
    sessionNotes: document.getElementById('sessionNotes'),
    exerciseInput: document.getElementById('exercise'),
    exerciseIdInput: document.getElementById('exerciseId'),
    plannedSetsInput: document.getElementById('sets'),
    plannedRepMinInput: document.getElementById('plannedRepMin'),
    plannedRepMaxInput: document.getElementById('plannedRepMax'),
    targetWeightInput: document.getElementById('weight'),
    techniqueNotesInput: document.getElementById('techniqueNotes'),
    historyClientId: document.getElementById('historyClientId'),
    historyExercise: document.getElementById('historyExercise'),
    currentExerciseTitle: document.getElementById('currentExerciseTitle'),
    trainingLastRecord: document.getElementById('trainingLastRecord'),
    setProgressLabel: document.getElementById('setProgressLabel'),
    setWeightInput: document.getElementById('setWeightInput'),
    setRepsInput: document.getElementById('setRepsInput'),
    setRirInput: document.getElementById('setRirInput'),
    setCompletedInput: document.getElementById('setCompletedInput'),
    saveSetBtn: document.getElementById('saveSetBtn'),
    setEntryList: document.getElementById('setEntryList'),
    setRecordNotice: document.getElementById('setRecordNotice'),
    editingSetNumber: document.getElementById('editingSetNumber'),
    templateForm: document.getElementById('templateForm'),
    templateIdInput: document.getElementById('templateId'),
    templateNameInput: document.getElementById('templateName'),
    templateNotesInput: document.getElementById('templateNotes'),
    templateAssignDateInput: document.getElementById('templateAssignDate'),
    saveTemplateBtn: document.getElementById('saveTemplateBtn'),
    assignTemplateBtn: document.getElementById('assignTemplateBtn'),
    newTemplateBtn: document.getElementById('newTemplateBtn'),
    templateMessage: document.getElementById('templateMessage'),
    templateExerciseForm: document.getElementById('templateExerciseForm'),
    templateExerciseIdInput: document.getElementById('templateExerciseId'),
    templateExerciseNameInput: document.getElementById('templateExerciseName'),
    templateExerciseNotesInput: document.getElementById('templateExerciseNotes'),
    templateExerciseSetsInput: document.getElementById('templateExerciseSets'),
    templateExerciseRepMinInput: document.getElementById('templateExerciseRepMin'),
    templateExerciseRepMaxInput: document.getElementById('templateExerciseRepMax'),
    templateExerciseWeightInput: document.getElementById('templateExerciseWeight'),
    templateExerciseRestInput: document.getElementById('templateExerciseRest'),
    saveTemplateExerciseBtn: document.getElementById('saveTemplateExerciseBtn'),
    templateExerciseList: document.getElementById('templateExerciseList'),
    templateList: document.getElementById('templateList'),
    librarySearch: document.getElementById('librarySearch'),
    libraryPatternFilter: document.getElementById('libraryPatternFilter'),
    libraryMuscleFilter: document.getElementById('libraryMuscleFilter'),
    libraryTechnicalLevelFilter: document.getElementById('libraryTechnicalLevelFilter'),
    libraryExerciseIdInput: document.getElementById('libraryExerciseId'),
    libraryExerciseFormTitle: document.getElementById('libraryExerciseFormTitle'),
    libraryExerciseNameInput: document.getElementById('libraryExerciseName'),
    libraryExercisePatternSelect: document.getElementById('libraryExercisePattern'),
    libraryExercisePrimaryMuscleSelect: document.getElementById('libraryExercisePrimaryMuscle'),
    libraryExerciseTechnicalLevelSelect: document.getElementById('libraryExerciseTechnicalLevel'),
    libraryExerciseLoadTypeSelect: document.getElementById('libraryExerciseLoadType'),
    libraryExerciseActiveSelect: document.getElementById('libraryExerciseActive'),
    libraryExercisePerSideInput: document.getElementById('libraryExercisePerSide'),
    libraryExerciseBackDemandSelect: document.getElementById('libraryExerciseBackDemand'),
    libraryExerciseShoulderDemandSelect: document.getElementById('libraryExerciseShoulderDemand'),
    libraryExerciseKneeDemandSelect: document.getElementById('libraryExerciseKneeDemand'),
    libraryExerciseHipDemandSelect: document.getElementById('libraryExerciseHipDemand'),
    libraryExerciseDescriptionInput: document.getElementById('libraryExerciseDescription'),
    libraryExerciseVideoUrlInput: document.getElementById('libraryExerciseVideoUrl'),
    libraryExerciseSecondaryMusclesInput: document.getElementById('libraryExerciseSecondaryMuscles'),
    libraryExerciseEquipmentsInput: document.getElementById('libraryExerciseEquipments'),
    libraryExerciseBaseInput: document.getElementById('libraryExerciseBase'),
    libraryExerciseAlternativeGroupInput: document.getElementById('libraryExerciseAlternativeGroup'),
    libraryRelationTargetInput: document.getElementById('libraryRelationTarget'),
    libraryRelationTargetIdInput: document.getElementById('libraryRelationTargetId'),
    libraryRelationTypeSelect: document.getElementById('libraryRelationType'),
    libraryExerciseList: document.getElementById('libraryExerciseList'),
    libraryExerciseForm: document.getElementById('libraryExerciseForm'),
    libraryExerciseCount: document.getElementById('libraryExerciseCount'),
    libraryMessage: document.getElementById('libraryMessage'),
    newLibraryExerciseBtn: document.getElementById('newLibraryExerciseBtn'),
    libraryImportBtn: document.getElementById('libraryImportBtn'),
    libraryImportFile: document.getElementById('libraryImportFile'),
    programImportBtn: document.getElementById('programImportBtn'),
    programImportFile: document.getElementById('programImportFile'),
    programImportMessage: document.getElementById('programImportMessage'),
    saveLibraryExerciseBtn: document.getElementById('saveLibraryExerciseBtn'),
    exerciseLibraryOptions: document.getElementById('exerciseLibraryOptions'),
    programForm: document.getElementById('programForm'),
    programIdInput: document.getElementById('programId'),
    programNameInput: document.getElementById('programName'),
    programObjectiveInput: document.getElementById('programObjective'),
    programStartDateInput: document.getElementById('programStartDate'),
    programDurationWeeksInput: document.getElementById('programDurationWeeks'),
    programWeeklyFrequencyInput: document.getElementById('programWeeklyFrequency'),
    programAssignedClientsInput: document.getElementById('programAssignedClients'),
    programDayList: document.getElementById('programDayList'),
    addProgramDayBtn: document.getElementById('addProgramDayBtn'),
    saveProgramBtn: document.getElementById('saveProgramBtn'),
    programMessage: document.getElementById('programMessage'),
    programList: document.getElementById('programList'),
    routineBuilderRoot: document.getElementById('routineBuilderRoot'),
    programExerciseForm: document.getElementById('programExerciseForm'),
    programExerciseIdInput: document.getElementById('programExerciseId'),
    programExerciseNameInput: document.getElementById('programExerciseName'),
    programExerciseCategoryInput: document.getElementById('programExerciseCategory'),
    programExerciseZoneInput: document.getElementById('programExerciseZone'),
    programExerciseRestInput: document.getElementById('programExerciseRest'),
    programExerciseWeightInput: document.getElementById('programExerciseWeight'),
    programExerciseRepMinInput: document.getElementById('programExerciseRepMin'),
    programExerciseRepMaxInput: document.getElementById('programExerciseRepMax'),
    programExerciseNotesInput: document.getElementById('programExerciseNotes'),
    programApproximationModeInput: document.getElementById('programApproximationMode'),
    programApproximationRows: document.getElementById('programApproximationRows'),
    addProgramApproximationBtn: document.getElementById('addProgramApproximationBtn'),
    programEffectiveSetRows: document.getElementById('programEffectiveSetRows'),
    addProgramEffectiveSetBtn: document.getElementById('addProgramEffectiveSetBtn'),
    saveProgramExerciseBtn: document.getElementById('saveProgramExerciseBtn'),
    clearProgramExerciseBtn: document.getElementById('clearProgramExerciseBtn'),
    exerciseCategorySelect: document.getElementById('exerciseCategorySelect'),
    exerciseLibrarySearch: document.getElementById('exerciseLibrarySearch'),
    exerciseLibraryList: document.getElementById('exerciseLibraryList'),
    reserve: document.getElementById('reserve'),
    coachWhatsAppNumber: document.getElementById('coachWhatsAppNumber'),
    onboardingQr: document.getElementById('onboardingQr'),
    onboardingUrl: document.getElementById('onboardingUrl'),
    onboardingQrMessage: document.getElementById('onboardingQrMessage'),
    copyOnboardingUrlBtn: document.getElementById('copyOnboardingUrlBtn'),
    magicBudget: document.getElementById('magicBudget'),
    antBudget: document.getElementById('antBudget'),
    savingsGoal: document.getElementById('savingsGoal'),
    fileInput: document.getElementById('fileInput'),
    importMessage: document.getElementById('importMessage'),
    saveWhatsAppBtn: document.getElementById('saveWhatsAppBtn'),
    toggleQrBtn: document.getElementById('toggleQrBtn'),
    onboardingQrBox: document.getElementById('onboardingQrBox'),
    lastExportAgo: document.getElementById('lastExportAgo'),
    lastExportDate: document.getElementById('lastExportDate'),
    exportReminder: document.getElementById('exportReminder'),
    exportMessage: document.getElementById('exportMessage'),
    dangerZone: document.getElementById('dangerZone'),
    restoreSummary: document.getElementById('restoreSummary'),
    restoreBlocked: document.getElementById('restoreBlocked'),
    restoreConfirmInput: document.getElementById('restoreConfirmInput'),
    restoreBtn: document.getElementById('restoreBtn'),
    initialCashInput: document.getElementById('initialCashInput'),
    cashForm: document.getElementById('cashForm'),
    nutritionMessage: document.getElementById('nutritionMessage'),
    nutritionSummary: document.getElementById('nutritionSummary'),
    nutritionPlans: document.getElementById('nutritionPlans'),
    nutritionAssignment: document.getElementById('nutritionAssignment'),
    nutritionDaily: document.getElementById('nutritionDaily'),
    nutritionProgress: document.getElementById('nutritionProgress')
  };

  // Siempre guarda el estado en memoria, haya o no sesión iniciada.
  function persist() {
    // v0.9.51: al guardar (una sesión, una asistencia…) se revisan los períodos de pago, una vez
    // que ya se hizo la revisión al abrir la app (ver runOpenPaymentCheck).
    if (paymentCheck.ready) {
      applyPaymentPeriods();
    }
    if (supabaseApi && typeof supabaseApi.saveData === 'function') {
      supabaseApi.saveData(state);
    } else {
      dataApi.saveState(state);
    }
    render();
  }

  // v0.9.51: guardado de una sesión o asistencia (Modo Grupo, circuitos, asistencia de Hoy) que
  // no pasa por persist(): también revisa los períodos de pago antes de guardar.
  function saveSessionState() {
    if (paymentCheck.ready) {
      applyPaymentPeriods();
    }
    dataApi.saveState(state);
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function slugifyTrainingPart(value) {
    return String(value || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'base';
  }

  function isCloudMode() {
    return Boolean(supabaseApi && typeof supabaseApi.isCloudEnabled === 'function' && supabaseApi.isCloudEnabled());
  }

  function isCloudSessionActive() {
    return Boolean(isCloudMode() && cloudUi.sessionActive && cloudUi.ownerId);
  }

  // "Sesión cloud" aquí significa la capa de tablas antiguas (cloud-data.js), hoy desactivada.
  // El inicio de sesión lo maneja auth-gate.js; los datos siguen solo en este dispositivo.
  async function refreshCloudSessionState() {
    if (!isCloudMode() || !cloudDataApi || typeof cloudDataApi.isAvailable !== 'function' || !cloudDataApi.isAvailable() || typeof cloudDataApi.getOwnerContext !== 'function') {
      cloudUi.sessionActive = false;
      cloudUi.ownerId = '';
      cloudUi.authUserId = '';
      return false;
    }

    const ownerContext = await cloudDataApi.getOwnerContext();
    if (ownerContext && !ownerContext.error && ownerContext.ownerId) {
      cloudUi.sessionActive = true;
      cloudUi.ownerId = ownerContext.ownerId;
      cloudUi.authUserId = ownerContext.authUserId || '';
      if (els.cloudModeBadge) {
        els.cloudModeBadge.textContent = 'Modo Cloud';
      }
      return true;
    }

    cloudUi.sessionActive = false;
    cloudUi.ownerId = '';
    cloudUi.authUserId = '';
    if (els.cloudModeBadge) {
      els.cloudModeBadge.textContent = 'Modo Local';
    }
    return false;
  }

  function normalizeClientRecord(client) {
    if (dataApi && typeof dataApi.normalizeClient === 'function') {
      return dataApi.normalizeClient(client);
    }
    return client;
  }

  function normalizePhoneDigits(value) {
    return String(value || '').replace(/\D/g, '');
  }

  function normalizeChileanPhoneForWhatsApp(value) {
    const digits = normalizePhoneDigits(value);
    if (!digits) {
      return '';
    }
    if (digits.startsWith('56') && digits.length >= 11) {
      return digits;
    }
    if (digits.length >= 8 && digits.length <= 9) {
      return `56${digits}`;
    }
    if (digits.startsWith('0')) {
      const withoutZero = digits.replace(/^0+/, '');
      return withoutZero ? `56${withoutZero}` : '';
    }
    return digits;
  }

  const SPORTS_GOAL_OPTIONS = ['ganancia_muscular', 'perdida_grasa', 'fuerza', 'acondicionamiento', 'salud_general', 'rendimiento', 'otro'];
  const EXPERIENCE_LEVEL_OPTIONS = ['principiante', 'intermedio', 'avanzado'];
  const CONSIDERATION_STATUS_OPTIONS = ['activa', 'en_observacion', 'resuelta'];
  const MOVEMENT_STATUS_OPTIONS = ['dominado', 'tolerado', 'en_aprendizaje', 'no_evaluado', 'adaptar', 'restringido'];

  function ensureSportsState() {
    if (!Array.isArray(state.sportsProfiles)) {
      state.sportsProfiles = [];
    }
    if (!Array.isArray(state.sportsConsiderations)) {
      state.sportsConsiderations = [];
    }
    if (!Array.isArray(state.movementStatuses)) {
      state.movementStatuses = [];
    }
  }

  function getSportsProfile(clientId) {
    ensureSportsState();
    return state.sportsProfiles.find((item) => item.clientId === clientId) || null;
  }

  function getSportsConsiderations(clientId) {
    ensureSportsState();
    return state.sportsConsiderations
      .filter((item) => item.clientId === clientId)
      .sort((a, b) => String(b.notedOn || '').localeCompare(String(a.notedOn || '')));
  }

  function getMovementStatuses(clientId) {
    ensureSportsState();
    return state.movementStatuses
      .filter((item) => item.clientId === clientId)
      .sort((a, b) => String(a.movementName || '').localeCompare(String(b.movementName || '')));
  }

  function normalizeMovementKey(value) {
    return String(value || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'movimiento';
  }

  function getSportsLabel(value) {
    const labels = {
      ganancia_muscular: 'Ganancia muscular',
      perdida_grasa: 'Pérdida de grasa',
      fuerza: 'Fuerza',
      acondicionamiento: 'Acondicionamiento',
      salud_general: 'Salud general',
      rendimiento: 'Rendimiento',
      otro: 'Otro',
      principiante: 'Principiante',
      intermedio: 'Intermedio',
      avanzado: 'Avanzado',
      activa: 'Activa',
      en_observacion: 'En observación',
      resuelta: 'Resuelta',
      dominado: 'DOMINADO',
      tolerado: 'TOLERADO',
      en_aprendizaje: 'EN_APRENDIZAJE',
      no_evaluado: 'NO_EVALUADO',
      adaptar: 'ADAPTAR',
      restringido: 'RESTRINGIDO'
    };
    return labels[value] || value || 'Sin dato';
  }

  function buildBestLoadEntries(clientId) {
    const bestByMovement = new Map();
    const sessions = sortSessionsByDateAsc(getTrainingSessionsByClient(clientId));
    sessions.forEach((session) => {
      getSessionExercises(session).forEach((exercise) => {
        getExerciseSets(exercise).forEach((setEntry) => {
          const weight = Number(setEntry.weight || 0);
          // Modo Grupo antes no pedía repeticiones (guardaba las del plan o 1): esas no se
          // muestran. Desde que se escriben por serie, el ejercicio trae programExerciseId.
          const reps = session.groupSessionId && !exercise.programExerciseId ? 0 : Number(setEntry.reps || 0);
          if (!Number.isFinite(weight) || weight <= 0) {
            return;
          }
          const key = normalizeMovementKey(exercise.exerciseName);
          const current = bestByMovement.get(key);
          if (!current || weight > current.weight || (weight === current.weight && reps > current.reps)) {
            bestByMovement.set(key, {
              movementName: exercise.exerciseName,
              weight,
              reps,
              date: session.date || ''
            });
          }
        });
      });
    });
    return Array.from(bestByMovement.values()).sort((a, b) => a.movementName.localeCompare(b.movementName));
  }

  function buildSportsSummary(profile) {
    return {
      primaryGoal: getSportsLabel(profile?.primaryGoal || 'otro'),
      experienceLevel: getSportsLabel(profile?.experienceLevel || 'principiante'),
      sessionsPerWeek: Number(profile?.sessionsPerWeek || 0),
      sessionDurationMinutes: Number(profile?.sessionDurationMinutes || 0)
    };
  }

  function renderSportsProfilePanel(client) {
    if (!client) {
      return '';
    }

    ensureSportsState();
    const profile = getSportsProfile(client.id);
    const considerations = getSportsConsiderations(client.id);
    const movements = getMovementStatuses(client.id);
    const bestLoads = buildBestLoadEntries(client.id);
    const summary = buildSportsSummary(profile);

    const optionMarkup = (options, selectedValue, allowEmpty = false, emptyLabel = 'Sin definir') => `${allowEmpty ? `<option value="">${emptyLabel}</option>` : ''}${options.map((value) => `<option value="${value}" ${selectedValue === value ? 'selected' : ''}>${escapeHtml(getSportsLabel(value))}</option>`).join('')}`;

    return `
      <section class="client-detail-inline sports-profile-inline" data-client-detail-panel="${escapeHtml(client.id)}" data-client-panel-type="sports" aria-label="Ficha deportiva de ${escapeHtml(getClientDisplayName(client))}">
      <div class="client-detail-card">
        <div class="section-title">
          <div>
            <h3>${escapeHtml(getClientDisplayName(client))}</h3>
            <div class="meta">Resumen rápido deportivo</div>
          </div>
          <button class="secondary small" type="button" data-client-sports="${client.id}" aria-expanded="true">Cerrar ficha deportiva</button>
        </div>
        <div class="client-detail-grid">
          <div><strong>Objetivo</strong><div class="meta">${escapeHtml(summary.primaryGoal)}</div></div>
          <div><strong>Nivel</strong><div class="meta">${escapeHtml(summary.experienceLevel)}</div></div>
          <div><strong>Frecuencia</strong><div class="meta">${summary.sessionsPerWeek || 0} sesiones/semana</div></div>
          <div><strong>Duración</strong><div class="meta">${summary.sessionDurationMinutes || 0} min</div></div>
        </div>
        <div class="inline-actions">
          <button class="secondary small" type="button" data-sports-open="profile">Editar resumen</button>
        </div>
      </div>

      <form id="sportsProfileForm" class="form-grid sports-subform hidden" data-sports-form="profile" data-client-id="${client.id}">
        <div class="section-title"><h3>Editar resumen</h3></div>
        <div class="row">
          <div>
            <label for="sportsPrimaryGoal">Objetivo principal</label>
            <select id="sportsPrimaryGoal" name="primaryGoal">${optionMarkup(SPORTS_GOAL_OPTIONS, profile?.primaryGoal || 'otro')}</select>
          </div>
          <div>
            <label for="sportsSecondaryGoal">Objetivo secundario</label>
            <select id="sportsSecondaryGoal" name="secondaryGoal">${optionMarkup(SPORTS_GOAL_OPTIONS, profile?.secondaryGoal || '', true)}</select>
          </div>
        </div>
        <div>
          <label for="sportsGoalNotes">Notas del objetivo</label>
          <textarea id="sportsGoalNotes" name="goalNotes">${escapeHtml(profile?.goalNotes || '')}</textarea>
        </div>
        <div class="row">
          <div>
            <label for="sportsExperienceLevel">Nivel</label>
            <select id="sportsExperienceLevel" name="experienceLevel">${optionMarkup(EXPERIENCE_LEVEL_OPTIONS, profile?.experienceLevel || 'principiante')}</select>
          </div>
          <div>
            <label for="sportsExperienceMonths">Meses entrenando aprox.</label>
            <input id="sportsExperienceMonths" name="experienceMonths" type="number" min="0" value="${Number(profile?.experienceMonths || 0)}">
          </div>
        </div>
        <div class="row">
          <div>
            <label for="sportsCoachStartDate">Inicio con el coach</label>
            <input id="sportsCoachStartDate" name="coachStartDate" type="date" value="${escapeHtml(profile?.coachStartDate || '')}">
          </div>
          <div>
            <label for="sportsSessionsPerWeek">Sesiones por semana</label>
            <input id="sportsSessionsPerWeek" name="sessionsPerWeek" type="number" min="0" max="14" value="${Number(profile?.sessionsPerWeek || 3)}">
          </div>
        </div>
        <div class="row">
          <div>
            <label for="sportsSessionDuration">Duración habitual (min)</label>
            <input id="sportsSessionDuration" name="sessionDurationMinutes" type="number" min="0" max="300" value="${Number(profile?.sessionDurationMinutes || 60)}">
          </div>
          <div>
            <label for="sportsCoachNotes">Notas del coach</label>
            <textarea id="sportsCoachNotes" name="coachNotes">${escapeHtml(profile?.coachNotes || '')}</textarea>
          </div>
        </div>
        <div class="inline-actions">
          <button class="secondary" type="button" data-sports-cancel="profile">Cancelar</button>
          <button class="primary" type="submit">Guardar</button>
        </div>
      </form>

      <div class="client-detail-card">
        <div class="section-title">
          <h3>Consideraciones</h3>
          <button class="secondary small" type="button" data-sports-open="consideration">+ Agregar consideración</button>
        </div>
        <form id="sportsConsiderationForm" class="form-grid sports-subform hidden" data-sports-form="consideration" data-client-id="${client.id}">
          <input type="hidden" name="considerationId" value="">
          <div class="row">
            <div>
              <label for="sportsConsiderationTitle">Título</label>
              <input id="sportsConsiderationTitle" name="title" type="text" required>
            </div>
            <div>
              <label for="sportsConsiderationStatus">Estado</label>
              <select id="sportsConsiderationStatus" name="status">${optionMarkup(CONSIDERATION_STATUS_OPTIONS, 'activa')}</select>
            </div>
          </div>
          <div>
            <label for="sportsConsiderationDescription">Descripción</label>
            <textarea id="sportsConsiderationDescription" name="description"></textarea>
          </div>
          <div class="row">
            <div>
              <label for="sportsConsiderationDate">Fecha</label>
              <input id="sportsConsiderationDate" name="notedOn" type="date" value="${getTodayLocalDate()}">
            </div>
            <div>
              <label for="sportsConsiderationReviewDate">Revisión</label>
              <input id="sportsConsiderationReviewDate" name="reviewDate" type="date">
            </div>
          </div>
          <div class="inline-actions">
            <button class="secondary" type="button" data-sports-cancel="consideration">Cancelar</button>
            <button class="primary" type="submit">Agregar consideración</button>
          </div>
        </form>
        ${(() => {
          const considerationItem = (item) => `
            <div class="training-set-item sports-compact-item">
              <div title="${escapeHtml(item.description || '')}">
                <strong>${escapeHtml(item.title)}</strong>
                <div class="meta">${escapeHtml(getSportsLabel(item.status))}${item.reviewDate ? ` · Revisar ${escapeHtml(formatClientDate(item.reviewDate))}` : ''}</div>
              </div>
              <button class="danger small" type="button" data-sports-consideration-delete="${item.id}">Eliminar</button>
            </div>`;
          const active = considerations.filter((item) => item.status !== 'resuelta');
          const resolved = considerations.filter((item) => item.status === 'resuelta');
          return `
            <div class="training-set-list">${active.length ? active.map(considerationItem).join('') : '<div class="muted">Sin consideraciones.</div>'}</div>
            ${resolved.length ? `<details class="sports-collapse"><summary>Resueltas <span class="pill">${resolved.length}</span></summary><div class="training-set-list">${resolved.map(considerationItem).join('')}</div></details>` : ''}`;
        })()}
      </div>

      <details class="client-detail-card sports-collapse">
        <summary>Evaluación de movimientos (opcional) <span class="pill">${movements.length}</span></summary>
        <div class="inline-actions">
          <button class="secondary small" type="button" data-sports-open="movement">+ Evaluar movimiento</button>
        </div>
        <form id="movementStatusForm" class="form-grid sports-subform hidden" data-sports-form="movement" data-client-id="${client.id}">
          <input type="hidden" name="movementStatusId" value="">
          <div class="row">
            <div>
              <label for="movementName">Ejercicio / movimiento</label>
              <input id="movementName" name="movementName" type="text" required>
            </div>
            <div>
              <label for="movementStatus">Estado</label>
              <select id="movementStatus" name="status">${optionMarkup(MOVEMENT_STATUS_OPTIONS, 'no_evaluado')}</select>
            </div>
          </div>
          <div class="row">
            <div>
              <label for="movementLastEvaluatedOn">Última evaluación</label>
              <input id="movementLastEvaluatedOn" name="lastEvaluatedOn" type="date" value="${getTodayLocalDate()}">
            </div>
            <div>
              <label for="movementEvaluated1rm">1RM evaluado (opcional)</label>
              <input id="movementEvaluated1rm" name="evaluated1rm" type="text" inputmode="decimal" autocomplete="off">
            </div>
          </div>
          <div>
            <label for="movementCoachNote">Nota del coach</label>
            <textarea id="movementCoachNote" name="coachNote"></textarea>
          </div>
          <div class="inline-actions">
            <button class="secondary" type="button" data-sports-cancel="movement">Cancelar</button>
            <button class="primary" type="submit">Guardar estado de movimiento</button>
          </div>
        </form>
        <div class="training-set-list">
          ${movements.length ? movements.map((item) => `
            <div class="training-set-item">
              <div>
                <strong>${escapeHtml(item.movementName)}</strong>
                <div class="meta">${escapeHtml(getSportsLabel(item.status))}${item.lastEvaluatedOn ? ` · ${escapeHtml(formatClientDate(item.lastEvaluatedOn))}` : ''}${item.evaluated1rm !== '' ? ` · 1RM evaluado ${Number(item.evaluated1rm)} kg` : ''}</div>
                <div class="meta">${escapeHtml(item.coachNote || '')}</div>
              </div>
              <button class="danger small" type="button" data-movement-status-delete="${item.id}">Eliminar</button>
            </div>`).join('') : '<div class="muted">Sin movimientos evaluados.</div>'}
        </div>
      </details>

      <div class="client-detail-card">
        <div class="section-title"><h3>Marcas</h3></div>
        <div class="training-set-list">
          ${bestLoads.length ? bestLoads.map((item) => `
            <div class="training-set-item">
              <div>
                <strong>${escapeHtml(item.movementName)}</strong>
                <div class="meta">Mejor carga registrada: ${Number(item.weight)} kg${Number(item.reps) > 0 ? ` × ${Number(item.reps)}` : ''}${item.date ? ` · ${escapeHtml(formatClientDate(item.date))}` : ''}</div>
              </div>
            </div>`).join('') : '<div class="muted">Aún no hay cargas registradas en el historial.</div>'}
        </div>
      </div>
      </section>`;
  }

  async function refreshSportsDataFromCloud() {
    ensureSportsState();
    const hasCloudSession = await refreshCloudSessionState();
    if (!hasCloudSession || !cloudDataApi) {
      return;
    }

    const [profilesResponse, considerationsResponse, movementStatusesResponse] = await Promise.all([
      typeof cloudDataApi.listSportsProfiles === 'function' ? cloudDataApi.listSportsProfiles() : Promise.resolve({ data: [], error: null }),
      typeof cloudDataApi.listSportsConsiderations === 'function' ? cloudDataApi.listSportsConsiderations() : Promise.resolve({ data: [], error: null }),
      typeof cloudDataApi.listMovementStatuses === 'function' ? cloudDataApi.listMovementStatuses() : Promise.resolve({ data: [], error: null })
    ]);

    if (Array.isArray(profilesResponse?.data) && dataApi.normalizeSportsProfile) {
      state.sportsProfiles = profilesResponse.data.map((item) => dataApi.normalizeSportsProfile(item));
    }
    if (Array.isArray(considerationsResponse?.data) && dataApi.normalizeSportsConsideration) {
      state.sportsConsiderations = considerationsResponse.data.map((item) => dataApi.normalizeSportsConsideration(item));
    }
    if (Array.isArray(movementStatusesResponse?.data) && dataApi.normalizeMovementStatus) {
      state.movementStatuses = movementStatusesResponse.data.map((item) => dataApi.normalizeMovementStatus(item));
    }
  }

  function isValidDateInput(value) {
    if (!value) {
      return true;
    }
    const date = new Date(`${value}T00:00:00`);
    return !Number.isNaN(date.getTime());
  }

  function formatClientDate(value) {
    if (!value) {
      return 'Sin fecha';
    }
    const date = new Date(`${value}T00:00:00`);
    if (Number.isNaN(date.getTime())) {
      return 'Sin fecha';
    }
    return date.toLocaleDateString('es-CL');
  }

  // Hoy en la hora local del equipo (data.js).
  function getTodayLocalDate() {
    return dataApi.localDateString();
  }

  function ensureDateValue(input) {
    if (!input || input.value) {
      return;
    }
    input.value = getTodayLocalDate();
  }

  // v0.9.66: en pausa esa fecha (de "Pausar" a la fecha de vuelta). Sin el campo, nunca.
  function isClientPausedOn(client, dateValue = getTodayLocalDate()) {
    return Boolean(pauseApi && client && pauseApi.isPaused(client, dateValue));
  }

  // v0.9.66: alumnos de las clases de una fecha (agenda, Hoy, Mi semana, Modo Grupo, avisos):
  // los activos de siempre, menos los que están en pausa ese día. Progreso, programas y la
  // Tarjeta del mes siguen con getActiveTrainingClients (una pausa no esconde su historia).
  function getClassClients(dateValue = getTodayLocalDate()) {
    return getActiveTrainingClients().filter((client) => !isClientPausedOn(client, dateValue));
  }

  function getActiveTrainingClients() {
    return (state.clients || []).filter((client) => {
      const clientStatus = String(client?.client_status || client?.status || 'active').toLowerCase();
      const paymentStatus = String(client?.payment_status || '').toLowerCase();
      const notInactive = client?.active !== false && clientStatus !== 'inactive' && clientStatus !== 'paused';
      const legacyIsActive = clientStatus === 'active' || clientStatus === 'paid' || clientStatus === 'pending' || paymentStatus === 'paid' || paymentStatus === 'pending' || paymentStatus === 'uncertain';
      return notInactive && legacyIsActive;
    });
  }

  function ensureTrainingsV08State() {
    if (!state.trainingsV08 || typeof state.trainingsV08 !== 'object') {
      state.trainingsV08 = { plans: [], sessions: [], programs: [], assignments: [] };
    }
    if (!Array.isArray(state.trainingsV08.sessions)) {
      state.trainingsV08.sessions = [];
    }
    if (!Array.isArray(state.trainingsV08.plans)) {
      state.trainingsV08.plans = [];
    }
    if (!Array.isArray(state.trainingsV08.programs)) {
      state.trainingsV08.programs = [];
    }
    if (!Array.isArray(state.trainingsV08.assignments)) {
      state.trainingsV08.assignments = [];
    }
    if (!state.trainingModelVersion) {
      state.trainingModelVersion = '0.8.0';
    }
  }

  function getTrainingSessionsByClient(clientId) {
    ensureTrainingsV08State();
    return (state.trainingsV08.sessions || []).filter((session) => session.clientId === clientId);
  }

  function createTemplateExerciseFromSource(exercise, index) {
    return {
      id: String(exercise?.id || dataApi.createId('tpl-exercise')),
      exerciseName: String(exercise?.exerciseName || 'Ejercicio'),
      order: Number(exercise?.order || index + 1),
      plannedSets: Math.max(1, Number(exercise?.plannedSets || 1)),
      plannedRepMin: Math.max(1, Number(exercise?.plannedRepMin || 1)),
      plannedRepMax: Math.max(Number(exercise?.plannedRepMin || 1), Number(exercise?.plannedRepMax || exercise?.plannedRepMin || 1)),
      targetWeight: Math.max(0, Number(exercise?.targetWeight || 0)),
      restSeconds: Math.max(1, Number(exercise?.restSeconds || 90)),
      coachNotes: String(exercise?.coachNotes || '')
    };
  }

  function normalizeTemplateExercises(exercises) {
    const list = Array.isArray(exercises) ? exercises : [];
    return list.map((exercise, index) => createTemplateExerciseFromSource(exercise, index)).sort((a, b) => Number(a.order || 0) - Number(b.order || 0)).map((exercise, index) => ({
      ...exercise,
      order: index + 1
    }));
  }

  function parseTemplateNotes(rawNotes) {
    if (!rawNotes) {
      return { notes: '', exercises: [] };
    }
    const value = String(rawNotes || '').trim();
    if (!value) {
      return { notes: '', exercises: [] };
    }
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.exercises)) {
        return {
          notes: String(parsed.notes || ''),
          exercises: normalizeTemplateExercises(parsed.exercises)
        };
      }
    } catch (_) {
      // Keep backward compatibility with plain text notes.
    }
    return { notes: value, exercises: [] };
  }

  function serializeTemplateNotes(template) {
    const payload = {
      notes: String(template?.notes || ''),
      exercises: normalizeTemplateExercises(template?.exercises || []).map((exercise) => ({
        exerciseName: exercise.exerciseName,
        order: exercise.order,
        plannedSets: exercise.plannedSets,
        plannedRepMin: exercise.plannedRepMin,
        plannedRepMax: exercise.plannedRepMax,
        targetWeight: exercise.targetWeight,
        restSeconds: exercise.restSeconds,
        coachNotes: exercise.coachNotes || ''
      }))
    };
    return JSON.stringify(payload);
  }

  function normalizeTrainingPlan(plan, index = 0) {
    const parsedNotes = parseTemplateNotes(plan?.notes);
    const fallbackName = `Plantilla ${index + 1}`;
    return {
      id: String(plan?.id || dataApi.createId('tx-plan')),
      clientId: String(plan?.clientId || plan?.client_id || ''),
      name: String(plan?.name || fallbackName),
      notes: parsedNotes.notes,
      active: plan?.active !== false,
      exercises: parsedNotes.exercises
    };
  }

  function getTemplateById(templateId) {
    ensureTrainingsV08State();
    return (state.trainingsV08.plans || []).find((template) => template.id === templateId) || null;
  }

  function getTrainingPrograms() {
    ensureTrainingsV08State();
    return Array.isArray(state.trainingsV08.programs) ? state.trainingsV08.programs : [];
  }

  function getTrainingProgramById(programId) {
    return getTrainingPrograms().find((program) => program.id === programId) || null;
  }

  function getTrainingAssignments() {
    ensureTrainingsV08State();
    return Array.isArray(state.trainingsV08.assignments) ? state.trainingsV08.assignments : [];
  }

  function getTrainingAssignmentsForClient(clientId) {
    return getTrainingAssignments().filter((assignment) => assignment.clientId === clientId);
  }

  function getActiveTrainingAssignment(clientId) {
    return getTrainingAssignmentsForClient(clientId)
      .filter((assignment) => assignment.status !== 'cancelled' && assignment.status !== 'completed')
      .sort((first, second) => String(second.updatedAt || '').localeCompare(String(first.updatedAt || '')))[0] || null;
  }

  function getSelectedTrainingProgramDay(clientId, assignment = getActiveTrainingAssignment(clientId)) {
    const days = Array.isArray(assignment?.days) ? assignment.days : [];
    if (!days.length) {
      return { day: null, index: -1 };
    }
    const client = getClientById(clientId);
    const selectedDayId = client?.last_training_program_id === assignment.id ? client.last_training_day_id : '';
    const index = days.findIndex((day) => day.id === selectedDayId);
    return { day: index >= 0 ? days[index] : null, index };
  }

  // Día de la semana (0 = domingo) con que empieza el nombre de un día del programa,
  // por ejemplo "Lunes — Piernas/Glúteos" o "Mié - Espalda". -1 si no empieza con uno.
  function getWeekdayFromProgramDayName(name) {
    const folded = String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const prefixes = [['domingo', 'dom'], ['lunes', 'lun'], ['martes', 'mar'], ['miercoles', 'mie'], ['jueves', 'jue'], ['viernes', 'vie'], ['sabado', 'sab']];
    return prefixes.findIndex(([full, short]) => folded.startsWith(full) || new RegExp(`^${short}\\b`).test(folded));
  }

  // Día del programa para Modo Grupo, en este orden:
  // 1) el elegido a mano en Modo Grupo; 2) el de la sesión de Modo Grupo que ya tiene en esa
  // fecha; 3) el que registró el alumno en esa fecha (B3.4: así no quedan dos sesiones el
  // mismo día); 4) el que empieza con el día de la semana de la fecha de sesión; 5) la
  // "Sesión del programa" elegida en Hoy; 6) el primer día con ejercicios. Así un alumno
  // con asignación activa siempre tiene un día.
  // date: la fecha de Modo Grupo; Hoy la usa con la fecha de hoy para mostrar el día de cada clase.
  function getGroupProgramDay(clientId, assignment, date = groupSessionUi.sessionDate || getTodayLocalDate()) {
    const days = Array.isArray(assignment?.days) ? assignment.days : [];
    const withExercises = (day) => Array.isArray(day?.exercises) && day.exercises.length > 0;
    const byId = (id) => days.findIndex((day) => day.id === id);
    const chosen = byId(groupSessionUi.dayChoices[clientId]);
    if (chosen >= 0) {
      return { day: days[chosen], index: chosen, reason: 'manual' };
    }
    const sameDate = getTrainingSessionsByClient(clientId).filter((session) => session.date === date && byId(session.programDayId) >= 0);
    const fromGroup = sameDate.find((session) => session.groupSessionId);
    if (fromGroup && withExercises(days[byId(fromGroup.programDayId)])) {
      return { day: days[byId(fromGroup.programDayId)], index: byId(fromGroup.programDayId), reason: 'session' };
    }
    const fromStudent = studentImportApi
      ? sameDate.find((session) => getSessionExercises(session).some((exercise) => (exercise.sets || []).some(studentImportApi.isStudentSet)))
      : null;
    if (fromStudent && withExercises(days[byId(fromStudent.programDayId)])) {
      return { day: days[byId(fromStudent.programDayId)], index: byId(fromStudent.programDayId), reason: 'student' };
    }
    const weekday = new Date(`${date}T12:00:00`).getDay();
    const byWeekday = days.findIndex((day) => withExercises(day) && getWeekdayFromProgramDayName(day.name) === weekday);
    if (byWeekday >= 0) {
      return { day: days[byWeekday], index: byWeekday, reason: 'weekday' };
    }
    const fromToday = getSelectedTrainingProgramDay(clientId, assignment);
    if (fromToday.day && withExercises(fromToday.day)) {
      return { day: fromToday.day, index: fromToday.index, reason: 'hoy' };
    }
    const first = days.findIndex(withExercises);
    return first >= 0 ? { day: days[first], index: first, reason: 'first' } : { day: null, index: -1, reason: 'none' };
  }

  // Repeticiones del plan para Modo Grupo; si faltan, "reps por definir" (no inventa "1-1").
  // v0.9.41: RIR objetivo de un ejercicio del programa. Vive en cada serie efectiva
  // (effectiveSets[].rir), que es lo que ya publica publish-core. null si ninguna lo tiene;
  // { min, max } si lo tienen (iguales o distintos entre series).
  function getProgramExerciseRirRange(exercise) {
    const rirs = (Array.isArray(exercise?.effectiveSets) ? exercise.effectiveSets : [])
      .map((entry) => entry?.rir)
      .filter((rir) => rir !== null && rir !== undefined && rir !== '' && Number.isFinite(Number(rir)))
      .map(Number);
    return rirs.length ? { min: Math.min(...rirs), max: Math.max(...rirs) } : null;
  }

  function formatProgramExerciseRir(exercise) {
    const range = getProgramExerciseRirRange(exercise);
    return range ? `RIR ${range.min === range.max ? range.min : `${range.min}-${range.max}`}` : '';
  }

  // Series efectivas con el RIR del editor: vacío lo quita de todas; un número lo pone en todas y,
  // si faltan series efectivas para llegar a las series del ejercicio, las agrega sin peso ni
  // repeticiones (así la publicación y la vista del alumno lo leen serie por serie).
  function applyRirToEffectiveSets(effectiveSets, totalSets, rir) {
    const list = (Array.isArray(effectiveSets) ? effectiveSets : []).map((entry) => ({ ...entry }));
    if (rir === null) {
      return list.map((entry) => ({ ...entry, rir: null }));
    }
    while (list.length < Math.max(1, Number(totalSets) || 1)) {
      list.push({ id: dataApi.createId('program-set'), label: `S${list.length + 1}`, weight: null, reps: null });
    }
    return list.map((entry) => ({ ...entry, rir }));
  }

  function getGroupRepsLabel(planExercise) {
    const min = Number(planExercise?.repMin ?? planExercise?.repRangeMin);
    const max = Number(planExercise?.repMax ?? planExercise?.repRangeMax);
    if (!Number.isFinite(min) || min <= 0) {
      return 'reps por definir';
    }
    const text = Number.isFinite(max) && max > min ? `${min}-${max}` : `${min}`;
    // v0.9.64: ejercicio por lado: "10-12 por lado".
    return setCheckApi ? setCheckApi.sideText(text, planExercise) : text;
  }

  // ---------------------------------------------------------------------------
  // Modo Grupo: rutina completa del día por alumno, una fila por ejercicio, cada
  // una con su propio "Confirmar". Las sesiones guardadas usan el mismo modelo:
  // una sesión por alumno y fecha con un ejercicio por cada fila confirmada.
  // Los cambios de ejercicio de UN alumno ("Cambiar ejercicio" y "Agregar ejercicio")
  // se guardan aparte en trainingsV08.clientOverrides (client-overrides-core.js) y se
  // aplican encima de su programa: el programa común y los demás alumnos no cambian.
  // ---------------------------------------------------------------------------

  // La lista se crea recién con el primer cambio: sin cambios, lo guardado no varía.
  function getClientOverrides({ create = false } = {}) {
    ensureTrainingsV08State();
    if (create && !Array.isArray(state.trainingsV08.clientOverrides)) {
      state.trainingsV08.clientOverrides = [];
    }
    return Array.isArray(state.trainingsV08.clientOverrides) ? state.trainingsV08.clientOverrides : [];
  }

  // Día del programa del alumno con sus cambios para una fecha ("solo hoy" de esa fecha y
  // "de aquí en adelante" desde esa fecha o antes). Nunca modifica la asignación.
  function getEffectiveProgramDay(clientId, assignment, day, date) {
    if (!overridesApi || !assignment || !day) {
      return day;
    }
    return overridesApi.applyToDay(day, getClientOverrides(), {
      clientId,
      programId: assignment.programId || '',
      assignmentId: assignment.id,
      date
    });
  }

  function getGroupDayContext(clientId) {
    const assignment = getActiveTrainingAssignment(clientId);
    if (!assignment) {
      return null;
    }
    const { day: programDay, index: dayIndex } = getGroupProgramDay(clientId, assignment);
    const day = getEffectiveProgramDay(clientId, assignment, programDay, groupSessionUi.sessionDate);
    const exercises = Array.isArray(day?.exercises) ? day.exercises : [];
    // v0.9.45: un día puede tener solo un circuito (sin ejercicios).
    const hasCircuit = Boolean(blocksApi?.circuitsOf && day && blocksApi.circuitsOf(day).length);
    if (!day || (!exercises.length && !hasCircuit)) {
      return null;
    }
    return { assignment, day, dayIndex, exercises };
  }

  // Series de la rutina para Modo Grupo (1 a 10); si la rutina no dice, 3.
  const GROUP_MAX_SETS = 10;
  function getGroupPlannedSets(planExercise) {
    const sets = Math.round(Number(planExercise?.sets ?? planExercise?.plannedSets));
    return Number.isFinite(sets) && sets >= 1 ? Math.min(sets, GROUP_MAX_SETS) : 3;
  }

  function getGroupDraft(clientId, planExercise) {
    const key = `${clientId}::${planExercise.id}`;
    if (!groupSessionUi.drafts[key]) {
      // setCount vale solo para esta sesión: "+ serie" y "− serie" no tocan la rutina.
      // Una casilla existe recién cuando el entrenador la toca: mientras no, se ve lo que
      // registró el alumno (B3.4).
      groupSessionUi.drafts[key] = {
        setCount: getGroupPlannedSets(planExercise),
        decision: '',
        proposedWeight: String(Number(planExercise.targetWeight || 0)),
        error: ''
      };
    }
    // v0.9.44: un ejercicio por tiempo se anota en segundos (s1Seconds…); group-round-core lo lee de aquí.
    const draft = groupSessionUi.drafts[key];
    if (isTimedExercise(planExercise)) {
      draft.measure = 'time';
    } else if (draft.measure) {
      delete draft.measure;
    }
    return draft;
  }

  // v0.9.44: ¿el cierre de ronda pide RIR? Un ejercicio por tiempo, solo si el programa lo pide.
  function groupAsksRir(planExercise) {
    return !isTimedExercise(planExercise) || Boolean(getProgramExerciseRirRange(planExercise));
  }

  function getGroupSessionId() {
    const selectedIds = [...groupSessionUi.selectedClientIds].sort();
    return `group-${groupSessionUi.sessionDate}-${selectedIds.join('-')}`;
  }

  // Sesión de Modo Grupo del alumno en la fecha (la de este grupo o, si no, cualquiera).
  function findGroupSessionForClient(clientId) {
    const sessions = getTrainingSessionsByClient(clientId).filter((session) => session.groupSessionId && session.date === groupSessionUi.sessionDate);
    return sessions.find((session) => session.groupSessionId === getGroupSessionId()) || sessions[0] || null;
  }

  // Ejercicio del plan ya confirmado en la fecha (evita duplicar al confirmar dos veces).
  // B3.4: si tiene series del alumno sin revisar, todavía no está confirmado.
  function findConfirmedGroupExercise(clientId, planExerciseId) {
    // v0.9.63: mientras se corrige ("Corregir"), el ejercicio vuelve a estar abierto.
    if (findCorrectingGroupExercise(clientId, planExerciseId)) {
      return null;
    }
    return findSavedGroupExercise(clientId, planExerciseId);
  }

  // Lo guardado en la fecha (esté o no abierto para corregir).
  function findSavedGroupExercise(clientId, planExerciseId) {
    for (const session of getTrainingSessionsByClient(clientId)) {
      if (!session.groupSessionId || session.date !== groupSessionUi.sessionDate) {
        continue;
      }
      const exercise = getSessionExercises(session).find((item) => item.programExerciseId === planExerciseId);
      if (exercise) {
        return coachSetsApi?.hasUnreviewedStudentSets(exercise) ? null : { session, exercise };
      }
    }
    return null;
  }

  // v0.9.63: ejercicio guardado que se está corrigiendo ({ session, exercise }) o null. Lo marca el
  // borrador (correcting = id del ejercicio de la sesión), así sobrevive a recargar la página.
  function findCorrectingGroupExercise(clientId, planExerciseId) {
    const exerciseId = groupSessionUi.drafts[`${clientId}::${planExerciseId}`]?.correcting;
    if (!exerciseId) {
      return null;
    }
    for (const session of getTrainingSessionsByClient(clientId)) {
      if (session.date !== groupSessionUi.sessionDate) {
        continue;
      }
      const exercise = getSessionExercises(session).find((item) => item.id === exerciseId && item.programExerciseId === planExerciseId);
      if (exercise) {
        return { session, exercise };
      }
    }
    return null;
  }

  // ---- B3.4: lo que registró el alumno en Modo Grupo ----

  // Ejercicio del alumno en la fecha y día de Modo Grupo (en la sesión que trajo "Traer
  // registros" o en la de Modo Grupo), si tiene series suyas sin revisar.
  function findGroupStudentExercise(clientId, dayId, planExerciseId) {
    if (!coachSetsApi) {
      return null;
    }
    for (const session of getTrainingSessionsByClient(clientId)) {
      if (session.date !== groupSessionUi.sessionDate || session.programDayId !== dayId) {
        continue;
      }
      const exercise = getSessionExercises(session).find((item) => item.programExerciseId === planExerciseId && coachSetsApi.hasUnreviewedStudentSets(item));
      if (exercise) {
        return { session, exercise };
      }
    }
    return null;
  }

  // Prellenado del alumno: { values, studentRir } o null.
  function getGroupStudentPrefill(clientId, context, planExercise) {
    const found = context ? findGroupStudentExercise(clientId, context.day.id, planExercise.id) : null;
    return found ? coachSetsApi.prefillValues(found.exercise) : null;
  }

  // Lo que se ve y se confirma: lo escrito por el entrenador encima de lo del alumno.
  function getResolvedGroupDraft(clientId, context, planExercise) {
    const draft = getGroupDraft(clientId, planExercise);
    const prefill = getGroupStudentPrefill(clientId, context, planExercise);
    return prefill ? coachSetsApi.resolveDraft(draft, prefill.values, GROUP_MAX_SETS) : draft;
  }

  // "Registrado por Ana" (gris) y su sensación junto al RIR.
  function renderGroupStudentLogged(client, prefill) {
    if (!prefill) {
      return { line: '', feel: '' };
    }
    const feelFromRir = window.VALHALLA.studentView?.format?.feelFromRir;
    const feel = prefill.studentRir !== null && feelFromRir ? feelFromRir(prefill.studentRir) : '';
    return {
      line: `<p class="meta group-student-logged" data-group-student-logged>Registrado por ${escapeHtml(getClientFirstName(client))}</p>`,
      feel: feel ? `<span class="meta group-student-feel" data-group-student-feel title="Se sintió: ${escapeHtml(feel)}"><span class="group-student-feel-label">Se sintió: </span>${escapeHtml(feel)}</span>` : ''
    };
  }

  function getClientFirstName(client) {
    return String(client ? getClientDisplayName(client) : 'Alumno').trim().split(/\s+/)[0] || 'Alumno';
  }

  // "lun 5 oct" (fecha corta para Modo Grupo).
  function formatGroupShortDate(value) {
    const date = new Date(`${value}T12:00:00`);
    if (!value || Number.isNaN(date.getTime())) {
      return 'sin fecha';
    }
    const weekdays = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    return `${weekdays[date.getDay()]} ${date.getDate()} ${months[date.getMonth()]}`;
  }

  // Sesiones del alumno antes de la fecha, de la más reciente a la más antigua.
  function getGroupSessionsBefore(clientId, beforeDate) {
    return sortSessionsByDateAsc(getTrainingSessionsByClient(clientId).filter((session) => session.date && session.date < beforeDate)).reverse();
  }

  // Series efectivas hechas (la misma regla que countExerciseSets).
  function getGroupEffectiveSets(exercise) {
    return getExerciseSets(exercise).filter((setEntry) => getSetType(setEntry) === 'S' && setEntry.completed !== false);
  }

  // Última vez que el alumno hizo el ejercicio antes de la fecha de la sesión, con al
  // menos una serie efectiva. Coincide por ejercicio de la biblioteca o por nombre.
  function findLastGroupPerformance(clientId, planExercise, beforeDate) {
    const libraryId = planExercise?.libraryExerciseId || '';
    const name = labelsApi.fold(planExercise?.exerciseName);
    // v0.9.44: por tiempo solo se compara con lo hecho por tiempo (y viceversa).
    const timed = isTimedExercise(planExercise);
    for (const session of getGroupSessionsBefore(clientId, beforeDate)) {
      const matches = getSessionExercises(session).filter((exercise) =>
        ((libraryId && exercise.libraryExerciseId === libraryId) || (name && labelsApi.fold(exercise.exerciseName) === name))
        && isTimedExercise(exercise) === timed
        && countExerciseSets(exercise) > 0);
      if (matches.length) {
        return { session, exercise: matches[matches.length - 1] };
      }
    }
    return null;
  }

  // "70 kg × 8, 8, 7 · RIR 2". Series seguidas con el mismo peso van juntas; si el peso
  // cambia: "60 kg × 8 / 65 kg × 6". Repeticiones sin dato: "—".
  function formatGroupSetsSummary(exercise) {
    const sets = getGroupEffectiveSets(exercise);
    if (isTimedExercise(exercise)) {
      const withRirTime = sets.slice().reverse().find((setEntry) => setEntry.rir !== null && setEntry.rir !== undefined && setEntry.rir !== '' && Number.isFinite(Number(setEntry.rir)));
      return `${blocksApi.summarizeSeconds(sets.map((setEntry) => setEntry.seconds)) || '—'}${withRirTime ? ` · RIR ${Number(withRirTime.rir)}` : ''}`;
    }
    const groups = [];
    sets.forEach((setEntry) => {
      const weight = Number(setEntry.weight || 0);
      const reps = setEntry.reps === null || setEntry.reps === undefined || setEntry.reps === '' ? '—' : String(Number(setEntry.reps));
      const last = groups[groups.length - 1];
      if (last && last.weight === weight) {
        last.reps.push(reps);
      } else {
        groups.push({ weight, reps: [reps] });
      }
    });
    const withRir = sets.slice().reverse().find((setEntry) => setEntry.rir !== null && setEntry.rir !== undefined && setEntry.rir !== '' && Number.isFinite(Number(setEntry.rir)));
    return `${groups.map((group) => `${group.weight} kg × ${group.reps.join(', ')}`).join(' / ')}${withRir ? ` · RIR ${Number(withRir.rir)}` : ''}`;
  }

  function formatLastGroupPerformance(found) {
    if (!found) {
      return '';
    }
    const comment = found.exercise.comment?.text ? ` · 💬 ${found.exercise.comment.text}` : '';
    return `Última vez (${formatGroupShortDate(found.session.date)}): ${formatGroupSetsSummary(found.exercise)}${comment}`;
  }

  // Sesiones anteriores del mismo día del programa (por id del día o, si cambió, por
  // nombre), con al menos una serie efectiva. De la más reciente a la más antigua.
  function getPreviousGroupDaySessions(clientId, day) {
    const dayName = labelsApi.fold(day?.name);
    return getGroupSessionsBefore(clientId, groupSessionUi.sessionDate).filter((session) =>
      (session.programDayId === day?.id || (dayName && labelsApi.fold(session.programDayName) === dayName))
      && getSessionExercises(session).some((exercise) => countExerciseSets(exercise) > 0));
  }

  // Sesión anterior en solo lectura: sin campos ni botones que guarden.
  function renderGroupHistory(clientId, context) {
    const sessions = getPreviousGroupDaySessions(clientId, context.day);
    const index = Math.min(groupSessionUi.history[clientId] ?? 0, Math.max(sessions.length - 1, 0));
    const session = sessions[index];
    const attrs = `data-client-id="${escapeHtml(clientId)}"`;
    if (!session) {
      return `<div class="group-history" data-group-history="${escapeHtml(clientId)}"><p class="muted">No hay sesiones anteriores de este día.</p><button class="secondary small" type="button" data-group-history-today ${attrs}>Volver a hoy</button></div>`;
    }
    const exercises = getSessionExercises(session).map((exercise) => {
      const effective = countExerciseSets(exercise);
      const approximations = countExerciseSets(exercise, { type: 'A' });
      return `
        <li class="group-history-ex">
          <strong>${escapeHtml(exercise.exerciseName || 'Ejercicio')}</strong>
          <span class="meta">${effective ? escapeHtml(formatGroupSetsSummary(exercise)) : 'Sin series efectivas'}${approximations ? ` · ${approximations} aprox.` : ''}</span>
          ${exercise.comment?.text ? `<span class="meta group-history-comment" data-group-history-comment>💬 ${escapeHtml(exercise.comment.text)}</span>` : ''}
        </li>`;
    }).join('');
    return `
      <div class="group-history" data-group-history="${escapeHtml(clientId)}" aria-label="Sesión anterior, solo lectura">
        <div class="group-history-nav">
          <button class="secondary small" type="button" data-group-history-step="older" ${attrs} ${index >= sessions.length - 1 ? 'disabled' : ''} aria-label="Sesión más antigua">◀</button>
          <div class="group-history-title">
            <strong>${escapeHtml(formatGroupShortDate(session.date))}</strong>
            <span class="meta">${escapeHtml(session.programDayName || context.day.name || 'Sesión')} · ${index + 1} de ${sessions.length}</span>
          </div>
          <button class="secondary small" type="button" data-group-history-step="newer" ${attrs} ${index <= 0 ? 'disabled' : ''} aria-label="Sesión más reciente">▶</button>
        </div>
        <p class="meta group-history-readonly">Solo lectura</p>
        ${getSessionSwapReasons(clientId, session.date).map((item) => `<p class="meta group-history-reason" data-group-history-reason>${escapeHtml(item.text)} · ${escapeHtml(item.swap)}</p>`).join('')}
        <ul class="group-history-list">${exercises}</ul>
        <button class="primary small" type="button" data-group-history-today ${attrs}>Volver a hoy</button>
      </div>`;
  }

  // ---- Galería para cambiar o agregar un ejercicio a UN alumno ----

  function openGroupPicker(clientId, mode, targetExerciseId = '') {
    const context = getGroupDayContext(clientId);
    const target = mode === 'replace' ? context?.exercises.find((exercise) => exercise.id === targetExerciseId) : null;
    if (!context || (mode === 'replace' && !target)) {
      return;
    }
    groupSessionUi.picker = {
      clientId,
      mode,
      targetExerciseId: target ? target.id : '',
      screen: 'browse',
      category: '',
      search: '',
      exerciseId: '',
      sets: String(target ? getGroupPlannedSets(target) : 3),
      reps: target && getGroupRepsLabel(target) !== 'reps por definir' ? getGroupRepsLabel(target) : '',
      weight: '',
      error: '',
      // v0.9.53: motivo opcional del cambio (solo al cambiar, no al agregar).
      reason: { kind: '', zones: [], side: '', note: '' }
    };
    delete groupSessionUi.clientNotices[clientId];
    renderTrainingGroupMode();
  }

  // ---- v0.9.53 · Motivo del cambio y reemplazos sugeridos (swap-reason-core.js) ----

  // Motivo elegido en el selector, ya normalizado (null = sin motivo).
  function getGroupPickerReason(picker) {
    return swapReasonApi && picker?.mode === 'replace' ? swapReasonApi.normalizeReason(picker.reason) : null;
  }

  function findClientOverride(overrideId) {
    return overrideId ? getClientOverrides().find((item) => item.id === overrideId) || null : null;
  }

  // Etiqueta "Molestia: rodilla der." de un ejercicio cambiado, mientras dure el cambio.
  function renderGroupReasonTag(planExercise) {
    const override = planExercise?.overrideId && swapReasonApi ? findClientOverride(planExercise.overrideId) : null;
    const text = override ? swapReasonApi.tagText(override.reason) : '';
    return text ? `<span class="tag warn group-reason-tag" data-group-reason-tag>${escapeHtml(text)}</span>` : '';
  }

  // Cambios con motivo hechos ese día para el alumno (Historial y Progreso).
  function getSessionSwapReasons(clientId, date) {
    if (!swapReasonApi || !date) {
      return [];
    }
    return getClientOverrides()
      .filter((item) => item && item.clientId === clientId && item.kind === 'replace' && item.date === date && swapReasonApi.normalizeReason(item.reason))
      .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')))
      .map((item) => ({
        override: item,
        text: swapReasonApi.historyText(item.reason),
        swap: `${item.replacedExerciseName || 'Ejercicio'} → ${item.exercise?.exerciseName || 'Ejercicio'}`
      }));
  }

  // Fechas en que el alumno entrenó (con series o circuito), para el aviso de Hoy.
  // v0.9.59: sin el Entrenamiento libre (no es una clase; Hoy no cambia).
  function getClientWorkDates(clientId) {
    return getTrainingSessionsByClient(clientId).filter((session) => session.date && sessionHasWork(session) && !isFreeTrainingSession(session)).map((session) => session.date);
  }

  function renderGroupReasonPicker(picker) {
    const reason = picker.reason || { kind: '', zones: [], side: '', note: '' };
    const chip = (attr, value, label, on) => `<button class="gp-chip${on ? ' is-on' : ''}" type="button" ${attr}="${escapeHtml(value)}" aria-pressed="${on}">${escapeHtml(label)}</button>`;
    const kinds = swapReasonApi.KINDS.map((kind) => chip('data-group-reason-kind', kind, swapReasonApi.KIND_LABELS[kind], reason.kind === kind)).join('');
    const pain = reason.kind === 'pain';
    const zones = pain ? swapReasonApi.PAIN_ZONES.map((zone) => chip('data-group-reason-zone', zone.key, zone.label, reason.zones.includes(zone.key))).join('') : '';
    const sides = pain && swapReasonApi.hasSidedZone(reason.zones)
      ? swapReasonApi.SIDES.map((side) => chip('data-group-reason-side', side, swapReasonApi.SIDE_LABELS[side], reason.side === side)).join('')
      : '';
    const note = pain || reason.kind === 'other'
      ? `<label class="gp-note">Nota<input type="text" maxlength="${swapReasonApi.NOTE_MAX}" data-group-reason-note value="${escapeHtml(reason.note || '')}" placeholder="${pain ? 'Ej.: duele al bajar' : 'Opcional'}"></label>`
      : '';
    return `
      <div class="gp-reason" data-group-reason>
        <p class="gp-label">Motivo <span class="meta">(opcional)</span></p>
        <div class="gp-chips" role="group" aria-label="Motivo">${kinds}</div>
        ${zones ? `<div class="gp-chips" role="group" aria-label="Dónde" data-group-reason-zones>${zones}</div>` : ''}
        ${sides ? `<div class="gp-chips gp-sides" role="group" aria-label="Lado" data-group-reason-sides>${sides}</div>` : ''}
        ${note}
      </div>`;
  }

  // Reemplazos de la misma zona muscular que el original, con su mini figura. Con molestia,
  // los de la lista "al final" (swap-reason-core.js) van después y marcados.
  function getGroupSwapSuggestions(target, picker) {
    const map = prMuscleMap();
    if (!swapReasonApi || !map || !target) {
      return [];
    }
    const library = Array.isArray(state.exerciseLibrary) ? state.exerciseLibrary : [];
    const catalog = getRoutineExerciseCatalog();
    const candidates = Object.keys(catalog).flatMap((key) => catalog[key] || []).map((entry) => {
      const item = library.find((libraryItem) => libraryItem && libraryItem.id === entry.id) || entry;
      return { id: entry.id, name: entry.name, zones: prZones(item, entry.name) };
    });
    return swapReasonApi.suggest({
      candidates,
      original: prZones(prLibraryItem(target), target.exerciseName),
      reason: getGroupPickerReason(picker),
      excludeIds: [target.libraryExerciseId, prLibraryItem(target)?.id]
    });
  }

  function renderGroupSwapSuggestions(target, picker) {
    const items = getGroupSwapSuggestions(target, picker);
    const map = prMuscleMap();
    if (!items.length) {
      return '<p class="meta gp-suggest-empty" data-group-suggest-empty>Sin sugerencias de la misma zona: busca en la biblioteca.</p>';
    }
    const zoneLabel = (key) => swapReasonApi.PAIN_ZONES.find((zone) => zone.key === key)?.text || key;
    return `
      <p class="gp-label">Misma zona</p>
      <div class="gp-suggest" data-group-suggest>
        ${items.map((item) => `
          <button class="gp-suggest-item${item.caution ? ' is-caution' : ''}" type="button" data-group-picker-pick="${escapeHtml(item.id)}" data-group-suggest-item${item.caution ? ` data-caution="${escapeHtml(item.caution)}"` : ''}>
            ${map.figureHtml(item.zones, 'sw') || '<span class="gp-fig-empty" aria-hidden="true"></span>'}
            <span class="gp-suggest-text">
              <strong>${escapeHtml(item.name)}</strong>
              <small>${item.caution ? `Ojo con la ${escapeHtml(zoneLabel(item.caution))}` : escapeHtml(map.mainLabel(item.zones) || '')}</small>
            </span>
          </button>`).join('')}
      </div>`;
  }

  // Clic en un chip del motivo. Devuelve true si lo manejó.
  function handleGroupReasonClick(target, picker) {
    const reason = picker.reason || (picker.reason = { kind: '', zones: [], side: '', note: '' });
    const kindButton = target.closest('[data-group-reason-kind]');
    if (kindButton) {
      const kind = kindButton.getAttribute('data-group-reason-kind');
      reason.kind = reason.kind === kind ? '' : kind;
      return true;
    }
    const zoneButton = target.closest('[data-group-reason-zone]');
    if (zoneButton) {
      const zone = zoneButton.getAttribute('data-group-reason-zone');
      reason.zones = reason.zones.includes(zone) ? reason.zones.filter((item) => item !== zone) : [...reason.zones, zone];
      return true;
    }
    const sideButton = target.closest('[data-group-reason-side]');
    if (sideButton) {
      const side = sideButton.getAttribute('data-group-reason-side');
      reason.side = reason.side === side ? '' : side;
      return true;
    }
    return false;
  }

  function renderGroupPickerResults() {
    const picker = groupSessionUi.picker;
    const catalog = getRoutineExerciseCatalog();
    const search = labelsApi.fold(picker.search);
    const pickButton = (exercise, showCategory) => `<button class="planning-exercise-pick-btn" type="button" data-group-picker-pick="${escapeHtml(exercise.id || '')}">${escapeHtml(exercise.name || 'Ejercicio')}${showCategory ? ` <span class="planning-category-count">${escapeHtml(exercise.category || '')}</span>` : ''}</button>`;
    if (search) {
      const found = Object.keys(catalog).flatMap((key) => catalog[key] || [])
        .filter((exercise) => String(exercise.searchText || labelsApi.fold(exercise.name)).includes(search))
        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'es', { sensitivity: 'base' }));
      return `<div class="planning-category-grid">${found.length ? found.map((exercise) => pickButton(exercise, true)).join('') : '<div class="muted">No hay ejercicios con ese nombre en la biblioteca.</div>'}</div>`;
    }
    if (picker.category) {
      const items = catalog[picker.category] || [];
      return `
        <div class="section-title compact">
          <button class="ghost small" type="button" data-group-picker-categories>← Categorías</button>
          <strong>${escapeHtml(picker.category)} (${items.length})</strong>
        </div>
        <div class="planning-category-grid">${items.length ? items.map((exercise) => pickButton(exercise, false)).join('') : '<div class="muted">No hay ejercicios en esta categoría.</div>'}</div>`;
    }
    return `<div class="planning-category-grid">${Object.keys(catalog).map((category) => `<button class="planning-category-btn" type="button" data-group-picker-category="${escapeHtml(category)}">${escapeHtml(category)} <span class="planning-category-count">${(catalog[category] || []).length}</span></button>`).join('')}</div>`;
  }

  // Lo escrito y sin confirmar de un ejercicio, para no perderlo al cambiarlo.
  function groupDraftHasData(draft) {
    if (!draft) {
      return false;
    }
    return Boolean(draft.comment) || String(draft.warmups || '').trim() !== '' || Array.from({ length: draft.setCount }, (_, index) => index + 1)
      .some((n) => [`s${n}Weight`, `s${n}Reps`, `s${n}Seconds`].some((key) => String(draft[key] ?? '').trim() !== ''));
  }

  function renderGroupPicker(clientId, context) {
    const picker = groupSessionUi.picker;
    const client = getClientById(clientId);
    const first = escapeHtml(getClientFirstName(client));
    const target = picker.mode === 'replace' ? context.exercises.find((exercise) => exercise.id === picker.targetExerciseId) : null;
    const title = target ? `Cambiar ${escapeHtml(target.exerciseName || 'ejercicio')}` : 'Agregar ejercicio';
    const chosen = picker.exerciseId ? findRoutineExercise(picker.exerciseId) : null;
    let body = '';
    if (picker.screen === 'browse') {
      body = `
        ${target && swapReasonApi ? renderGroupReasonPicker(picker) + renderGroupSwapSuggestions(target, picker) : ''}
        ${target && swapReasonApi ? '<p class="gp-label">Buscar en la biblioteca</p>' : ''}
        <div class="planning-search-wrap">
          <input type="search" data-group-picker-field="search" value="${escapeHtml(picker.search)}" placeholder="Buscar en toda la biblioteca..." aria-label="Buscar ejercicio">
        </div>
        <div data-group-picker-results>${renderGroupPickerResults()}</div>`;
    } else if (picker.screen === 'form') {
      const pickerField = (name, label, type, extra) => `<label>${label}<input type="${type}" ${extra} data-group-picker-field="${name}" value="${escapeHtml(picker[name] ?? '')}"></label>`;
      body = `
        <div class="group-picker-chosen"><strong>${escapeHtml(chosen?.name || 'Ejercicio')}</strong><button class="ghost small" type="button" data-group-picker-browse>Elegir otro</button></div>
        <div class="group-picker-form">
          ${pickerField('sets', 'Series', 'number', 'min="1" max="10" step="1" inputmode="numeric"')}
          ${pickerField('reps', 'Repeticiones', 'text', 'inputmode="numeric" placeholder="8-10"')}
          ${pickerField('weight', 'Peso (kg)', 'text', 'inputmode="decimal" autocomplete="off" placeholder="kg"')}
        </div>
        <p class="group-confirm-error${picker.error ? '' : ' hidden'}" role="alert">${escapeHtml(picker.error)}</p>
        <button class="primary" type="button" data-group-picker-confirm>Confirmar</button>`;
    } else if (picker.screen === 'scope') {
      const keepsSeries = target && !findConfirmedGroupExercise(clientId, target.id) && groupDraftHasData(groupSessionUi.drafts[`${clientId}::${target.id}`]);
      const reasonText = swapReasonApi ? swapReasonApi.tagText(getGroupPickerReason(picker)) : '';
      body = `
        <p><strong>${escapeHtml(chosen?.name || 'Ejercicio')}</strong> · ${escapeHtml(picker.sets)} × ${escapeHtml(picker.reps)} · ${escapeHtml(showDecimal(picker.weight) || picker.weight)} kg</p>
        ${reasonText ? `<p class="meta" data-group-picker-reason>Motivo: ${escapeHtml(reasonText)}</p>` : ''}
        <p class="group-picker-question">¿Para cuándo?</p>
        <div class="group-picker-scope" role="group" aria-label="Para cuándo">
          <button class="primary" type="button" data-group-picker-scope="today">Solo hoy</button>
          <button class="secondary" type="button" data-group-picker-scope="forward">De aquí en adelante</button>
        </div>
        <p class="meta">Solo hoy: cambia esta sesión; el programa de ${first} no se toca. De aquí en adelante: cambia también sus próximas sesiones de "${escapeHtml(context.day.name || 'este día')}". Los demás alumnos no cambian.</p>
        ${keepsSeries ? `<p class="meta">Las series ya escritas de ${escapeHtml(target.exerciseName || 'este ejercicio')} se guardan en su historial.</p>` : ''}
        <button class="ghost small" type="button" data-group-picker-edit>← Volver</button>`;
    }
    return `
      <div class="group-picker" data-group-picker="${escapeHtml(clientId)}">
        <div class="section-title compact">
          <strong>${title} · ${first}</strong>
          <button class="ghost small" type="button" data-group-picker-cancel>Cancelar</button>
        </div>
        ${body}
      </div>`;
  }

  function handleGroupPickerClick(target) {
    const picker = groupSessionUi.picker;
    if (!picker) {
      return false;
    }
    const button = (selector) => target.closest(selector);
    if (handleGroupReasonClick(target, picker)) {
      renderTrainingGroupMode();
      return true;
    }
    if (button('[data-group-picker-cancel]')) {
      groupSessionUi.picker = null;
    } else if (button('[data-group-picker-category]')) {
      picker.category = button('[data-group-picker-category]').getAttribute('data-group-picker-category');
    } else if (button('[data-group-picker-categories]')) {
      picker.category = '';
    } else if (button('[data-group-picker-pick]')) {
      picker.exerciseId = button('[data-group-picker-pick]').getAttribute('data-group-picker-pick');
      picker.screen = 'form';
      picker.error = '';
    } else if (button('[data-group-picker-browse]')) {
      picker.screen = 'browse';
    } else if (button('[data-group-picker-confirm]')) {
      const checked = overridesApi.validateInput(picker);
      picker.error = checked.error || '';
      if (!checked.error) {
        picker.screen = 'scope';
      }
    } else if (button('[data-group-picker-edit]')) {
      picker.screen = 'form';
    } else if (button('[data-group-picker-scope]')) {
      applyGroupExerciseChange(button('[data-group-picker-scope]').getAttribute('data-group-picker-scope'));
      return true;
    } else {
      return false;
    }
    renderTrainingGroupMode();
    return true;
  }

  // Aviso del punto 6: un cambio "de aquí en adelante" se ve en la app del alumno solo
  // después de volver a publicar.
  function getGroupPublishReminder(clientId) {
    const publishApi = window.VALHALLA.publish;
    if (!publishApi?.isPublished) {
      return '';
    }
    const published = publishApi.isPublished(clientId);
    if (published === true) {
      return ' Tiene programa publicado: vuelve a publicarlo para que lo vea.';
    }
    return published === null ? ' Si tiene programa publicado, vuelve a publicarlo para que lo vea.' : '';
  }

  function applyGroupExerciseChange(scope) {
    const picker = groupSessionUi.picker;
    const context = picker ? getGroupDayContext(picker.clientId) : null;
    const checked = picker ? overridesApi.validateInput(picker) : { error: 'sin datos' };
    const libraryExercise = picker?.exerciseId ? findRoutineExercise(picker.exerciseId) : null;
    const replaced = picker?.mode === 'replace' ? context?.exercises.find((exercise) => exercise.id === picker.targetExerciseId) : null;
    if (!context || checked.error || !libraryExercise || (picker.mode === 'replace' && !replaced)) {
      if (picker) {
        picker.screen = 'form';
        picker.error = checked.error || 'Elige un ejercicio de la galería';
      }
      renderTrainingGroupMode();
      return;
    }
    const { clientId } = picker;
    const client = getClientById(clientId);
    // 5) Lo escrito y sin confirmar del ejercicio que se cambia queda en su historial.
    const keptSession = replaced ? saveGroupDraftToHistory(clientId, context, replaced) : null;
    const override = overridesApi.createOverride({
      createId: dataApi.createId,
      client: { id: clientId },
      assignment: context.assignment,
      day: context.day,
      kind: picker.mode,
      scope,
      date: groupSessionUi.sessionDate,
      libraryExercise,
      values: checked.values,
      replaced,
      reason: getGroupPickerReason(picker)
    });
    getClientOverrides({ create: true }).push(override);
    dataApi.saveState(state);
    if (keptSession && isCloudSessionActive()) {
      syncSessionToCloud(keptSession).catch((error) => console.error(error));
    }
    const first = getClientFirstName(client);
    const what = replaced ? `${replaced.exerciseName || 'Ejercicio'} → ${override.exercise.exerciseName}` : `se agregó ${override.exercise.exerciseName}`;
    groupSessionUi.clientNotices[clientId] = scope === 'today'
      ? `✓ ${first}: ${what}, solo hoy. Su programa no cambió.`
      : `✓ ${first}: ${what}, de aquí en adelante en "${context.day.name || 'este día'}". Solo cambia su programa; los demás alumnos no.${getGroupPublishReminder(clientId)}`;
    if (override.reason && swapReasonApi) {
      groupSessionUi.clientNotices[clientId] += ` Motivo: ${swapReasonApi.tagText(override.reason).replace(/\.$/, '')}.`;
    }
    if (keptSession) {
      groupSessionUi.clientNotices[clientId] += ` Las series escritas de ${replaced.exerciseName || 'el ejercicio anterior'} quedaron en su historial.`;
    }
    // Vista compacta: un ejercicio agregado queda a la vista (va al final del día).
    if (picker.mode === 'add') {
      const added = getGroupDayContext(clientId)?.exercises || [];
      if (added.length) {
        groupSessionUi.focus[clientId] = { id: added[added.length - 1].id, index: added.length - 1 };
      }
    }
    groupSessionUi.picker = null;
    renderTrainingGroupMode();
  }

  // "Quitar cambio": vuelve al ejercicio que había antes (o quita el agregado). Lo escrito
  // y sin confirmar se guarda primero en su historial; lo ya confirmado no se toca.
  function revertGroupExerciseChange(clientId, planExerciseId) {
    const context = getGroupDayContext(clientId);
    const changed = context?.exercises.find((exercise) => exercise.id === planExerciseId && exercise.overrideId);
    if (!changed) {
      return;
    }
    const keptSession = saveGroupDraftToHistory(clientId, context, changed);
    const result = overridesApi.revertOverride(getClientOverrides(), changed.overrideId, groupSessionUi.sessionDate);
    if (!result) {
      return;
    }
    dataApi.saveState(state);
    if (keptSession && isCloudSessionActive()) {
      syncSessionToCloud(keptSession).catch((error) => console.error(error));
    }
    const { override } = result;
    const first = getClientFirstName(getClientById(clientId));
    const what = override.kind === 'add'
      ? `se quitó ${override.exercise.exerciseName}`
      : `vuelve ${override.replacedExerciseName || 'el ejercicio anterior'} (en lugar de ${override.exercise.exerciseName})`;
    groupSessionUi.clientNotices[clientId] = `✓ ${first}: ${what}.${override.scope === 'forward' ? getGroupPublishReminder(clientId) : ''}`;
    if (keptSession) {
      groupSessionUi.clientNotices[clientId] += ` Las series escritas de ${changed.exerciseName || 'ese ejercicio'} quedaron en su historial.`;
    }
    if (groupSessionUi.picker?.clientId === clientId) {
      groupSessionUi.picker = null;
    }
    renderTrainingGroupMode();
  }

  // ---- Comentario por ejercicio (solo cuando hace falta) ----
  // Se guarda en el ejercicio de la sesión del alumno: { text, visibleToStudent, updatedAt }.
  // Si el ejercicio aún no está confirmado, queda con lo escrito y se guarda al confirmar.
  // No cambia series, pesos, decisiones, asistencia ni saldo.
  const GROUP_COMMENT_MAX = 300;

  function getGroupComment(clientId, planExercise, confirmed = findConfirmedGroupExercise(clientId, planExercise.id)) {
    return confirmed ? confirmed.exercise.comment || null : groupSessionUi.drafts[`${clientId}::${planExercise.id}`]?.comment || null;
  }

  // v0.9.68 · "Nota del coach": la nota de este alumno en este ejercicio (o null).
  function getGroupCoachNote(clientId, planExerciseId) {
    return coachNoteApi ? coachNoteApi.find(state.trainingsV08?.coachNotes, clientId, planExerciseId) : null;
  }

  function setCoachNotes(notes) {
    ensureTrainingsV08State();
    if (notes.length) {
      state.trainingsV08.coachNotes = notes;
    } else {
      delete state.trainingsV08.coachNotes;
    }
    saveSessionState();
  }

  // "· falta publicar" mientras lo publicado no tenga la nota (la franja de la ficha también lo avisa).
  function getCoachNotePublishHint(clientId) {
    const publishApi = window.VALHALLA.publish;
    const assignment = getActiveTrainingAssignment(clientId);
    if (!publishApi?.statusOf || !assignment) {
      return '';
    }
    const status = publishApi.statusOf(clientId, assignment);
    return status === 'published' ? ' · ya la ve en su app' : status === 'unknown' ? ' · publica para que le llegue' : ' · falta publicar para que le llegue';
  }

  function renderGroupCoachNoteLine(clientId, note, attrs) {
    return `
        <div class="group-coach-note" data-group-coach-note="${escapeHtml(clientId)}">
          <span>📌 <strong>Nota del coach:</strong> ${escapeHtml(note.text)}</span>
          <span class="meta" data-group-coach-note-hint>Queda en su app hasta que la quites${escapeHtml(getCoachNotePublishHint(clientId))}</span>
          <button class="ghost small" type="button" data-group-note-remove ${attrs}>Quitar</button>
        </div>`;
  }

  // { button, block }: sin comentario ni editor abierto, solo el botón "+ Comentario".
  function renderGroupComment(clientId, planExercise, confirmed, attrs) {
    const comment = getGroupComment(clientId, planExercise, confirmed);
    const editor = groupSessionUi.commentEditor;
    const editing = editor && editor.clientId === clientId && editor.planExerciseId === planExercise.id;
    if (editing) {
      return {
        button: '',
        block: `
          <div class="group-comment-editor" data-group-comment-editor>
            <label>Comentario<textarea rows="2" maxlength="${GROUP_COMMENT_MAX}" data-group-comment-field="text" ${attrs} placeholder="Ej.: bajó la técnica en la 3ª">${escapeHtml(editor.text)}</textarea></label>
            <div class="group-comment-options">
              <label class="group-comment-visible"><input type="checkbox" data-group-comment-field="visible" ${editor.visible ? 'checked' : ''}> Visible para el alumno (Nota del coach)</label>
              <span class="meta" data-group-comment-count>${editor.text.length}/${GROUP_COMMENT_MAX}</span>
            </div>
            <p class="meta">Visible = la ve en su pantalla del ejercicio hasta que la borres (al publicar); desmarca la casilla para que quede privado. Lo que empiece con "Interno:" nunca se publica.${planExercise.overrideScope === 'today' ? ' Este ejercicio es un cambio solo hoy: la nota no le llega.' : ''}</p>
            <div class="group-comment-actions">
              <button class="primary small" type="button" data-group-comment-save ${attrs}>Guardar comentario</button>
              <button class="secondary small" type="button" data-group-comment-cancel>Cancelar</button>
              ${comment ? `<button class="danger small" type="button" data-group-comment-delete ${attrs}>Borrar</button>` : ''}
            </div>
          </div>`
      };
    }
    // v0.9.68: la Nota del coach que ya tiene (de este u otro día), si no es este mismo comentario.
    const note = getGroupCoachNote(clientId, planExercise.id);
    const isNote = Boolean(note && comment?.visibleToStudent && coachNoteApi.clean(comment.text) === note.text);
    const noteLine = note && !isNote ? renderGroupCoachNoteLine(clientId, note, attrs) : '';
    if (!comment) {
      return { button: `<button class="ghost small group-comment-btn" type="button" data-group-comment-open ${attrs}>+ Comentario</button>`, block: noteLine };
    }
    // Ejercicio cambiado "Solo hoy": no está en el programa publicado, la nota no le llega.
    const onlyToday = planExercise.overrideScope === 'today';
    const stateText = isNote
      ? `Nota del coach: queda en su app hasta que la borres${getCoachNotePublishHint(clientId)}`
      : comment.visibleToStudent && onlyToday ? 'Nota del coach: esta nota no le llega (cambio solo hoy)'
        : comment.visibleToStudent ? 'Visible para el alumno' : 'Privado';
    return {
      button: '',
      block: `${noteLine}
        <div class="group-comment" data-group-comment>
          <span>💬 ${escapeHtml(comment.text)}</span>
          <span class="meta" data-group-comment-state>${escapeHtml(stateText)}${confirmed ? '' : ' · se guarda al confirmar'}</span>
          <button class="ghost small" type="button" data-group-comment-open ${attrs}>Editar</button>
        </div>`
    };
  }

  function saveGroupComment(clientId, planExerciseId, value) {
    const row = findGroupPlanExercise(clientId, planExerciseId);
    if (!row) {
      return;
    }
    const text = String(value?.text ?? '').trim().slice(0, GROUP_COMMENT_MAX);
    const comment = text ? { text, visibleToStudent: Boolean(value.visible), updatedAt: new Date().toISOString() } : null;
    const confirmed = findConfirmedGroupExercise(clientId, planExerciseId);
    // v0.9.68: "Visible para el alumno" = "Nota del coach" del ejercicio (queda hasta que se borre).
    // Un ejercicio "Solo hoy" no se publica: su comentario no crea nota (quedaría guardada sin llegar nunca).
    if (coachNoteApi && row.planExercise.overrideScope !== 'today') {
      const previous = getGroupComment(clientId, row.planExercise, confirmed);
      const notes = coachNoteApi.afterComment(state.trainingsV08.coachNotes, {
        clientId,
        exerciseId: planExerciseId,
        previousText: previous?.visibleToStudent ? previous.text : '',
        text,
        visible: Boolean(comment?.visibleToStudent)
      });
      setCoachNotes(notes);
    }
    if (confirmed) {
      if (comment) {
        confirmed.exercise.comment = comment;
      } else {
        delete confirmed.exercise.comment;
      }
      dataApi.saveState(state);
      if (isCloudSessionActive()) {
        syncSessionToCloud(confirmed.session).catch((error) => console.error(error));
      }
    } else {
      const draft = getGroupDraft(clientId, row.planExercise);
      if (comment) {
        draft.comment = comment;
      } else {
        delete draft.comment;
      }
    }
    groupSessionUi.commentEditor = null;
    renderTrainingGroupMode();
  }

  function handleGroupCommentClick(target) {
    const button = (selector) => target.closest(selector);
    const open = button('[data-group-comment-open]');
    if (open) {
      const clientId = open.getAttribute('data-client-id');
      const planExerciseId = open.getAttribute('data-plan-exercise-id');
      const row = findGroupPlanExercise(clientId, planExerciseId);
      const current = row ? getGroupComment(clientId, row.planExercise) : null;
      groupSessionUi.commentEditor = { clientId, planExerciseId, text: current?.text || '', visible: current ? Boolean(current.visibleToStudent) : true };
      renderTrainingGroupMode();
      els.groupSessionRows?.querySelector('[data-group-comment-editor] textarea')?.focus();
      return true;
    }
    if (button('[data-group-comment-cancel]')) {
      groupSessionUi.commentEditor = null;
      renderTrainingGroupMode();
      return true;
    }
    const save = button('[data-group-comment-save]');
    if (save && groupSessionUi.commentEditor) {
      saveGroupComment(save.getAttribute('data-client-id'), save.getAttribute('data-plan-exercise-id'), groupSessionUi.commentEditor);
      return true;
    }
    // v0.9.68: "Quitar" la Nota del coach (puesta otro día): solo la nota; los comentarios quedan.
    const noteRemove = button('[data-group-note-remove]');
    if (noteRemove && coachNoteApi) {
      setCoachNotes(coachNoteApi.withNote(state.trainingsV08.coachNotes, { clientId: noteRemove.getAttribute('data-client-id'), exerciseId: noteRemove.getAttribute('data-plan-exercise-id'), text: '' }));
      renderTrainingGroupMode();
      return true;
    }
    const remove = button('[data-group-comment-delete]');
    if (remove) {
      saveGroupComment(remove.getAttribute('data-client-id'), remove.getAttribute('data-plan-exercise-id'), { text: '' });
      return true;
    }
    return false;
  }

  function renderGroupExerciseRow(clientId, client, context, planExercise, index) {
    const confirmed = findConfirmedGroupExercise(clientId, planExercise.id);
    const correcting = !confirmed && Boolean(findCorrectingGroupExercise(clientId, planExercise.id));
    const pid = escapeHtml(planExercise.id);
    const attrs = `data-client-id="${escapeHtml(clientId)}" data-plan-exercise-id="${pid}"`;
    const picker = groupSessionUi.picker;
    const pickerHere = picker && picker.clientId === clientId && picker.mode === 'replace' && picker.targetExerciseId === planExercise.id;
    const onlyToday = planExercise.overrideScope === 'today';
    const tag = `${correcting ? '<span class="tag warn" data-group-correcting>Corrigiendo lo guardado</span>' : ''}${planExercise.overrideId
      ? `<span class="tag ${onlyToday ? 'warn' : 'ok'} group-override-tag">${onlyToday ? 'Solo hoy' : `Solo para ${escapeHtml(getClientFirstName(client))}`}</span>${renderGroupReasonTag(planExercise)}`
      : ''}`;
    const lastFound = findLastGroupPerformance(clientId, planExercise, groupSessionUi.sessionDate);
    const lastTime = formatLastGroupPerformance(lastFound);
    const heading = `
      <div class="group-ex-head">
        <strong>${confirmed ? '✓ ' : ''}${index + 1}. ${escapeHtml(planExercise.exerciseName || 'Ejercicio')}</strong>
        ${tag}
        <span class="meta">${isTimedExercise(planExercise) ? `Objetivo: ${escapeHtml(blocksApi.formatTarget(planExercise))} por serie` : escapeHtml(formatGroupTarget(planExercise).replace(/^Objetivo /, 'Objetivo: '))}${formatProgramExerciseRir(planExercise) ? ` · <span data-group-rir>${escapeHtml(formatProgramExerciseRir(planExercise))}</span>` : ''}</span>
        ${lastTime ? `<span class="meta group-last-time" data-group-last-time>${escapeHtml(lastTime)}</span>` : ''}
      </div>`;
    const comment = pickerHere ? null : renderGroupComment(clientId, planExercise, confirmed, attrs);
    const changeButton = pickerHere ? '' : `
      ${comment.block}
      <div class="group-change-actions">
        ${renderGroupHowToButton(planExercise, 'ghost small')}
        ${comment.button}
        ${correcting ? '' : `<button class="ghost small group-change-btn" type="button" data-group-change ${attrs}>Cambiar ejercicio</button>`}
        ${planExercise.overrideId ? `<button class="ghost small group-revert-btn" type="button" data-group-revert="${escapeHtml(planExercise.overrideId)}" ${attrs}>Quitar cambio</button>` : ''}
      </div>`;
    if (pickerHere) {
      return `
        <div class="group-exercise" data-group-exercise="${pid}">
          ${heading}
          ${renderGroupPicker(clientId, context)}
        </div>`;
    }
    if (confirmed) {
      return `
        <div class="group-exercise group-exercise--done" data-group-exercise="${pid}">
          ${heading}
          <p class="group-saved">Guardado: ${escapeHtml(getClientFirstName(client))}, ${escapeHtml(confirmed.exercise.exerciseName || planExercise.exerciseName || 'Ejercicio')}.${onlyToday || isTimedExercise(planExercise) ? '' : ` Próxima sesión: ${Number(planExercise.targetWeight || 0)} kg`}</p>
          ${renderGroupSavedActions(clientId, planExercise, attrs, false)}
          ${changeButton}
        </div>`;
    }
    const timedRow = isTimedExercise(planExercise);
    const prefill = getGroupStudentPrefill(clientId, context, planExercise);
    const draft = getResolvedGroupDraft(clientId, context, planExercise);
    const studentLogged = renderGroupStudentLogged(client, prefill);
    // Valores de la última vez por serie: se ven en gris en las casillas vacías.
    const lastSets = lastFound ? groupDraftApi.lastSetValues(getGroupEffectiveSets(lastFound.exercise)) : [];
    const decisionLabels = [['up', '↑ Subir'], ['keep', '→ Mantener'], ['down', '↓ Bajar']];
    const field = (name, label, type, extra = '') => `<label>${label}<input type="${type}" ${extra} data-group-field="${name}" ${attrs} value="${escapeHtml(draft[name] ?? '')}"></label>`;
    const setNumbers = Array.from({ length: draft.setCount }, (_, index) => index + 1);
    // Un ejercicio de "solo hoy" no está en el programa: no hay próxima sesión que decidir.
    const nextSession = onlyToday || timedRow ? '' : `
        <div class="group-decisions" role="group" aria-label="Decisión">
          ${decisionLabels.map(([value, label]) => `<button class="${draft.decision === value ? 'primary' : 'secondary'} small" type="button" data-group-decision="${value}" ${attrs} aria-pressed="${draft.decision === value}">${label}</button>`).join('')}
        </div>
        ${renderGroupProgressionReason(planExercise, draft, null)}`;
    return `
      <div class="group-exercise" data-group-exercise="${pid}">
        ${heading}
        ${studentLogged.line}
        ${lastSets.length ? `<button class="secondary group-repeat-last" type="button" data-group-repeat-last ${attrs}>Repetir última vez</button>` : ''}
        <div class="group-set-grid">
          ${timedRow ? '' : field('warmups', 'Aproximaciones', 'text', 'inputmode="text" placeholder="30/40 kg"')}
          ${setNumbers.map((n) => (timedRow ? `
            <div class="group-set">
              <span class="group-set-label">S${n}</span>
              ${field(`s${n}Seconds`, `<span class="sr-only">S${n} segundos</span>`, 'number', `min="0" step="5" inputmode="numeric" placeholder="${lastSets[n - 1]?.seconds ? `${escapeHtml(lastSets[n - 1].seconds)} s` : 'seg'}"`)}
            </div>` : `
            <div class="group-set">
              <span class="group-set-label">S${n}</span>
              ${field(`s${n}Weight`, `<span class="sr-only">S${n} peso en kg</span>`, 'text', `inputmode="decimal" autocomplete="off" placeholder="${lastSets[n - 1]?.weight ? `${escapeHtml(lastSets[n - 1].weight)} kg` : 'kg'}"`)}
              ${field(`s${n}Reps`, `<span class="sr-only">S${n} repeticiones</span>`, 'number', `min="0" step="1" inputmode="numeric" placeholder="${lastSets[n - 1]?.reps ? `${escapeHtml(lastSets[n - 1].reps)} reps` : (planExercise.perSide === true ? 'reps/lado' : 'reps')}"`)}
            </div>`)).join('')}
          ${field('rir', 'RIR final', 'number', 'min="0" max="10" step="1" inputmode="numeric"')}
          ${studentLogged.feel}
        </div>
        <div class="group-set-count" role="group" aria-label="Series de esta sesión">
          <button class="secondary small" type="button" data-group-set-remove ${attrs} ${draft.setCount <= 1 ? 'disabled' : ''}>− serie</button>
          <button class="secondary small" type="button" data-group-set-add ${attrs} ${draft.setCount >= GROUP_MAX_SETS ? 'disabled' : ''}>+ serie</button>
        </div>
        ${correcting ? '' : `<button class="primary group-plan-btn" type="button" data-gv-plan ${attrs}>✓ Como lo planeado</button>`}
        ${nextSession}
        <div class="group-confirm-row">
          ${onlyToday || timedRow ? '' : `<label>Próxima sesión · ${escapeHtml(planExercise.exerciseName || 'Ejercicio')}<input type="text" inputmode="decimal" autocomplete="off" data-group-field="proposedWeight" ${attrs} value="${escapeHtml(draft.proposedWeight)}">kg</label>`}
          <div class="group-confirm-action">
            ${correcting
              ? renderGroupCorrectActions(attrs, false)
              : `<button class="primary" type="button" data-group-confirm="${escapeHtml(clientId)}" data-plan-exercise-id="${pid}">Confirmar</button>`}
            <p class="group-confirm-error${draft.error ? '' : ' hidden'}" role="alert">${escapeHtml(draft.error)}</p>
          </div>
        </div>
        ${changeButton}
      </div>`;
  }

  // v0.9.63: "Corregir" y "Eliminar" de un ejercicio guardado (Eliminar pregunta antes).
  function renderGroupSavedActions(clientId, planExercise, attrs, chip) {
    const cls = chip ? 'gv-chip' : 'secondary small';
    if (groupSessionUi.deleteAsk === `${clientId}::${planExercise.id}`) {
      const hasStudent = (findSavedGroupExercise(clientId, planExercise.id)?.exercise.sets || []).some(isGroupStudentOrigin);
      return `
        <div class="notice warn gv-delete-ask" data-group-delete-ask role="alert">
          <p><strong>¿Eliminar ${escapeHtml(planExercise.exerciseName || 'Ejercicio')} de ${escapeHtml(getGroupShortName(clientId))}?</strong></p>
          <p class="meta">Se borra lo guardado hoy de este ejercicio y el peso objetivo vuelve al de antes.${hasStudent ? ' Lo que anotó desde su app se queda.' : ''}</p>
          <div class="group-draft-actions">
            <button class="danger small" type="button" data-group-delete-yes ${attrs}>Sí, eliminar</button>
            <button class="secondary small" type="button" data-group-delete-no>Cancelar</button>
          </div>
        </div>`;
    }
    return `
      <div class="gv-saved-actions" data-group-saved-actions>
        <button class="${cls}" type="button" data-group-correct ${attrs}>Corregir</button>
        <button class="${cls} gv-delete-btn" type="button" data-group-delete ${attrs}>Eliminar</button>
      </div>`;
  }

  // v0.9.63: corrigiendo: "Guardar corrección" (mismo camino que confirmar) y "Cancelar corrección".
  function renderGroupCorrectActions(attrs, chip) {
    return `
      <div class="gv-correct-actions" data-group-correct-actions>
        <button class="${chip ? 'gv-done' : 'primary'}" type="button" data-group-correct-save ${attrs}>Guardar corrección</button>
        <button class="${chip ? 'gv-chip' : 'secondary small'}" type="button" data-group-correct-cancel ${attrs}>Cancelar corrección</button>
      </div>`;
  }

  // v0.9.52: objetivo de Modo Grupo. Sin peso (0 o vacío) solo las repeticiones: "Objetivo 10-12".
  function formatGroupTarget(planExercise) {
    const weight = groupRoundApi.parseNumber(planExercise?.targetWeight);
    const reps = getGroupRepsLabel(planExercise);
    return weight !== null && weight > 0 ? `Objetivo ${groupRoundApi.formatNumber(weight)} kg × ${reps}` : `Objetivo ${reps}`;
  }

  // "Sesión del programa" de un alumno (lista y panel "⋯" de la vista compacta).
  function renderGroupDaySelect(clientId, assignment, day, disabled) {
    return `<label>Sesión del programa<select data-group-field="dayId" data-client-id="${escapeHtml(clientId)}" ${disabled ? 'disabled' : ''}>${(assignment.days || []).map((programDay) => `<option value="${escapeHtml(programDay.id)}" ${programDay.id === day.id ? 'selected' : ''} ${(programDay.exercises || []).length ? '' : 'disabled'}>${escapeHtml(programDay.name || 'Día')}${(programDay.exercises || []).length ? '' : ' (sin ejercicios)'}</option>`).join('')}</select></label>`;
  }

  // ---- Modo Grupo compacto: fila de alumnos arriba y UN ejercicio del alumno elegido ----
  // Usa los mismos borradores, botones (data-group-*) y funciones de guardado que la lista;
  // solo cambia cómo se ve. Alumno elegido y ejercicio de cada uno viven solo en memoria.

  // RIR final -> decisión sugerida: 3 o más, Subir; 0, 1 o 2, Mantener. Bajar es siempre a mano.
  // v0.9.64: antes, la doble progresión: con el techo del rango (repMax) en TODAS las series
  // efectivas de hoy, Subir aunque el RIR sea 1-2 (set-check-core.js). planExercise y draft
  // (o las series) son opcionales: sin ellos, solo el RIR.
  // v0.9.69: solo las series del programa (las extra que propuso el alumno no fuerzan ni frenan "Subir").
  function getGroupSuggestion(rir, planExercise = null, draft = null) {
    const planned = Number(planExercise?.sets);
    const allReps = planExercise && draft && !isTimedExercise(planExercise)
      ? groupRoundApi.draftEntries(draft).map((entry) => entry.reps)
      : [];
    const reps = Number.isInteger(planned) && planned >= 1 ? allReps.slice(0, planned) : allReps;
    if (setCheckApi) {
      return setCheckApi.suggest({
        rir,
        reps,
        repMin: planExercise?.repMin ?? planExercise?.repRangeMin,
        repMax: planExercise?.repMax ?? planExercise?.repRangeMax
      });
    }
    const text = String(rir ?? '').trim();
    if (text === '' || !Number.isFinite(Number(text))) {
      return { decision: '', reason: '' };
    }
    return { decision: Number(text) >= 3 ? 'up' : 'keep', reason: '' };
  }

  function getGroupSuggestedDecision(rir, planExercise = null, draft = null) {
    return getGroupSuggestion(rir, planExercise, draft).decision;
  }

  // "Subir: llegó a 12 en todas" (o '') para las series del borrador.
  function getGroupProgressionReason(planExercise, draft) {
    return planExercise && draft ? getGroupSuggestion('', planExercise, draft).reason : '';
  }

  // El motivo, a la vista, cuando la decisión es Subir por la doble progresión. En la lista
  // (decision = null) se muestra siempre que aplique, como sugerencia.
  function renderGroupProgressionReason(planExercise, draft, decision = null) {
    if (!planExercise || planExercise.overrideScope === 'today' || isTimedExercise(planExercise)) {
      return '';
    }
    const reason = getGroupProgressionReason(planExercise, draft);
    if (!reason || (decision !== null && decision !== 'up')) {
      return decision === null ? '<p class="meta gv-dp-reason hidden" data-gv-dp-reason></p>' : '';
    }
    return `<p class="meta gv-dp-reason" data-gv-dp-reason>${escapeHtml(decision === null ? `Sugerido · ${reason}` : reason)}</p>`;
  }

  // Al escribir el RIR se preselecciona la sugerencia (y su próxima carga), salvo que el
  // entrenador ya haya elegido otra cosa a mano. Pinta sin redibujar: el RIR conserva el foco.
  function applyGroupSuggestedDecision(planExercise, draft, previousRir, card) {
    const suggestion = getGroupSuggestedDecision(draft.rir, planExercise, draft);
    if (planExercise.overrideScope === 'today' || !suggestion
      || (draft.decision && draft.decision !== getGroupSuggestedDecision(previousRir, planExercise, draft))) {
      return;
    }
    if (draft.decision !== suggestion) {
      draft.decision = suggestion;
      draft.proposedWeight = String(getGroupProposedWeight(planExercise, suggestion, draft));
    }
    card?.querySelectorAll('[data-group-decision]').forEach((button) => {
      const pressed = button.getAttribute('data-group-decision') === draft.decision;
      button.classList.toggle('primary', pressed);
      button.classList.toggle('secondary', !pressed);
      button.setAttribute('aria-pressed', String(pressed));
    });
    const proposed = card?.querySelector('[data-group-field="proposedWeight"]');
    if (proposed) {
      proposed.value = draft.proposedWeight;
    }
  }

  function getGroupActiveClientId() {
    if (!groupSessionUi.selectedClientIds.includes(groupSessionUi.activeClientId)) {
      groupSessionUi.activeClientId = groupSessionUi.selectedClientIds[0] || '';
    }
    return groupSessionUi.activeClientId;
  }

  // Ejercicio a la vista del alumno: el que dejó (por id; si cambió, en la misma posición)
  // o, la primera vez, el primero sin confirmar.
  function getGroupFocusIndex(clientId, exercises) {
    if (!exercises.length) {
      return 0;
    }
    const saved = groupSessionUi.focus[clientId];
    let index = saved ? exercises.findIndex((exercise) => exercise.id === saved.id) : -1;
    if (index < 0 && saved) {
      index = Math.min(Math.max(Number(saved.index) || 0, 0), exercises.length - 1);
    }
    // v0.9.43: al recargar (sin ejercicio guardado), vuelve al que tiene algo escrito sin confirmar:
    // en clase cada alumno puede ir en otra máquina.
    if (index < 0) {
      index = exercises.findIndex((exercise) => groupDraftHasData(groupSessionUi.drafts[`${clientId}::${exercise.id}`]) && !findConfirmedGroupExercise(clientId, exercise.id));
    }
    if (index < 0) {
      index = Math.max(exercises.findIndex((exercise) => !findConfirmedGroupExercise(clientId, exercise.id)), 0);
    }
    groupSessionUi.focus[clientId] = { id: exercises[index].id, index };
    return index;
  }

  function stepGroupFocus(clientId, step) {
    const exercises = getGroupDayContext(clientId)?.exercises || [];
    if (exercises.length < 2) {
      return;
    }
    const index = (getGroupFocusIndex(clientId, exercises) + step + exercises.length) % exercises.length;
    groupSessionUi.focus[clientId] = { id: exercises[index].id, index };
  }

  // Después de confirmar: el siguiente sin confirmar hacia adelante (da la vuelta). Si ya
  // está todo confirmado, queda en el mismo.
  function advanceGroupFocus(clientId, fromIndex) {
    const exercises = getGroupDayContext(clientId)?.exercises || [];
    for (let step = 1; step <= exercises.length; step += 1) {
      const index = (fromIndex + step) % exercises.length;
      if (!findConfirmedGroupExercise(clientId, exercises[index].id)) {
        groupSessionUi.focus[clientId] = { id: exercises[index].id, index };
        return;
      }
    }
  }

  // Nombre corto en la fila de alumnos: el primer nombre; si dos se repiten, con la inicial
  // del apellido.
  function getGroupShortNames(clientIds) {
    const names = clientIds.map((clientId) => {
      const parts = String(getClientDisplayName(getClientById(clientId) || {}) || 'Alumno').trim().split(/\s+/);
      return { first: parts[0] || 'Alumno', initial: parts[1] ? `${parts[1][0]}.` : '' };
    });
    return names.map((name) => (names.filter((other) => other.first === name.first).length > 1 && name.initial ? `${name.first} ${name.initial}` : name.first));
  }

  // ---- v0.9.43 · Modo Grupo compacto v2 ----
  // Forma real de trabajo en clase: se anota una serie por alumno y se rota entre ellos
  // ("✓ S2 hecha · ir a NOMBRE"); cada uno puede estar en un ejercicio distinto. Cuando todos
  // terminaron sus series, "Cierre de ronda" pide el RIR y confirma cada ejercicio con
  // confirmGroupExercise (la misma de siempre). Todo lo escrito vive en el mismo borrador
  // (s1Weight, s1Reps, rir, decision, proposedWeight); la ronda abierta vive solo en memoria.

  // Valores de la última vez del alumno en el ejercicio (para el gris y "Repetir última vez").
  function getGroupLastSets(clientId, planExercise) {
    const found = findLastGroupPerformance(clientId, planExercise, groupSessionUi.sessionDate);
    return { found, sets: found ? groupDraftApi.lastSetValues(getGroupEffectiveSets(found.exercise)) : [] };
  }

  // Gris de una serie: lo de la última vez; si no hay, la serie anterior de hoy; si no, el objetivo.
  // v0.9.63: la regla vive en group-round-core.js (ghostFor); "✓ Como lo planeado" usa la misma.
  function getGroupGhostPlan(planExercise, lastSets) {
    return {
      timed: isTimedExercise(planExercise),
      lastSets,
      targetWeight: planExercise.targetWeight,
      repMin: planExercise.repMin ?? planExercise.repRangeMin,
      durationSeconds: planExercise.durationSeconds
    };
  }

  function getGroupSetGhost(draft, planExercise, lastSets, n) {
    return groupRoundApi.ghostFor(draft, n, getGroupGhostPlan(planExercise, lastSets));
  }

  // Series del ejercicio actual de cada alumno, en el orden de la barra. active = está haciendo
  // un ejercicio sin confirmar; done/total/current/pending según group-round-core.js.
  function getGroupSetStates() {
    return groupSessionUi.selectedClientIds.map((clientId) => {
      const context = getGroupDayContext(clientId);
      if (!context || !context.exercises.length) {
        return { clientId, planExerciseId: '', active: false, pending: false, done: 0, total: 0, current: 0 };
      }
      const planExercise = context.exercises[getGroupFocusIndex(clientId, context.exercises)];
      if (findConfirmedGroupExercise(clientId, planExercise.id)) {
        return { clientId, planExerciseId: planExercise.id, active: false, pending: false, done: 0, total: 0, current: 0 };
      }
      const progress = groupRoundApi.setProgress(getResolvedGroupDraft(clientId, context, planExercise));
      return { clientId, planExerciseId: planExercise.id, active: true, ...progress };
    });
  }

  // Nombre corto de un alumno del grupo (el mismo de la barra).
  function getGroupShortName(clientId) {
    const ids = groupSessionUi.selectedClientIds;
    return getGroupShortNames(ids)[ids.indexOf(clientId)] || getClientFirstName(getClientById(clientId));
  }

  function joinGroupNames(names) {
    return names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}` : (names[0] || '');
  }

  // Hora del grupo: la de la clase de la agenda de ese día en que están los alumnos elegidos.
  function getGroupClassTime() {
    try {
      const ids = groupSessionUi.selectedClientIds;
      const slots = getAgendaSlotsForDate(new Date(`${groupSessionUi.sessionDate}T00:00:00`))
        .filter((slot) => slot.time && slot.time !== 'Sin hora' && slot.students.some((student) => ids.includes(student.id)))
        .map((slot) => ({ time: slot.time, members: slot.students.filter((student) => ids.includes(student.id)).length }))
        .sort((first, second) => second.members - first.members);
      return slots[0]?.time || '';
    } catch (error) {
      return '';
    }
  }

  // "GRUPO 10:00", "Lunes · Piernas" y "Terminar clase": abre el cierre de ronda si hay series
  // sin confirmar; si no, vuelve a Hoy.
  function renderGroupHeader(context) {
    const time = getGroupClassTime();
    const date = new Date(`${groupSessionUi.sessionDate}T12:00:00`);
    const weekday = Number.isNaN(date.getTime()) ? '' : PG_WEEKDAYS[date.getDay()];
    const dayName = context
      ? String(context.day.name || '').replace(/^(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo|lun|mar|mie|jue|vie|sab|dom)\s*[—–-]\s*/i, '') || context.day.name || ''
      : '';
    const sub = [weekday, dayName].filter(Boolean).join(' · ');
    return `
      <div class="gv-head">
        <div class="gv-head-text">
          <h3 class="gv-title" data-gv-title>${escapeHtml(time ? `GRUPO ${time}` : 'GRUPO')}</h3>
          ${sub ? `<p class="gv-sub" data-gv-sub>${escapeHtml(sub)}</p>` : ''}
        </div>
        <button class="gv-end" type="button" data-gv-end>Terminar clase</button>
      </div>
      ${groupSessionUi.cancelAsk ? renderGroupSessionActions() : ''}
      ${groupSessionUi.endAsk ? renderGroupEndAsk() : ''}`;
  }

  // ---- v0.9.55 · "Terminar clase" y "No vino" ----
  // Los alumnos sin ningún dato no bloquean el cierre: una sola pregunta para marcarlos como que
  // no vinieron. "No vino" = "No asistió" de Hoy (recordAgendaStatus con noDiscount: solo registra la
  // ausencia, no descuenta sesiones ni cuenta para el pago), y el alumno
  // sale de la clase (se borra solo lo suyo sin guardar). Lo ya guardado no se toca.

  // ¿Tiene algo hoy en Modo Grupo? Ejercicio o circuito guardado, algo escrito sin guardar o
  // series que registró él mismo.
  function groupClientHasData(clientId) {
    const session = findGroupSessionForClient(clientId);
    if (session && (getSessionExercises(session).length || (Array.isArray(session.circuits) && session.circuits.length))) {
      return true;
    }
    const prefix = `${clientId}::`;
    if (Object.keys(groupSessionUi.drafts).some((key) => key.startsWith(prefix) && groupDraftHasData(groupSessionUi.drafts[key]))) {
      return true;
    }
    if (groupDraftApi && Object.keys(groupSessionUi.circuitDrafts || {}).some((key) => key.startsWith(prefix)
      && groupDraftApi.circuitEntryHasData(groupDraftApi.cleanCircuitEntry(groupSessionUi.circuitDrafts[key])))) {
      return true;
    }
    const context = getGroupDayContext(clientId);
    return Boolean(context && context.exercises.some((planExercise) => getGroupStudentPrefill(clientId, context, planExercise)));
  }

  // Asistencia ya marcada en Hoy para la fecha de Modo Grupo (Asistió, No asistió o Reagendada).
  function groupClientAttendanceMarked(clientId) {
    return (getClientById(clientId)?.training_attendance || []).some((entry) => entry && entry.date === groupSessionUi.sessionDate);
  }

  // Los que no anotaron nada (y no tienen asistencia marcada ese día).
  function getGroupIdleClients() {
    return groupSessionUi.selectedClientIds.filter((clientId) => !groupClientHasData(clientId) && !groupClientAttendanceMarked(clientId));
  }

  function renderGroupEndAsk() {
    const ids = groupSessionUi.endAsk.ids.filter((clientId) => groupSessionUi.selectedClientIds.includes(clientId));
    const n = ids.length;
    const today = groupSessionUi.sessionDate === getTodayLocalDate();
    return `
      <div class="notice warn gv-end-ask" data-gv-end-ask role="alert">
        <p><strong>${n === 1 ? '1 no anotó nada: ¿marcarlo como no vino?' : `${n} no anotaron nada: ¿marcarlos como no vinieron?`}</strong></p>
        <p class="meta" data-gv-end-ask-names>${escapeHtml(endWithPeriod(joinGroupNames(ids.map(getGroupShortName))))}${today ? ' Queda "No asistió" en su asistencia de hoy, sin descontar sesión.' : ''}</p>
        <div class="group-draft-actions">
          <button class="primary small" type="button" data-gv-end-absent>${n === 1 ? 'Sí, no vino' : 'Sí, no vinieron'}</button>
          <button class="secondary small" type="button" data-gv-end-keep>No, terminar igual</button>
        </div>
        <button class="gv-link" type="button" data-gv-end-back>Volver a la clase</button>
      </div>`;
  }

  // Marca "No vino" y saca al alumno de la clase. Devuelve true si quedó "No asistió" en Hoy.
  function markGroupClientAbsent(clientId) {
    let recorded = false;
    const todayValue = getTodayLocalDate();
    if (groupSessionUi.sessionDate === todayValue) {
      const slot = getAgendaSlotsForDate(new Date(`${todayValue}T00:00:00`))
        .find((item) => item.students.some((student) => student.id === clientId && !student.attendance));
      if (slot) {
        recordAgendaStatus(slot.sessionKey, clientId, 'no_show', { noDiscount: true, reason: 'No vino (Modo Grupo)' });
        recorded = (getClientById(clientId)?.training_attendance || []).some((entry) => entry.sessionKey === slot.sessionKey);
      }
    }
    const prefix = `${clientId}::`;
    cancelGroupCorrections(clientId);
    groupSessionUi.quickRir = (groupSessionUi.quickRir || []).filter((item) => item.clientId !== clientId);
    Object.keys(groupSessionUi.drafts).filter((key) => key.startsWith(prefix)).forEach((key) => delete groupSessionUi.drafts[key]);
    Object.keys(groupSessionUi.circuitDrafts || {}).filter((key) => key.startsWith(prefix)).forEach((key) => delete groupSessionUi.circuitDrafts[key]);
    ['focus', 'moreOpen', 'history', 'clientNotices', 'openClients'].forEach((name) => {
      if (groupSessionUi[name]) delete groupSessionUi[name][clientId];
    });
    if (groupSessionUi.picker?.clientId === clientId) groupSessionUi.picker = null;
    if (groupSessionUi.commentEditor?.clientId === clientId) groupSessionUi.commentEditor = null;
    groupSessionUi.selectedClientIds = groupSessionUi.selectedClientIds.filter((id) => id !== clientId);
    if (groupSessionUi.activeClientId === clientId) groupSessionUi.activeClientId = groupSessionUi.selectedClientIds[0] || '';
    if (groupSessionUi.round) {
      groupSessionUi.round.items = groupSessionUi.round.items.filter((item) => item.clientId !== clientId);
      groupSessionUi.round.skipped = (groupSessionUi.round.skipped || []).filter((id) => id !== clientId);
      groupSessionUi.round.absentAsk = '';
      if (!groupSessionUi.round.items.length) groupSessionUi.round = null;
    }
    return recorded;
  }

  // "Alumno C." ya termina en punto: no se agrega otro.
  function endWithPeriod(text) {
    return /\.$/.test(text) ? text : `${text}.`;
  }

  function absentText(names) {
    return endWithPeriod(names.length === 1 ? `Marcado como no vino: ${names[0]}` : `Marcados como no vinieron: ${joinGroupNames(names)}`);
  }

  // Lo de siempre al terminar: el cierre de ronda si hay series sin guardar; si no, vuelve a Hoy.
  function finishGroupClass(note = '') {
    groupSessionUi.endAsk = null;
    if (openGroupRound()) {
      groupSessionUi.message = note;
      renderTrainingGroupMode();
    } else {
      groupSessionUi.message = '';
      setTrainingView('today');
    }
  }

  // Barra: círculo con iniciales, nombre corto, serie actual ("S2 de 3" o "S2 ✓" si ya hizo la
  // de esta vuelta) y ejercicios confirmados ("2/6"; "6/6 ✓" en verde al terminar todo).
  function renderGroupAthleteBar(states) {
    const activeId = getGroupActiveClientId();
    const shortNames = getGroupShortNames(groupSessionUi.selectedClientIds);
    const roundNumber = groupRoundApi.roundNumber(states);
    const tabs = groupSessionUi.selectedClientIds.map((clientId, position) => {
      const client = getClientById(clientId);
      const exercises = getGroupDayContext(clientId)?.exercises || [];
      const confirmedCount = exercises.filter((exercise) => findConfirmedGroupExercise(clientId, exercise.id)).length;
      const allDone = exercises.length > 0 && confirmedCount === exercises.length;
      const active = clientId === activeId;
      const setState = states[position] || {};
      let setText = '';
      let setDone = false;
      if (setState.active) {
        if (setState.pending && (!roundNumber || setState.done < roundNumber)) {
          setText = `S${setState.current} de ${setState.total}`;
        } else {
          setText = `S${setState.done} ✓`;
          setDone = setState.done > 0;
        }
      }
      const progress = allDone ? `${exercises.length}/${exercises.length} ✓` : `${confirmedCount}/${exercises.length || '—'}`;
      const fullName = client ? getClientDisplayName(client) : 'Alumno';
      return `
        <button class="group-athlete-tab gv-athlete${active ? ' is-active' : ''}${allDone ? ' is-done' : ''}${setDone ? ' is-set-done' : ''}" type="button" role="tab" aria-selected="${active}" data-group-athlete="${escapeHtml(clientId)}" title="${escapeHtml(fullName)}">
          <span class="gv-avatar" aria-hidden="true">${escapeHtml(groupRoundApi.initials(fullName))}</span>
          <span class="group-athlete-name">${escapeHtml(shortNames[position])}</span>
          ${setText ? `<span class="gv-athlete-set" data-group-athlete-set>${escapeHtml(setText)}</span>` : ''}
          <span class="group-athlete-progress" data-group-athlete-progress>${escapeHtml(progress)}</span>
        </button>`;
    }).join('');
    return `<div class="group-athlete-bar gv-bar" role="tablist" aria-label="Alumnos del grupo">${tabs}</div>`;
  }

  function renderGroupCompact() {
    const clientId = getGroupActiveClientId();
    const client = getClientById(clientId);
    const context = getGroupDayContext(clientId);
    const cid = escapeHtml(clientId);
    const states = getGroupSetStates();
    const top = `${renderGroupHeader(context)}${renderGroupAthleteBar(states)}`;
    if (groupSessionUi.round) {
      return `${top}${renderGroupRound()}`;
    }
    // v0.9.45: el circuito abierto (o el único bloque de un día sin ejercicios) es para todo el grupo.
    const circuitId = groupSessionUi.circuitView?.blockId
      || (context && !context.exercises.length ? getGroupCircuits(context)[0]?.id : '');
    if (circuitId && findGroupCircuit(circuitId)) {
      return `${top}${renderGroupCircuit(circuitId)}`;
    }
    groupSessionUi.circuitView = null;
    const inHistory = Boolean(context) && groupSessionUi.history[clientId] !== undefined;
    const notice = groupSessionUi.clientNotices[clientId];
    let body;
    if (!context) {
      body = '<div class="notice warn">No tiene un programa activo con ejercicios.</div>';
    } else if (inHistory) {
      body = renderGroupHistory(clientId, context);
    } else if (groupSessionUi.picker?.clientId === clientId && groupSessionUi.picker.mode === 'add') {
      body = renderGroupPicker(clientId, context);
    } else {
      body = renderGroupCompactExercise(clientId, client, context, states);
    }
    return `${top}${notice ? `<p class="notice ok group-client-notice" role="status">${escapeHtml(notice)}</p>` : ''}<div class="group-compact-card gv-card" data-group-row="${cid}">${body}</div>`;
  }

  // RÉCORD: el mismo cálculo de la ficha (Progreso): la mejor serie de todas las sesiones.
  function getGroupRecordText(clientId, planExercise) {
    const key = String(planExercise.exerciseName || '').trim().toLowerCase();
    // Por tiempo compara segundos; nunca mezcla con los kilos del mismo nombre.
    const timed = isTimedExercise(planExercise);
    const item = key ? getProgressExercises(clientId).find((entry) => entry.name.trim().toLowerCase() === key && Boolean(entry.timed) === timed) : null;
    return item ? formatProgressSet(item, getProgressRecordEntry(item).top) : '—';
  }

  // Botón grande: "✓ S2 hecha · ir a NOMBRE". Si el alumno ya terminó sus series: "Ir a NOMBRE" o
  // "Cerrar ronda" cuando nadie tiene series pendientes.
  function renderGroupDoneButton(clientId, states, progress, attrs, day = null, planExercise = null) {
    // v0.9.44: dentro de una superserie, la serie de A1 pasa a A2 del mismo alumno; después del
    // último del bloque, al siguiente alumno (como siempre).
    const step = progress?.pending && day && planExercise?.blockId && blocksApi ? blocksApi.supersetStep(day, planExercise.id) : null;
    if (step && !step.endOfRound) {
      const label = blocksApi.memberLabel(day, step.nextId);
      return `<button class="gv-done" type="button" data-gv-done data-gv-set-number="${progress.current}" ${attrs}>✓ S${progress.current} hecha · ir a ${escapeHtml(label)}</button>`;
    }
    if (progress?.pending) {
      const after = states.map((item) => (item.clientId === clientId
        ? { ...item, done: item.done + 1, pending: item.done + 1 < item.total }
        : item));
      const next = groupRoundApi.nextClient(after, clientId);
      const where = next && next !== clientId
        ? ` · ir a ${getGroupShortName(next)}`
        : !next && groupRoundApi.roundComplete(after) ? ' · cerrar ronda' : '';
      return `<button class="gv-done" type="button" data-gv-done data-gv-set-number="${progress.current}" ${attrs}>✓ S${progress.current} hecha${escapeHtml(where)}</button>`;
    }
    const next = groupRoundApi.nextClient(states, clientId);
    if (next && next !== clientId) {
      return `<button class="gv-done" type="button" data-gv-goto="${escapeHtml(next)}">Ir a ${escapeHtml(getGroupShortName(next))}</button>`;
    }
    return states.some((item) => item.active && item.done > 0)
      ? '<button class="gv-done" type="button" data-gv-round-open>Cerrar ronda</button>'
      : '';
  }

  function renderGroupCompactExercise(clientId, client, context, states) {
    const { assignment, day, exercises } = context;
    const index = getGroupFocusIndex(clientId, exercises);
    const planExercise = exercises[index];
    const confirmed = findConfirmedGroupExercise(clientId, planExercise.id);
    const correcting = !confirmed && Boolean(findCorrectingGroupExercise(clientId, planExercise.id));
    const cid = escapeHtml(clientId);
    const pid = escapeHtml(planExercise.id);
    const attrs = `data-client-id="${cid}" data-plan-exercise-id="${pid}"`;
    const picker = groupSessionUi.picker;
    const pickerHere = picker && picker.clientId === clientId && picker.mode === 'replace' && picker.targetExerciseId === planExercise.id;
    const onlyToday = planExercise.overrideScope === 'today';
    const tag = `${correcting ? '<span class="tag warn" data-group-correcting>Corrigiendo lo guardado</span>' : ''}${planExercise.overrideId
      ? `<span class="tag ${onlyToday ? 'warn' : 'ok'} group-override-tag">${onlyToday ? 'Solo hoy' : `Solo para ${escapeHtml(getClientFirstName(client))}`}</span>${renderGroupReasonTag(planExercise)}`
      : ''}`;
    const { found: lastFound, sets: lastSets } = getGroupLastSets(clientId, planExercise);
    const draft = confirmed || pickerHere ? null : getResolvedGroupDraft(clientId, context, planExercise);
    const studentLogged = renderGroupStudentLogged(client, draft ? getGroupStudentPrefill(clientId, context, planExercise) : null);
    const comment = pickerHere ? null : renderGroupComment(clientId, planExercise, confirmed, attrs);
    const moreOpen = !pickerHere && Boolean(groupSessionUi.moreOpen[clientId]);
    const moreHasData = Boolean(String(draft?.warmups || '').trim());
    const feel = window.VALHALLA.studentView?.format?.plannedFeel?.(planExercise) || formatProgramExerciseRir(planExercise);
    // v0.9.44: por tiempo ("Objetivo 40 s") y superserie ("A1 · Superserie A · 3 vueltas").
    const timed = isTimedExercise(planExercise);
    const blockInfo = planExercise.blockId && blocksApi ? blocksApi.blockOf(context.day, planExercise.id) : null;
    const targetText = timed
      ? `Objetivo ${blocksApi.formatTarget(planExercise)} por serie`
      : formatGroupTarget(planExercise);
    const blockTag = blockInfo
      ? `<span class="tag gv-block-tag" data-gv-block-tag>${escapeHtml(`${blockInfo.letter}${blockInfo.position} · Superserie ${blockInfo.letter} · ${prPlural(blockInfo.block.rounds, 'vuelta', 'vueltas')}`)}</span>`
      : '';
    const map = prMuscleMap();
    const figure = map ? map.figureHtml(prZones(prLibraryItem(planExercise), planExercise.exerciseName), 'gv') : '';
    const nav = `
      <div class="gv-nav">
        <button class="gv-icon" type="button" data-group-ex-step="-1" data-client-id="${cid}" aria-label="Ejercicio anterior" ${getGroupStops(context).length < 2 ? 'disabled' : ''}>◀</button>
        ${figure ? `<span class="gv-fig">${figure}</span>` : ''}
        <div class="gv-ex-text">
          <span class="gv-ex-title">${confirmed ? '<span class="gv-ex-ok" aria-label="Confirmado">✓</span> ' : ''}<strong class="gv-ex-name">${escapeHtml(planExercise.exerciseName || 'Ejercicio')}</strong></span>
          <span class="gv-ex-meta" data-gv-ex-meta>${escapeHtml(getClientFirstName(client))} · ejercicio ${index + 1} de ${exercises.length}</span>
        </div>
        <button class="gv-icon" type="button" data-group-ex-step="1" data-client-id="${cid}" aria-label="Ejercicio siguiente" ${getGroupStops(context).length < 2 ? 'disabled' : ''}>▶</button>
      </div>
      <p class="gv-target" data-gv-target>${escapeHtml(targetText)}${feel ? ` · <span data-group-rir>${escapeHtml(feel)}</span>` : ''}</p>
      ${blockTag || tag || studentLogged.line || studentLogged.feel ? `<div class="gv-tags">${blockTag}${tag}${studentLogged.line}${studentLogged.feel}</div>` : ''}`;
    if (pickerHere) {
      return `<div class="group-exercise group-exercise--compact gv-exercise" data-group-exercise="${pid}">${nav}${renderGroupPicker(clientId, context)}</div>`;
    }
    const boxes = `
      <div class="gv-boxes">
        <div class="gv-box gv-box--record" data-gv-box="record">
          <small>RÉCORD</small>
          <strong>${escapeHtml(getGroupRecordText(clientId, planExercise))}</strong>
        </div>
        <div class="gv-box" data-gv-box="last">
          <small>ÚLTIMA VEZ${lastFound ? ` · ${escapeHtml(formatGroupShortDate(lastFound.session.date))}` : ''}</small>
          <strong>${escapeHtml(lastFound ? groupRoundApi.summarizeSets(lastSets) || '—' : '—')}</strong>
        </div>
      </div>`;
    const previousCount = getPreviousGroupDaySessions(clientId, day).length;
    const field = (name, label, type, extra = '') => `<label>${label}<input type="${type}" ${extra} data-group-field="${name}" ${attrs} value="${escapeHtml(draft?.[name] ?? '')}"></label>`;
    const more = moreOpen ? `
      <div class="group-compact-more gv-more-panel" data-group-more-panel>
        ${draft && !timed ? field('warmups', 'Aproximaciones', 'text', 'inputmode="text" placeholder="30/40 kg"') : ''}
        <div class="gv-more-actions">
          ${draft ? `<button class="gv-chip" type="button" data-group-set-remove ${attrs} ${draft.setCount <= 1 ? 'disabled' : ''}>− serie</button>` : ''}
          <button class="gv-chip" type="button" data-group-history-open data-client-id="${cid}" ${previousCount ? '' : 'disabled'} title="${previousCount ? 'Ver su sesión anterior de este día' : 'No hay sesiones anteriores de este día'}">◀ Sesión anterior</button>
          ${planExercise.overrideId ? `<button class="gv-chip group-revert-btn" type="button" data-group-revert="${escapeHtml(planExercise.overrideId)}" ${attrs}>Quitar cambio</button>` : ''}
          <button class="gv-chip group-add-btn" type="button" data-group-add data-client-id="${cid}">+ Agregar ejercicio</button>
          <button class="gv-chip" type="button" data-group-cancel>Descartar lo no confirmado</button>
          <button class="gv-chip" type="button" data-client-student-view="${cid}">Vista alumno</button>
        </div>
        ${renderGroupDaySelect(clientId, assignment, day, false)}
      </div>` : '';
    const editingComment = groupSessionUi.commentEditor?.clientId === clientId && groupSessionUi.commentEditor.planExerciseId === planExercise.id;
    const links = `
      <div class="gv-links">
        ${renderGroupHowToButton(planExercise, 'gv-link')}
        ${confirmed || correcting ? '' : `<button class="gv-link" type="button" data-group-change ${attrs}>Cambiar ejercicio</button>`}
        ${editingComment ? '' : `<button class="gv-link" type="button" data-group-comment-open ${attrs}>Comentario</button>`}
        <button class="gv-link gv-more${moreHasData ? ' has-data' : ''}" type="button" data-group-more data-client-id="${cid}" aria-expanded="${moreOpen}" aria-label="Más opciones${moreHasData ? ' (tiene datos)' : ''}">⋯</button>
        <button class="gv-link" type="button" data-gv-round-open>Cerrar ronda</button>
        ${getGroupCircuits(context).length ? `<button class="gv-link gv-link--circuit" type="button" data-gc-open="${escapeHtml(getGroupNextCircuit(context, index).id)}">Ir al circuito</button>` : ''}
      </div>
      ${comment.block}
      ${more}`;
    if (confirmed) {
      return `
        <div class="group-exercise group-exercise--compact group-exercise--done gv-exercise" data-group-exercise="${pid}">
          ${nav}
          <p class="group-saved">Guardado: ${escapeHtml(getClientFirstName(client))}, ${escapeHtml(confirmed.exercise.exerciseName || planExercise.exerciseName || 'Ejercicio')}.${onlyToday || timed ? '' : ` Próxima sesión: ${escapeHtml(groupRoundApi.formatNumber(planExercise.targetWeight || 0))} kg`}</p>
          <p class="gv-saved-sets" data-gv-saved-sets>${escapeHtml(groupRoundApi.summarizeSets(groupRoundApi.draftEntries({ ...groupRoundApi.draftFromSets(confirmed.exercise.sets, { timed }), measure: timed ? 'time' : undefined })) || '')}</p>
          ${renderGroupSavedActions(clientId, planExercise, attrs, true)}
          ${renderGroupDoneButton(clientId, states, null, attrs)}
          ${links}
        </div>`;
    }
    const progress = groupRoundApi.setProgress(draft);
    const setRows = Array.from({ length: draft.setCount }, (_, setIndex) => setIndex + 1).map((n) => {
      const ghost = getGroupSetGhost(draft, planExercise, lastSets, n);
      const done = groupRoundApi.isSetDone(draft, n);
      const stepper = (key, value, ghostValue, delta, label, mode) => `
        <div class="gv-stepper">
          <button class="gv-step" type="button" data-gv-step="${key}" data-gv-delta="-${delta}" ${attrs} aria-label="Menos ${label} en S${n}">−</button>
          <input class="gv-value" type="text" inputmode="${mode}" autocomplete="off" data-group-field="${key}" ${attrs} value="${escapeHtml(groupRoundApi.formatNumber(value))}" placeholder="${escapeHtml(groupRoundApi.formatNumber(ghostValue))}" aria-label="S${n} ${label}">
          <button class="gv-step" type="button" data-gv-step="${key}" data-gv-delta="${delta}" ${attrs} aria-label="Más ${label} en S${n}">+</button>
        </div>`;
      if (timed) {
        return `
        <div class="gv-set gv-set--time${n === progress.current ? ' is-current' : ''}" data-gv-set="${n}">
          <span class="gv-set-mark${done ? ' is-done' : ''}">${done ? '✓' : `S${n}`}</span>
          ${stepper(`s${n}Seconds`, draft[`s${n}Seconds`], ghost.seconds, groupRoundApi.SECONDS_STEP, 'segundos', 'numeric')}
        </div>`;
      }
      return `
        <div class="gv-set${n === progress.current ? ' is-current' : ''}" data-gv-set="${n}">
          <span class="gv-set-mark${done ? ' is-done' : ''}">${done ? '✓' : `S${n}`}</span>
          ${stepper(`s${n}Weight`, draft[`s${n}Weight`], ghost.weight, groupRoundApi.WEIGHT_STEP, 'kilos', 'decimal')}
          ${stepper(`s${n}Reps`, draft[`s${n}Reps`], ghost.reps, groupRoundApi.REPS_STEP, 'repeticiones', 'numeric')}
        </div>`;
    }).join('');
    return `
      <div class="group-exercise group-exercise--compact gv-exercise" data-group-exercise="${pid}">
        ${nav}
        ${correcting ? '' : `<button class="gv-done gv-plan" type="button" data-gv-plan ${attrs}>✓ Como lo planeado</button>`}
        <p class="group-confirm-error${draft.error ? '' : ' hidden'}" role="alert">${escapeHtml(draft.error)}</p>
        ${boxes}
        <div class="gv-sets">
          ${timed
            ? '<div class="gv-set-head gv-set-head--time" aria-hidden="true"><span></span><span>segundos</span></div>'
            : `<div class="gv-set-head" aria-hidden="true"><span></span><span>kg</span><span>${planExercise.perSide === true ? 'reps/lado' : 'reps'}</span></div>`}
          ${setRows}
        </div>
        <div class="gv-tools">
          ${lastSets.length ? `<button class="gv-chip" type="button" data-group-repeat-last ${attrs}>↺ Repetir última vez</button>` : ''}
          <button class="gv-chip" type="button" data-group-set-add ${attrs} ${draft.setCount >= GROUP_MAX_SETS ? 'disabled' : ''}>+ serie</button>
        </div>
        ${correcting
          ? renderGroupCorrectActions(attrs, true)
          : renderGroupDoneButton(clientId, states, progress, attrs, context.day, planExercise).replace('class="gv-done"', 'class="gv-done gv-done--set"')}
        ${links}
      </div>`;
  }

  // ---- v0.9.45 · Circuito en Modo Grupo ----
  // Una tarjeta para todo el grupo: formato, reloj grande (cuenta regresiva en AMRAP, EMOM y Tabata;
  // cronómetro en Por tiempo), Pausa y Reiniciar, las estaciones y una fila por alumno con su
  // resultado (−/+). Sin regla de carga: no hay Subir/Mantener/Bajar y no cuenta como series ni
  // récords. "Guardar resultados" escribe session.circuits de cada alumno (circuits-core.js). El reloj
  // y lo escrito sin guardar viven solo en memoria.
  let groupCircuitTicker = null;

  function getGroupCircuits(context) {
    return context && blocksApi?.circuitsOf && circuitsApi ? blocksApi.circuitsOf(context.day) : [];
  }

  function findGroupCircuit(blockId) {
    for (const clientId of groupSessionUi.selectedClientIds) {
      const circuit = getGroupCircuits(getGroupDayContext(clientId)).find((block) => block.id === blockId);
      if (circuit) {
        return circuit;
      }
    }
    return null;
  }

  function getGroupCircuitAt(context, circuit) {
    const at = Number(circuit.at);
    return Number.isFinite(at) ? Math.min(Math.max(at, 0), context.exercises.length) : context.exercises.length;
  }

  // Paradas del día en orden: { index } (ejercicio) o { circuitId }.
  function getGroupStops(context) {
    if (!context) {
      return [];
    }
    const circuits = getGroupCircuits(context);
    const stops = [];
    let next = 0;
    const place = (upTo) => {
      while (next < circuits.length && getGroupCircuitAt(context, circuits[next]) <= upTo) {
        stops.push({ circuitId: circuits[next].id });
        next += 1;
      }
    };
    context.exercises.forEach((exercise, index) => {
      place(index);
      stops.push({ index });
    });
    place(Infinity);
    return stops;
  }

  // El primer circuito después del ejercicio a la vista (o el primero del día).
  function getGroupNextCircuit(context, index) {
    const circuits = getGroupCircuits(context);
    return circuits.find((circuit) => getGroupCircuitAt(context, circuit) > index) || circuits[0];
  }

  // ◀ ▶: de parada en parada (ejercicios y circuitos), dando la vuelta como siempre.
  function stepGroupStop(clientId, step) {
    const context = getGroupDayContext(clientId);
    if (!context) {
      return;
    }
    if (!getGroupCircuits(context).length) {
      stepGroupFocus(clientId, step);
      return;
    }
    const stops = getGroupStops(context);
    const viewId = groupSessionUi.circuitView?.blockId;
    let current = viewId ? stops.findIndex((stop) => stop.circuitId === viewId) : -1;
    if (current < 0) {
      const focus = getGroupFocusIndex(clientId, context.exercises);
      current = Math.max(stops.findIndex((stop) => stop.index === focus), 0);
    }
    const target = stops[(current + step + stops.length) % stops.length];
    if (target.circuitId) {
      openGroupCircuit(target.circuitId);
      return;
    }
    groupSessionUi.circuitView = null;
    groupSessionUi.focus[clientId] = { id: context.exercises[target.index].id, index: target.index };
  }

  function openGroupCircuit(blockId) {
    groupSessionUi.circuitView = { blockId };
    groupSessionUi.circuitNotice = '';
    groupSessionUi.round = null;
  }

  // Alumnos del grupo que tienen este circuito hoy (en el orden de la barra).
  function getGroupCircuitClients(blockId) {
    return groupSessionUi.selectedClientIds.filter((clientId) => getGroupCircuits(getGroupDayContext(clientId)).some((block) => block.id === blockId));
  }

  function getGroupCircuitTimer(blockId) {
    return groupSessionUi.circuitTimers[blockId] || circuitsApi.timerReset();
  }

  function getGroupCircuitClock(circuit) {
    return circuitsApi.clockState(circuit, circuitsApi.timerElapsed(getGroupCircuitTimer(circuit.id), Date.now()));
  }

  // Línea bajo el reloj: "Minuto 3 de 10 · quedan 42 s", "Ronda 2 de 8 · TRABAJO 14 s"…
  function getGroupClockSub(circuit, clock) {
    if (clock.finished) {
      return circuit.format === 'fortime' ? 'Se cumplió el tope' : 'Tiempo';
    }
    if (circuit.format === 'emom') {
      return `Minuto ${clock.minute} de ${circuit.minutes} · quedan ${clock.phaseLeft} s`;
    }
    if (circuit.format === 'tabata') {
      return `Ronda ${clock.round} de ${circuit.rounds} · ${clock.phase === 'work' ? 'TRABAJO' : 'PAUSA'} ${clock.phaseLeft} s`;
    }
    if (circuit.format === 'fortime') {
      return circuit.capMinutes ? `Cronómetro · tope ${circuit.capMinutes} min` : 'Cronómetro';
    }
    return 'Cuenta regresiva';
  }

  function renderGroupCircuitClock(circuit) {
    if (circuitsApi.clockMode(circuit) === 'none') {
      return '';
    }
    const timer = getGroupCircuitTimer(circuit.id);
    const clock = getGroupCircuitClock(circuit);
    const id = escapeHtml(circuit.id);
    const startLabel = timer.running ? 'Pausa' : clock.elapsed > 0 ? 'Seguir' : 'Iniciar';
    return `
      <div class="gc-clock-box${clock.phase === 'pause' ? ' is-pause' : ''}${clock.finished ? ' is-finished' : ''}" data-gc-clock-box="${id}">
        <div class="gc-clock" data-gc-clock aria-live="off">${escapeHtml(clock.display)}</div>
        <p class="gc-clock-sub" data-gc-clock-sub>${escapeHtml(getGroupClockSub(circuit, clock))}</p>
        <div class="gc-clock-actions">
          <button class="gc-clock-btn gc-clock-btn--main" type="button" data-gc-timer="toggle" data-gc-circuit="${id}" ${clock.finished ? 'disabled' : ''}>${startLabel}</button>
          <button class="gc-clock-btn" type="button" data-gc-timer="reset" data-gc-circuit="${id}">Reiniciar</button>
        </div>
      </div>`;
  }

  // Cada 250 ms (solo con el reloj andando y la tarjeta a la vista) se cambia solo el reloj:
  // lo que se está escribiendo no se toca.
  function tickGroupCircuitClock() {
    const blockId = groupSessionUi.circuitView?.blockId;
    const box = blockId ? document.querySelector(`[data-gc-clock-box="${CSS.escape(blockId)}"]`) : null;
    const circuit = blockId ? findGroupCircuit(blockId) : null;
    if (!box || !circuit) {
      syncGroupCircuitTicker(true);
      return;
    }
    const timer = getGroupCircuitTimer(blockId);
    const clock = getGroupCircuitClock(circuit);
    box.querySelector('[data-gc-clock]').textContent = clock.display;
    box.querySelector('[data-gc-clock-sub]').textContent = getGroupClockSub(circuit, clock);
    box.classList.toggle('is-pause', clock.phase === 'pause');
    box.classList.toggle('is-finished', clock.finished);
    if (clock.finished && timer.running) {
      // Al llegar a cero (o al tope) el reloj se detiene ahí.
      groupSessionUi.circuitTimers[blockId] = circuitsApi.timerPause(timer, Date.now());
      const toggle = box.querySelector('[data-gc-timer="toggle"]');
      if (toggle) {
        toggle.textContent = 'Seguir';
        toggle.disabled = true;
      }
      syncGroupCircuitTicker(true);
    }
  }

  function syncGroupCircuitTicker(stop = false) {
    const blockId = groupSessionUi.circuitView?.blockId;
    const running = !stop && blockId && getGroupCircuitTimer(blockId).running;
    if (running && !groupCircuitTicker) {
      groupCircuitTicker = setInterval(tickGroupCircuitClock, 250);
    } else if (!running && groupCircuitTicker) {
      clearInterval(groupCircuitTicker);
      groupCircuitTicker = null;
    }
  }

  // Resultado ya guardado hoy para el alumno (de Modo Grupo o traído del alumno).
  function findGroupCircuitEntry(clientId, blockId) {
    const sessions = getTrainingSessionsByClient(clientId).filter((session) => session.date === groupSessionUi.sessionDate);
    for (const session of sessions) {
      const entry = (Array.isArray(session.circuits) ? session.circuits : []).find((item) => item.blockId === blockId);
      if (entry) {
        return { session, entry };
      }
    }
    return null;
  }

  function getGroupCircuitDraft(clientId, circuit) {
    const key = `${clientId}::${circuit.id}`;
    if (!groupSessionUi.circuitDrafts[key]) {
      const saved = findGroupCircuitEntry(clientId, circuit.id)?.entry;
      const value = (field) => (saved && Number.isFinite(saved[field]) ? saved[field] : null);
      groupSessionUi.circuitDrafts[key] = {
        rounds: value('rounds'),
        reps: value('reps'),
        seconds: value('seconds'),
        completed: Boolean(saved?.completed),
        noData: Boolean(saved?.noData),
        note: saved?.note || '',
        noteOpen: Boolean(saved?.note)
      };
    }
    return groupSessionUi.circuitDrafts[key];
  }

  function renderGroupCircuitRow(clientId, circuit) {
    const draft = getGroupCircuitDraft(clientId, circuit);
    const saved = findGroupCircuitEntry(clientId, circuit.id)?.entry;
    const client = getClientById(clientId);
    const fullName = client ? getClientDisplayName(client) : 'Alumno';
    const attrs = `data-client-id="${escapeHtml(clientId)}" data-gc-circuit="${escapeHtml(circuit.id)}"`;
    const stepper = (field, label, value, step = 1, display = (item) => (item === null || item === undefined ? '' : String(item))) => `
        <div class="gc-field">
          <small>${label}</small>
          <div class="gv-stepper">
            <button class="gv-step" type="button" data-gc-step="${field}" data-gc-delta="-${step}" ${attrs} aria-label="Menos ${label.toLowerCase()} · ${escapeHtml(fullName)}">−</button>
            <input class="gv-value" type="text" inputmode="numeric" autocomplete="off" data-gc-field="${field}" ${attrs} value="${escapeHtml(display(value))}" placeholder="0" aria-label="${label} · ${escapeHtml(fullName)}">
            <button class="gv-step" type="button" data-gc-step="${field}" data-gc-delta="${step}" ${attrs} aria-label="Más ${label.toLowerCase()} · ${escapeHtml(fullName)}">+</button>
          </div>
        </div>`;
    let fields = '';
    if (circuit.format === 'amrap') {
      fields = `${stepper('rounds', 'Rondas', draft.rounds)}${stepper('reps', 'Reps', draft.reps)}`;
    } else if (circuit.format === 'rounds') {
      fields = stepper('rounds', 'Vueltas', draft.rounds);
    } else if (circuit.format === 'emom' || circuit.format === 'tabata') {
      fields = `
        <button class="gv-chip gc-completed${draft.completed ? ' is-on' : ''}" type="button" data-gc-completed ${attrs} aria-pressed="${draft.completed}">✓ Completado</button>
        ${stepper('rounds', 'Rondas cumplidas', draft.completed ? null : draft.rounds)}`;
    } else if (circuit.format === 'fortime') {
      fields = `
        ${stepper('seconds', 'Tiempo (mm:ss)', draft.seconds, 5, (item) => (item === null || item === undefined ? '' : circuitsApi.formatClock(item)))}
        <button class="gv-chip gc-arrived" type="button" data-gc-arrived ${attrs}>Llegó</button>`;
    }
    const savedText = saved ? circuitsApi.formatResult(circuit, saved) : '';
    return `
      <div class="gc-row${draft.noData ? ' is-nodata' : ''}" data-gc-row="${escapeHtml(clientId)}">
        <div class="gc-row-head">
          <span class="gv-avatar" aria-hidden="true">${escapeHtml(groupRoundApi.initials(fullName))}</span>
          <strong class="gc-row-name">${escapeHtml(getGroupShortName(clientId))}</strong>
          ${savedText ? `<span class="tag ok gc-saved" data-gc-saved>✓ ${escapeHtml(savedText)}${saved.loggedBy === 'student' ? ' · del alumno' : ''}</span>` : ''}
        </div>
        <div class="gc-row-fields">${fields}</div>
        <div class="gc-row-tools">
          <button class="gv-link" type="button" data-gc-note-toggle ${attrs} aria-expanded="${draft.noteOpen}">Nota${draft.note ? ' ✎' : ''}</button>
          <button class="gv-chip gc-nodata${draft.noData ? ' is-on' : ''}" type="button" data-gc-nodata ${attrs} aria-pressed="${draft.noData}">Hecho sin datos</button>
        </div>
        ${draft.noteOpen ? `<input class="gc-note" type="text" maxlength="300" data-gc-field="note" ${attrs} value="${escapeHtml(draft.note)}" placeholder="Nota (opcional)" aria-label="Nota · ${escapeHtml(fullName)}">` : ''}
      </div>`;
  }

  function renderGroupCircuit(blockId) {
    const circuit = findGroupCircuit(blockId);
    const clientIds = getGroupCircuitClients(blockId);
    const missing = groupSessionUi.selectedClientIds.filter((clientId) => !clientIds.includes(clientId));
    const activeId = getGroupActiveClientId();
    const stops = getGroupStops(getGroupDayContext(activeId));
    const detail = circuitsApi.formatDetail(circuit);
    const stations = (circuit.stations || []).map((station) => `<li>${escapeHtml(circuitsApi.formatStation(station))}</li>`).join('');
    const notice = groupSessionUi.circuitNotice;
    // Se arma después de pintar: el reloj sigue andando aunque se haya cambiado de alumno o de vista.
    setTimeout(() => syncGroupCircuitTicker(), 0);
    return `
      <div class="group-compact-card gv-card gc-card" data-gc-card="${escapeHtml(circuit.id)}">
        <div class="gv-nav">
          <button class="gv-icon" type="button" data-group-ex-step="-1" data-client-id="${escapeHtml(activeId)}" aria-label="Anterior" ${stops.length < 2 ? 'disabled' : ''}>◀</button>
          <div class="gv-ex-text">
            <span class="gc-title" data-gc-title>${escapeHtml(circuitsApi.formatTitle(circuit))}</span>
            ${circuit.name ? `<span class="gv-ex-meta">${escapeHtml(circuit.name)}</span>` : ''}
            ${detail ? `<span class="gv-ex-meta" data-gc-detail>${escapeHtml(detail)}</span>` : ''}
          </div>
          <button class="gv-icon" type="button" data-group-ex-step="1" data-client-id="${escapeHtml(activeId)}" aria-label="Siguiente" ${stops.length < 2 ? 'disabled' : ''}>▶</button>
        </div>
        ${renderGroupCircuitClock(circuit)}
        ${stations ? `<ol class="gc-stations" data-gc-stations>${stations}</ol>` : '<p class="meta">Este circuito no tiene estaciones.</p>'}
        <p class="gc-rule meta">Sin regla de carga: no cuenta como series ni récords.</p>
        <div class="gc-rows">${clientIds.map((clientId) => renderGroupCircuitRow(clientId, circuit)).join('')}</div>
        ${missing.length ? `<p class="meta gc-missing">No está en el día de: ${escapeHtml(joinGroupNames(missing.map(getGroupShortName)))}.</p>` : ''}
        ${notice ? `<p class="notice ${notice.startsWith('✓') ? 'ok' : 'warn'} gc-notice" role="status" data-gc-notice>${escapeHtml(notice)}</p>` : ''}
        <button class="gv-done" type="button" data-gc-save="${escapeHtml(circuit.id)}">Guardar resultados</button>
      </div>`;
  }

  // Escribe lo de una casilla en lo escrito del alumno (sin redibujar: el foco queda donde está).
  function setGroupCircuitField(input) {
    const circuit = findGroupCircuit(input.getAttribute('data-gc-circuit'));
    if (!circuit) {
      return;
    }
    const draft = getGroupCircuitDraft(input.getAttribute('data-client-id'), circuit);
    const field = input.getAttribute('data-gc-field');
    if (field === 'note') {
      draft.note = input.value.slice(0, 300);
    } else if (field === 'seconds') {
      draft.seconds = circuitsApi.parseClock(input.value);
    } else {
      const value = groupRoundApi.parseNumber(input.value);
      draft[field] = value === null ? null : Math.max(0, Math.round(value));
      if (field === 'rounds' && draft.completed) {
        draft.completed = false;
      }
    }
  }

  // Un resultado por alumno en su sesión del día (la de Modo Grupo; si no hay, la crea).
  function saveGroupCircuitResults(blockId) {
    const circuit = findGroupCircuit(blockId);
    if (!circuit) {
      return;
    }
    const touched = [];
    getGroupCircuitClients(blockId).forEach((clientId) => {
      const draft = getGroupCircuitDraft(clientId, circuit);
      const entry = circuitsApi.buildSessionEntry(circuit, draft, { loggedBy: 'coach' });
      if (!entry) {
        return;
      }
      const context = getGroupDayContext(clientId);
      let session = findGroupCircuitEntry(clientId, blockId)?.session
        || findGroupSessionForClient(clientId)
        || adoptGroupStudentSession(clientId, context.day);
      if (!session) {
        session = {
          id: dataApi.createId('tx-session'),
          clientId,
          planId: context.assignment.programId || null,
          programAssignmentId: context.assignment.id,
          programDayId: context.day.id,
          programDayName: context.day.name || '',
          groupSessionId: getGroupSessionId(),
          date: groupSessionUi.sessionDate,
          title: `Modo Grupo · ${context.day.name || 'Entrenamiento'}`,
          status: 'completed',
          notes: '',
          exercises: []
        };
        state.trainingsV08.sessions.push(session);
      }
      session.circuits = [...(Array.isArray(session.circuits) ? session.circuits : []).filter((item) => item.blockId !== blockId), entry];
      touched.push(session);
    });
    if (!touched.length) {
      groupSessionUi.circuitNotice = 'Anota el resultado de al menos un alumno (o "Hecho sin datos").';
      renderTrainingGroupMode();
      return;
    }
    saveSessionState();
    if (isCloudSessionActive()) {
      touched.forEach((session) => syncSessionToCloud(session).catch((error) => console.error(error)));
    }
    groupSessionUi.circuitNotice = `✓ Resultados guardados: ${prPlural(touched.length, 'alumno', 'alumnos')}.`;
    renderTrainingGroupMode();
  }

  function handleGroupCircuitClick(target) {
    const open = target.closest('[data-gc-open]');
    if (open) {
      openGroupCircuit(open.getAttribute('data-gc-open'));
      renderTrainingGroupMode();
      return true;
    }
    const button = target.closest('[data-gc-circuit]');
    const save = target.closest('[data-gc-save]');
    if (save) {
      saveGroupCircuitResults(save.getAttribute('data-gc-save'));
      return true;
    }
    if (!button || button.tagName === 'INPUT') {
      return false;
    }
    const blockId = button.getAttribute('data-gc-circuit');
    const circuit = findGroupCircuit(blockId);
    if (!circuit) {
      return false;
    }
    const timerAction = button.getAttribute('data-gc-timer');
    if (timerAction) {
      const timer = getGroupCircuitTimer(blockId);
      const now = Date.now();
      groupSessionUi.circuitTimers[blockId] = timerAction === 'reset'
        ? circuitsApi.timerReset()
        : timer.running ? circuitsApi.timerPause(timer, now) : circuitsApi.timerStart(timer, now);
      renderTrainingGroupMode();
      return true;
    }
    const clientId = button.getAttribute('data-client-id');
    const draft = getGroupCircuitDraft(clientId, circuit);
    if (button.hasAttribute('data-gc-step')) {
      const field = button.getAttribute('data-gc-step');
      const delta = Number(button.getAttribute('data-gc-delta'));
      const base = Number.isFinite(draft[field]) ? draft[field] : 0;
      draft[field] = Math.max(0, base + delta);
      if (field === 'rounds' && draft.completed) {
        draft.completed = false;
      }
    } else if (button.hasAttribute('data-gc-completed')) {
      draft.completed = !draft.completed;
      if (draft.completed) {
        draft.rounds = null;
      }
    } else if (button.hasAttribute('data-gc-arrived')) {
      // "Llegó": el tiempo del cronómetro en este momento.
      draft.seconds = getGroupCircuitClock(circuit).elapsed;
    } else if (button.hasAttribute('data-gc-nodata')) {
      draft.noData = !draft.noData;
    } else if (button.hasAttribute('data-gc-note-toggle')) {
      draft.noteOpen = !draft.noteOpen;
    } else {
      return false;
    }
    groupSessionUi.circuitNotice = '';
    renderTrainingGroupMode();
    return true;
  }

  // ---- Cierre de ronda: "¿CUÁNTAS LES QUEDABAN?" ----

  // Se abre con los que tienen al menos una serie anotada en su ejercicio actual.
  function openGroupRound() {
    const states = getGroupSetStates();
    // v0.9.44: en una superserie, una fila por cada ejercicio del bloque con series anotadas.
    const items = states.filter((item) => item.active && item.done > 0).flatMap((item) => {
      const context = getGroupDayContext(item.clientId);
      const info = context && blocksApi ? blocksApi.blockOf(context.day, item.planExerciseId) : null;
      if (!info) {
        return [{ clientId: item.clientId, planExerciseId: item.planExerciseId }];
      }
      return info.members
        .filter((member) => !findConfirmedGroupExercise(item.clientId, member.id)
          && groupRoundApi.setProgress(getResolvedGroupDraft(item.clientId, context, member)).done > 0)
        .map((member) => ({ clientId: item.clientId, planExerciseId: member.id }));
    });
    // v0.9.63: también los guardados con "✓ Como lo planeado" que esperan su RIR.
    const quick = getGroupQuickRirRows();
    if (!items.length && !quick.length) {
      groupSessionUi.message = 'Todavía no hay series anotadas para cerrar la ronda.';
      return false;
    }
    const quickClients = new Set(quick.map((entry) => entry.item.clientId));
    groupSessionUi.round = {
      items,
      skipped: states.filter((item) => item.active && item.done === 0 && !quickClients.has(item.clientId)).map((item) => item.clientId),
      ask: false
    };
    groupSessionUi.message = '';
    return true;
  }

  function getGroupRoundRow(item) {
    const row = findGroupPlanExercise(item.clientId, item.planExerciseId);
    if (!row || findConfirmedGroupExercise(item.clientId, item.planExerciseId)) {
      return null;
    }
    return { ...row, draft: getResolvedGroupDraft(item.clientId, row, row.planExercise), stored: getGroupDraft(item.clientId, row.planExercise) };
  }

  // v0.9.63: guardados con "✓ Como lo planeado" que esperan su RIR (y que siguen guardados).
  function getGroupQuickRirRows() {
    return (groupSessionUi.quickRir || []).map((item) => {
      if (!groupSessionUi.selectedClientIds.includes(item.clientId)) {
        return null;
      }
      const row = findGroupPlanExercise(item.clientId, item.planExerciseId);
      const saved = row ? findConfirmedGroupExercise(item.clientId, item.planExerciseId) : null;
      return saved ? { item, planExercise: row.planExercise, saved } : null;
    }).filter(Boolean);
  }

  function groupRoundHasRir(draft) {
    return groupRoundApi.parseNumber(draft?.rir) !== null;
  }

  // Lista para guardar: tiene RIR, o es por tiempo y el programa no lo pide.
  function groupRoundReady(row) {
    return groupRoundHasRir(row.draft) || !groupAsksRir(row.planExercise);
  }

  function renderGroupRound() {
    const round = groupSessionUi.round;
    const rows = round.items.map((item) => ({ item, row: getGroupRoundRow(item) })).filter((entry) => entry.row);
    const decisionLabels = { up: '↑ Subir', keep: '→ Mantener', down: '↓ Bajar' };
    const rowsHtml = rows.map(({ item, row }) => {
      const { planExercise, draft, stored } = row;
      const attrs = `data-client-id="${escapeHtml(item.clientId)}" data-plan-exercise-id="${escapeHtml(planExercise.id)}"`;
      const onlyToday = planExercise.overrideScope === 'today';
      const timed = isTimedExercise(planExercise);
      const rir = groupRoundApi.parseNumber(draft.rir);
      // v0.9.44: por tiempo solo el RIR (si el programa lo pide; si no, "—") y sin decisión.
      const rirButtons = !groupAsksRir(planExercise)
        ? '<span class="gv-rir-none" data-gv-rir-none aria-label="Sin RIR">—</span>'
        : [0, 1, 2, 3].map((value) => {
          const pressed = rir !== null && (value === 3 ? rir >= 3 : rir === value);
          return `<button class="gv-rir${pressed ? ' is-on' : ''}" type="button" data-gv-rir="${value}" ${attrs} aria-pressed="${pressed}" aria-label="RIR ${value === 3 ? '3 o más' : value}">${value === 3 ? '3+' : value}</button>`;
        }).join('');
      const blockInfo = planExercise.blockId && blocksApi ? blocksApi.blockOf(row.day, planExercise.id) : null;
      let decision;
      if (timed) {
        decision = '';
      } else if (onlyToday) {
        decision = '<span class="gv-only-today">Solo hoy</span>';
      } else if (rir === null || !draft.decision) {
        decision = `<button class="gv-decision" type="button" data-gv-decision ${attrs} ${rir === null ? 'disabled' : ''}>—</button>`;
      } else {
        decision = `<button class="gv-decision gv-decision--${escapeHtml(draft.decision)}" type="button" data-gv-decision ${attrs} aria-label="Decisión: ${escapeHtml(decisionLabels[draft.decision] || '')}. Toca para cambiar">${escapeHtml(decisionLabels[draft.decision] || '—')} ${escapeHtml(groupRoundApi.formatNumber(draft.proposedWeight))}</button>`;
      }
      return `
        <div class="gv-round-row" data-gv-round-row="${escapeHtml(item.clientId)}">
          <div class="gv-round-who">
            <strong>${escapeHtml(getGroupShortName(item.clientId))}</strong>
            <span class="gv-round-ex">${blockInfo ? `<span class="gv-round-member" data-gv-round-member>${escapeHtml(`${blockInfo.letter}${blockInfo.position}`)}</span> ` : ''}${escapeHtml(planExercise.exerciseName || 'Ejercicio')}</span>
            <span class="gv-round-summary" data-gv-round-summary>${escapeHtml(groupRoundApi.summarizeSets(groupRoundApi.draftEntries(draft)) || '—')}</span>
          </div>
          <div class="gv-round-controls">
            <div class="gv-rirs" role="group" aria-label="Repeticiones que le quedaban">${rirButtons}</div>
            ${decision}
          </div>
          ${renderGroupProgressionReason(planExercise, draft, draft.decision)}
          ${stored.error ? `<p class="group-confirm-error" role="alert">${escapeHtml(stored.error)}</p>` : ''}
          ${round.absentAsk === item.clientId ? `
          <div class="gv-round-absent-ask" data-gv-round-absent-ask role="alert">
            <span>¿${escapeHtml(getGroupShortName(item.clientId))} no vino? Se borra lo suyo sin guardar${groupSessionUi.sessionDate === getTodayLocalDate() ? ' y queda "No asistió" hoy, sin descontar sesión' : ''}.</span>
            <span class="gv-round-absent-actions">
              <button class="danger small" type="button" data-gv-round-absent-yes data-client-id="${escapeHtml(item.clientId)}">Sí, no vino</button>
              <button class="secondary small" type="button" data-gv-round-absent-no>Cancelar</button>
            </span>
          </div>` : `<button class="gv-link gv-round-absent" type="button" data-gv-round-absent data-client-id="${escapeHtml(item.clientId)}">No vino</button>`}
        </div>`;
    }).join('');
    const withoutRir = rows.filter(({ row }) => !groupRoundReady(row));
    const withRir = rows.length - withoutRir.length;
    const missingNames = joinGroupNames([...new Set(withoutRir.map(({ item }) => getGroupShortName(item.clientId)))]);
    const ask = round.ask && withoutRir.length ? `
      <div class="notice warn gv-round-ask" data-gv-round-ask role="alert">
        <p>${escapeHtml(missingNames)} sin RIR. Hoy un ejercicio no se puede confirmar sin RIR: ${withoutRir.length === 1 ? 'queda pendiente' : 'quedan pendientes'} aquí.${withRir ? ` ¿Guardar los otros ${withRir}?` : ''}</p>
        <div class="group-draft-actions">
          ${withRir ? `<button class="primary small" type="button" data-gv-round-save-anyway>Guardar los otros ${withRir}</button>` : ''}
          <button class="secondary small" type="button" data-gv-round-cancel-ask>Volver</button>
        </div>
      </div>` : '';
    const skipped = (round.skipped || []).filter((clientId) => groupSessionUi.selectedClientIds.includes(clientId));
    // v0.9.63: los de "✓ Como lo planeado" ya están guardados; el RIR es opcional (sin él, Mantener).
    const quick = getGroupQuickRirRows();
    const quickHtml = quick.map(({ item, planExercise, saved }) => {
      const attrs = `data-client-id="${escapeHtml(item.clientId)}" data-plan-exercise-id="${escapeHtml(planExercise.id)}"`;
      const rirButtons = [0, 1, 2, 3].map((value) => {
        const pressed = item.rir !== null && item.rir !== undefined && (value === 3 ? item.rir >= 3 : item.rir === value);
        return `<button class="gv-rir${pressed ? ' is-on' : ''}" type="button" data-gv-quick-rir="${value}" ${attrs} aria-pressed="${pressed}" aria-label="RIR ${value === 3 ? '3 o más' : value}">${value === 3 ? '3+' : value}</button>`;
      }).join('');
      const decision = !item.decision
        ? '<span class="gv-only-today">Solo hoy</span>'
        : `<button class="gv-decision gv-decision--${escapeHtml(item.decision)}" type="button" data-gv-quick-decision ${attrs} aria-label="Decisión: ${escapeHtml(decisionLabels[item.decision] || '')}. Toca para cambiar">${escapeHtml(decisionLabels[item.decision] || '—')} ${escapeHtml(groupRoundApi.formatNumber(item.proposedWeight))}</button>`;
      return `
        <div class="gv-round-row gv-round-row--quick" data-gv-quick-row="${escapeHtml(item.clientId)}">
          <div class="gv-round-who">
            <strong>${escapeHtml(getGroupShortName(item.clientId))}</strong>
            <span class="gv-round-ex">${escapeHtml(planExercise.exerciseName || 'Ejercicio')}</span>
            <span class="gv-round-summary" data-gv-round-summary>${escapeHtml(groupRoundApi.summarizeSets(groupRoundApi.draftEntries(groupRoundApi.draftFromSets(saved.exercise.sets))) || '—')} · guardado</span>
          </div>
          <div class="gv-round-controls">
            <div class="gv-rirs" role="group" aria-label="Repeticiones que le quedaban">${rirButtons}</div>
            ${decision}
          </div>
          ${renderGroupProgressionReason(planExercise, groupRoundApi.draftFromSets(saved.exercise.sets), item.decision)}
        </div>`;
    }).join('');
    const saveLabel = rows.length ? `Guardar los ${rows.length} · cada uno a su siguiente` : 'Listo · siguiente ronda';
    return `
      <div class="gv-round" data-gv-round>
        <h2 class="gv-round-title">¿CUÁNTAS LES QUEDABAN?</h2>
        ${skipped.length ? `<p class="meta" data-gv-round-skipped>Sin series anotadas: ${escapeHtml(joinGroupNames(skipped.map(getGroupShortName)))} (siguen en su ejercicio).</p>` : ''}
        ${quick.length ? '<p class="meta" data-gv-quick-note>Los de "Como lo planeado" ya están guardados. Si no tocas el RIR, queda Mantener.</p>' : ''}
        <div class="gv-round-rows">${rowsHtml}${quickHtml}</div>
        ${ask}
        <button class="gv-done" type="button" data-gv-round-save ${rows.length || quick.length ? '' : 'disabled'}>${escapeHtml(saveLabel)}</button>
        <button class="gv-link gv-round-back" type="button" data-gv-round-back>Volver a las series</button>
      </div>`;
  }

  // RIR en el cierre: sugiere la decisión con la regla de siempre (3 o más Subir; 0 a 2 Mantener),
  // salvo que la decisión se haya elegido a mano. El peso, con getGroupProposedWeight (parte del objetivo).
  function setGroupRoundRir(clientId, planExerciseId, value) {
    const row = findGroupPlanExercise(clientId, planExerciseId);
    if (!row) {
      return;
    }
    const { planExercise } = row;
    const stored = getGroupDraft(clientId, planExercise);
    const resolved = getResolvedGroupDraft(clientId, row, planExercise);
    const previousRir = resolved.rir;
    stored.rir = String(value);
    stored.error = '';
    if (planExercise.overrideScope === 'today' || isTimedExercise(planExercise)) {
      return;
    }
    const manual = resolved.decision && resolved.decision !== getGroupSuggestedDecision(previousRir, planExercise, resolved);
    stored.decision = manual ? resolved.decision : getGroupSuggestedDecision(value, planExercise, resolved);
    stored.proposedWeight = String(getGroupProposedWeight(planExercise, stored.decision, resolved));
  }

  function cycleGroupRoundDecision(clientId, planExerciseId) {
    const row = findGroupPlanExercise(clientId, planExerciseId);
    if (!row || row.planExercise.overrideScope === 'today' || isTimedExercise(row.planExercise)) {
      return;
    }
    const stored = getGroupDraft(clientId, row.planExercise);
    const resolved = getResolvedGroupDraft(clientId, row, row.planExercise);
    if (!groupRoundHasRir(resolved)) {
      return;
    }
    stored.decision = groupRoundApi.cycleDecision(resolved.decision);
    stored.proposedWeight = String(getGroupProposedWeight(row.planExercise, stored.decision, resolved));
    stored.error = '';
  }

  // "Guardar los N": confirma cada ejercicio con confirmGroupExercise (que valida, guarda y pasa
  // al alumno a su siguiente ejercicio). Los que no se pudieron confirmar siguen en el cierre.
  async function saveGroupRound(onlyWithRir) {
    const round = groupSessionUi.round;
    if (!round) {
      return;
    }
    const rows = round.items.map((item) => ({ item, row: getGroupRoundRow(item) })).filter((entry) => entry.row);
    const missing = rows.filter(({ row }) => !groupRoundReady(row));
    if (missing.length && !onlyWithRir) {
      round.ask = true;
      renderTrainingGroupMode();
      return;
    }
    // v0.9.64: peso o reps raros: se pregunta antes de guardar (fila por fila).
    for (const { item } of rows.filter(({ row }) => groupRoundReady(row))) {
      // eslint-disable-next-line no-await-in-loop
      await reviewGroupDraftValues(item.clientId, item.planExerciseId);
    }
    // v0.9.44: una superserie da varias filas por alumno: se lleva la cuenta por fila.
    const savedKeys = new Set();
    const savedClients = [];
    rows.filter(({ row }) => groupRoundReady(row)).forEach(({ item }) => {
      confirmGroupExercise(item.clientId, item.planExerciseId);
      if (findConfirmedGroupExercise(item.clientId, item.planExerciseId)) {
        savedKeys.add(`${item.clientId}::${item.planExerciseId}`);
        if (!savedClients.includes(item.clientId)) {
          savedClients.push(item.clientId);
        }
      }
    });
    if (!groupSessionUi.round) {
      return;
    }
    groupSessionUi.round.items = round.items.filter((item) => !savedKeys.has(`${item.clientId}::${item.planExerciseId}`));
    groupSessionUi.round.ask = false;
    const savedText = savedClients.length ? `✓ Guardado: ${joinGroupNames(savedClients.map(getGroupShortName))}.` : '';
    if (!groupSessionUi.round.items.length) {
      groupSessionUi.round = null;
      // v0.9.63: los de "Como lo planeado" sin RIR quedan en Mantener (ya están guardados).
      groupSessionUi.quickRir = [];
      groupSessionUi.activeClientId = groupSessionUi.selectedClientIds[0] || '';
    }
    groupSessionUi.message = savedText;
    renderTrainingGroupMode();
  }

  // "✓ S2 hecha": la serie queda con lo que tiene (o el gris si no se tocó), en el borrador y
  // sin confirmar; pasa al siguiente alumno con una serie pendiente. Si ya nadie tiene series
  // pendientes, se abre el cierre de ronda.
  async function markGroupSetDone(clientId, planExerciseId, n) {
    const row = findGroupPlanExercise(clientId, planExerciseId);
    if (!row || !n) {
      return;
    }
    const { planExercise } = row;
    const stored = getGroupDraft(clientId, planExercise);
    const resolved = getResolvedGroupDraft(clientId, row, planExercise);
    const ghost = getGroupSetGhost(resolved, planExercise, getGroupLastSets(clientId, planExercise).sets, n);
    if (isTimedExercise(planExercise)) {
      // Por tiempo: solo los segundos (lo escrito o el gris).
      const seconds = groupRoundApi.parseNumber(resolved[`s${n}Seconds`]) ?? groupRoundApi.parseNumber(ghost.seconds);
      if (seconds === null) {
        stored.error = `Pon los segundos de S${n}`;
        renderTrainingGroupMode();
        return;
      }
      stored[`s${n}Seconds`] = String(Math.round(seconds));
      stored[`s${n}Done`] = '1';
    } else {
      const weight = groupRoundApi.parseNumber(resolved[`s${n}Weight`]) ?? groupRoundApi.parseNumber(ghost.weight);
      const reps = groupRoundApi.parseNumber(resolved[`s${n}Reps`]) ?? groupRoundApi.parseNumber(ghost.reps);
      if (weight === null || reps === null) {
        stored.error = `Pon los kilos y las repeticiones de S${n}`;
        renderTrainingGroupMode();
        return;
      }
      stored[`s${n}Weight`] = String(weight);
      stored[`s${n}Reps`] = String(reps);
      // v0.9.64: peso o reps raros: se pregunta antes de seguir.
      await reviewGroupDraftValues(clientId, planExerciseId, n);
    }
    stored.error = '';
    // v0.9.44: superserie: A1 -> A2 del mismo alumno; tras el último del bloque, vuelve a A1 y
    // pasa al siguiente alumno.
    const step = planExercise.blockId && blocksApi ? blocksApi.supersetStep(row.day, planExercise.id) : null;
    if (step) {
      const nextIndex = row.exercises.findIndex((exercise) => exercise.id === step.nextId);
      if (nextIndex >= 0) {
        groupSessionUi.focus[clientId] = { id: step.nextId, index: nextIndex };
      }
      if (!step.endOfRound) {
        renderTrainingGroupMode();
        return;
      }
    }
    const states = getGroupSetStates();
    const next = groupRoundApi.nextClient(states, clientId);
    if (next) {
      groupSessionUi.activeClientId = next;
    }
    if (groupRoundApi.roundComplete(states)) {
      openGroupRound();
    }
    renderTrainingGroupMode();
  }

  // −/+ de kilos (2,5) o reps (1): sin valor escrito parte del gris.
  function stepGroupSetValue(clientId, planExerciseId, key, delta) {
    const row = findGroupPlanExercise(clientId, planExerciseId);
    const match = String(key || '').match(/^s(\d+)(Weight|Reps|Seconds)$/);
    if (!row || !match) {
      return;
    }
    const { planExercise } = row;
    const stored = getGroupDraft(clientId, planExercise);
    const resolved = getResolvedGroupDraft(clientId, row, planExercise);
    const ghost = getGroupSetGhost(resolved, planExercise, getGroupLastSets(clientId, planExercise).sets, Number(match[1]));
    const ghostValue = match[2] === 'Weight' ? ghost.weight : match[2] === 'Reps' ? ghost.reps : ghost.seconds;
    stored[key] = groupRoundApi.stepValue(resolved[key], ghostValue, Number(delta));
    stored.error = '';
    renderTrainingGroupMode();
  }

  // Al escribir un número: la marca de la serie (S1 o ✓) se actualiza sin redibujar.
  function updateGroupSetMark(input, clientId, row, n) {
    const mark = input.closest('[data-gv-set]')?.querySelector('.gv-set-mark');
    if (!mark) {
      return;
    }
    const done = groupRoundApi.isSetDone(getResolvedGroupDraft(clientId, row, row.planExercise), n);
    mark.textContent = done ? '✓' : `S${n}`;
    mark.classList.toggle('is-done', done);
  }

  function handleGroupV2Click(target) {
    if (handleGroupCircuitClick(target)) {
      return true;
    }
    const button = (selector) => target.closest(selector);
    const stepButton = button('[data-gv-step]');
    if (stepButton) {
      stepGroupSetValue(stepButton.getAttribute('data-client-id'), stepButton.getAttribute('data-plan-exercise-id'), stepButton.getAttribute('data-gv-step'), stepButton.getAttribute('data-gv-delta'));
      return true;
    }
    const doneButton = button('[data-gv-done]');
    if (doneButton) {
      markGroupSetDone(doneButton.getAttribute('data-client-id'), doneButton.getAttribute('data-plan-exercise-id'), Number(doneButton.getAttribute('data-gv-set-number')));
      return true;
    }
    const gotoButton = button('[data-gv-goto]');
    if (gotoButton) {
      groupSessionUi.activeClientId = gotoButton.getAttribute('data-gv-goto');
      renderTrainingGroupMode();
      return true;
    }
    if (button('[data-gv-end]')) {
      // v0.9.55: los que no anotaron nada no bloquean: una sola pregunta.
      const idle = getGroupIdleClients();
      if (idle.length) {
        groupSessionUi.endAsk = { ids: idle };
        renderTrainingGroupMode();
        els.groupSessionRows?.querySelector('[data-gv-end-ask]')?.scrollIntoView({ block: 'nearest' });
      } else {
        finishGroupClass();
      }
      return true;
    }
    if (button('[data-gv-end-absent]') && groupSessionUi.endAsk) {
      const ids = groupSessionUi.endAsk.ids.filter((clientId) => groupSessionUi.selectedClientIds.includes(clientId));
      const names = ids.map(getGroupShortName);
      ids.forEach((clientId) => markGroupClientAbsent(clientId));
      finishGroupClass(names.length ? absentText(names) : '');
      return true;
    }
    if (button('[data-gv-end-keep]') && groupSessionUi.endAsk) {
      finishGroupClass();
      return true;
    }
    if (button('[data-gv-end-back]')) {
      groupSessionUi.endAsk = null;
      renderTrainingGroupMode();
      return true;
    }
    const absentButton = button('[data-gv-round-absent]');
    if (absentButton && groupSessionUi.round) {
      groupSessionUi.round.absentAsk = absentButton.getAttribute('data-client-id');
      renderTrainingGroupMode();
      return true;
    }
    if (button('[data-gv-round-absent-no]') && groupSessionUi.round) {
      groupSessionUi.round.absentAsk = '';
      renderTrainingGroupMode();
      return true;
    }
    const absentYes = button('[data-gv-round-absent-yes]');
    if (absentYes && groupSessionUi.round) {
      const clientId = absentYes.getAttribute('data-client-id');
      const name = getGroupShortName(clientId);
      markGroupClientAbsent(clientId);
      groupSessionUi.message = absentText([name]);
      renderTrainingGroupMode();
      return true;
    }
    if (button('[data-gv-round-open]')) {
      openGroupRound();
      renderTrainingGroupMode();
      return true;
    }
    if (button('[data-gv-round-back]')) {
      groupSessionUi.round = null;
      // v0.9.63: los de "Como lo planeado" sin RIR quedan en Mantener.
      groupSessionUi.quickRir = [];
      renderTrainingGroupMode();
      return true;
    }
    // ---- v0.9.63 ----
    const planButton = button('[data-gv-plan]');
    if (planButton) {
      quickConfirmGroupExercise(planButton.getAttribute('data-client-id'), planButton.getAttribute('data-plan-exercise-id'));
      return true;
    }
    if (button('[data-gv-undo]')) {
      undoGroupQuick();
      return true;
    }
    const quickRirButton = button('[data-gv-quick-rir]');
    if (quickRirButton) {
      setGroupQuickRir(quickRirButton.getAttribute('data-client-id'), quickRirButton.getAttribute('data-plan-exercise-id'), Number(quickRirButton.getAttribute('data-gv-quick-rir')));
      renderTrainingGroupMode();
      return true;
    }
    const quickDecision = button('[data-gv-quick-decision]');
    if (quickDecision) {
      cycleGroupQuickDecision(quickDecision.getAttribute('data-client-id'), quickDecision.getAttribute('data-plan-exercise-id'));
      renderTrainingGroupMode();
      return true;
    }
    const correctButton = button('[data-group-correct]');
    if (correctButton) {
      groupSessionUi.message = '';
      reopenGroupExercise(correctButton.getAttribute('data-client-id'), correctButton.getAttribute('data-plan-exercise-id'));
      return true;
    }
    const correctSave = button('[data-group-correct-save]');
    if (correctSave) {
      const clientId = correctSave.getAttribute('data-client-id');
      const planExerciseId = correctSave.getAttribute('data-plan-exercise-id');
      reviewGroupDraftValues(clientId, planExerciseId).then(() => {
        const result = confirmGroupExercise(clientId, planExerciseId, { quick: true, render: false, keepFocus: true });
        if (result) {
          groupSessionUi.message = `✓ Corregido: ${getGroupShortName(clientId)}.`;
        }
        renderTrainingGroupMode();
      });
      return true;
    }
    const correctCancel = button('[data-group-correct-cancel]');
    if (correctCancel) {
      cancelGroupCorrection(correctCancel.getAttribute('data-client-id'), correctCancel.getAttribute('data-plan-exercise-id'));
      return true;
    }
    const deleteButton = button('[data-group-delete]');
    if (deleteButton) {
      groupSessionUi.deleteAsk = `${deleteButton.getAttribute('data-client-id')}::${deleteButton.getAttribute('data-plan-exercise-id')}`;
      renderTrainingGroupMode();
      return true;
    }
    const deleteYes = button('[data-group-delete-yes]');
    if (deleteYes) {
      deleteGroupExercise(deleteYes.getAttribute('data-client-id'), deleteYes.getAttribute('data-plan-exercise-id'));
      return true;
    }
    if (button('[data-group-delete-no]')) {
      groupSessionUi.deleteAsk = '';
      renderTrainingGroupMode();
      return true;
    }
    const rirButton = button('[data-gv-rir]');
    if (rirButton) {
      setGroupRoundRir(rirButton.getAttribute('data-client-id'), rirButton.getAttribute('data-plan-exercise-id'), Number(rirButton.getAttribute('data-gv-rir')));
      renderTrainingGroupMode();
      return true;
    }
    const decisionButton = button('[data-gv-decision]');
    if (decisionButton) {
      cycleGroupRoundDecision(decisionButton.getAttribute('data-client-id'), decisionButton.getAttribute('data-plan-exercise-id'));
      renderTrainingGroupMode();
      return true;
    }
    if (button('[data-gv-round-save]')) {
      saveGroupRound(false);
      return true;
    }
    if (button('[data-gv-round-save-anyway]')) {
      saveGroupRound(true);
      return true;
    }
    if (button('[data-gv-round-cancel-ask]') && groupSessionUi.round) {
      groupSessionUi.round.ask = false;
      renderTrainingGroupMode();
      return true;
    }
    return false;
  }

  // ---- Borrador de Modo Grupo (solo en este teléfono) ----
  // Se guarda a cada cambio en su propia clave por cuenta; nunca sube a la nube ni cuenta
  // como sesión. Al abrir: si es de hoy se retoma solo; si es de otro día se pregunta.

  function groupDraftOwnerReady() {
    // Con nube, el borrador espera a saber qué cuenta abrió sesión (también sin conexión).
    if (!window.VALHALLA.supabase?.isCloudEnabled?.()) {
      return true;
    }
    if (!groupDraftOwner) {
      // Por si el aviso de inicio de sesión llegó antes de que app.js lo escuchara.
      groupDraftOwner = window.VALHALLA.authGate?.getUser?.()?.id || '';
    }
    return Boolean(groupDraftOwner);
  }

  // v0.9.45: lo anotado en circuitos que todavía no se guardó (distinto de lo guardado hoy).
  // Lo ya guardado con "Guardar resultados" vive en la sesión: no va al borrador.
  function getUnsavedGroupCircuitDrafts() {
    const out = {};
    Object.keys(groupSessionUi.circuitDrafts || {}).forEach((key) => {
      const draft = groupSessionUi.circuitDrafts[key];
      if (!groupDraftApi.circuitEntryHasData(groupDraftApi.cleanCircuitEntry(draft))) {
        return;
      }
      const [clientId, blockId] = key.split('::');
      const saved = findGroupCircuitEntry(clientId, blockId)?.entry;
      const format = findGroupCircuit(blockId)?.format || saved?.format;
      if (saved && format && JSON.stringify(circuitsApi.normalizeResult(format, draft)) === JSON.stringify(circuitsApi.normalizeResult(format, saved))) {
        return;
      }
      out[key] = draft;
    });
    return out;
  }

  function groupUnconfirmedView() {
    return { drafts: groupSessionUi.drafts, circuits: getUnsavedGroupCircuitDrafts(), picker: groupSessionUi.picker, commentEditor: groupSessionUi.commentEditor };
  }

  function persistGroupDraft() {
    if (!groupDraftApi || !groupDraftChecked || groupSessionUi.pendingDraft || !groupDraftOwnerReady()) {
      return;
    }
    try {
      const key = groupDraftApi.storageKey(groupDraftOwner);
      const snapshot = groupDraftApi.buildSnapshot({ ownerId: groupDraftOwner, ui: { ...groupSessionUi, circuitDrafts: getUnsavedGroupCircuitDrafts() }, today: getTodayLocalDate() });
      if (groupDraftApi.isWorthSaving(snapshot)) {
        localStorage.setItem(key, JSON.stringify(snapshot));
      } else {
        localStorage.removeItem(key);
      }
    } catch (error) {
      console.warn('No se pudo guardar el borrador de Modo Grupo', error);
    }
  }

  function discardStoredGroupDraft() {
    try {
      localStorage.removeItem(groupDraftApi.storageKey(groupDraftOwner));
    } catch (error) {
      console.warn('No se pudo borrar el borrador de Modo Grupo', error);
    }
  }

  function applyGroupDraft(snapshot) {
    groupSessionUi.sessionDate = snapshot.sessionDate;
    groupSessionUi.dateIsManual = snapshot.sessionDate !== getTodayLocalDate();
    groupSessionUi.selectedClientIds = [...snapshot.selectedClientIds];
    groupSessionUi.dayChoices = { ...snapshot.dayChoices };
    groupSessionUi.drafts = JSON.parse(JSON.stringify(snapshot.drafts));
    groupSessionUi.picker = snapshot.picker ? { ...snapshot.picker } : null;
    groupSessionUi.commentEditor = snapshot.commentEditor ? { ...snapshot.commentEditor } : null;
    // v0.9.45: lo anotado en circuitos sin guardar vuelve a su tarjeta (la nota, abierta).
    groupSessionUi.circuitDrafts = {};
    Object.keys(snapshot.circuits || {}).forEach((key) => {
      const entry = snapshot.circuits[key];
      groupSessionUi.circuitDrafts[key] = { ...entry, noteOpen: Boolean(entry.note) };
    });
    groupSessionUi.circuitView = snapshot.circuitView ? { blockId: snapshot.circuitView.blockId } : null;
    groupSessionUi.circuitNotice = '';
    groupSessionUi.history = {};
    groupSessionUi.clientNotices = {};
    groupSessionUi.cancelAsk = false;
    groupSessionUi.focus = {};
    groupSessionUi.moreOpen = {};
    groupSessionUi.round = null;
    groupSessionUi.endAsk = null;
  }

  function checkGroupDraft() {
    if (groupDraftChecked || !groupDraftApi || !groupDraftOwnerReady()) {
      return;
    }
    groupDraftChecked = true;
    let snapshot = null;
    try {
      snapshot = groupDraftApi.readSnapshot(localStorage.getItem(groupDraftApi.storageKey(groupDraftOwner)), groupDraftOwner);
    } catch (error) {
      snapshot = null;
    }
    const kind = groupDraftApi.classify(snapshot, getTodayLocalDate());
    if (kind === 'same-day') {
      applyGroupDraft(snapshot);
      groupSessionUi.draftNotice = groupDraftApi.hasUnconfirmedData(snapshot) ? 'Recuperamos lo que tenías sin confirmar' : '';
    } else if (kind === 'other-day') {
      // No se mezcla con hoy: se pregunta (y mientras tanto no se pisa).
      groupSessionUi.pendingDraft = snapshot;
    }
  }

  // Al cambiar de cuenta (o cerrar sesión) no queda nada de la anterior en pantalla.
  function resetGroupSessionForAccount(ownerId) {
    groupDraftChecked = false;
    groupDraftOwner = ownerId;
    Object.assign(groupSessionUi, {
      selectedClientIds: [], sessionDate: getTodayLocalDate(), dateIsManual: false, dayChoices: {}, openClients: {}, drafts: {},
      message: '', picker: null, history: {}, clientNotices: {}, commentEditor: null, draftNotice: '', pendingDraft: null, cancelAsk: false,
      activeClientId: '', focus: {}, moreOpen: {}, clientsOpen: null, round: null, endAsk: null, importNotice: '',
      circuitView: null, circuitTimers: {}, circuitDrafts: {}, circuitNotice: '', quickRir: [], undo: null, deleteAsk: '', listScrollTo: ''
    });
    // Los vínculos de alumnos de la cuenta anterior no valen para esta.
    Object.assign(studentLinks, { loaded: false, ownerId: '', byClient: new Map() });
  }

  function groupClientNames(ids) {
    return ids.map((id) => getClientFirstName(getClientById(id))).join(', ');
  }

  function renderGroupDraftBanner() {
    const pending = groupSessionUi.pendingDraft;
    if (pending) {
      const names = groupClientNames(groupDraftApi.clientsWithData(pending).length ? groupDraftApi.clientsWithData(pending) : pending.selectedClientIds);
      return `
        <div class="notice warn group-draft-banner" data-group-draft-pending role="status">
          <p>Tienes un borrador sin confirmar del ${escapeHtml(formatGroupShortDate(pending.savedDay))}${names ? ` (${escapeHtml(names)})` : ''}. No se mezcla con la sesión de hoy: ¿lo retomas o lo descartas?</p>
          <p class="group-draft-lock">Para seguir usando Modo Grupo, elige una opción.</p>
          <div class="group-draft-actions">
            <button class="primary small" type="button" data-group-draft-resume>Retomarlo</button>
            <button class="secondary small" type="button" data-group-draft-discard>Descartarlo</button>
          </div>
        </div>`;
    }
    if (groupSessionUi.draftNotice) {
      return `
        <div class="notice ok group-draft-banner" data-group-draft-notice role="status">
          <span>${escapeHtml(groupSessionUi.draftNotice)}</span>
          <button class="ghost small" type="button" data-group-draft-dismiss>Cerrar</button>
        </div>`;
    }
    return '';
  }

  function groupHasUnconfirmed() {
    return Boolean(groupDraftApi) && groupDraftApi.hasUnconfirmedData(groupUnconfirmedView());
  }

  function renderGroupSessionActions() {
    if (!groupSessionUi.cancelAsk) {
      return '<div class="group-session-actions"><button class="ghost small" type="button" data-group-cancel>Descartar lo no confirmado</button></div>';
    }
    const names = groupClientNames(groupDraftApi.clientsWithData(groupUnconfirmedView()));
    return `
      <div class="notice warn group-session-actions" data-group-cancel-ask role="alert">
        <p>¿Descartar lo no confirmado${names ? ` de ${escapeHtml(names)}` : ''}? Se borra lo escrito sin confirmar (series, pesos, reps, RIR, aproximaciones, decisiones, comentarios, resultados de circuito sin guardar y la galería abierta) y se limpia la selección de alumnos. Lo ya confirmado no se toca.</p>
        <div class="group-draft-actions">
          <button class="danger small" type="button" data-group-cancel-yes>Sí, descartar</button>
          <button class="secondary small" type="button" data-group-cancel-no>No, seguir</button>
        </div>
      </div>`;
  }

  function cancelGroupSession() {
    // v0.9.63: una corrección abierta vuelve al peso objetivo que tenía (lo guardado sigue igual).
    cancelGroupCorrections();
    Object.assign(groupSessionUi, {
      selectedClientIds: [], dateIsManual: false, dayChoices: {}, openClients: {}, drafts: {}, picker: null, history: {},
      clientNotices: {}, commentEditor: null, draftNotice: '', cancelAsk: false,
      activeClientId: '', focus: {}, moreOpen: {}, clientsOpen: null, round: null, endAsk: null,
      circuitView: null, circuitDrafts: {}, circuitNotice: '', quickRir: [], undo: null, deleteAsk: '',
      message: 'Se descartó lo no confirmado. Lo ya confirmado sigue guardado.'
    });
    discardStoredGroupDraft();
  }

  function handleGroupDraftClick(target) {
    const button = (selector) => target.closest(selector);
    if (button('[data-group-draft-resume]') && groupSessionUi.pendingDraft) {
      const pending = groupSessionUi.pendingDraft;
      groupSessionUi.pendingDraft = null;
      applyGroupDraft(pending);
      groupSessionUi.draftNotice = `Recuperamos lo que tenías sin confirmar (del ${formatGroupShortDate(pending.savedDay)})`;
    } else if (button('[data-group-draft-discard]')) {
      groupSessionUi.pendingDraft = null;
      discardStoredGroupDraft();
    } else if (button('[data-group-draft-dismiss]')) {
      groupSessionUi.draftNotice = '';
    } else if (button('[data-group-cancel]')) {
      if (groupHasUnconfirmed()) {
        groupSessionUi.cancelAsk = true;
      } else {
        cancelGroupSession();
      }
    } else if (button('[data-group-cancel-yes]')) {
      cancelGroupSession();
    } else if (button('[data-group-cancel-no]')) {
      groupSessionUi.cancelAsk = false;
    } else {
      return false;
    }
    renderTrainingGroupMode();
    // Vista compacta: la confirmación sale bajo el encabezado; se lleva a la vista.
    if (groupSessionUi.cancelAsk) {
      els.groupSessionRows?.querySelector('[data-group-cancel-ask]')?.scrollIntoView({ block: 'nearest' });
    }
    return true;
  }

  function renderTrainingGroupMode() {
    if (!els.trainingGroupView) {
      return;
    }
    checkGroupDraft();
    renderTrainingGroupModeView();
    persistGroupDraft();
  }

  function renderTrainingGroupModeView() {
    // Si no se eligió otra fecha a mano, sigue siendo HOY (aunque la pestaña quedara abierta
    // desde ayer: antes la fecha se calculaba una sola vez, al cargar la app).
    if (!groupSessionUi.sessionDate || !groupSessionUi.dateIsManual) {
      groupSessionUi.sessionDate = getTodayLocalDate();
    }
    if (els.groupSessionDate && els.groupSessionDate.value !== groupSessionUi.sessionDate) {
      els.groupSessionDate.value = groupSessionUi.sessionDate;
    }
    // Con un borrador de otro día sin elegir, todo queda bloqueado hasta "Retomarlo" o "Descartarlo".
    const locked = Boolean(groupSessionUi.pendingDraft);
    if (els.groupSessionDate) {
      els.groupSessionDate.disabled = locked;
    }
    const activeClients = getActiveTrainingClients();
    groupSessionUi.selectedClientIds = groupSessionUi.selectedClientIds.filter((id) => activeClients.some((client) => client.id === id));
    if (groupSessionUi.picker && !groupSessionUi.selectedClientIds.includes(groupSessionUi.picker.clientId)) {
      groupSessionUi.picker = null;
    }
    const compact = groupSessionUi.layout === 'compact';
    els.trainingGroupView.classList.toggle('group-mode-view--compact', compact);
    const layoutToggle = els.trainingGroupView.querySelector('[data-group-layout-toggle]');
    if (layoutToggle) {
      layoutToggle.textContent = compact ? 'Ver lista' : 'Ver compacta';
      layoutToggle.setAttribute('aria-label', compact ? 'Ver todos los ejercicios en lista' : 'Ver un ejercicio a la vez');
      layoutToggle.disabled = locked;
    }
    if (els.groupSessionClients) {
      // v0.9.66: los que están en pausa ese día no se ofrecen (si ya estaban elegidos, siguen).
      const groupDate = els.groupSessionDate?.value || getTodayLocalDate();
      const offered = activeClients.filter((client) => !isClientPausedOn(client, groupDate) || groupSessionUi.selectedClientIds.includes(client.id));
      const chips = offered.length
        ? offered.map((client) => `
          <label class="group-session-client${groupSessionUi.selectedClientIds.includes(client.id) ? ' selected' : ''}" title="${escapeHtml(getClientDisplayName(client))}">
            <input type="checkbox" data-group-client="${escapeHtml(client.id)}" ${groupSessionUi.selectedClientIds.includes(client.id) ? 'checked' : ''} ${locked ? 'disabled' : ''}>
            <span>${escapeHtml(getClientDisplayName(client))}</span>
          </label>`).join('')
        : '<div class="muted">No hay alumnos activos.</div>';
      // Vista compacta con alumnos elegidos: la lista se pliega para que quepa la tarjeta.
      const folded = compact && groupSessionUi.selectedClientIds.length > 0;
      els.groupSessionClients.classList.toggle('group-session-clients--folded', folded);
      els.groupSessionClients.innerHTML = folded
        ? `<details class="group-clients-details" data-group-clients-details ${groupSessionUi.clientsOpen ? 'open' : ''}>
            <summary>Alumnos del grupo (${groupSessionUi.selectedClientIds.length}/4) · cambiar</summary>
            <div class="group-session-clients-list">${chips}</div>
          </details>`
        : chips;
      els.groupSessionClients.querySelector('[data-group-clients-details]')?.addEventListener('toggle', (event) => {
        groupSessionUi.clientsOpen = event.target.open;
      });
    }
    if (els.groupSessionMessage) {
      els.groupSessionMessage.textContent = groupSessionUi.message || '';
      els.groupSessionMessage.className = groupSessionUi.message.startsWith('✓') ? 'notice ok' : 'notice';
    }
    if (!els.groupSessionRows) {
      return;
    }
    if (locked) {
      els.groupSessionRows.innerHTML = renderGroupDraftBanner();
      return;
    }
    // B3.4: línea pequeña sobre lo traído de los alumnos (sin conexión o dos sesiones el mismo día).
    const importLine = groupSessionUi.importNotice
      ? `<p class="meta group-import-notice" data-group-import-notice role="status">${escapeHtml(groupSessionUi.importNotice)}</p>`
      : '';
    if (!groupSessionUi.selectedClientIds.length) {
      els.groupSessionRows.innerHTML = `${importLine}${renderGroupDraftBanner()}<div class="muted">Selecciona de 1 a 4 alumnos.</div>`;
      return;
    }
    els.groupSessionRows.querySelectorAll('details[data-group-row]').forEach((details) => {
      groupSessionUi.openClients[details.getAttribute('data-group-row')] = details.open;
    });
    if (compact) {
      els.groupSessionRows.innerHTML = importLine + renderGroupDraftBanner() + renderGroupCompact() + renderGroupUndoBar();
      return;
    }
    els.groupSessionRows.innerHTML = importLine + renderGroupDraftBanner() + renderGroupSessionActions() + renderGroupUndoBar() + groupSessionUi.selectedClientIds.map((clientId, position) => {
      const client = getClientById(clientId);
      const name = escapeHtml(client ? getClientDisplayName(client) : 'Alumno');
      const isOpen = groupSessionUi.openClients[clientId] ?? position === 0;
      const context = getGroupDayContext(clientId);
      if (!context) {
        return `<details class="group-athlete-row" data-group-row="${escapeHtml(clientId)}" ${isOpen ? 'open' : ''}><summary class="group-athlete-heading"><h3>${name}</h3></summary><div class="notice warn">No tiene un programa activo con ejercicios.</div></details>`;
      }
      const { assignment, day, exercises } = context;
      const done = exercises.filter((exercise) => findConfirmedGroupExercise(clientId, exercise.id)).length;
      const inHistory = groupSessionUi.history[clientId] !== undefined;
      const previousCount = inHistory ? 0 : getPreviousGroupDaySessions(clientId, day).length;
      const picker = groupSessionUi.picker;
      const addingHere = picker && picker.clientId === clientId && picker.mode === 'add';
      const notice = groupSessionUi.clientNotices[clientId];
      const body = inHistory
        ? renderGroupHistory(clientId, context)
        : `
          <div class="group-exercise-list">
            ${exercises.map((exercise, index) => renderGroupExerciseRow(clientId, client, context, exercise, index)).join('')}
          </div>
          ${addingHere ? renderGroupPicker(clientId, context) : `<button class="secondary group-add-btn" type="button" data-group-add data-client-id="${escapeHtml(clientId)}">+ Agregar ejercicio</button>`}`;
      return `
        <details class="group-athlete-row" data-group-row="${escapeHtml(clientId)}" ${isOpen ? 'open' : ''}>
          <summary class="group-athlete-heading">
            <div><h3>${name}</h3><div class="meta">${escapeHtml(assignment.programName || 'Programa')}</div></div>
            <span class="pill group-progress${done === exercises.length ? ' group-progress--done' : ''}">${done} de ${exercises.length} ejercicios confirmados</span>
          </summary>
          ${renderGroupDaySelect(clientId, assignment, day, inHistory)}
          ${inHistory ? '' : `<button class="secondary small group-history-open" type="button" data-group-history-open data-client-id="${escapeHtml(clientId)}" ${previousCount ? '' : 'disabled'} title="${previousCount ? 'Ver su sesión anterior de este día' : 'No hay sesiones anteriores de este día'}">◀ Sesión anterior</button>`}
          ${inHistory ? '' : `<button class="secondary small" type="button" data-client-student-view="${escapeHtml(clientId)}">Vista alumno</button>`}
          ${notice ? `<p class="notice ok group-client-notice" role="status">${escapeHtml(notice)}</p>` : ''}
          ${body}
        </details>`;
    }).join('');
  }

  function findGroupPlanExercise(clientId, planExerciseId) {
    const context = getGroupDayContext(clientId);
    const planExercise = context?.exercises.find((exercise) => exercise.id === planExerciseId) || null;
    return planExercise ? { ...context, planExercise } : null;
  }

  // Peso de la próxima sesión según la decisión (v0.9.43, lista y vista compacta): parte del
  // objetivo del programa. Mantener = objetivo; Subir = objetivo + 2,5; Bajar = objetivo − 10 %
  // redondeado a 2,5. Sin objetivo, parte del peso de hoy (la serie más pesada del borrador).
  function getGroupProposedWeight(planExercise, decision, draft) {
    const target = Number(planExercise.targetWeight || 0);
    const todayWeights = Array.from({ length: Math.max(1, Math.round(Number(draft?.setCount)) || 1) }, (_, index) => Number(String(draft?.[`s${index + 1}Weight`] ?? '').replace(',', '.')))
      .filter((weight, index) => String(draft?.[`s${index + 1}Weight`] ?? '').trim() !== '' && Number.isFinite(weight));
    const base = target > 0 ? target : (todayWeights.length ? Math.max(...todayWeights) : 0);
    const roundToPlate = (weight) => Math.round(weight / 2.5) * 2.5;
    return decision === 'up'
      ? base + 2.5
      : decision === 'down'
        ? Math.max(0, roundToPlate(base * 0.9))
        : base;
  }

  function selectGroupDecision(clientId, planExerciseId, decision) {
    const row = findGroupPlanExercise(clientId, planExerciseId);
    if (!row) {
      return;
    }
    const draft = getGroupDraft(clientId, row.planExercise);
    draft.decision = decision;
    draft.proposedWeight = String(getGroupProposedWeight(row.planExercise, decision, getResolvedGroupDraft(clientId, row, row.planExercise)));
    draft.error = '';
    groupSessionUi.message = '';
    renderTrainingGroupMode();
  }

  // "+ serie" / "− serie" en Modo Grupo: solo cambia esta sesión. "− serie" quita la
  // última serie únicamente si está vacía; nunca borra una serie con datos. Mínimo 1.
  function adjustGroupSetCount(clientId, planExerciseId, delta) {
    const row = findGroupPlanExercise(clientId, planExerciseId);
    if (!row) {
      return;
    }
    const draft = getGroupDraft(clientId, row.planExercise);
    // Con lo del alumno a la vista, cuentan también sus series (B3.4).
    const resolved = getResolvedGroupDraft(clientId, row, row.planExercise);
    draft.error = '';
    if (delta > 0) {
      draft.setCount = Math.min(GROUP_MAX_SETS, resolved.setCount + 1);
    } else if (resolved.setCount > 1) {
      const last = resolved.setCount;
      const hasData = [resolved[`s${last}Weight`], resolved[`s${last}Reps`], resolved[`s${last}Seconds`]].some((value) => String(value ?? '').trim() !== '');
      if (hasData) {
        draft.error = `La serie ${last} tiene datos: bórralos antes de quitarla`;
      } else {
        // Si el alumno tenía datos en esa serie (y el entrenador los borró), queda vacía a propósito.
        const prefill = getGroupStudentPrefill(clientId, row, row.planExercise)?.values || {};
        delete draft[`s${last}Done`];
        [`s${last}Weight`, `s${last}Reps`, `s${last}Seconds`].forEach((key) => {
          if (prefill[key]) {
            draft[key] = '';
          } else {
            delete draft[key];
          }
        });
        draft.setCount = last - 1;
      }
    }
    renderTrainingGroupMode();
  }

  // "Repetir última vez": llena las casillas vacías con la última vez (group-draft-core.js).
  // Solo llena el formulario: no guarda ni confirma.
  function repeatLastGroupPerformance(clientId, planExerciseId) {
    const row = findGroupPlanExercise(clientId, planExerciseId);
    if (!row) {
      return;
    }
    const found = findLastGroupPerformance(clientId, row.planExercise, groupSessionUi.sessionDate);
    if (!found) {
      return;
    }
    const key = `${clientId}::${row.planExercise.id}`;
    const result = groupDraftApi.fillFromLast(getResolvedGroupDraft(clientId, row, row.planExercise), groupDraftApi.lastSetValues(getGroupEffectiveSets(found.exercise)), GROUP_MAX_SETS);
    groupSessionUi.drafts[key] = { ...result.draft, error: '' };
    renderTrainingGroupMode();
  }

  // Series efectivas escritas en el borrador (las que tienen peso).
  function getGroupDraftEffectiveEntries(draft) {
    // v0.9.44: por tiempo, las que tienen segundos.
    if (groupRoundApi.isTimeDraft(draft)) {
      return Array.from({ length: draft.setCount }, (_, index) => index + 1)
        .map((n) => ({ seconds: String(draft[`s${n}Seconds`] ?? '').trim().replace(',', '.') }))
        .filter((entry) => entry.seconds !== '' && Number.isFinite(Number(entry.seconds)));
    }
    return Array.from({ length: draft.setCount }, (_, index) => index + 1)
      .map((n) => ({ weight: String(draft[`s${n}Weight`] ?? '').trim(), reps: String(draft[`s${n}Reps`] ?? '').trim() }))
      .filter((entry) => entry.weight !== '' && Number.isFinite(Number(entry.weight)));
  }

  // Series: aproximaciones (solo pesos) y efectivas con las repeticiones tal como se
  // escribieron; una repetición vacía se guarda como "sin dato" (null), nunca 1 ni 0.
  function buildGroupDraftSets(draft, effective) {
    const rir = String(draft.rir ?? '').trim() !== '' && Number.isFinite(Number(draft.rir)) ? Number(draft.rir) : null;
    // v0.9.51: cada serie lleva su createdAt (antes faltaba y la normalización ponía "ahora",
    // distinto en cada lectura: la carga desde la nube nunca coincidía).
    const createdAt = new Date().toISOString();
    const warmups = String(draft.warmups || '').match(/[0-9]+(?:[.,][0-9]+)?/g) || [];
    const sets = warmups.map((weight, index) => ({
      setNumber: index + 1,
      weight: Number(weight.replace(',', '.')),
      reps: null,
      setType: 'A',
      completed: true,
      createdAt
    }));
    effective.forEach((entry, index) => {
      if (entry.seconds !== undefined) {
        // Serie por tiempo: segundos, sin kilos ni repeticiones.
        sets.push({
          setNumber: sets.length + 1,
          weight: 0,
          reps: null,
          seconds: Math.round(Number(entry.seconds)),
          setType: 'S',
          rir: index === effective.length - 1 ? rir : null,
          completed: true,
          createdAt
        });
        return;
      }
      sets.push({
        setNumber: sets.length + 1,
        weight: Number(entry.weight),
        reps: entry.reps === '' ? null : Number(entry.reps),
        setType: 'S',
        rir: index === effective.length - 1 ? rir : null,
        completed: true,
        createdAt
      });
    });
    return sets;
  }

  // B3.4: sin sesión de Modo Grupo en la fecha, la que trajo "Traer registros" del mismo
  // día del programa pasa a ser la de Modo Grupo (así no quedan dos sesiones el mismo día).
  function adoptGroupStudentSession(clientId, day) {
    const session = getTrainingSessionsByClient(clientId).find((item) => !item.groupSessionId
      && item.date === groupSessionUi.sessionDate && item.programDayId === day.id
      && getSessionExercises(item).some((exercise) => (exercise.sets || []).some((setEntry) => coachSetsApi?.isStudentSet(setEntry))));
    if (session) {
      session.groupSessionId = getGroupSessionId();
    }
    return session || null;
  }

  // Agrega un ejercicio hecho a la sesión de Modo Grupo del alumno (la crea si no hay).
  function appendGroupPerformedExercise(clientId, context, planExercise, sets, notes) {
    const { assignment, day } = context;
    let session = findGroupSessionForClient(clientId) || adoptGroupStudentSession(clientId, day);
    const performed = {
      id: dataApi.createId('tx-exercise'),
      programExerciseId: planExercise.id,
      libraryExerciseId: planExercise.libraryExerciseId || '',
      exerciseName: planExercise.exerciseName,
      order: (session ? getSessionExercises(session).length : 0) + 1,
      plannedSets: sets.filter((setEntry) => setEntry.setType === 'S').length,
      plannedRepMin: planExercise.repMin ?? planExercise.repRangeMin ?? null,
      plannedRepMax: planExercise.repMax ?? planExercise.repRangeMax ?? null,
      targetWeight: Number(planExercise.targetWeight || 0),
      restSeconds: Number(planExercise.restSeconds || 90),
      coachNotes: planExercise.notes || '',
      sets
    };
    // v0.9.44: por tiempo y dentro de una superserie (solo si lo es).
    if (isTimedExercise(planExercise)) {
      performed.measure = 'time';
      if (planExercise.durationSeconds) {
        performed.plannedSeconds = Number(planExercise.durationSeconds);
      }
    }
    if (planExercise.blockId) {
      performed.blockId = planExercise.blockId;
    }
    // v0.9.64: las reps se anotaron por lado (Progreso lo muestra).
    if (planExercise.perSide === true) {
      performed.perSide = true;
    }
    if (session) {
      session.exercises = [...getSessionExercises(session), performed];
    } else {
      session = {
        id: dataApi.createId('tx-session'),
        clientId,
        planId: assignment.programId || null,
        programAssignmentId: assignment.id,
        programDayId: day.id,
        programDayName: day.name || '',
        groupSessionId: getGroupSessionId(),
        date: groupSessionUi.sessionDate,
        title: `Modo Grupo · ${day.name || 'Entrenamiento'}`,
        status: 'completed',
        notes: JSON.stringify(notes),
        exercises: [performed]
      };
      state.trainingsV08.sessions.push(session);
    }
    return { session, performed };
  }

  // Antes de cambiar un ejercicio: lo escrito y sin confirmar se guarda en el historial
  // tal cual (sin tocar el plan). Devuelve la sesión si guardó algo.
  function saveGroupDraftToHistory(clientId, context, planExercise) {
    const key = `${clientId}::${planExercise.id}`;
    const draft = groupSessionUi.drafts[key];
    delete groupSessionUi.drafts[key];
    if (!groupDraftHasData(draft) || findConfirmedGroupExercise(clientId, planExercise.id)) {
      return null;
    }
    const sets = buildGroupDraftSets(draft, getGroupDraftEffectiveEntries(draft));
    if (!sets.length && !draft.comment) {
      return null;
    }
    const { session, performed } = appendGroupPerformedExercise(clientId, context, planExercise, sets, { decision: 'changed', exercise: planExercise.exerciseName || '' });
    performed.plannedSets = draft.setCount;
    if (draft.comment) {
      performed.comment = draft.comment;
    }
    return session;
  }

  // options (v0.9.63): quick = el RIR no es obligatorio y, sin decisión, queda "Mantener"
  // ("✓ Como lo planeado" y "Corregir"); render = false no redibuja; keepFocus = no mueve la
  // tarjeta. Devuelve lo necesario para "Deshacer" (o null si no guardó).
  function confirmGroupExercise(clientId, planExerciseId, options = {}) {
    const { render = true, keepFocus = false } = options;
    const redraw = () => {
      if (render) {
        renderTrainingGroupMode();
      }
    };
    const row = findGroupPlanExercise(clientId, planExerciseId);
    if (!row) {
      return null;
    }
    const { assignment, day, planExercise } = row;
    const stored = getGroupDraft(clientId, planExercise);
    // Lo que se ve: lo del alumno con lo que tocó el entrenador encima (B3.4).
    const draft = getResolvedGroupDraft(clientId, row, planExercise);
    // v0.9.44: un ejercicio por tiempo no decide Subir/Mantener/Bajar ni cambia el peso objetivo
    // (se guarda como "solo hoy"); el RIR solo se exige si el programa lo pide.
    const timed = isTimedExercise(planExercise);
    const onlyToday = planExercise.overrideScope === 'today' || timed;
    // v0.9.63: corrigiendo lo ya guardado, el RIR tampoco es obligatorio (puede no haberlo tenido).
    const correcting = findCorrectingGroupExercise(clientId, planExercise.id);
    const quick = Boolean(options.quick || correcting);
    const fail = (message) => {
      stored.error = message;
      redraw();
      return null;
    };
    if (findConfirmedGroupExercise(clientId, planExercise.id)) {
      redraw();
      return null;
    }
    const effective = getGroupDraftEffectiveEntries(draft);
    if (!effective.length) {
      return fail(timed ? 'Registra los segundos de al menos una serie' : 'Registra el peso de al menos una serie');
    }
    if (!quick && groupAsksRir(planExercise) && (String(draft.rir ?? '').trim() === '' || !Number.isFinite(Number(draft.rir)))) {
      return fail('Falta el RIR final');
    }
    let decision = draft.decision;
    let proposedText = draft.proposedWeight;
    if (!onlyToday && !decision && quick) {
      // Sin RIR contestado: la decisión queda en "Mantener". v0.9.64: la doble progresión solo si
      // algo se escribió a mano o hay RIR (options.noProgression la apaga).
      decision = (options.noProgression ? '' : getGroupSuggestedDecision(draft.rir, planExercise, draft)) || 'keep';
      proposedText = String(getGroupProposedWeight(planExercise, decision, draft));
    }
    if (!onlyToday && !decision) {
      return fail('Elige Subir, Mantener o Bajar');
    }
    const proposedWeight = decimalApi.parse(String(proposedText ?? ''));
    if (!onlyToday && (proposedWeight === null || !Number.isFinite(proposedWeight) || proposedWeight < 0)) {
      return fail('La próxima sesión necesita un peso válido');
    }

    // Primero lo hecho (con el peso objetivo que tenía hoy), después el plan.
    // B3.4: cada serie se compara con la del alumno; lo que cambió o él no registró se
    // escribe en student_sets (solo si el alumno registra sus series).
    // v0.9.63: al corregir se compara con lo guardado: solo se escribe lo que cambió.
    const coachSets = getCoachSetsTarget(clientId);
    const studentFound = correcting || findGroupStudentExercise(clientId, day.id, planExercise.id);
    // Para "Deshacer": cómo estaba todo antes de guardar.
    const previousSets = studentFound ? JSON.parse(JSON.stringify(studentFound.exercise.sets || [])) : [];
    const groupIdsBefore = new Map(getTrainingSessionsByClient(clientId).map((item) => [item.id, item.groupSessionId || '']));
    const targetsBefore = snapshotGroupTargets(clientId, assignment);
    const plan = coachSetsApi
      ? coachSetsApi.planConfirm({ previous: studentFound?.exercise.sets || [], confirmed: buildGroupDraftSets(draft, effective), write: Boolean(coachSets.ownerId), mark: coachSets.known })
      : { sets: buildGroupDraftSets(draft, effective), changes: [] };
    const sessionNotes = onlyToday
      ? { decision: 'today', proposedExercise: planExercise.exerciseName }
      : { decision, proposedWeight, proposedExercise: planExercise.exerciseName };
    let session;
    let performed;
    if (studentFound) {
      // Se completa el ejercicio que trajo "Traer registros" o el que se está corrigiendo (no se agrega otro).
      ({ session, exercise: performed } = studentFound);
      performed.sets = plan.sets;
      if (!correcting) {
        // El peso objetivo que tenía hoy ("Corregir" y "Eliminar" vuelven a ese).
        performed.targetWeight = Number(planExercise.targetWeight || 0);
      }
      if (!session.groupSessionId) {
        session.groupSessionId = getGroupSessionId();
      }
    } else {
      ({ session, performed } = appendGroupPerformedExercise(clientId, row, planExercise, plan.sets, sessionNotes));
    }
    performed.plannedSets = draft.setCount;
    if (draft.comment) {
      performed.comment = draft.comment;
    } else if (correcting) {
      delete performed.comment;
    }
    const coachBase = {
      ownerId: coachSets.ownerId, clientId, assignmentId: assignment.id, sessionDate: groupSessionUi.sessionDate, dayId: day.id, exerciseId: planExercise.id
    };
    if (plan.changes.length) {
      queueCoachSets(coachSets.ownerId, coachBase, plan.changes);
    }

    // Nuevo peso objetivo en el programa de ESTE alumno: su asignación y sus cambios
    // "de aquí en adelante" del mismo ejercicio. Un ejercicio de "solo hoy" no cambia nada.
    if (!onlyToday) {
      const libraryExerciseId = planExercise.libraryExerciseId || '';
      const exerciseName = String(planExercise.exerciseName || '').trim().toLowerCase();
      const sameExercise = (exercise) => (libraryExerciseId
        ? exercise.libraryExerciseId === libraryExerciseId
        : String(exercise.exerciseName || '').trim().toLowerCase() === exerciseName);
      const planExercises = assignment.days.flatMap((programDay) => (programDay.exercises || []).filter(sameExercise));
      planExercises.forEach((exercise) => {
        exercise.targetWeight = proposedWeight;
      });
      if (planExercises.length) {
        assignment.updatedAt = new Date().toISOString();
      }
      getClientOverrides()
        .filter((override) => override.clientId === clientId && override.scope === 'forward' && !override.endDate && (override.id === planExercise.overrideId || sameExercise(override.exercise)))
        .forEach((override) => {
          override.exercise.targetWeight = proposedWeight;
          override.updatedAt = new Date().toISOString();
        });
    }
    saveSessionState();
    if (isCloudSessionActive()) {
      syncSessionToCloud(session).catch((error) => console.error(error));
    }
    delete groupSessionUi.drafts[`${clientId}::${planExercise.id}`];
    groupSessionUi.message = '';
    // Vista compacta: la tarjeta pasa sola al siguiente ejercicio pendiente del alumno.
    if (!keepFocus) {
      advanceGroupFocus(clientId, row.exercises.findIndex((exercise) => exercise.id === planExercise.id));
    }
    redraw();
    return {
      clientId,
      planExerciseId: planExercise.id,
      sessionId: session.id,
      exerciseId: performed.id,
      fromStudent: Boolean(studentFound),
      previousSets,
      groupIdsBefore,
      targetsBefore,
      decision: onlyToday ? '' : decision,
      proposedWeight: onlyToday ? null : proposedWeight,
      coachBase,
      changes: plan.changes
    };
  }

  // ---- v0.9.63 · Peso objetivo: foto para "Deshacer" y vuelta al de antes para "Corregir" ----

  // Peso objetivo de todos los ejercicios de la asignación y de los cambios "de aquí en adelante"
  // del alumno (lo único que toca confirmar).
  function snapshotGroupTargets(clientId, assignment) {
    const items = [];
    (assignment?.days || []).forEach((programDay) => (programDay.exercises || []).forEach((exercise) => items.push([exercise, exercise.targetWeight])));
    const overrides = getClientOverrides().filter((override) => override.clientId === clientId && override.exercise);
    return {
      assignment,
      assignmentUpdatedAt: assignment?.updatedAt,
      items,
      overrides: overrides.map((override) => [override, override.exercise.targetWeight, override.updatedAt])
    };
  }

  function restoreGroupTargets(snapshot) {
    if (!snapshot) {
      return;
    }
    snapshot.items.forEach(([exercise, value]) => {
      exercise.targetWeight = value;
    });
    if (snapshot.assignment) {
      snapshot.assignment.updatedAt = snapshot.assignmentUpdatedAt;
    }
    snapshot.overrides.forEach(([override, value, updatedAt]) => {
      override.exercise.targetWeight = value;
      override.updatedAt = updatedAt;
    });
  }

  // El mismo ejercicio en el programa del alumno (la regla de confirmar).
  function groupSameExerciseMatcher(planExercise) {
    const libraryExerciseId = planExercise.libraryExerciseId || '';
    const exerciseName = String(planExercise.exerciseName || '').trim().toLowerCase();
    return (exercise) => Boolean(exercise) && (libraryExerciseId
      ? exercise.libraryExerciseId === libraryExerciseId
      : String(exercise.exerciseName || '').trim().toLowerCase() === exerciseName);
  }

  // Pone el peso objetivo del ejercicio (asignación y "de aquí en adelante") en value. Solo si
  // ese ejercicio no se volvió a guardar en una fecha posterior (si no, el peso ya es de otra
  // sesión y no se toca). Devuelve el peso que tenía, o null si no cambió nada.
  function setGroupExerciseTarget(clientId, row, value) {
    const { assignment, planExercise } = row;
    if (planExercise.overrideScope === 'today' || isTimedExercise(planExercise) || !Number.isFinite(Number(value))) {
      return null;
    }
    const sameExercise = groupSameExerciseMatcher(planExercise);
    const later = getTrainingSessionsByClient(clientId).some((session) => session.date > groupSessionUi.sessionDate
      && getSessionExercises(session).some((exercise) => exercise.programExerciseId === planExercise.id || sameExercise(exercise)));
    if (later) {
      return null;
    }
    const before = Number(planExercise.targetWeight || 0);
    const now = new Date().toISOString();
    const planExercises = assignment.days.flatMap((programDay) => (programDay.exercises || []).filter(sameExercise));
    planExercises.forEach((exercise) => {
      exercise.targetWeight = Number(value);
    });
    if (planExercises.length) {
      assignment.updatedAt = now;
    }
    getClientOverrides()
      .filter((override) => override.clientId === clientId && override.scope === 'forward' && !override.endDate && (override.id === planExercise.overrideId || sameExercise(override.exercise)))
      .forEach((override) => {
        override.exercise.targetWeight = Number(value);
        override.updatedAt = now;
      });
    if (planExercise.overrideId && planExercise.overrideScope !== 'today') {
      planExercise.targetWeight = Number(value);
    }
    return before;
  }

  // ---- v0.9.64 · Aviso de peso raro en Modo Grupo ----
  // Antes de guardar, cada serie (o solo la n) se compara con la última vez de ese alumno en ese
  // ejercicio (set-check-core.js). Si es rara se pregunta: "Sí, 75" la deja (y no se vuelve a
  // preguntar por ese valor) y "Era 7,5" la cambia en el borrador. Sin última vez solo preguntan los límites (400 kg, 40 reps).
  const groupCheckedValues = {};

  async function reviewGroupDraftValues(clientId, planExerciseId, onlySet = 0) {
    if (!setCheckApi) {
      return;
    }
    const row = findGroupPlanExercise(clientId, planExerciseId);
    if (!row || isTimedExercise(row.planExercise)) {
      return;
    }
    // Sin última vez igual se revisan los límites (más de 400 kg o 40 reps).
    const lastSets = getGroupLastSets(clientId, row.planExercise).sets;
    const stored = getGroupDraft(clientId, row.planExercise);
    const total = getResolvedGroupDraft(clientId, row, row.planExercise).setCount;
    for (let n = onlySet || 1; n <= (onlySet || total); n += 1) {
      for (const field of ['weight', 'reps']) {
        const key = `s${n}${field === 'weight' ? 'Weight' : 'Reps'}`;
        const resolved = getResolvedGroupDraft(clientId, row, row.planExercise);
        const problem = setCheckApi.check({ weight: resolved[`s${n}Weight`], reps: resolved[`s${n}Reps`] }, setCheckApi.referenceFor(lastSets, n), { fields: [field] });
        const okKey = `${clientId}::${planExerciseId}::${key}`;
        if (!problem || groupCheckedValues[okKey] === String(problem.typed)) {
          continue;
        }
        // eslint-disable-next-line no-await-in-loop
        const answer = await setCheckApi.ask(problem);
        if (answer === 'alt') {
          stored[key] = String(problem.previous);
        } else {
          groupCheckedValues[okKey] = String(problem.typed);
        }
      }
    }
    persistGroupDraft();
  }

  // ---- v0.9.63 · "Corregir" y "Eliminar" un ejercicio ya guardado ----
  // Corregir reabre las casillas con lo guardado y deja el peso objetivo como estaba antes de
  // guardar (la decisión se recalcula). Al volver a guardar se usa el mismo camino de siempre
  // (confirmGroupExercise) sobre el mismo ejercicio: a student_sets va solo lo que cambió.
  // Nunca se borra lo que el alumno anotó desde su app.

  function reopenGroupExercise(clientId, planExerciseId, { render = true, keepFocus = false } = {}) {
    const row = findGroupPlanExercise(clientId, planExerciseId);
    const found = row ? findConfirmedGroupExercise(clientId, planExerciseId) : null;
    if (!found) {
      return false;
    }
    const { planExercise } = row;
    const timed = isTimedExercise(planExercise);
    const savedTarget = Number(found.exercise.targetWeight ?? planExercise.targetWeight ?? 0);
    const changedFrom = setGroupExerciseTarget(clientId, row, savedTarget);
    const draft = { ...groupRoundApi.draftFromSets(found.exercise.sets, { timed }), decision: '', proposedWeight: '', error: '', correcting: found.exercise.id };
    if (timed) {
      draft.measure = 'time';
    }
    if (changedFrom !== null) {
      draft.correctFrom = String(changedFrom);
    }
    if (found.exercise.comment) {
      draft.comment = { ...found.exercise.comment };
    }
    const fresh = findGroupPlanExercise(clientId, planExerciseId)?.planExercise || planExercise;
    if (planExercise.overrideScope !== 'today' && !timed) {
      draft.decision = getGroupSuggestedDecision(draft.rir, fresh, draft) || 'keep';
      draft.proposedWeight = String(getGroupProposedWeight(fresh, draft.decision, draft));
    } else {
      draft.proposedWeight = String(Number(fresh.targetWeight || 0));
    }
    groupSessionUi.drafts[`${clientId}::${planExerciseId}`] = draft;
    const index = row.exercises.findIndex((exercise) => exercise.id === planExerciseId);
    if (index >= 0 && !keepFocus) {
      groupSessionUi.focus[clientId] = { id: planExerciseId, index };
    }
    groupSessionUi.deleteAsk = '';
    saveSessionState();
    persistGroupDraft();
    if (render) {
      renderTrainingGroupMode();
    }
    return true;
  }

  // "Cancelar corrección": queda lo guardado y el peso objetivo que tenía.
  function cancelGroupCorrection(clientId, planExerciseId, { render = true } = {}) {
    const key = `${clientId}::${planExerciseId}`;
    const draft = groupSessionUi.drafts[key];
    if (!draft?.correcting) {
      return;
    }
    const row = findGroupPlanExercise(clientId, planExerciseId);
    if (row && String(draft.correctFrom ?? '').trim() !== '') {
      setGroupExerciseTarget(clientId, row, Number(draft.correctFrom));
    }
    delete groupSessionUi.drafts[key];
    saveSessionState();
    persistGroupDraft();
    if (render) {
      renderTrainingGroupMode();
    }
  }

  // Antes de borrar borradores (Descartar, No vino): las correcciones abiertas vuelven al peso
  // objetivo que tenían (lo guardado no cambió).
  function cancelGroupCorrections(clientId = '') {
    Object.keys(groupSessionUi.drafts).forEach((key) => {
      const [owner, planExerciseId] = key.split('::');
      if (groupSessionUi.drafts[key]?.correcting && (!clientId || owner === clientId)) {
        cancelGroupCorrection(owner, planExerciseId, { render: false });
      }
    });
  }

  // ¿La serie vino de la app del alumno? (suya, o suya corregida por el entrenador).
  function isGroupStudentOrigin(setEntry) {
    return Boolean(coachSetsApi?.isStudentSet(setEntry) || setEntry?.studentSetId);
  }

  // "Eliminar" (después de "Sí, eliminar"): quita lo que guardó el entrenador. Las series que
  // anotó el alumno desde su app quedan (vuelven a "Registrado por …", sin revisar). En
  // student_sets solo se vacían las series que escribió el entrenador.
  function deleteGroupExercise(clientId, planExerciseId) {
    const row = findGroupPlanExercise(clientId, planExerciseId);
    const found = row ? findSavedGroupExercise(clientId, planExerciseId) : null;
    groupSessionUi.deleteAsk = '';
    if (!found) {
      renderTrainingGroupMode();
      return;
    }
    const key = `${clientId}::${planExerciseId}`;
    const { session, exercise } = found;
    if (!groupSessionUi.drafts[key]?.correcting) {
      setGroupExerciseTarget(clientId, row, Number(exercise.targetWeight ?? row.planExercise.targetWeight ?? 0));
    }
    const coachSets = getCoachSetsTarget(clientId);
    const changes = [];
    ['A', 'S'].forEach((type) => {
      (exercise.sets || [])
        .filter((setEntry) => String(setEntry.setType || 'S').toUpperCase() === type)
        .sort((first, second) => Number(first.setNumber || 0) - Number(second.setNumber || 0))
        .forEach((setEntry, index) => {
          if (coachSets.ownerId && !isGroupStudentOrigin(setEntry)) {
            changes.push({ setType: type, setNumber: index + 1, weight: null, reps: null, rir: null });
          }
        });
    });
    const kept = (exercise.sets || []).filter(isGroupStudentOrigin).map((setEntry) => ({ ...setEntry, loggedBy: 'student', coachValidated: false }));
    if (kept.length) {
      exercise.sets = kept;
      delete exercise.comment;
    } else {
      session.exercises = getSessionExercises(session).filter((item) => item.id !== exercise.id);
      if (!session.exercises.length && !(Array.isArray(session.circuits) && session.circuits.length)) {
        state.trainingsV08.sessions = state.trainingsV08.sessions.filter((item) => item.id !== session.id);
      }
    }
    if (changes.length) {
      queueCoachSets(coachSets.ownerId, {
        ownerId: coachSets.ownerId, clientId, assignmentId: row.assignment.id, sessionDate: groupSessionUi.sessionDate, dayId: row.day.id, exerciseId: planExerciseId
      }, changes);
    }
    delete groupSessionUi.drafts[key];
    groupSessionUi.quickRir = (groupSessionUi.quickRir || []).filter((item) => !(item.clientId === clientId && item.planExerciseId === planExerciseId));
    if (groupSessionUi.undo?.result.clientId === clientId && groupSessionUi.undo.result.planExerciseId === planExerciseId) {
      groupSessionUi.undo = null;
    }
    saveSessionState();
    persistGroupDraft();
    const name = getGroupShortName(clientId);
    groupSessionUi.message = `Eliminado: ${row.planExercise.exerciseName || 'Ejercicio'} de ${name}.${kept.length ? ` Quedan las series que ${name} anotó desde su app.` : ''}`;
    renderTrainingGroupMode();
  }

  // ---- v0.9.63 · "✓ Como lo planeado": un toque por ejercicio ----
  // Completa TODAS las series que faltan con lo precargado (lo mismo que se ve en gris), sin tocar
  // lo escrito a mano ni lo que anotó el alumno, y guarda con confirmGroupExercise (mismos campos
  // y mismo student_sets que serie por serie). Sin RIR la decisión queda "Mantener"; el RIR se
  // pregunta igual al cerrar la ronda. Pasa al siguiente alumno. "Deshacer" por 8 segundos.
  const GROUP_UNDO_MS = 8000;

  async function quickConfirmGroupExercise(clientId, planExerciseId) {
    const row = findGroupPlanExercise(clientId, planExerciseId);
    // Ya guardado o abierto para corregir: no (corrigiendo se usa "Guardar corrección").
    if (!row || findSavedGroupExercise(clientId, planExerciseId)) {
      return;
    }
    const { planExercise } = row;
    const key = `${clientId}::${planExerciseId}`;
    const draftBefore = groupSessionUi.drafts[key] ? JSON.parse(JSON.stringify(groupSessionUi.drafts[key])) : null;
    const focusBefore = groupSessionUi.focus[clientId] ? { ...groupSessionUi.focus[clientId] } : null;
    const stored = getGroupDraft(clientId, planExercise);
    // v0.9.64: primero se pregunta por lo escrito que sea raro (así "Era 75" es lo que se copia a las
    // series que faltan); lo precargado sale de la última vez.
    await reviewGroupDraftValues(clientId, planExerciseId);
    const resolved = getResolvedGroupDraft(clientId, row, planExercise);
    const { fill, missing } = groupRoundApi.fillAsPlanned(resolved, getGroupGhostPlan(planExercise, getGroupLastSets(clientId, planExercise).sets));
    // v0.9.64: ¿alguna serie escrita a mano (por el entrenador o el alumno)? Si no, y sin RIR, la doble
    // progresión no aplica: repetir lo precargado no es razón para subir (queda Mantener).
    const handTyped = Array.from({ length: resolved.setCount }, (_, index) => index + 1)
      .some((n) => ['Weight', 'Reps', 'Seconds'].some((key) => String(resolved[`s${n}${key}`] ?? '').trim() !== ''));
    if (missing.length) {
      const list = missing.map((n) => `S${n}`).join(', ');
      stored.error = isTimedExercise(planExercise) ? `Pon los segundos de ${list}` : `Pon los kilos y las repeticiones de ${list}`;
      renderTrainingGroupMode();
      return;
    }
    Object.assign(stored, fill);
    stored.error = '';
    const hadRir = groupRoundHasRir(resolved);
    const result = confirmGroupExercise(clientId, planExerciseId, { quick: true, render: false, noProgression: !handTyped && !hadRir });
    if (!result) {
      Object.keys(fill).forEach((field) => {
        if (draftBefore && field in draftBefore) {
          stored[field] = draftBefore[field];
        } else {
          delete stored[field];
        }
      });
      renderTrainingGroupMode();
      return;
    }
    const pending = !hadRir && groupAsksRir(planExercise);
    if (pending) {
      groupSessionUi.quickRir = [...(groupSessionUi.quickRir || []).filter((item) => !(item.clientId === clientId && item.planExerciseId === planExerciseId)),
        { clientId, planExerciseId, decision: result.decision, proposedWeight: result.proposedWeight, rir: null, manual: false }];
    }
    let openedRound = false;
    if (groupSessionUi.layout === 'compact') {
      const next = getGroupQuickNextClient(clientId);
      if (next) {
        groupSessionUi.activeClientId = next;
      } else if ((groupSessionUi.quickRir || []).length && openGroupRound()) {
        openedRound = true;
      }
    } else {
      const next = getGroupQuickNextClient(clientId);
      if (next && next !== clientId) {
        // Al redibujar, la lista lee qué alumno está abierto en pantalla: se cambia ahí mismo.
        [[clientId, false], [next, true]].forEach(([id, open]) => {
          groupSessionUi.openClients[id] = open;
          const details = els.groupSessionRows?.querySelector(`details[data-group-row="${CSS.escape(id)}"]`);
          if (details) {
            details.open = open;
          }
        });
        groupSessionUi.listScrollTo = next;
      }
      // En la lista no hay cierre de ronda: el RIR se anota en la fila (si no, Mantener).
      groupSessionUi.quickRir = [];
    }
    const token = `${Date.now()}-${Math.random()}`;
    groupSessionUi.undo = {
      token,
      expiresAt: Date.now() + GROUP_UNDO_MS,
      text: `✓ ${getGroupShortName(clientId)} · ${planExercise.exerciseName || 'Ejercicio'}`,
      result,
      draftBefore,
      focusBefore,
      openedRound
    };
    setTimeout(() => {
      if (groupSessionUi.undo?.token === token) {
        groupSessionUi.undo = null;
        els.groupSessionRows?.querySelectorAll('[data-gv-undo-bar]').forEach((element) => element.remove());
      }
    }, GROUP_UNDO_MS);
    persistGroupDraft();
    renderTrainingGroupMode();
    if (groupSessionUi.listScrollTo) {
      els.groupSessionRows?.querySelector(`[data-group-row="${CSS.escape(groupSessionUi.listScrollTo)}"]`)?.scrollIntoView({ block: 'start' });
      groupSessionUi.listScrollTo = '';
    }
  }

  // Siguiente alumno después de un toque: en orden circular, el primero que todavía tiene un
  // ejercicio sin guardar y no está esperando su RIR de esta ronda. '' si no queda ninguno.
  function getGroupQuickNextClient(clientId) {
    const ids = groupSessionUi.selectedClientIds;
    const waiting = new Set((groupSessionUi.quickRir || []).map((item) => item.clientId));
    const start = ids.indexOf(clientId);
    for (let step = 1; step <= ids.length; step += 1) {
      const candidate = ids[(start + step + ids.length) % ids.length];
      if (waiting.has(candidate)) {
        continue;
      }
      const exercises = getGroupDayContext(candidate)?.exercises || [];
      if (exercises.some((exercise) => !findConfirmedGroupExercise(candidate, exercise.id))) {
        return candidate;
      }
    }
    return '';
  }

  // Vuelve todo a como estaba antes del toque: series (y lo del alumno), récord (sale de las
  // sesiones), peso objetivo, lo pendiente para student_sets y lo escrito en las casillas.
  function undoGroupQuick() {
    const undo = groupSessionUi.undo;
    if (!undo) {
      return;
    }
    groupSessionUi.undo = null;
    const result = undo.result;
    const key = `${result.clientId}::${result.planExerciseId}`;
    const session = state.trainingsV08.sessions.find((item) => item.id === result.sessionId);
    if (session) {
      const exercise = getSessionExercises(session).find((item) => item.id === result.exerciseId);
      if (result.fromStudent && exercise) {
        exercise.sets = JSON.parse(JSON.stringify(result.previousSets));
      } else {
        session.exercises = getSessionExercises(session).filter((item) => item.id !== result.exerciseId);
      }
      if (!result.groupIdsBefore.has(session.id)) {
        if (!getSessionExercises(session).length && !(Array.isArray(session.circuits) && session.circuits.length)) {
          state.trainingsV08.sessions = state.trainingsV08.sessions.filter((item) => item.id !== session.id);
        }
      }
    }
    // "Traer registros" pasa a Modo Grupo la sesión del día: vuelve a como estaba.
    getTrainingSessionsByClient(result.clientId).forEach((item) => {
      if (result.groupIdsBefore.has(item.id) && !result.groupIdsBefore.get(item.id) && item.groupSessionId) {
        delete item.groupSessionId;
      }
    });
    restoreGroupTargets(result.targetsBefore);
    revertGroupCoachSets(result);
    if (undo.draftBefore) {
      groupSessionUi.drafts[key] = undo.draftBefore;
    } else {
      delete groupSessionUi.drafts[key];
    }
    if (undo.focusBefore) {
      groupSessionUi.focus[result.clientId] = undo.focusBefore;
    }
    groupSessionUi.activeClientId = result.clientId;
    groupSessionUi.quickRir = (groupSessionUi.quickRir || []).filter((item) => !(item.clientId === result.clientId && item.planExerciseId === result.planExerciseId));
    if (groupSessionUi.round && (undo.openedRound || !groupSessionUi.round.items.length) && !groupSessionUi.quickRir.length) {
      groupSessionUi.round = null;
    }
    if (groupSessionUi.layout !== 'compact') {
      groupSessionUi.openClients[result.clientId] = true;
      const details = els.groupSessionRows?.querySelector(`details[data-group-row="${CSS.escape(result.clientId)}"]`);
      if (details) {
        details.open = true;
      }
    }
    saveSessionState();
    persistGroupDraft();
    groupSessionUi.message = `Deshecho: ${getGroupShortName(result.clientId)} vuelve a su ejercicio.`;
    renderTrainingGroupMode();
  }

  // student_sets: lo que el toque dejó pendiente y aún no subió se quita; lo que ya subió vuelve
  // a como estaba (la serie del alumno con sus valores; la que no existía, vacía).
  function revertGroupCoachSets(result) {
    if (!coachSetsApi || !result.changes?.length || !result.coachBase.ownerId) {
      return;
    }
    const ownerId = result.coachBase.ownerId;
    const { rows } = coachSetsApi.buildRows(result.coachBase, result.changes);
    let items = readCoachSetsOutbox(ownerId);
    const restore = [];
    rows.forEach((row) => {
      const rowKey = coachSetsApi.conflictKey(row);
      const queued = items.find((item) => item.key === rowKey);
      if (queued && !coachSetsUi.flushing && JSON.stringify(queued.row) === JSON.stringify(row)) {
        items = items.filter((item) => item !== queued);
        return;
      }
      const previous = result.previousSets
        .filter((setEntry) => String(setEntry.setType || 'S').toUpperCase() === row.set_type)
        .sort((first, second) => Number(first.setNumber || 0) - Number(second.setNumber || 0))[row.set_number - 1];
      const number = (value) => (value === null || value === undefined || value === '' || !Number.isFinite(Number(value)) ? null : Number(value));
      if (!previous) {
        restore.push({ setType: row.set_type, setNumber: row.set_number, weight: null, reps: null, rir: null });
      } else if (number(previous.seconds) !== null) {
        restore.push({ setType: row.set_type, setNumber: row.set_number, weight: null, reps: Math.round(number(previous.seconds)), rir: row.set_type === 'S' ? number(previous.rir) : null });
      } else {
        restore.push({ setType: row.set_type, setNumber: row.set_number, weight: number(previous.weight), reps: number(previous.reps), rir: row.set_type === 'S' ? number(previous.rir) : null });
      }
    });
    writeCoachSetsOutbox(ownerId, items);
    if (restore.length) {
      queueCoachSets(ownerId, result.coachBase, restore);
    }
  }

  // Cierre de ronda: el RIR (o la decisión) de un ejercicio guardado con un toque. Se reabre y se
  // vuelve a guardar por el mismo camino (el peso objetivo parte del de antes y se recalcula).
  function applyGroupQuickChange(item, rir, decision) {
    const row = findGroupPlanExercise(item.clientId, item.planExerciseId);
    if (!row || !reopenGroupExercise(item.clientId, item.planExerciseId, { render: false, keepFocus: true })) {
      return;
    }
    const stored = groupSessionUi.drafts[`${item.clientId}::${item.planExerciseId}`];
    stored.rir = rir === null || rir === undefined ? '' : String(rir);
    const fresh = findGroupPlanExercise(item.clientId, item.planExerciseId).planExercise;
    if (fresh.overrideScope !== 'today' && !isTimedExercise(fresh)) {
      stored.decision = decision;
      stored.proposedWeight = String(getGroupProposedWeight(fresh, decision, stored));
    }
    const result = confirmGroupExercise(item.clientId, item.planExerciseId, { quick: true, render: false, keepFocus: true });
    if (result) {
      item.rir = rir;
      item.decision = result.decision;
      item.proposedWeight = result.proposedWeight;
    }
  }

  function setGroupQuickRir(clientId, planExerciseId, value) {
    const item = (groupSessionUi.quickRir || []).find((entry) => entry.clientId === clientId && entry.planExerciseId === planExerciseId);
    if (!item) {
      return;
    }
    // v0.9.64: con las series guardadas (doble progresión) y el RIR elegido.
    const row = findGroupPlanExercise(clientId, planExerciseId);
    const saved = row ? findConfirmedGroupExercise(clientId, planExerciseId) : null;
    const savedDraft = saved ? groupRoundApi.draftFromSets(saved.exercise.sets) : null;
    applyGroupQuickChange(item, value, item.manual ? item.decision : getGroupSuggestedDecision(value, row?.planExercise, savedDraft) || 'keep');
  }

  function cycleGroupQuickDecision(clientId, planExerciseId) {
    const item = (groupSessionUi.quickRir || []).find((entry) => entry.clientId === clientId && entry.planExerciseId === planExerciseId);
    if (!item || !item.decision) {
      return;
    }
    item.manual = true;
    applyGroupQuickChange(item, item.rir, groupRoundApi.cycleDecision(item.decision));
  }

  // Barra "Deshacer" (abajo, encima de la navegación) mientras dura.
  function renderGroupUndoBar() {
    const undo = groupSessionUi.undo;
    if (!undo || Date.now() >= undo.expiresAt) {
      return '';
    }
    return `
      <div class="gv-undo-bar" data-gv-undo-bar role="status">
        <span class="gv-undo-text">${escapeHtml(undo.text)} guardado</span>
        <button class="gv-undo-btn" type="button" data-gv-undo>Deshacer</button>
      </div>
      <div class="gv-undo-spacer" data-gv-undo-bar aria-hidden="true"></div>`;
  }

  function handleGroupSessionInput(event) {
    if (groupSessionUi.pendingDraft) {
      return;
    }
    handleGroupSessionInputValue(event);
    persistGroupDraft();
  }

  function handleGroupSessionInputValue(event) {
    if (event.target.hasAttribute('data-gc-field')) {
      setGroupCircuitField(event.target);
      return;
    }
    const commentField = event.target.getAttribute('data-group-comment-field');
    if (commentField && groupSessionUi.commentEditor) {
      const editor = groupSessionUi.commentEditor;
      if (commentField === 'visible') {
        editor.visible = event.target.checked;
      } else {
        editor.text = event.target.value.slice(0, GROUP_COMMENT_MAX);
        const counter = event.target.closest('[data-group-comment-editor]')?.querySelector('[data-group-comment-count]');
        if (counter) {
          counter.textContent = `${editor.text.length}/${GROUP_COMMENT_MAX}`;
        }
      }
      return;
    }
    if (event.target.hasAttribute('data-group-reason-note') && groupSessionUi.picker?.reason) {
      groupSessionUi.picker.reason.note = event.target.value;
      return;
    }
    const pickerField = event.target.getAttribute('data-group-picker-field');
    if (pickerField && groupSessionUi.picker) {
      groupSessionUi.picker[pickerField] = event.target.value;
      if (pickerField === 'search') {
        // Solo se redibujan los resultados: el buscador conserva el foco.
        const results = event.target.closest('[data-group-picker]')?.querySelector('[data-group-picker-results]');
        if (results) {
          results.innerHTML = renderGroupPickerResults();
        }
      }
      return;
    }
    const field = event.target.getAttribute('data-group-field');
    const clientId = event.target.getAttribute('data-client-id');
    const planExerciseId = event.target.getAttribute('data-plan-exercise-id');
    if (!field || !clientId || !planExerciseId) {
      return;
    }
    const row = findGroupPlanExercise(clientId, planExerciseId);
    if (row) {
      const draft = getGroupDraft(clientId, row.planExercise);
      const previousRir = draft.rir;
      // Kilos con coma o punto: en el borrador siempre con punto ("22,5" -> "22.5").
      // v0.9.55: también "Próxima sesión" (proposedWeight).
      draft[field] = /^s\d+Weight$/.test(field) || field === 'proposedWeight' ? groupRoundApi.normalizeWeightText(event.target.value) : event.target.value;
      const setField = field.match(/^s(\d+)(Weight|Reps|Seconds)$/);
      if (setField && groupSessionUi.layout === 'compact') {
        updateGroupSetMark(event.target, clientId, row, Number(setField[1]));
      }
      if (field === 'rir' && groupSessionUi.layout === 'compact') {
        applyGroupSuggestedDecision(row.planExercise, draft, previousRir, event.target.closest('[data-group-exercise]'));
      }
      // v0.9.64: lista: "Sugerido · Subir: llegó a 12 en todas" según las reps escritas (sin redibujar).
      if (setField && groupSessionUi.layout !== 'compact') {
        const reasonLine = event.target.closest('[data-group-exercise]')?.querySelector('[data-gv-dp-reason]');
        if (reasonLine) {
          const reason = getGroupProgressionReason(row.planExercise, getResolvedGroupDraft(clientId, row, row.planExercise));
          reasonLine.textContent = reason ? `Sugerido · ${reason}` : '';
          reasonLine.classList.toggle('hidden', !reason);
        }
      }
    }
  }

  // Al cambiar la fecha o el día del programa se cierran la galería y la sesión anterior.
  function resetGroupClientViews(clientId) {
    if (!clientId || groupSessionUi.picker?.clientId === clientId) {
      groupSessionUi.picker = null;
    }
    if (!clientId || groupSessionUi.commentEditor?.clientId === clientId) {
      groupSessionUi.commentEditor = null;
    }
    if (clientId) {
      delete groupSessionUi.history[clientId];
      delete groupSessionUi.clientNotices[clientId];
      delete groupSessionUi.focus[clientId];
      delete groupSessionUi.moreOpen[clientId];
    } else {
      groupSessionUi.history = {};
      groupSessionUi.clientNotices = {};
      groupSessionUi.focus = {};
      groupSessionUi.moreOpen = {};
    }
  }

  // v0.9.58: imagen del ejercicio (galería enlazada o nombre). null si no hay.
  function getExerciseImage(exercise) {
    return exerciseImagesApi ? exerciseImagesApi.imageFor(exercise, Array.isArray(state.exerciseLibrary) ? state.exerciseLibrary : []) : null;
  }

  // Botón chico "Ver cómo se hace" de Modo Grupo (solo si hay imagen).
  function renderGroupHowToButton(planExercise, className) {
    const image = getExerciseImage(planExercise);
    return image
      ? `<button class="${className} group-howto-btn" type="button" data-group-howto="${escapeHtml(image.file)}" data-group-howto-alt="${escapeHtml(image.alt)}">Ver cómo se hace</button>`
      : '';
  }

  // Imagen grande encima de todo; se cierra tocando afuera (o la imagen, o ×).
  function openExerciseImageViewer(file, alt) {
    if (!exerciseImagesApi || !Object.prototype.hasOwnProperty.call(exerciseImagesApi.FILES, file)) {
      return;
    }
    document.getElementById('exerciseImageViewer')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'exerciseImageViewer';
    overlay.className = 'sync-modal howto-modal';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', alt || 'Cómo se hace');
    overlay.innerHTML = `
      <div class="howto-card" data-howto-card>
        ${exerciseImagesApi.imgHtml({ src: exerciseImagesApi.FOLDER + file, alt: alt || 'Ejercicio' })}
        <p class="howto-caption">${escapeHtml(alt || '')}</p>
      </div>
      <button class="howto-close" type="button" aria-label="Cerrar">×</button>`;
    overlay.addEventListener('click', () => overlay.remove());
    document.body.appendChild(overlay);
  }

  function handleGroupClick(target) {
    // Borrador de otro día sin elegir: en Modo Grupo solo responden "Retomarlo" y "Descartarlo".
    if (groupSessionUi.pendingDraft && els.trainingGroupView?.contains(target)) {
      handleGroupDraftClick(target);
      return true;
    }
    const howTo = target.closest('[data-group-howto]');
    if (howTo) {
      openExerciseImageViewer(howTo.getAttribute('data-group-howto'), howTo.getAttribute('data-group-howto-alt'));
      return true;
    }
    if (handleGroupPickerClick(target) || handleGroupCommentClick(target) || handleGroupDraftClick(target) || handleGroupV2Click(target)) {
      return true;
    }
    // Vista compacta: cambiar de vista, de alumno, de ejercicio y abrir "⋯".
    if (target.closest('[data-group-layout-toggle]')) {
      groupSessionUi.layout = groupSessionUi.layout === 'compact' ? 'list' : 'compact';
      renderTrainingGroupMode();
      return true;
    }
    const athleteTab = target.closest('[data-group-athlete]');
    if (athleteTab) {
      groupSessionUi.activeClientId = athleteTab.getAttribute('data-group-athlete');
      groupSessionUi.clientsOpen = false;
      renderTrainingGroupMode();
      return true;
    }
    const exerciseStep = target.closest('[data-group-ex-step]');
    if (exerciseStep) {
      // v0.9.45: ◀ ▶ también pasan por los circuitos del día.
      stepGroupStop(exerciseStep.getAttribute('data-client-id'), Number(exerciseStep.getAttribute('data-group-ex-step')));
      renderTrainingGroupMode();
      return true;
    }
    const moreButton = target.closest('[data-group-more]');
    if (moreButton) {
      const clientId = moreButton.getAttribute('data-client-id');
      groupSessionUi.moreOpen[clientId] = moreButton.getAttribute('aria-expanded') !== 'true';
      if (!groupSessionUi.moreOpen[clientId] && groupSessionUi.commentEditor?.clientId === clientId) {
        groupSessionUi.commentEditor = null;
      }
      renderTrainingGroupMode();
      if (groupSessionUi.moreOpen[clientId]) {
        els.groupSessionRows?.querySelector('[data-group-more-panel]')?.scrollIntoView({ block: 'nearest' });
      }
      return true;
    }
    const changeButton = target.closest('[data-group-change]');
    if (changeButton) {
      openGroupPicker(changeButton.getAttribute('data-client-id'), 'replace', changeButton.getAttribute('data-plan-exercise-id'));
      return true;
    }
    const revertButton = target.closest('[data-group-revert]');
    if (revertButton) {
      revertGroupExerciseChange(revertButton.getAttribute('data-client-id'), revertButton.getAttribute('data-plan-exercise-id'));
      return true;
    }
    const addButton = target.closest('[data-group-add]');
    if (addButton) {
      openGroupPicker(addButton.getAttribute('data-client-id'), 'add');
      return true;
    }
    const historyOpen = target.closest('[data-group-history-open]');
    if (historyOpen) {
      const clientId = historyOpen.getAttribute('data-client-id');
      if (groupSessionUi.picker?.clientId === clientId) {
        groupSessionUi.picker = null;
      }
      groupSessionUi.history[clientId] = 0;
      renderTrainingGroupMode();
      return true;
    }
    const historyStep = target.closest('[data-group-history-step]');
    if (historyStep) {
      const clientId = historyStep.getAttribute('data-client-id');
      const total = getPreviousGroupDaySessions(clientId, getGroupDayContext(clientId)?.day).length;
      const step = historyStep.getAttribute('data-group-history-step') === 'older' ? 1 : -1;
      groupSessionUi.history[clientId] = Math.max(0, Math.min(total - 1, (groupSessionUi.history[clientId] ?? 0) + step));
      renderTrainingGroupMode();
      return true;
    }
    const historyToday = target.closest('[data-group-history-today]');
    if (historyToday) {
      delete groupSessionUi.history[historyToday.getAttribute('data-client-id')];
      renderTrainingGroupMode();
      return true;
    }
    return false;
  }

  function handleGroupSessionChange(event) {
    if (groupSessionUi.pendingDraft) {
      renderTrainingGroupMode();
      return;
    }
    if (event.target === els.groupSessionDate) {
      groupSessionUi.sessionDate = event.target.value || getTodayLocalDate();
      groupSessionUi.dateIsManual = Boolean(event.target.value) && event.target.value !== getTodayLocalDate();
      groupSessionUi.dayChoices = {};
      groupSessionUi.message = '';
      resetGroupClientViews('');
      importStudentSetsForGroup();
      renderTrainingGroupMode();
      return;
    }
    const clientCheckbox = event.target.closest('[data-group-client]');
    if (clientCheckbox) {
      const clientId = clientCheckbox.getAttribute('data-group-client');
      const selected = new Set(groupSessionUi.selectedClientIds);
      if (clientCheckbox.checked) {
        if (selected.size >= 4) {
          groupSessionUi.message = 'Modo Grupo admite hasta 4 alumnos.';
          renderTrainingGroupMode();
          return;
        }
        selected.add(clientId);
      } else {
        selected.delete(clientId);
        delete groupSessionUi.openClients[clientId];
        resetGroupClientViews(clientId);
      }
      groupSessionUi.selectedClientIds = Array.from(selected);
      // Vista compacta: la lista de alumnos sigue abierta mientras se eligen.
      groupSessionUi.clientsOpen = true;
      groupSessionUi.message = '';
      renderTrainingGroupMode();
      return;
    }
    const field = event.target.getAttribute('data-group-field');
    const clientId = event.target.getAttribute('data-client-id');
    if (field === 'dayId' && clientId) {
      groupSessionUi.dayChoices[clientId] = event.target.value;
      Object.keys(groupSessionUi.drafts).filter((key) => key.startsWith(`${clientId}::`)).forEach((key) => delete groupSessionUi.drafts[key]);
      groupSessionUi.message = '';
      resetGroupClientViews(clientId);
      renderTrainingGroupMode();
    }
  }

  // ---------------------------------------------------------------------------
  // B3.3: traer lo que registran los alumnos. Lee student_sets (RLS: solo lo del
  // entrenador conectado) y lo junta en las sesiones locales; después se guarda como
  // siempre (primero en el equipo, luego la nube con versión y aviso de conflicto).
  // No toca asistencia, saldo, programas ni cargas.
  // ---------------------------------------------------------------------------

  // B3.4: "<nombre> tiene dos sesiones el <fecha> (<día> y <día>)".
  function describeDaySplits(splits) {
    return (splits || []).map((split) => {
      const client = getClientById(split.clientId);
      const names = split.dayNames;
      const days = names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}` : names[0];
      return `${client ? getClientDisplayName(client) : 'Un alumno'} tiene dos sesiones el ${formatGroupShortDate(split.date)} (${days}).`;
    });
  }

  function describeStudentImport(summary) {
    const splits = describeDaySplits(summary.splits);
    const withSplits = (text) => [text, ...splits].join(' ');
    if (!summary.added && !summary.updated) {
      return withSplits(summary.keptCoach
        ? `No hay registros nuevos de alumnos (${summary.keptCoach} no se tocaron porque ya tenías datos).`
        : 'No hay registros nuevos de alumnos.');
    }
    const parts = summary.added
      ? [`Se ${summary.added === 1 ? 'trajo 1 serie' : `trajeron ${summary.added} series`} de alumnos`]
      : [`Se ${summary.updated === 1 ? 'actualizó 1 serie' : `actualizaron ${summary.updated} series`} de alumnos`];
    if (summary.added && summary.updated) parts.push(`${summary.updated} actualizada${summary.updated === 1 ? '' : 's'}`);
    if (summary.sessionsCreated) parts.push(`${summary.sessionsCreated} sesión${summary.sessionsCreated === 1 ? '' : 'es'} nueva${summary.sessionsCreated === 1 ? '' : 's'}`);
    if (summary.keptCoach) parts.push(`${summary.keptCoach} no se tocaron porque ya tenías datos`);
    if (summary.proposalSets) parts.push(`${summary.proposalSets === 1 ? '1 es propuesta' : `${summary.proposalSets} son propuestas`} del alumno (míralas en su ficha)`);
    return withSplits(`${parts.join(' · ')}.`);
  }

  // v0.9.69 · columnas de student_sets que se leen (swap_for se agrega si la base la tiene).
  const STUDENT_SETS_COLUMNS = 'id, owner_id, client_id, auth_user_id, assignment_id, session_date, day_id, exercise_id, set_type, set_number, weight, reps, rir, completed, created_at, updated_at';

  function isMissingSwapColumn(error) {
    return String(error?.code || '') === '42703' || String(error?.code || '') === 'PGRST204' || /swap_for/.test(String(error?.message || ''));
  }

  // Guarda como "vencidas" las propuestas que pasan del tope de pendientes. true si cambió algo.
  function applyProposalExpiry() {
    if (!proposalsApi) {
      return false;
    }
    ensureTrainingsV08State();
    const current = state.trainingsV08.studentProposals;
    const all = (state.clients || []).flatMap((client) => proposalsApi.detect(state, client.id));
    const next = proposalsApi.withExpired(current, all);
    if (next.length === (Array.isArray(current) ? current.length : 0)) {
      return false;
    }
    state.trainingsV08.studentProposals = next;
    return true;
  }

  function renderStudentImportMessage() {
    const message = document.getElementById('importStudentSetsMessage');
    if (!message) return;
    message.textContent = studentImportUi.message;
    message.className = `notice${studentImportUi.tone ? ` ${studentImportUi.tone}` : ''}${studentImportUi.message ? '' : ' hidden'}`;
  }

  function cloudReady() {
    return Boolean(window.VALHALLA.cloudSync?.isActive?.()) && Boolean(window.VALHALLA.auth?.getClient) && navigator.onLine !== false;
  }

  function isNetworkError(error) {
    return navigator.onLine === false || /fetch|network|timeout/i.test(String(error?.message || error || ''));
  }

  function currentCoachId() {
    return groupDraftOwner || window.VALHALLA.authGate?.getUser?.()?.id || '';
  }

  // ---- B3.4: lo que el entrenador confirma en Modo Grupo, a student_sets ----

  // ¿Se escribe para este alumno? ownerId vacío = no. known = se sabe que registra sus
  // series (vínculo activo con can_self_log). Sin haber leído los vínculos (sin conexión),
  // queda pendiente y se decide al subir.
  function getCoachSetsTarget(clientId) {
    const ownerId = coachSetsApi && window.VALHALLA.supabase?.isCloudEnabled?.() ? currentCoachId() : '';
    if (!ownerId) {
      return { ownerId: '', known: false };
    }
    if (studentLinks.loaded && studentLinks.ownerId === ownerId) {
      const canSelfLog = studentLinks.byClient.get(clientId)?.canSelfLog === true;
      return { ownerId: canSelfLog ? ownerId : '', known: canSelfLog };
    }
    return { ownerId, known: false };
  }

  function readCoachSetsOutbox(ownerId) {
    try {
      return coachSetsApi.readOutbox(localStorage.getItem(coachSetsApi.storageKey(ownerId)), ownerId);
    } catch (error) {
      return [];
    }
  }

  function writeCoachSetsOutbox(ownerId, items) {
    try {
      const key = coachSetsApi.storageKey(ownerId);
      if (items.length) {
        localStorage.setItem(key, coachSetsApi.serializeOutbox(ownerId, items));
      } else {
        localStorage.removeItem(key);
      }
    } catch (error) {
      console.warn('No se pudo guardar lo pendiente para los alumnos', error);
    }
  }

  // Deja en el teléfono lo que hay que escribir y lo sube si hay conexión.
  function queueCoachSets(ownerId, base, changes) {
    const { rows, skipped } = coachSetsApi.buildRows(base, changes);
    if (skipped) {
      console.warn(`${skipped} serie(s) no se escriben para el alumno: fuera de los límites de la base`);
    }
    if (!rows.length) {
      return;
    }
    writeCoachSetsOutbox(ownerId, coachSetsApi.queueRows(readCoachSetsOutbox(ownerId), rows));
    flushCoachSets();
  }

  // Vínculos activos de los alumnos (RLS: solo los del entrenador conectado).
  async function loadStudentLinks(client, ownerId) {
    const result = await client.from('client_links').select('client_id, can_self_log').eq('owner_id', ownerId).eq('active', true);
    if (result.error) {
      return null;
    }
    studentLinks.byClient = new Map((result.data || []).map((row) => [row.client_id, { canSelfLog: row.can_self_log === true }]));
    studentLinks.loaded = true;
    studentLinks.ownerId = ownerId;
    return studentLinks.byClient;
  }

  // Sube lo pendiente: solo de alumnos que registran sus series (lo demás se descarta sin
  // escribir). Con el candado de versión activo no sube. Devuelve 'ok', 'empty', 'offline' o 'error'.
  async function flushCoachSets({ links = null } = {}) {
    const ownerId = currentCoachId();
    if (!coachSetsApi || !ownerId || coachSetsUi.flushing || !readCoachSetsOutbox(ownerId).length) {
      return 'empty';
    }
    if (!cloudReady() || window.VALHALLA.cloudSync?.isLocked?.()) {
      return 'offline';
    }
    coachSetsUi.flushing = true;
    try {
      const client = window.VALHALLA.auth.getClient();
      const byClient = links || await loadStudentLinks(client, ownerId);
      if (!byClient) {
        return 'error';
      }
      const { send, drop } = coachSetsApi.splitByLinks(readCoachSetsOutbox(ownerId), byClient);
      if (send.length) {
        const result = await client.from('student_sets').upsert(send.map((item) => item.row), { onConflict: coachSetsApi.CONFLICT_COLUMNS });
        if (result.error) {
          console.error(result.error);
          writeCoachSetsOutbox(ownerId, coachSetsApi.removeDone(readCoachSetsOutbox(ownerId), drop));
          return isNetworkError(result.error) ? 'offline' : 'error';
        }
      }
      writeCoachSetsOutbox(ownerId, coachSetsApi.removeDone(readCoachSetsOutbox(ownerId), [...send, ...drop]));
      return 'ok';
    } catch (error) {
      console.error(error);
      return isNetworkError(error) ? 'offline' : 'error';
    } finally {
      coachSetsUi.flushing = false;
    }
  }

  // Devuelve 'ok', 'busy', 'offline' o 'error'.
  async function importStudentSets({ manual = false } = {}) {
    const authApi = window.VALHALLA.auth;
    if (studentImportUi.running || !studentImportApi) {
      return 'busy';
    }
    if (!cloudReady()) {
      if (manual) {
        studentImportUi.message = 'Para traer los registros de los alumnos necesitas estar conectado a la nube.';
        studentImportUi.tone = 'warn';
        renderStudentImportMessage();
      }
      return 'offline';
    }
    studentImportUi.running = true;
    try {
      const client = authApi.getClient();
      const { data: sessionData } = await client.auth.getSession();
      const coachId = sessionData?.session?.user?.id || '';
      if (!coachId) {
        return 'error';
      }
      // B3.4: antes de traer, sube lo que el entrenador dejó pendiente para los alumnos.
      const links = coachSetsApi ? await loadStudentLinks(client, coachId) : null;
      if (links) {
        await flushCoachSets({ links });
      }
      // v0.9.69: swap_for (cambio de ejercicio propuesto por el alumno) existe solo con
      // supabase/b6_propuestas.sql; sin esa columna se vuelve a pedir sin ella (como antes).
      const readSets = (columns) => client.from('student_sets')
        .select(columns)
        .eq('owner_id', coachId)
        .order('session_date', { ascending: true })
        .limit(5000);
      let result = await readSets(studentImportUi.swapColumn === false ? STUDENT_SETS_COLUMNS : `${STUDENT_SETS_COLUMNS}, swap_for`);
      if (result.error && studentImportUi.swapColumn !== false && isMissingSwapColumn(result.error)) {
        studentImportUi.swapColumn = false;
        result = await readSets(STUDENT_SETS_COLUMNS);
      } else if (!result.error) {
        studentImportUi.swapColumn = studentImportUi.swapColumn === false ? false : true;
      }
      if (result.error) {
        if (manual) {
          studentImportUi.message = 'No se pudieron traer los registros de los alumnos. Intenta de nuevo más tarde.';
          studentImportUi.tone = 'warn';
          renderStudentImportMessage();
        }
        return isNetworkError(result.error) ? 'offline' : 'error';
      }
      ensureTrainingsV08State();
      // Lo que el entrenador todavía tiene pendiente de subir no se toca (su corrección gana).
      const pending = new Set(coachSetsApi ? readCoachSetsOutbox(coachId).map((item) => item.key) : []);
      const studentSetIds = () => state.trainingsV08.sessions.flatMap((session) => getSessionExercises(session)
        .flatMap((exercise) => getExerciseSets(exercise).filter((entry) => entry.studentSetId).map((entry) => ({ id: entry.studentSetId, clientId: session.clientId, free: isFreeTrainingSession(session) }))));
      const knownBefore = new Set(studentSetIds().map((item) => item.id));
      const summary = studentImportApi.mergeStudentSets(state, result.data || [], {
        coachId,
        createId: dataApi.createId,
        skipRow: pending.size ? (row) => pending.has(coachSetsApi.conflictKey(row)) : null
      });
      // v0.9.69: más de 10 propuestas pendientes por alumno: las más viejas quedan "vencidas".
      const proposalsChanged = applyProposalExpiry();
      const splits = describeDaySplits(summary.splits);
      if (manual || summary.added || summary.updated || splits.length) {
        studentImportUi.message = describeStudentImport(summary);
        studentImportUi.tone = summary.added || summary.updated ? 'ok' : splits.length ? 'warn' : '';
      }
      // Modo Grupo: la línea pequeña muestra los avisos de dos sesiones (o se limpia).
      groupSessionUi.importNotice = splits.join(' ');
      // Hoy: aviso de registros nuevos (series que no estaban antes de traer).
      // v0.9.59: lo del Entrenamiento libre no avisa en Hoy (no es una clase).
      const arrived = studentSetIds().filter((item) => !knownBefore.has(item.id) && !item.free);
      studentImportUi.lastNew = arrived.length ? { count: arrived.length, clientIds: [...new Set(arrived.map((item) => item.clientId))] } : null;
      if (summary.added || summary.updated || summary.sessionsCreated || proposalsChanged) {
        persist();
      } else {
        renderStudentImportMessage();
        if (trainingUi.activeTrainingView === 'group') {
          renderTrainingGroupMode();
        }
        if (trainingUi.activeTrainingView === 'today') {
          renderTrainingAgenda();
        }
      }
      return 'ok';
    } catch (error) {
      console.error(error);
      if (manual) {
        studentImportUi.message = 'No se pudieron traer los registros de los alumnos. Intenta de nuevo más tarde.';
        studentImportUi.tone = 'warn';
        renderStudentImportMessage();
      }
      return isNetworkError(error) ? 'offline' : 'error';
    } finally {
      studentImportUi.running = false;
    }
  }

  // B3.4: al abrir Modo Grupo y al cambiar la fecha se traen los registros de los alumnos
  // (la misma función de "Traer registros"). Sin conexión, Modo Grupo sigue igual.
  // v0.9.71: "Traer registros" automático (al abrir y al sincronizar, máximo una vez por minuto).
  // Un intento que no llegó a leer (la nube aún no está lista, sin sesión, error de red o ya hay otro
  // corriendo) NO cuenta para el minuto: se reintenta cada 2 s (hasta 15 veces) y al volver la conexión.
  const STUDENT_IMPORT_RETRY_MS = 2000;
  const STUDENT_IMPORT_RETRY_MAX = 15;

  function scheduleAutoImportRetry() {
    clearTimeout(studentImportUi.retryTimer);
    if (studentImportUi.autoRetries >= STUDENT_IMPORT_RETRY_MAX) {
      return;
    }
    studentImportUi.autoRetries += 1;
    studentImportUi.retryTimer = setTimeout(autoImportStudentSets, STUDENT_IMPORT_RETRY_MS);
  }

  function autoImportStudentSets() {
    clearTimeout(studentImportUi.retryTimer);
    if (Date.now() - studentImportUi.lastAutoAt < STUDENT_IMPORT_AUTO_MS) {
      return;
    }
    if (!cloudReady() || studentImportUi.running) {
      studentImportUi.lastAutoAt = 0;
      scheduleAutoImportRetry();
      return;
    }
    studentImportUi.lastAutoAt = Date.now();
    importStudentSets().then((status) => {
      if (status === 'ok') {
        studentImportUi.autoRetries = 0;
        return;
      }
      studentImportUi.lastAutoAt = 0;
      scheduleAutoImportRetry();
    });
  }

  function importStudentSetsForGroup() {
    if (!cloudReady()) {
      groupSessionUi.importNotice = GROUP_IMPORT_OFFLINE;
      return;
    }
    importStudentSets().then((status) => {
      if (status === 'offline' || status === 'error') {
        groupSessionUi.importNotice = status === 'offline' ? GROUP_IMPORT_OFFLINE : 'No se pudieron traer los registros de alumnos.';
        if (trainingUi.activeTrainingView === 'group') {
          renderTrainingGroupMode();
        }
      }
    });
  }

  function setTrainingView(viewName) {
    const previousView = trainingUi.activeTrainingView;
    trainingUi.activeTrainingView = viewName;
    // v0.9.67: Progreso de un alumno inactivo (solo lectura) vale solo mientras se mira Progreso
    // (renderTrainings vuelve a llamar aquí con la misma vista; la barra y "Más" lo limpian).
    if (viewName !== 'progress') {
      trainingUi.readOnlyProgressId = '';
    }
    // Cada vez que se abre Modo Grupo parte con la fecha de HOY (hora local), salvo que haya
    // algo escrito sin confirmar (p. ej. un borrador retomado de otro día): eso no se mezcla.
    if (viewName === 'group' && previousView !== 'group' && !groupHasUnconfirmed()) {
      groupSessionUi.sessionDate = getTodayLocalDate();
      groupSessionUi.dateIsManual = false;
      groupSessionUi.dayChoices = {};
    }
    // B3.4: al abrir Modo Grupo se trae lo que registraron los alumnos.
    if (viewName === 'group' && previousView !== 'group') {
      importStudentSetsForGroup();
    }
    const trainingsSection = document.getElementById('trainings');
    if (trainingsSection) {
      trainingsSection.setAttribute('data-view', viewName);
    }
    const viewMap = {
      today: els.trainingTodayView,
      planning: els.trainingPlanningView,
      progress: els.trainingProgressView,
      group: els.trainingGroupView
    };
    Object.entries(viewMap).forEach(([key, element]) => {
      if (element) {
        element.classList.toggle('hidden', key !== viewName);
      }
    });
    updateNavActive();
    if (viewName === 'planning') {
      // v0.9.38: Programas en 3 pantallas (reemplaza el asistente de 4 pasos).
      renderProgramsScreen();
    }
    if (viewName === 'group') {
      renderTrainingGroupMode();
    }
    if (viewName === 'today') {
      renderTrainingAgenda();
    }
    if (els.trainingViewMessage) {
      els.trainingViewMessage.textContent = viewName === 'planning'
        ? 'Planifica programas y días sin duplicar sesiones semanales.'
        : viewName === 'progress'
          ? 'Revisa progreso y series efectivas.'
          : viewName === 'group'
            ? 'Registra la sesión individual de cada alumno y confirma su próximo objetivo.'
            : 'Hoy: registra la clase y las series reales.';
      // Es solo el texto de ayuda fijo: se oculta. Un aviso real debe quitar esta clase.
      els.trainingViewMessage.classList.add('training-view-help');
    }
  }

  function cloneSessionFromTemplate(template, clientId, sessionDate) {
    const exercises = normalizeTemplateExercises(template.exercises || []).map((exercise, index) => ({
      ...createTemplateExerciseFromSource(exercise, index),
      id: dataApi.createId('tx-exercise'),
      sets: []
    }));

    return {
      id: dataApi.createId('tx-session'),
      clientId,
      planId: template.id,
      groupSessionId: null,
      date: sessionDate || getTodayLocalDate(),
      title: template.name || 'Sesión desde plantilla',
      status: 'planned',
      notes: template.notes || '',
      exercises
    };
  }

  function cloneSessionPlanning(session, sessionDate) {
    const exercises = getSessionExercises(session).map((exercise, index) => ({
      ...createTemplateExerciseFromSource(exercise, index),
      id: dataApi.createId('tx-exercise'),
      sets: []
    }));

    return {
      id: dataApi.createId('tx-session'),
      clientId: session.clientId,
      planId: session.planId || null,
      groupSessionId: session.groupSessionId || null,
      date: sessionDate || getTodayLocalDate(),
      title: session.title || 'Sesión duplicada',
      status: 'planned',
      notes: session.notes || '',
      exercises
    };
  }

  function getSessionStatusLabel(status) {
    const labels = {
      planned: 'Planificada',
      in_progress: 'En progreso',
      completed: 'Completada'
    };
    return labels[status] || 'Planificada';
  }

  function getSessionStatusTone(status) {
    if (status === 'completed') {
      return 'ok';
    }
    if (status === 'in_progress') {
      return 'warn';
    }
    return 'muted';
  }

  function getDefaultSessionTitle(clientId) {
    const client = getClientById(clientId);
    const today = getTodayLocalDate();
    const name = client ? getClientDisplayName(client).split(' ')[0] : 'Alumno';
    return `Entrenamiento ${name} ${today}`;
  }

  function normalizeSessionExerciseOrder(session) {
    const exercises = getSessionExercises(session);
    exercises.sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
    exercises.forEach((exercise, index) => {
      exercise.order = index + 1;
    });
  }

  function setActiveSessionForClient(clientId, preferredSessionId = '') {
    const sessions = sortSessionsByDateAsc(getTrainingSessionsByClient(clientId));
    const today = getTodayLocalDate();
    const preferred = preferredSessionId ? sessions.find((session) => session.id === preferredSessionId) : null;
    const fromToday = sessions.find((session) => session.date === today && session.status !== 'completed') || null;
    const fromProgress = sessions.find((session) => session.status === 'in_progress') || null;
    const fallback = sessions[sessions.length - 1] || null;
    const active = preferred || fromToday || fromProgress || fallback;

    trainingUi.activeSessionId = active?.id || '';
    if (active) {
      normalizeSessionExerciseOrder(active);
    }
    const exercises = getSessionExercises(active);
    trainingUi.activeExerciseId = exercises[0]?.id || '';
    trainingUi.editingSetNumber = null;
    trainingUi.editingExerciseId = '';
    if (els.editingSetNumber) {
      els.editingSetNumber.value = '';
    }
    if (els.exerciseIdInput) {
      els.exerciseIdInput.value = '';
    }
  }

  async function createSessionForClient(clientId, options = {}) {
    const templateId = options.templateId || '';
    const template = templateId ? getTemplateById(templateId) : null;
    const date = options.date || els.routineDate?.value || getTodayLocalDate();
    const status = options.status || els.sessionStatus?.value || 'planned';
    const notes = options.notes !== undefined ? String(options.notes || '').trim() : String(els.sessionNotes?.value || '').trim();
    const title = String(options.title || els.routineName?.value || '').trim() || getDefaultSessionTitle(clientId);

    const session = template
      ? cloneSessionFromTemplate(template, clientId, date)
      : {
        id: dataApi.createId('tx-session'),
        clientId,
        planId: null,
        groupSessionId: null,
        date,
        title,
        status,
        notes,
        exercises: []
      };

    session.date = date;
    session.status = status;
    session.notes = notes || session.notes || '';
    session.title = title || session.title || getDefaultSessionTitle(clientId);

    state.trainingsV08.sessions.push(session);
    setActiveSessionForClient(clientId, session.id);

    if (isCloudSessionActive()) {
      const syncResult = await syncSessionToCloud(session);
      if (!syncResult.ok) {
        return { ok: false, error: syncResult.error || 'No se pudo crear la sesión en Cloud.' };
      }
      return { ok: true, session };
    }

    persist();
    return { ok: true, session };
  }

  function startProgramDaySession(clientId, programDayId) {
    const client = getClientById(clientId);
    const assignment = getActiveTrainingAssignment(clientId);
    // Con los cambios de ejercicio de este alumno para hoy (Modo Grupo).
    const day = getEffectiveProgramDay(clientId, assignment, assignment?.days?.find((item) => item.id === programDayId), getTodayLocalDate());
    if (!client || !assignment || !day) {
      return false;
    }

    client.last_training_program_id = assignment.id;
    client.last_training_day_id = day.id;
    trainingUi.programDayClientId = client.id;
    trainingUi.selectedProgramDayId = day.id;

    const sessionDate = getTodayLocalDate();
    let session = getTrainingSessionsByClient(client.id).find((item) =>
      item.programAssignmentId === assignment.id && item.programDayId === day.id && item.date === sessionDate && item.status !== 'completed'
    );
    if (!session) {
      session = {
        id: dataApi.createId('tx-session'),
        clientId: client.id,
        programAssignmentId: assignment.id,
        programId: assignment.programId,
        programDayId: day.id,
        programDayName: day.name,
        planId: null,
        groupSessionId: null,
        date: sessionDate,
        title: day.name,
        status: 'in_progress',
        notes: `Programa: ${assignment.programName || 'Programa'}`,
        exercises: (day.exercises || []).map((exercise, index) => ({
          id: dataApi.createId('tx-exercise'),
          programExerciseId: exercise.id,
          exerciseName: exercise.exerciseName,
          order: index + 1,
          plannedSets: Math.max(1, Number(exercise.sets || 1)),
          plannedRepMin: exercise.repRangeMin ?? null,
          plannedRepMax: exercise.repRangeMax ?? null,
          targetWeight: exercise.targetWeight === null || exercise.targetWeight === undefined ? 0 : Number(exercise.targetWeight || 0),
          restSeconds: Number(exercise.restSeconds || 90),
          coachNotes: exercise.notes || '',
          sets: []
        }))
      };
      state.trainingsV08.sessions.push(session);
    }

    setActiveSessionForClient(client.id, session.id);
    dataApi.saveState(state);
    render();
    return true;
  }

  function setTemplateMessage(message, tone = 'neutral') {
    if (!els.templateMessage) {
      return;
    }
    els.templateMessage.textContent = message;
    els.templateMessage.classList.toggle('ok', tone === 'ok');
    els.templateMessage.classList.toggle('bad', tone === 'bad');
    els.templateMessage.classList.toggle('warn', tone === 'warn');
    els.templateMessage.classList.toggle('muted', tone === 'neutral');
  }

  function clearTemplateExerciseForm() {
    trainingUi.editingTemplateExerciseId = '';
    if (els.templateExerciseIdInput) {
      els.templateExerciseIdInput.value = '';
    }
    if (els.templateExerciseNameInput) {
      els.templateExerciseNameInput.value = '';
    }
    if (els.templateExerciseNotesInput) {
      els.templateExerciseNotesInput.value = '';
    }
    if (els.templateExerciseSetsInput) {
      els.templateExerciseSetsInput.value = '4';
    }
    if (els.templateExerciseRepMinInput) {
      els.templateExerciseRepMinInput.value = '8';
    }
    if (els.templateExerciseRepMaxInput) {
      els.templateExerciseRepMaxInput.value = '10';
    }
    if (els.templateExerciseWeightInput) {
      els.templateExerciseWeightInput.value = '';
    }
    if (els.templateExerciseRestInput) {
      els.templateExerciseRestInput.value = '90';
    }
  }

  function resetTemplateDraft() {
    trainingUi.editingTemplateId = '';
    if (els.templateIdInput) {
      els.templateIdInput.value = '';
    }
    if (els.templateNameInput) {
      els.templateNameInput.value = '';
    }
    if (els.templateNotesInput) {
      els.templateNotesInput.value = '';
    }
    clearTemplateExerciseForm();
  }

  function getTemplateDraftExercises() {
    const template = trainingUi.editingTemplateId ? getTemplateById(trainingUi.editingTemplateId) : null;
    return normalizeTemplateExercises(template?.exercises || []);
  }

  function buildTemplatePayload(baseTemplate = null) {
    const name = String(els.templateNameInput?.value || '').trim();
    const notes = String(els.templateNotesInput?.value || '').trim();
    const existingExercises = getTemplateDraftExercises();
    return normalizeTrainingPlan({
      id: baseTemplate?.id || trainingUi.editingTemplateId || dataApi.createId('tx-plan'),
      clientId: baseTemplate?.clientId || trainingUi.selectedClientId || state.clients[0]?.id || '',
      name,
      notes,
      active: true,
      exercises: existingExercises
    });
  }

  async function persistTemplateToCloud(template) {
    if (!isCloudSessionActive() || !cloudDataApi || typeof cloudDataApi.upsertTrainingPlan !== 'function') {
      return { ok: false, error: 'Modo local' };
    }
    const response = await cloudDataApi.upsertTrainingPlan({
      id: template.id,
      client_id: template.clientId,
      name: template.name,
      notes: serializeTemplateNotes(template),
      active: template.active !== false
    });
    if (response && response.error) {
      return { ok: false, error: response.error.message || response.error };
    }
    return { ok: true, data: response?.data || null };
  }

  async function removeTemplateFromCloud(templateId) {
    if (!isCloudSessionActive() || !cloudDataApi || typeof cloudDataApi.deleteTrainingPlan !== 'function') {
      return { ok: false, error: 'Modo local' };
    }
    const response = await cloudDataApi.deleteTrainingPlan(templateId);
    if (response && response.error) {
      return { ok: false, error: response.error.message || response.error };
    }
    return { ok: true };
  }

  function renderTemplateExercises(template) {
    if (!els.templateExerciseList) {
      return;
    }
    const exercises = normalizeTemplateExercises(template?.exercises || []);
    els.templateExerciseList.innerHTML = exercises.length
      ? exercises.map((exercise, index) => `
        <div class="training-set-item">
          <div>
            <strong>${index + 1}. ${escapeHtml(exercise.exerciseName)}</strong>
            <div class="meta">${Number(exercise.plannedSets || 0)} × ${Number(exercise.plannedRepMin || 0)}-${Number(exercise.plannedRepMax || 0)} · ${Number(exercise.restSeconds || 0)} s · ${Number(exercise.targetWeight || 0) > 0 ? `${Number(exercise.targetWeight || 0)} kg` : 'Sin peso objetivo'}</div>
            <div class="meta">${escapeHtml(exercise.coachNotes || '')}</div>
          </div>
          <div class="inline-actions">
            <button class="ghost small" type="button" data-template-exercise-edit="${exercise.id}">Editar</button>
            <button class="ghost small" type="button" data-template-exercise-up="${exercise.id}" ${index === 0 ? 'disabled' : ''}>Subir</button>
            <button class="ghost small" type="button" data-template-exercise-down="${exercise.id}" ${index === exercises.length - 1 ? 'disabled' : ''}>Bajar</button>
            <button class="danger small" type="button" data-template-exercise-delete="${exercise.id}">Eliminar</button>
          </div>
        </div>`).join('')
      : '<div class="muted">La plantilla no tiene ejercicios todavía.</div>';
  }

  function getProgramExerciseCatalog() {
    const byCategory = {
      PIERNAS: ['Sentadilla libre', 'Sentadilla Smith', 'Prensa', 'Peso muerto', 'Peso muerto rumano', 'Hip thrust', 'Extensión de cuádriceps', 'Femoral', 'Abducción', 'Estocadas'],
      PECHO: ['Press de banca', 'Press inclinado', 'Aperturas', 'Pullover', 'Cruce de polea'],
      ESPALDA: ['Remo barra', 'Remo mancuernas', 'Jalón al pecho', 'Pulldown', 'Peso muerto', 'Hip thrust'],
      HOMBROS: ['Press militar', 'Elevaciones laterales', 'Elevaciones frontales', 'Face pull'],
      BÍCEPS: ['Curl barra', 'Curl mancuernas', 'Curl martillo', 'Curl concentrado'],
      TRÍCEPS: ['Press francés', 'Extension de tríceps polea', 'Fondos', 'Patada de tríceps'],
      CORE: ['Plancha', 'Crunch', 'Abdominal', 'Russian twist', 'Hollow hold'],
      OTROS: ['Movimiento libre', 'Carrera', 'Mobilidad', 'Core adicional']
    };
    return byCategory;
  }

  function createEmptyProgramDay(index = 1) {
    return {
      id: dataApi.createId('program-day'),
      name: `Día ${index}`,
      order: index,
      exercises: []
    };
  }

  function createEmptyProgramExercise() {
    return {
      id: dataApi.createId('program-exercise'),
      exerciseName: '',
      category: 'OTROS',
      notes: '',
      repRangeMin: 8,
      repRangeMax: 10,
      targetWeight: 0,
      restSeconds: 90,
      zone: '',
      weightConvention: 'external',
      approximations: [],
      effectiveSets: []
    };
  }

  function createProgramApproximation(index = 1) {
    return {
      id: dataApi.createId('program-approximation'),
      label: `A${index}`,
      weight: 0,
      reps: 0
    };
  }

  function createProgramEffectiveSet(index = 1) {
    return {
      id: dataApi.createId('program-set'),
      label: `S${index}`,
      weight: 0,
      reps: 0
    };
  }

  function clearProgramExerciseForm() {
    trainingUi.programExerciseDraft = null;
    trainingUi.editingProgramExerciseId = '';
    if (els.programExerciseIdInput) {
      els.programExerciseIdInput.value = '';
    }
    if (els.programExerciseNameInput) {
      els.programExerciseNameInput.value = '';
    }
    if (els.programExerciseCategoryInput) {
      els.programExerciseCategoryInput.value = 'OTROS';
    }
    if (els.programExerciseZoneInput) {
      els.programExerciseZoneInput.value = '';
    }
    if (els.programExerciseRestInput) {
      els.programExerciseRestInput.value = '90';
    }
    if (els.programExerciseWeightInput) {
      els.programExerciseWeightInput.value = '';
    }
    if (els.programExerciseRepMinInput) {
      els.programExerciseRepMinInput.value = '8';
    }
    if (els.programExerciseRepMaxInput) {
      els.programExerciseRepMaxInput.value = '12';
    }
    if (els.programExerciseNotesInput) {
      els.programExerciseNotesInput.value = '';
    }
    if (els.programApproximationModeInput) {
      els.programApproximationModeInput.value = 'none';
    }
    if (els.programApproximationRows) {
      els.programApproximationRows.innerHTML = '';
    }
    if (els.programEffectiveSetRows) {
      els.programEffectiveSetRows.innerHTML = '';
    }
  }

  function populateProgramExerciseForm(exercise) {
    if (!exercise) {
      clearProgramExerciseForm();
      return;
    }
    trainingUi.programExerciseDraft = exercise;
    trainingUi.editingProgramExerciseId = exercise.id;
    if (els.programExerciseIdInput) {
      els.programExerciseIdInput.value = exercise.id || '';
    }
    if (els.programExerciseNameInput) {
      els.programExerciseNameInput.value = exercise.exerciseName || '';
    }
    if (els.programExerciseCategoryInput) {
      els.programExerciseCategoryInput.value = exercise.category || 'OTROS';
    }
    if (els.programExerciseZoneInput) {
      els.programExerciseZoneInput.value = exercise.zone || '';
    }
    if (els.programExerciseRestInput) {
      els.programExerciseRestInput.value = String(exercise.restSeconds || 90);
    }
    if (els.programExerciseWeightInput) {
      els.programExerciseWeightInput.value = Number(exercise.targetWeight || 0) > 0 ? showDecimal(exercise.targetWeight) : '';
    }
    if (els.programExerciseRepMinInput) {
      els.programExerciseRepMinInput.value = String(exercise.repRangeMin || 8);
    }
    if (els.programExerciseRepMaxInput) {
      els.programExerciseRepMaxInput.value = String(exercise.repRangeMax || 12);
    }
    if (els.programExerciseNotesInput) {
      els.programExerciseNotesInput.value = exercise.notes || '';
    }
    if (els.programApproximationModeInput) {
      const hasApproximations = Array.isArray(exercise.approximations) && exercise.approximations.length;
      els.programApproximationModeInput.value = hasApproximations ? 'manual' : 'none';
    }
    renderProgramExerciseRows(exercise);
  }

  function renderProgramExerciseRows(exercise) {
    if (!els.programApproximationRows || !els.programEffectiveSetRows) {
      return;
    }
    const approximations = Array.isArray(exercise?.approximations) && exercise.approximations.length ? exercise.approximations : [];
    const effectiveSets = Array.isArray(exercise?.effectiveSets) && exercise.effectiveSets.length ? exercise.effectiveSets : [];
    els.programApproximationRows.innerHTML = approximations.length
      ? approximations.map((approx, index) => `
        <div class="training-set-item">
          <div><strong>${escapeHtml(approx.label || `A${index + 1}`)}</strong></div>
          <div class="row">
            <div><label>Peso</label><input data-program-approx-weight="${approx.id}" type="text" inputmode="decimal" autocomplete="off" value="${showDecimal(Number(approx.weight || 0))}"></div>
            <div><label>Reps</label><input data-program-approx-reps="${approx.id}" type="number" min="0" value="${Number(approx.reps || 0)}"></div>
          </div>
        </div>`).join('')
      : '<div class="muted">Sin aproximaciones.</div>';
    els.programEffectiveSetRows.innerHTML = effectiveSets.length
      ? effectiveSets.map((setEntry, index) => `
        <div class="training-set-item">
          <div><strong>${escapeHtml(setEntry.label || `S${index + 1}`)}</strong></div>
          <div class="row">
            <div><label>Peso</label><input data-program-set-weight="${setEntry.id}" type="text" inputmode="decimal" autocomplete="off" value="${showDecimal(Number(setEntry.weight || 0))}"></div>
            <div><label>Reps</label><input data-program-set-reps="${setEntry.id}" type="number" min="0" value="${Number(setEntry.reps || 0)}"></div>
          </div>
        </div>`).join('')
      : '<div class="muted">Sin series efectivas.</div>';
  }

  function getProgramDraft() {
    ensureTrainingsV08State();
    const existing = trainingUi.editingProgramId ? getTrainingProgramById(trainingUi.editingProgramId) : null;
    if (existing) {
      return existing;
    }
    return {
      id: dataApi.createId('program'),
      name: '',
      objective: '',
      startDate: getTodayLocalDate(),
      durationWeeks: 4,
      weeklyFrequency: 3,
      assignedClientIds: [],
      days: [createEmptyProgramDay(1)],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  }

  function renderProgramDayList(program) {
    if (!els.programDayList) {
      return;
    }
    const safeProgram = program || getProgramDraft();
    els.programDayList.innerHTML = safeProgram.days.length
      ? safeProgram.days.map((day, dayIndex) => {
        const exerciseCount = day.exercises?.length || 0;
        const effectiveSetCount = (day.exercises || []).reduce((sum, exercise) => sum + Number(exercise.effectiveSets?.length || 0), 0);
        const zones = [...new Set((day.exercises || []).map((exercise) => exercise.zone).filter(Boolean))];
        const estimatedMinutes = Math.max(20, Math.round((effectiveSetCount * 3) + (exerciseCount * 2) + (zones.length * 4) + 10));
        return `
        <div class="training-set-item">
          <div>
            <strong>${escapeHtml(day.name || `Día ${dayIndex + 1}`)}</strong>
            <div class="meta">${exerciseCount} ejercicios · ${effectiveSetCount} series efectivas · Zonas: ${zones.length ? zones.join(' → ') : 'Sin zona'}</div>
            <div class="meta">Duración estimada: ${estimatedMinutes} min</div>
          </div>
          <div class="inline-actions">
            <button class="ghost small" type="button" data-program-day-edit="${day.id}">Editar</button>
            <button class="secondary small" type="button" data-program-exercise-add="${day.id}">+ EJERCICIO</button>
          </div>
          <div class="training-set-list">
            ${(day.exercises || []).map((exercise, exerciseIndex) => `
              <div class="training-set-item">
                <div>
                  <strong>${exerciseIndex + 1}. ${escapeHtml(exercise.exerciseName || 'Ejercicio')}</strong>
                  <div class="meta">${escapeHtml(exercise.category || 'OTROS')} · ${escapeHtml(exercise.zone || 'Sin zona')} · ${Number(exercise.restSeconds || 0)} s</div>
                  <div class="meta">A: ${(exercise.approximations || []).map((item) => `${escapeHtml(item.label || '')} ${Number(item.weight || 0)} kg x ${Number(item.reps || 0)}`).join(' · ') || 'Sin aproximaciones'}</div>
                  <div class="meta">S: ${(exercise.effectiveSets || []).map((item) => `${escapeHtml(item.label || '')} ${Number(item.weight || 0)} kg x ${Number(item.reps || 0)}`).join(' · ') || 'Sin series'}</div>
                </div>
                <div class="inline-actions">
                  <button class="ghost small" type="button" data-program-exercise-edit="${exercise.id}">Editar</button>
                  <button class="ghost small" type="button" data-program-exercise-up="${exercise.id}" ${exerciseIndex === 0 ? 'disabled' : ''}>Subir</button>
                  <button class="ghost small" type="button" data-program-exercise-down="${exercise.id}" ${exerciseIndex === (day.exercises || []).length - 1 ? 'disabled' : ''}>Bajar</button>
                  <button class="danger small" type="button" data-program-exercise-delete="${exercise.id}">Eliminar</button>
                </div>
              </div>`).join('')}
          </div>
        </div>`;
      }).join('')
      : '<div class="muted">Aún no hay días creados.</div>';
  }

  function renderProgramLibrary() {
    if (!els.exerciseLibraryList) {
      return;
    }
    const category = els.exerciseCategorySelect?.value || 'PIERNAS';
    const search = String(els.exerciseLibrarySearch?.value || '').trim().toLowerCase();
    const catalog = getProgramExerciseCatalog()[category] || [];
    const items = catalog.filter((exercise) => !search || exercise.toLowerCase().includes(search));
    els.exerciseLibraryList.innerHTML = items.length
      ? items.map((exercise) => `
        <div class="training-set-item">
          <div><strong>${escapeHtml(exercise)}</strong></div>
          <div class="inline-actions"><button class="secondary small" type="button" data-program-library-select="${escapeHtml(exercise)}">Agregar</button></div>
        </div>`).join('')
      : '<div class="muted">No hay ejercicios para esta categoría.</div>';
  }

  function renderProgramsList() {
    if (!els.programList) {
      return;
    }
    const programs = getTrainingPrograms();
    els.programList.innerHTML = programs.length
      ? programs.map((program) => `
        <div class="training-set-item">
          <div>
            <strong>${escapeHtml(program.name || 'Programa')}</strong>
            <div class="meta">${escapeHtml(program.objective || 'Sin objetivo')} · ${Number(program.durationWeeks || 0)} semanas · ${Number(program.weeklyFrequency || 0)} días/semana</div>
            <div class="meta">${program.days?.length || 0} días · ${program.assignedClientIds?.length || 0} alumnos</div>
          </div>
          <div class="inline-actions">
            <button class="secondary small" type="button" data-program-edit="${program.id}">Editar</button>
            <button class="ghost small" type="button" data-program-assign="${program.id}">Asignar</button>
          </div>
        </div>`).join('')
      : '<div class="muted">No hay programas aún.</div>';
  }

  function getPlanningDraftProgram() {
    ensureTrainingsV08State();
    if (planningUi.draftProgram && planningUi.draftProgram.id) {
      return planningUi.draftProgram;
    }
    const program = {
      id: dataApi.createId('planning-program'),
      name: '',
      objective: planningUi.objective || 'Fuerza',
      startDate: getTodayLocalDate(),
      durationWeeks: planningUi.duration || 4,
      weeklyFrequency: planningUi.frequency || 2,
      assignedClientIds: [...planningUi.selectedClientIds],
      days: [
        { id: dataApi.createId('program-day'), name: 'Día A', order: 1, exercises: [] },
        { id: dataApi.createId('program-day'), name: 'Día B', order: 2, exercises: [] },
        { id: dataApi.createId('program-day'), name: 'Día C', order: 3, exercises: [] }
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    planningUi.draftProgram = program;
    return program;
  }

  // Categoría del armador: por músculo principal guardado y, si no hay, por nombre (labels.js).
  function getVisualExerciseCategory(exercise) {
    return labelsApi.routineCategory(exercise);
  }

  function getRoutineExerciseCatalog() {
    const library = Array.isArray(state.exerciseLibrary) && state.exerciseLibrary.length ? state.exerciseLibrary : [];
    const catalog = {
      PIERNAS: [],
      PECHO: [],
      ESPALDA: [],
      HOMBROS: [],
      BÍCEPS: [],
      TRÍCEPS: [],
      CORE: [],
      OTROS: []
    };

    if (library.length) {
      library
        .filter((exercise) => exercise && exercise.active !== false)
        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'es', { sensitivity: 'base' }))
        .forEach((exercise) => {
        const category = getVisualExerciseCategory(exercise);
        const entry = {
          id: exercise.id || exercise.libraryExerciseId || dataApi.createId('library-exercise'),
          name: exercise.name || exercise.normalizedName || 'Ejercicio',
          primaryMuscle: exercise.primaryMuscle || exercise.primary_muscle || '',
          category,
          searchText: labelsApi.fold([
            exercise.name, exercise.normalizedName,
            labelsApi.label('pattern', exercise.pattern), labelsApi.label('muscle', exercise.primaryMuscle),
            labelsApi.listLabel('muscle', exercise.secondaryMuscles), labelsApi.listLabel('equipment', exercise.equipments)
          ].join(' '))
        };
        if (!catalog[category]) {
          catalog[category] = [];
        }
        catalog[category].push(entry);
      });
      return catalog;
    }

    const fallback = getProgramExerciseCatalog();
    Object.keys(fallback).forEach((category) => {
      catalog[category] = fallback[category].map((name) => ({ id: `${category}-${slugifyTrainingPart(name)}`, name, category }));
    });
    return catalog;
  }

  // Busca un ejercicio del armador en TODAS las categorías (no solo en la abierta).
  function findRoutineExercise(exerciseId) {
    const catalog = getRoutineExerciseCatalog();
    for (const category of Object.keys(catalog)) {
      const match = (catalog[category] || []).find((item) => item.id === exerciseId);
      if (match) {
        return match;
      }
    }
    return null;
  }

  // Nombre del ejercicio en el armador. Si el ejercicio ya no está en la biblioteca
  // (por ejemplo, un programa importado con una biblioteca distinta), se usa el nombre
  // guardado en el programa: nunca se reemplaza por "Ejercicio".
  function getRoutineExerciseName() {
    const fromLibrary = findRoutineExercise(routineBuilder.exerciseId);
    if (fromLibrary?.name) {
      return fromLibrary.name;
    }
    const editing = routineBuilder.editingIndex !== null && routineBuilder.editingIndex !== undefined
      ? getRoutineBuilderDay()?.exercises?.[routineBuilder.editingIndex]
      : null;
    return editing?.exerciseName || 'Ejercicio';
  }

  function getRoutineBuilderDay() {
    const draft = getPlanningDraftProgram();
    const day = draft.days[routineBuilder.activeDayIndex] || draft.days[0];
    return day || { id: dataApi.createId('program-day'), name: 'Día A', order: 1, exercises: [] };
  }

  // Repeticiones de un ejercicio del armador: "8-12", "10" o "sin repeticiones" (series por
  // tiempo; antes se veía "0-0").
  function formatPlanningReps(exercise) {
    if (isTimedExercise(exercise)) {
      return blocksApi.formatTarget(exercise); // "40 s"
    }
    const min = Number(exercise?.repMin ?? exercise?.repRangeMin ?? 0);
    const max = Number(exercise?.repMax ?? exercise?.repRangeMax ?? 0);
    if (!(min > 0)) {
      return 'sin repeticiones';
    }
    const text = max > min ? `${min}-${max}` : String(min);
    // v0.9.64: "10-12 por lado".
    return setCheckApi ? setCheckApi.sideText(text, exercise) : text;
  }

  function resetRoutineBuilderDraft() {
    routineBuilder.draft = {
      sets: 3,
      measure: 'reps', // v0.9.44: 'reps' | 'time'
      seconds: 30,
      repMin: 8,
      repMax: 12,
      targetWeight: '',
      rir: '',
      rirMixed: '',
      rirTouched: false,
      approximations: [],
      zone: '',
      restSeconds: 90,
      notes: ''
    };
    routineBuilder.rirError = '';
    routineBuilder.showMoreOptions = false;
  }

  function loadRoutineBuilderDraftFromExercise(exercise) {
    if (!exercise) {
      resetRoutineBuilderDraft();
      return;
    }
    routineBuilder.exerciseId = exercise.libraryExerciseId || exercise.id || null;
    routineBuilder.draft = {
      sets: Number(exercise.sets || exercise.plannedSets || 3),
      measure: isTimedExercise(exercise) ? 'time' : 'reps',
      seconds: Number(exercise.durationSeconds || 30),
      repMin: Number(exercise.repMin || exercise.repRangeMin || exercise.plannedRepMin || 8),
      repMax: Number(exercise.repMax || exercise.repRangeMax || exercise.plannedRepMax || Number(exercise.repMin || exercise.repRangeMin || exercise.plannedRepMin || 8)),
      targetWeight: Number(exercise.targetWeight || 0) > 0 ? String(exercise.targetWeight) : '',
      // Un solo RIR por ejercicio; si las series traen RIR distintos (p. ej. importado), el campo
      // queda vacío con "varía" y, si no se toca, se conservan tal cual.
      ...(() => {
        const range = getProgramExerciseRirRange(exercise);
        return {
          rir: range && range.min === range.max ? String(range.min) : '',
          rirMixed: range && range.min !== range.max ? `${range.min}-${range.max}` : '',
          rirTouched: false
        };
      })(),
      approximations: Array.isArray(exercise.approximations) ? exercise.approximations.map((item) => ({
        weight: item.weight === undefined || item.weight === null ? '' : String(item.weight),
        reps: Number(item.reps || 8)
      })) : [],
      zone: exercise.zone || '',
      restSeconds: Number(exercise.restSeconds || 90),
      notes: exercise.notes || '',
      perSide: exercise.perSide === true
    };
    routineBuilder.rirError = '';
    routineBuilder.showMoreOptions = Boolean(routineBuilder.draft.zone || routineBuilder.draft.notes || routineBuilder.draft.restSeconds !== 90);
  }

  function renderRoutineBuilder() {
    if (!els.routineBuilderRoot) {
      return;
    }
    // Programa abierto (v0.9.38): la lista del día es la de la pantalla nueva; el editor de
    // ejercicio es el de siempre.
    const programOpen = prIsOpen();
    if (programOpen && routineBuilder.screen !== 'exerciseForm') {
      routineBuilder.screen = 'day';
      renderPrDayExercises();
      return;
    }

    const draft = getPlanningDraftProgram();
    const day = draft.days[routineBuilder.activeDayIndex] || draft.days[0];
    const label = (day?.name || `Día ${routineBuilder.activeDayIndex + 1}`).toUpperCase();
    const categories = ['PIERNAS', 'PECHO', 'ESPALDA', 'HOMBROS', 'BÍCEPS', 'TRÍCEPS', 'CORE', 'OTROS'];

    if (routineBuilder.screen === 'day') {
      const items = Array.isArray(day?.exercises) ? day.exercises : [];
      const html = `
        <div class="planning-panel-box">
          <div class="section-title compact">
            <strong>${escapeHtml(label)}</strong>
          </div>
          ${items.length ? items.map((exercise, index) => `
            <div class="planning-exercise-item">
              <div class="planning-exercise-item-header">
                <strong>${index + 1}. ${escapeHtml(exercise.exerciseName || 'Ejercicio')}</strong>
              </div>
              <div class="meta">${Number(exercise.sets || exercise.plannedSets || 0)} × ${escapeHtml(formatPlanningReps(exercise))}</div>
              <div class="meta">${Array.isArray(exercise.approximations) ? `${exercise.approximations.length} aproximaciones` : '0 aproximaciones'} · ${escapeHtml(exercise.zone || 'Sin zona')}</div>
              <div class="inline-actions">
                <button class="ghost small" type="button" data-routine-action="edit-exercise" data-exercise-index="${index}">Editar</button>
                <button class="ghost small" type="button" data-routine-action="move-up" data-exercise-index="${index}" ${index === 0 ? 'disabled' : ''}>↑</button>
                <button class="ghost small" type="button" data-routine-action="move-down" data-exercise-index="${index}" ${index === items.length - 1 ? 'disabled' : ''}>↓</button>
                <button class="danger small" type="button" data-routine-action="delete-exercise" data-exercise-index="${index}">Eliminar</button>
              </div>
            </div>
          `).join('') : '<div class="muted">Todavía no agregaste ejercicios.</div>'}
          <div class="inline-actions">
            <button class="primary" type="button" data-routine-action="add-exercise">+ AGREGAR EJERCICIO</button>
          </div>
        </div>
      `;
      els.routineBuilderRoot.innerHTML = html;
      return;
    }

    if (routineBuilder.screen === 'categories' && String(routineBuilder.search || '').trim()) {
      // Escribir en el buscador de categorías muestra resultados de toda la biblioteca.
      routineBuilder.screen = 'exerciseList';
    }
    if (routineBuilder.screen === 'exerciseList' && !String(routineBuilder.search || '').trim() && !routineBuilder.category) {
      // Se borró una búsqueda iniciada desde las categorías: se vuelve a las categorías.
      routineBuilder.screen = 'categories';
    }
    const routineCatalog = getRoutineExerciseCatalog();
    if (routineBuilder.screen === 'categories') {
      els.routineBuilderRoot.innerHTML = `
        <div class="planning-panel-box">
          <div class="section-title compact">
            <strong>¿QUÉ QUIERES TRABAJAR?</strong>
            <button class="ghost small" type="button" data-routine-action="back-day">← Volver</button>
          </div>
          <div class="planning-search-wrap">
            <input type="search" data-routine-field="search" value="" placeholder="Buscar en toda la biblioteca...">
          </div>
          <div class="planning-category-grid">
            ${categories.map((category) => `
              <button class="planning-category-btn" type="button" data-routine-action="open-category" data-category="${category}">${escapeHtml(category)} <span class="planning-category-count">${(routineCatalog[category] || []).length}</span></button>
            `).join('')}
          </div>
        </div>
      `;
      return;
    }

    if (routineBuilder.screen === 'exerciseList') {
      const category = routineBuilder.category || 'PIERNAS';
      const catalog = routineCatalog;
      const searchValue = labelsApi.fold(routineBuilder.search || '');
      const searchingAll = Boolean(searchValue);
      const filtered = searchingAll
        ? Object.keys(catalog).flatMap((key) => catalog[key] || [])
          .filter((exercise) => String(exercise.searchText || labelsApi.fold(exercise.name)).includes(searchValue))
          .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'es', { sensitivity: 'base' }))
        : (catalog[category] || []);
      els.routineBuilderRoot.innerHTML = `
        <div class="planning-panel-box">
          <div class="section-title compact">
            <button class="ghost small" type="button" data-routine-action="back-categories">← CATEGORÍAS</button>
            <strong>${searchingAll ? 'TODA LA BIBLIOTECA' : `${escapeHtml(category)} (${filtered.length})`}</strong>
          </div>
          <div class="planning-search-wrap">
            <input type="search" data-routine-field="search" value="${escapeHtml(String(routineBuilder.search || ''))}" placeholder="Buscar en toda la biblioteca...">
          </div>
          <div class="planning-category-grid">
            ${filtered.length ? filtered.map((exercise) => `
              <button class="planning-exercise-pick-btn" type="button" data-routine-action="select-exercise" data-exercise-id="${escapeHtml(exercise.id || '')}">${escapeHtml(exercise.name || 'Ejercicio')}${searchingAll ? ` <span class="planning-category-count">${escapeHtml(exercise.category || '')}</span>` : ''}</button>
            `).join('') : `<div class="muted">${searchingAll ? 'No hay ejercicios con ese nombre en la biblioteca.' : 'No hay ejercicios en esta categoría.'}</div>`}
          </div>
        </div>
      `;
      return;
    }

    const selectedExercise = findRoutineExercise(routineBuilder.exerciseId)
      || { id: routineBuilder.exerciseId || dataApi.createId('library-exercise'), name: 'Ejercicio', category: routineBuilder.category || 'PIERNAS' };
    const selectedName = getRoutineExerciseName();
    const approx = Array.isArray(routineBuilder.draft.approximations) ? routineBuilder.draft.approximations : [];
    // v0.9.44: medida (Reps / Tiempo) y, si el ejercicio está en una superserie, sus series son
    // las vueltas del bloque (se cambian en el título del bloque).
    const timed = routineBuilder.draft.measure === 'time';
    const editingExercise = routineBuilder.editingIndex !== null && routineBuilder.editingIndex !== undefined ? day?.exercises?.[routineBuilder.editingIndex] : null;
    const blockInfo = editingExercise?.blockId && blocksApi ? blocksApi.blockOf(day, editingExercise.id) : null;
    const setsField = blockInfo ? `
        <div class="planning-field-inline" data-routine-block-sets>
          <label>SERIES</label>
          <span class="meta">${escapeHtml(`${blockInfo.letter}${blockInfo.position} · ${prPlural(blockInfo.block.rounds, 'vuelta', 'vueltas')} de la superserie`)}</span>
        </div>` : `
        <div class="planning-field-inline">
          <label>SERIES</label>
          <div class="planning-stepper-counter">
            <button class="ghost small" type="button" data-routine-action="decrease-sets" ${Number(routineBuilder.draft.sets || 3) <= 1 ? 'disabled' : ''}>-</button>
            <span>${Number(routineBuilder.draft.sets || 3)}</span>
            <button class="ghost small" type="button" data-routine-action="increase-sets" ${Number(routineBuilder.draft.sets || 3) >= 10 ? 'disabled' : ''}>+</button>
          </div>
        </div>`;
    const measureField = `
        <div class="planning-field-inline">
          <label>MEDIDA</label>
          <div class="routine-measure" role="group" aria-label="Medida">
            <button class="${timed ? 'ghost' : 'primary'} small" type="button" data-routine-action="set-measure" data-measure="reps" aria-pressed="${!timed}">Reps</button>
            <button class="${timed ? 'primary' : 'ghost'} small" type="button" data-routine-action="set-measure" data-measure="time" aria-pressed="${timed}">Tiempo</button>
          </div>
        </div>`;
    const amountFields = timed ? `
        <div class="planning-field-inline">
          <label for="routineSecondsInput">SEGUNDOS</label>
          <input id="routineSecondsInput" type="number" min="5" max="1000" step="5" inputmode="numeric" data-routine-field="seconds" value="${Number(routineBuilder.draft.seconds || 30)}">
        </div>
        <p class="meta" data-routine-time-help>Cada serie: ${escapeHtml(`${Number(routineBuilder.draft.sets || 3)} × ${Number(routineBuilder.draft.seconds || 30)} s`)}. Sin kilos ni repeticiones.</p>` : `
        <div class="planning-field-inline">
          <label>REPETICIONES</label>
          <div class="planning-range-inline">
            <input type="number" min="1" data-routine-field="repMin" value="${Number(routineBuilder.draft.repMin || 8)}">
            <span>a</span>
            <input type="number" min="1" data-routine-field="repMax" value="${Number(routineBuilder.draft.repMax || 12)}">
          </div>
        </div>

        <div class="planning-field-inline">
          <label>PESO OBJETIVO</label>
          <input type="text" inputmode="decimal" autocomplete="off" data-routine-field="targetWeight" value="${routineBuilder.draft.targetWeight === '' ? '' : escapeHtml(showDecimal(routineBuilder.draft.targetWeight))}" placeholder="kg">
        </div>`;

    els.routineBuilderRoot.innerHTML = `
      <div class="planning-panel-box">
        <div class="section-title compact">
          ${programOpen
            ? `<button class="ghost small" type="button" data-routine-action="back-day">‹ ${escapeHtml(day?.name || 'Día')}</button>`
            : `<button class="ghost small" type="button" data-routine-action="back-exercise-list">← ${escapeHtml((routineBuilder.category || 'PIERNAS'))}</button>`}
          <strong>${escapeHtml(String(selectedName).toUpperCase())}</strong>
        </div>

        ${setsField}
        ${measureField}
        ${amountFields}

        ${timed ? '' : `<label class="planning-check" data-routine-per-side><input type="checkbox" data-routine-field="perSide" ${routineBuilder.draft.perSide ? 'checked' : ''}> Por lado (pierna/brazo)</label>`}

        <div class="planning-field-inline">
          <label for="routineRirInput">RIR</label>
          <input id="routineRirInput" type="number" min="0" max="4" step="1" inputmode="numeric" data-routine-field="rir" value="${escapeHtml(routineBuilder.draft.rir ?? '')}" placeholder="${routineBuilder.draft.rirMixed && !routineBuilder.draft.rirTouched ? `varía (${escapeHtml(routineBuilder.draft.rirMixed)})` : '0 a 4'}" aria-describedby="routineRirHelp">
        </div>
        <p id="routineRirHelp" class="${routineBuilder.rirError ? 'planning-inline-message' : 'meta'}" data-routine-rir-msg>${escapeHtml(routineBuilder.rirError || 'Repeticiones en reserva, de 0 a 4. Vacío: sin RIR.')}</p>

        <div class="planning-advanced-toggle">
          <button class="secondary small" type="button" data-routine-action="toggle-more-options">⚙ MÁS OPCIONES</button>
        </div>

        ${routineBuilder.showMoreOptions ? `
          <div class="planning-more-options">
            <div class="planning-field-block">
              <label>ZONA</label>
              <select data-routine-field="zone">
                <option value="" ${!routineBuilder.draft.zone ? 'selected' : ''}>Otro</option>
                <option value="Salón A" ${routineBuilder.draft.zone === 'Salón A' ? 'selected' : ''}>Salón A</option>
                <option value="Salón B" ${routineBuilder.draft.zone === 'Salón B' ? 'selected' : ''}>Salón B</option>
                <option value="Patio / Factor" ${routineBuilder.draft.zone === 'Patio / Factor' ? 'selected' : ''}>Patio / Factor</option>
                <option value="Otro" ${routineBuilder.draft.zone === 'Otro' ? 'selected' : ''}>Otro</option>
              </select>
            </div>
            <div class="planning-field-block">
              <label>DESCANSO</label>
              <select data-routine-field="restSeconds">
                ${['60', '90', '95', '120'].map((value) => `<option value="${value}" ${String(routineBuilder.draft.restSeconds || 90) === value ? 'selected' : ''}>${value}</option>`).join('')}
              </select>
            </div>
            <div class="planning-field-block">
              <label>NOTA TÉCNICA</label>
              <textarea data-routine-field="notes" placeholder="Foco técnico...">${escapeHtml(routineBuilder.draft.notes || '')}</textarea>
            </div>
          </div>
        ` : ''}

        ${timed ? '' : `<div class="planning-field-block">
          <label>APROXIMACIONES</label>
          <div class="planning-approx-list">
            ${approx.length ? approx.map((item, index) => `
              <div class="planning-approx-item">
                <div>
                  <label>A${index + 1}</label>
                  <input type="text" inputmode="decimal" autocomplete="off" data-routine-field="approx-weight" data-approx-index="${index}" value="${item.weight === '' || item.weight === null || item.weight === undefined ? '' : escapeHtml(showDecimal(item.weight))}" placeholder="kg">
                </div>
                <div>
                  <label>Reps</label>
                  <input type="number" min="1" data-routine-field="approx-reps" data-approx-index="${index}" value="${Number(item.reps || 8)}">
                </div>
                <div class="planning-approx-actions">
                  <button class="ghost small" type="button" data-routine-action="remove-approx" data-approx-index="${index}">Eliminar</button>
                </div>
              </div>
            `).join('') : '<div class="muted">Sin aproximaciones.</div>'}
          </div>
          <button class="ghost small" type="button" data-routine-action="add-approximation" ${approx.length >= 3 ? 'disabled' : ''}>+ AGREGAR APROXIMACIÓN</button>
        </div>`}

        <div class="inline-actions">
          <button class="primary" type="button" data-routine-action="save-exercise">GUARDAR EJERCICIO</button>
        </div>
      </div>
    `;
  }

  function saveRoutineBuilderExercise() {
    const draft = getPlanningDraftProgram();
    const day = draft.days[routineBuilder.activeDayIndex] || draft.days[0];
    if (!day) {
      return;
    }

    const exerciseName = getRoutineExerciseName();

    const rirText = String(routineBuilder.draft.rir ?? '').trim();
    const rirValue = rirText === '' ? null : Number(rirText);
    if (rirValue !== null && !(Number.isInteger(rirValue) && rirValue >= 0 && rirValue <= 4)) {
      routineBuilder.rirError = 'El RIR va de 0 a 4 (número entero), o vacío. No se guardó.';
      renderRoutineBuilder();
      els.routineBuilderRoot?.querySelector('[data-routine-field="rir"]')?.focus();
      return;
    }
    routineBuilder.rirError = '';

    const payload = {
      id: dataApi.createId('program-exercise'),
      libraryExerciseId: routineBuilder.exerciseId || '',
      exerciseName,
      sets: Number(routineBuilder.draft.sets || 3),
      repMin: Number(routineBuilder.draft.repMin || 8),
      repMax: Number(routineBuilder.draft.repMax || Number(routineBuilder.draft.repMin || 8)),
      // Un ejercicio ya guardado trae repRangeMin/Max, que al normalizar mandan sobre repMin/Max:
      // se escriben los dos para que editar las repeticiones no se pierda.
      repRangeMin: Number(routineBuilder.draft.repMin || 8),
      repRangeMax: Number(routineBuilder.draft.repMax || Number(routineBuilder.draft.repMin || 8)),
      targetWeight: readDecimal(routineBuilder.draft.targetWeight, 0),
      approximations: Array.isArray(routineBuilder.draft.approximations) ? routineBuilder.draft.approximations.map((item, index) => ({
        id: dataApi.createId('program-approximation'),
        label: `A${index + 1}`,
        weight: item.weight === '' || item.weight === null || item.weight === undefined ? '' : readDecimal(item.weight, 0),
        reps: Number(item.reps || 8)
      })) : [],
      zone: routineBuilder.draft.zone || '',
      restSeconds: Number(routineBuilder.draft.restSeconds || 90),
      notes: routineBuilder.draft.notes || '',
      // v0.9.64: solo si está marcado (sin marcar la clave no queda).
      perSide: routineBuilder.draft.perSide && routineBuilder.draft.measure !== 'time' ? true : undefined,
      order: 1,
      category: routineBuilder.category || 'PIERNAS'
    };
    // v0.9.44: por tiempo = segundos por serie, sin repeticiones, kilos ni aproximaciones. Al volver
    // a Reps, measure y durationSeconds quedan sin valor (el normalizador no los guarda).
    if (routineBuilder.draft.measure === 'time') {
      const seconds = Math.min(1000, Math.max(1, Math.round(Number(routineBuilder.draft.seconds) || 30)));
      Object.assign(payload, {
        measure: 'time',
        durationSeconds: seconds,
        repMin: null,
        repMax: null,
        repRangeMin: null,
        repRangeMax: null,
        targetWeight: 0,
        approximations: []
      });
    } else {
      Object.assign(payload, { measure: undefined, durationSeconds: undefined });
    }

    const normalizedDayExercises = Array.isArray(day.exercises) ? day.exercises : [];
    const replacementIndex = routineBuilder.editingIndex !== null && routineBuilder.editingIndex !== undefined ? routineBuilder.editingIndex : null;

    const existingExercise = replacementIndex !== null && replacementIndex >= 0 && replacementIndex < normalizedDayExercises.length
      ? normalizedDayExercises[replacementIndex]
      : null;
    const keepMixedRir = Boolean(routineBuilder.draft.rirMixed) && !routineBuilder.draft.rirTouched;
    payload.effectiveSets = keepMixedRir
      ? (existingExercise?.effectiveSets || [])
      : applyRirToEffectiveSets(existingExercise?.effectiveSets, payload.sets, rirValue);

    if (replacementIndex !== null && replacementIndex >= 0 && replacementIndex < normalizedDayExercises.length) {
      const existing = normalizedDayExercises[replacementIndex];
      payload.id = existing.id || payload.id;
      payload.order = replacementIndex + 1;
      normalizedDayExercises[replacementIndex] = { ...existing, ...payload };
    } else {
      payload.order = normalizedDayExercises.length + 1;
      normalizedDayExercises.push(payload);
    }

    day.exercises = normalizedDayExercises.map((item, index) => ({ ...item, order: index + 1 }));
    routineBuilder.screen = 'day';
    routineBuilder.exerciseId = null;
    routineBuilder.editingIndex = null;
    resetRoutineBuilderDraft();
  }

  function getPlanningWeeklyDayOptions() {
    return [
      { value: 1, label: 'LUN' },
      { value: 2, label: 'MAR' },
      { value: 3, label: 'MIÉ' },
      { value: 4, label: 'JUE' },
      { value: 5, label: 'VIE' },
      { value: 6, label: 'SÁB' },
      { value: 7, label: 'DOM' }
    ];
  }

  function getWeekdayLabel(weekday) {
    return getPlanningWeeklyDayOptions().find((item) => Number(item.value) === Number(weekday))?.label || 'DIA';
  }

  function getDefaultPlanningWeeklyDays(frequency, totalDays = 3) {
    const palette = [1, 3, 5, 2, 4, 6, 7];
    const requested = Math.max(1, Math.min(Number(frequency || 3), Number(totalDays || 3), 7));
    const defaults = [];
    palette.forEach((weekday) => {
      if (defaults.length >= requested) {
        return;
      }
      if (!defaults.includes(weekday)) {
        defaults.push(weekday);
      }
    });
    return defaults.slice(0, requested);
  }

  // ---- v0.9.71: "Publicar a todos" (Hoy y Programas) ----
  // Misma publicación que "Publicar al alumno" de la ficha (publish.js publish), uno por uno. Cuenta
  // a los activos sin pausa hoy, con cuenta de la app vinculada y algo sin publicar (publish-all-core).
  const publishAllApi = window.VALHALLA.publishAllCore || null;
  const publishAllUi = { running: false, index: 0, total: 0, result: null, showFailed: false, lastCount: 0 };

  function getPublishAllCandidates() {
    const publishApi = window.VALHALLA.publish;
    const invitesApi = window.VALHALLA.invites;
    if (!publishAllApi || !publishApi?.statusOf) {
      return [];
    }
    return publishAllApi.pick(getClassClients(getTodayLocalDate()).map((client) => {
      const assignment = getActiveTrainingAssignment(client.id);
      return {
        client,
        assignment,
        linked: Boolean(invitesApi?.isLinked?.(client.id)),
        status: assignment ? publishApi.statusOf(client.id, assignment) : 'unknown'
      };
    }));
  }

  function getPublishAllAvailability() {
    const publishApi = window.VALHALLA.publish;
    const session = publishApi?.sessionState ? publishApi.sessionState() : { session: false, loaded: false, loadError: '' };
    return publishAllApi.availability({
      online: navigator.onLine !== false,
      session: session.session,
      known: session.session && session.loaded,
      loadError: session.loadError,
      busy: publishAllUi.running || Boolean(publishApi?.isBusy?.())
    });
  }

  function renderPublishAllHtml(where) {
    if (!publishAllApi || !window.VALHALLA.publish) {
      return '';
    }
    const attrs = `data-publish-all="${where}"`;
    if (publishAllUi.running) {
      return `
        <div class="publish-all is-running" ${attrs} data-publish-all-state="running" role="status">
          <span class="publish-all-text" data-publish-all-text>${escapeHtml(publishAllApi.progressText(publishAllUi.index, publishAllUi.total))}</span>
          <button class="primary small" type="button" disabled>Publicando…</button>
        </div>`;
    }
    const result = publishAllUi.result;
    if (result) {
      const failed = result.failed || [];
      const list = failed.length && publishAllUi.showFailed ? `
          <ul class="publish-all-failed" data-publish-all-failed>${failed.map((item) => `<li data-publish-all-failed-item="${escapeHtml(item.clientId)}">${escapeHtml(item.name)} · ${escapeHtml(item.reason)}</li>`).join('')}</ul>
          ${result.locked ? '<p class="meta">Hay una versión nueva de la app. Ciérrala y vuelve a abrirla antes de publicar a los demás.</p>' : `<button class="primary small" type="button" data-publish-all-retry ${getPublishAllAvailability().ok ? '' : 'disabled'}>Reintentar ${failed.length === 1 ? 'a 1 alumno' : `a ${failed.length} alumnos`}</button>`}` : '';
      return `
        <div class="publish-all ${failed.length ? 'is-warn' : 'is-ok'}" ${attrs} data-publish-all-state="${failed.length ? 'failed' : 'done'}" role="status">
          <span class="publish-all-text" data-publish-all-text>${escapeHtml(publishAllApi.resultText(result.ok.length, failed.length))}</span>
          <span class="publish-all-actions">
            ${failed.length ? `<button class="secondary small" type="button" data-publish-all-view aria-expanded="${publishAllUi.showFailed}">${publishAllUi.showFailed ? 'Ocultar' : 'Ver'}</button>` : ''}
            <button class="ghost small" type="button" data-publish-all-close aria-label="Cerrar">OK</button>
          </span>
          ${list}
        </div>`;
    }
    const availability = getPublishAllAvailability();
    const session = window.VALHALLA.publish.sessionState?.() || {};
    // Con lo publicado consultado se cuenta de nuevo; sin conexión queda el último número conocido.
    if (session.session && session.loaded) {
      publishAllUi.lastCount = getPublishAllCandidates().length;
    }
    const count = publishAllUi.lastCount;
    if (!count) {
      return '';
    }
    return `
      <div class="publish-all" ${attrs} data-publish-all-state="${availability.ok ? 'ready' : 'disabled'}" role="status">
        <span class="publish-all-text" data-publish-all-text>${escapeHtml(publishAllApi.noticeText(count))}</span>
        <button class="primary small" type="button" data-publish-all-start ${availability.ok ? '' : 'disabled'}>Publicar a todos</button>
        ${availability.ok ? '' : `<small class="publish-all-reason" data-publish-all-reason>${escapeHtml(availability.reason)}</small>`}
      </div>`;
  }

  function refreshPublishAll() {
    [['todayPublishAll', 'today'], ['prPublishAll', 'programs']].forEach(([id, where]) => {
      const el = document.getElementById(id);
      if (!el) {
        return;
      }
      const html = renderPublishAllHtml(where);
      el.innerHTML = html;
      el.classList.toggle('hidden', !html);
    });
  }

  async function runPublishAll(targets) {
    const publishApi = window.VALHALLA.publish;
    if (publishAllUi.running || !publishAllApi || !publishApi || !targets.length || !getPublishAllAvailability().ok) {
      refreshPublishAll();
      return;
    }
    publishAllUi.running = true;
    publishAllUi.result = null;
    publishAllUi.showFailed = false;
    publishAllUi.index = 0;
    publishAllUi.total = targets.length;
    const outcome = await publishAllApi.run(targets, (target) => {
      // Se vuelve a leer la asignación: pudo cambiar mientras tanto.
      const assignment = getActiveTrainingAssignment(target.clientId);
      return assignment ? publishApi.publish(target.clientId, assignment.id) : { ok: false, message: 'No se encontró el programa asignado.' };
    }, (index, total) => {
      publishAllUi.index = index;
      publishAllUi.total = total;
      refreshPublishAll();
    });
    publishAllUi.running = false;
    publishAllUi.result = outcome;
    refreshPublishAll();
  }

  // ---- v0.9.38: Programas en 3 pantallas ----
  // 1) lista de programas (y la galería en su pestaña), 2) programa abierto, 3) elegir
  // ejercicios de la galería. No hay asistente: cada cambio se guarda al momento en el mismo
  // programa (state.trainingsV08.programs) y en las asignaciones de sus alumnos, con los mismos
  // campos de siempre. Publicar usa la publicación de la ficha (publish.js), alumno por alumno.

  // Filtros por zona de la figura (muscle-map-core.js); se filtra por la zona que trabaja.
  const PR_ZONE_FILTERS = [
    { key: 'all', label: 'Todos', zones: null },
    { key: 'pecho', label: 'Pecho', zones: ['pechoSup', 'pechoInf'] },
    { key: 'espalda', label: 'Espalda', zones: ['trapecio', 'espaldaMedia', 'dorsales', 'lumbar'] },
    { key: 'piernas', label: 'Piernas', zones: ['cuadriceps', 'isquios', 'gemelos'] },
    { key: 'gluteos', label: 'Glúteos', zones: ['gluteoMayor', 'gluteoMedio'] },
    { key: 'hombros', label: 'Hombros', zones: ['hombros'] },
    { key: 'brazos', label: 'Brazos', zones: ['biceps', 'triceps'] },
    { key: 'core', label: 'Core', zones: ['core'] }
  ];
  const PR_OBJECTIVES = ['Fuerza', 'Hipertrofia', 'Pérdida de grasa', 'Acondicionamiento', 'Mixto', 'Otro'];

  function prMuscleMap() {
    return window.VALHALLA.muscleMap || null;
  }

  function prIsOpen() {
    return trainingUi.activeTrainingView === 'planning' && programsUi.view === 'program';
  }

  function prPlural(count, singular, plural) {
    return `${count} ${count === 1 ? singular : plural}`;
  }

  // Ejercicio de la galería enlazado (por id y, si no, por nombre), como al publicar.
  function prLibraryItem(exercise) {
    const library = Array.isArray(state.exerciseLibrary) ? state.exerciseLibrary : [];
    const id = String(exercise?.libraryExerciseId || '');
    const name = labelsApi.fold(exercise?.exerciseName || exercise?.name || '');
    return (id && library.find((item) => item.id === id))
      || (name && library.find((item) => labelsApi.fold(item.name) === name || labelsApi.fold(item.normalizedName) === name))
      || null;
  }

  function prZones(libraryItem, name) {
    const map = prMuscleMap();
    return map && libraryItem ? map.zonesFor(libraryItem.primaryMuscle, libraryItem.secondaryMuscles, name || libraryItem.name) : { main: [], sec: [] };
  }

  // "ESPALDA MEDIA" (o el músculo de la galería si no tiene zona en la figura).
  function prZoneLabel(libraryItem, zones) {
    const label = prMuscleMap()?.mainLabel(zones) || '';
    if (label) {
      return label;
    }
    return libraryItem?.primaryMuscle ? String(labelsApi.label('muscle', libraryItem.primaryMuscle)).toUpperCase() : 'SIN ZONA';
  }

  function prSentence(label) {
    const text = String(label || '').toLowerCase();
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  function prVideoUrl(libraryItem) {
    return libraryItem && publishCoreApi?.safeVideoUrl ? publishCoreApi.safeVideoUrl(libraryItem.videoUrl) : '';
  }

  // Mini figura (54 px). Sin zonas, un hueco del mismo tamaño para que las filas queden alineadas.
  function prFigure(zones) {
    return prMuscleMap()?.figureHtml(zones, 'pr') || '<span class="pr-fig-empty" aria-hidden="true"></span>';
  }

  // Alumnos activos cuyo programa actual (asignación activa más reciente) es este.
  // v0.9.41: Archivar. archivedAt (fecha ISO) en el programa = archivado; sin la clave = activo.
  // Archivar no borra nada: el programa sigue en state.trainingsV08.programs y en la nube.
  function prIsArchived(program) {
    return Boolean(program?.archivedAt);
  }

  function prActivePrograms() {
    return getTrainingPrograms().filter((program) => !prIsArchived(program));
  }

  function prArchivedPrograms() {
    return getTrainingPrograms().filter(prIsArchived);
  }

  function prAssignmentsFor(programId) {
    return getActiveTrainingClients()
      .map((client) => ({ client, assignment: getActiveTrainingAssignment(client.id) }))
      .filter((item) => item.assignment && item.assignment.programId === programId);
  }

  // Estado de publicación de los alumnos del programa (publish.js). known = se pudo consultar.
  function prPublishInfo(programId) {
    const items = prAssignmentsFor(programId);
    const api = window.VALHALLA.publish;
    const statuses = items.map((item) => (api?.statusOf ? api.statusOf(item.client.id, item.assignment) : 'unknown'));
    return {
      items,
      known: statuses.every((status) => status !== 'unknown'),
      pending: statuses.filter((status) => status === 'pending' || status === 'never').length,
      busy: Boolean(api?.isBusy?.())
    };
  }

  // Días de la semana del programa: los de las asignaciones de sus alumnos; sin alumnos, los
  // elegidos en esta pantalla, los del nombre de cada día ("Lunes …") o Lun/Mié/Vie.
  function prWeekdays(program) {
    const sortNumbers = (list) => [...new Set(list.map(Number))].filter((item) => item >= 1 && item <= 7).sort((a, b) => a - b);
    const fromAssignment = prAssignmentsFor(program.id).map((item) => item.assignment.weeklyDays).find((list) => Array.isArray(list) && list.length);
    if (fromAssignment) {
      return sortNumbers(fromAssignment);
    }
    if (programsUi.weekdays[program.id]?.length) {
      return sortNumbers(programsUi.weekdays[program.id]);
    }
    const days = program.days || [];
    const fromNames = days.map((day) => getWeekdayFromProgramDayName(day.name)).filter((weekday) => weekday >= 0).map((weekday) => (weekday === 0 ? 7 : weekday));
    if (days.length && fromNames.length === days.length) {
      return sortNumbers(fromNames);
    }
    const frequency = Math.max(1, Math.min(Number(program.weeklyFrequency || days.length || 3), 7));
    return sortNumbers(getDefaultPlanningWeeklyDays(frequency, Math.max(1, Math.min(days.length || frequency, 7))));
  }

  function prWeekdayShort(weekday) {
    return prSentence(getWeekdayLabel(weekday));
  }

  function prDayLabel(day, index) {
    return String(day?.name || `Día ${String.fromCharCode(65 + index)}`);
  }

  // Letra del cuadrito del día: "Día A" → A; si el nombre no la tiene, la letra por orden.
  function prDayLetter(day, index) {
    const match = /^d[ií]a\s+([a-z0-9]{1,2})\b/i.exec(String(day?.name || '').trim());
    return (match ? match[1] : String.fromCharCode(65 + index)).toUpperCase();
  }

  function prCurrentProgram() {
    const program = getTrainingProgramById(programsUi.programId);
    // El editor de ejercicios (armador) trabaja sobre planningUi.draftProgram: se apunta al programa guardado.
    if (program && planningUi.draftProgram !== program) {
      planningUi.draftProgram = program;
    }
    return program;
  }

  // Lleva el programa a las asignaciones activas de sus alumnos (como al asignar): mismo id de
  // asignación, días de la semana, inicio y estado; días y ejercicios nuevos.
  function prSyncAssignments(program) {
    const activeIds = new Set(prAssignmentsFor(program.id).map((item) => item.assignment.id));
    if (!activeIds.size) {
      return;
    }
    const now = new Date().toISOString();
    state.trainingsV08.assignments = getTrainingAssignments().map((assignment) => {
      if (!activeIds.has(assignment.id)) {
        return assignment;
      }
      return dataApi.normalizeTrainingProgramAssignment({
        ...assignment,
        programName: program.name,
        objective: program.objective,
        durationWeeks: Number(program.durationWeeks || assignment.durationWeeks || 4),
        days: JSON.parse(JSON.stringify(program.days || [])),
        updatedAt: now
      }, { trainingsV08: { programs: getTrainingPrograms() } });
    });
  }

  // Guarda el programa (y sus asignaciones) en el teléfono; la nube sube sola (cloud-sync.js).
  function prSaveProgram(program) {
    ensureTrainingsV08State();
    program.updatedAt = new Date().toISOString();
    const normalized = dataApi.normalizeTrainingProgram(program);
    const programs = getTrainingPrograms();
    const index = programs.findIndex((item) => item.id === normalized.id);
    if (index >= 0) {
      programs[index] = normalized;
    } else {
      programs.unshift(normalized);
    }
    state.trainingsV08.programs = programs;
    planningUi.draftProgram = normalized;
    prSyncAssignments(normalized);
    persist();
    return normalized;
  }

  function prCreateProgram() {
    ensureTrainingsV08State();
    const now = new Date().toISOString();
    const program = dataApi.normalizeTrainingProgram({
      id: dataApi.createId('program'),
      name: 'Programa nuevo',
      objective: '',
      startDate: getTodayLocalDate(),
      durationWeeks: 9,
      weeklyFrequency: 3,
      assignedClientIds: [],
      days: ['A', 'B', 'C'].map((letter, index) => ({ id: dataApi.createId('program-day'), name: `Día ${letter}`, order: index + 1, exercises: [] })),
      createdAt: now,
      updatedAt: now
    });
    state.trainingsV08.programs = [program, ...getTrainingPrograms()];
    prOpenProgram(program.id, { render: false });
    persist();
  }

  function prOpenProgram(programId, { render = true } = {}) {
    if (!getTrainingProgramById(programId)) {
      return;
    }
    Object.assign(programsUi, { view: 'program', programId, dayIndex: 0, picked: [], pickSearch: '', pickZone: 'all', selecting: false, selected: [] });
    planningUi.currentDayIndex = 0;
    Object.assign(routineBuilder, { screen: 'day', activeDayIndex: 0, editingIndex: null, exerciseId: null, search: '' });
    prCurrentProgram();
    if (render) {
      renderProgramsScreen();
    }
    window.scrollTo(0, 0);
  }

  function prSetDay(index) {
    programsUi.dayIndex = index;
    planningUi.currentDayIndex = index;
    Object.assign(routineBuilder, { screen: 'day', activeDayIndex: index, editingIndex: null, exerciseId: null });
  }

  function renderProgramsScreen() {
    const root = els.trainingPlanningView;
    if (!root) {
      return;
    }
    if (programsUi.view !== 'list' && !prCurrentProgram()) {
      programsUi.view = 'list';
    }
    root.querySelectorAll('[data-pr-view]').forEach((element) => {
      element.hidden = element.getAttribute('data-pr-view') !== programsUi.view;
    });
    if (programsUi.view === 'program') {
      renderPrProgram();
    } else if (programsUi.view === 'pick') {
      renderPrPick();
    } else {
      renderPrList();
    }
  }

  // Al cambiar lo publicado o el estado: solo lo que muestra la publicación (no redibuja el
  // editor abierto ni los buscadores).
  function refreshProgramsPublishState() {
    if (trainingUi.activeTrainingView !== 'planning') {
      return;
    }
    if (programsUi.view === 'program') {
      renderPrFooter();
    } else if (programsUi.view === 'list') {
      renderPrCards();
    }
  }

  // ---- Pantalla 1: lista ----
  function renderPrList() {
    const root = els.trainingPlanningView;
    refreshPublishAll();
    const onGallery = programsUi.tab === 'gallery';
    root.querySelectorAll('[data-pr-tab]').forEach((tab) => {
      const active = tab.getAttribute('data-pr-tab') === programsUi.tab;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
    });
    root.querySelectorAll('[data-pr-pane]').forEach((pane) => {
      pane.hidden = (pane.getAttribute('data-pr-pane') === 'gallery') !== onGallery;
    });
    const count = root.querySelector('[data-pr-count]');
    if (count) {
      count.textContent = String(prActivePrograms().length);
    }
    const search = root.querySelector('[data-pr-search]');
    if (search && search.value !== programsUi.search) {
      search.value = programsUi.search;
    }
    renderPrCards();
  }

  function renderPrCards() {
    if (!els.prProgramList) {
      return;
    }
    const query = labelsApi.fold(programsUi.search);
    const active = prActivePrograms();
    const programs = active.filter((program) => !query || labelsApi.fold(program.name).includes(query));
    const archived = prArchivedPrograms();
    const selecting = programsUi.selecting;
    const selectStart = els.trainingPlanningView?.querySelector('[data-pr-select-start]');
    if (selectStart) {
      selectStart.hidden = selecting || !active.length;
    }
    const undo = programsUi.undoIds.length ? ' <button class="pr-link pr-undo" type="button" data-pr-undo>Deshacer</button>' : '';
    const notice = programsUi.notice ? `<div class="pr-notice" role="status" data-pr-notice><span>${escapeHtml(programsUi.notice)}</span>${undo}</div>` : '';
    if (selecting) {
      renderPrSelectCards(programs);
      return;
    }
    const emptyText = active.length
      ? 'Ningún programa con ese nombre.'
      : archived.length ? 'No hay programas activos. Los archivados están abajo.' : 'Todavía no hay programas. Toca "+ Nuevo" para crear el primero.';
    const archivedHtml = archived.length ? `
      <div class="pr-archived" data-pr-archived-box>
        <button class="pr-link pr-archived-toggle" type="button" data-pr-archived-toggle aria-expanded="${programsUi.showArchived}">${programsUi.showArchived ? 'Ocultar archivados' : 'Ver archivados'} (${archived.length})</button>
        ${programsUi.showArchived ? archived.map((program) => `
        <div class="pr-card pr-card--archived" data-pr-archived="${escapeHtml(program.id)}">
          <span class="pr-card-top"><strong class="pr-card-name">${escapeHtml(program.name || 'Programa')}</strong><span class="pr-tag">Archivado</span></span>
          <span class="pr-card-meta">${escapeHtml(program.objective || 'Sin objetivo')} · ${prPlural(Number(program.durationWeeks || 0), 'semana', 'semanas')}</span>
          <span class="pr-card-foot"><span class="pr-card-meta">Archivado ${escapeHtml(formatFichaDate(String(program.archivedAt).slice(0, 10)))}</span><button class="pr-chip" type="button" data-pr-unarchive="${escapeHtml(program.id)}">Desarchivar</button></span>
        </div>`).join('') : ''}
      </div>` : '';
    if (!programs.length) {
      els.prProgramList.innerHTML = `${notice}<p class="pr-empty">${emptyText}</p>${archivedHtml}`;
      return;
    }
    els.prProgramList.innerHTML = notice + programs.map((program) => {
      const info = prPublishInfo(program.id);
      const students = info.items.length;
      let tag = '';
      if (!students) {
        tag = '<span class="pr-tag">Plantilla</span>';
      } else if (info.known && info.pending) {
        tag = `<span class="pr-tag pr-tag--warn">${info.pending} sin publicar</span>`;
      } else if (info.known) {
        tag = '<span class="pr-tag pr-tag--ok">Publicado</span>';
      }
      const days = program.days || [];
      return `
        <button class="pr-card" type="button" data-pr-card="${escapeHtml(program.id)}">
          <span class="pr-card-top"><strong class="pr-card-name">${escapeHtml(program.name || 'Programa')}</strong>${tag}</span>
          <span class="pr-card-meta">${escapeHtml(program.objective || 'Sin objetivo')} · ${prPlural(Number(program.durationWeeks || 0), 'semana', 'semanas')}</span>
          <span class="pr-card-foot">
            <span class="pr-card-days" aria-label="${prPlural(days.length, 'día', 'días')}">${days.map((day, index) => `<span class="pr-daybox">${escapeHtml(prDayLetter(day, index))}</span>`).join('')}</span>
            <span class="pr-card-students${students ? '' : ' is-muted'}">${students ? prPlural(students, 'alumno', 'alumnos') : 'Sin alumnos'}</span>
          </span>
        </button>`;
    }).join('') + archivedHtml;
  }

  // ---- v0.9.48: archivar varios desde la lista ----
  // Solo se pueden marcar los programas sin alumnos (la misma regla de "Archivar programa").
  // Tocar la tarjeta marca o desmarca; no abre el programa.
  function renderPrSelectCards(programs) {
    const free = programs.filter((program) => !prAssignmentsFor(program.id).length);
    const selected = new Set(programsUi.selected);
    const count = programsUi.selected.length;
    const allPicked = free.length > 0 && free.every((program) => selected.has(program.id));
    const head = `
      <div class="pr-select-head">
        <button class="pr-link" type="button" data-pr-select-all ${free.length ? '' : 'disabled'}>${allPicked ? 'Quitar selección' : 'Seleccionar todos sin alumnos'}</button>
      </div>`;
    const cards = programs.map((program) => {
      const id = escapeHtml(program.id);
      const name = escapeHtml(program.name || 'Programa');
      const meta = `${escapeHtml(program.objective || 'Sin objetivo')} · ${prPlural(Number(program.durationWeeks || 0), 'semana', 'semanas')}`;
      const students = prAssignmentsFor(program.id).length;
      if (students) {
        return `
        <div class="pr-card pr-card--select is-locked" data-pr-locked="${id}" aria-disabled="true">
          <span class="pr-select-box is-empty" aria-hidden="true"></span>
          <span class="pr-select-body">
            <span class="pr-card-top"><strong class="pr-card-name">${name}</strong><span class="pr-tag">Tiene alumnos</span></span>
            <span class="pr-card-meta">${meta} · ${prPlural(students, 'alumno', 'alumnos')}</span>
          </span>
        </div>`;
      }
      const on = selected.has(program.id);
      return `
        <button class="pr-card pr-card--select${on ? ' is-picked' : ''}" type="button" data-pr-select="${id}" aria-pressed="${on}">
          <span class="pr-select-box" aria-hidden="true">${on ? '✓' : ''}</span>
          <span class="pr-select-body">
            <span class="pr-card-top"><strong class="pr-card-name">${name}</strong><span class="pr-tag">Sin alumnos</span></span>
            <span class="pr-card-meta">${meta}</span>
          </span>
        </button>`;
    }).join('');
    const empty = programs.length ? '' : '<p class="pr-empty">Ningún programa con ese nombre.</p>';
    els.prProgramList.innerHTML = `${head}${cards}${empty}
      <div class="pr-footer pr-select-bar" data-pr-select-bar>
        <button class="pr-archive-btn" type="button" data-pr-select-cancel>Cancelar</button>
        <button class="pr-cta" type="button" data-pr-select-archive ${count ? '' : 'disabled'}>Archivar ${count}</button>
      </div>`;
  }

  function prStartSelecting() {
    prClearListNotice();
    Object.assign(programsUi, { selecting: true, selected: [] });
    renderPrCards();
  }

  function prStopSelecting() {
    Object.assign(programsUi, { selecting: false, selected: [] });
    renderPrCards();
  }

  function prToggleSelected(programId) {
    const program = getTrainingProgramById(programId);
    if (!program || prIsArchived(program) || prAssignmentsFor(programId).length) {
      return;
    }
    programsUi.selected = programsUi.selected.includes(programId)
      ? programsUi.selected.filter((id) => id !== programId)
      : [...programsUi.selected, programId];
    renderPrCards();
  }

  // Todos los sin alumnos que se ven (respeta el buscador); si ya están todos, los quita.
  function prSelectAllFree() {
    const query = labelsApi.fold(programsUi.search);
    const free = prActivePrograms()
      .filter((program) => !query || labelsApi.fold(program.name).includes(query))
      .filter((program) => !prAssignmentsFor(program.id).length)
      .map((program) => program.id);
    const allPicked = free.length > 0 && free.every((id) => programsUi.selected.includes(id));
    programsUi.selected = allPicked
      ? programsUi.selected.filter((id) => !free.includes(id))
      : [...new Set([...programsUi.selected, ...free])];
    renderPrCards();
  }

  // El mismo archivado de "Archivar programa": archivedAt + prSaveProgram, uno por uno.
  function prArchiveSelected() {
    const at = new Date().toISOString();
    const done = [];
    programsUi.selected.forEach((programId) => {
      const program = getTrainingProgramById(programId);
      if (!program || prIsArchived(program) || prAssignmentsFor(programId).length) {
        return;
      }
      program.archivedAt = at;
      prSaveProgram(program);
      done.push(programId);
    });
    planningUi.draftProgram = null;
    Object.assign(programsUi, { selecting: false, selected: [] });
    if (done.length) {
      prSetListNotice(done.length === 1 ? '1 programa archivado' : `${done.length} programas archivados`, done);
    }
    renderPrCards();
    window.scrollTo(0, 0);
  }

  // "Deshacer": desarchiva todos los del último archivado en grupo (el mismo desarchivado de siempre).
  function prUndoArchive() {
    const ids = programsUi.undoIds.slice();
    prClearListNotice();
    let back = 0;
    ids.forEach((programId) => {
      const program = getTrainingProgramById(programId);
      if (!program || !prIsArchived(program)) {
        return;
      }
      delete program.archivedAt;
      prSaveProgram(program);
      back += 1;
    });
    planningUi.draftProgram = null;
    if (back) {
      programsUi.notice = back === 1 ? '1 programa volvió a la lista.' : `${back} programas volvieron a la lista.`;
    }
    renderPrCards();
  }

  // Aviso con "Deshacer": dura hasta el siguiente toque o unos 10 segundos.
  let prNoticeTimer = null;
  const PR_UNDO_MS = 10000;
  function prSetListNotice(text, undoIds) {
    clearTimeout(prNoticeTimer);
    programsUi.notice = text;
    programsUi.undoIds = undoIds || [];
    if (programsUi.undoIds.length) {
      prNoticeTimer = setTimeout(() => {
        prClearListNotice();
        document.querySelector('#prProgramList [data-pr-notice]')?.remove();
      }, PR_UNDO_MS);
    }
  }

  function prClearListNotice() {
    clearTimeout(prNoticeTimer);
    prNoticeTimer = null;
    programsUi.notice = '';
    programsUi.undoIds = [];
  }

  // ---- Pantalla 2: programa abierto ----
  function renderPrProgram() {
    const program = prCurrentProgram();
    if (!program || !els.prProgramRoot) {
      return;
    }
    const days = program.days || [];
    if (programsUi.dayIndex >= days.length) {
      prSetDay(Math.max(0, days.length - 1));
    }
    planningUi.currentDayIndex = programsUi.dayIndex;
    routineBuilder.activeDayIndex = programsUi.dayIndex;
    const weekdays = prWeekdays(program);
    const assigned = prAssignmentsFor(program.id);
    const shown = assigned.slice(0, 5);
    els.prProgramRoot.innerHTML = `
      <div class="pr-program" data-pr-program="${escapeHtml(program.id)}">
        <button class="pr-back" type="button" data-pr-back>‹ Programas</button>
        <h2 class="pr-name"><button class="pr-name-btn" type="button" data-pr-edit-info aria-label="Editar nombre y datos del programa">${escapeHtml(program.name || 'Programa')}</button></h2>
        <div class="pr-chips">
          <button class="pr-chip" type="button" data-pr-edit-info>${escapeHtml(program.objective || '+ Objetivo')}</button>
          <button class="pr-chip" type="button" data-pr-edit-info>${prPlural(Number(program.durationWeeks || 0), 'semana', 'semanas')}</button>
          <button class="pr-chip" type="button" data-pr-edit-info>${escapeHtml(weekdays.map(prWeekdayShort).join(' · ') || 'Días de la semana')}</button>
        </div>
        <div class="pr-students">
          <span class="pr-avatars" aria-hidden="true">${shown.map((item) => `<span class="pr-avatar" title="${escapeHtml(getClientDisplayName(item.client))}">${escapeHtml(getInitials(getClientDisplayName(item.client)))}</span>`).join('')}${assigned.length > shown.length ? `<span class="pr-avatar pr-avatar--more">+${assigned.length - shown.length}</span>` : ''}</span>
          <span class="pr-students-count${assigned.length ? '' : ' is-muted'}">${assigned.length ? prPlural(assigned.length, 'alumno', 'alumnos') : 'Sin alumnos'}</span>
          <button class="pr-link" type="button" data-pr-assign>Asignar</button>
        </div>
        <div class="pr-days" role="tablist" aria-label="Días del programa">
          ${days.map((day, index) => `
            <button class="pr-day${index === programsUi.dayIndex ? ' is-active' : ''}" type="button" role="tab" aria-selected="${index === programsUi.dayIndex}" data-pr-day="${index}">
              <strong>${escapeHtml(prDayLabel(day, index).toUpperCase())}</strong>
              <small>${weekdays[index] ? `${escapeHtml(prWeekdayShort(weekdays[index]))} · ` : ''}${prPlural((day.exercises || []).length, 'ejercicio', 'ejercicios')}</small>
            </button>`).join('')}
        </div>
      </div>`;
    renderRoutineBuilder();
    renderPrFooter();
  }

  // Ejercicios del día (dentro de #routineBuilderRoot: así Editar, ↑, ↓ y Eliminar usan las
  // acciones del armador de siempre).
  function renderPrDayExercises() {
    const program = prCurrentProgram();
    const day = program?.days?.[programsUi.dayIndex];
    if (!day || !els.routineBuilderRoot) {
      if (els.routineBuilderRoot) {
        els.routineBuilderRoot.innerHTML = '<p class="pr-empty">Este programa no tiene días.</p>';
      }
      return;
    }
    const items = Array.isArray(day.exercises) ? day.exercises : [];
    // v0.9.44: el día en tramos (blocks-core.js): ejercicios sueltos y superseries. ↑ y ↓ de un
    // ejercicio suelto o de un bloque mueven el tramo entero (nunca mete uno suelto en un bloque).
    const parts = blocksApi ? blocksApi.segments(day) : items.map((exercise, index) => ({ kind: 'single', exercise, index }));
    const exerciseRow = (exercise, index, { label = '', tools = '' } = {}) => {
      const libraryItem = prLibraryItem(exercise);
      const zones = prZones(libraryItem, exercise.exerciseName);
      const rir = formatProgramExerciseRir(exercise) ? ` · ${formatProgramExerciseRir(exercise)}` : '';
      const name = exercise.exerciseName || 'Ejercicio';
      const timed = isTimedExercise(exercise);
      return `
          <div class="pr-ex${label ? ' pr-ex--member' : ''}" data-pr-exercise="${escapeHtml(exercise.id || '')}">
            <button class="pr-ex-main" type="button" data-routine-action="edit-exercise" data-exercise-index="${index}" aria-label="Editar ${escapeHtml(name)}">
              ${label ? `<span class="pr-member-label" data-pr-member-label>${escapeHtml(label)}</span>` : ''}
              ${prFigure(zones)}
              <span class="pr-ex-text">
                <strong>${escapeHtml(name)}</strong>
                <span class="pr-ex-plan" data-pr-ex-plan>${label ? '' : `${Number(exercise.sets || exercise.plannedSets || 0)} × `}${escapeHtml(formatPlanningReps(exercise))}${rir}</span>
                <span class="pr-ex-tags">${timed ? '<span class="pr-time-tag" data-pr-time-tag>TIEMPO</span>' : ''}<span class="pr-zone">${escapeHtml(prZoneLabel(libraryItem, zones))}</span><span class="pr-video${prVideoUrl(libraryItem) ? ' has-video' : ''}">${prVideoUrl(libraryItem) ? '▶ video' : 'sin video'}</span></span>
              </span>
            </button>
            <div class="pr-ex-tools">${tools}</div>
          </div>`;
    };
    const moveTools = (segment, count) => `
              <button class="pr-tool" type="button" data-pr-move="-1" data-pr-segment="${segment}" aria-label="Subir" ${segment === 0 ? 'disabled' : ''}>↑</button>
              <button class="pr-tool" type="button" data-pr-move="1" data-pr-segment="${segment}" aria-label="Bajar" ${segment === count - 1 ? 'disabled' : ''}>↓</button>`;
    const html = parts.map((part, segment) => {
      // v0.9.45: circuito (borde verde, "CIRCUITO · AMRAP 12 MIN"); ↑ y ↓ lo mueven entero.
      if (part.kind === 'circuit' && circuitsApi) {
        const block = part.block;
        const detail = circuitsApi.formatDetail(block);
        const stations = (block.stations || []).map((station) => `<li>${escapeHtml(circuitsApi.formatStation(station))}</li>`).join('');
        return `
          <div class="pr-block pr-circuit" data-pr-circuit="${escapeHtml(block.id)}">
            <div class="pr-block-head">
              <button class="pr-block-title pr-circuit-title" type="button" data-pr-circuit-edit="${escapeHtml(block.id)}" aria-label="Cambiar el circuito">${escapeHtml(circuitsApi.formatTitle(block))}</button>
              <div class="pr-ex-tools">${moveTools(segment, parts.length)}</div>
            </div>
            ${block.name ? `<p class="pr-circuit-name">${escapeHtml(block.name)}</p>` : ''}
            ${detail ? `<p class="pr-circuit-detail">${escapeHtml(detail)}</p>` : ''}
            ${stations ? `<ol class="pr-stations" data-pr-stations>${stations}</ol>` : '<p class="pr-empty">Sin estaciones.</p>'}
          </div>`;
      }
      if (part.kind === 'single') {
        const name = part.exercise.exerciseName || 'Ejercicio';
        return exerciseRow(part.exercise, part.index, {
          tools: `${moveTools(segment, parts.length)}
              <button class="pr-tool pr-tool--danger" type="button" data-routine-action="delete-exercise" data-exercise-index="${part.index}" aria-label="Eliminar ${escapeHtml(name)}">✕</button>`
        });
      }
      const { block, letter } = part;
      const title = `SUPERSERIE ${letter} · ${prPlural(block.rounds, 'VUELTA', 'VUELTAS')} · descanso ${block.restSeconds} s al final`;
      return `
          <div class="pr-block" data-pr-block="${escapeHtml(block.id)}">
            <div class="pr-block-head">
              <button class="pr-block-title" type="button" data-pr-block-edit="${escapeHtml(block.id)}" aria-label="Cambiar vueltas y descanso de la superserie ${escapeHtml(letter)}">${escapeHtml(title)}</button>
              <div class="pr-ex-tools">${moveTools(segment, parts.length)}</div>
            </div>
            ${part.items.map((item) => {
              const name = item.exercise.exerciseName || 'Ejercicio';
              return exerciseRow(item.exercise, item.index, {
                label: `${letter}${item.position}`,
                tools: `
              <button class="pr-tool" type="button" data-pr-member-move="-1" data-pr-member="${escapeHtml(item.exercise.id)}" aria-label="Subir dentro de la superserie" ${item.position === 1 ? 'disabled' : ''}>↑</button>
              <button class="pr-tool" type="button" data-pr-member-move="1" data-pr-member="${escapeHtml(item.exercise.id)}" aria-label="Bajar dentro de la superserie" ${item.position === part.items.length ? 'disabled' : ''}>↓</button>
              <button class="pr-tool pr-tool--text" type="button" data-pr-block-out="${escapeHtml(item.exercise.id)}" aria-label="Sacar ${escapeHtml(name)} de la superserie">Sacar</button>
              <button class="pr-tool pr-tool--danger" type="button" data-routine-action="delete-exercise" data-exercise-index="${item.index}" aria-label="Eliminar ${escapeHtml(name)}">✕</button>`
              });
            }).join('')}
          </div>`;
    }).join('');
    els.routineBuilderRoot.innerHTML = `
      <div class="pr-exercises">
        ${parts.length ? html : '<p class="pr-empty">Este día no tiene ejercicios todavía.</p>'}
        <button class="pr-add" type="button" data-pr-add>+ Agregar al día</button>
      </div>`;
  }

  // v0.9.44: "+ Agregar al día": Ejercicio / Superserie / Circuito (v0.9.45).
  function prOpenAddSheet() {
    const overlay = prOpenModal('prAddSheet', `
      <h3 class="pr-sheet-title">Agregar al día</h3>
      <div class="pr-add-options" role="group" aria-label="Qué agregar">
        <button class="pr-add-option" type="button" data-pr-add-kind="exercise"><strong>Ejercicio</strong><span>Uno de la galería, con sus series</span></button>
        <button class="pr-add-option" type="button" data-pr-add-kind="superset"><strong>Superserie</strong><span>2 a 4 ejercicios seguidos, sin descanso entre ellos</span></button>
        <button class="pr-add-option" type="button" data-pr-add-kind="circuit" ${circuitsApi ? '' : 'disabled aria-disabled="true"'}><strong>Circuito</strong><span>Vueltas, EMOM, AMRAP, Tabata o Por tiempo, con sus estaciones</span></button>
      </div>
      <button class="pr-link" type="button" data-pr-sheet-close>Cancelar</button>`);
    overlay.addEventListener('click', (event) => {
      const kind = event.target.closest('[data-pr-add-kind]')?.getAttribute('data-pr-add-kind');
      if (event.target === overlay || event.target.closest('[data-pr-sheet-close]')) {
        prCloseModal('prAddSheet');
        return;
      }
      if (kind === 'circuit' && circuitsApi) {
        prCloseModal('prAddSheet');
        prOpenCircuitSheet();
        return;
      }
      if (kind === 'exercise' || kind === 'superset') {
        prCloseModal('prAddSheet');
        Object.assign(programsUi, { view: 'pick', pickMode: kind, picked: [], pickSearch: '', pickZone: 'all' });
        renderProgramsScreen();
        window.scrollTo(0, 0);
      }
    });
  }

  // v0.9.45: crear o cambiar un circuito: formato y sus datos, nombre y estaciones (de la galería o
  // texto libre como "200 m remo", con cantidad en reps, segundos o metros).
  const PR_CIRCUIT_FIELDS = {
    rounds: [['rounds', 'Vueltas', 1], ['restSeconds', 'Descanso entre vueltas (s)', 5]],
    emom: [['minutes', 'Minutos', 1]],
    amrap: [['minutes', 'Minutos', 1]],
    tabata: [['rounds', 'Rondas', 1], ['workSeconds', 'Trabajo (s)', 5], ['pauseSeconds', 'Pausa (s)', 5]],
    fortime: [['rounds', 'Vueltas', 1], ['capMinutes', 'Tope (min, opcional)', 1]]
  };

  function prOpenCircuitSheet(blockId = '') {
    const program = prCurrentProgram();
    const day = program?.days?.[programsUi.dayIndex];
    if (!day || !circuitsApi || !blocksApi) {
      return;
    }
    const existing = blockId ? blocksApi.findCircuit(day, blockId) : null;
    const draft = existing
      ? JSON.parse(JSON.stringify(existing))
      : circuitsApi.createCircuit({ id: dataApi.createId('program-circuit'), format: 'amrap' });
    if (!draft.stations.length) {
      draft.stations = [{ id: dataApi.createId('station'), name: '', unit: 'reps' }];
    }
    const library = (state.exerciseLibrary || []).filter((item) => item && item.active !== false && item.name);
    const fold = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    let error = '';
    const overlay = prOpenModal('prCircuitSheet', '');
    const card = overlay.querySelector('.pr-sheet');
    card.classList.add('pr-circuit-sheet');
    // Lee lo escrito antes de redibujar (cambio de formato, + estación, quitar…).
    const collect = () => {
      card.querySelectorAll('[data-pr-c-field]').forEach((input) => {
        draft[input.getAttribute('data-pr-c-field')] = input.value === '' ? null : Number(input.value);
      });
      const name = card.querySelector('[data-pr-c-name]');
      if (name) {
        draft.name = name.value;
      }
      card.querySelectorAll('[data-pr-c-station]').forEach((row) => {
        const station = draft.stations[Number(row.getAttribute('data-pr-c-station'))];
        if (!station) return;
        station.name = row.querySelector('[data-pr-c-st="name"]').value;
        const quantity = row.querySelector('[data-pr-c-st="quantity"]').value;
        station.quantity = quantity === '' ? null : Number(quantity);
        station.unit = row.querySelector('[data-pr-c-st="unit"]').value;
      });
    };
    const draw = () => {
      const fields = PR_CIRCUIT_FIELDS[draft.format].map(([field, label, step]) => `
        <label class="pr-sheet-field">${label}<input type="number" min="0" step="${step}" inputmode="numeric" data-pr-c-field="${field}" value="${draft[field] ?? ''}"></label>`).join('');
      const stations = draft.stations.map((station, index) => `
        <div class="pr-c-station" data-pr-c-station="${index}">
          <span class="pr-c-num">${index + 1}</span>
          <input class="pr-c-st-name" type="text" list="prCircuitLibrary" maxlength="120" data-pr-c-st="name" value="${escapeHtml(station.name || '')}" placeholder="De la galería o texto libre" aria-label="Estación ${index + 1}">
          <input class="pr-c-st-qty" type="number" min="1" inputmode="numeric" data-pr-c-st="quantity" value="${station.quantity ?? ''}" placeholder="Cant." aria-label="Cantidad de la estación ${index + 1}">
          <select class="pr-c-st-unit" data-pr-c-st="unit" aria-label="Unidad de la estación ${index + 1}">
            ${[['reps', 'reps'], ['seconds', 'seg'], ['meters', 'm'], ['', '—']].map(([value, label]) => `<option value="${value}"${(station.unit || '') === value ? ' selected' : ''}>${label}</option>`).join('')}
          </select>
          <button class="pr-tool pr-tool--danger" type="button" data-pr-c-st-remove="${index}" aria-label="Quitar la estación ${index + 1}" ${draft.stations.length < 2 ? 'disabled' : ''}>✕</button>
        </div>`).join('');
      card.innerHTML = `
        <h3 class="pr-sheet-title">${existing ? 'Cambiar circuito' : 'Nuevo circuito'}</h3>
        <div class="pr-c-formats" role="group" aria-label="Formato">
          ${circuitsApi.FORMATS.map((format) => `<button class="pr-c-format${draft.format === format ? ' is-active' : ''}" type="button" data-pr-c-format="${format}" aria-pressed="${draft.format === format}">${escapeHtml(circuitsApi.FORMAT_NAMES[format])}</button>`).join('')}
        </div>
        <div class="pr-c-fields">${fields}</div>
        <label class="pr-sheet-field">Nombre (opcional)<input type="text" maxlength="120" data-pr-c-name value="${escapeHtml(draft.name || '')}" placeholder="Por ejemplo: Final de piernas"></label>
        <p class="pr-c-label">Estaciones</p>
        <datalist id="prCircuitLibrary">${library.map((item) => `<option value="${escapeHtml(item.name)}"></option>`).join('')}</datalist>
        <div class="pr-c-stations">${stations}</div>
        <button class="pr-link" type="button" data-pr-c-station-add ${draft.stations.length >= circuitsApi.STATIONS_MAX ? 'disabled' : ''}>+ Estación</button>
        <p class="pr-c-preview" data-pr-c-preview>${escapeHtml(circuitsApi.formatTitle(circuitsApi.normalizeCircuit({ ...draft, type: 'circuit' }) || draft))}</p>
        <p class="pr-c-error${error ? '' : ' hidden'}" role="alert" data-pr-c-error>${escapeHtml(error)}</p>
        <div class="pr-sheet-actions">
          ${existing ? '<button class="pr-link pr-link--danger" type="button" data-pr-c-delete>Eliminar circuito</button>' : ''}
          <button class="pr-link" type="button" data-pr-sheet-close>Cancelar</button>
          <button class="pr-cta" type="button" data-pr-c-save>${existing ? 'Guardar' : 'Agregar circuito'}</button>
        </div>`;
    };
    draw();
    overlay.addEventListener('click', (event) => {
      const target = event.target;
      if (target === overlay || target.closest('[data-pr-sheet-close]')) {
        prCloseModal('prCircuitSheet');
        return;
      }
      const format = target.closest('[data-pr-c-format]')?.getAttribute('data-pr-c-format');
      if (format) {
        collect();
        // Los datos que no son del formato nuevo se dejan; el formato nuevo toma sus valores por defecto.
        PR_CIRCUIT_FIELDS[format].forEach(([field]) => {
          if (draft[field] === null || draft[field] === undefined || format !== draft.format) {
            draft[field] = circuitsApi.DEFAULTS[format][field] ?? null;
          }
        });
        draft.format = format;
        error = '';
        draw();
        return;
      }
      if (target.closest('[data-pr-c-station-add]')) {
        collect();
        draft.stations.push({ id: dataApi.createId('station'), name: '', unit: 'reps' });
        draw();
        card.querySelector(`[data-pr-c-station="${draft.stations.length - 1}"] [data-pr-c-st="name"]`)?.focus();
        return;
      }
      const remove = target.closest('[data-pr-c-st-remove]');
      if (remove) {
        collect();
        draft.stations.splice(Number(remove.getAttribute('data-pr-c-st-remove')), 1);
        draw();
        return;
      }
      if (target.closest('[data-pr-c-delete]')) {
        prCloseModal('prCircuitSheet');
        prReplaceDay(blocksApi.removeCircuit(day, draft.id));
        return;
      }
      if (target.closest('[data-pr-c-save]')) {
        collect();
        // Una estación con el nombre de un ejercicio de la galería queda enlazada a él (video).
        draft.stations.forEach((station) => {
          const match = library.find((item) => fold(item.name) === fold(station.name));
          if (match) {
            station.libraryExerciseId = match.id;
            station.name = match.name;
          } else {
            delete station.libraryExerciseId;
          }
        });
        const circuit = circuitsApi.normalizeCircuit({ ...draft, type: 'circuit' });
        if (!circuit || !circuit.stations.length) {
          error = 'Agrega al menos una estación con nombre.';
          draw();
          return;
        }
        prCloseModal('prCircuitSheet');
        prReplaceDay(existing ? blocksApi.replaceCircuit(day, circuit) : blocksApi.addCircuit(day, circuit));
      }
    });
    overlay.addEventListener('input', (event) => {
      if (event.target.matches('[data-pr-c-field]')) {
        collect();
        const preview = card.querySelector('[data-pr-c-preview]');
        const circuit = circuitsApi.normalizeCircuit({ ...draft, type: 'circuit' });
        if (preview && circuit) {
          preview.textContent = circuitsApi.formatTitle(circuit);
        }
      }
    });
  }

  // Vueltas y descanso al final de una superserie.
  function prOpenBlockSheet(blockId) {
    const program = prCurrentProgram();
    const day = program?.days?.[programsUi.dayIndex];
    const block = blocksApi?.findBlock(day, blockId);
    if (!block) {
      return;
    }
    const letter = blocksApi.blockLetters(day)[block.id] || '';
    const overlay = prOpenModal('prBlockSheet', `
      <h3 class="pr-sheet-title">Superserie ${escapeHtml(letter)}</h3>
      <label class="pr-sheet-field">Vueltas<input type="number" min="1" max="10" step="1" inputmode="numeric" data-pr-block-field="rounds" value="${block.rounds}"></label>
      <label class="pr-sheet-field">Descanso al final (s)<input type="number" min="0" max="900" step="5" inputmode="numeric" data-pr-block-field="restSeconds" value="${block.restSeconds}"></label>
      <p class="meta">Las series de cada ejercicio del bloque son las vueltas.</p>
      <div class="pr-sheet-actions">
        <button class="pr-link" type="button" data-pr-sheet-close>Cancelar</button>
        <button class="pr-cta" type="button" data-pr-block-save>Guardar</button>
      </div>`);
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay || event.target.closest('[data-pr-sheet-close]')) {
        prCloseModal('prBlockSheet');
        return;
      }
      if (event.target.closest('[data-pr-block-save]')) {
        const value = (field) => overlay.querySelector(`[data-pr-block-field="${field}"]`)?.value;
        const rounds = Math.min(10, Math.max(1, Math.round(Number(value('rounds'))) || block.rounds));
        const restSeconds = Math.min(900, Math.max(0, Math.round(Number(value('restSeconds'))) || 0));
        prCloseModal('prBlockSheet');
        prReplaceDay(blocksApi.updateBlock(day, block.id, { rounds, restSeconds }));
      }
    });
  }

  // Reemplaza el día abierto (resultado de blocks-core) y guarda.
  function prReplaceDay(nextDay) {
    const program = prCurrentProgram();
    if (!program || !nextDay) {
      return;
    }
    program.days[programsUi.dayIndex] = nextDay;
    prSaveProgram(program);
    renderPrProgram();
  }

  function renderPrFooter() {
    const footer = els.prProgramFooter;
    const program = prCurrentProgram();
    if (!footer || !program) {
      return;
    }
    // Mientras se edita un ejercicio el pie se oculta (el editor tiene su botón Guardar).
    footer.hidden = routineBuilder.screen !== 'day';
    const info = prPublishInfo(program.id);
    const total = info.items.length;
    let status;
    let label = `Publicar a ${prPlural(total, 'alumno', 'alumnos')}`;
    let enabled = false;
    if (!total) {
      status = 'Asigna alumnos para publicar.';
      label = 'Publicar';
    } else if (!window.VALHALLA.publish) {
      status = 'Para publicar, inicia sesión con conexión.';
    } else if (info.busy) {
      status = 'Publicando…';
    } else if (!info.known) {
      status = 'Para publicar, inicia sesión con conexión.';
    } else if (info.pending) {
      status = prPlural(info.pending, 'cambio sin publicar', 'cambios sin publicar');
      enabled = true;
    } else {
      status = 'Los alumnos ven la última versión.';
      label = 'Todo publicado';
    }
    footer.innerHTML = `
      <span class="pr-footer-status${info.pending && enabled ? ' is-warn' : ''}">${escapeHtml(status)}</span>
      <button class="pr-cta" type="button" data-pr-publish ${enabled ? '' : 'disabled'}>${escapeHtml(label)}</button>`;
    renderPrArchive(program, total);
  }

  // "Archivar": solo sin alumnos asignados; si tiene, se explica que primero se quiten.
  function renderPrArchive(program, studentCount) {
    const box = document.getElementById('prProgramArchive');
    if (!box) {
      return;
    }
    box.hidden = routineBuilder.screen !== 'day';
    box.innerHTML = studentCount
      ? `<button class="pr-archive-btn" type="button" data-pr-archive disabled>Archivar programa</button>
         <p class="pr-archive-note" data-pr-archive-note>Para archivarlo, primero quita a ${studentCount === 1 ? 'su alumno' : `sus ${studentCount} alumnos`} con "Asignar". Archivar lo esconde de la lista sin borrarlo.</p>`
      : `<button class="pr-archive-btn" type="button" data-pr-archive>Archivar programa</button>
         <p class="pr-archive-note">Lo esconde de la lista sin borrarlo. Puedes desarchivarlo desde "Ver archivados".</p>`;
  }

  function prArchiveProgram() {
    const program = prCurrentProgram();
    if (!program) {
      return;
    }
    if (prAssignmentsFor(program.id).length) {
      renderPrFooter();
      return;
    }
    program.archivedAt = new Date().toISOString();
    prSaveProgram(program);
    Object.assign(programsUi, { view: 'list', programId: '', notice: `"${program.name || 'Programa'}" quedó archivado. Lo encuentras en "Ver archivados".` });
    Object.assign(routineBuilder, { screen: 'day', editingIndex: null, exerciseId: null });
    planningUi.draftProgram = null;
    renderProgramsScreen();
    window.scrollTo(0, 0);
  }

  function prUnarchiveProgram(programId) {
    const program = getTrainingProgramById(programId);
    if (!program || !prIsArchived(program)) {
      return;
    }
    delete program.archivedAt;
    prSaveProgram(program);
    planningUi.draftProgram = null;
    programsUi.notice = `"${program.name || 'Programa'}" volvió a la lista.`;
    renderPrList();
  }

  function prCloseModal(id) {
    document.getElementById(id)?.remove();
  }

  function prOpenModal(id, html) {
    prCloseModal(id);
    const overlay = document.createElement('div');
    overlay.id = id;
    overlay.className = 'sync-modal pr-modal';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = `<div class="sync-modal-card card pr-sheet">${html}</div>`;
    document.body.appendChild(overlay);
    return overlay;
  }

  // Chips del programa: los mismos campos del paso 2 del asistente anterior (nombre, objetivo,
  // duración, frecuencia, fecha de inicio) y los días de la semana del paso Revisar.
  function prOpenInfoSheet() {
    const program = prCurrentProgram();
    if (!program) {
      return;
    }
    const draft = {
      objective: program.objective || '',
      weeks: Number(program.durationWeeks || 4),
      frequency: Math.max(1, Number(program.weeklyFrequency || (program.days || []).length || 3)),
      weekdays: prWeekdays(program)
    };
    const presets = [4, 6, 8];
    const modal = prOpenModal('prInfoModal', `
      <h2>Datos del programa</h2>
      <div class="planning-field-block"><label for="prInfoName">NOMBRE</label><input id="prInfoName" type="text" value="${escapeHtml(program.name || '')}" placeholder="Ej: Hipertrofia inicial"></div>
      <div class="planning-field-block"><label>OBJETIVO</label><div class="planning-chip-grid" data-pr-group="objective">${PR_OBJECTIVES.map((item) => `<button class="planning-option-btn" type="button" data-pr-objective="${escapeHtml(item)}">${escapeHtml(item)}</button>`).join('')}</div></div>
      <div class="planning-field-block"><label>DURACIÓN</label><div class="planning-chip-grid">${presets.map((weeks) => `<button class="planning-duration-btn" type="button" data-pr-weeks="${weeks}">${weeks} semanas</button>`).join('')}<button class="planning-duration-btn" type="button" data-pr-weeks="custom">Otra</button></div>
        <input id="prInfoWeeks" type="number" min="1" placeholder="Otra duración"></div>
      <div class="planning-field-block"><label>FRECUENCIA</label><div class="planning-chip-grid">${[2, 3, 4, 5].map((days) => `<button class="planning-frequency-btn" type="button" data-pr-frequency="${days}">${days} días</button>`).join('')}</div></div>
      <div class="planning-field-block"><label>DÍAS DE LA SEMANA</label><div class="planning-chip-grid">${getPlanningWeeklyDayOptions().map((option) => `<button class="planning-option-btn" type="button" data-pr-weekday="${option.value}">${option.label}</button>`).join('')}</div><div class="meta" data-pr-weekday-hint></div></div>
      <div class="planning-field-block"><label for="prInfoStart">FECHA DE INICIO</label><input id="prInfoStart" type="date" value="${escapeHtml(program.startDate || '')}"></div>
      <p class="notice bad hidden" data-pr-info-message role="alert"></p>
      <div class="inline-actions"><button class="secondary" type="button" data-pr-info-cancel>Cancelar</button><button class="primary" type="button" data-pr-info-save>Guardar</button></div>`);
    const weeksInput = modal.querySelector('#prInfoWeeks');
    const paint = () => {
      modal.querySelectorAll('[data-pr-objective]').forEach((button) => button.classList.toggle('active', button.getAttribute('data-pr-objective') === draft.objective));
      const preset = presets.includes(draft.weeks);
      modal.querySelectorAll('[data-pr-weeks]').forEach((button) => {
        const value = button.getAttribute('data-pr-weeks');
        button.classList.toggle('active', preset ? value === String(draft.weeks) : value === 'custom');
      });
      weeksInput.classList.toggle('hidden', preset);
      if (!preset && document.activeElement !== weeksInput) {
        weeksInput.value = String(draft.weeks || '');
      }
      modal.querySelectorAll('[data-pr-frequency]').forEach((button) => button.classList.toggle('active', button.getAttribute('data-pr-frequency') === String(draft.frequency)));
      modal.querySelectorAll('[data-pr-weekday]').forEach((button) => button.classList.toggle('active', draft.weekdays.includes(Number(button.getAttribute('data-pr-weekday')))));
      modal.querySelector('[data-pr-weekday-hint]').textContent = `Elegidos ${draft.weekdays.length} de ${draft.frequency}.`;
    };
    paint();
    const close = () => prCloseModal('prInfoModal');
    modal.addEventListener('click', (event) => {
      const target = event.target;
      if (target.closest('[data-pr-info-cancel]')) {
        close();
        return;
      }
      const objective = target.closest('[data-pr-objective]')?.getAttribute('data-pr-objective');
      if (objective) {
        draft.objective = objective;
      }
      const weeks = target.closest('[data-pr-weeks]')?.getAttribute('data-pr-weeks');
      if (weeks) {
        draft.weeks = weeks === 'custom' ? (presets.includes(draft.weeks) ? 0 : draft.weeks) : Number(weeks);
        if (weeks === 'custom') {
          weeksInput.classList.remove('hidden');
          weeksInput.focus();
        }
      }
      const frequency = target.closest('[data-pr-frequency]')?.getAttribute('data-pr-frequency');
      if (frequency) {
        draft.frequency = Number(frequency);
        draft.weekdays = draft.weekdays.slice(0, draft.frequency);
      }
      const weekday = Number(target.closest('[data-pr-weekday]')?.getAttribute('data-pr-weekday') || 0);
      if (weekday) {
        if (draft.weekdays.includes(weekday)) {
          draft.weekdays = draft.weekdays.filter((item) => item !== weekday);
        } else if (draft.weekdays.length < draft.frequency) {
          draft.weekdays = [...draft.weekdays, weekday].sort((a, b) => a - b);
        }
      }
      if (target.closest('[data-pr-info-save]')) {
        const message = modal.querySelector('[data-pr-info-message]');
        const name = String(modal.querySelector('#prInfoName').value || '').trim();
        const error = !name ? 'El programa necesita un nombre.'
          : !(draft.weeks >= 1) ? 'La duración debe ser de al menos 1 semana.'
            : draft.weekdays.length !== draft.frequency ? `Elige ${prPlural(draft.frequency, 'día', 'días')} de la semana.` : '';
        if (error) {
          message.textContent = error;
          message.classList.remove('hidden');
          return;
        }
        prApplyInfo(program, { ...draft, name, startDate: String(modal.querySelector('#prInfoStart').value || '') });
        close();
        return;
      }
      paint();
    });
    weeksInput.addEventListener('input', () => {
      draft.weeks = Math.max(0, Math.floor(Number(weeksInput.value || 0)));
    });
    modal.querySelector('#prInfoName').focus();
  }

  // Igual que el paso 2 anterior: la frecuencia agrega días vacíos y solo quita días vacíos del final.
  function prApplyInfo(program, info) {
    program.name = info.name;
    program.objective = info.objective;
    program.durationWeeks = info.weeks;
    program.weeklyFrequency = info.frequency;
    program.startDate = info.startDate || program.startDate || getTodayLocalDate();
    const expected = Math.max(1, Math.min(info.frequency, 7));
    program.days = Array.isArray(program.days) ? program.days : [];
    while (program.days.length < expected) {
      const index = program.days.length;
      program.days.push({ id: dataApi.createId('program-day'), name: `Día ${String.fromCharCode(65 + index)}`, order: index + 1, exercises: [] });
    }
    while (program.days.length > expected && !(program.days[program.days.length - 1].exercises || []).length) {
      program.days.pop();
    }
    // Días de la semana: en las asignaciones de sus alumnos (campo weeklyDays de siempre); sin
    // alumnos quedan en esta pantalla para cuando se asigne.
    const activeIds = new Set(prAssignmentsFor(program.id).map((item) => item.assignment.id));
    if (activeIds.size) {
      state.trainingsV08.assignments = getTrainingAssignments().map((assignment) => (activeIds.has(assignment.id)
        ? { ...assignment, weeklyDays: info.weekdays.slice(), weeklyFrequency: info.weekdays.length }
        : assignment));
    } else {
      programsUi.weekdays[program.id] = info.weekdays.slice();
    }
    prSaveProgram(program);
  }

  // "Asignar": casillas con los mismos alumnos que elegía el paso 1 (alumnos activos).
  function prOpenAssignSheet() {
    const program = prCurrentProgram();
    if (!program) {
      return;
    }
    const current = new Set(prAssignmentsFor(program.id).map((item) => item.client.id));
    const clients = getActiveTrainingClients();
    const modal = prOpenModal('prAssignModal', `
      <h2>Asignar "${escapeHtml(program.name || 'Programa')}"</h2>
      ${clients.length ? `<div class="pr-assign-list">${clients.map((client) => {
        const other = getActiveTrainingAssignment(client.id);
        const note = other && other.programId !== program.id ? `<small>Ahora: ${escapeHtml(other.programName || 'otro programa')}</small>` : '';
        return `<label class="pr-check-row"><input type="checkbox" data-pr-assign-client="${escapeHtml(client.id)}" ${current.has(client.id) ? 'checked' : ''}><span>${escapeHtml(getClientDisplayName(client))}${note}</span></label>`;
      }).join('')}</div>` : '<p class="muted">No hay alumnos activos. Crea primero un alumno en Alumnos.</p>'}
      <p class="muted">Quien ya tiene otro programa pasa a este. Los cambios llegan a los alumnos al publicar.</p>
      <div class="inline-actions"><button class="secondary" type="button" data-pr-assign-cancel>Cancelar</button><button class="primary" type="button" data-pr-assign-save>Guardar</button></div>`);
    modal.querySelector('[data-pr-assign-cancel]').addEventListener('click', () => prCloseModal('prAssignModal'));
    modal.querySelector('[data-pr-assign-save]').addEventListener('click', () => {
      const selected = [...modal.querySelectorAll('[data-pr-assign-client]')].filter((input) => input.checked).map((input) => input.getAttribute('data-pr-assign-client'));
      const removed = [...current].filter((clientId) => !selected.includes(clientId));
      if (removed.length) {
        // Al quitar a un alumno vuelve a su programa anterior si tiene otra asignación activa.
        const lines = removed.map((clientId) => {
          const client = getClientById(clientId);
          const previous = getTrainingAssignmentsForClient(clientId)
            .filter((assignment) => assignment.programId !== program.id && assignment.status !== 'cancelled' && assignment.status !== 'completed')
            .sort((first, second) => String(second.updatedAt || '').localeCompare(String(first.updatedAt || '')))[0];
          const name = client ? getClientDisplayName(client) : 'este alumno';
          return previous ? `A ${name} le volverá a aparecer ${previous.programName || getTrainingProgramById(previous.programId)?.name || 'su programa anterior'}.` : `${name} quedará sin programa.`;
        });
        if (!window.confirm(`¿Quitar ${prPlural(removed.length, 'alumno', 'alumnos')} de "${program.name || 'este programa'}"?\n\n${lines.join('\n')}`)) {
          return;
        }
      }
      prCloseModal('prAssignModal');
      prSaveAssignments(program, selected);
    });
  }

  // Asignaciones nuevas con los mismos datos que guardaba "Guardar y finalizar"; quitar un
  // alumno deja su asignación de este programa como 'cancelled' (no se borra).
  function prSaveAssignments(program, selectedIds) {
    ensureTrainingsV08State();
    const current = new Set(prAssignmentsFor(program.id).map((item) => item.client.id));
    const selected = new Set(selectedIds);
    const toAdd = selectedIds.filter((clientId) => !current.has(clientId));
    const toRemove = [...current].filter((clientId) => !selected.has(clientId));
    const weekdays = prWeekdays(program);
    const now = new Date().toISOString();
    const programs = { trainingsV08: { programs: getTrainingPrograms() } };
    const added = toAdd.map((clientId) => {
      const client = getClientById(clientId);
      return dataApi.normalizeTrainingProgramAssignment({
        id: dataApi.createId('program-assignment'),
        programId: program.id,
        clientId,
        clientName: client ? getClientDisplayName(client) : '',
        programName: program.name,
        objective: program.objective,
        startDate: program.startDate || getTodayLocalDate(),
        durationWeeks: Number(program.durationWeeks || 4),
        weeklyDays: weekdays.slice(),
        weeklyFrequency: weekdays.length || (program.days || []).length || 3,
        status: 'active',
        createdAt: now,
        updatedAt: now
      }, programs);
    });
    state.trainingsV08.assignments = [
      ...getTrainingAssignments()
        .filter((assignment) => !(toAdd.includes(assignment.clientId) && assignment.programId === program.id))
        .map((assignment) => (toRemove.includes(assignment.clientId) && assignment.programId === program.id && assignment.status !== 'cancelled'
          ? { ...assignment, status: 'cancelled', updatedAt: now }
          : assignment)),
      ...added
    ];
    program.assignedClientIds = [...selectedIds];
    if (added.length) {
      delete programsUi.weekdays[program.id];
    }
    prSaveProgram(program);
  }

  // Motivo corto de una falla de publicar (los mensajes completos son los de publish.js).
  function prFailReason(result) {
    const message = String(result?.message || '');
    if (result?.locked) return 'versión nueva de la app';
    if (/no respondió|conexión/i.test(message)) return 'sin conexión';
    if (/permiso/i.test(message)) return 'sin permiso';
    if (/no permitidos/i.test(message)) return 'datos no permitidos';
    if (/No se encontró/i.test(message)) return 'sin programa';
    return 'rechazado';
  }

  function prAskPublish() {
    const program = prCurrentProgram();
    const api = window.VALHALLA.publish;
    const info = program ? prPublishInfo(program.id) : null;
    if (!program || !api || !info.items.length) {
      return;
    }
    const names = info.items.map((item) => getClientDisplayName(item.client));
    const modal = prOpenModal('prPublishModal', `
      <h2>Publicar a ${prPlural(names.length, 'alumno', 'alumnos')}</h2>
      <p>Se publicará "${escapeHtml(program.name || 'Programa')}" a:</p>
      <ul class="pr-publish-list">${names.map((name) => `<li>${escapeHtml(name)}</li>`).join('')}</ul>
      <p class="muted">Solo se publican días, ejercicios, series, repeticiones, cargas objetivo, notas de técnica, enlaces de video y los músculos que trabaja cada ejercicio. Nunca pagos, valores, teléfono, correo, lesiones ni observaciones.</p>
      <div class="inline-actions" data-pr-publish-actions><button class="secondary" type="button" data-pr-publish-cancel>Cancelar</button><button class="primary" type="button" data-pr-publish-confirm>Publicar</button></div>`);
    modal.querySelector('[data-pr-publish-cancel]').focus();
    modal.querySelector('[data-pr-publish-cancel]').addEventListener('click', () => prCloseModal('prPublishModal'));
    modal.querySelector('[data-pr-publish-confirm]').addEventListener('click', async (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      button.textContent = 'Publicando…';
      modal.querySelector('[data-pr-publish-cancel]').disabled = true;
      const results = [];
      for (const item of info.items) {
        // Se vuelve a leer la asignación: pudo cambiar mientras la ventana estaba abierta.
        const assignment = getActiveTrainingAssignment(item.client.id);
        const result = assignment && assignment.programId === program.id
          ? await api.publish(item.client.id, assignment.id)
          : { ok: false, message: 'No se encontró el programa asignado.' };
        results.push({ name: getClientDisplayName(item.client), ...result });
        if (result.locked) {
          break;
        }
      }
      const ok = results.filter((result) => result.ok).length;
      const failed = results.filter((result) => !result.ok);
      const locked = results.some((result) => result.locked);
      const summary = `Publicado a ${ok} de ${info.items.length}.${failed.length ? ` Falló: ${failed.map((result) => `${result.name} (${prFailReason(result)})`).join(', ')}.` : ''}`;
      modal.querySelector('.pr-sheet').innerHTML = `
        <h2>${failed.length ? 'Publicación incompleta' : 'Publicado'}</h2>
        <p class="notice ${failed.length ? 'warn' : 'ok'}" role="status" data-pr-publish-result>${escapeHtml(summary)}</p>
        ${locked ? '<p class="muted">Hay una versión nueva de la app. Ciérrala y vuelve a abrirla antes de publicar a los demás.</p>' : ''}
        ${failed.length && !locked ? '<p class="muted">Puedes volver a intentarlo: "Publicar" vuelve a publicar a todos.</p>' : ''}
        <div class="inline-actions"><button class="primary" type="button" data-pr-publish-close>Listo</button></div>`;
      modal.querySelector('[data-pr-publish-close]').addEventListener('click', () => {
        prCloseModal('prPublishModal');
        renderPrFooter();
      });
      modal.querySelector('[data-pr-publish-close]').focus();
      renderPrFooter();
    });
  }

  // ---- Pantalla 3: elegir ejercicios ----
  function prGalleryEntries() {
    return (Array.isArray(state.exerciseLibrary) ? state.exerciseLibrary : [])
      .filter((item) => item && item.active !== false)
      .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'es', { sensitivity: 'base' }))
      .map((item) => {
        const zones = prZones(item, item.name);
        return {
          item,
          zones,
          searchText: labelsApi.fold([item.name, item.normalizedName, labelsApi.label('muscle', item.primaryMuscle), labelsApi.listLabel('muscle', item.secondaryMuscles), labelsApi.listLabel('equipment', item.equipments)].join(' '))
        };
      });
  }

  function renderPrPick() {
    const program = prCurrentProgram();
    const root = els.prPickRoot;
    if (!program || !root) {
      return;
    }
    const day = program.days?.[programsUi.dayIndex];
    root.innerHTML = `
      <div class="pr-pick-head">
        <button class="pr-back" type="button" data-pr-pick-back>‹ ${escapeHtml(prDayLabel(day, programsUi.dayIndex))}</button>
        <h2 class="pr-title">${programsUi.pickMode === 'superset' ? 'SUPERSERIE · ELIGE 2 A 4' : 'ELIGE EJERCICIOS'}</h2>
      </div>
      ${programsUi.pickMode === 'superset' ? '<p class="pr-pick-help" data-pr-pick-help>Márcalos en el orden en que se hacen (A1, A2…). Después ajustas vueltas, reps o tiempo.</p>' : ''}
      <input class="pr-search" type="search" data-pr-pick-search value="${escapeHtml(programsUi.pickSearch)}" placeholder="Buscar en la galería" autocomplete="off" aria-label="Buscar en la galería">
      <div class="pr-zones" role="group" aria-label="Filtrar por zona">${PR_ZONE_FILTERS.map((filter) => `<button class="pr-zone-chip" type="button" data-pr-zone="${filter.key}">${escapeHtml(filter.label)}</button>`).join('')}</div>
      <div class="pr-pick-list" data-pr-pick></div>
      <div class="pr-footer"><button class="pr-cta" type="button" data-pr-pick-confirm disabled>Agregar ejercicios</button></div>`;
    renderPrPickList();
  }

  function renderPrPickList() {
    const root = els.prPickRoot;
    const list = root?.querySelector('[data-pr-pick]');
    if (!list) {
      return;
    }
    root.querySelectorAll('[data-pr-zone]').forEach((chip) => {
      const active = chip.getAttribute('data-pr-zone') === programsUi.pickZone;
      chip.classList.toggle('is-active', active);
      chip.setAttribute('aria-pressed', String(active));
    });
    const query = labelsApi.fold(programsUi.pickSearch);
    const filter = PR_ZONE_FILTERS.find((item) => item.key === programsUi.pickZone) || PR_ZONE_FILTERS[0];
    const entries = prGalleryEntries()
      .filter((entry) => !query || entry.searchText.includes(query))
      .filter((entry) => !filter.zones || entry.zones.main.some((zone) => filter.zones.includes(zone)));
    const picked = new Set(programsUi.picked);
    const superset = programsUi.pickMode === 'superset';
    list.innerHTML = entries.length ? entries.map((entry) => {
      const on = picked.has(entry.item.id);
      const order = superset && on ? `A${programsUi.picked.indexOf(entry.item.id) + 1}` : '';
      const video = prVideoUrl(entry.item);
      return `
        <button class="pr-pick-item${on ? ' is-picked' : ''}" type="button" data-pr-pick-item="${escapeHtml(entry.item.id)}" aria-pressed="${on}">
          ${prFigure(entry.zones)}
          <span class="pr-ex-text">
            <strong>${escapeHtml(entry.item.name || 'Ejercicio')}</strong>
            <span class="pr-pick-meta">${escapeHtml(prSentence(prZoneLabel(entry.item, entry.zones)))} · ${video ? '<span class="pr-video has-video">▶ video</span>' : 'sin video'}</span>
          </span>
          <span class="pr-check" aria-hidden="true">${order || (on ? '✓' : '')}</span>
        </button>`;
    }).join('') : `<p class="pr-empty">${(state.exerciseLibrary || []).length ? 'Ningún ejercicio de la galería con ese filtro.' : 'La galería está vacía. Agrega ejercicios en la pestaña Galería.'}</p>`;
    const confirm = root.querySelector('[data-pr-pick-confirm]');
    if (confirm) {
      const count = programsUi.picked.length;
      if (superset) {
        const min = blocksApi?.SUPERSET_MIN || 2;
        confirm.disabled = count < min;
        confirm.textContent = count >= min ? `Crear superserie de ${count}` : `Marca ${min - count === 1 ? '1 más' : `${min - count} más`}`;
        return;
      }
      confirm.disabled = !count;
      confirm.textContent = count ? `Agregar ${prPlural(count, 'ejercicio', 'ejercicios')}` : 'Agregar ejercicios';
    }
  }

  // Agrega lo marcado al día con las series y repeticiones por defecto de "Agregar ejercicio"
  // (3 series de 8 a 12, descanso 90 s), en el orden en que se marcó.
  function prAddPicked() {
    const program = prCurrentProgram();
    const day = program?.days?.[programsUi.dayIndex];
    if (!day || !programsUi.picked.length) {
      return;
    }
    const library = Array.isArray(state.exerciseLibrary) ? state.exerciseLibrary : [];
    day.exercises = Array.isArray(day.exercises) ? day.exercises : [];
    // v0.9.44: superserie de 2 a 4 (3 vueltas, descanso 90 s al final; cada uno 8 a 12 reps).
    if (programsUi.pickMode === 'superset' && blocksApi) {
      const fresh = programsUi.picked.map((libraryId) => library.find((entry) => entry.id === libraryId)).filter(Boolean).map((item) => ({
        id: dataApi.createId('program-exercise'),
        libraryExerciseId: item.id,
        exerciseName: item.name || 'Ejercicio',
        sets: 3,
        repMin: 8,
        repMax: 12,
        targetWeight: 0,
        approximations: [],
        zone: '',
        restSeconds: 0,
        notes: '',
        category: getVisualExerciseCategory(item),
        ...(item.perSide === true ? { perSide: true } : {})
      }));
      const nextDay = blocksApi.addSuperset(day, fresh, { id: dataApi.createId('program-block'), rounds: 3, restSeconds: 90 });
      if (!nextDay) {
        return;
      }
      program.days[programsUi.dayIndex] = nextDay;
      Object.assign(programsUi, { view: 'program', picked: [], pickSearch: '', pickZone: 'all', pickMode: 'exercise' });
      prSaveProgram(program);
      window.scrollTo(0, 0);
      return;
    }
    programsUi.picked.forEach((libraryId) => {
      const item = library.find((entry) => entry.id === libraryId);
      if (!item) {
        return;
      }
      day.exercises.push({
        id: dataApi.createId('program-exercise'),
        libraryExerciseId: item.id,
        exerciseName: item.name || 'Ejercicio',
        sets: 3,
        repMin: 8,
        repMax: 12,
        targetWeight: 0,
        approximations: [],
        zone: '',
        restSeconds: 90,
        notes: '',
        order: day.exercises.length + 1,
        category: getVisualExerciseCategory(item),
        ...(item.perSide === true ? { perSide: true } : {})
      });
    });
    day.exercises = day.exercises.map((exercise, index) => ({ ...exercise, order: index + 1 }));
    Object.assign(programsUi, { view: 'program', picked: [], pickSearch: '', pickZone: 'all' });
    prSaveProgram(program);
    window.scrollTo(0, 0);
  }

  function handleProgramsClick(event) {
    const target = event.target;
    if (target.closest('[data-routine-action]')) {
      return; // lo maneja el armador (handleRoutineBuilderRootClick)
    }
    // El aviso de la lista dura hasta la siguiente acción.
    if (programsUi.notice && !target.closest('[data-pr-notice]')) {
      const hadUndo = programsUi.undoIds.length > 0;
      prClearListNotice();
      if (hadUndo) {
        document.querySelector('#prProgramList [data-pr-notice]')?.remove();
      }
    }
    if (target.closest('[data-pr-undo]')) {
      prUndoArchive();
      return;
    }
    if (target.closest('[data-pr-select-start]')) {
      prStartSelecting();
      return;
    }
    if (target.closest('[data-pr-select-cancel]')) {
      prStopSelecting();
      return;
    }
    if (target.closest('[data-pr-select-all]')) {
      prSelectAllFree();
      return;
    }
    if (target.closest('[data-pr-select-archive]')) {
      prArchiveSelected();
      return;
    }
    const selectId = target.closest('[data-pr-select]')?.getAttribute('data-pr-select');
    if (selectId) {
      prToggleSelected(selectId);
      return;
    }
    if (target.closest('[data-pr-locked]')) {
      return; // con alumnos: no se marca ni se abre mientras se selecciona
    }
    if (target.closest('[data-pr-archived-toggle]')) {
      programsUi.showArchived = !programsUi.showArchived;
      renderPrCards();
      return;
    }
    const unarchiveId = target.closest('[data-pr-unarchive]')?.getAttribute('data-pr-unarchive');
    if (unarchiveId) {
      prUnarchiveProgram(unarchiveId);
      return;
    }
    if (target.closest('[data-pr-archive]')) {
      prArchiveProgram();
      return;
    }
    const tab = target.closest('[data-pr-tab]')?.getAttribute('data-pr-tab');
    if (tab) {
      programsUi.tab = tab;
      Object.assign(programsUi, { selecting: false, selected: [] });
      renderPrList();
      return;
    }
    if (target.closest('[data-pr-new]')) {
      prCreateProgram();
      return;
    }
    const cardId = target.closest('[data-pr-card]')?.getAttribute('data-pr-card');
    if (cardId) {
      prOpenProgram(cardId);
      return;
    }
    if (target.closest('[data-pr-back]')) {
      Object.assign(programsUi, { view: 'list', programId: '' });
      Object.assign(routineBuilder, { screen: 'day', editingIndex: null, exerciseId: null });
      planningUi.draftProgram = null;
      renderProgramsScreen();
      window.scrollTo(0, 0);
      return;
    }
    if (target.closest('[data-pr-edit-info]')) {
      prOpenInfoSheet();
      return;
    }
    if (target.closest('[data-pr-assign]')) {
      prOpenAssignSheet();
      return;
    }
    const dayIndex = target.closest('[data-pr-day]')?.getAttribute('data-pr-day');
    if (dayIndex !== undefined && dayIndex !== null) {
      prSetDay(Number(dayIndex));
      renderPrProgram();
      return;
    }
    if (target.closest('[data-pr-add]')) {
      prOpenAddSheet();
      return;
    }
    // v0.9.44: mover un tramo (ejercicio suelto o superserie entera), mover dentro del bloque,
    // sacar del bloque y cambiar vueltas/descanso.
    const moveButton = target.closest('[data-pr-move]');
    if (moveButton && blocksApi) {
      const day = prCurrentProgram()?.days?.[programsUi.dayIndex];
      prReplaceDay(day ? blocksApi.moveSegment(day, Number(moveButton.getAttribute('data-pr-segment')), Number(moveButton.getAttribute('data-pr-move'))) : null);
      return;
    }
    const memberMove = target.closest('[data-pr-member-move]');
    if (memberMove && blocksApi) {
      const day = prCurrentProgram()?.days?.[programsUi.dayIndex];
      prReplaceDay(day ? blocksApi.moveWithinBlock(day, memberMove.getAttribute('data-pr-member'), Number(memberMove.getAttribute('data-pr-member-move'))) : null);
      return;
    }
    const outId = target.closest('[data-pr-block-out]')?.getAttribute('data-pr-block-out');
    if (outId && blocksApi) {
      const day = prCurrentProgram()?.days?.[programsUi.dayIndex];
      prReplaceDay(day ? blocksApi.removeFromBlock(day, outId) : null);
      return;
    }
    const circuitEditId = target.closest('[data-pr-circuit-edit]')?.getAttribute('data-pr-circuit-edit');
    if (circuitEditId) {
      prOpenCircuitSheet(circuitEditId);
      return;
    }
    const blockEditId = target.closest('[data-pr-block-edit]')?.getAttribute('data-pr-block-edit');
    if (blockEditId) {
      prOpenBlockSheet(blockEditId);
      return;
    }
    if (target.closest('[data-pr-publish]')) {
      prAskPublish();
      return;
    }
    if (target.closest('[data-pr-pick-back]')) {
      Object.assign(programsUi, { view: 'program', picked: [], pickMode: 'exercise' });
      renderProgramsScreen();
      return;
    }
    const zone = target.closest('[data-pr-zone]')?.getAttribute('data-pr-zone');
    if (zone) {
      programsUi.pickZone = zone;
      renderPrPickList();
      return;
    }
    const pickId = target.closest('[data-pr-pick-item]')?.getAttribute('data-pr-pick-item');
    if (pickId) {
      const max = programsUi.pickMode === 'superset' ? (blocksApi?.SUPERSET_MAX || 4) : Infinity;
      if (programsUi.picked.includes(pickId)) {
        programsUi.picked = programsUi.picked.filter((id) => id !== pickId);
      } else if (programsUi.picked.length < max) {
        programsUi.picked = [...programsUi.picked, pickId];
      }
      renderPrPickList();
      return;
    }
    if (target.closest('[data-pr-pick-confirm]')) {
      prAddPicked();
    }
  }

  function handleProgramsInput(event) {
    if (event.target.matches('[data-pr-search]')) {
      programsUi.search = event.target.value || '';
      renderPrCards();
      return;
    }
    if (event.target.matches('[data-pr-pick-search]')) {
      programsUi.pickSearch = event.target.value || '';
      renderPrPickList();
    }
  }

  function persistPrograms() {
    ensureTrainingsV08State();
    persist();
    renderProgramsList();
    renderProgramDayList(getProgramDraft());
  }

  function setProgramSaveStatus(message, tone = 'neutral') {
    if (!els.programMessage) {
      return;
    }
    els.programMessage.textContent = message;
    els.programMessage.classList.remove('ok', 'bad', 'warn', 'muted');
    els.programMessage.classList.add(tone === 'ok' ? 'ok' : tone === 'bad' ? 'bad' : tone === 'warn' ? 'warn' : 'muted');
  }

  function setProgramButtonState(label, isLoading = false) {
    if (!els.saveProgramBtn) {
      return;
    }
    els.saveProgramBtn.textContent = label;
    els.saveProgramBtn.disabled = isLoading;
  }

  function persistProgramInLocalStorage(program) {
    ensureTrainingsV08State();
    const programs = Array.isArray(state.trainingsV08.programs) ? [...state.trainingsV08.programs] : [];
    const existingIndex = programs.findIndex((item) => item.id === program.id);
    if (existingIndex >= 0) {
      programs[existingIndex] = program;
    } else {
      programs.unshift(program);
    }
    state.trainingsV08.programs = programs;

    dataApi.saveState(state);

    const verification = dataApi.loadState();
    const verified = Array.isArray(verification.trainingsV08?.programs)
      ? verification.trainingsV08.programs.some((item) => item.id === program.id)
      : false;

    if (!verified) {
      throw new Error('El programa no quedó persistido en almacenamiento local');
    }

    return verification;
  }

  function testLocalStorageWrite() {
    try {
      const snapshot = dataApi.loadState();
      snapshot.trainingsV08 = snapshot.trainingsV08 || { plans: [], sessions: [], programs: [], assignments: [] };
      snapshot.trainingsV08.programs = Array.isArray(snapshot.trainingsV08.programs) ? [...snapshot.trainingsV08.programs] : [];
      const id = dataApi.createId('local-test');
      const testProgram = {
        id,
        name: 'TEST LOCAL',
        objective: 'Prueba almacenamiento',
        startDate: '',
        durationWeeks: 4,
        weeklyFrequency: 3,
        assignedClientIds: [],
        days: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      snapshot.trainingsV08.programs.unshift(testProgram);
      dataApi.saveState(snapshot);

      const verification = dataApi.loadState();
      const exists = Array.isArray(verification.trainingsV08?.programs)
        ? verification.trainingsV08.programs.some((item) => item.id === id)
        : false;

      if (!exists) {
        throw new Error('La prueba de almacenamiento local falló');
      }

      setProgramButtonState('✓ Prueba local OK', false);
      setProgramSaveStatus('✓ Prueba local OK: almacenamiento local funciona.', 'ok');
    } catch (error) {
      console.error(error);
      setProgramButtonState('✕ Prueba local falló', false);
      setProgramSaveStatus(`✕ No se pudo guardar: ${error.message || 'Error desconocido'}`, 'bad');
    }
  }

  function saveProgram() {
    setProgramButtonState('Guardando...', true);
    setProgramSaveStatus('Guardando...', 'neutral');

    try {
      ensureTrainingsV08State();

      const planningDraft = planningUi.draftProgram && planningUi.draftProgram.id ? planningUi.draftProgram : getPlanningDraftProgram();
      const formName = String(els.programNameInput?.value || '').trim() || String(planningDraft.name || '').trim();
      const durationWeeks = Number(els.programDurationWeeksInput?.value || planningDraft.durationWeeks || 4);
      const weeklyFrequency = Number(els.programWeeklyFrequencyInput?.value || planningDraft.weeklyFrequency || 3);

      if (!formName) {
        throw new Error('Falta el nombre del programa');
      }
      if (!Number.isFinite(durationWeeks) || durationWeeks < 1) {
        throw new Error('La duración debe ser válida');
      }
      if (!Number.isFinite(weeklyFrequency) || weeklyFrequency < 1) {
        throw new Error('La frecuencia debe ser válida');
      }

      const draft = planningDraft.id ? planningDraft : getProgramDraft();
      draft.name = formName;
      draft.objective = String(els.programObjectiveInput?.value || planningDraft.objective || '').trim() || draft.objective || 'Fuerza';
      draft.startDate = String(els.programStartDateInput?.value || planningDraft.startDate || getTodayLocalDate()).trim();
      draft.durationWeeks = durationWeeks;
      draft.weeklyFrequency = weeklyFrequency;
      draft.assignedClientIds = Array.from(els.programAssignedClientsInput?.selectedOptions || []).map((option) => option.value).filter(Boolean);
      if (!draft.assignedClientIds.length) {
        draft.assignedClientIds = [...(planningUi.selectedClientIds || [])];
      }
      draft.updatedAt = new Date().toISOString();

      const normalizedDraft = dataApi.normalizeTrainingProgram(draft);
      const persisted = persistProgramInLocalStorage(normalizedDraft);
      state.trainingsV08 = persisted.trainingsV08 || state.trainingsV08;
      planningUi.draftProgram = normalizedDraft;

      trainingUi.editingProgramId = normalizedDraft.id;
      if (els.programIdInput) {
        els.programIdInput.value = normalizedDraft.id;
      }

      renderProgramsList();
      renderProgramDayList(normalizedDraft);
      setProgramButtonState('✓ Programa guardado', false);
      setProgramSaveStatus(`✓ Programa guardado correctamente\n${formName}\n${durationWeeks} semanas · ${weeklyFrequency} días`, 'ok');
    } catch (error) {
      console.error(error);
      setProgramButtonState('✕ No se pudo guardar', false);
      setProgramSaveStatus(`✕ No se pudo guardar: ${error.message || 'Error desconocido'}`, 'bad');
    }
  }

  function addProgramDay() {
    const draft = getProgramDraft();
    draft.days.push(createEmptyProgramDay(draft.days.length + 1));
    draft.updatedAt = new Date().toISOString();
    state.trainingsV08.programs = (getTrainingPrograms()).filter((program) => program.id !== draft.id);
    state.trainingsV08.programs.unshift(draft);
    trainingUi.editingProgramId = draft.id;
    persistPrograms();
    renderProgramDayList(draft);
  }

  function addProgramExerciseToDay(dayId, exerciseName) {
    const draft = getProgramDraft();
    const day = draft.days.find((item) => item.id === dayId);
    if (!day) {
      return;
    }
    const exercise = createEmptyProgramExercise();
    exercise.exerciseName = exerciseName;
    exercise.category = 'OTROS';
    day.exercises.push(exercise);
    draft.updatedAt = new Date().toISOString();
    state.trainingsV08.programs = (getTrainingPrograms()).filter((program) => program.id !== draft.id);
    state.trainingsV08.programs.unshift(draft);
    trainingUi.editingProgramId = draft.id;
    trainingUi.editingProgramDayId = dayId;
    populateProgramExerciseForm(exercise);
    persistPrograms();
    renderProgramDayList(draft);
  }

  function saveProgramExercise() {
    const draft = getProgramDraft();
    const day = draft.days.find((item) => item.id === trainingUi.editingProgramDayId);
    if (!day) {
      return;
    }
    const exerciseId = els.programExerciseIdInput?.value || trainingUi.editingProgramExerciseId || '';
    let exercise = day.exercises.find((item) => item.id === exerciseId) || null;
    if (!exercise) {
      exercise = createEmptyProgramExercise();
      day.exercises.push(exercise);
    }
    exercise.exerciseName = String(els.programExerciseNameInput?.value || '').trim() || exercise.exerciseName || 'Ejercicio';
    exercise.category = String(els.programExerciseCategoryInput?.value || 'OTROS').trim();
    exercise.notes = String(els.programExerciseNotesInput?.value || '').trim();
    exercise.repRangeMin = Math.max(1, Number(els.programExerciseRepMinInput?.value || 8));
    exercise.repRangeMax = Math.max(exercise.repRangeMin, Number(els.programExerciseRepMaxInput?.value || exercise.repRangeMin));
    exercise.targetWeight = readDecimal(els.programExerciseWeightInput?.value, 0);
    exercise.restSeconds = Math.max(0, Number(els.programExerciseRestInput?.value || 90));
    exercise.zone = String(els.programExerciseZoneInput?.value || '').trim();

    const mode = els.programApproximationModeInput?.value || 'none';
    const approximationInputs = Array.from(document.querySelectorAll('[data-program-approx-weight]'));
    if (mode === 'none') {
      exercise.approximations = [];
    } else if (approximationInputs.length) {
      exercise.approximations = approximationInputs.slice(0, 3).map((input, index) => {
        const id = input.getAttribute('data-program-approx-weight') || createProgramApproximation(index + 1).id;
        const repsInput = document.querySelector(`[data-program-approx-reps="${id}"]`);
        return {
          id,
          label: `A${index + 1}`,
          weight: readDecimal(input.value, 0),
          reps: Number(repsInput?.value || 0)
        };
      });
    } else if (mode === 'auto') {
      exercise.approximations = [createProgramApproximation(1), createProgramApproximation(2), createProgramApproximation(3)];
    } else {
      exercise.approximations = [createProgramApproximation(1)];
    }

    const effectiveSetInputs = Array.from(document.querySelectorAll('[data-program-set-weight]'));
    exercise.effectiveSets = effectiveSetInputs.length
      ? effectiveSetInputs.map((input, index) => {
        const id = input.getAttribute('data-program-set-weight') || createProgramEffectiveSet(index + 1).id;
        const repsInput = document.querySelector(`[data-program-set-reps="${id}"]`);
        return {
          id,
          label: `S${index + 1}`,
          weight: readDecimal(input.value, 0),
          reps: Number(repsInput?.value || 0)
        };
      })
      : [];

    draft.updatedAt = new Date().toISOString();
    state.trainingsV08.programs = (getTrainingPrograms()).filter((program) => program.id !== draft.id);
    state.trainingsV08.programs.unshift(draft);
    trainingUi.editingProgramId = draft.id;
    persistPrograms();
    renderProgramDayList(draft);
    clearProgramExerciseForm();
  }

  function moveProgramExercise(dayId, exerciseId, direction) {
    const draft = getProgramDraft();
    const day = draft.days.find((item) => item.id === dayId);
    if (!day) {
      return;
    }
    const index = day.exercises.findIndex((item) => item.id === exerciseId);
    if (index < 0) {
      return;
    }
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= day.exercises.length) {
      return;
    }
    const [exercise] = day.exercises.splice(index, 1);
    day.exercises.splice(targetIndex, 0, exercise);
    draft.updatedAt = new Date().toISOString();
    state.trainingsV08.programs = (getTrainingPrograms()).filter((program) => program.id !== draft.id);
    state.trainingsV08.programs.unshift(draft);
    trainingUi.editingProgramId = draft.id;
    persistPrograms();
    renderProgramDayList(draft);
  }

  function deleteProgramExercise(dayId, exerciseId) {
    const draft = getProgramDraft();
    const day = draft.days.find((item) => item.id === dayId);
    if (!day) {
      return;
    }
    day.exercises = day.exercises.filter((item) => item.id !== exerciseId);
    draft.updatedAt = new Date().toISOString();
    state.trainingsV08.programs = (getTrainingPrograms()).filter((program) => program.id !== draft.id);
    state.trainingsV08.programs.unshift(draft);
    trainingUi.editingProgramId = draft.id;
    persistPrograms();
    renderProgramDayList(draft);
  }

  function renderProgramAssignedClients() {
    if (!els.programAssignedClientsInput) {
      return;
    }
    const clients = getActiveTrainingClients();
    const selectedIds = getProgramDraft().assignedClientIds || [];
    els.programAssignedClientsInput.innerHTML = clients.map((client) => `
      <option value="${client.id}" ${selectedIds.includes(client.id) ? 'selected' : ''}>${escapeHtml(getClientDisplayName(client))}</option>`).join('');
  }

  function loadProgramIntoForm(programId) {
    const program = getTrainingProgramById(programId);
    if (!program) {
      return;
    }
    trainingUi.editingProgramId = program.id;
    if (els.programIdInput) {
      els.programIdInput.value = program.id;
    }
    if (els.programNameInput) {
      els.programNameInput.value = program.name || '';
    }
    if (els.programObjectiveInput) {
      els.programObjectiveInput.value = program.objective || '';
    }
    if (els.programStartDateInput) {
      els.programStartDateInput.value = program.startDate || getTodayLocalDate();
    }
    if (els.programDurationWeeksInput) {
      els.programDurationWeeksInput.value = String(program.durationWeeks || 4);
    }
    if (els.programWeeklyFrequencyInput) {
      els.programWeeklyFrequencyInput.value = String(program.weeklyFrequency || 3);
    }
    renderProgramAssignedClients();
    renderProgramDayList(program);
  }

  function getLibraryPatternOptions() {
    return [
      'squat', 'horizontal_push', 'horizontal_pull', 'vertical_pull', 'hinge', 'carry', 'lunge', 'core', 'conditioning', 'mobility', 'other'
    ];
  }

  function getLibraryMuscleOptions() {
    return [
      'quadriceps', 'hamstrings', 'glutes', 'abductors', 'adductors', 'chest', 'lats', 'mid_back', 'traps', 'spinal_erectors',
      'front_delts', 'lateral_delts', 'rear_delts', 'biceps', 'triceps', 'core', 'calves', 'full_body', 'other'
    ];
  }

  function getLibraryTechnicalLevelOptions() {
    return ['beginner', 'intermediate', 'advanced'];
  }

  function getLibraryLoadTypeOptions() {
    return ['external_load', 'bodyweight', 'machine', 'assisted', 'band', 'other'];
  }

  function getExerciseDemandSummary(exercise) {
    const demand = exercise?.jointDemand || {};
    return {
      back: Number(demand.back || 0),
      shoulder: Number(demand.shoulder || 0),
      knee: Number(demand.knee || 0),
      hip: Number(demand.hip || 0),
      total: Number(demand.back || 0) + Number(demand.shoulder || 0) + Number(demand.knee || 0) + Number(demand.hip || 0)
    };
  }

  function formatJointDemand(demand) {
    return `E${demand.back || 0} / H${demand.shoulder || 0} / R${demand.knee || 0} / C${demand.hip || 0}`;
  }

  function findLibraryExerciseByName(name) {
    const target = String(name || '').trim();
    if (!target) {
      return null;
    }
    return (Array.isArray(state.exerciseLibrary) ? state.exerciseLibrary : []).find((exercise) =>
      (exercise.name || '').toLowerCase() === target.toLowerCase() ||
      (exercise.normalizedName || '').toLowerCase() === target.toLowerCase()
    ) || null;
  }

  function findAlternativesForExercise(exercise) {
    const library = Array.isArray(state.exerciseLibrary) ? state.exerciseLibrary : [];
    const currentPattern = exercise?.pattern || 'other';
    const currentDemand = getExerciseDemandSummary(exercise).total;
    if (!currentPattern || currentDemand === 0) {
      return [];
    }
    return library
      .filter((item) => item && item.id !== exercise.id && item.active !== false)
      .filter((item) => (item.pattern || 'other') === currentPattern)
      .filter((item) => getExerciseDemandSummary(item).total < currentDemand)
      .sort((a, b) => getExerciseDemandSummary(a).total - getExerciseDemandSummary(b).total)
      .slice(0, 3);
  }

  function findLibraryExerciseById(exerciseId) {
    return (Array.isArray(state.exerciseLibrary) ? state.exerciseLibrary : []).find((item) => item.id === exerciseId) || null;
  }

  function getLibraryExerciseOptions() {
    return (Array.isArray(state.exerciseLibrary) ? state.exerciseLibrary : [])
      .filter((exercise) => exercise && exercise.active !== false)
      .map((exercise) => ({
        id: exercise.id || exercise.libraryExerciseId || dataApi.createId('library-exercise'),
        name: exercise.name || exercise.normalizedName || 'Ejercicio'
      }));
  }

  function renderExerciseLibraryOptions() {
    const datalist = els.exerciseLibraryOptions;
    if (!datalist) {
      return;
    }
    const options = getLibraryExerciseOptions();
    datalist.innerHTML = options.map((exercise) => `<option value="${escapeHtml(exercise.name)}"></option>`).join('');
  }

  function fillLibrarySelectOptions() {
    const patternOptions = getLibraryPatternOptions();
    const muscleOptions = getLibraryMuscleOptions();
    const technicalOptions = getLibraryTechnicalLevelOptions();
    const loadTypeOptions = getLibraryLoadTypeOptions();

    // Muestra etiquetas en español (labels.js) ordenadas alfabéticamente; el value sigue
    // siendo el código guardado. Conserva lo elegido al redibujar (antes volvía a la
    // primera opción y podía cambiar el patrón de un ejercicio en edición).
    const populate = (select, kind, values, { withAll = false } = {}) => {
      if (!select) {
        return;
      }
      const current = select.value;
      const options = labelsApi.sortedOptions(kind, values);
      // Un valor guardado que no está en el catálogo se conserva y se muestra tal cual.
      if (current && !withAll && !values.includes(current)) {
        options.push({ value: current, label: labelsApi.label(kind, current) });
      }
      select.innerHTML = (withAll ? '<option value="">Todos</option>' : '')
        + options.map((option) => `<option value="${escapeHtml(option.value)}">${escapeHtml(option.label)}</option>`).join('');
      if (current && [...select.options].some((option) => option.value === current)) {
        select.value = current;
      }
    };

    populate(els.libraryExercisePatternSelect, 'pattern', patternOptions);
    populate(els.libraryExercisePrimaryMuscleSelect, 'muscle', muscleOptions);
    populate(els.libraryExerciseTechnicalLevelSelect, 'level', technicalOptions);
    populate(els.libraryExerciseLoadTypeSelect, 'loadType', loadTypeOptions);
    populate(els.libraryPatternFilter, 'pattern', patternOptions, { withAll: true });
    populate(els.libraryMuscleFilter, 'muscle', muscleOptions, { withAll: true });
    populate(els.libraryTechnicalLevelFilter, 'level', technicalOptions, { withAll: true });
    if (els.libraryRelationTypeSelect) {
      const relationValues = Object.keys(labelsApi.LABELS.relation);
      const current = els.libraryRelationTypeSelect.value;
      els.libraryRelationTypeSelect.innerHTML = '<option value="">Sin relación</option>'
        + labelsApi.sortedOptions('relation', relationValues).map((option) => `<option value="${escapeHtml(option.value)}">${escapeHtml(option.label)}</option>`).join('');
      els.libraryRelationTypeSelect.value = current || '';
    }
  }

  // Fichas de la biblioteca abiertas (solo en memoria: al reabrir la app parten cerradas).
  const libraryExpandedIds = new Set();

  // El formulario "Nuevo ejercicio" / "Editar ejercicio" se muestra al pedirlo.
  function showLibraryExerciseForm() {
    if (!els.libraryExerciseForm) {
      return;
    }
    els.libraryExerciseForm.classList.remove('hidden');
    els.libraryExerciseForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderLibraryExerciseList() {
    if (!els.libraryExerciseList) {
      return;
    }
    if (els.libraryExerciseCount) {
      els.libraryExerciseCount.textContent = String((Array.isArray(state.exerciseLibrary) ? state.exerciseLibrary : []).filter((exercise) => exercise && exercise.active !== false).length);
    }
    // Búsqueda sin tildes ni mayúsculas, por nombre y por las etiquetas en español.
    const search = labelsApi.fold(els.librarySearch?.value || '');
    const pattern = String(els.libraryPatternFilter?.value || '');
    const muscle = String(els.libraryMuscleFilter?.value || '');
    const level = String(els.libraryTechnicalLevelFilter?.value || '');
    const searchable = (exercise) => labelsApi.fold([
      exercise.name, exercise.normalizedName,
      labelsApi.label('pattern', exercise.pattern), labelsApi.label('muscle', exercise.primaryMuscle),
      labelsApi.listLabel('muscle', exercise.secondaryMuscles), labelsApi.listLabel('equipment', exercise.equipments)
    ].join(' '));
    const exercises = (Array.isArray(state.exerciseLibrary) ? state.exerciseLibrary : [])
      .filter((exercise) => exercise && exercise.active !== false)
      .filter((exercise) => !search || searchable(exercise).includes(search))
      .filter((exercise) => !pattern || (exercise.pattern || '') === pattern)
      .filter((exercise) => !muscle || (exercise.primaryMuscle || '') === muscle)
      .filter((exercise) => !level || (exercise.technicalLevel || '') === level);

    els.libraryExerciseList.innerHTML = exercises.length
      ? exercises.map((exercise) => {
          const demand = getExerciseDemandSummary(exercise);
          const alternatives = findAlternativesForExercise(exercise);
          const baseName = findLibraryExerciseByName(exercise.baseExerciseId)?.name || '';
          const expanded = libraryExpandedIds.has(exercise.id);
          const image = exerciseImagesApi ? exerciseImagesApi.imageFor({ name: exercise.name, normalizedName: exercise.normalizedName }, null) : null;
          return `
        <div class="training-set-item library-exercise-item${expanded ? ' is-open' : ''}${image ? ' has-thumb' : ''}">
          ${image ? `<span class="library-thumb" data-library-thumb>${exerciseImagesApi.imgHtml(image)}</span>` : ''}
          <div class="library-exercise-main">
            <button class="library-exercise-toggle" type="button" data-library-exercise-toggle="${escapeHtml(exercise.id)}" aria-expanded="${expanded}">
              <strong>${escapeHtml(exercise.name || 'Ejercicio')}</strong>
              <span class="meta"> · ${escapeHtml(labelsApi.label('pattern', exercise.pattern || 'other'))} · ${escapeHtml(labelsApi.label('muscle', exercise.primaryMuscle || 'full_body'))}</span>
            </button>
            <div class="library-exercise-details"${expanded ? '' : ' hidden'}>
            <div class="meta">${escapeHtml(labelsApi.label('level', exercise.technicalLevel || 'beginner'))} · ${escapeHtml(labelsApi.label('loadType', exercise.loadType || 'external_load'))}</div>
            ${exercise.secondaryMuscles?.length ? `<div class="meta">Músculos secundarios: ${escapeHtml(labelsApi.listLabel('muscle', exercise.secondaryMuscles))}</div>` : ''}
            ${exercise.equipments?.length ? `<div class="meta">Equipamiento: ${escapeHtml(labelsApi.listLabel('equipment', exercise.equipments))}</div>` : ''}
            <div class="meta">Demanda articular: ${escapeHtml(formatJointDemand(demand))}</div>
            <div class="meta">${escapeHtml(exercise.description || 'Sin descripción')}</div>
            ${baseName ? `<div class="meta">Base: ${escapeHtml(baseName)}</div>` : ''}
            ${alternatives.length ? `<div class="meta library-alternatives">Alternativas — mismo patrón, menor demanda: ${alternatives.map((item) => escapeHtml(item.name)).join(' · ')}</div>` : '<div class="meta library-alternatives">Alternativas — mismo patrón, menor demanda: ninguna por debajo</div>'}
            </div>
          </div>
          <div class="inline-actions">
            <button class="ghost small" type="button" data-library-exercise-edit="${exercise.id}">Editar</button>
            <button class="danger small" type="button" data-library-exercise-delete="${exercise.id}">Eliminar</button>
          </div>
        </div>`;
        }).join('')
      : '<div class="muted">No hay ejercicios en la galería con esos filtros.</div>';

    renderExerciseLibraryOptions();
  }

  function setLibraryMessage(message, tone = 'neutral') {
    if (!els.libraryMessage) {
      return;
    }
    els.libraryMessage.textContent = message;
    els.libraryMessage.classList.toggle('ok', tone === 'ok');
    els.libraryMessage.classList.toggle('bad', tone === 'bad');
    els.libraryMessage.classList.toggle('warn', tone === 'warn');
    els.libraryMessage.classList.toggle('muted', tone === 'neutral');
  }

  // Texto libre de músculos secundarios y equipamiento: se muestra traducido. Si al guardar
  // no se tocó, se conserva exactamente lo guardado (no se reescribe nada).
  const libraryFreeTextOriginal = { secondaryMuscles: null, equipments: null };

  function setLibraryFormTitle(text) {
    if (els.libraryExerciseFormTitle) {
      els.libraryExerciseFormTitle.textContent = text;
    }
  }

  function resetLibraryExerciseForm() {
    setLibraryFormTitle('Nuevo ejercicio');
    libraryFreeTextOriginal.secondaryMuscles = null;
    libraryFreeTextOriginal.equipments = null;
    if (els.libraryExerciseIdInput) {
      els.libraryExerciseIdInput.value = '';
    }
    if (els.libraryExerciseNameInput) {
      els.libraryExerciseNameInput.value = '';
    }
    if (els.libraryExercisePatternSelect) {
      els.libraryExercisePatternSelect.value = 'squat';
    }
    if (els.libraryExercisePrimaryMuscleSelect) {
      els.libraryExercisePrimaryMuscleSelect.value = 'quadriceps';
    }
    if (els.libraryExerciseTechnicalLevelSelect) {
      els.libraryExerciseTechnicalLevelSelect.value = 'beginner';
    }
    if (els.libraryExerciseLoadTypeSelect) {
      els.libraryExerciseLoadTypeSelect.value = 'external_load';
    }
    if (els.libraryExerciseBackDemandSelect) {
      els.libraryExerciseBackDemandSelect.value = '0';
    }
    if (els.libraryExerciseShoulderDemandSelect) {
      els.libraryExerciseShoulderDemandSelect.value = '0';
    }
    if (els.libraryExerciseKneeDemandSelect) {
      els.libraryExerciseKneeDemandSelect.value = '0';
    }
    if (els.libraryExerciseHipDemandSelect) {
      els.libraryExerciseHipDemandSelect.value = '0';
    }
    if (els.libraryExerciseActiveSelect) {
      els.libraryExerciseActiveSelect.value = 'true';
    }
    if (els.libraryExercisePerSideInput) {
      els.libraryExercisePerSideInput.checked = false;
    }
    if (els.libraryExerciseDescriptionInput) {
      els.libraryExerciseDescriptionInput.value = '';
    }
    if (els.libraryExerciseVideoUrlInput) {
      els.libraryExerciseVideoUrlInput.value = '';
      els.libraryExerciseVideoUrlInput.setCustomValidity('');
    }
    if (els.libraryExerciseSecondaryMusclesInput) {
      els.libraryExerciseSecondaryMusclesInput.value = '';
    }
    if (els.libraryExerciseEquipmentsInput) {
      els.libraryExerciseEquipmentsInput.value = '';
    }
    if (els.libraryExerciseBaseInput) {
      els.libraryExerciseBaseInput.value = '';
    }
    if (els.libraryExerciseAlternativeGroupInput) {
      els.libraryExerciseAlternativeGroupInput.value = '';
    }
    if (els.libraryRelationTargetInput) {
      els.libraryRelationTargetInput.value = '';
    }
    if (els.libraryRelationTargetIdInput) {
      els.libraryRelationTargetIdInput.value = '';
    }
    if (els.libraryRelationTypeSelect) {
      els.libraryRelationTypeSelect.value = '';
    }
  }

  function editLibraryExercise(exerciseId) {
    const exercise = (Array.isArray(state.exerciseLibrary) ? state.exerciseLibrary : []).find((item) => item.id === exerciseId);
    if (!exercise) {
      return;
    }
    setLibraryFormTitle('Editar ejercicio');
    showLibraryExerciseForm();
    libraryFreeTextOriginal.secondaryMuscles = {
      shown: labelsApi.listLabel('muscle', exercise.secondaryMuscles),
      values: Array.isArray(exercise.secondaryMuscles) ? exercise.secondaryMuscles.slice() : []
    };
    libraryFreeTextOriginal.equipments = {
      shown: labelsApi.listLabel('equipment', exercise.equipments),
      values: Array.isArray(exercise.equipments) ? exercise.equipments.slice() : []
    };
    if (els.libraryExerciseIdInput) {
      els.libraryExerciseIdInput.value = exercise.id || '';
    }
    if (els.libraryExerciseNameInput) {
      els.libraryExerciseNameInput.value = exercise.name || '';
    }
    if (els.libraryExercisePatternSelect) {
      els.libraryExercisePatternSelect.value = exercise.pattern || 'squat';
    }
    if (els.libraryExercisePrimaryMuscleSelect) {
      els.libraryExercisePrimaryMuscleSelect.value = exercise.primaryMuscle || 'full_body';
    }
    if (els.libraryExerciseTechnicalLevelSelect) {
      els.libraryExerciseTechnicalLevelSelect.value = exercise.technicalLevel || 'beginner';
    }
    if (els.libraryExerciseLoadTypeSelect) {
      els.libraryExerciseLoadTypeSelect.value = exercise.loadType || 'external_load';
    }
    if (els.libraryExerciseBackDemandSelect) {
      els.libraryExerciseBackDemandSelect.value = String(exercise.jointDemand?.back || 0);
    }
    if (els.libraryExerciseShoulderDemandSelect) {
      els.libraryExerciseShoulderDemandSelect.value = String(exercise.jointDemand?.shoulder || 0);
    }
    if (els.libraryExerciseKneeDemandSelect) {
      els.libraryExerciseKneeDemandSelect.value = String(exercise.jointDemand?.knee || 0);
    }
    if (els.libraryExerciseHipDemandSelect) {
      els.libraryExerciseHipDemandSelect.value = String(exercise.jointDemand?.hip || 0);
    }
    if (els.libraryExerciseActiveSelect) {
      els.libraryExerciseActiveSelect.value = String(exercise.active !== false);
    }
    if (els.libraryExercisePerSideInput) {
      els.libraryExercisePerSideInput.checked = exercise.perSide === true;
    }
    if (els.libraryExerciseDescriptionInput) {
      els.libraryExerciseDescriptionInput.value = exercise.description || '';
    }
    if (els.libraryExerciseVideoUrlInput) {
      els.libraryExerciseVideoUrlInput.value = exercise.videoUrl || '';
      els.libraryExerciseVideoUrlInput.setCustomValidity('');
    }
    if (els.libraryExerciseSecondaryMusclesInput) {
      els.libraryExerciseSecondaryMusclesInput.value = labelsApi.listLabel('muscle', exercise.secondaryMuscles);
    }
    if (els.libraryExerciseEquipmentsInput) {
      els.libraryExerciseEquipmentsInput.value = labelsApi.listLabel('equipment', exercise.equipments);
    }
    if (els.libraryExerciseBaseInput) {
      els.libraryExerciseBaseInput.value = findLibraryExerciseById(exercise.baseExerciseId)?.name || '';
    }
    if (els.libraryExerciseAlternativeGroupInput) {
      els.libraryExerciseAlternativeGroupInput.value = exercise.alternativeGroupId || '';
    }
  }

  function readLibraryFreeText(field, kind, input) {
    const text = String(input?.value || '');
    const original = libraryFreeTextOriginal[field];
    if (original && text.trim() === original.shown.trim()) {
      return original.values.slice();
    }
    return labelsApi.listCodes(kind, text);
  }

  function saveLibraryExercise() {
    const name = String(els.libraryExerciseNameInput?.value || '').trim();
    if (!name) {
      setLibraryMessage('Ingresa un nombre para el ejercicio.', 'bad');
      return;
    }

    // Opcional, pero si se escribe debe ser https://. El aviso sale junto al campo porque
    // el mensaje de la biblioteca queda arriba del formulario, fuera de la vista.
    const videoInput = els.libraryExerciseVideoUrlInput;
    const videoText = String(videoInput?.value || '').trim();
    const videoUrl = publishCoreApi.safeVideoUrl(videoText);
    if (videoText && !videoUrl) {
      const videoMessage = 'El enlace del video debe ser una dirección completa que empiece con https://';
      setLibraryMessage(videoMessage, 'bad');
      videoInput.setCustomValidity(videoMessage);
      videoInput.reportValidity();
      return;
    }

    const existingId = String(els.libraryExerciseIdInput?.value || '').trim();
    const baseTarget = String(els.libraryExerciseBaseInput?.value || '').trim();
    const baseExercise = findLibraryExerciseByName(baseTarget);
    const targetRelationName = String(els.libraryRelationTargetInput?.value || '').trim();
    const relationTarget = findLibraryExerciseByName(targetRelationName);
    const relationType = String(els.libraryRelationTypeSelect?.value || '').trim();

    const normalized = dataApi.normalizeLibraryExercise({
      id: existingId || dataApi.createId('library-exercise'),
      name,
      normalizedName: name,
      description: String(els.libraryExerciseDescriptionInput?.value || '').trim(),
      videoUrl,
      pattern: String(els.libraryExercisePatternSelect?.value || 'other'),
      primaryMuscle: String(els.libraryExercisePrimaryMuscleSelect?.value || 'full_body'),
      secondaryMuscles: readLibraryFreeText('secondaryMuscles', 'muscle', els.libraryExerciseSecondaryMusclesInput),
      equipments: readLibraryFreeText('equipments', 'equipment', els.libraryExerciseEquipmentsInput),
      technicalLevel: String(els.libraryExerciseTechnicalLevelSelect?.value || 'beginner'),
      loadType: String(els.libraryExerciseLoadTypeSelect?.value || 'external_load'),
      jointDemand: {
        back: Number(els.libraryExerciseBackDemandSelect?.value || 0),
        shoulder: Number(els.libraryExerciseShoulderDemandSelect?.value || 0),
        knee: Number(els.libraryExerciseKneeDemandSelect?.value || 0),
        hip: Number(els.libraryExerciseHipDemandSelect?.value || 0)
      },
      active: String(els.libraryExerciseActiveSelect?.value || 'true') === 'true',
      // v0.9.64: "Por lado": valor por defecto al agregarlo a un programa.
      perSide: Boolean(els.libraryExercisePerSideInput?.checked),
      baseExerciseId: baseExercise?.id || '',
      alternativeGroupId: String(els.libraryExerciseAlternativeGroupInput?.value || '').trim() || (baseExercise ? `group-${baseExercise.id}` : ''),
      relations: relationType && relationTarget ? [{
        relatedExerciseId: relationTarget.id,
        relationType,
        notes: `Relación ${relationType} para ${name}`,
        relatedExerciseName: relationTarget.name
      }] : []
    });

    state.exerciseLibrary = (Array.isArray(state.exerciseLibrary) ? state.exerciseLibrary : []).filter((item) => item.id !== normalized.id);
    state.exerciseLibrary.unshift(normalized);
    persist();
    renderLibraryExerciseList();
    resetLibraryExerciseForm();
    setLibraryMessage('Ejercicio guardado en la biblioteca.', 'ok');
  }

  // "Agregar ejercicios desde un respaldo": solo agrega ejercicios que no existen (por id o
  // por nombre). No modifica los existentes ni toca clientes, programas o asignaciones.
  function closeLibraryImportModal() {
    document.getElementById('libraryImportModal')?.remove();
  }

  function handleLibraryImportFile(event) {
    const [file] = event.target.files || [];
    event.target.value = '';
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      let backupLibrary;
      try {
        const parsed = JSON.parse(reader.result);
        backupLibrary = Array.isArray(parsed) ? parsed : parsed?.exerciseLibrary;
        if (!Array.isArray(backupLibrary)) {
          throw new Error('sin biblioteca');
        }
      } catch (error) {
        setLibraryMessage('El archivo no es un respaldo con biblioteca de ejercicios.', 'bad');
        return;
      }
      showLibraryImportPreview(file.name, backupLibrary);
    };
    reader.readAsText(file);
  }

  function showLibraryImportPreview(fileName, backupLibrary) {
    const current = Array.isArray(state.exerciseLibrary) ? state.exerciseLibrary : [];
    const plan = dataApi.planLibraryAdditions(current, backupLibrary);
    const listItems = plan.toAdd.map((exercise) => `<li>${escapeHtml(exercise.name)} <span class="muted">· ${escapeHtml(labelsApi.label('muscle', exercise.primaryMuscle))}</span></li>`).join('');
    closeLibraryImportModal();
    const overlay = document.createElement('div');
    overlay.id = 'libraryImportModal';
    overlay.className = 'sync-modal';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = `
      <div class="sync-modal-card card">
        <h2>Agregar ejercicios desde un respaldo</h2>
        <p class="muted">Archivo: ${escapeHtml(fileName)} · ${backupLibrary.length} ejercicios en el respaldo · ${current.length} en tu biblioteca.</p>
        ${plan.toAdd.length
          ? `<p>Se agregarán <strong>${plan.toAdd.length}</strong> ejercicios nuevos:</p><ul class="library-import-list">${listItems}</ul>`
          : '<p>No hay ejercicios nuevos para agregar: todos ya están en tu biblioteca.</p>'}
        ${plan.skipped.length ? `<p class="muted">${plan.skipped.length} se omiten porque ya existen (por id o por nombre).</p>` : ''}
        <p class="muted">No se modifica ningún ejercicio existente y no se tocan clientes, programas ni asignaciones.</p>
        <div class="inline-actions">
          <button class="secondary" type="button" data-library-import-cancel>Cancelar</button>
          ${plan.toAdd.length ? `<button class="primary" type="button" data-library-import-confirm>Agregar ${plan.toAdd.length} ejercicios</button>` : ''}
        </div>
      </div>`;
    document.body.appendChild(overlay);
    overlay.querySelector('[data-library-import-cancel]').focus();
    overlay.querySelector('[data-library-import-cancel]').addEventListener('click', closeLibraryImportModal);
    overlay.querySelector('[data-library-import-confirm]')?.addEventListener('click', () => {
      // Se recalcula sobre la biblioteca actual por si cambió mientras la ventana estaba abierta.
      const latest = Array.isArray(state.exerciseLibrary) ? state.exerciseLibrary : [];
      const finalPlan = dataApi.planLibraryAdditions(latest, backupLibrary);
      state.exerciseLibrary = latest.concat(finalPlan.toAdd);
      persist();
      renderLibraryExerciseList();
      closeLibraryImportModal();
      setLibraryMessage(`Se agregaron ${finalPlan.toAdd.length} ejercicios a la biblioteca.`, 'ok');
    });
  }

  function setProgramImportMessage(message, tone = 'neutral') {
    if (!els.programImportMessage) {
      return;
    }
    els.programImportMessage.textContent = message;
    els.programImportMessage.className = `notice${tone === 'neutral' ? '' : ` ${tone}`}`;
  }

  function closeProgramImportModal() {
    document.getElementById('programImportModal')?.remove();
  }

  function planProgramImportFrom(rawText) {
    return programImportApi.planProgramImport(rawText, state.exerciseLibrary, {
      createId: dataApi.createId,
      fold: labelsApi.fold,
      categorize: labelsApi.routineCategory,
      normalizeProgram: dataApi.normalizeTrainingProgram
    });
  }

  function handleProgramImportFile(event) {
    const [file] = event.target.files || [];
    event.target.value = '';
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const plan = planProgramImportFrom(reader.result);
      if (plan.error) {
        closeProgramImportModal();
        setProgramImportMessage(`No se importó nada. ${plan.error}`, 'bad');
        return;
      }
      setProgramImportMessage('');
      showProgramImportPreview(file.name, reader.result, plan.preview);
    };
    reader.onerror = () => setProgramImportMessage('No se pudo leer el archivo. No se importó nada.', 'bad');
    reader.readAsText(file);
  }

  function showProgramImportPreview(fileName, rawText, preview) {
    closeProgramImportModal();
    const exercisesLabel = (count) => `${count} ${count === 1 ? 'ejercicio' : 'ejercicios'}`;
    const circuitsLabel = (count) => `${count} ${count === 1 ? 'circuito' : 'circuitos'}`;
    // v0.9.45: cada circuito en su lugar del día (at = ejercicios antes), con sus estaciones.
    const circuitMarkup = (item) => `<li class="program-import-circuit" data-program-import-circuit><strong>${escapeHtml(circuitsApi ? circuitsApi.formatTitle(item.block) : 'CIRCUITO')}</strong>${item.block.name ? ` <span class="muted">· ${escapeHtml(item.block.name)}</span>` : ''}
          <ul>${(item.block.stations || []).map((station, index) => `<li>${escapeHtml(circuitsApi ? circuitsApi.formatStation(station) : station.name)}${item.stations[index]?.linked ? '' : ' <span class="muted">· texto libre</span>'}</li>`).join('')}</ul></li>`;
    const daysMarkup = preview.days.map((day) => {
      const circuits = Array.isArray(day.circuits) ? day.circuits : [];
      const exerciseMarkup = (exercise) => `<li>${exercise.superset ? `<span class="pill">${escapeHtml(exercise.superset)}</span> ` : ''}${escapeHtml(exercise.name)} <span class="muted">· ${exercise.sets} × ${exercise.seconds !== undefined ? `${escapeHtml(exercise.seconds ?? '—')} s` : exercise.reps === null ? 'sin repeticiones' : escapeHtml(exercise.reps)}</span>${exercise.linked ? '' : ' <span class="pill">no está en la galería</span>'}</li>`;
      const items = [];
      day.exercises.forEach((exercise, index) => {
        circuits.filter((item) => item.at === index).forEach((item) => items.push(circuitMarkup(item)));
        items.push(exerciseMarkup(exercise));
      });
      circuits.filter((item) => item.at >= day.exercises.length).forEach((item) => items.push(circuitMarkup(item)));
      return `
      <li><strong>${escapeHtml(day.name)}</strong> · ${exercisesLabel(day.exercises.length)}${circuits.length ? ` · ${circuitsLabel(circuits.length)}` : ''}
        <ul>${items.join('')}</ul>
      </li>`;
    }).join('');
    const missingMarkup = preview.missing.length
      ? `<p><strong>${exercisesLabel(preview.missing.length)}</strong> ${preview.missing.length === 1 ? 'no está en la galería y quedará' : 'no están en la galería y quedarán'} sin enlace (no se crean): ${preview.missing.map((name) => escapeHtml(name)).join(', ')}.</p>`
      : '<p>Todos los ejercicios están en la galería.</p>';
    const overlay = document.createElement('div');
    overlay.id = 'programImportModal';
    overlay.className = 'sync-modal';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = `
      <div class="sync-modal-card card">
        <h2>Importar programa</h2>
        <p class="muted">Archivo: ${escapeHtml(fileName)}</p>
        <p><strong>${escapeHtml(preview.name)}</strong> · ${preview.durationWeeks} semanas · ${preview.days.length} ${preview.days.length === 1 ? 'día' : 'días'} · ${exercisesLabel(preview.exerciseCount)}${preview.circuitCount ? ` · ${circuitsLabel(preview.circuitCount)}` : ''}</p>
        <ul class="library-import-list program-import-days">${daysMarkup}</ul>
        ${missingMarkup}
        <p class="muted">Se agrega como programa nuevo, sin alumnos. No se modifica ningún programa, asignación, cliente ni la galería.</p>
        <div class="inline-actions">
          <button class="secondary" type="button" data-program-import-cancel>Cancelar</button>
          <button class="primary" type="button" data-program-import-confirm>Agregar programa</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    overlay.querySelector('[data-program-import-cancel]').focus();
    overlay.querySelector('[data-program-import-cancel]').addEventListener('click', closeProgramImportModal);
    overlay.querySelector('[data-program-import-confirm]').addEventListener('click', () => {
      // Se rearma sobre la galería actual por si cambió mientras la ventana estaba abierta.
      const plan = planProgramImportFrom(rawText);
      closeProgramImportModal();
      if (plan.error) {
        setProgramImportMessage(`No se importó nada. ${plan.error}`, 'bad');
        return;
      }
      try {
        ensureTrainingsV08State();
        state.trainingsV08 = programImportApi.addImportedProgram(state.trainingsV08, plan.program);
        persist();
      } catch (error) {
        console.error(error);
        setProgramImportMessage('No se pudo agregar el programa. No se importó nada.', 'bad');
        return;
      }
      renderProgramsList();
      setProgramImportMessage(`Programa "${plan.program.name}" agregado sin alumnos. Ábrelo y toca "Asignar" para asignarlo.`, 'ok');
    });
  }

  async function deleteLibraryExerciseById(exerciseId) {
    const library = Array.isArray(state.exerciseLibrary) ? state.exerciseLibrary : [];
    const match = library.find((item) => item.id === exerciseId);
    if (!match) {
      return;
    }

    if (isCloudSessionActive() && cloudDataApi && typeof cloudDataApi.deleteLibraryExercise === 'function') {
      const response = await cloudDataApi.deleteLibraryExercise(exerciseId);
      if (response && response.error) {
        throw new Error(response.error.message || response.error || 'No se pudo eliminar en Cloud');
      }
    }

    // Solo ESE ejercicio queda inactivo; los demás no se tocan. No se borra: los programas,
    // el armador, el ejercicio base y las relaciones lo referencian por su id.
    state.exerciseLibrary = library.map((item) => (item.id === exerciseId ? { ...item, active: false } : item));
    persist();
    renderLibraryExerciseList();
    setLibraryMessage(`"${match.name || 'Ejercicio'}" eliminado de la biblioteca.`, 'ok');
  }

  function renderTemplateList() {
    if (!els.templateList) {
      return;
    }
    const templates = (state.trainingsV08.plans || []).map((template, index) => normalizeTrainingPlan(template, index));
    const selectedTemplateId = trainingUi.editingTemplateId;
    const selectedClientId = trainingUi.selectedClientId;
    if (els.sessionTemplateId) {
      els.sessionTemplateId.innerHTML = templates.length
        ? templates.map((template) => `<option value="${template.id}">${escapeHtml(template.name)} · ${template.exercises.length} ejercicios</option>`).join('')
        : '<option value="">No hay plantillas</option>';
      els.sessionTemplateId.disabled = !templates.length;
      // "Crear desde / Plantilla" solo aparece cuando hay plantillas.
      document.getElementById('sessionTemplateRow')?.classList.toggle('hidden', !templates.length);
      if (!templates.length && els.sessionCreateMode) {
        els.sessionCreateMode.value = 'scratch';
      }
    }

    els.templateList.innerHTML = templates.length
      ? templates.map((template) => `
        <div class="training-set-item ${template.id === selectedTemplateId ? 'is-active' : ''}">
          <div>
            <strong>${escapeHtml(template.name)}</strong>
            <div class="meta">${template.exercises.length} ejercicios</div>
            <div class="meta">${escapeHtml(template.notes || '')}</div>
          </div>
          <div class="inline-actions">
            <button class="secondary small" type="button" data-template-use="${template.id}">USAR</button>
            <button class="ghost small" type="button" data-template-edit="${template.id}">EDITAR</button>
            <button class="ghost small" type="button" data-template-duplicate="${template.id}">DUPLICAR</button>
            <button class="danger small" type="button" data-template-delete="${template.id}">ELIMINAR</button>
          </div>
        </div>`).join('')
      : '<div class="muted">No hay plantillas guardadas.</div>';

    const template = selectedTemplateId ? getTemplateById(selectedTemplateId) : null;
    renderTemplateExercises(template);

    if (els.templateAssignDateInput && !els.templateAssignDateInput.value) {
      els.templateAssignDateInput.value = getTodayLocalDate();
    }
    if (els.assignTemplateBtn) {
      const canAssign = Boolean(template && selectedClientId);
      els.assignTemplateBtn.disabled = !canAssign;
    }
  }

  function loadTemplateIntoForm(templateId) {
    const template = getTemplateById(templateId);
    if (!template) {
      return;
    }
    trainingUi.editingTemplateId = template.id;
    if (els.templateIdInput) {
      els.templateIdInput.value = template.id;
    }
    if (els.templateNameInput) {
      els.templateNameInput.value = template.name || '';
    }
    if (els.templateNotesInput) {
      els.templateNotesInput.value = template.notes || '';
    }
    clearTemplateExerciseForm();
    setTemplateMessage(`Editando plantilla: ${template.name}`, 'neutral');
  }

  async function saveTemplate() {
    const name = String(els.templateNameInput?.value || '').trim();
    if (!name) {
      setTemplateMessage('Ingresa un nombre para la plantilla.', 'bad');
      return;
    }

    const baseTemplate = trainingUi.editingTemplateId ? getTemplateById(trainingUi.editingTemplateId) : null;
    const template = buildTemplatePayload(baseTemplate);
    const templates = (state.trainingsV08.plans || []).filter((item) => item.id !== template.id);
    templates.unshift(template);
    state.trainingsV08.plans = templates;

    if (isCloudSessionActive()) {
      const cloudResult = await persistTemplateToCloud(template);
      if (!cloudResult.ok) {
        setTemplateMessage(cloudResult.error || 'No se pudo guardar plantilla en Cloud.', 'bad');
        return;
      }
      await refreshTrainingsV08FromCloud();
    } else {
      persist();
    }

    trainingUi.editingTemplateId = template.id;
    if (els.templateIdInput) {
      els.templateIdInput.value = template.id;
    }
    setTemplateMessage('Plantilla guardada correctamente.', 'ok');
    renderTemplateList();
  }

  async function saveTemplateExercise() {
    if (!trainingUi.editingTemplateId) {
      setTemplateMessage('Primero selecciona o crea una plantilla.', 'warn');
      return;
    }
    const template = getTemplateById(trainingUi.editingTemplateId);
    if (!template) {
      setTemplateMessage('Plantilla no encontrada.', 'bad');
      return;
    }

    const exerciseName = String(els.templateExerciseNameInput?.value || '').trim();
    if (!exerciseName) {
      setTemplateMessage('Ingresa nombre del ejercicio.', 'bad');
      return;
    }

    const exerciseId = String(els.templateExerciseIdInput?.value || trainingUi.editingTemplateExerciseId || '').trim();
    const plannedSets = Math.max(1, Number(els.templateExerciseSetsInput?.value || 1));
    const plannedRepMin = Math.max(1, Number(els.templateExerciseRepMinInput?.value || 1));
    const plannedRepMax = Math.max(plannedRepMin, Number(els.templateExerciseRepMaxInput?.value || plannedRepMin));
    const targetWeight = Math.max(0, readDecimal(els.templateExerciseWeightInput?.value, 0));
    const restSeconds = Math.max(1, Number(els.templateExerciseRestInput?.value || 90));
    const coachNotes = String(els.templateExerciseNotesInput?.value || '').trim();

    const exercises = normalizeTemplateExercises(template.exercises || []);
    const existing = exerciseId ? exercises.find((item) => item.id === exerciseId) : null;
    if (existing) {
      existing.exerciseName = exerciseName;
      existing.plannedSets = plannedSets;
      existing.plannedRepMin = plannedRepMin;
      existing.plannedRepMax = plannedRepMax;
      existing.targetWeight = targetWeight;
      existing.restSeconds = restSeconds;
      existing.coachNotes = coachNotes;
    } else {
      exercises.push(createTemplateExerciseFromSource({
        id: dataApi.createId('tpl-exercise'),
        exerciseName,
        plannedSets,
        plannedRepMin,
        plannedRepMax,
        targetWeight,
        restSeconds,
        coachNotes,
        order: exercises.length + 1
      }, exercises.length));
    }

    template.exercises = normalizeTemplateExercises(exercises);
    clearTemplateExerciseForm();

    if (isCloudSessionActive()) {
      const cloudResult = await persistTemplateToCloud(template);
      if (!cloudResult.ok) {
        setTemplateMessage(cloudResult.error || 'No se pudo sincronizar ejercicio de plantilla.', 'bad');
        return;
      }
    }

    if (!isCloudSessionActive()) {
      persist();
    } else {
      render();
    }
    setTemplateMessage('Ejercicio de plantilla guardado.', 'ok');
    renderTemplateList();
  }

  async function assignTemplateToSelectedClient(templateId) {
    const clientId = trainingUi.selectedClientId || '';
    if (!clientId) {
      setTemplateMessage('Selecciona un cliente activo para asignar plantilla.', 'warn');
      return;
    }
    const template = getTemplateById(templateId || trainingUi.editingTemplateId);
    if (!template) {
      setTemplateMessage('Selecciona una plantilla para asignar.', 'warn');
      return;
    }

    const date = els.templateAssignDateInput?.value || els.routineDate?.value || getTodayLocalDate();
    const session = cloneSessionFromTemplate(template, clientId, date);
    state.trainingsV08.sessions.push(session);
    setActiveSessionForClient(clientId, session.id);

    if (isCloudSessionActive()) {
      const syncResult = await syncSessionToCloud(session);
      if (!syncResult.ok) {
        setTemplateMessage(syncResult.error || 'No se pudo crear sesión desde plantilla en Cloud.', 'bad');
        return;
      }
      await refreshTrainingsV08FromCloud();
      setTemplateMessage('Plantilla asignada. Sesión creada en Cloud.', 'ok');
      return;
    }

    persist();
    setTemplateMessage('Plantilla asignada. Sesión creada.', 'ok');
  }

  async function duplicateSessionForSelectedClient() {
    const sourceSession = getCurrentTrainingSession();
    if (!sourceSession) {
      if (els.routineMessage) {
        els.routineMessage.textContent = 'Selecciona una sesión para duplicar.';
      }
      return;
    }
    const duplicateDate = els.routineDate?.value || getTodayLocalDate();
    const copy = cloneSessionPlanning(sourceSession, duplicateDate);
    state.trainingsV08.sessions.push(copy);
    setActiveSessionForClient(sourceSession.clientId, copy.id);

    if (isCloudSessionActive()) {
      const syncResult = await syncSessionToCloud(copy);
      if (!syncResult.ok) {
        if (els.routineMessage) {
          els.routineMessage.textContent = syncResult.error || 'No se pudo duplicar sesión en Cloud.';
        }
        return;
      }
      if (els.routineMessage) {
        els.routineMessage.textContent = 'Sesión duplicada y sincronizada en Cloud.';
      }
      renderTrainings();
      return;
    }

    if (els.routineMessage) {
      els.routineMessage.textContent = 'Sesión duplicada.';
    }
    persist();
  }

  async function saveCurrentSessionAsTemplate() {
    const session = getCurrentTrainingSession();
    if (!session) {
      if (els.routineMessage) {
        els.routineMessage.textContent = 'Selecciona una sesión para guardar como plantilla.';
      }
      return;
    }

    const suggestedName = String(session.title || '').trim() || 'Plantilla de entrenamiento';
    const templateName = window.prompt('Nombre de la plantilla', suggestedName);
    if (!templateName) {
      return;
    }

    const template = normalizeTrainingPlan({
      id: dataApi.createId('tx-plan'),
      clientId: session.clientId,
      name: templateName,
      notes: session.notes || '',
      active: true,
      exercises: getSessionExercises(session).map((exercise, index) => createTemplateExerciseFromSource(exercise, index))
    });

    state.trainingsV08.plans = [template, ...(state.trainingsV08.plans || [])];

    if (isCloudSessionActive()) {
      const cloudResult = await persistTemplateToCloud(template);
      if (!cloudResult.ok) {
        if (els.routineMessage) {
          els.routineMessage.textContent = cloudResult.error || 'No se pudo guardar plantilla en Cloud.';
        }
        return;
      }
      await refreshTrainingsV08FromCloud();
    } else {
      persist();
    }

    loadTemplateIntoForm(template.id);
    renderTemplateList();
    if (els.routineMessage) {
      els.routineMessage.textContent = 'Sesión guardada como plantilla.';
    }
  }

  function editTemplateExercise(exerciseId) {
    const template = getTemplateById(trainingUi.editingTemplateId);
    if (!template) {
      return;
    }
    const exercise = normalizeTemplateExercises(template.exercises || []).find((item) => item.id === exerciseId);
    if (!exercise) {
      return;
    }
    trainingUi.editingTemplateExerciseId = exercise.id;
    if (els.templateExerciseIdInput) {
      els.templateExerciseIdInput.value = exercise.id;
    }
    if (els.templateExerciseNameInput) {
      els.templateExerciseNameInput.value = exercise.exerciseName;
    }
    if (els.templateExerciseNotesInput) {
      els.templateExerciseNotesInput.value = exercise.coachNotes || '';
    }
    if (els.templateExerciseSetsInput) {
      els.templateExerciseSetsInput.value = String(exercise.plannedSets);
    }
    if (els.templateExerciseRepMinInput) {
      els.templateExerciseRepMinInput.value = String(exercise.plannedRepMin);
    }
    if (els.templateExerciseRepMaxInput) {
      els.templateExerciseRepMaxInput.value = String(exercise.plannedRepMax);
    }
    if (els.templateExerciseWeightInput) {
      els.templateExerciseWeightInput.value = showDecimal(exercise.targetWeight || 0);
    }
    if (els.templateExerciseRestInput) {
      els.templateExerciseRestInput.value = String(exercise.restSeconds);
    }
  }

  async function moveTemplateExercise(exerciseId, direction) {
    const template = getTemplateById(trainingUi.editingTemplateId);
    if (!template) {
      return;
    }
    const exercises = normalizeTemplateExercises(template.exercises || []);
    const currentIndex = exercises.findIndex((item) => item.id === exerciseId);
    if (currentIndex < 0) {
      return;
    }
    const nextIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (nextIndex < 0 || nextIndex >= exercises.length) {
      return;
    }
    const [item] = exercises.splice(currentIndex, 1);
    exercises.splice(nextIndex, 0, item);
    template.exercises = normalizeTemplateExercises(exercises);

    if (isCloudSessionActive()) {
      const cloudResult = await persistTemplateToCloud(template);
      if (!cloudResult.ok) {
        setTemplateMessage(cloudResult.error || 'No se pudo ordenar la plantilla en Cloud.', 'bad');
        return;
      }
    }

    if (!isCloudSessionActive()) {
      persist();
    } else {
      render();
    }
    renderTemplateList();
  }

  async function deleteTemplateExercise(exerciseId) {
    const template = getTemplateById(trainingUi.editingTemplateId);
    if (!template) {
      return;
    }
    template.exercises = normalizeTemplateExercises(template.exercises || []).filter((item) => item.id !== exerciseId);
    clearTemplateExerciseForm();

    if (isCloudSessionActive()) {
      const cloudResult = await persistTemplateToCloud(template);
      if (!cloudResult.ok) {
        setTemplateMessage(cloudResult.error || 'No se pudo eliminar ejercicio en Cloud.', 'bad');
        return;
      }
    }

    if (!isCloudSessionActive()) {
      persist();
    } else {
      render();
    }
    renderTemplateList();
  }

  async function duplicateTemplate(templateId) {
    const source = getTemplateById(templateId);
    if (!source) {
      return;
    }
    const copy = normalizeTrainingPlan({
      id: dataApi.createId('tx-plan'),
      clientId: trainingUi.selectedClientId || source.clientId,
      name: `${source.name} copia`,
      notes: source.notes,
      active: source.active,
      exercises: normalizeTemplateExercises(source.exercises || []).map((exercise, index) => ({
        ...exercise,
        id: dataApi.createId('tpl-exercise'),
        order: index + 1
      }))
    });
    state.trainingsV08.plans = [copy, ...(state.trainingsV08.plans || [])];

    if (isCloudSessionActive()) {
      const cloudResult = await persistTemplateToCloud(copy);
      if (!cloudResult.ok) {
        setTemplateMessage(cloudResult.error || 'No se pudo duplicar plantilla en Cloud.', 'bad');
        return;
      }
      await refreshTrainingsV08FromCloud();
    } else {
      persist();
    }

    loadTemplateIntoForm(copy.id);
    renderTemplateList();
  }

  async function deleteTemplate(templateId) {
    state.trainingsV08.plans = (state.trainingsV08.plans || []).filter((template) => template.id !== templateId);
    if (trainingUi.editingTemplateId === templateId) {
      resetTemplateDraft();
    }

    if (isCloudSessionActive()) {
      const cloudResult = await removeTemplateFromCloud(templateId);
      if (!cloudResult.ok) {
        setTemplateMessage(cloudResult.error || 'No se pudo eliminar plantilla en Cloud.', 'bad');
        return;
      }
      await refreshTrainingsV08FromCloud();
    } else {
      persist();
    }

    setTemplateMessage('Plantilla eliminada.', 'ok');
    renderTemplateList();
  }

  function sortSessionsByDateAsc(sessions) {
    return sessions.slice().sort((a, b) => {
      const timeA = new Date(`${a.date || '1970-01-01'}T00:00:00`).getTime();
      const timeB = new Date(`${b.date || '1970-01-01'}T00:00:00`).getTime();
      return timeA - timeB;
    });
  }

  function getSessionExercises(session) {
    return Array.isArray(session?.exercises) ? session.exercises : [];
  }

  function getTrainingExercisesByClientExercise(clientId, exerciseName, options = {}) {
    const normalizedExercise = String(exerciseName || '').trim().toLowerCase();
    if (!normalizedExercise) {
      return [];
    }

    const ignoreSessionId = options.ignoreSessionId || '';
    const sessions = sortSessionsByDateAsc(getTrainingSessionsByClient(clientId));
    const matches = [];
    sessions.forEach((session) => {
      if (ignoreSessionId && session.id === ignoreSessionId) {
        return;
      }
      getSessionExercises(session).forEach((exercise) => {
        const currentName = String(exercise.exerciseName || '').trim().toLowerCase();
        if (currentName === normalizedExercise) {
          matches.push({ session, exercise });
        }
      });
    });
    return matches;
  }

  function getExerciseOptionsForClient(clientId) {
    const sessions = getTrainingSessionsByClient(clientId);
    const unique = new Map();
    sessions.forEach((session) => {
      getSessionExercises(session).forEach((exercise) => {
        const key = String(exercise.exerciseName || '').trim().toLowerCase();
        if (!key) {
          return;
        }
        if (!unique.has(key)) {
          unique.set(key, exercise.exerciseName);
        }
      });
    });
    return Array.from(unique.values());
  }

  function getExerciseSets(exercise) {
    return Array.isArray(exercise?.sets) ? exercise.sets : [];
  }

  function getSetType(setEntry) {
    const rawType = String(setEntry?.setType || setEntry?.set_type || 'S').trim().toUpperCase();
    if (rawType === 'A' || rawType === 'T' || rawType === 'S') {
      return rawType;
    }
    return 'S';
  }

  // Regla única de conteo: un ejercicio se compara contra sus series planificadas contando
  // solo las efectivas (S). Las aproximaciones (A) y las "T" nunca completan ni bloquean.
  // Por defecto cuenta las hechas; { onlyCompleted: false } cuenta todas las registradas.
  function countExerciseSets(exercise, { type = 'S', onlyCompleted = true } = {}) {
    return getExerciseSets(exercise)
      .filter((setEntry) => getSetType(setEntry) === type && (!onlyCompleted || setEntry.completed !== false))
      .length;
  }

  // Etiqueta de una serie guardada: las efectivas "Serie N de M" (N y M cuentan solo
  // efectivas) y las aproximaciones "Aproximación N". Las "T" conservan su número.
  function getSetDisplayLabel(exercise, setEntry) {
    const type = getSetType(setEntry);
    const plannedSets = Math.max(1, Number(exercise?.plannedSets || 1));
    if (type === 'T') {
      return `Serie ${Number(setEntry?.setNumber || 0)}`;
    }
    const position = getExerciseSets(exercise)
      .filter((item) => getSetType(item) === type && Number(item.setNumber || 0) <= Number(setEntry?.setNumber || 0))
      .length;
    return type === 'A' ? `Aproximación ${position}` : `Serie ${position} de ${plannedSets}`;
  }

  // Etiqueta de la serie que toca registrar (o de la que se está corrigiendo).
  function getNextSetLabel(exercise, editingSetNumber) {
    const editingSet = editingSetNumber
      ? getExerciseSets(exercise).find((setEntry) => Number(setEntry.setNumber || 0) === Number(editingSetNumber))
      : null;
    if (editingSet) {
      return getSetDisplayLabel(exercise, editingSet);
    }
    const plannedSets = Math.max(1, Number(exercise?.plannedSets || 1));
    return `Serie ${Math.min(countExerciseSets(exercise, { onlyCompleted: false }) + 1, plannedSets)} de ${plannedSets}`;
  }

  function isEffectiveSet(setEntry) {
    const reps = Number(setEntry?.reps || 0);
    return setEntry?.completed !== false && getSetType(setEntry) === 'S' && Number.isFinite(reps) && reps > 0;
  }

  function getEffectiveExerciseSets(exercise) {
    return getExerciseSets(exercise)
      .filter((setEntry) => isEffectiveSet(setEntry))
      .sort((a, b) => Number(a.setNumber || 0) - Number(b.setNumber || 0));
  }

  function summarizeExecutionWeight(execution) {
    if (!execution || !execution.sets.length) {
      return 'Sin registro';
    }
    const uniqueWeights = Array.from(new Set(execution.sets
      .map((setEntry) => Number(setEntry.weight || 0))
      .filter((weight) => Number.isFinite(weight) && weight >= 0)));
    if (!uniqueWeights.length) {
      return 'Sin registro';
    }
    if (uniqueWeights.length === 1) {
      return `${uniqueWeights[0]} kg`;
    }
    return `${uniqueWeights[0]}-${uniqueWeights[uniqueWeights.length - 1]} kg`;
  }

  function summarizeExecutionReps(execution) {
    if (!execution || !execution.sets.length) {
      return 'Sin registro';
    }
    return execution.sets.map((setEntry) => (setEntry.reps === null || setEntry.reps === undefined ? '—' : `${Number(setEntry.reps)}`)).join('/');
  }

  function buildExecutionSnapshot(exercise) {
    const sets = getEffectiveExerciseSets(exercise);
    const totalReps = sets.reduce((sum, setEntry) => sum + Number(setEntry.reps || 0), 0);
    const averageWeight = sets.length
      ? sets.reduce((sum, setEntry) => sum + Number(setEntry.weight || 0), 0) / sets.length
      : 0;
    return {
      sets,
      totalReps,
      averageWeight
    };
  }

  function getLastValidExerciseExecution(clientId, exerciseName, options = {}) {
    const matches = getTrainingExercisesByClientExercise(clientId, exerciseName, options);
    for (let index = matches.length - 1; index >= 0; index -= 1) {
      const candidate = matches[index];
      const snapshot = buildExecutionSnapshot(candidate.exercise);
      if (snapshot.sets.length) {
        return {
          session: candidate.session,
          exercise: candidate.exercise,
          snapshot
        };
      }
    }
    return null;
  }

  function compareExerciseSnapshots(previousSnapshot, currentSnapshot) {
    if (!previousSnapshot || !previousSnapshot.sets.length || !currentSnapshot || !currentSnapshot.sets.length) {
      return {
        status: 'no_data',
        headline: 'Sin comparación previa'
      };
    }

    const previousBySetNumber = new Map(previousSnapshot.sets.map((setEntry) => [Number(setEntry.setNumber || 0), setEntry]));
    const comparablePairs = currentSnapshot.sets
      .map((currentSet) => {
        const previousSet = previousBySetNumber.get(Number(currentSet.setNumber || 0));
        return previousSet ? { previousSet, currentSet } : null;
      })
      .filter(Boolean);

    const previousTotalReps = Number(previousSnapshot.totalReps || 0);
    const currentTotalReps = Number(currentSnapshot.totalReps || 0);
    const totalRepsImproved = currentTotalReps > previousTotalReps;
    const totalRepsWorse = currentTotalReps < previousTotalReps;

    const previousAverageWeight = Number(previousSnapshot.averageWeight || 0);
    const currentAverageWeight = Number(currentSnapshot.averageWeight || 0);
    const loadImproved = currentAverageWeight > previousAverageWeight;
    const loadWorse = currentAverageWeight < previousAverageWeight;

    const setRepsImproved = comparablePairs.length > 0
      && comparablePairs.every(({ currentSet, previousSet }) => Number(currentSet.reps || 0) >= Number(previousSet.reps || 0))
      && comparablePairs.some(({ currentSet, previousSet }) => Number(currentSet.reps || 0) > Number(previousSet.reps || 0));

    if ((loadImproved && !totalRepsWorse) || (!loadWorse && (totalRepsImproved || setRepsImproved))) {
      return {
        status: 'improved',
        headline: 'Mejora de rendimiento'
      };
    }

    if (loadWorse && !totalRepsImproved) {
      return {
        status: 'worse',
        headline: 'Rendimiento por debajo de la sesión anterior'
      };
    }

    return {
      status: 'stable',
      headline: 'Rendimiento estable respecto a la sesión anterior'
    };
  }

  function buildProgressionSuggestion(exercise, currentSnapshot) {
    const minReps = Math.max(1, Number(exercise?.plannedRepMin || 1));
    const maxReps = Math.max(minReps, Number(exercise?.plannedRepMax || minReps));
    const sets = currentSnapshot?.sets || [];
    if (!sets.length) {
      return null;
    }

    const anyBelowMin = sets.some((setEntry) => Number(setEntry.reps || 0) < minReps);
    const allAtOrAboveMax = sets.every((setEntry) => Number(setEntry.reps || 0) >= maxReps);

    if (anyBelowMin) {
      return {
        code: 'OBSERVAR',
        badge: '⚠ OBSERVAR',
        message: 'Rendimiento por debajo del objetivo. No aumentar carga automáticamente.'
      };
    }

    if (allAtOrAboveMax) {
      return {
        code: 'PROGRESAR',
        badge: '↑ PROGRESAR',
        message: 'Sugerencia: aumentar ligeramente la carga en la próxima sesión.'
      };
    }

    return {
      code: 'MANTENER',
      badge: '= MANTENER',
      message: 'Sugerencia: mantener la carga e intentar aumentar repeticiones.'
    };
  }

  function getExerciseCompletionFeedback(clientId, exercise, currentSessionId) {
    const currentSnapshot = buildExecutionSnapshot(exercise);
    if (!currentSnapshot.sets.length) {
      return null;
    }

    const previousExecution = getLastValidExerciseExecution(clientId, exercise.exerciseName, {
      ignoreSessionId: currentSessionId
    });
    const previousSnapshot = previousExecution?.snapshot || null;
    const comparison = compareExerciseSnapshots(previousSnapshot, currentSnapshot);
    const suggestion = buildProgressionSuggestion(exercise, currentSnapshot);

    return {
      comparison,
      suggestion,
      previousExecution,
      currentSnapshot
    };
  }

  function getBestWeightForExercise(clientId, exerciseName, options = {}) {
    const matches = getTrainingExercisesByClientExercise(clientId, exerciseName, options);
    const weights = [];
    matches.forEach(({ exercise }) => {
      getExerciseSets(exercise).forEach((setEntry) => {
        const weight = Number(setEntry.weight || 0);
        if (Number.isFinite(weight) && weight > 0) {
          weights.push(weight);
        }
      });
    });
    return weights.length ? Math.max(...weights) : 0;
  }

  // v0.9.55: recalcula la marca "Posible nuevo récord" (personalRecord) de todas las series de un alumno
  // en un ejercicio, con la misma regla del editor de series (saveTrainingSetEntry): peso > mejor peso de
  // las sesiones anteriores (getTrainingExercisesByClientExercise, en orden de fecha) y peso > 0.
  // La usa "Revisar pesos" al corregir, para que un peso falso no quede como récord. Los récords de la
  // ficha y Progreso se calculan en vivo desde los pesos y se corrigen solos. Devuelve cuántas cambió.
  function recomputeExercisePersonalRecords(clientId, exerciseName) {
    let best = 0;
    let changed = 0;
    let currentSessionId = null;
    let sessionBest = 0;
    getTrainingExercisesByClientExercise(clientId, exerciseName).forEach(({ session, exercise }) => {
      if (session.id !== currentSessionId) {
        best = Math.max(best, sessionBest);
        sessionBest = 0;
        currentSessionId = session.id;
      }
      getExerciseSets(exercise).forEach((setEntry) => {
        const weight = Number(setEntry.weight || 0);
        const isPr = Number.isFinite(weight) && weight > best && weight > 0;
        if (Boolean(setEntry.personalRecord) !== isPr) {
          setEntry.personalRecord = isPr;
          changed += 1;
        }
        if (Number.isFinite(weight) && weight > 0) {
          sessionBest = Math.max(sessionBest, weight);
        }
      });
    });
    return changed;
  }

  function buildLastSessionSummary(clientId, exerciseName, options = {}) {
    if (!clientId || !exerciseName) {
      return 'Sin registro anterior';
    }

    const previousExecution = getLastValidExerciseExecution(clientId, exerciseName, options);
    if (!previousExecution) {
      return 'Sin registro anterior';
    }

    const weightLabel = summarizeExecutionWeight(previousExecution.snapshot);
    const repsLabel = summarizeExecutionReps(previousExecution.snapshot);
    return `Última: ${weightLabel} · ${repsLabel}`;
  }

  function findSessionById(sessionId) {
    ensureTrainingsV08State();
    return (state.trainingsV08.sessions || []).find((session) => session.id === sessionId) || null;
  }

  function findExerciseInSession(session, exerciseId) {
    return getSessionExercises(session).find((exercise) => exercise.id === exerciseId) || null;
  }

  function getCurrentTrainingSession() {
    return findSessionById(trainingUi.activeSessionId);
  }

  function getCurrentTrainingExercise() {
    const session = getCurrentTrainingSession();
    if (!session) {
      return null;
    }
    return findExerciseInSession(session, trainingUi.activeExerciseId);
  }

  function getClientById(clientId) {
    return (state.clients || []).find((client) => client.id === clientId) || null;
  }

  // v0.9.52: "Vista alumno" (ficha y Modo Grupo) = vista previa de solo lectura de lo que el
  // alumno ve hoy en su app: lo publicado (student_programs y student_progress), dibujado con
  // las mismas pantallas de student-view.js. Va encima de la pantalla actual; "Volver" la quita
  // y deja todo como estaba. No escribe nada (ni estado, ni nube, ni student_sets).
  function closeStudentPreview() {
    const overlay = document.getElementById('studentPreview');
    if (!overlay) {
      return;
    }
    overlay.remove();
    document.body.classList.remove('sv-preview-open');
    window.VALHALLA.studentView?.closePreview?.();
  }

  async function openStudentPreview(clientId) {
    const client = getClientById(clientId);
    if (!client) {
      return;
    }
    closeStudentPreview();
    const firstName = getClientFirstName(client);
    const overlay = document.createElement('div');
    overlay.id = 'studentPreview';
    overlay.className = 'auth-gate auth-gate--student sv-preview';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    // v0.9.54: "· puede anotar" o "· solo ver" según client_links.can_self_log (la vista sigue de solo lectura).
    const permission = window.VALHALLA.invites?.selfLogLabel?.(clientId) || '';
    overlay.setAttribute('aria-label', `Así lo ve ${firstName}${permission ? ` · ${permission}` : ''}`);
    overlay.innerHTML = `
      <div class="sv-preview-bar" data-sv-preview-bar>
        <span class="sv-preview-label">Así lo ve <strong>${escapeHtml(firstName)}</strong>${permission ? ` <span data-sv-preview-permission>· ${escapeHtml(permission)}</span>` : ''}</span>
        <button class="sv-preview-back" type="button" data-sv-preview-back>Volver</button>
      </div>
      <div class="sv-preview-body" data-sv-preview-body><p class="sv-meta sv-loading">Cargando lo publicado…</p></div>`;
    document.body.appendChild(overlay);
    document.body.classList.add('sv-preview-open');
    overlay.querySelector('[data-sv-preview-back]').addEventListener('click', closeStudentPreview);
    const body = overlay.querySelector('[data-sv-preview-body]');
    const publishApi = window.VALHALLA.publish;
    let result;
    try {
      result = publishApi?.loadPreview
        ? await publishApi.loadPreview(clientId)
        : { ok: false, message: 'Para ver lo que ve el alumno, inicia sesión con conexión.' };
    } catch (error) {
      result = { ok: false, message: 'No se pudo consultar lo publicado. Intenta de nuevo.' };
    }
    if (!overlay.isConnected) {
      return;
    }
    if (!result.ok) {
      body.innerHTML = `<section class="sv-card" data-sv-preview-message><p>${escapeHtml(result.message)}</p></section>`;
      return;
    }
    if (!result.programs.length || !window.VALHALLA.studentView?.renderPreview) {
      body.innerHTML = `<section class="sv-card" data-sv-preview-empty><h2>Aún no le publicas su programa</h2><p class="sv-meta">Usa "Publicar al alumno" en su ficha para que lo vea en su app.</p></section>`;
      return;
    }
    window.VALHALLA.studentView.renderPreview(body, {
      name: getClientDisplayName(client),
      programs: result.programs,
      progress: result.progress
    });
  }

  window.addEventListener('valhalla:auth-locked', closeStudentPreview);

  function getClientDisplayName(client) {
    return client.full_name || client.name || 'Cliente sin nombre';
  }

  function getClientRenewalLabel(client) {
    if (client.renewal_date) {
      return formatClientDate(client.renewal_date);
    }
    if (client.renewal_day) {
      return `Día ${client.renewal_day}`;
    }
    return 'Sin fecha';
  }

  function getClientStatusTone(client) {
    if (client.client_status === 'inactive' || client.active === false) {
      return 'muted';
    }
    if (client.payment_status === 'not_applicable') {
      return 'muted';
    }
    if (client.payment_status === 'overdue') {
      return 'bad';
    }
    if (client.payment_status === 'paid') {
      return 'ok';
    }
    return 'warn';
  }

  function getClientStatusLabel(client) {
    const labels = {
      paid: 'Pagado',
      pending: 'Pendiente',
      overdue: 'Atrasado',
      uncertain: 'En duda',
      not_applicable: 'Sin cobro'
    };
    return labels[client.payment_status] || 'Pendiente';
  }

  function getClientPresenceLabel(client) {
    const labels = {
      active: 'Activo',
      paused: 'Pausado',
      uncertain: 'En duda',
      inactive: 'Inactivo'
    };
    return labels[client.client_status] || 'Activo';
  }

  function getVisibleClients() {
    const search = clientUi.search.trim().toLowerCase();
    return (clientUi.records || []).filter((client) => {
      const searchableText = `${getClientDisplayName(client)} ${client.phone || ''}`.toLowerCase();
      const matchesSearch = !search || searchableText.includes(search);
      if (!matchesSearch) {
        return false;
      }

      if (clientUi.filter === 'all') {
        return true;
      }
      if (clientUi.filter === 'active') {
        return client.client_status === 'active';
      }
      if (clientUi.filter === 'inactive') {
        return client.client_status === 'inactive';
      }
      if (clientUi.filter === 'uncertain') {
        return client.client_status === 'uncertain' || client.payment_status === 'uncertain';
      }
      if (clientUi.filter === 'pending') {
        return client.payment_status === 'pending' || client.payment_status === 'overdue';
      }
      return true;
    });
  }

  function setClientNotice(message, tone = 'neutral') {
    clientUi.notice = message;
    clientUi.noticeTone = tone;
    if (els.clientMessage) {
      els.clientMessage.textContent = message;
      els.clientMessage.classList.toggle('ok', tone === 'ok');
      els.clientMessage.classList.toggle('bad', tone === 'bad');
      els.clientMessage.classList.toggle('warn', tone === 'warn');
      els.clientMessage.classList.toggle('muted', tone === 'neutral');
    }
  }

  function clearClientForm() {
    if (!els.clientForm) {
      return;
    }
    els.clientForm.reset();
    const defaults = {
      clientService: 'Personalizado',
      clientStatus: 'active',
      clientPaymentStatus: 'pending',
      clientClassesUsedBefore: '',
      clientTrainingModality: 'personalized',
      clientTrainingGroupSize: ''
    };
    Object.entries(defaults).forEach(([elementId, value]) => {
      const element = document.getElementById(elementId);
      if (element) {
        element.value = value;
      }
    });
    const clientIdInput = document.getElementById('clientId');
    if (clientIdInput) {
      clientIdInput.value = '';
    }
    updatePaidAtPrompt(false);
  }

  // v0.9.56: Estado de pago "Pagado" sin "Inicio del pago" → se pide ahí mismo, con hoy por
  // defecto (fillToday). El aviso se ve mientras esté Pagado y la fecha la haya puesto la app.
  function updatePaidAtPrompt(fillToday) {
    const status = document.getElementById('clientPaymentStatus')?.value;
    const input = document.getElementById('clientPaidAt');
    const prompt = document.getElementById('clientPaidAtPrompt');
    if (!input) {
      return;
    }
    if (status === 'paid' && !input.value && fillToday) {
      input.value = getTodayLocalDate();
      input.dataset.autoFilled = '1';
    }
    if (status !== 'paid') {
      delete input.dataset.autoFilled;
    }
    if (prompt) {
      prompt.classList.toggle('hidden', !(status === 'paid' && input.dataset.autoFilled === '1'));
    }
  }

  function fillClientForm(client) {
    if (!els.clientForm) {
      return;
    }
    document.getElementById('clientId').value = client?.id || '';
    document.getElementById('clientFullName').value = client?.full_name || client?.name || '';
    document.getElementById('clientPhone').value = client?.phone || '';
    document.getElementById('clientService').value = client?.service || 'Personalizado';
    document.getElementById('clientMonthlyValue').value = Number(client?.monthly_value ?? client?.amount ?? 0) || 0;
    document.getElementById('clientStatus').value = client?.client_status || 'active';
    document.getElementById('clientPaymentStatus').value = client?.payment_status || 'pending';
    document.getElementById('clientEmail').value = client?.email || '';
    document.getElementById('clientBirthDate').value = client?.birth_date || '';
    els.clientAge.value = client?.age || '';
    document.getElementById('clientTrainingDays').value = client?.training_days || '';
    document.getElementById('clientSchedule').value = client?.schedule_notes || '';
    // v0.9.56: "Sesiones mensuales" y "Sesiones usadas" ya no están en el formulario (se conservan).
    const usedBeforeInput = document.getElementById('clientClassesUsedBefore');
    if (usedBeforeInput) {
      usedBeforeInput.value = periodApi?.usedBefore(client) || '';
    }
    const classesInput = document.getElementById('clientClassesPerPayment');
    if (classesInput) {
      classesInput.value = periodApi?.manualClasses(client) || '';
      classesInput.placeholder = client && periodApi ? `Automático: ${periodApi.classesForPeriod({}, getClientWeeklyClasses(client)).total}` : 'Automático';
    }
    const paidAtInput = document.getElementById('clientPaidAt');
    if (paidAtInput) {
      paidAtInput.value = periodApi?.isDate(client?.paidAt) ? client.paidAt : '';
      paidAtInput.max = getTodayLocalDate();
      delete paidAtInput.dataset.autoFilled;
    }
    document.getElementById('clientTrainingModality').value = client?.training_modality || 'personalized';
    document.getElementById('clientTrainingGroupSize').value = client?.training_modality === 'group' ? Number(client?.training_group_size || 2) : '';
    document.getElementById('clientStartDate').value = client?.start_date || '';
    document.getElementById('clientRenewalDate').value = client?.renewal_date || '';
    document.getElementById('clientObjective').value = client?.objective || '';
    els.clientTrainingExperience.value = client?.training_experience || '';
    els.clientAvoidExercises.value = client?.avoid_exercises || '';
    els.clientIntakeComment.value = client?.intake_comment || '';
    document.getElementById('clientInjuries').value = client?.injuries || '';
    document.getElementById('clientObservations').value = client?.observations || '';
    document.getElementById('clientEmergencyContact').value = client?.emergency_contact || '';
    document.getElementById('clientEmergencyPhone').value = client?.emergency_phone || '';
    updatePaidAtPrompt(true);
    // "Más datos" se abre solo si alguno de sus campos tiene algo.
    const more = document.getElementById('clientMoreData');
    if (more) {
      more.open = ['email', 'birth_date', 'age', 'emergency_contact', 'emergency_phone', 'intake_comment', 'observations']
        .some((field) => String(client?.[field] ?? '').trim());
    }
  }

  function toggleClientForm(open = true, client = null) {
    clientUi.formOpen = open;
    clientUi.editingId = client?.id || null;
    if (els.clientFormPanel) {
      els.clientFormPanel.classList.toggle('hidden', !open);
    }
    if (els.clientFormTitle) {
      els.clientFormTitle.textContent = client ? 'Editar cliente' : 'Nuevo cliente';
    }
    if (client) {
      fillClientForm(client);
    } else {
      clearClientForm();
    }
    if (open) {
      setClientNotice(client ? `Editando ${getClientDisplayName(client)}.` : 'Completa el formulario para crear un cliente.', 'neutral');
    }
  }

  function buildClientFormPayload() {
    if (!els.clientForm) {
      return null;
    }
    return Object.fromEntries(new FormData(els.clientForm).entries());
  }

  function parseWhatsAppImport() {
    const parsed = window.VALHALLA.onboarding?.parseMessage(els.whatsAppImportText.value || '') || {};
    if (!parsed.fullName || !parsed.phone) {
      els.whatsAppImportMessage.textContent = 'El mensaje debe incluir Nombre completo y Teléfono de contacto.';
      els.whatsAppImportMessage.className = 'notice warn';
      return;
    }
    toggleClientForm(true, null);
    document.getElementById('clientFullName').value = parsed.fullName;
    document.getElementById('clientPhone').value = parsed.phone;
    els.clientAge.value = parsed.age || '';
    document.getElementById('clientObjective').value = parsed.objective || '';
    els.clientTrainingExperience.value = parsed.experience || '';
    document.getElementById('clientInjuries').value = parsed.injuries || '';
    els.clientAvoidExercises.value = parsed.avoidExercises || '';
    els.clientIntakeComment.value = parsed.comment || '';
    const moreData = document.getElementById('clientMoreData');
    if (moreData && (parsed.age || parsed.comment)) {
      moreData.open = true;
    }
    els.whatsAppImportPanel.classList.add('hidden');
    els.whatsAppImportMessage.textContent = '';
    const formMessage = document.getElementById('clientFormMessage');
    if (formMessage) {
      formMessage.textContent = 'Ingreso importado. Revisa los datos y completa plan, días y modalidad antes de guardar.';
      formMessage.className = 'notice ok';
    }
    renderClients();
    els.clientFormPanel?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function validateClientPayload(payload, existingId = null) {
    const errors = [];
    const fullName = String(payload.fullName || '').trim();
    const phone = String(payload.phone || '').trim();
    const monthlyValue = Number(payload.monthlyValue);

    if (!fullName) {
      errors.push('El nombre no puede estar vacío');
    }
    if (!phone) {
      errors.push('El teléfono es obligatorio');
    }
    if (!payload.service) {
      errors.push('El servicio es obligatorio');
    }
    if (!Number.isFinite(monthlyValue) || monthlyValue < 0) {
      errors.push('El valor mensual no puede ser negativo');
    }
    if (periodApi && periodApi.parseManualClasses(payload.classesPerPayment) === undefined) {
      errors.push(`Clases por pago: un número entero de 1 a ${periodApi.MAX_CLASSES} (o vacío para automático)`);
    }
    if (periodApi && periodApi.parseStartDate(payload.paidAt, getTodayLocalDate()) === undefined) {
      errors.push('Inicio del pago: una fecha válida que no sea futura (o vacío)');
    } else if (periodApi && payload.paymentStatus === 'paid' && !String(payload.paidAt || '').trim()) {
      errors.push('Inicio del pago: falta la fecha (con Pagado se cuentan las clases desde ese día)');
    }
    if (periodApi && periodApi.parseUsedBefore(payload.classesUsedBefore) === undefined) {
      errors.push(`Clases ya usadas antes de anotar: un número entero de 0 a ${periodApi.MAX_CLASSES}`);
    }

    ['birthDate', 'startDate', 'renewalDate'].forEach((field) => {
      if (!isValidDateInput(payload[field])) {
        errors.push(`La fecha de ${field} no es válida`);
      }
    });

    const phoneKey = normalizePhoneDigits(phone);
    const nameKey = fullName.toLowerCase();
    const duplicate = (clientUi.records || []).some((client) => {
      if (existingId && client.id === existingId) {
        return false;
      }
      return getClientDisplayName(client).trim().toLowerCase() === nameKey && normalizePhoneDigits(client.phone) === phoneKey;
    });
    if (duplicate) {
      errors.push('Ya existe un cliente con ese nombre y teléfono');
    }

    return { valid: errors.length === 0, errors };
  }

  function buildClientRecord(payload, existingClient = null) {
    const fullName = String(payload.fullName || '').trim();
    const monthlyValue = Number(payload.monthlyValue || 0);
    const renewalDate = payload.renewalDate || '';
    const clientStatus = payload.clientStatus || 'active';
    const paymentStatus = payload.paymentStatus || 'pending';
    const clientId = existingClient?.id || (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : dataApi.createId('client'));

    // v0.9.51: "Clases por pago" (vacío = automático) e "Inicio del pago" (paidAt). Pasar a Pagado
    // desde Editar empieza un período como "Marcar pagado" (hoy, o la fecha escrita a mano); dejar
    // de estar Pagado lo cierra. Si la fecha ya cumplió 28 días o las clases, al guardar vuelve a
    // Pendiente (lo hace applyPaymentPeriods en persist()).
    let periodFields = { ...(existingClient || {}) };
    if (periodApi) {
      const manual = periodApi.parseManualClasses(payload.classesPerPayment);
      if (manual) {
        periodFields.classesPerPayment = manual;
      } else {
        delete periodFields.classesPerPayment;
      }
      const paidAt = periodApi.startDateFromForm({
        prevStatus: existingClient?.payment_status || '',
        prevPaidAt: existingClient?.paidAt,
        nextStatus: paymentStatus,
        formDate: String(payload.paidAt || '').trim(),
        today: getTodayLocalDate()
      });
      periodFields = paidAt ? { ...periodFields, paidAt } : periodApi.closePeriod(periodFields);
      // v0.9.65: si cambié a mano el estado o el inicio del pago, el Pendiente automático ya no se revierte.
      if (!periodApi.keepsAutoPending({ prevStatus: existingClient?.payment_status || '', nextStatus: paymentStatus, prevPaidAt: existingClient?.paidAt, nextPaidAt: periodFields.paidAt })) {
        delete periodFields.paymentAutoPending;
      }
      // v0.9.56: "Clases ya usadas antes de anotar" (0 o vacío = sin el campo).
      const before = periodApi.parseUsedBefore(payload.classesUsedBefore);
      if (before) {
        periodFields.classesUsedBefore = before;
      } else {
        delete periodFields.classesUsedBefore;
      }
    }

    return normalizeClientRecord({
      ...periodFields,
      id: clientId,
      full_name: fullName,
      name: fullName,
      phone: payload.phone || '',
      email: payload.email || '',
      birth_date: payload.birthDate || '',
      age: payload.age ? Math.max(1, Math.min(120, Math.floor(Number(payload.age)))) : '',
      training_days: payload.trainingDays || '',
      service: payload.service || 'Personalizado',
      monthly_value: monthlyValue,
      amount: monthlyValue,
      client_status: clientStatus,
      payment_status: paymentStatus,
      status: paymentStatus,
      schedule_notes: payload.schedule || '',
      // v0.9.56: campos viejos fuera del formulario: se conservan tal cual.
      sessions_total: Number(existingClient?.sessions_total || 0),
      sessions_used: Number(existingClient?.sessions_used || 0),
      sessions_month: existingClient?.sessions_month || getTodayLocalDate().slice(0, 7),
      training_modality: payload.trainingModality === 'group' ? 'group' : 'personalized',
      training_group_size: payload.trainingModality === 'group' ? Math.max(2, Math.min(4, Math.floor(Number(payload.trainingGroupSize || 2)))) : 1,
      training_attendance: Array.isArray(existingClient?.training_attendance) ? existingClient.training_attendance : [],
      objective: payload.objective || '',
      training_experience: payload.trainingExperience || '',
      avoid_exercises: payload.avoidExercises || '',
      intake_comment: payload.intakeComment || '',
      injuries: payload.injuries || '',
      observations: payload.observations || '',
      emergency_contact: payload.emergencyContact || '',
      emergency_phone: payload.emergencyPhone || '',
      start_date: payload.startDate || '',
      renewal_date: renewalDate,
      renewal_day: renewalDate ? new Date(`${renewalDate}T00:00:00`).getDate() : (existingClient?.renewal_day || ''),
      active: clientStatus !== 'inactive',
      continues: clientStatus !== 'inactive',
      createdAt: existingClient?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  }

  // Ver ficha: en dos columnas solo los datos con información; los vacíos se resumen en
  // "Datos por completar". Es solo presentación: no cambia ningún dato.
  function renderClientDetailFields(client) {
    const text = (value) => String(value ?? '').trim();
    const monthly = Number(client.monthly_value ?? client.amount ?? 0);
    // v0.9.51: período de pago ("8 de 12 clases · hasta el 3 dic") y "Clases por pago".
    const period = getClientPaymentPeriod(client);
    const periodText = periodApi ? periodApi.describe(period) : '';
    const periodTone = period.kind === 'no-start' || period.warn ? ' is-warn' : '';
    const manualClasses = periodApi?.manualClasses(client);
    const autoClasses = periodApi ? periodApi.classesForPeriod({}, getClientWeeklyClasses(client)) : null;
    const classesText = !periodApi || client.payment_status === 'not_applicable' ? ''
      : manualClasses ? `${manualClasses} (a mano)`
        : `${autoClasses.total} (${autoClasses.source === 'week' ? `${autoClasses.total / 4} por semana × 4` : 'sin dato de clases por semana'})`;
    const fields = [
      ['Servicio', text(client.service)],
      ['Valor mensual', monthly > 0 ? financeApi.formatCurrency(monthly) : ''],
      ['Fecha de renovación', client.renewal_date || client.renewal_day ? getClientRenewalLabel(client) : ''],
      ['Estado de pago', text(getClientStatusLabel(client))],
      ['Clases del pago', periodText, periodTone],
      ['Clases por pago', classesText],
      ['Clases ya usadas antes de anotar', periodApi?.usedBefore(client) ? String(periodApi.usedBefore(client)) : ''],
      ['Estado del cliente', text(getClientPresenceLabel(client))],
      ['Teléfono', text(client.phone)],
      ['Horario', text(client.schedule_notes)],
      ['Días de entrenamiento', text(client.training_days)],
      ['Modalidad', client.training_modality === 'group' ? `Grupo (${Number(client.training_group_size || 2)})` : 'Personalizado'],
      ['Correo', text(client.email)],
      ['Objetivo', text(client.objective)],
      ['Contacto de emergencia', text(client.emergency_contact)],
      ['Teléfono de emergencia', text(client.emergency_phone)],
      ['Lesiones', text(client.injuries)],
      ['Observaciones', text(client.observations)],
      ['Fecha de inicio', client.start_date ? formatClientDate(client.start_date) : '']
    ];
    const filled = fields.filter(([, value]) => value);
    // "Clases del pago" solo aplica a los pagados: no se pide como dato faltante.
    const missing = fields.filter(([label, value]) => !value && label !== 'Clases del pago' && label !== 'Clases ya usadas antes de anotar').map(([label]) => label.toLowerCase());
    return `
        <div class="client-detail-grid">
          ${filled.map(([label, value, tone = '']) => `<div${label === 'Clases del pago' ? ' data-client-period' : ''}><strong>${escapeHtml(label)}</strong><div class="meta${tone ? ` client-period${tone}` : ''}">${escapeHtml(value)}</div></div>`).join('')}
        </div>
        ${missing.length ? `<p class="meta client-detail-missing">Datos por completar: ${escapeHtml(missing.join(', '))}.</p>` : ''}`;
  }

  // v0.9.35: Alumnos muestra primero el progreso. Todo lo de abajo es presentación: se calcula
  // con lo que ya existe (sesiones, asistencia marcada, programa asignado) y no escribe datos.
  const FICHA_WEEKDAYS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const FICHA_MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const WHATSAPP_ICON = '<svg class="client-wa-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4.5 19.5l1.2-3.6A8 8 0 1 1 8.3 18.4z"/><path d="M9.2 8.6c.2-.5.6-.5.9-.5h.4c.2 0 .4.1.5.4l.6 1.5c.1.2 0 .4-.1.6l-.5.6c.6 1.1 1.5 2 2.6 2.6l.6-.5c.2-.1.4-.2.6-.1l1.5.6c.3.1.4.3.4.5v.4c0 .3 0 .7-.5.9-.5.3-1.4.5-2.6-.1a9 9 0 0 1-3.8-3.8c-.6-1.2-.4-2.1-.1-2.6z"/></svg>';

  function formatFichaDate(value) {
    const date = new Date(`${value}T00:00:00`);
    if (!value || Number.isNaN(date.getTime())) {
      return '—';
    }
    return `${FICHA_WEEKDAYS[date.getDay()]} ${date.getDate()} ${FICHA_MONTHS[date.getMonth()]}`;
  }

  function shiftLocalDate(value, days) {
    const date = new Date(`${value}T00:00:00`);
    date.setDate(date.getDate() + days);
    return getAgendaDateValue(date);
  }

  // "Grupo 10:00" / "Personalizado 18:00": modalidad (o servicio) y la primera hora del horario.
  function getClientGroupLabel(client) {
    const kind = client.training_modality === 'group' ? 'Grupo' : (String(client.service || '').trim() || 'Personalizado');
    const schedule = String(client.schedule_notes || '').trim();
    const time = (schedule.match(/\b\d{1,2}[:.]\d{2}\b/) || [''])[0].replace('.', ':');
    return [kind, time || schedule].filter(Boolean).join(' ');
  }

  // Punto de color: verde activo, amarillo pago pendiente o en duda, gris inactivo o pausado.
  function getClientDotTone(client) {
    if (client.client_status === 'inactive' || client.client_status === 'paused' || client.active === false) {
      return { tone: 'muted', label: client.client_status === 'paused' ? 'Pausado' : 'Inactivo' };
    }
    // v0.9.66: "En pausa hasta 21 dic" (gris), mientras dure la pausa.
    const pause = pauseApi ? pauseApi.current(client, getTodayLocalDate()) : null;
    if (pause) {
      return { tone: 'muted', label: pauseApi.label(pause), pause };
    }
    if (client.client_status === 'uncertain' || client.payment_status === 'uncertain') {
      return { tone: 'warn', label: 'En duda' };
    }
    if (client.payment_status === 'pending' || client.payment_status === 'overdue') {
      return { tone: 'warn', label: 'Pago pendiente' };
    }
    return { tone: 'ok', label: 'Activo' };
  }

  function sessionHasWork(session) {
    return session.status === 'completed'
      || (Array.isArray(session.circuits) && session.circuits.length > 0)
      || getSessionExercises(session).some((exercise) => getExerciseSets(exercise).some((setEntry) => setEntry.completed !== false));
  }

  // Asistencia: días con sesión registrada o asistencia marcada en los últimos 28 días, contra
  // los días que le tocaban según sus días de entrenamiento (hoy cuenta solo si ya entrenó).
  // Récords: fechas de este mes en que la carga máxima de un ejercicio superó todo lo anterior.
  // Días en que el alumno entrenó: sesiones con trabajo (incluye "Hecho sin datos") y asistencia
  // marcada en Hoy, sin repetir el mismo día. La usan la ficha y el período de pago.
  // v0.9.59: el Entrenamiento libre del alumno no es una clase: no entra en estas fechas (pago y
  // asistencia). workSessions = todas las sesiones con trabajo (con las libres), para récords y
  // "Última sesión".
  function getClientClassDates(client, today = getTodayLocalDate()) {
    const workSessions = getTrainingSessionsByClient(client.id).filter((session) => session.date && session.date <= today && sessionHasWork(session));
    const sessions = workSessions.filter((session) => !isFreeTrainingSession(session));
    const attended = (client.training_attendance || []).filter((entry) => entry && entry.status === 'attended' && entry.date && entry.date <= today);
    return { sessions, workSessions, dates: new Set([...sessions.map((session) => session.date), ...attended.map((entry) => entry.date)]) };
  }

  // v0.9.57: "C" para una sesión con día del programa (también la que trajo de lo que anotó el alumno).
  function getSessionRoutineLabel(session) {
    if (isFreeTrainingSession(session)) return '';
    return routineChoiceApi ? routineChoiceApi.sessionRoutineLabel(session, getTrainingAssignments()) : '';
  }

  // Rutina de la última fecha entrenada (si hubo sesión con día del programa ese día).
  function getLastSessionRoutine(sessions, date) {
    const labels = [...new Set(sessions.filter((session) => session.date === date).map(getSessionRoutineLabel).filter(Boolean))];
    return labels.join(' y ');
  }

  // v0.9.59: nombres de los ejercicios de una sesión ("Sentadilla, Remo y Press").
  function getSessionExerciseNames(session) {
    const names = [...new Set(getSessionExercises(session).filter((exercise) => getExerciseSets(exercise).length).map((exercise) => String(exercise.exerciseName || 'Ejercicio')))];
    return names.length <= 1 ? (names[0] || '') : `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
  }

  function getClientFichaStats(client) {
    const today = getTodayLocalDate();
    const start = shiftLocalDate(today, -27);
    const { sessions: classSessions, workSessions: sessions, dates: allDates } = getClientClassDates(client, today);

    let attendance = '—';
    if (allDates.size) {
      const done = [...allDates].filter((date) => date >= start).length;
      const weekdays = getClientAgendaWeekdays(client);
      let expected = 0;
      if (weekdays.length) {
        for (let offset = 0; offset < 28; offset += 1) {
          const date = shiftLocalDate(start, offset);
          const weekday = new Date(`${date}T00:00:00`).getDay() || 7;
          if (weekdays.includes(weekday) && (date < today || allDates.has(date))) {
            expected += 1;
          }
        }
      } else {
        const perWeek = Number(getSportsProfile(client.id)?.sessionsPerWeek || 0);
        expected = perWeek > 0 ? perWeek * 4 : 0;
      }
      attendance = expected > 0 ? `${done} de ${expected}` : String(done);
    }

    // v0.9.48: el mismo conteo de la Tarjeta del mes (monthly-card-core): kilos y, aparte, segundos
    // de los ejercicios por tiempo (nunca se mezclan en un mismo récord).
    const recordInfo = window.VALHALLA.monthlyCardCore?.monthRecords(sessions, today.slice(0, 7), {
      getExercises: getSessionExercises,
      getSets: getExerciseSets,
      isTimed: isTimedExercise
    }) || { count: 0, tracked: 0 };

    // v0.9.59: la última sesión puede ser un Entrenamiento libre ("Sáb 22 nov · libre").
    const lastDate = [...new Set([...allDates, ...sessions.map((session) => session.date)])].sort().pop() || '';
    const lastRoutine = lastDate ? getLastSessionRoutine(classSessions, lastDate) : '';
    const lastFree = lastDate ? sessions.filter((session) => session.date === lastDate && isFreeTrainingSession(session)) : [];
    return {
      attendance,
      records: recordInfo.tracked ? String(recordInfo.count) : '—',
      lastSession: lastDate ? `${formatFichaDate(lastDate)}${lastRoutine ? ` · hizo ${lastRoutine}` : ''}${lastFree.length ? ' · libre' : ''}` : '—',
      lastFreeExercises: lastFree.map(getSessionExerciseNames).filter(Boolean).join(' · '),
      dates: allDates
    };
  }

  // ---- v0.9.51 · Período de pago por clases ----
  // Clases por semana del alumno: sus días de entrenamiento (o los del programa) y, si no hay,
  // las sesiones/semana de la ficha deportiva. 0 = sin dato (el núcleo usa 12).
  function getClientWeeklyClasses(client) {
    const weekdays = getClientAgendaWeekdays(client);
    if (weekdays.length) {
      return weekdays.length;
    }
    return Number(getSportsProfile(client.id)?.sessionsPerWeek || 0);
  }

  function getClientPaymentPeriod(client, today = getTodayLocalDate()) {
    if (!periodApi || !client) {
      return { kind: 'none' };
    }
    return periodApi.evaluate(client, { today, perWeek: getClientWeeklyClasses(client), dates: getClientClassDates(client, today).dates });
  }

  // Revisa a todos los pagados con fecha de inicio: el que terminó su período vuelve a "Pendiente"
  // (paidAt queda para avisar "su pago venció"). El pagado sin fecha no cambia nunca solo.
  // Solo cambia payment_status; nunca toca finanzas ni el historial. Devuelve cuántos cambió.
  function applyPaymentPeriods() {
    if (!periodApi || !Array.isArray(state.clients)) {
      return 0;
    }
    const today = getTodayLocalDate();
    const changed = new Map();
    state.clients = state.clients.map((client) => {
      // v0.9.65: Pendiente puesto solo por las clases y ya no se usaron todas (se quitó una marca
      // en el calendario o en Hoy) → vuelve a Pagado con el mismo inicio del pago.
      if (client && periodApi.isAutoPending && periodApi.isAutoPending(client)) {
        const restored = periodApi.restoreAutoPending(client, getClientPaymentPeriod({ ...client, payment_status: 'paid' }, today));
        if (!restored) {
          return client;
        }
        const normalized = normalizeClientRecord(restored);
        changed.set(normalized.id, normalized);
        return normalized;
      }
      const info = client && client.payment_status === 'paid' ? getClientPaymentPeriod(client, today) : null;
      if (!info || info.kind !== 'due') {
        return client;
      }
      const normalized = normalizeClientRecord(periodApi.toAutoPending ? periodApi.toAutoPending(client, info, today) : { ...client, payment_status: 'pending' });
      changed.set(normalized.id, normalized);
      return normalized;
    });
    if (changed.size) {
      clientUi.records = (clientUi.records || []).map((client) => changed.get(client.id) || client);
    }
    return changed.size;
  }

  // Al abrir la app: sin nube, de inmediato; con nube, cuando ya se sabe qué datos valen
  // (sincronizado, sin conexión, nube caída o sin subir), para no crear un conflicto.
  function runOpenPaymentCheck() {
    if (paymentCheck.ready) {
      return;
    }
    paymentCheck.ready = true;
    if (applyPaymentPeriods()) {
      persist();
    }
  }

  // Frases que empiezan con "Interno:" (la convención que nunca se publica al alumno), de lo
  // más reciente a lo más antiguo. Solo se muestran en la ficha del entrenador.
  const INTERNAL_NOTE_PREFIX = /^\s*\(?\s*interno\s*:/i;
  function getClientInternalNotes(client) {
    const notes = [];
    const seen = new Set();
    const add = (value, meta) => String(value || '')
      .split(/\n+|(?<=[.!?;])\s+/)
      .map((sentence) => sentence.trim())
      .filter((sentence) => INTERNAL_NOTE_PREFIX.test(sentence))
      .forEach((text) => {
        const key = text.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          notes.push({ text, meta });
        }
      });
    sortSessionsByDateAsc(getTrainingSessionsByClient(client.id)).reverse().forEach((session) => {
      add(session.notes, formatFichaDate(session.date));
      getSessionExercises(session).forEach((exercise) => {
        const meta = `${formatFichaDate(session.date)} · ${exercise.exerciseName || 'Ejercicio'}`;
        add(exercise.comment?.text, meta);
        add(exercise.coachNotes, meta);
      });
    });
    (getActiveTrainingAssignment(client.id)?.days || []).forEach((day) => (day.exercises || []).forEach((exercise) => add(exercise.notes, `Programa · ${exercise.exerciseName || 'Ejercicio'}`)));
    const profile = getSportsProfile(client.id);
    add(profile?.coachNotes, 'Ficha deportiva');
    add(profile?.goalNotes, 'Ficha deportiva');
    add(client.observations, 'Observaciones');
    add(client.intake_comment, 'Comentario de ingreso');
    return notes;
  }

  // "Programa actual" sin líneas vacías: aproximaciones y series solo si están definidas.
  function renderClientProgramFold(client, assignment) {
    if (!assignment) {
      return '<div class="meta">No hay programa activo asignado.</div>';
    }
    const formatProgramEntry = (entry) => {
      const load = entry.weight === null || entry.weight === undefined ? 'Peso por completar' : `${Number(entry.weight)} kg`;
      const reps = entry.reps === null || entry.reps === undefined ? 'reps por completar' : `${Number(entry.reps)} reps`;
      const rir = entry.rir === null || entry.rir === undefined ? 'RIR por completar' : `RIR ${Number(entry.rir)}`;
      return `${escapeHtml(entry.label)}: ${load} × ${reps} · ${rir}`;
    };
    return `
      <div class="client-program-detail">
        <div class="section-title compact"><strong>${escapeHtml(assignment.programName || 'Programa')}</strong><span class="pill">${Number(assignment.durationWeeks || 4)} semanas</span></div>
        ${(assignment.days || []).map((day) => `
          <div class="client-program-day">
            <strong>${escapeHtml(day.name)}</strong>
            <ul>${(day.exercises || []).map((exercise) => {
              const details = [
                Number(exercise.sets || 0) > 0 ? `${Number(exercise.sets)} series` : '',
                // v0.9.64: solo los ejercicios por lado dicen sus repeticiones ("10-12 por lado").
                exercise.perSide === true && !isTimedExercise(exercise) ? formatPlanningReps(exercise) : '',
                exercise.targetWeight === null || exercise.targetWeight === undefined ? '' : `${Number(exercise.targetWeight)} kg objetivo`
              ].filter(Boolean);
              return `
              <li>
                <strong>${escapeHtml(exercise.exerciseName)}</strong>${details.length ? ` · ${details.join(' · ')}` : ''}
                ${(exercise.approximations || []).length ? `<div class="meta">Aproximaciones: ${exercise.approximations.map(formatProgramEntry).join(' · ')}</div>` : ''}
                ${(exercise.effectiveSets || []).length ? `<div class="meta">Series efectivas: ${exercise.effectiveSets.map(formatProgramEntry).join(' · ')}</div>` : ''}
                ${exercise.notes ? `<div class="meta">${escapeHtml(exercise.notes)}</div>` : ''}
              </li>`;
            }).join('')}</ul>
          </div>`).join('')}
        ${client.last_training_day_id ? `<div class="meta">Última sesión elegida: ${escapeHtml(assignment.days?.find((day) => day.id === client.last_training_day_id)?.name || '')}</div>` : ''}
      </div>`;
  }

  // v0.9.53: "Molestias recientes" (cambios con motivo molestia de las últimas 4 semanas).
  // Sin molestias no se muestra nada.
  function renderClientRecentPain(client) {
    const items = swapReasonApi ? swapReasonApi.recentPain(getClientOverrides(), client.id, getTodayLocalDate(), 28) : [];
    if (!items.length) {
      return '';
    }
    const line = (item) => {
      const place = swapReasonApi.painPlace(item.reason);
      const what = place ? place.charAt(0).toUpperCase() + place.slice(1) : 'Molestia';
      const note = swapReasonApi.normalizeReason(item.reason)?.note;
      const scope = item.scope === 'today' ? 'solo ese día' : (item.endDate ? `hasta ${formatGroupShortDate(item.endDate)}` : 'de aquí en adelante');
      return `<li data-ficha-pain>${escapeHtml(what)}<span class="meta">${escapeHtml(formatGroupShortDate(item.date))} · ${escapeHtml(`${item.replacedExerciseName || 'Ejercicio'} → ${item.exercise?.exerciseName || 'Ejercicio'}`)} · ${escapeHtml(scope)}${note ? ` · ${escapeHtml(note)}` : ''}</span></li>`;
    };
    return `
        <div class="client-ficha-internal client-ficha-pain" data-ficha-pains>
          <h3>Molestias recientes</h3>
          <ul>${items.map(line).join('')}</ul>
        </div>`;
  }

  // ---- v0.9.56 · Ficha: pago, asistencia, cambio de clase y mensaje del coach ----

  // "Pago: 7 de 12 clases · vence el 30 nov" bajo el nombre. Pagado sin "Inicio del pago":
  // lo pide ahí mismo (por defecto hoy).
  function renderClientPayLine(client) {
    if (!periodApi) {
      return '';
    }
    const line = periodApi.headline(client, getClientPaymentPeriod(client));
    const today = getTodayLocalDate();
    if (line.kind === 'no-start') {
      return `
          <form class="client-ficha-pay is-warn client-ficha-pay-form" data-ficha-paid-at-form="${escapeHtml(client.id)}">
            <span data-ficha-pay>${escapeHtml(line.text)}</span>
            <label>Inicio del pago<input type="date" name="paidAt" value="${today}" max="${today}" required></label>
            <button class="primary small" type="submit">Guardar</button>
          </form>`;
    }
    return `<p class="client-ficha-pay is-${escapeHtml(line.tone)}" data-ficha-pay>${escapeHtml(line.text)}</p>`;
  }

  // Clase de un alumno en una fecha (la de la agenda), para no ofrecerla como "otra clase".
  function getClientSlotOn(clientId, date) {
    return getAgendaSlotsForDate(new Date(`${date}T00:00:00`)).find((slot) => slot.students.some((student) => student.id === clientId)) || null;
  }

  function slotOptionLabel(slot) {
    return `${slot.time} · ${slot.modality === 'group' ? `Grupo (${slot.groupSize})` : `Personalizado${slot.students.length ? ` (${getGroupShortNames(slot.students.map((student) => student.id)).join(', ')})` : ''}`}`;
  }

  // Otras clases de ese día: value "slot|<clave>".
  function otherSlotOptions(clientId, date, selected) {
    const own = getClientSlotOn(clientId, date);
    return getAgendaSlotsForDate(new Date(`${date}T00:00:00`))
      .filter((slot) => slot.key !== own?.key)
      .map((slot) => `<option value="slot|${escapeHtml(slot.key)}"${selected === `slot|${slot.key}` ? ' selected' : ''}>${escapeHtml(slotOptionLabel(slot))}</option>`)
      .join('');
  }

  function renderModalitySelect(name, value) {
    return `<select name="${name}"><option value="group"${value === 'group' ? ' selected' : ''}>Grupo</option><option value="personalized"${value !== 'group' ? ' selected' : ''}>Personalizado</option></select>`;
  }

  function renderAttendanceSheet(client, sheet) {
    const id = escapeHtml(client.id);
    const today = getTodayLocalDate();
    const date = attendanceApi.isDate(sheet.date) && sheet.date <= today ? sheet.date : today;
    const status = ['attended', 'no_show', 'other'].includes(sheet.status) ? sheet.status : 'attended';
    const current = attendanceApi.entryFor(client, date);
    const withSets = getClientClassDates(client, today).sessions.some((session) => session.date === date);
    const options = status === 'other' ? otherSlotOptions(client.id, date, sheet.target) : '';
    const target = sheet.target || (options ? '' : 'custom');
    const custom = status === 'other' && (!options || target === 'custom');
    const option = (value, label) => `<label class="client-sheet-option"><input type="radio" name="status" value="${value}"${status === value ? ' checked' : ''}> ${label}</label>`;
    return `
        <form class="client-sheet" data-ficha-sheet-form="attendance" data-client-id="${id}">
          <h3>Marcar asistencia</h3>
          <label>Fecha<input type="date" name="date" value="${date}" max="${today}" required></label>
          <p class="meta" data-ficha-att-current>${date === today ? 'Hoy' : 'Ese día'}: ${escapeHtml(current ? attendanceApi.statusLabel(current) : 'sin marcar')}${withSets ? ' · tiene series anotadas (ya cuenta como clase)' : ''}.</p>
          <div class="client-sheet-options" role="radiogroup" aria-label="Asistencia">
            ${option('attended', 'Vino')}${option('no_show', 'No vino')}${option('other', 'Vino a otra clase')}
          </div>
          ${status === 'other' ? `
          <div class="client-sheet-row">
            ${options ? `<label>Clase<select name="target">${options}<option value="custom"${target === 'custom' ? ' selected' : ''}>Otra hora…</option></select></label>` : ''}
            ${custom ? `<label>Hora<input type="time" name="time" value="${escapeHtml(sheet.time || '')}"></label><label>Tipo${renderModalitySelect('modality', sheet.modality || 'personalized')}</label>` : ''}
          </div>` : ''}
          <p class="meta">"Vino" cuenta como clase usada aunque no tenga series; si ese día ya tiene series, cuenta una sola vez. "No vino" nunca descuenta clase.</p>
          <div class="inline-actions">
            <button class="primary small" type="submit">Guardar</button>
            <button class="secondary small" type="button" data-ficha-sheet-close>Cancelar</button>
            ${current ? `<button class="ghost small" type="button" data-ficha-att-clear="${escapeHtml(date)}" data-client-id="${id}">Quitar la marca de ese día</button>` : ''}
          </div>
        </form>`;
  }

  function renderMoveSheet(client, sheet) {
    const id = escapeHtml(client.id);
    const today = getTodayLocalDate();
    const mode = sheet.mode === 'permanent' ? 'permanent' : 'day';
    const tab = (value, label) => `<label class="client-sheet-option"><input type="radio" name="mode" value="${value}"${mode === value ? ' checked' : ''}> ${label}</label>`;
    let body;
    if (mode === 'day') {
      const date = attendanceApi.isDate(sheet.date) && sheet.date >= today ? sheet.date : today;
      const options = otherSlotOptions(client.id, date, sheet.target);
      const target = sheet.target || (options ? '' : 'custom');
      const custom = !options || target === 'custom';
      const upcoming = attendanceApi.moves(client).filter((move) => move.date >= today);
      body = `
          <label>Fecha<input type="date" name="date" value="${date}" min="${today}" required></label>
          <div class="client-sheet-row">
            ${options ? `<label>Clase<select name="target">${options}<option value="custom"${target === 'custom' ? ' selected' : ''}>Otra hora…</option></select></label>` : ''}
            ${custom ? `<label>Hora<input type="time" name="time" value="${escapeHtml(sheet.time || '')}" required></label><label>Tipo${renderModalitySelect('modality', sheet.modality || 'personalized')}</label>` : ''}
          </div>
          <p class="meta">Ese día aparece en esa clase (Hoy y Modo Grupo) y no en la suya. Sus días y horario no cambian.</p>
          ${upcoming.length ? `<ul class="client-sheet-moves" data-ficha-moves>${upcoming.map((move) => `<li>${escapeHtml(formatFichaDate(move.date))} → ${escapeHtml(attendanceApi.classLabel(move))}<button class="ghost small" type="button" data-ficha-move-remove="${escapeHtml(move.date)}" data-client-id="${id}">Quitar</button></li>`).join('')}</ul>` : ''}`;
    } else {
      const weekdays = sheet.weekdays || getClientAgendaWeekdays(client);
      const time = sheet.time ?? (String(client.schedule_notes || '').match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/) ? attendanceApi.cleanTime(String(client.schedule_notes).match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/)[0]) : '');
      const modality = sheet.modality || (client.training_modality === 'group' ? 'group' : 'personalized');
      const service = sheet.service || client.service || 'Personalizado';
      const services = [...(document.getElementById('clientService')?.options || [])].map((option) => option.value);
      if (!services.includes(service)) {
        services.push(service);
      }
      const letters = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
      body = `
          <fieldset class="client-sheet-days"><legend>Días</legend>
            ${letters.map((letter, index) => `<label class="client-sheet-day" title="${attendanceApi.WEEKDAY_NAMES[index]}"><input type="checkbox" name="weekday" value="${index + 1}"${weekdays.includes(index + 1) ? ' checked' : ''}><span>${letter}</span></label>`).join('')}
          </fieldset>
          <div class="client-sheet-row">
            <label>Hora<input type="time" name="time" value="${escapeHtml(time)}" required></label>
            <label>Servicio<select name="service">${services.map((value) => `<option value="${escapeHtml(value)}"${value === service ? ' selected' : ''}>${escapeHtml(value)}</option>`).join('')}</select></label>
          </div>
          <div class="client-sheet-row">
            <label>Modalidad${renderModalitySelect('modality', modality)}</label>
            ${modality === 'group' ? `<label>Personas en grupo<input type="number" name="groupSize" min="2" max="4" step="1" value="${Number(sheet.groupSize || client.training_group_size || 2)}"></label>` : ''}
          </div>
          <p class="meta">Ahora: ${escapeHtml(getClientGroupLabel(client))}${client.training_days ? ` · ${escapeHtml(client.training_days)}` : ''}. Cambia sus días, horario y servicio desde hoy (los mismos datos de Editar).</p>`;
    }
    return `
        <form class="client-sheet" data-ficha-sheet-form="move" data-client-id="${id}">
          <h3>Cambiar de clase</h3>
          <div class="client-sheet-options" role="radiogroup" aria-label="Cambio">${tab('day', 'Solo un día')}${tab('permanent', 'Desde ahora')}</div>
          ${body}
          <div class="inline-actions">
            <button class="primary small" type="submit">Guardar</button>
            <button class="secondary small" type="button" data-ficha-sheet-close>Cancelar</button>
          </div>
        </form>`;
  }

  function renderClientSheet(client) {
    const sheet = clientUi.sheet;
    if (!attendanceApi || !sheet || sheet.clientId !== client.id) {
      return '';
    }
    if (sheet.type === 'move') {
      return renderMoveSheet(client, sheet);
    }
    if (sheet.type === 'pause') {
      return pauseApi ? renderPauseSheet(client, sheet) : '';
    }
    // El formulario de antes queda para "Vino a otra clase…" (con fecha y clase).
    return attendanceCalendarApi && !sheet.form ? renderAttendanceCalendar(client, sheet) : renderAttendanceSheet(client, sheet);
  }

  // v0.9.66 · "Pausar": fecha de vuelta (obligatoria) y motivo (opcional).
  function renderPauseSheet(client, sheet) {
    const id = escapeHtml(client.id);
    const today = getTodayLocalDate();
    const min = pauseApi.addDays(today, 1);
    const max = pauseApi.addDays(today, pauseApi.MAX_DAYS);
    const until = pauseApi.isDate(sheet.until) ? sheet.until : '';
    const reason = sheet.reason || '';
    const option = (value, label) => `<label class="client-sheet-option"><input type="radio" name="reason" value="${value}"${reason === value ? ' checked' : ''}> ${label}</label>`;
    return `
        <form class="client-sheet" data-ficha-sheet-form="pause" data-client-id="${id}">
          <h3>Pausar</h3>
          <label>Vuelve el<input type="date" name="until" value="${escapeHtml(until)}" min="${min}" max="${max}" required></label>
          <div class="client-sheet-options" role="radiogroup" aria-label="Motivo (opcional)">
            ${option('', 'Sin motivo')}${Object.entries(pauseApi.REASONS).map(([value, label]) => option(value, label)).join('')}
          </div>
          <p class="meta">Mientras dure no sale en Hoy, Mi semana, Modo Grupo ni en los avisos, y su pago no vence por días. Sigue en Alumnos. Vuelve solo ese día; "Reanudar" lo trae antes.</p>
          <div class="inline-actions">
            <button class="primary small" type="submit">Pausar</button>
            <button class="secondary small" type="button" data-ficha-sheet-close>Cancelar</button>
          </div>
        </form>`;
  }

  // v0.9.65 · "Marcar asistencia": calendario del mes. Cada toque: vacío → ✓ Vino → ✗ No vino → vacío
  // (markClientAttendance, la misma marca de Hoy). Días con series = Vino con punto, no se cambian.
  // Arriba, el mismo conteo del pago de la ficha (getClientPaymentPeriod).
  function renderAttendanceCalendar(client, sheet) {
    const id = escapeHtml(client.id);
    const today = getTodayLocalDate();
    const cal = attendanceCalendarApi.build({
      month: sheet.month,
      today,
      entries: attendanceApi.entries(client),
      setDates: getClientClassDates(client, today).sessions.map((session) => session.date),
      weekdays: getClientAgendaWeekdays(client),
      paidAt: periodApi && periodApi.isDate(client.paidAt) ? client.paidAt : ''
    });
    const pay = periodApi
      ? attendanceCalendarApi.payLine(
        client,
        getClientPaymentPeriod(client, today),
        client.payment_status === 'pending' && client.paidAt ? getClientPaymentPeriod({ ...client, payment_status: 'paid' }, today) : null,
        periodApi.shortDate
      )
      : null;
    const mark = { attended: '✓', no_show: '✗', rescheduled: 'R' };
    const cell = (day) => {
      if (!day) {
        return '<span class="att-cal-cell is-out" aria-hidden="true"></span>';
      }
      const classes = ['att-cal-cell', day.status ? `is-${day.status.replace('_', '-')}` : 'is-empty'];
      if (day.scheduled) classes.push('is-scheduled');
      if (day.today) classes.push('is-today');
      if (day.withSets) classes.push('is-sets');
      if (day.payStart) classes.push('is-pay-start');
      return `<button class="${classes.join(' ')}" type="button" data-ficha-cal-day="${day.date}" data-client-id="${id}" data-status="${day.status}"${day.future ? ' disabled' : ''}${day.locked ? ' aria-disabled="true"' : ''} aria-label="${escapeHtml(attendanceCalendarApi.cellLabel(day))}">`
        + `<span class="att-cal-num">${day.day}</span><span class="att-cal-mark" aria-hidden="true">${mark[day.status] || ''}</span>`
        + `${day.withSets ? '<span class="att-cal-dot" aria-hidden="true"></span>' : ''}${day.payStart ? '<span class="att-cal-pay" aria-hidden="true">$</span>' : ''}</button>`;
    };
    return `
        <div class="client-sheet att-cal" data-ficha-calendar data-client-id="${id}" data-month="${cal.month}">
          <h3>Marcar asistencia</h3>
          ${pay ? `<p class="client-ficha-pay is-${escapeHtml(pay.tone)} att-cal-pay-line" data-ficha-cal-pay aria-live="polite">${escapeHtml(pay.text)}</p>` : ''}
          <div class="att-cal-head">
            <button class="ghost small att-cal-nav" type="button" data-ficha-cal-month="${cal.prevMonth}" data-client-id="${id}" aria-label="Mes anterior">◀</button>
            <strong data-ficha-cal-title>${escapeHtml(cal.title)}</strong>
            <button class="ghost small att-cal-nav" type="button" data-ficha-cal-month="${cal.nextMonth}" data-client-id="${id}" aria-label="Mes siguiente"${cal.nextMonth ? '' : ' disabled'}>▶</button>
          </div>
          <div class="att-cal-grid" role="group" aria-label="Asistencia de ${escapeHtml(cal.title)}">
            ${attendanceCalendarApi.WEEKDAY_LETTERS.map((letter) => `<span class="att-cal-wd" aria-hidden="true">${letter}</span>`).join('')}
            ${cal.weeks.map((week) => week.map(cell).join('')).join('')}
          </div>
          <p class="meta att-cal-legend">Toca un día: ✓ Vino → ✗ No vino → vacío. <span class="att-cal-dot" aria-hidden="true"></span> con series (ya cuenta) · borde = su día · $ inicio del pago. "No vino" nunca descuenta.</p>
          <div class="inline-actions">
            <button class="secondary small" type="button" data-ficha-sheet-close>Listo</button>
            <button class="ghost small" type="button" data-ficha-att-form data-client-id="${id}">Vino a otra clase…</button>
          </div>
        </div>`;
  }

  function renderCoachMessageForm(client) {
    const message = String(client.coachMessage || '');
    const id = escapeHtml(client.id);
    return `
        <form class="client-coach-msg" data-coach-msg-form="${id}">
          <label for="coachMessage-${id}">Mensaje del coach <span class="meta">· lo ve arriba en Hoy cuando publicas</span></label>
          <textarea id="coachMessage-${id}" name="coachMessage" maxlength="140" rows="2" placeholder="Ej: ¡Gran semana! Este jueves subimos peso en sentadilla.">${escapeHtml(message)}</textarea>
          <div class="inline-actions">
            <span class="meta" data-coach-msg-count>${message.length}/140</span>
            <button class="secondary small" type="submit">Guardar mensaje</button>
            ${message ? '<button class="ghost small" type="button" data-coach-msg-clear>Borrar</button>' : ''}
          </div>
        </form>`;
  }

  // Lee el formulario de una hoja abierta y lo guarda en clientUi.sheet (para redibujar sin perderlo).
  function readClientSheet(form) {
    const data = new FormData(form);
    const sheet = { ...(clientUi.sheet || {}) };
    ['date', 'status', 'target', 'time', 'modality', 'mode', 'service', 'groupSize', 'until', 'reason'].forEach((name) => {
      if (data.has(name)) {
        sheet[name] = String(data.get(name) || '');
      }
    });
    if (form.querySelector('[name="weekday"]')) {
      sheet.weekdays = data.getAll('weekday').map(Number);
    }
    return sheet;
  }

  function closeClientSheet() {
    clientUi.sheet = null;
    renderClients();
  }

  function fichaToast(message, tone = 'ok') {
    setClientNotice(message, tone);
    showClientToast(message, tone);
  }

  function submitClientSheet(form) {
    const clientId = form.getAttribute('data-client-id');
    const client = getClientById(clientId);
    const sheet = readClientSheet(form);
    clientUi.sheet = sheet;
    if (!client || !attendanceApi) {
      return;
    }
    const today = getTodayLocalDate();
    const name = getGroupShortName(clientId);
    // Clase elegida: una de ese día ("slot|clave") u "Otra hora…" (hora y tipo).
    const chosenTarget = (date) => {
      if (sheet.target && sheet.target.startsWith('slot|')) {
        const key = sheet.target.slice(5);
        const slot = getAgendaSlotsForDate(new Date(`${date}T00:00:00`)).find((item) => item.key === key);
        return slot ? { time: slot.time === 'Sin hora' ? '' : slot.time, modality: slot.modality, groupSize: slot.groupSize, slotKey: key } : null;
      }
      const time = attendanceApi.cleanTime(sheet.time);
      return time ? { time, modality: sheet.modality === 'group' ? 'group' : 'personalized', groupSize: client.training_group_size || 2 } : null;
    };
    if (form.getAttribute('data-ficha-sheet-form') === 'pause') {
      const pauses = pauseApi ? pauseApi.withPause(client, { today, until: sheet.until, reason: sheet.reason }) : null;
      if (!pauses) {
        fichaToast('Elige la fecha de vuelta: desde mañana y hasta un año.', 'bad');
        return;
      }
      updateClientLocal(clientId, () => ({ pauses }));
      clientUi.sheet = null;
      fichaToast(`${name}: en pausa hasta el ${pauseApi.shortDate(sheet.until)}.`);
      renderClients();
      return;
    }
    if (form.getAttribute('data-ficha-sheet-form') === 'attendance') {
      const date = sheet.date;
      if (!attendanceApi.isDate(date) || date > today) {
        fichaToast('Elige una fecha de hoy o anterior.', 'bad');
        return;
      }
      if (sheet.status === 'other') {
        const target = chosenTarget(date);
        if (!target) {
          fichaToast('Elige la clase a la que vino (o escribe la hora).', 'bad');
          return;
        }
        if (date === today) {
          setClientClassMove(clientId, date, target);
        }
        markClientAttendance(clientId, date, 'attended', { time: target.time, otherClass: true, classLabel: attendanceApi.classLabel(target) });
      } else {
        markClientAttendance(clientId, date, sheet.status === 'no_show' ? 'no_show' : 'attended', {
          time: getClientSlotOn(clientId, date)?.time || '',
          reason: sheet.status === 'no_show' ? 'No vino (ficha)' : ''
        });
      }
      clientUi.sheet = null;
      fichaToast(`${name}: ${sheet.status === 'no_show' ? 'No vino' : sheet.status === 'other' ? 'Vino a otra clase' : 'Vino'} el ${formatFichaDate(date)}.`);
      renderClients();
      return;
    }
    if (sheet.mode === 'permanent') {
      const change = attendanceApi.scheduleChange({ weekdays: sheet.weekdays, time: sheet.time, service: sheet.service, modality: sheet.modality, groupSize: sheet.groupSize });
      if (!change) {
        fichaToast('Marca al menos un día y escribe la hora.', 'bad');
        return;
      }
      updateClientLocal(clientId, () => change);
      clientUi.sheet = null;
      fichaToast(`${name}: desde ahora ${attendanceApi.classLabel({ time: change.schedule_notes, modality: change.training_modality })} · ${change.training_days}.`);
      renderClients();
      return;
    }
    const date = sheet.date;
    const target = attendanceApi.isDate(date) && date >= today ? chosenTarget(date) : null;
    if (!target) {
      fichaToast('Elige la fecha (hoy o después) y la clase.', 'bad');
      return;
    }
    setClientClassMove(clientId, date, target);
    clientUi.sheet = null;
    fichaToast(`${name}: el ${formatFichaDate(date)} va a ${attendanceApi.classLabel(target)}.`);
    renderClients();
  }

  function saveCoachMessage(clientId, text) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 140);
    updateClientLocal(clientId, () => ({ coachMessage: clean || undefined }));
    clientUi.coachMsgOpenId = '';
    fichaToast(clean ? 'Mensaje guardado. Publica para que le llegue.' : 'Mensaje borrado. Publica para quitárselo.');
    renderClients();
  }

  function saveFichaPaidAt(form) {
    const clientId = form.getAttribute('data-ficha-paid-at-form');
    const value = String(new FormData(form).get('paidAt') || '').trim();
    const parsed = periodApi ? periodApi.parseStartDate(value, getTodayLocalDate()) : undefined;
    if (!parsed) {
      fichaToast('Inicio del pago: una fecha válida que no sea futura.', 'bad');
      return;
    }
    updateClientLocal(clientId, () => ({ paidAt: parsed }));
    fichaToast('Inicio del pago guardado.');
    renderClients();
  }

  function renderClientFicha(client) {
    const id = escapeHtml(client.id);
    const name = escapeHtml(getClientDisplayName(client));
    const assignment = getActiveTrainingAssignment(client.id);
    const stats = getClientFichaStats(client);
    const notes = getClientInternalNotes(client);
    const dot = getClientDotTone(client);
    const folds = clientUi.folds || {};
    const editing = clientUi.formOpen && clientUi.editingId === client.id;
    const canProgress = getActiveTrainingClients().some((item) => item.id === client.id);
    const canStudentView = client.client_status === 'active' && client.active !== false;
    const fold = (key, summaryAttrs, title, body, open) => `
        <details class="client-fold" data-fold="${key}" ${open ? 'open' : ''}>
          <summary ${summaryAttrs}>${title}</summary>
          ${open ? `<div class="client-fold-body">${body}</div>` : ''}
        </details>`;
    const shownNotes = notes.slice(0, 5);
    // v0.9.67: ficha según estado. Archivado (Inactivo, "Pausado" a mano o active false) = solo mirar:
    // franja gris con "Reactivar", tarjetas, "Ver progreso" (solo lectura) y los plegables.
    const archived = client.client_status === 'inactive' || client.client_status === 'paused' || client.active === false;
    const publishApi = window.VALHALLA.publish;
    const invitesApi = window.VALHALLA.invites;
    const linked = Boolean(invitesApi?.isLinked?.(client.id));
    const menuOpen = !archived && clientUi.menuId === client.id;
    const msgOpen = clientUi.coachMsgOpenId === client.id;
    const message = String(client.coachMessage || '');
    const inviteAttrs = `data-invite-client="${id}" data-invite-name="${name}" data-invite-phone="${escapeHtml(normalizeChileanPhoneForWhatsApp(client.phone) || '')}"`;
    const sheetClass = (type) => (clientUi.sheet?.clientId === client.id && clientUi.sheet.type === type ? 'primary' : 'secondary');
    const folds_ = `
        <div class="client-folds">
          ${fold('program', 'data-client-fold="program"', 'Programa actual', renderClientProgramFold(client, assignment), folds.program)}
          ${fold('sports', `data-client-sports="${id}"`, 'Ficha deportiva', renderSportsProfilePanel(client), folds.sports)}
          ${fold('data', 'data-client-fold="data"', 'Datos y pagos', renderClientDetailFields(client) + renderClientPayToggle(client), folds.data)}
          ${fold('edit', `data-client-edit="${id}"`, 'Editar', '<div data-client-edit-slot></div>', editing)}
        </div>`;
    const statsHtml = `
        <div class="client-ficha-stats">
          <div class="client-stat"><small>Asistencia últimas 4 semanas</small><strong>${escapeHtml(stats.attendance)}</strong></div>
          <div class="client-stat"><small>Récords este mes</small><strong>${escapeHtml(stats.records)}</strong></div>
        </div>
        <p class="client-ficha-last">Última sesión: <strong>${escapeHtml(stats.lastSession)}</strong></p>
        ${stats.lastFreeExercises ? `<p class="client-ficha-last client-ficha-free" data-ficha-free>Libre: ${escapeHtml(stats.lastFreeExercises)}</p>` : ''}`;
    const notesHtml = `
        ${shownNotes.length ? `
        <div class="client-ficha-internal">
          <h3>Notas internas</h3>
          <ul>${shownNotes.map((note) => `<li>${escapeHtml(note.text)}<span class="meta">${escapeHtml(note.meta)}</span></li>`).join('')}</ul>
          ${notes.length > shownNotes.length ? `<p class="meta">y ${notes.length - shownNotes.length} más.</p>` : ''}
        </div>` : ''}
        ${renderClientRecentPain(client)}`;
    const programLine = `<p class="client-ficha-program">${assignment ? `<span class="meta">Programa actual</span> <strong>${escapeHtml(assignment.programName || 'Programa')}</strong>` : '<span class="meta">Sin programa asignado</span>'}</p>`;

    if (archived) {
      const last = stats.lastSession && stats.lastSession !== '—' ? `última sesión ${stats.lastSession.split(' · ')[0]}` : 'sin sesiones';
      return `
      <section class="client-ficha is-archived" data-client-detail-panel="${id}" data-client-panel-type="details" data-ficha-state="archived" aria-label="Ficha de ${name}">
        <button class="ghost client-back" type="button" data-client-back>◀ Alumnos</button>
        <header class="client-ficha-head">
          <h2 class="client-ficha-name">${name}</h2>
          <div class="client-ficha-archived" data-ficha-archived>
            <span><strong>${escapeHtml(dot.label)}</strong> · ${escapeHtml(last)}</span>
            <button class="secondary small" type="button" data-ficha-reactivate="${id}">Reactivar</button>
          </div>
          <div class="client-ficha-sub">${escapeHtml(getClientGroupLabel(client))}</div>
          ${programLine}
        </header>
        ${statsHtml}
        <div class="client-ficha-row">
          <button class="secondary small" type="button" data-client-progress="${id}">Ver progreso</button>
        </div>
        ${notesHtml}
        ${folds_}
      </section>`;
    }

    return `
      <section class="client-ficha" data-client-detail-panel="${id}" data-client-panel-type="details" data-ficha-state="active" aria-label="Ficha de ${name}">
        <button class="ghost client-back" type="button" data-client-back>◀ Alumnos</button>
        <header class="client-ficha-head">
          <div class="client-ficha-top">
            <p class="client-ficha-state"><span class="client-dot ${dot.tone}" aria-hidden="true"></span>${escapeHtml(dot.label)}</p>
            <button class="client-ficha-more${menuOpen ? ' is-open' : ''}" type="button" data-ficha-menu-toggle="${id}" aria-haspopup="menu" aria-expanded="${menuOpen}" aria-label="Más acciones">⋯</button>
          </div>
          ${menuOpen ? `
          <div class="client-ficha-menu" role="menu" data-ficha-menu="${id}">
            ${pauseApi ? (dot.pause
              ? `<button type="button" role="menuitem" data-ficha-resume="${id}">Reanudar</button>`
              : `<button type="button" role="menuitem" data-ficha-sheet="pause" data-client-id="${id}">Pausar</button>`) : ''}
            <button type="button" role="menuitem" data-ficha-deactivate="${id}">Desactivar</button>
            ${linked ? `<button class="client-account-danger" type="button" role="menuitem" data-invite-unlink ${inviteAttrs}>Quitar acceso</button>` : ''}
          </div>` : ''}
          <h2 class="client-ficha-name">${name}</h2>
          ${assignment && publishApi?.renderPublishedLine ? publishApi.renderPublishedLine(client.id, assignment) : ''}
          <div class="client-ficha-sub">${escapeHtml(getClientGroupLabel(client))}</div>
          ${renderClientPayLine(client)}
          ${programLine}
        </header>
        ${statsHtml}
        ${attendanceApi ? `
        <div class="client-ficha-quick" data-ficha-quick>
          <button class="${sheetClass('attendance')}" type="button" data-ficha-sheet="attendance" data-client-id="${id}">Marcar asistencia</button>
          <button class="${sheetClass('move')}" type="button" data-ficha-sheet="move" data-client-id="${id}">Cambiar de clase</button>
        </div>
        ${dot.pause ? `
        <div class="client-ficha-paused" data-ficha-paused>
          <span><strong>${escapeHtml(dot.label)}</strong>${pauseApi.reasonLabel(dot.pause) ? ` · ${escapeHtml(pauseApi.reasonLabel(dot.pause))}` : ''}<span class="meta">No sale en Hoy, Mi semana ni Modo Grupo. Vuelve solo ese día.</span></span>
          <button class="secondary small" type="button" data-ficha-resume="${id}">Reanudar</button>
        </div>` : ''}
        ${renderClientSheet(client)}` : ''}
        <div class="client-ficha-row" data-ficha-buttons>
          <button class="secondary small" type="button" data-client-progress="${id}" ${canProgress ? '' : 'disabled'}>Progreso</button>
          <button class="secondary small" type="button" data-client-student-view="${id}" ${canStudentView ? '' : 'disabled'}>Vista alumno</button>
          ${cardCoreApi && cardApi ? `<button class="secondary small" type="button" data-client-card-month="${id}" ${canProgress ? '' : 'disabled'}>Tarjeta del mes</button>` : ''}
        </div>
        ${renderClientProposals(client)}
        <div class="client-coach-fold" data-coach-msg-fold="${id}">
          <button class="ghost small client-coach-toggle" type="button" data-coach-msg-toggle="${id}" aria-expanded="${msgOpen}">✎ Mensaje del coach</button>
          ${message && !msgOpen ? `<p class="client-coach-preview" data-coach-msg-preview>“${escapeHtml(message.length > 60 ? `${message.slice(0, 57).trimEnd()}…` : message)}”</p>` : ''}
          ${msgOpen ? renderCoachMessageForm(client) : ''}
        </div>
        ${assignment && publishApi ? publishApi.renderStatus(client.id, assignment, { hideWhenPublished: true }) : (assignment ? '' : '<p class="meta client-ficha-nopub">Para publicar al alumno, primero asígnale un programa.</p>')}
        ${notesHtml}
        ${invitesApi ? invitesApi.renderSection(client, { name: getClientDisplayName(client), phone: normalizeChileanPhoneForWhatsApp(client.phone) }) : ''}
        ${folds_}
      </section>`;
  }

  // ---- v0.9.69 · Propuestas del alumno (serie extra / cambio de ejercicio) ----
  // Vienen de "Traer registros" (proposals-core.js). "Aprobar" = cambio "De aquí en adelante" solo
  // para este alumno (trainingsV08.clientOverrides, nunca el programa común); "Rechazar" = queda
  // solo lo que hizo ese día. La decisión vive en trainingsV08.studentProposals.

  // Ejercicio de hoy en su programa (con sus cambios "de aquí en adelante") al que apunta la propuesta,
  // o null si ya no aplica (otro programa, día o ejercicio cambiado).
  function getProposalTarget(clientId, proposal) {
    const assignment = getActiveTrainingAssignment(clientId);
    const programDay = (assignment?.days || []).find((day) => day.id === proposal.dayId) || null;
    if (!overridesApi || !assignment || !programDay) {
      return null;
    }
    const day = getEffectiveProgramDay(clientId, assignment, programDay, getTodayLocalDate());
    const exercise = (day?.exercises || []).find((item) => item.id === proposal.exerciseId) || null;
    if (!exercise || exercise.overrideScope === 'today') {
      return null;
    }
    if (proposal.kind === 'swap') {
      const libraryExercise = findRoutineExercise(proposal.newLibraryId)
        || (state.exerciseLibrary || []).find((item) => item && item.id === proposal.newLibraryId) || null;
      if (!libraryExercise || exercise.libraryExerciseId === proposal.newLibraryId) {
        return null;
      }
      return { assignment, day, exercise, libraryExercise };
    }
    return Number(exercise.sets) >= proposalsApi.MAX_SETS ? null : { assignment, day, exercise, libraryExercise: null };
  }

  function formatProposalDate(value) {
    const text = formatGroupShortDate(value);
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  function renderClientProposals(client) {
    if (!proposalsApi) {
      return '';
    }
    const info = proposalsApi.view(state, client.id);
    const note = clientUi.proposalsNote?.clientId === client.id ? clientUi.proposalsNote.text : '';
    if (!info.pending.length && !info.expired && !note) {
      return '';
    }
    const id = escapeHtml(client.id);
    const items = info.pending.map((proposal) => {
      const target = getProposalTarget(client.id, proposal);
      const key = escapeHtml(proposal.key);
      return `
          <li class="client-proposal" data-proposal="${key}" data-proposal-kind="${escapeHtml(proposal.kind)}">
            <p class="client-proposal-text"><strong>${escapeHtml(formatProposalDate(proposal.date))}</strong> · ${escapeHtml(proposalsApi.describe(proposal))}</p>
            <p class="meta" data-proposal-effect>${target ? escapeHtml(proposalsApi.approveText(proposal)) : 'Ya no aplica a su programa de hoy: solo queda el registro de ese día.'}</p>
            <div class="client-proposal-actions">
              <button class="primary small" type="button" data-proposal-approve="${key}" data-client-id="${id}" ${target ? '' : 'disabled'}>Aprobar</button>
              <button class="secondary small" type="button" data-proposal-reject="${key}" data-client-id="${id}">${target ? 'Rechazar' : 'Descartar'}</button>
            </div>
          </li>`;
    }).join('');
    return `
        <section class="client-proposals" data-client-proposals="${id}" aria-label="Propuestas de ${escapeHtml(getClientFirstName(client))}">
          <h3>Propuestas${info.pending.length ? ` (${info.pending.length})` : ''}</h3>
          ${note ? `<p class="client-proposals-note" data-proposals-note>${escapeHtml(note)}</p>` : ''}
          ${info.pending.length ? `<p class="meta">Lo hizo en su sesión y ya quedó registrado. Aprobar lo deja en su programa de aquí en adelante; Rechazar deja solo el registro de ese día.</p><ul>${items}</ul>` : ''}
          ${info.expired ? `<p class="meta" data-proposals-expired>${info.expired === 1 ? '1 propuesta vencida' : `${info.expired} propuestas vencidas`} (más de ${proposalsApi.MAX_PENDING} pendientes): quedó solo el registro del día.</p>` : ''}
        </section>`;
  }

  function setStudentProposals(list) {
    ensureTrainingsV08State();
    state.trainingsV08.studentProposals = list;
    saveSessionState();
  }

  function approveStudentProposal(clientId, key) {
    const proposal = proposalsApi?.detect(state, clientId).find((item) => item.key === key) || null;
    const target = proposal ? getProposalTarget(clientId, proposal) : null;
    if (!proposal || !target) {
      fichaToast('Esta propuesta ya no aplica a su programa de hoy.', 'warn');
      renderClients();
      return;
    }
    const { assignment, day, exercise } = target;
    const repMin = exercise.repMin ?? exercise.repRangeMin ?? null;
    const repMax = exercise.repMax ?? exercise.repRangeMax ?? null;
    const libraryExercise = target.libraryExercise
      || { id: exercise.libraryExerciseId || '', name: exercise.exerciseName || 'Ejercicio', category: exercise.category || 'OTROS' };
    const sets = proposal.kind === 'swap' ? Number(exercise.sets) || 1 : Math.min(proposalsApi.MAX_SETS, (Number(exercise.sets) || 0) + proposal.extraSets);
    const override = overridesApi.createOverride({
      createId: dataApi.createId,
      client: { id: clientId },
      assignment,
      day,
      kind: 'replace',
      scope: 'forward',
      date: getTodayLocalDate(),
      libraryExercise,
      values: { sets, repMin, repMax, targetWeight: proposal.kind === 'swap' ? proposal.weight : Number(exercise.targetWeight || 0) },
      replaced: exercise
    });
    if (proposal.kind === 'extra') {
      // El mismo ejercicio con todo lo suyo (notas, RIR, por lado…) y más series.
      const copy = { ...exercise };
      ['overrideId', 'overrideScope', 'overrideKind', 'blockId'].forEach((field) => delete copy[field]);
      override.exercise = { ...copy, id: override.exercise.id, sets };
      // La Nota del coach sigue con el ejercicio.
      const note = coachNoteApi?.find(state.trainingsV08?.coachNotes, clientId, exercise.id);
      if (note) {
        setCoachNotes(coachNoteApi.withNote(state.trainingsV08.coachNotes, { clientId, exerciseId: override.exercise.id, text: note.text }));
      }
    }
    override.fromProposal = proposal.key;
    getClientOverrides({ create: true }).push(override);
    let decisions = proposalsApi.decide(state.trainingsV08.studentProposals, { key, clientId, status: 'approved', overrideId: override.id });
    state.trainingsV08.studentProposals = decisions;
    // Las otras pendientes del mismo ejercicio que ya no aplican se descartan solas.
    const stale = proposalsApi.view(state, clientId).pending
      .filter((item) => item.exerciseId === proposal.exerciseId && item.dayId === proposal.dayId && !getProposalTarget(clientId, item));
    stale.forEach((item) => { decisions = proposalsApi.decide(decisions, { key: item.key, clientId, status: 'dismissed' }); });
    setStudentProposals(decisions);
    const dismissedText = stale.length ? ` y ${stale.length} más ${stale.length === 1 ? 'descartada' : 'descartadas'}` : '';
    clientUi.proposalsNote = { clientId, text: `✓ Aprobada: ${proposalsApi.approveText(proposal)}${dismissedText ? ` Y ${stale.length} más ${stale.length === 1 ? 'descartada' : 'descartadas'} (ya no aplicaban).` : ''}` };
    fichaToast(`${getGroupShortName(clientId)}: aprobada${dismissedText}. ${proposalsApi.approveText(proposal)}${getGroupPublishReminder(clientId)}`);
    renderClients();
  }

  function rejectStudentProposal(clientId, key) {
    if (!proposalsApi) {
      return;
    }
    clientUi.proposalsNote = null;
    setStudentProposals(proposalsApi.decide(state.trainingsV08?.studentProposals, { key, clientId, status: 'rejected' }));
    fichaToast(`${getGroupShortName(clientId)}: quedó solo el registro de ese día.`);
    renderClients();
  }

  function closeClientForm() {
    clientUi.formOpen = false;
    clientUi.editingId = null;
    clearClientForm();
    els.clientFormPanel?.classList.add('hidden');
  }

  function openClientFicha(clientId, foldKey = '') {
    if (!(clientUi.records || []).some((item) => item.id === clientId)) {
      return;
    }
    if (clientUi.editingId && clientUi.editingId !== clientId) {
      closeClientForm();
    }
    clientUi.detailId = clientId;
    clientUi.proposalsNote = null;
    clientUi.folds = foldKey ? { [foldKey]: true } : {};
    clientUi.menuId = '';
    clientUi.coachMsgOpenId = '';
    // v0.9.49: "Cuenta de la app" se vuelve a consultar al abrir la ficha.
    window.VALHALLA.invites?.refresh?.(clientId);
    renderClients();
    window.scrollTo(0, 0);
  }

  function closeClientFicha() {
    if (clientUi.editingId) {
      closeClientForm();
    }
    clientUi.detailId = '';
    clientUi.folds = {};
    renderClients();
  }

  // Plegables de la ficha: el estado vive en clientUi para que sobrevivan a cada re-dibujo.
  function toggleClientFichaFold(element) {
    if (element.hasAttribute('data-client-edit')) {
      const clientId = element.getAttribute('data-client-edit');
      if (clientUi.formOpen && clientUi.editingId === clientId) {
        closeClientForm();
        setClientNotice('', 'neutral');
        renderClients();
      } else {
        editClientById(clientId);
      }
      return;
    }
    const key = element.hasAttribute('data-client-sports') ? 'sports' : element.getAttribute('data-client-fold');
    clientUi.folds = { ...(clientUi.folds || {}), [key]: !(clientUi.folds || {})[key] };
    renderClients();
  }

  function renderAuthPanel() {
    if (!els.authPanel) {
      return;
    }

    // El inicio de sesión vive en auth-gate.js; aquí solo se informa la cuenta activa.
    if (supabaseApi && typeof supabaseApi.isCloudEnabled === 'function' && supabaseApi.isCloudEnabled()) {
      const user = window.VALHALLA.authGate?.getUser?.();
      els.authPanel.innerHTML = `
        <div class="st-card st-account">
          <div class="st-account-top">
            <strong class="st-email">${user?.email ? escapeHtml(user.email) : 'Sesión iniciada'}</strong>
            <span class="st-version">v${escapeHtml(window.VALHALLA.syncCore?.APP_VERSION || '')}</span>
          </div>
          <div class="st-account-foot">
            <span class="st-chip" id="authPanelSyncStatus"></span>
            <button class="st-link" type="button" id="authPanelLogout">Cerrar sesión</button>
          </div>
        </div>`;
      renderSyncChip();
      document.getElementById('authPanelLogout')?.addEventListener('click', () => window.VALHALLA.authGate?.signOut?.());
      return;
    }

    els.authPanel.innerHTML = `<div class="st-card st-account"><div class="st-account-top"><strong class="st-email">Modo Local</strong><span class="st-version">v${escapeHtml(window.VALHALLA.syncCore?.APP_VERSION || '')}</span></div><p class="st-muted">Los datos siguen guardándose en este equipo.</p></div>`;
  }

  // Chip de la nube en Ajustes → Cuenta: verde "Nube al día" o el estado actual.
  function renderSyncChip() {
    const chip = document.getElementById('authPanelSyncStatus');
    if (!chip) {
      return;
    }
    const synced = window.VALHALLA.cloudSync?.status?.() === 'synced';
    chip.textContent = synced ? 'Nube al día' : `Nube: ${window.VALHALLA.cloudSync?.statusText?.() || 'verificando…'}`;
    chip.classList.toggle('st-chip--ok', synced);
  }

  // Barra inferior: Hoy · Alumnos · Programas · Ajustes. Hoy y Programas son vistas de
  // Entrenamientos (data-nav-view); Modo Grupo cuenta como Hoy y Progreso como Alumnos.
  function updateNavActive() {
    const view = trainingUi.activeTrainingView;
    const key = currentSection === 'trainings'
      ? (view === 'planning' ? 'trainings:planning' : view === 'progress' ? 'clients' : 'trainings:today')
      : currentSection;
    document.querySelectorAll('[data-nav]').forEach((button) => {
      const id = button.hasAttribute('data-nav-view') ? `${button.getAttribute('data-nav')}:${button.getAttribute('data-nav-view')}` : button.getAttribute('data-nav');
      button.classList.toggle('active', id === key);
    });
  }

  // "Progreso" en la tarjeta de un alumno: la vista Progreso de siempre, con ese alumno elegido.
  function openClientProgress(clientId) {
    // v0.9.67: un alumno inactivo no está en la lista de activos: su Progreso se abre en solo lectura,
    // sin cambiar el alumno elegido en las pantallas que editan sesiones.
    if (!getActiveTrainingClients().some((client) => client.id === clientId)) {
      if (!getClientById(clientId)) {
        return;
      }
      progressUi.clientId = '';
      trainingUi.returnToProgress = false;
      trainingUi.activeTrainingView = 'progress';
      trainingUi.readOnlyProgressId = clientId;
      show('trainings');
      renderTrainings();
      window.scrollTo(0, 0);
      return;
    }
    trainingUi.readOnlyProgressId = '';
    trainingUi.selectedClientId = clientId;
    trainingUi.selectedExercise = '';
    if (els.historyExercise) {
      els.historyExercise.value = '';
    }
    setActiveSessionForClient(clientId);
    progressUi.clientId = '';
    trainingUi.returnToProgress = false;
    trainingUi.activeTrainingView = 'progress';
    show('trainings');
    renderTrainings();
    window.scrollTo(0, 0);
  }

  // "‹ Ficha": vuelve a la ficha del mismo alumno.
  function closeClientProgress(clientId) {
    trainingUi.readOnlyProgressId = '';
    clientUi.detailId = clientId || '';
    clientUi.folds = {};
    show('clients');
    renderClients();
    window.scrollTo(0, 0);
  }

  // v0.9.39: Progreso del alumno (se llega desde su ficha). Solo presentación: usa las sesiones
  // guardadas y los mismos cálculos de la ficha (asistencia, récords) y de la vista del alumno
  // (racha). No escribe datos; tocar una sesión la abre en el editor como el antiguo "Abrir".
  const progressUi = { clientId: '', exercise: '', showAll: false };
  const PG_WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

  const pgNumber = (value) => String(Math.round(Number(value || 0) * 100) / 100).replace('.', ',');

  // Por ejercicio con registros: una entrada por sesión con su mejor serie. Con kilos manda el
  // peso máximo (empate: más reps); sin kilos, las repeticiones máximas.
  function getProgressExercises(clientId) {
    const byKey = new Map();
    let seq = 0;
    sortSessionsByDateAsc(getTrainingSessionsByClient(clientId)).forEach((session) => {
      getSessionExercises(session).forEach((exercise) => {
        seq += 1;
        const name = String(exercise.exerciseName || '').trim();
        // v0.9.44: por tiempo va en su propia ficha (segundos); nunca se mezcla con kilos.
        const timed = isTimedExercise(exercise);
        const key = timed ? `${name.toLowerCase()}::time` : name.toLowerCase();
        const sets = timed
          ? getExerciseSets(exercise)
            .filter((setEntry) => setEntry.completed !== false && getSetType(setEntry) === 'S')
            .map((setEntry) => ({ weight: 0, reps: 0, seconds: Number(setEntry.seconds) || 0 }))
            .filter((setEntry) => setEntry.seconds > 0)
          : getExerciseSets(exercise)
            .filter((setEntry) => setEntry.completed !== false)
            .map((setEntry) => ({ weight: Number(setEntry.weight) || 0, reps: Number(setEntry.reps) || 0 }))
            .filter((setEntry) => setEntry.weight > 0 || setEntry.reps > 0);
        if (!name || !sets.length) {
          return;
        }
        const item = byKey.get(key) || { name, entries: [], ...(timed ? { timed: true } : {}) };
        const previous = item.entries[item.entries.length - 1];
        if (previous && previous.sessionId === session.id) {
          previous.sets.push(...sets);
        } else {
          item.entries.push({ sessionId: session.id, date: session.date || '', sets });
        }
        item.name = name;
        if (exercise.perSide === true) {
          item.perSide = true;
        }
        item.lastDate = session.date || '';
        item.lastSeq = seq;
        byKey.set(key, item);
      });
    });
    const list = [...byKey.values()];
    list.forEach((item) => {
      item.usesWeight = !item.timed && item.entries.some((entry) => entry.sets.some((setEntry) => setEntry.weight > 0));
      item.entries.forEach((entry) => {
        if (item.timed) {
          entry.top = entry.sets.reduce((best, setEntry) => (!best || setEntry.seconds > best.seconds ? setEntry : best), null);
          entry.value = entry.top.seconds;
          return;
        }
        entry.top = entry.sets.reduce((best, setEntry) => {
          if (!best) return setEntry;
          if (item.usesWeight) {
            return setEntry.weight > best.weight || (setEntry.weight === best.weight && setEntry.reps > best.reps) ? setEntry : best;
          }
          return setEntry.reps > best.reps ? setEntry : best;
        }, null);
        entry.value = item.usesWeight ? entry.top.weight : entry.top.reps;
      });
    });
    return list.sort((a, b) => String(b.lastDate).localeCompare(String(a.lastDate)) || (a.lastSeq - b.lastSeq));
  }

  // Récord de un ejercicio: la sesión con la mejor serie (empate de peso: más reps). También lo usa Modo Grupo.
  function getProgressRecordEntry(item) {
    return item.entries.reduce((best, entry) => (!best || entry.value > best.value || (entry.value === best.value && entry.top.reps > best.top.reps) ? entry : best), null);
  }

  function formatProgressSet(item, setEntry) {
    if (!setEntry) return '—';
    if (item.timed) return `${pgNumber(setEntry.seconds)} s`;
    if (!item.usesWeight) return `${setEntry.reps} reps`;
    return setEntry.reps ? `${pgNumber(setEntry.weight)} × ${setEntry.reps}` : `${pgNumber(setEntry.weight)} kg`;
  }

  // Gráfico de línea propio (SVG): hasta 12 sesiones, de la más antigua a la más reciente.
  function renderProgressChart(item) {
    const values = item.entries.slice(-12).map((entry) => entry.value);
    const width = 320;
    const height = 132;
    const pad = { left: 14, right: 14, top: 32, bottom: 14 };
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const points = values.map((value, index) => ({
      x: pad.left + (index * (width - pad.left - pad.right)) / Math.max(1, values.length - 1),
      y: max === min ? (height + pad.top - pad.bottom) / 2 : pad.top + ((max - value) * (height - pad.top - pad.bottom)) / span,
      value
    }));
    const line = points.map((point, index) => `${index ? 'L' : 'M'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' ');
    const last = points[points.length - 1];
    const area = `${line} L${last.x.toFixed(1)} ${height} L${points[0].x.toFixed(1)} ${height} Z`;
    const label = `${item.timed ? 'Segundos máximos' : item.usesWeight ? 'Peso máximo' : 'Repeticiones máximas'} por sesión, de ${pgNumber(values[0])} a ${pgNumber(last.value)}`;
    return `
          <svg class="pg-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(label)}">
            <defs><linearGradient id="pgChartFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFCC1A" stop-opacity="0.28"/><stop offset="1" stop-color="#FFCC1A" stop-opacity="0"/></linearGradient></defs>
            <path class="pg-chart-area" d="${area}" fill="url(#pgChartFill)"/>
            <path class="pg-chart-line" d="${line}" fill="none" stroke="#FFCC1A" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
            <text class="pg-chart-value" x="${(last.x + 4).toFixed(1)}" y="${(last.y - 13).toFixed(1)}" text-anchor="end">${escapeHtml(pgNumber(last.value))}</text>
            ${points.map((point, index) => `<circle data-pg-point cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="${index === points.length - 1 ? 6 : 3.5}" fill="${index === points.length - 1 ? '#FFCC1A' : '#1C1B17'}" stroke="#FFCC1A" stroke-width="2"/>`).join('')}
          </svg>`;
  }

  // v0.9.64: ¿el ejercicio es por lado? Lo guardado en sus sesiones, su programa activo o la galería.
  function isProgressPerSide(item, clientId) {
    if (item.timed) return false;
    if (item.perSide) return true;
    const name = labelsApi.fold(item.name);
    const assignment = clientId ? getActiveTrainingAssignment(clientId) : null;
    const inProgram = (assignment?.days || []).some((day) => (day.exercises || []).some((exercise) => exercise.perSide === true && labelsApi.fold(exercise.exerciseName) === name));
    return inProgram || prLibraryItem({ exerciseName: item.name })?.perSide === true;
  }

  function renderProgressExercise(item, clientId = '') {
    const perSide = isProgressPerSide(item, clientId);
    const entries = item.entries;
    const first = entries[0];
    const last = entries[entries.length - 1];
    const record = getProgressRecordEntry(item);
    const diff = Math.round((last.value - first.value) * 100) / 100;
    const unit = item.timed ? 's' : item.usesWeight ? 'kg' : 'reps';
    const up = entries.length > 1 && diff > 0;
    const deltaText = entries.length < 2
      ? 'Una sola sesión registrada'
      : up
        ? `▲ +${pgNumber(diff)} ${unit} desde el inicio`
        : diff < 0 ? `${pgNumber(diff).replace('-', '−')} ${unit} desde el inicio` : 'Igual que al inicio';
    const map = prMuscleMap();
    const figure = map ? map.figureHtml(prZones(prLibraryItem({ exerciseName: item.name }), item.name), 'pg') : '';
    return `
        <article class="pg-ex" aria-label="Progreso en ${escapeHtml(item.name)}">
          <div class="pg-ex-head">
            ${figure ? `<div class="pg-ex-fig">${figure}</div>` : ''}
            <div class="pg-ex-text">
              <h3 class="pg-ex-name">${escapeHtml(item.name)}</h3>
              ${perSide ? '<p class="pg-side" data-pg-side>Reps por lado</p>' : ''}
              <p class="pg-delta${up ? ' is-up' : ''}">${escapeHtml(deltaText)}</p>
            </div>
          </div>
          ${entries.length < 2 ? '<p class="pg-few">Aún hay pocas sesiones para ver la curva</p>' : renderProgressChart(item)}
          <div class="pg-boxes">
            <div class="pg-box pg-box--record" data-pg-box="record"><small>RÉCORD</small><strong>${escapeHtml(formatProgressSet(item, record.top))}</strong></div>
            <div class="pg-box" data-pg-box="last"><small>ÚLTIMA VEZ</small><strong>${escapeHtml(formatProgressSet(item, last.top))}</strong></div>
            <div class="pg-box" data-pg-box="first"><small>PRIMERA</small><strong>${escapeHtml(formatProgressSet(item, first.top))}</strong></div>
          </div>
        </article>`;
  }

  // Sesiones en que la carga máxima de algún ejercicio superó todo lo anterior (como en la ficha).
  function getProgressRecordSessionIds(sessions) {
    const best = new Map();
    const ids = new Set();
    sortSessionsByDateAsc(sessions).forEach((session) => {
      getSessionExercises(session).forEach((exercise) => {
        const name = String(exercise.exerciseName || '').trim().toLowerCase();
        // v0.9.44: por tiempo compara segundos, aparte de los kilos.
        const timed = isTimedExercise(exercise);
        const key = timed && name ? `${name}::time` : name;
        const top = getExerciseSets(exercise).reduce((max, setEntry) => {
          const value = Number(timed ? setEntry.seconds : setEntry.weight);
          return setEntry.completed !== false && Number.isFinite(value) && value > 0 ? Math.max(max, value) : max;
        }, 0);
        if (!key || !top) return;
        const previous = best.get(key) || 0;
        if (previous > 0 && top > previous) ids.add(session.id);
        best.set(key, Math.max(previous, top));
      });
    });
    return ids;
  }

  function renderProgressSession(session, recordIds) {
    const date = new Date(`${session.date}T00:00:00`);
    const valid = Boolean(session.date) && !Number.isNaN(date.getTime());
    const exercises = getSessionExercises(session);
    const done = exercises.reduce((sum, exercise) => sum + countExerciseSets(exercise, { type: 'S' }), 0);
    const planned = exercises.reduce((sum, exercise) => sum + Number(exercise.plannedSets || 0), 0);
    const tag = recordIds.has(session.id)
      ? ['record', 'Récord']
      : session.status === 'completed' || (planned > 0 && done >= planned) ? ['done', 'Completa'] : ['partial', 'Incompleta'];
    const studentSets = studentImportApi ? studentImportApi.countStudentSets(session) : 0;
    // v0.9.45: "AMRAP 12 · 5 rondas + 12" (un circuito no son series).
    const circuitLines = circuitsApi && Array.isArray(session.circuits) ? session.circuits.map(circuitsApi.formatSessionEntry).filter(Boolean) : [];
    const routine = getSessionRoutineLabel(session);
    return `
          <button class="pg-session" type="button" data-training-open-session="${escapeHtml(session.id)}"${trainingUi.readOnlyProgressId ? ' disabled' : ''}>
            <span class="pg-session-date"><span class="pg-session-day">${valid ? date.getDate() : '—'}</span><span class="pg-session-month">${valid ? FICHA_MONTHS[date.getMonth()].toUpperCase() : ''}</span></span>
            <span class="pg-session-body">
              <span class="pg-session-title">${escapeHtml(session.title || 'Sesión')}${valid ? ` · ${PG_WEEKDAYS[date.getDay()]}` : ''}</span>
              ${routine && routineChoiceApi ? `<span class="pg-session-routine" data-pg-routine>${escapeHtml(routineChoiceApi.sessionLine(session.date, routine))}</span>` : ''}
              ${isFreeTrainingSession(session) ? `<span class="pg-session-routine pg-session-free" data-pg-free>${escapeHtml(freeTrainingApi.sessionLine(session.date))}${getSessionExerciseNames(session) ? ` · ${escapeHtml(getSessionExerciseNames(session))}` : ''}</span>` : ''}
              ${exercises.length || !circuitLines.length ? `<span class="pg-session-meta">${prPlural(exercises.length, 'ejercicio', 'ejercicios')} · ${done}/${planned} series</span>` : ''}
              ${circuitLines.map((line) => `<span class="pg-session-circuit" data-pg-circuit>${escapeHtml(line)}</span>`).join('')}
              ${studentSets ? `<span class="pg-session-student" data-student-logged>Registrado por el alumno · ${prPlural(studentSets, 'serie', 'series')}</span>` : ''}
              ${getSessionSwapReasons(session.clientId, session.date).map((item) => `<span class="pg-session-reason" data-pg-reason>${escapeHtml(item.text)} · ${escapeHtml(item.swap)}</span>`).join('')}
            </span>
            <span class="pg-tag pg-tag--${tag[0]}">${tag[1]}</span>
          </button>`;
  }

  // "Programa · semana X de Y" desde la fecha de inicio de la asignación (si se puede calcular).
  function getProgressProgramLine(assignment) {
    if (!assignment) return 'Sin programa asignado';
    const name = assignment.programName || 'Programa';
    const weeks = Number(assignment.durationWeeks || 0);
    const start = new Date(`${assignment.startDate || ''}T00:00:00`);
    const today = new Date(`${getTodayLocalDate()}T00:00:00`);
    if (!weeks || Number.isNaN(start.getTime())) return name;
    const week = Math.floor(Math.round((today - start) / 86400000) / 7) + 1;
    return week >= 1 && week <= weeks ? `${name} · semana ${week} de ${weeks}` : name;
  }

  function renderProgressScreen(clientId) {
    const container = document.getElementById('progressScreen');
    if (!container) return;
    if (progressUi.clientId !== clientId) {
      progressUi.clientId = clientId;
      progressUi.exercise = '';
      progressUi.showAll = false;
    }
    const client = getClientById(clientId);
    if (!client) {
      container.innerHTML = '<p class="pg-empty">Elige un alumno en Alumnos para ver su progreso.</p>';
      return;
    }
    const today = getTodayLocalDate();
    const stats = getClientFichaStats(client);
    const streakFn = window.VALHALLA.studentView?.format?.weekStreak;
    const streak = streakFn ? streakFn(stats.dates, today) : 0;
    const exercises = getProgressExercises(clientId);
    // v0.9.44: el mismo nombre por tiempo y con kilos son dos chips distintos ("Plancha · tiempo").
    const chipKey = (item) => (item.timed ? `${item.name}::time` : item.name);
    const current = exercises.find((item) => chipKey(item) === progressUi.exercise) || exercises[0] || null;
    progressUi.exercise = current ? chipKey(current) : '';
    const all = getTrainingSessionsByClient(clientId);
    const recordIds = getProgressRecordSessionIds(all.filter((session) => session.date && session.date <= today && sessionHasWork(session)));
    const sessions = sortSessionsByDateAsc(all.filter((session) => (session.date && session.date <= today) || sessionHasWork(session))).reverse();
    const shown = progressUi.showAll ? sessions : sessions.slice(0, 4);
    const id = escapeHtml(client.id);
    container.innerHTML = `
        <button class="pg-back" type="button" data-progress-back="${id}">‹ Ficha</button>
        <header class="pg-head" data-progress-client="${id}">
          <p class="pg-kicker">PROGRESO</p>
          <h2 class="pg-name">${escapeHtml(getClientDisplayName(client))}</h2>
          <p class="pg-sub">${escapeHtml(getProgressProgramLine(getActiveTrainingAssignment(client.id)))}</p>
        </header>
        <div class="pg-stats">
          <div class="pg-stat" data-pg-stat="attendance"><strong>${escapeHtml(stats.attendance.replace(' de ', '/'))}</strong><small>Asistencia, últimas 4 sem.</small></div>
          <div class="pg-stat" data-pg-stat="records"><strong>${escapeHtml(stats.records)}</strong><small>Récords este mes</small></div>
          <div class="pg-stat" data-pg-stat="streak"><strong>${streak}</strong><small>Racha, semanas</small></div>
        </div>
        ${current ? `
        <h3 class="pg-label">Ejercicio</h3>
        <div class="pg-chips" role="group" aria-label="Ejercicio">
          ${exercises.map((item) => `<button class="pg-chip${item === current ? ' is-active' : ''}" type="button" data-progress-exercise="${escapeHtml(chipKey(item))}" aria-pressed="${item === current}">${escapeHtml(item.name)}${item.timed && exercises.some((other) => other !== item && other.name === item.name) ? ' · tiempo' : ''}</button>`).join('')}
        </div>
        ${renderProgressExercise(current, client.id)}` : '<p class="pg-empty">Aún no hay series registradas.</p>'}
        <h3 class="pg-label">Sesiones</h3>
        <div class="pg-sessions">
          ${shown.length ? shown.map((session) => renderProgressSession(session, recordIds)).join('') : '<p class="pg-empty">Sin sesiones registradas.</p>'}
        </div>
        ${sessions.length > shown.length ? `<button class="pg-link pg-all" type="button" data-progress-all>Ver todas (${sessions.length})</button>` : ''}`;
  }

  // Abrir una sesión: Hoy con "Edición avanzada de sesiones" abierta y la sesión cargada.
  function openTrainingSession(sessionId, fromProgress = false) {
    const openedSession = findSessionById(sessionId);
    if (openedSession?.clientId) {
      trainingUi.selectedClientId = openedSession.clientId;
    }
    trainingUi.returnToProgress = fromProgress;
    setActiveSessionForClient(trainingUi.selectedClientId, sessionId);
    setTrainingView('today');
    // El editor vive dentro del plegable "Más" de Hoy: se abren los dos para que se vea.
    const moreFold = document.getElementById('trainingTodayMore');
    if (moreFold) {
      moreFold.open = true;
    }
    const advancedEditor = document.getElementById('trainingAdvancedEditor');
    if (advancedEditor) {
      advancedEditor.open = true;
    }
    renderTrainings();
    advancedEditor?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // "En progreso" / "Completar" dentro de la sesión abierta (antes estaban en la lista).
  function renderSessionStatusActions(session) {
    const box = document.getElementById('sessionStatusActions');
    if (!box) return;
    if (!session) {
      box.innerHTML = '';
      box.classList.add('hidden');
      return;
    }
    const id = escapeHtml(session.id);
    box.classList.remove('hidden');
    box.innerHTML = `
      ${trainingUi.returnToProgress ? '<button class="ghost small" type="button" data-progress-return>‹ Progreso</button>' : ''}
      <span class="tag ${getSessionStatusTone(session.status)}">${escapeHtml(getSessionStatusLabel(session.status))}</span>
      <button class="ghost small" type="button" data-training-status="${id}" data-next-status="in_progress" ${session.status === 'in_progress' ? 'disabled' : ''}>En progreso</button>
      <button class="secondary small" type="button" data-training-status="${id}" data-next-status="completed" ${session.status === 'completed' ? 'disabled' : ''}>Completar</button>`;
  }

  function show(section) {
    if (els.cloudModeBadge) {
      els.cloudModeBadge.textContent = isCloudSessionActive() ? 'Modo Cloud' : 'Modo Local';
    }
    renderAuthPanel();
    Object.entries(els.sections).forEach(([name, element]) => {
      element.classList.toggle('hidden', name !== section);
    });
    if (els.nav) {
      els.nav.classList.remove('hidden');
    }
    // Ajustes: al entrar, la Zona de peligro parte plegada y sin archivo elegido.
    if (section === 'settings' && currentSection !== 'settings') {
      if (els.dangerZone) {
        els.dangerZone.open = false;
      }
      resetRestoreUi();
      renderLastExport();
    }
    currentSection = section;
    updateNavActive();
    if (section === 'clients') {
      refreshClients().catch(() => {});
    }
    if (section === 'register') {
      ensureDateValue(document.getElementById('date'));
    }
    if (section === 'trainings') {
      ensureDateValue(els.routineDate);
      refreshTrainingsV08FromCloud().catch(() => {});
    }
  }

  function renderDashboardCards() {
    if (!els.dashboardCards) {
      return;
    }

    const selectedSegment = els.segmentFilter?.value || 'global';
    const highlights = financeApi.getDashboardHighlights(state, new Date(), selectedSegment);

    els.dashboardCards.innerHTML = highlights.map((item) => `
      <div class="card dashboard-card">
        <div class="card-head">
          <div>
            <p class="eyebrow">${escapeHtml(item.title)}</p>
            <h3>${escapeHtml(item.summary)}</h3>
          </div>
          <span class="pill">${escapeHtml(item.badge)}</span>
        </div>
        <p class="muted">${escapeHtml(item.detail)}</p>
        <div class="dashboard-actions">
          <button class="primary small" type="button" data-nav="${escapeHtml(item.nav)}">${escapeHtml(item.buttonLabel)}</button>
        </div>
      </div>`).join('');
  }

  function renderDashboard() {
    const selectedSegment = els.segmentFilter?.value || 'global';
    const dashboard = financeApi.calculateDashboard(state, new Date(), selectedSegment);
    els.metrics.initialCash.textContent = financeApi.formatCurrency(Number(state.profile.initial_cash || 0));
    els.metrics.incomes.textContent = financeApi.formatCurrency(dashboard.incomesReceived);
    els.metrics.expenses.textContent = financeApi.formatCurrency(dashboard.expensesMade);
    els.metrics.available.textContent = financeApi.formatCurrency(dashboard.realAvailable);
    els.metrics.projection.textContent = financeApi.formatCurrency(dashboard.projection);
    els.metrics.savings.textContent = financeApi.formatCurrency(dashboard.suggestedSavings);
    els.metrics.pending.textContent = financeApi.formatCurrency(dashboard.pendingCommitments);
    els.initialCashInput.value = Number(state.profile.initial_cash || 0);

    renderDashboardCards();

    const totalAccountsBalance = financeApi.formatCurrency(dashboard.totalAccountsBalance || 0);
    const operatingBalance = financeApi.formatCurrency(dashboard.operatingBalance || 0);
    const debtPending = financeApi.formatCurrency(dashboard.debtPending || 0);
    document.getElementById('dashboardSummary').innerHTML = `
      <div class="card">
        <h2>Resumen financiero</h2>
        <div class="row">
          <div><strong>Saldo total de cuentas</strong><div class="meta">${totalAccountsBalance}</div></div>
          <div><strong>Saldo operativo</strong><div class="meta">${operatingBalance}</div></div>
        </div>
        <div class="row">
          <div><strong>Compromisos pendientes</strong><div class="meta">${financeApi.formatCurrency(dashboard.pendingCommitments || 0)}</div></div>
          <div><strong>Deuda pendiente</strong><div class="meta">${debtPending}</div></div>
        </div>
      </div>`;

    const categoryOptions = (state.categories || []).map((category) => `<option value="${escapeHtml(category.name)}" ${category.name === 'Monster / bebidas' ? 'selected' : ''}>${escapeHtml(category.name)}</option>`).join('');
    if (els.categorySelect) {
      els.categorySelect.innerHTML = categoryOptions;
    }
    if (els.accountSelect) {
      els.accountSelect.innerHTML = (state.accounts || []).filter((account) => account.isActive !== false).map((account) => `<option value="${account.id}" ${account.isMain ? 'selected' : ''}>${escapeHtml(account.name)}</option>`).join('');
    }
    if (els.quickCategories) {
      els.quickCategories.innerHTML = (state.categories || [])
        .filter((category) => !['Mariela', 'Magic'].includes(category.name))
        .map((category) => `<button class="chip" type="button" data-quick-category="${escapeHtml(category.name)}">${escapeHtml(category.name)}</button>`).join('');
    }

    ensureDateValue(document.getElementById('date'));

    let adviceText = '';
    if (dashboard.realAvailable < Number(state.profile.minimum_reserve || 0)) {
      adviceText = '⚠️ El dinero real disponible está por debajo de la reserva mínima. Considera postergar gastos no esenciales.';
    } else if (dashboard.suggestedSavings > 0) {
      adviceText = `✅ Podrías separar ${financeApi.formatCurrency(dashboard.suggestedSavings)} para ahorro este mes.`;
    } else {
      adviceText = '✅ Tu situación está estable. Mantén el control de los gastos hormiga.';
    }
    els.advice.textContent = adviceText;

    if (dashboard.upcomingItems.length) {
      els.upcoming.innerHTML = dashboard.upcomingItems.slice(0, 8).map((item) => `
        <div class="list-item">
          <div>
            <strong>${escapeHtml(item.name)}</strong>
            <div class="meta">${item.date.toLocaleDateString('es-CL')}</div>
          </div>
          <div class="${item.type === 'income' ? 'ok' : 'bad'}">${item.type === 'income' ? '+' : '-'}${financeApi.formatCurrency(item.amount)}</div>
        </div>`).join('');
    } else {
      els.upcoming.innerHTML = '<div class="muted">Sin movimientos próximos.</div>';
    }

    const monthMovements = financeApi.getMonthMovements(state, new Date()).slice().reverse().filter((movement) => {
      if (!els.segmentFilter || !els.segmentFilter.value || els.segmentFilter.value === 'global') {
        return true;
      }
      return (movement.segment || 'personal') === els.segmentFilter.value;
    });
    els.movementsTable.innerHTML = monthMovements.length ? monthMovements.map((movement) => `
      <div class="list-item">
        <div>
          <strong>${escapeHtml(movement.description)}</strong>
          <div class="meta">${escapeHtml(movement.category)} · ${escapeHtml(movement.date)} · ${escapeHtml(movement.segment || 'personal')} · ${escapeHtml(movement.accountId ? (state.accounts.find((account) => account.id === movement.accountId)?.name || 'Cuenta') : 'Sin cuenta')}</div>
        </div>
        <div class="${movement.type === 'income' ? 'ok' : 'bad'}">
          <div>${movement.type === 'income' ? '+' : '-'}${financeApi.formatCurrency(movement.amount)}</div>
          <div class="inline-actions">
            <button class="ghost small" data-edit="${movement.id}" type="button">Editar</button>
            <button class="danger small" data-remove="${movement.id}" type="button">Eliminar</button>
          </div>
        </div>
      </div>`).join('') : '<div class="muted">Sin movimientos en este mes.</div>';
  }

  function getClientName(clientId) {
    return state.clients.find((client) => client.id === clientId)?.name || 'Alumno';
  }

  function getActiveNutritionProfile(clientId) {
    return state.nutritionProfiles.find((profile) => profile.clientId === clientId && profile.active);
  }

  function getSelectedPlan(profile) {
    if (!profile) {
      return state.nutritionPlans.find((plan) => plan.active) || null;
    }
    return state.nutritionPlans.find((plan) => plan.id === profile.currentPlanId) || state.nutritionPlans.find((plan) => plan.active) || null;
  }

  function getCycleDay(profile, referenceDate = new Date()) {
    if (!profile || !profile.cycleStartDate) {
      return 1;
    }
    const start = new Date(profile.cycleStartDate);
    const current = new Date(referenceDate);
    const diffDays = Math.floor((current.getTime() - start.getTime()) / 86400000);
    return Math.max(1, diffDays + 1);
  }

  function getNutritionCompliance(clientId, days = 7) {
    const relevantLogs = state.nutritionLogs.filter((log) => log.clientId === clientId).slice(-days);
    if (!relevantLogs.length) {
      return 0;
    }
    const ratio = relevantLogs.reduce((sum, log) => sum + (log.totalMeals ? Number(log.completedMeals || 0) / Number(log.totalMeals || 1) : 0), 0) / relevantLogs.length;
    return Math.round(ratio * 100);
  }

  function getNutritionAlerts(clientId) {
    const profile = getActiveNutritionProfile(clientId);
    const plan = getSelectedPlan(profile);
    const logs = state.nutritionLogs.filter((log) => log.clientId === clientId).slice(-7);
    const alerts = [];
    if (!profile) {
      return alerts;
    }
    const daysWithout = logs.length ? Math.max(0, 7 - logs.length) : 7;
    if (daysWithout > 3) {
      alerts.push(`Más de 3 días sin registro: ${daysWithout} días sin seguimiento.`);
    }
    const compliance = getNutritionCompliance(clientId, 7);
    if (compliance < 70) {
      alerts.push(`Cumplimiento inferior al 70% en los últimos 7 días: ${compliance}%.`);
    }
    if (plan) {
      const avgWater = logs.length ? logs.reduce((sum, log) => sum + Number(log.waterLiters || 0), 0) / logs.length : 0;
      if (avgWater < Number(plan.waterMinLiters || 0)) {
        alerts.push(`Agua promedio menor al mínimo configurado: ${avgWater.toFixed(1)} L.`);
      }
      const avgEnergy = logs.length ? logs.reduce((sum, log) => sum + Number(log.energy || 0), 0) / logs.length : 0;
      if (avgEnergy <= 2) {
        alerts.push(`Energía promedio baja o igual a 2.`);
      }
      const avgHunger = logs.length ? logs.reduce((sum, log) => sum + Number(log.hunger || 0), 0) / logs.length : 0;
      if (avgHunger >= 4) {
        alerts.push(`Hambre promedio alta o igual a 4.`);
      }
    }
    const weightSeries = logs.filter((log) => log.weight !== '' && log.weight !== undefined && log.weight !== null);
    if (weightSeries.length >= 2) {
      const first = Number(weightSeries[0].weight);
      const last = Number(weightSeries[weightSeries.length - 1].weight);
      if (first !== last) {
        alerts.push(`Cambio de peso registrado: ${first} kg → ${last} kg.`);
      }
    }
    return alerts;
  }

  function renderClients() {
    if (!els.clientList) {
      return;
    }

    const visibleClients = getVisibleClients();

    if (els.clientCount) {
      els.clientCount.textContent = `${visibleClients.length} alumno${visibleClients.length === 1 ? '' : 's'}`;
    }
    if (els.clientSearch && els.clientSearch.value !== clientUi.search) {
      els.clientSearch.value = clientUi.search;
    }
    document.querySelectorAll('[data-client-filter]').forEach((button) => {
      button.classList.toggle('active', button.getAttribute('data-client-filter') === clientUi.filter);
    });
    if (els.clientFormPanel) {
      els.clientFormPanel.classList.toggle('hidden', !clientUi.formOpen);
    }
    if (els.clientFormTitle) {
      els.clientFormTitle.textContent = clientUi.editingId ? 'Editar cliente' : 'Nuevo cliente';
    }
    if (els.clientSubmitBtn) {
      els.clientSubmitBtn.textContent = clientUi.editingId ? 'Actualizar cliente' : 'Guardar cliente';
      els.clientSubmitBtn.disabled = clientUi.saving;
    }
    if (els.clientNewBtn) {
      els.clientNewBtn.disabled = clientUi.saving;
    }

    const emptyMessage = clientUi.loading
      ? '<div class="muted">Cargando clientes...</div>'
      : '<div class="muted">No hay clientes para mostrar.</div>';

    // Una fila por alumno: punto de color, nombre, grupo y hora, y WhatsApp. Tocar la fila abre la ficha.
    els.clientList.innerHTML = visibleClients.length ? visibleClients.map((client) => {
      const id = escapeHtml(client.id);
      const name = escapeHtml(getClientDisplayName(client));
      const dot = getClientDotTone(client);
      const whatsappPhone = normalizeChileanPhoneForWhatsApp(client.phone);
      // v0.9.51: en los pagados, "8 de 12 clases · hasta el 3 dic" (amarillo si queda poco).
      const period = client.payment_status === 'paid' ? getClientPaymentPeriod(client) : null;
      const periodText = period && periodApi ? periodApi.describe(period) : '';
      const periodTone = period && (period.kind === 'no-start' || period.warn) ? ' is-warn' : '';
      return `
        <article class="client-row" data-client-row="${id}" data-client-card="${id}">
          <button class="client-row-main" type="button" data-client-view="${id}">
            <span class="client-dot ${dot.tone}" role="img" aria-label="${escapeHtml(dot.label)}" title="${escapeHtml(dot.label)}"></span>
            <span class="client-row-text">
              <span class="client-row-name">${name}</span>
              <span class="client-row-sub">${escapeHtml(getClientGroupLabel(client))}</span>
              ${dot.pause ? `<span class="client-row-pause" data-client-pause>${escapeHtml(dot.label)}</span>` : ''}
              ${periodText ? `<span class="client-row-period client-period${periodTone}" data-client-period>${escapeHtml(periodText)}</span>` : ''}
            </span>
          </button>
          ${renderClientPayToggle(client, 'row')}
          <button class="client-wa" type="button" data-client-whatsapp="${id}" aria-label="WhatsApp de ${name}" title="WhatsApp" ${whatsappPhone ? '' : 'disabled'}>${WHATSAPP_ICON}</button>
        </article>`;
    }).join('') : emptyMessage;

    // Lista o ficha (pantalla propia). El formulario de edición se muda dentro de "Editar".
    const fichaClient = clientUi.detailId ? (clientUi.records || []).find((client) => client.id === clientUi.detailId) || null : null;
    els.clientListView?.classList.toggle('hidden', Boolean(fichaClient));
    els.clientListCard?.classList.toggle('hidden', Boolean(fichaClient));
    if (els.clientDetailView) {
      const focused = els.clientFormPanel?.contains(document.activeElement) ? document.activeElement : null;
      const selection = focused && typeof focused.selectionStart === 'number' ? [focused.selectionStart, focused.selectionEnd] : null;
      if (els.clientFormPanel && els.clientFormHome && els.clientDetailView.contains(els.clientFormPanel)) {
        els.clientFormHome.appendChild(els.clientFormPanel);
      }
      els.clientDetailView.classList.toggle('hidden', !fichaClient);
      els.clientDetailView.innerHTML = fichaClient ? renderClientFicha(fichaClient) : '';
      const slot = fichaClient && clientUi.formOpen && clientUi.editingId === fichaClient.id
        ? els.clientDetailView.querySelector('[data-client-edit-slot]')
        : null;
      const home = slot || els.clientFormHome;
      if (els.clientFormPanel && home && els.clientFormPanel.parentElement !== home) {
        home.appendChild(els.clientFormPanel);
      }
      if (focused && document.activeElement !== focused && focused.isConnected) {
        focused.focus({ preventScroll: true });
        if (selection) {
          try { focused.setSelectionRange(selection[0], selection[1]); } catch (_) { /* tipos sin selección */ }
        }
      }
    }

    if (clientUi.notice && els.clientMessage) {
      els.clientMessage.textContent = clientUi.notice;
      els.clientMessage.classList.toggle('ok', clientUi.noticeTone === 'ok');
      els.clientMessage.classList.toggle('bad', clientUi.noticeTone === 'bad');
      els.clientMessage.classList.toggle('warn', clientUi.noticeTone === 'warn');
      els.clientMessage.classList.toggle('muted', clientUi.noticeTone === 'neutral');
    }
    renderMonthlyCards();
  }

  // ---- v0.9.47 · Tarjeta del mes ----
  // Lista "Tarjetas de <mes>" (desde Alumnos) y pantalla "NOMBRE · MES" (desde la lista o la ficha).
  // Números: monthly-card-core.js con los cálculos de la app (récords de la ficha y Progreso, racha
  // de la vista del alumno, series efectivas, zonas de muscle-map-core). Dibujo y envío: monthly-card.js.
  // Lo único que se guarda es trainingsV08.monthlyCards (mensaje y "Enviada").
  const cardCoreApi = window.VALHALLA.monthlyCardCore;
  const cardApi = window.VALHALLA.monthlyCard;
  const cardsUi = { view: '', month: '', clientId: '', from: '', notice: '', tone: '', key: '', blob: null, drawn: null, drawing: null };
  const CARD_MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const CARD_HELPERS = {
    getExercises: getSessionExercises,
    getSets: getExerciseSets,
    isTimed: isTimedExercise,
    setType: getSetType,
    zonesOf: (exercise) => prZones(prLibraryItem(exercise), exercise.exerciseName),
    weekStreak: (dates, ref) => window.VALHALLA.studentView?.format?.weekStreak?.(dates, ref) || 0
  };

  const cardMonthName = (month) => CARD_MONTHS[Number(String(month).slice(5, 7)) - 1] || '';

  function getMonthlyCards() {
    ensureTrainingsV08State();
    const cards = state.trainingsV08.monthlyCards;
    return cards && typeof cards === 'object' && !Array.isArray(cards) ? cards : {};
  }

  function saveMonthlyCards(next) {
    ensureTrainingsV08State();
    state.trainingsV08.monthlyCards = next;
    persist();
  }

  // Teléfono para wa.me (la misma normalización del botón de WhatsApp); muy corto = sin teléfono.
  function getCardPhone(client) {
    const phone = normalizeChileanPhoneForWhatsApp(client?.phone);
    return phone.length >= 10 ? phone : '';
  }

  function getMonthlyCardData(client, month) {
    const today = getTodayLocalDate();
    const sessions = getTrainingSessionsByClient(client.id).filter((session) => session.date && session.date <= today && sessionHasWork(session));
    const attended = (client.training_attendance || [])
      .filter((entry) => entry && entry.status === 'attended' && entry.date && entry.date <= today)
      .map((entry) => entry.date);
    const weekdays = getClientAgendaWeekdays(client);
    return cardCoreApi.buildCardData({
      month,
      today,
      firstName: getClientDisplayName(client),
      sessions,
      attendedDates: attended,
      weekdays,
      perWeek: weekdays.length ? 0 : Number(getSportsProfile(client.id)?.sessionsPerWeek || 0),
      message: cardCoreApi.getEntry(getMonthlyCards(), month, client.id).message || ''
    }, CARD_HELPERS);
  }

  function openMonthlyCards() {
    if (!cardCoreApi || !cardApi) return;
    cardsUi.view = 'list';
    cardsUi.month = cardsUi.month || getTodayLocalDate().slice(0, 7);
    cardsUi.clientId = '';
    cardsUi.notice = '';
    renderClients();
    window.scrollTo(0, 0);
  }

  function openMonthlyCard(clientId, from) {
    if (!cardCoreApi || !cardApi || !getClientById(clientId)) return;
    cardsUi.view = 'card';
    cardsUi.from = from;
    cardsUi.clientId = clientId;
    cardsUi.month = from === 'ficha' ? getTodayLocalDate().slice(0, 7) : (cardsUi.month || getTodayLocalDate().slice(0, 7));
    cardsUi.notice = '';
    renderClients();
    window.scrollTo(0, 0);
  }

  function closeMonthlyCards() {
    const backToFicha = cardsUi.view === 'card' && cardsUi.from === 'ficha';
    if (cardsUi.view === 'card' && !backToFicha) {
      cardsUi.view = 'list';
    } else {
      cardsUi.view = '';
      if (backToFicha) clientUi.detailId = cardsUi.clientId;
    }
    cardsUi.notice = '';
    renderClients();
    window.scrollTo(0, 0);
  }

  function setCardsNotice(text, tone) {
    cardsUi.notice = text;
    cardsUi.tone = tone;
    const box = document.getElementById('monthlyCardNotice');
    if (box) {
      box.textContent = text;
      box.className = `notice mc-notice${tone ? ` ${tone}` : ''}`;
    }
  }

  function renderMonthlyCards() {
    const view = document.getElementById('monthlyCardsView');
    if (!view) return;
    const open = Boolean(cardsUi.view && cardCoreApi && cardApi);
    view.classList.toggle('hidden', !open);
    if (!open) {
      cardsUi.key = '';
      view.innerHTML = '';
      return;
    }
    els.clientListView?.classList.add('hidden');
    els.clientListCard?.classList.add('hidden');
    els.clientDetailView?.classList.add('hidden');
    if (cardsUi.view === 'card') {
      renderMonthlyCardScreen(view);
    } else {
      renderMonthlyCardList(view);
    }
  }

  function renderMonthlyCardList(view) {
    const month = cardsUi.month;
    const current = getTodayLocalDate().slice(0, 7);
    const cards = getMonthlyCards();
    const clients = getActiveTrainingClients().slice().sort((a, b) => getClientDisplayName(a).localeCompare(getClientDisplayName(b), 'es'));
    const rows = clients.map((client) => ({ client, data: getMonthlyCardData(client, month), entry: cardCoreApi.getEntry(cards, month, client.id), phone: getCardPhone(client) }));
    const sent = rows.filter((row) => row.entry.sentAt).length;
    const pct = rows.length ? Math.round((sent / rows.length) * 100) : 0;
    cardsUi.key = '';
    const initials = (name) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => [...part][0].toUpperCase()).join('');
    view.innerHTML = `
      <section class="mc-screen" aria-label="Tarjetas de ${escapeHtml(cardMonthName(month))}">
        <button class="ghost client-back" type="button" data-cards-back>◀ Alumnos</button>
        <header class="mc-head">
          <h2 class="mc-title">Tarjetas de ${escapeHtml(cardMonthName(month))}</h2>
          <div class="mc-months" role="group" aria-label="Mes">
            ${[cardCoreApi.shiftMonth(current, -1), current].map((item) => `<button class="mc-month${item === month ? ' is-active' : ''}" type="button" data-cards-month="${item}" aria-pressed="${item === month}">${escapeHtml(cardMonthName(item).replace(/^./, (c) => c.toUpperCase()))}</button>`).join('')}
          </div>
        </header>
        <div class="mc-progress" data-cards-progress="${sent}/${rows.length}">
          <div class="mc-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${rows.length}" aria-valuenow="${sent}"><span style="width:${pct}%"></span></div>
          <p><strong>${sent} de ${rows.length}</strong> enviadas</p>
        </div>
        <ul class="mc-list">
          ${rows.length ? rows.map(({ client, data, entry, phone }) => {
            const id = escapeHtml(client.id);
            const name = getClientDisplayName(client);
            const action = !phone
              ? `<button class="secondary small mc-action" type="button" data-card-download="${id}">Descargar</button>`
              : entry.sentAt
                ? `<button class="mc-action mc-sent-tag" type="button" data-card-open="${id}">✓ Enviada</button>`
                : `<button class="primary small mc-action" type="button" data-card-open="${id}">Ver y enviar</button>`;
            return `
            <li class="mc-row${phone ? '' : ' is-off'}${entry.sentAt ? ' is-sent' : ''}" data-card-row="${id}">
              <button class="mc-row-main" type="button" data-card-open="${id}">
                <span class="mc-initials" aria-hidden="true">${escapeHtml(initials(name))}</span>
                <span class="mc-row-text">
                  <span class="mc-row-name">${escapeHtml(name)}</span>
                  <span class="mc-row-sub">${escapeHtml(phone ? cardCoreApi.summaryLine(data) : `Sin teléfono · ${cardCoreApi.summaryLine(data)}`)}</span>
                </span>
              </button>
              ${action}
            </li>`;
          }).join('') : '<li class="mc-empty">No hay alumnos activos.</li>'}
        </ul>
        <p id="monthlyCardNotice" class="notice mc-notice${cardsUi.tone ? ` ${cardsUi.tone}` : ''}" role="status">${escapeHtml(cardsUi.notice)}</p>
      </section>`;
  }

  function renderMonthlyCardScreen(view) {
    const client = getClientById(cardsUi.clientId);
    if (!client) {
      cardsUi.view = 'list';
      renderMonthlyCardList(view);
      return;
    }
    const month = cardsUi.month;
    const entry = cardCoreApi.getEntry(getMonthlyCards(), month, client.id);
    const phone = getCardPhone(client);
    // Se rearma solo si cambió el alumno, el mes o la marca; así escribir el mensaje o tocar
    // "Enviar" nunca pierde el foco ni el toque. El mensaje nuevo solo vuelve a dibujar la imagen.
    const key = `${client.id}|${month}|${entry.sentAt || ''}|${phone}`;
    const data = getMonthlyCardData(client, month);
    if (cardsUi.key === key && view.querySelector('#monthlyCardCanvas')) {
      if (cardsUi.drawn !== data.message) drawMonthlyCardPreview(data);
      return;
    }
    cardsUi.key = key;
    const id = escapeHtml(client.id);
    const sentDate = entry.sentAt ? new Date(entry.sentAt) : null;
    const sentText = sentDate && !Number.isNaN(sentDate.getTime()) ? `${sentDate.getDate()} ${FICHA_MONTHS[sentDate.getMonth()]}` : '';
    const canShare = Boolean(navigator.canShare);
    const sendLabel = phone || canShare ? 'Enviar por WhatsApp' : 'Descargar';
    view.innerHTML = `
      <section class="mc-screen mc-card-screen" data-card-screen="${id}" data-card-month="${escapeHtml(month)}">
        <button class="ghost client-back" type="button" data-cards-back>${cardsUi.from === 'ficha' ? '◀ Ficha' : '◀ Tarjetas'}</button>
        <h2 class="mc-title">${escapeHtml(data.firstName.toUpperCase())} · ${escapeHtml(cardMonthName(month).toUpperCase())}</h2>
        <div class="mc-preview"><canvas id="monthlyCardCanvas" width="1080" height="1350" role="img" aria-label="Tarjeta de ${escapeHtml(data.firstName)}, ${escapeHtml(data.monthLabel.toLowerCase())}"></canvas></div>
        <label class="mc-label" for="monthlyCardMessage">Tu mensaje en la tarjeta</label>
        <textarea id="monthlyCardMessage" rows="3" maxlength="${cardCoreApi.MESSAGE_MAX}" placeholder="Opcional. Vacío = la tarjeta va sin mensaje." data-card-message="${id}">${escapeHtml(data.message)}</textarea>
        <p class="mc-count"><span id="monthlyCardCount">${[...data.message].length}</span>/${cardCoreApi.MESSAGE_MAX}</p>
        <button class="primary mc-send" type="button" data-card-send="${id}">${sendLabel}</button>
        ${phone ? '' : '<p class="meta mc-nophone">Este alumno no tiene teléfono válido: la imagen se descarga para que la envíes tú.</p>'}
        ${entry.sentAt
          ? `<p class="mc-sent" data-card-sent>✓ Enviada${sentText ? ` el ${escapeHtml(sentText)}` : ''} <button class="mc-mark" type="button" data-card-unmark="${id}">Desmarcar</button></p>`
          : `<p class="mc-mark-row"><button class="mc-mark" type="button" data-card-mark="${id}">Marcar como enviada</button></p>`}
        <p id="monthlyCardNotice" class="notice mc-notice${cardsUi.tone ? ` ${cardsUi.tone}` : ''}" role="status">${escapeHtml(cardsUi.notice)}</p>
      </section>`;
    drawMonthlyCardPreview(data);
  }

  // Dibuja la vista previa y guarda su PNG (es el que se comparte).
  function drawMonthlyCardPreview(data) {
    const canvas = document.getElementById('monthlyCardCanvas');
    if (!canvas) return Promise.resolve();
    cardsUi.drawn = data.message;
    cardsUi.blob = null;
    // Lo mismo que muestra la imagen, en texto (lectores de pantalla).
    const records = data.records.map(cardCoreApi.recordText).map((item) => `${item.name} ${item.value}${item.delta ? ` ${item.delta}` : ''}`);
    canvas.setAttribute('aria-label', `Tarjeta de ${data.firstName}, ${data.monthLabel.toLowerCase()}: ${cardCoreApi.boxes(data).map((box) => `${box.value} ${box.label}`).join(', ')}. `
      + `Récords del mes: ${records.length ? `${records.join('; ')}.` : cardCoreApi.EMPTY_RECORDS_TEXT}${data.message ? ` Mensaje: ${data.message}` : ''}`);
    const run = cardApi.draw(canvas, data)
      .then(() => cardApi.toBlob(canvas))
      .then((blob) => {
        if (cardsUi.drawing === run) cardsUi.blob = blob;
      })
      .catch(() => {});
    cardsUi.drawing = run;
    return run;
  }

  // Guarda el mensaje al salir del campo (vacío = sin recuadro) y vuelve a dibujar.
  function saveMonthlyCardMessage(input) {
    const clientId = input.getAttribute('data-card-message');
    const message = cardCoreApi.cleanMessage(input.value);
    const saved = cardCoreApi.getEntry(getMonthlyCards(), cardsUi.month, clientId).message || '';
    if (message === saved) return;
    saveMonthlyCards(cardCoreApi.setMessage(getMonthlyCards(), cardsUi.month, clientId, message));
    setCardsNotice('Mensaje guardado.', 'ok');
  }

  async function sendMonthlyCard(clientId) {
    const client = getClientById(clientId);
    if (!client) return;
    const input = document.getElementById('monthlyCardMessage');
    if (input) saveMonthlyCardMessage(input);
    const data = getMonthlyCardData(client, cardsUi.month);
    if (cardsUi.drawn !== data.message || !cardsUi.blob) {
      await (cardsUi.drawn !== data.message ? drawMonthlyCardPreview(data) : cardsUi.drawing);
    }
    const month = cardsUi.month;
    let result;
    try {
      result = await cardApi.send(data, getCardPhone(client), cardsUi.blob);
    } catch (error) {
      setCardsNotice('No se pudo crear la imagen. Intenta de nuevo.', 'bad');
      return;
    }
    if (result.sent) {
      saveMonthlyCards(cardCoreApi.markSent(getMonthlyCards(), month, client.id, new Date().toISOString()));
      setCardsNotice(result.via === 'share' ? 'Listo: marcada como enviada.' : 'Imagen descargada y WhatsApp abierto. Adjunta la imagen en el chat. Marcada como enviada.', 'ok');
    } else if (result.reason === 'cancel') {
      setCardsNotice('No se envió: la tarjeta no quedó marcada.', 'warn');
    } else if (result.reason === 'no-phone') {
      setCardsNotice('Imagen descargada. Cuando la mandes, toca "Marcar como enviada".', 'warn');
    } else {
      setCardsNotice('No se pudo compartir. Intenta de nuevo.', 'bad');
    }
  }

  // v0.9.48: marca manual (sin teléfono o enviada por otro lado) y "Desmarcar".
  function setMonthlyCardSent(clientId, sent) {
    if (!getClientById(clientId)) return;
    const input = document.getElementById('monthlyCardMessage');
    if (input) saveMonthlyCardMessage(input);
    const cards = getMonthlyCards();
    saveMonthlyCards(sent
      ? cardCoreApi.markSent(cards, cardsUi.month, clientId, new Date().toISOString())
      : cardCoreApi.unmarkSent(cards, cardsUi.month, clientId));
    renderClients();
    // Después de dibujar: guardar ya pudo haber rearmado la pantalla (el aviso va directo a su caja).
    setCardsNotice(sent ? 'Marcada como enviada.' : 'Ya no figura como enviada.', sent ? 'ok' : 'warn');
  }

  async function downloadMonthlyCard(clientId) {
    const client = getClientById(clientId);
    if (!client) return;
    try {
      await cardApi.downloadOnly(getMonthlyCardData(client, cardsUi.month));
      setCardsNotice('Imagen descargada.', 'ok');
    } catch (error) {
      setCardsNotice('No se pudo crear la imagen. Intenta de nuevo.', 'bad');
    }
  }

  async function refreshClients() {
    clientUi.loading = true;
    clientUi.records = (state.clients || []).map((client) => normalizeClientRecord(client));
    renderClients();

    const hasCloudSession = await refreshCloudSessionState();
    if (!hasCloudSession || !cloudDataApi || typeof cloudDataApi.listClients !== 'function') {
      clientUi.loading = false;
      renderClients();
      return;
    }

    const response = await cloudDataApi.listClients();
    if (response && response.error && response.error !== 'Modo local') {
      setClientNotice(response.error, 'bad');
    }

    if (response && Array.isArray(response.data)) {
      state.clients = response.data.map((client) => normalizeClientRecord(client));
      clientUi.records = state.clients.slice();
    }

    if (response && !response.error) {
      setClientNotice('', 'neutral');
    }

    await refreshSportsDataFromCloud();

    clientUi.loading = false;
    renderClients();
  }

  async function refreshTrainingsV08FromCloud() {
    ensureTrainingsV08State();
    const hasCloudSession = await refreshCloudSessionState();
    if (!hasCloudSession || !cloudDataApi || typeof cloudDataApi.listTrainingSessions !== 'function') {
      return;
    }

    const sessionsResponse = await cloudDataApi.listTrainingSessions();
    if (sessionsResponse && sessionsResponse.error && sessionsResponse.error !== 'Modo local') {
      if (els.routineMessage) {
        els.routineMessage.textContent = sessionsResponse.error.message || sessionsResponse.error;
      }
      return;
    }

    if (sessionsResponse && Array.isArray(sessionsResponse.data)) {
      state.trainingModelVersion = '0.8.0';
      state.trainingsV08.sessions = sessionsResponse.data.slice();
    }

    if (cloudDataApi && typeof cloudDataApi.listTrainingPlans === 'function') {
      const plansResponse = await cloudDataApi.listTrainingPlans();
      if (plansResponse && Array.isArray(plansResponse.data)) {
        state.trainingsV08.plans = plansResponse.data.map((plan, index) => normalizeTrainingPlan(plan, index));
      }
    }

    renderTrainings();
  }

  async function syncSessionToCloud(session) {
    if (!session) {
      return { ok: false, error: 'Sesion invalida' };
    }
    const hasCloudSession = await refreshCloudSessionState();
    if (!hasCloudSession || !cloudDataApi || typeof cloudDataApi.saveTrainingSessionDeep !== 'function') {
      return { ok: false, error: 'Modo local' };
    }

    const response = await cloudDataApi.saveTrainingSessionDeep(session);
    if (response && response.error) {
      return { ok: false, error: response.error.message || response.error };
    }

    return { ok: true };
  }

  function openClientWhatsApp(client) {
    const phone = normalizeChileanPhoneForWhatsApp(client.phone);
    if (!phone) {
      setClientNotice('El cliente no tiene un teléfono válido para WhatsApp.', 'warn');
      return;
    }
    window.open(`https://wa.me/${phone}`, '_blank', 'noopener,noreferrer');
  }

  function getCloudClientPayload(client) {
    return {
      full_name: client.full_name,
      email: client.email || null,
      birth_date: client.birth_date || null,
      phone: client.phone || null,
      service: client.service || null,
      schedule_notes: client.schedule_notes || null,
      objective: client.objective || null,
      injuries: client.injuries || null,
      observations: client.observations || null,
      emergency_contact: client.emergency_contact || null,
      emergency_phone: client.emergency_phone || null,
      start_date: client.start_date || null,
      renewal_date: client.renewal_date || null,
      monthly_value: Number(client.monthly_value ?? client.amount ?? 0),
      payment_status: client.payment_status || 'pending',
      client_status: client.client_status || 'active',
      active: client.client_status !== 'inactive',
      auth_user_id: null
    };
  }

  async function handleClientSubmit(event) {
    event.preventDefault();
    if (clientUi.saving) {
      return;
    }

    if (isCloudMode()) {
      await refreshCloudSessionState();
    }

    const payload = buildClientFormPayload();
    const existingClient = clientUi.editingId ? (clientUi.records || []).find((client) => client.id === clientUi.editingId) || null : null;
    const validation = validateClientPayload(payload, clientUi.editingId);
    if (!validation.valid) {
      setClientNotice(validation.errors.join('. '), 'bad');
      return;
    }

    clientUi.saving = true;
    if (els.clientSubmitBtn) {
      els.clientSubmitBtn.disabled = true;
    }
    if (els.clientNewBtn) {
      els.clientNewBtn.disabled = true;
    }
    setClientNotice('Guardando cliente...', 'neutral');

    try {
      const nextClient = buildClientRecord(payload, existingClient);
      const normalizedSavedClient = await storeClientRecord(nextClient, existingClient);
      clientUi.detailId = normalizedSavedClient.id;
      clientUi.detailType = clientUi.detailType || 'details';
      clientUi.formOpen = false;
      clientUi.editingId = null;
      clearClientForm();
      if (els.clientFormPanel) {
        els.clientFormPanel.classList.add('hidden');
      }
      setClientNotice(existingClient ? 'Cliente actualizado correctamente.' : 'Cliente guardado correctamente.', 'ok');
      finishClientStore();
    } catch (error) {
      setClientNotice(error.message || 'No se pudo guardar el cliente.', 'bad');
    } finally {
      clientUi.saving = false;
      if (els.clientSubmitBtn) {
        els.clientSubmitBtn.disabled = false;
      }
      if (els.clientNewBtn) {
        els.clientNewBtn.disabled = false;
      }
      renderClients();
    }
  }

  // Guardado de un alumno, el mismo para Editar y para "Marcar pagado": (capa antigua de tablas
  // si estuviera activa) → clientUi.records y state.clients. keepOrder deja la fila en su lugar
  // (Editar la sube al principio, como siempre).
  async function storeClientRecord(nextClient, existingClient, { keepOrder = false } = {}) {
    let savedClient = nextClient;
    if (isCloudSessionActive()) {
      if (!cloudDataApi || typeof cloudDataApi.createClient !== 'function' || typeof cloudDataApi.updateClient !== 'function') {
        throw new Error('La integración Cloud no está disponible');
      }
      const cloudPayload = getCloudClientPayload(nextClient);
      const response = existingClient
        ? await cloudDataApi.updateClient(existingClient.id, cloudPayload)
        : await cloudDataApi.createClient(cloudPayload);

      if (response.error) {
        throw new Error(response.error.message || response.error || 'No se pudo guardar el cliente en Cloud');
      }
      savedClient = normalizeClientRecord(response.data || nextClient);
    }

    const normalizedSavedClient = normalizeClientRecord(savedClient);
    const records = clientUi.records || [];
    let nextRecords;
    if (keepOrder && records.some((client) => client.id === normalizedSavedClient.id)) {
      nextRecords = records.map((client) => (client.id === normalizedSavedClient.id ? normalizedSavedClient : client));
    } else {
      nextRecords = records.filter((client) => client.id !== normalizedSavedClient.id);
      nextRecords.unshift(normalizedSavedClient);
    }
    clientUi.records = nextRecords;
    state.clients = nextRecords.map((client) => normalizeClientRecord(client));
    return normalizedSavedClient;
  }

  function finishClientStore() {
    if (!isCloudSessionActive()) {
      persist();
    } else {
      render();
    }
    renderClients();
  }

  // "Marcar pagado" (Pendiente, En duda, Atrasado) / "Volver a pendiente" (solo en la ficha): solo cambia payment_status (status lo copia
  // normalizeClient, igual que al guardar desde Editar). Pide confirmación antes.
  const PAY_TOGGLE_FROM = { pending: 'paid', uncertain: 'paid', overdue: 'paid', paid: 'pending' };

  function renderClientPayToggle(client, variant = 'ficha') {
    const next = PAY_TOGGLE_FROM[client.payment_status];
    // En la lista solo "Marcar pagado"; "Volver a pendiente" vive en la ficha.
    if (!next || (variant === 'row' && next !== 'paid')) {
      return '';
    }
    const label = next === 'paid' ? 'Marcar pagado' : 'Volver a pendiente';
    const cls = variant === 'row' ? 'client-pay-btn client-pay-btn--row' : 'client-pay-btn';
    const tone = next === 'paid' ? 'primary' : 'secondary';
    return `<button class="${tone} ${cls}" type="button" data-client-pay="${escapeHtml(client.id)}" data-pay-to="${next}">${label}</button>`;
  }

  async function toggleClientPayment(clientId, nextStatus) {
    if (clientUi.saving) {
      return;
    }
    const existingClient = (clientUi.records || []).find((client) => client.id === clientId);
    if (!existingClient || PAY_TOGGLE_FROM[existingClient.payment_status] !== nextStatus) {
      return;
    }
    const name = getClientDisplayName(existingClient);
    const question = nextStatus === 'paid' ? `¿Marcar pagado a ${name}?` : `¿Volver a pendiente a ${name}?`;
    if (!window.confirm(question)) {
      return;
    }
    clientUi.saving = true;
    try {
      // v0.9.51: "Marcar pagado" empieza un período (paidAt = hoy); "Volver a pendiente" lo cierra.
      const withPeriod = !periodApi ? existingClient : nextStatus === 'paid'
        ? periodApi.startPeriod(existingClient, getTodayLocalDate()) // v0.9.56: también vuelve a 0 las clases "antes de anotar"
        : periodApi.closePeriod(existingClient);
      const nextClient = normalizeClientRecord({ ...withPeriod, payment_status: nextStatus });
      await storeClientRecord(nextClient, existingClient, { keepOrder: true });
      // Si el formulario de Editar está abierto para este alumno, que no devuelva el estado anterior.
      if (clientUi.formOpen && clientUi.editingId === clientId) {
        const select = document.getElementById('clientPaymentStatus');
        if (select) {
          select.value = nextStatus;
        }
        const paidAtInput = document.getElementById('clientPaidAt');
        if (paidAtInput) {
          paidAtInput.value = nextClient.paidAt || '';
        }
        const usedBeforeInput = document.getElementById('clientClassesUsedBefore');
        if (usedBeforeInput) {
          usedBeforeInput.value = periodApi?.usedBefore(nextClient) || '';
        }
        updatePaidAtPrompt(false);
      }
      const message = nextStatus === 'paid' ? 'Pago registrado' : 'Pago vuelto a pendiente';
      setClientNotice(message, 'ok');
      showClientToast(message);
      finishClientStore();
    } catch (error) {
      setClientNotice(error.message || 'No se pudo guardar el pago.', 'bad');
      showClientToast(error.message || 'No se pudo guardar el pago.', 'bad');
    } finally {
      clientUi.saving = false;
      renderClients();
    }
  }

  // Aviso breve visible tanto en la lista como en la ficha (el aviso de la lista queda oculto en la ficha).
  let clientToastTimer = null;
  function showClientToast(message, tone = 'ok') {
    let toast = document.getElementById('clientToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'clientToast';
      toast.className = 'client-toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.toggle('bad', tone === 'bad');
    toast.classList.add('show');
    clearTimeout(clientToastTimer);
    clientToastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  }

  async function saveSportsProfileForm(form) {
    ensureSportsState();
    const payload = Object.fromEntries(new FormData(form).entries());
    const clientId = form.getAttribute('data-client-id') || clientUi.detailId || '';
    if (!clientId) {
      setClientNotice('Selecciona un cliente para guardar la ficha deportiva.', 'warn');
      return;
    }

    const existing = getSportsProfile(clientId);
    const nextProfile = dataApi.normalizeSportsProfile({
      id: existing?.id,
      clientId,
      primaryGoal: payload.primaryGoal || 'otro',
      secondaryGoal: payload.secondaryGoal || '',
      goalNotes: payload.goalNotes || '',
      experienceLevel: payload.experienceLevel || 'principiante',
      experienceMonths: Number(payload.experienceMonths || 0),
      coachStartDate: payload.coachStartDate || '',
      sessionsPerWeek: Number(payload.sessionsPerWeek || 0),
      sessionDurationMinutes: Number(payload.sessionDurationMinutes || 0),
      coachNotes: payload.coachNotes || ''
    });

    state.sportsProfiles = (state.sportsProfiles || []).filter((item) => item.clientId !== clientId);
    state.sportsProfiles.unshift(nextProfile);

    if (isCloudSessionActive() && cloudDataApi && typeof cloudDataApi.upsertSportsProfile === 'function') {
      const response = await cloudDataApi.upsertSportsProfile({
        id: nextProfile.id,
        client_id: clientId,
        primary_goal: nextProfile.primaryGoal,
        secondary_goal: nextProfile.secondaryGoal || null,
        goal_notes: nextProfile.goalNotes || null,
        experience_level: nextProfile.experienceLevel,
        experience_months: nextProfile.experienceMonths,
        coach_start_date: nextProfile.coachStartDate || null,
        sessions_per_week: nextProfile.sessionsPerWeek,
        session_duration_minutes: nextProfile.sessionDurationMinutes,
        coach_notes: nextProfile.coachNotes || null
      });
      if (response?.error) {
        throw new Error(response.error.message || response.error);
      }
      await refreshSportsDataFromCloud();
      renderClients();
      return;
    }

    persist();
  }

  async function saveSportsConsiderationForm(form) {
    ensureSportsState();
    const payload = Object.fromEntries(new FormData(form).entries());
    const clientId = form.getAttribute('data-client-id') || clientUi.detailId || '';
    if (!clientId || !String(payload.title || '').trim()) {
      setClientNotice('La consideración necesita cliente y título.', 'warn');
      return;
    }

    const nextItem = dataApi.normalizeSportsConsideration({
      id: payload.considerationId || undefined,
      clientId,
      title: payload.title,
      description: payload.description || '',
      status: payload.status || 'activa',
      notedOn: payload.notedOn || getTodayLocalDate(),
      reviewDate: payload.reviewDate || ''
    });

    state.sportsConsiderations = (state.sportsConsiderations || []).filter((item) => item.id !== nextItem.id);
    state.sportsConsiderations.unshift(nextItem);

    if (isCloudSessionActive() && cloudDataApi && typeof cloudDataApi.upsertSportsConsideration === 'function') {
      const response = await cloudDataApi.upsertSportsConsideration({
        id: nextItem.id,
        client_id: clientId,
        title: nextItem.title,
        description: nextItem.description || null,
        status: nextItem.status,
        noted_on: nextItem.notedOn,
        review_date: nextItem.reviewDate || null
      });
      if (response?.error) {
        throw new Error(response.error.message || response.error);
      }
      await refreshSportsDataFromCloud();
      renderClients();
      return;
    }

    persist();
  }

  async function saveMovementStatusForm(form) {
    ensureSportsState();
    const payload = Object.fromEntries(new FormData(form).entries());
    const clientId = form.getAttribute('data-client-id') || clientUi.detailId || '';
    const movementName = String(payload.movementName || '').trim();
    if (!clientId || !movementName) {
      setClientNotice('El estado de movimiento necesita cliente y nombre de ejercicio.', 'warn');
      return;
    }

    const nextItem = dataApi.normalizeMovementStatus({
      id: payload.movementStatusId || undefined,
      clientId,
      movementName,
      movementKey: normalizeMovementKey(movementName),
      status: payload.status || 'no_evaluado',
      coachNote: payload.coachNote || '',
      // v0.9.55: "7.5" y "7,5" = 7,5 (vacío o inválido = sin dato, como antes).
      evaluated1rm: readDecimal(payload.evaluated1rm, '') || '',
      lastEvaluatedOn: payload.lastEvaluatedOn || ''
    });

    state.movementStatuses = (state.movementStatuses || []).filter((item) => item.id !== nextItem.id && !(item.clientId === clientId && item.movementKey === nextItem.movementKey));
    state.movementStatuses.unshift(nextItem);

    if (isCloudSessionActive() && cloudDataApi && typeof cloudDataApi.upsertMovementStatus === 'function') {
      const response = await cloudDataApi.upsertMovementStatus({
        id: nextItem.id,
        client_id: clientId,
        movement_name: nextItem.movementName,
        movement_key: nextItem.movementKey,
        status: nextItem.status,
        coach_note: nextItem.coachNote || null,
        evaluated_1rm: nextItem.evaluated1rm,
        last_evaluated_on: nextItem.lastEvaluatedOn || null
      });
      if (response?.error) {
        throw new Error(response.error.message || response.error);
      }
      await refreshSportsDataFromCloud();
      renderClients();
      return;
    }

    persist();
  }

  async function deleteSportsConsiderationById(id) {
    state.sportsConsiderations = (state.sportsConsiderations || []).filter((item) => item.id !== id);
    if (isCloudSessionActive() && cloudDataApi && typeof cloudDataApi.deleteSportsConsideration === 'function') {
      const response = await cloudDataApi.deleteSportsConsideration(id);
      if (response?.error) {
        throw new Error(response.error.message || response.error);
      }
      await refreshSportsDataFromCloud();
      renderClients();
      return;
    }
    persist();
  }

  async function deleteMovementStatusById(id) {
    state.movementStatuses = (state.movementStatuses || []).filter((item) => item.id !== id);
    if (isCloudSessionActive() && cloudDataApi && typeof cloudDataApi.deleteMovementStatus === 'function') {
      const response = await cloudDataApi.deleteMovementStatus(id);
      if (response?.error) {
        throw new Error(response.error.message || response.error);
      }
      await refreshSportsDataFromCloud();
      renderClients();
      return;
    }
    persist();
  }

  function editClientById(clientId) {
    const client = (clientUi.records || []).find((item) => item.id === clientId);
    if (!client) {
      setClientNotice('No se encontró el cliente para editar.', 'bad');
      return;
    }
    toggleClientForm(true, client);
    // "Editar" vive dentro de la ficha: el formulario se abre en su plegable.
    clientUi.detailId = client.id;
    renderClients();
    els.clientFormPanel?.scrollIntoView?.({ block: 'start' });
  }

  function getClientAgendaWeekdays(client) {
    const rawDays = String(client.training_days || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const dayAliases = [
      ['lunes', 'lun'],
      ['martes', 'mar'],
      ['miercoles', 'mie'],
      ['jueves', 'jue'],
      ['viernes', 'vie'],
      ['sabado', 'sab'],
      ['domingo', 'dom']
    ];
    const parsed = dayAliases.flatMap((aliases, index) => {
      const pattern = new RegExp(`(^|[^a-z])(${aliases.join('|')})(?=$|[^a-z])`);
      return pattern.test(rawDays) ? [index + 1] : [];
    });
    if (parsed.length) {
      return parsed;
    }
    return [...new Set(getTrainingAssignmentsForClient(client.id).flatMap((assignment) => assignment.weeklyDays || []).map(Number))]
      .filter((weekday) => Number.isInteger(weekday) && weekday >= 1 && weekday <= 7);
  }

  function getAgendaDateValue(date) {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  }

  function getAgendaRoutine(clientId, dateValue) {
    const assignment = getActiveTrainingAssignment(clientId);
    const day = getEffectiveProgramDay(clientId, assignment, getSelectedTrainingProgramDay(clientId, assignment).day, dateValue);
    if (!day) {
      return assignment ? 'Selecciona una sesión del programa' : 'Sin rutina asignada';
    }
    const dayName = String(day.name || 'Rutina').replace(/^(lunes|martes|miercoles|jueves|viernes|sabado|domingo|lun|mar|mie|jue|vie|sab|dom)\s*[—–-]\s*/i, '') || day.name;
    const exerciseNames = (day.exercises || []).map((exercise) => exercise.exerciseName).filter(Boolean);
    return exerciseNames.length ? `${dayName}: ${exerciseNames.join(', ')}` : dayName;
  }

  function getAgendaSlotsForDate(date) {
    const dateValue = getAgendaDateValue(date);
    const weekday = date.getDay() || 7;
    const dayAliases = [
      ['lunes', 'lun'], ['martes', 'mar'], ['miercoles', 'mie'], ['jueves', 'jue'],
      ['viernes', 'vie'], ['sabado', 'sab'], ['domingo', 'dom']
    ];
    const slotsByKey = new Map();
    getClassClients(dateValue).forEach((client) => {
      // v0.9.56: "Cambiar de clase \u00b7 Solo un d\u00eda": ese d\u00eda va a esa clase y no a la suya.
      const move = attendanceApi ? attendanceApi.moveFor(client, dateValue) : null;
      let time;
      let modality;
      let groupSize;
      let slotKey;
      let usual = '';
      if (move) {
        time = move.time || 'Sin hora';
        modality = move.modality === 'group' ? 'group' : 'personalized';
        groupSize = modality === 'group' ? Number(move.groupSize || client.training_group_size || 2) : 1;
        slotKey = move.slotKey || (modality === 'group' ? `${time}:group:${groupSize}` : `${time}:client:${client.id}`);
        usual = getClientGroupLabel(client);
      } else {
        if (!getClientAgendaWeekdays(client).includes(weekday)) {
          return;
        }
        const schedule = String(client.schedule_notes || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const namedTimes = [...schedule.matchAll(/\b(lunes|lun|martes|mar|miercoles|mie|jueves|jue|viernes|vie|sabado|sab|domingo|dom)\s+([01]?\d|2[0-3]):([0-5]\d)\b/g)];
        const dayTime = namedTimes.find((match) => dayAliases[weekday - 1].includes(match[1]));
        const timeMatch = dayTime || schedule.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
        const hour = dayTime ? dayTime[2] : timeMatch?.[1];
        const minute = dayTime ? dayTime[3] : timeMatch?.[2];
        time = timeMatch ? `${hour.padStart(2, '0')}:${minute}` : 'Sin hora';
        modality = client.training_modality === 'group' ? 'group' : 'personalized';
        groupSize = modality === 'group' ? Number(client.training_group_size || 2) : 1;
        slotKey = modality === 'group' ? `${time}:group:${groupSize}` : `${time}:client:${client.id}`;
      }
      if (!slotsByKey.has(slotKey)) {
        slotsByKey.set(slotKey, { time, modality, groupSize, students: [] });
      }
      slotsByKey.get(slotKey).students.push({
        id: client.id,
        name: getClientDisplayName(client),
        routine: getAgendaRoutine(client.id, dateValue),
        movedFrom: usual,
        attendance: null
      });
    });
    return Array.from(slotsByKey.entries()).map(([slotKey, slot]) => {
      const clientIds = slot.students.map((student) => student.id).sort();
      const sessionKey = `${dateValue}:${slotKey}:${clientIds.join(',')}`;
      // v0.9.56: la marca del d\u00eda se busca por fecha (la de esta clase primero), as\u00ed no se pierde
      // si alguien se suma o sale de la clase (antes cambiaba la clave y la marca no se ve\u00eda).
      slot.students.forEach((student) => {
        const client = getClientById(student.id);
        student.attendance = attendanceApi
          ? attendanceApi.entryFor(client, dateValue, sessionKey)
          : (client?.training_attendance || []).find((entry) => entry.sessionKey === sessionKey) || null;
      });
      return { ...slot, sessionKey, dateValue, key: slotKey };
    }).sort((first, second) => first.time.localeCompare(second.time));
  }

  function renderAgendaSlot(slot, showAttendanceAction = false) {
    const modeLabel = slot.modality === 'group' ? `Grupo (${slot.groupSize})` : 'Personalizado';
    return `
      <article class="training-agenda-slot">
        <div class="training-agenda-slot-heading"><strong>${escapeHtml(slot.time)}</strong><span class="pill">${modeLabel}</span></div>
        <div class="training-agenda-students">${slot.students.map((student) => renderAgendaStudent(slot, student, showAttendanceAction)).join('')}
        </div>
        ${showAttendanceAction ? `<button class="primary training-agenda-weights" type="button" data-agenda-group="${escapeHtml(slot.sessionKey)}">Registrar pesos</button>` : ''}
      </article>`;
  }

  // Un alumno de la agenda con sus controles de asistencia. La usan la agenda (en "Más")
  // y el panel "Asistencia" de cada tarjeta de Hoy: mismos botones y mismas funciones.
  // v0.9.56: sin "Sesiones disponibles" (campo viejo): las clases del pago se cuentan con la
  // asistencia. "Vino" y "No vino" siempre se pueden marcar; "No vino" nunca descuenta clase.
  function renderAgendaStudent(slot, student, showAttendanceAction) {
    const statusLabels = { attended: 'Asistió', rescheduled: 'Reagendada', no_show: 'No asistió' };
    return `
          <div class="training-agenda-student">
            <div><strong>${escapeHtml(student.name)}</strong><div class="meta">${escapeHtml(student.routine)}${student.movedFrom ? ` · cambiado de ${escapeHtml(student.movedFrom)}` : ''}</div></div>
            <div class="training-agenda-student-actions">
              ${showAttendanceAction ? student.attendance
                ? `<span class="training-attendance-status ${escapeHtml(student.attendance.status)}">${statusLabels[student.attendance.status] || 'Asistió'}</span>`
                : `<button class="secondary small" type="button" data-agenda-attend="${escapeHtml(slot.sessionKey)}" data-client-id="${escapeHtml(student.id)}">✓ Vino</button>
                    <button class="secondary small" type="button" data-agenda-reschedule="${escapeHtml(slot.sessionKey)}" data-client-id="${escapeHtml(student.id)}">Cancelar / reagendar</button>
                    <button class="ghost small" type="button" data-agenda-no-show="${escapeHtml(slot.sessionKey)}" data-client-id="${escapeHtml(student.id)}">✗ No vino</button>`
                : ''}
            </div>
            ${showAttendanceAction && !student.attendance ? `
              <form class="agenda-reschedule-form hidden" data-agenda-reschedule-form="${escapeHtml(slot.sessionKey)}" data-client-id="${escapeHtml(student.id)}">
                <label>Fecha de la sesión original<input type="date" name="sessionDate" value="${escapeHtml(slot.dateValue)}" readonly></label>
                <label>Días de anticipación<input type="number" name="noticeDays" min="0" step="1" required></label>
                <label>¿Quién pidió el cambio?<select name="requestedBy" required><option value="">Selecciona</option><option value="student">El alumno</option><option value="coach">El entrenador</option></select></label>
                <label>Motivo<textarea name="reason" rows="2"></textarea></label>
                <p class="notice">Con 7 o más días de aviso, o si lo pidió el entrenador, queda como Reagendada. Con menos de 7 días pedido por el alumno, queda como No vino. Ninguna de las dos descuenta clase.</p>
                <div class="inline-actions"><button class="primary small" type="submit">Confirmar decisión</button><button class="secondary small" type="button" data-agenda-reschedule-close>Cancelar</button></div>
              </form>` : ''}
          </div>`;
  }

  // ---- Hoy: avisos y clases del día (solo leen datos) ----

  // Tarjetas de Hoy con el panel "Asistencia" desplegado (solo en memoria).
  const todayAttendanceOpen = new Set();
  // v0.9.56: tarjetas de Hoy con "+ Agregar alumno a esta clase" abierto (fecha|clase, en memoria).
  const todayAddOpen = new Set();

  // Alumnos activos cuyo último entrenamiento registrado (con series efectivas) fue hace
  // 7 días o más. Los que nunca registraron nada no aparecen.
  function getInactiveTrainingClients(todayValue = getTodayLocalDate()) {
    const dayMs = 86400000;
    return getClassClients(todayValue).map((client) => {
      const last = getTrainingSessionsByClient(client.id)
        .filter((session) => session.date && session.date <= todayValue && getSessionExercises(session).some((exercise) => countExerciseSets(exercise) > 0))
        .map((session) => session.date)
        .sort()
        .pop();
      if (!last) {
        return null;
      }
      const days = Math.round((Date.parse(`${todayValue}T12:00:00`) - Date.parse(`${last}T12:00:00`)) / dayMs);
      return days >= 7 ? { client, days } : null;
    }).filter(Boolean).sort((a, b) => b.days - a.days);
  }

  function getInitials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || '?';
  }

  // Día del programa de cada alumno de la clase, el mismo que elegirá Modo Grupo hoy.
  function getClassDayLabel(slot, todayValue) {
    const names = slot.students.map((student) => {
      const assignment = getActiveTrainingAssignment(student.id);
      return assignment ? getGroupProgramDay(student.id, assignment, todayValue).day?.name || '' : '';
    }).filter(Boolean);
    const unique = [...new Set(names)];
    return unique.length ? unique.join(' / ') : 'Sin rutina asignada';
  }

  // La próxima clase: la primera con hora que no terminó (se cuenta una hora de clase);
  // si no hay, la primera sin hora.
  function getNextClassKey(slots, now = new Date()) {
    const minutesNow = now.getHours() * 60 + now.getMinutes();
    const timed = slots.find((slot) => /^\d{2}:\d{2}$/.test(slot.time)
      && Number(slot.time.slice(0, 2)) * 60 + Number(slot.time.slice(3)) + 60 > minutesNow);
    return (timed || slots.find((slot) => !/^\d{2}:\d{2}$/.test(slot.time)))?.sessionKey || '';
  }

  function renderTodayOverview(todaySlots) {
    const todayValue = getTodayLocalDate();
    const dateEl = document.getElementById('todayDate');
    if (dateEl) {
      const label = new Date(`${todayValue}T12:00:00`).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });
      dateEl.textContent = label.charAt(0).toUpperCase() + label.slice(1);
    }
    const inactiveEl = document.getElementById('todayInactiveNotice');
    if (inactiveEl) {
      const inactive = getInactiveTrainingClients(todayValue);
      const names = getGroupShortNames(inactive.map((item) => item.client.id));
      inactiveEl.innerHTML = inactive.length
        ? `<strong>Hace 7 días o más sin entrenar</strong><span>${inactive.map((item, index) => `${escapeHtml(names[index])} (${item.days} días)`).join(', ')}</span>`
        : '';
      inactiveEl.classList.toggle('hidden', !inactive.length);
    }
    const lastNew = studentImportUi.lastNew;
    const newEl = document.getElementById('todayNewSetsNotice');
    if (newEl) {
      // v0.9.66: solo alumnos activos y sin pausa (antes salía cualquiera, también un Inactivo).
      const classIds = new Set(getClassClients(todayValue).map((client) => client.id));
      const ids = (lastNew?.clientIds || []).filter((id) => classIds.has(id));
      newEl.innerHTML = lastNew && ids.length
        ? `<strong>${lastNew.count} ${lastNew.count === 1 ? 'registro nuevo' : 'registros nuevos'} de alumnos</strong><span>${getGroupShortNames(ids).map(escapeHtml).join(', ')}</span>`
        : '';
      newEl.classList.toggle('hidden', !(lastNew && ids.length));
    }
    // v0.9.51: "Nombre: le queda 1 clase" · "Nombre: su pago venció" (alumnos activos).
    refreshPublishAll();
    const payEl = document.getElementById('todayPaymentNotice');
    if (payEl) {
      const items = periodApi ? (state.clients || [])
        .filter((client) => client && client.client_status === 'active' && client.active !== false && !isClientPausedOn(client, todayValue))
        .map((client) => ({ client, text: periodApi.notice(getClientPaymentPeriod(client, todayValue)) }))
        .filter((item) => item.text) : [];
      const names = getGroupShortNames(items.map((item) => item.client.id));
      payEl.innerHTML = items.length
        ? `<strong>Pagos</strong>${items.map((item, index) => `<span data-today-pay-item="${escapeHtml(item.client.id)}">${escapeHtml(names[index])}: ${escapeHtml(item.text)}</span>`).join('')}`
        : '';
      payEl.classList.toggle('hidden', !items.length);
    }
    const classesEl = document.getElementById('todayClasses');
    if (!classesEl) {
      return;
    }
    if (!todaySlots.length) {
      classesEl.innerHTML = `
        <div class="today-empty">
          <p class="muted">No hay clases programadas para hoy.</p>
          <button class="secondary" type="button" data-training-view="group">Abrir Modo Grupo</button>
        </div>`;
      return;
    }
    const nextKey = getNextClassKey(todaySlots);
    const fresh = new Set(lastNew?.clientIds || []);
    classesEl.innerHTML = todaySlots.map((slot) => {
      const isNext = slot.sessionKey === nextKey;
      const open = todayAttendanceOpen.has(slot.sessionKey);
      const slotId = `${slot.dateValue}|${slot.key}`;
      const shortNames = getGroupShortNames(slot.students.map((student) => student.id));
      // v0.9.56: lista de la clase con un toque para "✓ Vino" / "✗ No vino" (tocar de nuevo la
      // marca elegida la quita). Misma asistencia que la agenda, la ficha y Modo Grupo.
      const people = slot.students.map((student, index) => {
        const status = student.attendance?.status || '';
        const attended = status === 'attended';
        const absent = status === 'no_show';
        const notes = [fresh.has(student.id) ? 'registro nuevo' : '', attended ? 'asistió' : ''].filter(Boolean).join(' · ');
        const id = escapeHtml(student.id);
        const key = escapeHtml(slot.sessionKey);
        return `
        <li class="today-roll-row${attended ? ' is-attended' : ''}${absent ? ' is-absent' : ''}" data-today-row="${id}">
          <span class="today-avatar${fresh.has(student.id) ? ' is-new' : ''}${attended ? ' is-attended' : ''}" title="${escapeHtml(student.name)}${notes ? ` · ${notes}` : ''}" data-today-student="${id}">${escapeHtml(getInitials(student.name))}${attended ? '<span class="today-avatar-check" data-today-attended aria-label="Asistió">✓</span>' : ''}</span>
          <span class="today-roll-name">${escapeHtml(shortNames[index] || student.name)}</span>
          <span class="today-roll-marks">
            <button class="today-mark today-mark--yes${attended ? ' is-on' : ''}" type="button" data-today-mark="attended" data-today-slot="${key}" data-client-id="${id}" aria-pressed="${attended}">✓ Vino</button>
            <button class="today-mark today-mark--no${absent ? ' is-on' : ''}" type="button" data-today-mark="no_show" data-today-slot="${key}" data-client-id="${id}" aria-pressed="${absent}">✗ No vino</button>
          </span>
          ${student.movedFrom ? `<small class="today-roll-note" data-today-moved>Solo hoy · de ${escapeHtml(student.movedFrom)} <button class="today-unmove" type="button" data-today-unmove="${id}" data-today-date="${escapeHtml(slot.dateValue)}">Quitar de esta clase</button></small>` : status === 'rescheduled' ? '<small class="today-roll-note">Reagendada</small>' : ''}
        </li>`;
      }).join('');
      const addOpen = todayAddOpen.has(slotId);
      const inClass = new Set(slot.students.map((student) => student.id));
      const candidates = addOpen ? getClassClients(slot.dateValue).filter((client) => !inClass.has(client.id))
        .sort((a, b) => getClientDisplayName(a).localeCompare(getClientDisplayName(b), 'es')) : [];
      const addPanel = addOpen ? `
          <div class="today-add" data-today-add-panel>
            ${candidates.length ? `
            <label class="today-add-label">Alumno que viene de otro horario
              <select data-today-add-select>${candidates.map((client) => `<option value="${escapeHtml(client.id)}">${escapeHtml(getClientDisplayName(client))} · ${escapeHtml(getClientGroupLabel(client))}</option>`).join('')}</select>
            </label>
            <p class="meta">Queda en esta clase solo hoy, marcado "Vino".</p>
            <div class="inline-actions">
              <button class="primary small" type="button" data-today-add-confirm="${escapeHtml(slotId)}">Agregar</button>
              <button class="secondary small" type="button" data-today-add-cancel="${escapeHtml(slotId)}">Cancelar</button>
            </div>` : `<p class="meta">No hay más alumnos activos para agregar.</p><button class="secondary small" type="button" data-today-add-cancel="${escapeHtml(slotId)}">Cerrar</button>`}
          </div>` : '';
      // v0.9.53: "Beto: molestia en hombro izq. el miércoles" en su primera clase después.
      const painIds = swapReasonApi ? slot.students.map((student) => student.id) : [];
      const painNames = getGroupShortNames(painIds);
      const pains = painIds.map((clientId, index) => {
        const found = swapReasonApi.nextClassNotice(getClientOverrides(), clientId, todayValue, getClientWorkDates(clientId));
        return found ? `<p class="today-class-pain" data-today-pain="${escapeHtml(clientId)}">⚠ ${escapeHtml(swapReasonApi.todayText(painNames[index], found.reason, found.date, todayValue))}</p>` : '';
      }).join('');
      return `
        <article class="today-class${isNext ? ' is-next' : ''}" data-today-class="${escapeHtml(slot.sessionKey)}">
          <div class="today-class-head">
            <h3 class="today-class-time">${escapeHtml(slot.time)} · ${slot.modality === 'group' ? 'GRUPO' : 'PERSONAL'}</h3>
            <span class="today-class-day">${escapeHtml(getClassDayLabel(slot, todayValue))}</span>
          </div>
          <ul class="today-roll" aria-label="Alumnos de la clase" data-today-roll>${people}</ul>
          ${addOpen ? addPanel : `<button class="gv-link today-add-btn" type="button" data-today-add="${escapeHtml(slotId)}">+ Agregar alumno a esta clase</button>`}
          ${pains ? `<div class="today-class-pains" data-today-pains>${pains}</div>` : ''}
          <div class="today-class-actions">
            <button class="${isNext ? 'primary' : 'secondary today-outline'} today-class-btn" type="button" data-agenda-group="${escapeHtml(slot.sessionKey)}">${isNext ? 'Empezar clase' : 'Ver clase'}</button>
            <button class="secondary today-outline today-attendance-btn" type="button" data-today-attendance="${escapeHtml(slot.sessionKey)}" aria-expanded="${open}">Reagendar…</button>
          </div>
          ${open ? `<div class="today-attendance training-agenda-students" data-today-attendance-panel>${slot.students.map((student) => renderAgendaStudent(slot, student, true)).join('')}</div>` : ''}
        </article>`;
    }).join('');
  }

  function renderTrainingAgenda() {
    const today = new Date(`${getTodayLocalDate()}T00:00:00`);
    if (els.trainingAgendaDate) {
      els.trainingAgendaDate.textContent = today.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });
    }
    const todaySlots = getAgendaSlotsForDate(today);
    renderTodayOverview(todaySlots);
    renderTodayWeek();
    if (els.trainingAgendaToday) {
      els.trainingAgendaToday.innerHTML = todaySlots.length
        ? todaySlots.map((slot) => renderAgendaSlot(slot, true)).join('')
        : '<div class="muted">No hay sesiones programadas para hoy.</div>';
    }
    const upcomingSlots = [];
    for (let offset = 1; offset <= 7; offset += 1) {
      const date = new Date(today);
      date.setDate(today.getDate() + offset);
      const dateValue = getAgendaDateValue(date);
      getAgendaSlotsForDate(date).forEach((slot) => upcomingSlots.push({ ...slot, dateLabel: date.toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short' }), dateValue }));
    }
    if (els.trainingAgendaUpcoming) {
      els.trainingAgendaUpcoming.innerHTML = upcomingSlots.length
        ? upcomingSlots.map((slot) => `<div class="training-agenda-upcoming"><strong>${escapeHtml(slot.dateLabel)}</strong>${renderAgendaSlot(slot, false)}</div>`).join('')
        : '<div class="muted">No hay entrenamientos próximos en los siguientes 7 días.</div>';
    }
  }

  // ---- v0.9.61 · Hoy: "Mi semana" ----
  // Lun a Vie de esta semana con las clases de getAgendaSlotsForDate (la misma lectura de hora que
  // las tarjetas, con "Cambiar de clase · Solo un día"). Solo lee: lo único que guarda es el horario
  // de trabajo, desde Ajustes. weekUi vive en memoria.
  const weekUi = { cell: '', noHourOpen: false, share: null, shareMessage: '' };

  function getTodayWeekGrid() {
    const todayValue = getTodayLocalDate();
    const dates = weekApi.weekDates(todayValue);
    const slotsByDate = {};
    dates.forEach((date) => { slotsByDate[date] = getAgendaSlotsForDate(new Date(`${date}T00:00:00`)); });
    return weekApi.buildGrid({ dates, slotsByDate, workHours: state.trainingsV08?.workHours, todayValue });
  }

  function renderTodayWeek() {
    const box = document.getElementById('todayWeek');
    if (!box || !weekApi) {
      return;
    }
    const grid = getTodayWeekGrid();
    const [selCol, selHour] = weekUi.cell ? weekUi.cell.split(':').map(Number) : [-1, -1];
    // v0.9.62: tocar cualquier celda abre su menú (ocupada = la línea de la clase; libre = bloquear;
    // bloqueada = desbloquear; fuera de horario = hora extra solo esta semana).
    const menu = weekUi.cell ? weekApi.cellMenu(grid, selCol, selHour) : null;
    if (weekUi.cell && (!menu || (!menu.lines.length && !menu.actions.length))) {
      weekUi.cell = '';
    }
    const lines = menu ? menu.lines : [];
    const hasBlocked = grid.rows.some((row) => row.cells.some((cell) => cell.state === 'blocked'));
    const stateLabel = { busy: 'ocupado', free: 'libre', off: 'fuera de horario', blocked: 'bloqueada' };
    const head = grid.columns.map((column) => `<span class="tw-day${column.isToday ? ' is-today' : ''}" data-week-day="${column.n}">${escapeHtml(column.short)}</span>`).join('');
    const body = grid.rows.map((row) => `<span class="tw-hour">${escapeHtml(row.label)}</span>${row.cells.map((cell, col) => {
      const column = grid.columns[col];
      const classes = `tw-cell is-${cell.state}${column.isToday ? ' is-today' : ''}${selCol === col && selHour === row.hour ? ' is-selected' : ''}`;
      const attrs = `data-week-cell="${col}:${row.hour}" data-week-state="${cell.state}"${cell.extra ? ' data-week-extra' : ''}${cell.blockKind ? ` data-week-block="${cell.blockKind}"` : ''} aria-label="${escapeHtml(column.short)} ${row.label}:00 ${stateLabel[cell.state]}"`;
      return `<button type="button" class="${classes}${cell.extra ? ' is-extra' : ''}" ${attrs}></button>`;
    }).join('')}`).join('');
    const noHour = grid.noHour;
    // v0.9.66: la columna de hoy se marca con una línea a cada lado (encima de la grilla, sin tocar las celdas).
    const todayCol = grid.columns.findIndex((column) => column.isToday);
    box.innerHTML = `
      <div class="tw-head"><h3 id="todayWeekTitle" class="tw-title">Mi semana</h3><span class="tw-range">${escapeHtml(weekApi.weekLabel(grid.dates).replace(/^Semana /, ''))}</span></div>
      <div class="tw-grid" data-week-grid><span class="tw-corner"></span>${head}${body}${todayCol >= 0 ? `<span class="tw-today-col" data-week-today-col style="--col:${todayCol}" aria-hidden="true"></span>` : ''}</div>
      <div class="tw-legend"><span><i class="tw-key is-busy"></i>Ocupado</span><span><i class="tw-key is-free"></i>Libre</span>${grid.configured ? '<span><i class="tw-key is-off"></i>Fuera de horario</span>' : ''}${hasBlocked ? '<span><i class="tw-key is-blocked"></i>Bloqueada</span>' : ''}</div>
      ${lines.length ? `<p class="tw-line" data-week-line>${lines.map((line) => `<span>${escapeHtml(line)}</span>`).join('')}</p>` : ''}
      ${menu && menu.actions.length ? `<div class="tw-menu" data-week-menu><strong data-week-menu-title>${escapeHtml(menu.title)}</strong><div class="tw-menu-actions">${menu.actions.map((action) => `<button class="secondary small" type="button" data-week-action="${action.id}">${escapeHtml(action.label)}</button>`).join('')}</div></div>` : ''}
      ${noHour.length ? `<p class="tw-nohour" data-week-nohour-line>Sin hora: ${noHour.length} · <button class="tw-link" type="button" data-week-nohour aria-expanded="${weekUi.noHourOpen}">${weekUi.noHourOpen ? 'Ocultar' : 'Ver lista'}</button></p>` : ''}
      ${noHour.length && weekUi.noHourOpen ? `<ul class="tw-nohour-list" data-week-nohour-list>${noHour.map((item) => `<li><button class="tw-link" type="button" data-week-client="${escapeHtml(item.id)}">${escapeHtml(item.name)}</button></li>`).join('')}</ul>` : ''}
      <button class="secondary small tw-share-btn" type="button" data-week-share>Compartir horas libres</button>
      ${weekUi.shareMessage ? `<p class="meta" data-week-share-message>${escapeHtml(weekUi.shareMessage)}</p>` : ''}
      ${weekUi.share ? `
      <div class="tw-sheet" data-week-share-sheet role="dialog" aria-label="Horas disponibles">
        <div class="tw-sheet-card">
          <img class="tw-sheet-img" src="${weekUi.share.url}" alt="Horas disponibles de la semana">
          <div class="inline-actions">
            <button class="primary" type="button" data-week-share-send>Compartir</button>
            <button class="secondary" type="button" data-week-share-close>Cerrar</button>
          </div>
        </div>
      </div>` : ''}`;
  }

  // v0.9.62: bloquear / desbloquear / hora extra de la celda elegida. Se guarda en
  // trainingsV08.workHours (blocked, weekBlocked, extra) y sube con la nube como el horario.
  function applyWeekAction(action) {
    if (!weekUi.cell) {
      return;
    }
    const [col, hour] = weekUi.cell.split(':').map(Number);
    const todayValue = getTodayLocalDate();
    const date = weekApi.weekDates(todayValue)[col];
    const day = weekApi.DAYS[col]?.n;
    if (!date || !day) {
      return;
    }
    const current = state.trainingsV08?.workHours;
    const next = action === 'block-always' ? weekApi.withBlock(current, { kind: 'always', day, hour }, todayValue)
      : action === 'block-week' ? weekApi.withBlock(current, { kind: 'week', date, hour }, todayValue)
        : action === 'unblock' ? weekApi.withoutBlock(current, { day, date, hour }, todayValue)
          : action === 'extra' ? weekApi.withExtra(current, { date, hour }, todayValue)
            : action === 'unextra' ? weekApi.withoutExtra(current, { date, hour }, todayValue)
              : current;
    ensureTrainingsV08State();
    if (next) {
      state.trainingsV08.workHours = next;
    } else {
      delete state.trainingsV08.workHours;
    }
    weekUi.cell = '';
    persist();
  }

  // Dibuja la imagen y la muestra; "Compartir" usa el PNG ya listo (el menú del teléfono necesita
  // el toque reciente).
  async function openWeekShare() {
    if (!weekImage || !weekApi) {
      return;
    }
    const grid = getTodayWeekGrid();
    weekUi.shareMessage = 'Preparando la imagen…';
    renderTodayWeek();
    try {
      const { blob } = await weekImage.render(weekApi.shareData(grid));
      closeWeekShare();
      weekUi.share = { blob, url: URL.createObjectURL(blob), name: weekImage.fileName(grid.dates[0]) };
      weekUi.shareMessage = '';
    } catch (error) {
      weekUi.shareMessage = 'No se pudo crear la imagen.';
    }
    renderTodayWeek();
  }

  function closeWeekShare() {
    if (weekUi.share?.url) {
      URL.revokeObjectURL(weekUi.share.url);
    }
    weekUi.share = null;
  }

  async function sendWeekShare() {
    if (!weekUi.share) {
      return;
    }
    const result = await weekImage.share(weekUi.share.blob, weekUi.share.name);
    if (result.via === 'cancel') {
      return;
    }
    closeWeekShare();
    weekUi.shareMessage = result.via === 'download' ? 'Imagen descargada.' : '';
    renderTodayWeek();
  }

  // ---- v0.9.61 · Ajustes: "Mi horario de trabajo" (trainingsV08.workHours) ----
  // El formulario se llena desde el estado salvo que el entrenador esté escribiendo (dirty).
  const workHoursUi = { dirty: false };

  function fillWorkHoursForm(workHours) {
    const days = (workHours || weekApi.DEFAULT_WORK_HOURS).days;
    weekApi.DAYS.forEach((day) => {
      [0, 1].forEach((index) => {
        const range = (days[day.n] || [])[index] || { from: '', to: '' };
        const from = document.querySelector(`[data-work-input="${day.n}-${index}-from"]`);
        const to = document.querySelector(`[data-work-input="${day.n}-${index}-to"]`);
        if (from) from.value = range.from || '';
        if (to) to.value = range.to || '';
      });
    });
  }

  function renderWorkHoursSettings() {
    if (!weekApi || !document.getElementById('workHoursForm')) {
      return;
    }
    const saved = weekApi.normalizeWorkHours(state.trainingsV08?.workHours)?.days ? weekApi.normalizeWorkHours(state.trainingsV08.workHours) : null;
    const chip = document.getElementById('workHoursChip');
    if (chip) {
      chip.textContent = saved ? 'Guardado' : 'Sin horario';
      chip.classList.toggle('st-chip--ok', Boolean(saved));
    }
    const clear = document.getElementById('workHoursClear');
    if (clear) {
      clear.disabled = !saved;
    }
    if (!workHoursUi.dirty) {
      // Sin horario guardado, el formulario propone el sugerido (no cuenta hasta "Guardar horario").
      fillWorkHoursForm(saved);
    }
  }

  function readWorkHoursForm() {
    return weekApi.DAYS.map((day) => ({
      n: day.n,
      ranges: [0, 1].map((index) => ({
        from: document.querySelector(`[data-work-input="${day.n}-${index}-from"]`)?.value || '',
        to: document.querySelector(`[data-work-input="${day.n}-${index}-to"]`)?.value || ''
      }))
    }));
  }

  function setWorkHoursMessage(text, kind = '') {
    const message = document.getElementById('workHoursMessage');
    if (message) {
      message.textContent = text;
      message.className = `notice${kind ? ` ${kind}` : ''}`;
    }
  }

  function handleWorkHoursSubmit(event) {
    event.preventDefault();
    const result = weekApi.validateForm(readWorkHoursForm());
    if (!result.ok) {
      setWorkHoursMessage(result.errors.join(' '), 'bad');
      return;
    }
    ensureTrainingsV08State();
    // Los bloqueos y horas extra de "Mi semana" se conservan.
    state.trainingsV08.workHours = weekApi.withDays(state.trainingsV08.workHours, result.workHours.days, getTodayLocalDate());
    workHoursUi.dirty = false;
    persist();
    setWorkHoursMessage('Horario guardado.', 'ok');
  }

  function handleWorkHoursClear() {
    if (!weekApi.normalizeWorkHours(state.trainingsV08?.workHours)?.days) {
      return;
    }
    // Quita solo los tramos: los bloqueos de "Mi semana" siguen.
    const rest = weekApi.withoutDays(state.trainingsV08.workHours, getTodayLocalDate());
    if (rest) {
      state.trainingsV08.workHours = rest;
    } else {
      delete state.trainingsV08.workHours;
    }
    workHoursUi.dirty = false;
    persist();
    setWorkHoursMessage('Horario quitado: todo lo que no está ocupado se ve libre.');
  }

  function handleWorkHoursDefault() {
    fillWorkHoursForm(null);
    workHoursUi.dirty = true;
    setWorkHoursMessage('Horario sugerido puesto. Toca "Guardar horario" para usarlo.');
  }

  // v0.9.56: cambia un alumno en el estado (y en la lista de Alumnos) y guarda como la asistencia
  // de siempre (saveSessionState revisa los períodos de pago). change(client) devuelve los campos nuevos.
  function updateClientLocal(clientId, change) {
    const index = (state.clients || []).findIndex((client) => client && client.id === clientId);
    if (index < 0) {
      return null;
    }
    const next = normalizeClientRecord({ ...state.clients[index], ...change(state.clients[index]), updatedAt: new Date().toISOString() });
    state.clients[index] = next;
    clientUi.records = (clientUi.records || []).map((client) => (client.id === clientId ? next : client));
    saveSessionState();
    render();
    // saveSessionState pudo pasar el pago a Pendiente: la lista toma el estado guardado.
    return getClientById(clientId);
  }

  // v0.9.56: marca la asistencia de un alumno en una fecha (una marca por día; status '' la quita).
  // "No vino" nunca descuenta clase: las clases del pago se cuentan por fechas con "Vino" o series.
  function markClientAttendance(clientId, date, status, details = {}) {
    if (!attendanceApi || !getClientById(clientId) || !attendanceApi.isDate(date) || date > getTodayLocalDate()) {
      return false;
    }
    updateClientLocal(clientId, (client) => ({
      training_attendance: attendanceApi.withMark(client, {
        date,
        status,
        time: details.time,
        sessionKey: details.sessionKey,
        otherClass: details.otherClass,
        classLabel: details.classLabel,
        reason: details.reason,
        noticeDays: details.noticeDays,
        requestedBy: details.requestedBy,
        now: new Date().toISOString()
      })
    }));
    return true;
  }

  // v0.9.56: "Cambiar de clase · Solo un día" (target null = quitar el cambio de ese día).
  function setClientClassMove(clientId, date, target) {
    if (!attendanceApi || !getClientById(clientId) || !attendanceApi.isDate(date)) {
      return false;
    }
    updateClientLocal(clientId, (client) => ({
      classMoves: target ? attendanceApi.withMove(client, { ...target, date }, new Date().toISOString()) : attendanceApi.withoutMove(client, date)
    }));
    return true;
  }

  // Asistencia desde la agenda o desde Hoy (slot de hoy). Si ya tiene marca ese día, no la pisa
  // (para cambiarla: ✓ / ✗ de la tarjeta de Hoy o "Marcar asistencia" en la ficha).
  // details.noDiscount (v0.9.55, Modo Grupo) se acepta igual: ninguna ausencia descuenta clase.
  function recordAgendaStatus(sessionKey, clientId, status, details = {}) {
    const today = new Date(`${getTodayLocalDate()}T00:00:00`);
    const slot = getAgendaSlotsForDate(today).find((item) => item.sessionKey === sessionKey);
    if (!slot) {
      return;
    }
    const student = slot.students.find((item) => item.id === clientId);
    if (!student || student.attendance) {
      return;
    }
    markClientAttendance(clientId, slot.dateValue, status, { ...details, sessionKey, time: slot.time });
  }

  // Hoy: ✓ Vino / ✗ No vino. Tocar la marca que ya tiene la quita.
  function toggleTodayMark(sessionKey, clientId, status) {
    const today = new Date(`${getTodayLocalDate()}T00:00:00`);
    const slot = getAgendaSlotsForDate(today).find((item) => item.sessionKey === sessionKey);
    const student = slot?.students.find((item) => item.id === clientId);
    if (!student) {
      return;
    }
    const same = student.attendance?.status === status;
    markClientAttendance(clientId, slot.dateValue, same ? '' : status, {
      sessionKey,
      time: slot.time,
      reason: status === 'no_show' && !same ? 'No vino (Hoy)' : ''
    });
  }

  // Hoy: "+ Agregar alumno a esta clase" = Solo un día en esta clase + "Vino".
  function addStudentToTodayClass(slotId, clientId) {
    const [dateValue, ...rest] = String(slotId || '').split('|');
    const slotKey = rest.join('|');
    const slot = getAgendaSlotsForDate(new Date(`${dateValue}T00:00:00`)).find((item) => item.key === slotKey);
    const client = getClientById(clientId);
    if (!slot || !client) {
      return;
    }
    todayAddOpen.delete(slotId);
    setClientClassMove(clientId, dateValue, { time: slot.time === 'Sin hora' ? '' : slot.time, modality: slot.modality, groupSize: slot.groupSize, slotKey });
    const label = attendanceApi.classLabel({ time: slot.time, modality: slot.modality });
    markClientAttendance(clientId, dateValue, 'attended', { time: slot.time, otherClass: true, classLabel: label });
  }

  // v0.9.55: presentes de una clase según la asistencia de Hoy.
  //   * Si alguien está marcado "Asistió": solo los marcados "Asistió" (rule 'attended').
  //   * Si nadie "Asistió" pero hay marcados "No asistió" o "Reagendada": todos menos esos (rule 'absent').
  //   * Si no se marcó nada: null (Modo Grupo parte con toda la clase, como antes).
  function groupPresentFromAttendance(slot) {
    const students = slot?.students || [];
    const marked = students.filter((student) => student.attendance);
    if (!marked.length) {
      return null;
    }
    const attended = students.filter((student) => student.attendance?.status === 'attended');
    if (attended.length) {
      return { rule: 'attended', ids: attended.map((student) => student.id) };
    }
    return { rule: 'absent', ids: students.filter((student) => !student.attendance).map((student) => student.id) };
  }

  function openAgendaSlotInGroupMode(sessionKey) {
    const today = new Date(`${getTodayLocalDate()}T00:00:00`);
    const slot = getAgendaSlotsForDate(today).find((item) => item.sessionKey === sessionKey);
    if (!slot) {
      return;
    }
    // v0.9.55: si en Hoy se marcó asistencia, Modo Grupo parte solo con los presentes (ver
    // groupPresentFromAttendance). Los demás se pueden sumar en "Alumnos del grupo · cambiar".
    const attendance = groupPresentFromAttendance(slot);
    const clientIds = attendance ? attendance.ids : slot.students.map((student) => student.id);
    groupSessionUi.selectedClientIds = clientIds.slice(0, 4);
    groupSessionUi.openClients = {};
    groupSessionUi.message = clientIds.length > 4 ? 'Modo Grupo admite hasta 4 alumnos: se marcaron los primeros 4.' : '';
    if (attendance && !groupSessionUi.message) {
      const left = slot.students.length - attendance.ids.length;
      groupSessionUi.message = attendance.ids.length
        ? `Según la asistencia de Hoy: ${attendance.ids.length} ${attendance.ids.length === 1 ? 'presente' : 'presentes'}.${left ? ` ${left} ${left === 1 ? 'queda' : 'quedan'} fuera (${attendance.rule === 'attended' ? 'sin marcar "Asistió"' : 'marcados ausentes'}); ${left === 1 ? 'súmalo' : 'súmalos'} en "Alumnos del grupo".` : ''}`
        : 'Según la asistencia de Hoy, nadie está presente: elige los alumnos en "Alumnos del grupo".';
    }
    setTrainingView('group');
    els.trainingGroupView?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function markAgendaAttendance(sessionKey, clientId) {
    recordAgendaStatus(sessionKey, clientId, 'attended');
  }

  function handleAgendaRescheduleSubmit(form) {
    const formData = new FormData(form);
    const noticeDays = Number(formData.get('noticeDays'));
    const requestedBy = String(formData.get('requestedBy') || '');
    const status = noticeDays >= 7 || requestedBy === 'coach' ? 'rescheduled' : 'no_show';
    recordAgendaStatus(form.getAttribute('data-agenda-reschedule-form'), form.getAttribute('data-client-id'), status, {
      noticeDays,
      requestedBy,
      reason: formData.get('reason')
    });
  }

  function renderTrainings() {
    ensureTrainingsV08State();
    setTrainingView(trainingUi.activeTrainingView || 'today');
    renderProgramAssignedClients();
    renderProgramLibrary();
    fillLibrarySelectOptions();
    renderLibraryExerciseList();
    renderProgramsList();
    const draft = getProgramDraft();
    renderProgramDayList(draft);
    const activeClients = getActiveTrainingClients();
    const selectedClientId = trainingUi.selectedClientId && activeClients.some((client) => client.id === trainingUi.selectedClientId)
      ? trainingUi.selectedClientId
      : (activeClients[0]?.id || '');
    trainingUi.selectedClientId = selectedClientId;

    const selectedClient = getClientById(selectedClientId);
    const selectedAssignment = getActiveTrainingAssignment(selectedClientId);
    if (trainingUi.programDayClientId !== selectedClientId) {
      const savedDayId = selectedClient?.last_training_program_id === selectedAssignment?.id
        ? selectedClient.last_training_day_id
        : '';
      trainingUi.programDayClientId = selectedClientId;
      trainingUi.selectedProgramDayId = selectedAssignment?.days?.some((day) => day.id === savedDayId) ? savedDayId : '';
    }
    if (els.programDaySelect) {
      const dayOptions = (selectedAssignment?.days || []).map((day) => `<option value="${escapeHtml(day.id)}">${escapeHtml(day.name)}</option>`).join('');
      els.programDaySelect.innerHTML = dayOptions || '<option value="">No hay programa activo asignado</option>';
      els.programDaySelect.value = trainingUi.selectedProgramDayId;
      els.programDaySelect.disabled = !dayOptions;
    }
    if (els.programDayMessage) {
      els.programDayMessage.textContent = !selectedAssignment
        ? 'Este alumno no tiene un programa activo asignado.'
        : trainingUi.selectedProgramDayId
          ? 'El día elegido se guardará como parte de la sesión y su historial.'
          : 'Elige manualmente qué día del programa vas a ejecutar.';
    }

    if (!findSessionById(trainingUi.activeSessionId) || findSessionById(trainingUi.activeSessionId)?.clientId !== selectedClientId) {
      setActiveSessionForClient(selectedClientId);
    }

    const clientOptions = activeClients.map((client) => `<option value="${client.id}" ${client.id === selectedClientId ? 'selected' : ''}>${escapeHtml(getClientDisplayName(client))}</option>`).join('');

    if (els.studentId) {
      els.studentId.innerHTML = clientOptions || '<option value="">Primero debes crear un cliente</option>';
      els.studentId.disabled = !activeClients.length;
    }
    if (els.historyClientId) {
      els.historyClientId.innerHTML = clientOptions || '<option value="">Primero debes crear un cliente</option>';
      els.historyClientId.value = selectedClientId;
      els.historyClientId.disabled = !activeClients.length;
    }
    if (els.trainingClientNotice) {
      els.trainingClientNotice.textContent = activeClients.length ? '' : 'Primero debes crear un cliente';
      els.trainingClientNotice.classList.toggle('hidden', Boolean(activeClients.length));
    }

    const sessions = sortSessionsByDateAsc(getTrainingSessionsByClient(selectedClientId));
    const activeSession = getCurrentTrainingSession();
    const currentSession = activeSession && activeSession.clientId === selectedClientId ? activeSession : null;
    if (!currentSession && selectedClientId) {
      setActiveSessionForClient(selectedClientId);
    }
    const confirmedSession = getCurrentTrainingSession();
    const selectedSession = confirmedSession && confirmedSession.clientId === selectedClientId ? confirmedSession : null;

    if (els.trainingSessionId) {
      const sessionOptions = sessions.map((session) => {
        const dateLabel = session.date ? formatClientDate(session.date) : 'Sin fecha';
        return `<option value="${session.id}" ${session.id === selectedSession?.id ? 'selected' : ''}>${escapeHtml(dateLabel)} · ${escapeHtml(getSessionStatusLabel(session.status))} · ${getSessionExercises(session).length} ejercicios</option>`;
      }).join('');
      els.trainingSessionId.innerHTML = sessionOptions || '<option value="">No hay sesiones. Crea una nueva.</option>';
      els.trainingSessionId.disabled = !sessions.length;
    }

    if (els.sessionCreateMode && els.sessionTemplateId) {
      const mode = els.sessionCreateMode.value || 'scratch';
      els.sessionTemplateId.disabled = mode !== 'template' || !(state.trainingsV08.plans || []).length;
    }

    if (els.routineDate && (!els.routineDate.value || selectedSession)) {
      els.routineDate.value = selectedSession?.date || getTodayLocalDate();
    }
    if (els.routineName && (!els.routineName.value || selectedSession)) {
      els.routineName.value = selectedSession?.title || getDefaultSessionTitle(selectedClientId);
    }
    if (els.sessionStatus) {
      els.sessionStatus.value = selectedSession?.status || 'planned';
    }
    if (els.sessionNotes) {
      els.sessionNotes.value = selectedSession?.notes || '';
    }

    const knownExercises = getExerciseOptionsForClient(selectedClientId);
    if (!trainingUi.selectedExercise && knownExercises.length && !els.historyExercise?.value) {
      trainingUi.selectedExercise = knownExercises[0];
    }

    if (els.historyExercise) {
      if (!els.historyExercise.value) {
        els.historyExercise.value = trainingUi.selectedExercise || '';
      }
      trainingUi.selectedExercise = els.historyExercise.value || trainingUi.selectedExercise || '';
    }

    renderProgressScreen(trainingUi.activeTrainingView === 'progress' && trainingUi.readOnlyProgressId ? trainingUi.readOnlyProgressId : selectedClientId);
    renderSessionStatusActions(selectedSession);

    const activeExercises = getSessionExercises(selectedSession);
    if (selectedSession) {
      normalizeSessionExerciseOrder(selectedSession);
    }
    if (!activeExercises.some((exercise) => exercise.id === trainingUi.activeExerciseId)) {
      trainingUi.activeExerciseId = activeExercises[0]?.id || '';
    }

    const activeExercise = getCurrentTrainingExercise();
    if (els.coachExerciseList) {
      els.coachExerciseList.innerHTML = selectedSession
        ? (activeExercises.length
          ? activeExercises.map((exercise, index) => `
            <div class="training-set-item ${exercise.id === activeExercise?.id ? 'is-active' : ''}">
              <div>
                <strong>${index + 1}. ${escapeHtml(exercise.exerciseName)}</strong>
                <div class="meta">${Number(exercise.plannedSets || 0)} × ${isTimedExercise(exercise) ? escapeHtml(blocksApi.formatSeconds(exercise.plannedSeconds) || 'tiempo') : exercise.plannedRepMin == null || exercise.plannedRepMax == null ? 'reps por definir' : `${Number(exercise.plannedRepMin)}-${Number(exercise.plannedRepMax)} reps`} · ${Number(exercise.restSeconds || 0)} s</div>
                <div class="meta">${Number(exercise.targetWeight || 0) > 0 ? `${Number(exercise.targetWeight || 0)} kg objetivo` : 'Sin peso objetivo'}${exercise.coachNotes ? ` · ${escapeHtml(exercise.coachNotes)}` : ''}</div>
              </div>
              <div class="inline-actions">
                <button class="secondary small" type="button" data-training-select-exercise="${exercise.id}">Usar</button>
                <button class="ghost small" type="button" data-training-edit-exercise="${exercise.id}">Editar</button>
                <button class="ghost small" type="button" data-training-move-up="${exercise.id}" ${index === 0 ? 'disabled' : ''}>Subir</button>
                <button class="ghost small" type="button" data-training-move-down="${exercise.id}" ${index === activeExercises.length - 1 ? 'disabled' : ''}>Bajar</button>
                <button class="danger small" type="button" data-training-delete-exercise="${exercise.id}">Eliminar</button>
              </div>
            </div>`).join('')
          : '<div class="muted">Agrega ejercicios para esta sesión.</div>')
        : '<div class="muted">Crea o selecciona una sesión para planificar ejercicios.</div>';
    }

    const currentExercise = getCurrentTrainingExercise();
    if (currentExercise) {
      trainingUi.selectedExercise = currentExercise.exerciseName;
      if (els.historyExercise && !els.historyExercise.matches(':focus')) {
        els.historyExercise.value = currentExercise.exerciseName;
      }
    }
    const currentSets = getExerciseSets(currentExercise);

    if (els.currentExerciseTitle) {
      els.currentExerciseTitle.textContent = currentExercise?.exerciseName || 'Serie activa';
    }
    if (els.setProgressLabel) {
      els.setProgressLabel.textContent = getNextSetLabel(currentExercise, trainingUi.editingSetNumber);
    }
    if (els.trainingLastRecord) {
      const summary = buildLastSessionSummary(selectedClientId, currentExercise?.exerciseName || trainingUi.selectedExercise, {
        ignoreSessionId: currentSession?.id || ''
      });
      els.trainingLastRecord.textContent = summary;
    }

    if (els.setEntryList) {
      els.setEntryList.innerHTML = currentSets.length
        ? currentSets.map((setEntry) => `
            <div class="training-set-item">
              <div>
                <strong>${escapeHtml(getSetDisplayLabel(currentExercise, setEntry))}</strong>${studentImportApi?.isStudentSet(setEntry) ? ' <span class="student-logged-tag" data-student-logged>Registrada por el alumno</span>' : ''}
                <div class="meta">${Number(setEntry.seconds) > 0 ? `${Number(setEntry.seconds)} s` : `${Number(setEntry.weight || 0)} kg${setEntry.reps === null || setEntry.reps === undefined ? '' : ` × ${Number(setEntry.reps)}`}`} · ${setEntry.rir == null ? 'RIR pendiente' : `RIR ${Number(setEntry.rir)}`} · ${setEntry.completed !== false ? 'Completada' : 'No completada'}</div>
                <div class="meta">${setEntry.personalRecord ? 'Posible nuevo récord' : ''}</div>
              </div>
              <button class="secondary small" type="button" data-set-edit="${Number(setEntry.setNumber || 0)}">Corregir</button>
            </div>`).join('')
        : '<div class="muted">Aún no hay series registradas para este ejercicio.</div>';
    }

    renderStudentImportMessage();

    ensureDateValue(els.routineDate);
    if (els.restPreset && els.restInput && els.restPreset.value !== 'custom') {
      els.restInput.value = els.restPreset.value;
    }
    syncRestCustomField();

    if (els.setWeightInput && !els.setWeightInput.value && currentExercise) {
      const fallbackWeight = Number(currentExercise.targetWeight || 0);
      if (fallbackWeight > 0) {
        els.setWeightInput.value = showDecimal(fallbackWeight);
      }
    }

    if (els.saveSetBtn) {
      els.saveSetBtn.disabled = !(currentSession && currentExercise);
    }

    renderTemplateList();
  }

  function renderSettings() {
    els.reserve.value = state.profile.minimum_reserve || 0;
    els.magicBudget.value = state.settings.magic_budget || 0;
    els.antBudget.value = state.settings.ant_budget || 0;
    els.savingsGoal.value = state.profile.savings_goal || 0;
    els.coachWhatsAppNumber.value = String(state.settings.coach_whatsapp_number || '');
    renderOnboardingQr();
    renderLastExport();
    renderWeightReview();
    renderWorkHoursSettings();
    if (els.accountSettings) {
      els.accountSettings.innerHTML = (state.accounts || []).map((account) => `
        <div class="list-item">
          <div>
            <strong>${escapeHtml(account.name)}</strong>
            <div class="meta">Saldo inicial ${financeApi.formatCurrency(account.initialBalance || 0)}</div>
          </div>
          <div class="inline-actions">
            <label class="muted"><input type="checkbox" data-account-toggle="${account.id}" ${account.isActive !== false ? 'checked' : ''}> Activa</label>
            <label class="muted"><input type="radio" name="mainAccount" data-account-main="${account.id}" ${account.isMain ? 'checked' : ''}> Principal</label>
            <button class="ghost small" type="button" data-account-balance="${account.id}">Editar saldo</button>
          </div>
        </div>`).join('');
    }
  }

  // ---- v0.9.55 · Ajustes → Revisar pesos (regla en weight-review-core.js) ----
  const weightReviewUi = { message: '' };

  function getWeightReviewItems() {
    ensureTrainingsV08State();
    const activeIds = new Set((state.clients || []).map((client) => client.id));
    return weightReviewApi.findSuspects(state.trainingsV08.sessions || []).filter((item) => activeIds.has(item.clientId));
  }

  function renderWeightReview() {
    const list = document.getElementById('weightReviewList');
    const count = document.getElementById('weightReviewCount');
    const message = document.getElementById('weightReviewMessage');
    if (!list || !weightReviewApi) {
      return;
    }
    const items = getWeightReviewItems();
    if (count) {
      count.textContent = String(items.length);
      count.className = `st-chip${items.length ? ' st-chip--warn' : ' st-chip--ok'}`;
    }
    if (message) {
      message.textContent = weightReviewUi.message;
      message.className = weightReviewUi.message ? 'notice ok' : 'notice';
    }
    list.innerHTML = items.length ? items.map((item) => {
      const key = escapeHtml(weightReviewApi.suspectKey(item));
      const client = getClientById(item.clientId);
      const setLabel = item.setType === 'A' ? `Aproximación ${item.setNumber}` : `Serie ${item.setNumber}`;
      const reps = item.reps === null ? '' : ` × ${item.reps}`;
      return `
        <div class="st-review-row" data-weight-review-row="${key}">
          <div><strong>${escapeHtml(client ? getClientDisplayName(client) : 'Alumno')}</strong> · ${escapeHtml(item.exerciseName || 'Ejercicio')}</div>
          <p class="st-muted">${escapeHtml(formatClientDate(item.date))} · ${escapeHtml(setLabel)} · <span class="st-review-value" data-weight-review-value>${escapeHtml(showDecimal(item.weight))} kg</span>${escapeHtml(reps)} · lo habitual: ${escapeHtml(showDecimal(item.reference))} kg${item.loggedBy === 'student' ? ' · <span data-weight-review-student>anotada por el alumno</span>' : ''}</p>
          <div class="st-row">
            <button class="st-review-fix" type="button" data-weight-review-fix="${key}">Corregir a ${escapeHtml(showDecimal(item.suggested))}</button>
            <button class="st-review-ok" type="button" data-weight-review-ok="${key}">Está bien</button>
          </div>
        </div>`;
    }).join('') : '<p class="st-muted" data-weight-review-empty>No hay pesos raros en las series guardadas.</p>';
  }

  function handleWeightReviewClick(event) {
    const fix = event.target.closest('[data-weight-review-fix]');
    const ok = event.target.closest('[data-weight-review-ok]');
    if (!fix && !ok) {
      return;
    }
    const key = (fix || ok).getAttribute(fix ? 'data-weight-review-fix' : 'data-weight-review-ok');
    const item = getWeightReviewItems().find((candidate) => weightReviewApi.suspectKey(candidate) === key);
    if (!item) {
      weightReviewUi.message = 'Esa serie ya cambió. Revisa la lista de nuevo.';
      renderWeightReview();
      return;
    }
    const sessions = state.trainingsV08.sessions || [];
    const client = getClientById(item.clientId);
    const who = `${client ? getClientFirstName(client) : 'Alumno'}, ${item.exerciseName || 'ejercicio'} del ${formatClientDate(item.date)}`;
    const changed = fix ? weightReviewApi.applyFix(sessions, item) : weightReviewApi.markOk(sessions, item);
    if (!changed) {
      weightReviewUi.message = 'Esa serie ya cambió. Revisa la lista de nuevo.';
      renderWeightReview();
      return;
    }
    if (fix) {
      // Un peso falso no queda como récord: se recalculan los récords de ese alumno en ese ejercicio.
      recomputeExercisePersonalRecords(item.clientId, item.exerciseName);
    }
    weightReviewUi.message = fix
      ? `✓ Corregido: ${who} quedó en ${showDecimal(item.suggested)} kg.`
      : `✓ Queda como está: ${who} (${showDecimal(item.weight)} kg).`;
    persist();
  }

  function getOnboardingUrl() {
    const currentUrl = window.location.protocol === 'file:'
      ? 'https://gbnpm24hng-byte.github.io/Valhalla/index.html'
      : window.location.href;
    const onboardingUrl = new URL(currentUrl);
    onboardingUrl.search = '';
    onboardingUrl.hash = '';
    onboardingUrl.searchParams.set('onboarding', '1');
    const coachNumber = String(state.settings.coach_whatsapp_number || '').replace(/\D/g, '');
    if (coachNumber) {
      onboardingUrl.searchParams.set('coach', coachNumber);
    }
    return onboardingUrl.toString();
  }

  function renderOnboardingQr() {
    if (!els.onboardingUrl || !els.onboardingQr) {
      return;
    }
    const onboardingUrl = getOnboardingUrl();
    els.onboardingUrl.value = onboardingUrl;
    if (!window.qrcode) {
      els.onboardingQr.textContent = 'No se pudo cargar el generador QR local.';
      return;
    }
    try {
      const qr = window.qrcode(0, 'M');
      qr.addData(onboardingUrl, 'Byte');
      qr.make();
      els.onboardingQr.innerHTML = qr.createSvgTag({
        cellSize: 4,
        margin: 16,
        title: { text: 'Código QR para ingreso de alumnos' },
        alt: { text: `Abrir ${onboardingUrl}` }
      });
      if (els.onboardingQrMessage) {
        els.onboardingQrMessage.textContent = state.settings.coach_whatsapp_number
          ? 'El QR incluye el número de WhatsApp configurado.'
          : 'Configura el número de WhatsApp para que el formulario pueda enviar el ingreso.';
      }
    } catch (error) {
      els.onboardingQr.textContent = 'No se pudo generar el código QR.';
      if (els.onboardingQrMessage) {
        els.onboardingQrMessage.textContent = error.message || 'Error al generar QR.';
      }
    }
  }

  async function copyOnboardingUrl() {
    const url = els.onboardingUrl?.value || getOnboardingUrl();
    try {
      await navigator.clipboard.writeText(url);
      els.onboardingQrMessage.textContent = 'Link copiado.';
    } catch (_) {
      els.onboardingUrl.focus();
      els.onboardingUrl.select();
      const copied = document.execCommand('copy');
      els.onboardingQrMessage.textContent = copied ? 'Link copiado.' : 'Selecciona el link para copiarlo.';
    }
  }

  function createEmptyMeal() {
    return {
      id: dataApi.createId('meal'),
      mealName: '',
      time: '',
      blocks: [{ type: '', quantity: '', unit: '', options: '' }]
    };
  }

  function createEmptyDay(dayNumber) {
    return {
      dayNumber,
      name: `Día ${dayNumber}`,
      description: '',
      carbohydrateLevel: '',
      meals: [createEmptyMeal()],
      supplements: '',
      instructions: ''
    };
  }

  function createDraftPlan() {
    return {
      id: dataApi.createId('plan'),
      name: '',
      description: '',
      cycleLength: 10,
      freeDay: true,
      waterMinLiters: 3,
      waterMaxLiters: 5,
      active: true,
      days: [createEmptyDay(1)]
    };
  }

  function getNutritionPlanDraft() {
    if (!nutritionUi.editingPlanId) {
      return createDraftPlan();
    }
    const existing = state.nutritionPlans.find((plan) => plan.id === nutritionUi.editingPlanId);
    return existing ? JSON.parse(JSON.stringify(existing)) : createDraftPlan();
  }

  function setNutritionPlanDraft(plan) {
    nutritionUi.planDraft = plan;
  }

  function renderNutritionPlanEditor() {
    const plan = nutritionUi.planDraft || getNutritionPlanDraft();
    const daysMarkup = (plan.days || []).map((day, dayIndex) => `
      <div class="nutrition-day-card">
        <div class="section-title">
          <h4>${escapeHtml(day.name || `Día ${dayIndex + 1}`)}</h4>
          <button class="ghost small" type="button" data-plan-action="remove-day" data-day-index="${dayIndex}">Eliminar día</button>
        </div>
        <div class="row">
          <div>
            <label>Nombre del día</label>
            <input data-kind="day" data-field="name" data-day-index="${dayIndex}" value="${escapeHtml(day.name || '')}">
          </div>
          <div>
            <label>Carbohidratos</label>
            <input data-kind="day" data-field="carbohydrateLevel" data-day-index="${dayIndex}" value="${escapeHtml(day.carbohydrateLevel || '')}" placeholder="bajo, medio, libre">
          </div>
        </div>
        <div>
          <label>Descripción</label>
          <textarea data-kind="day" data-field="description" data-day-index="${dayIndex}">${escapeHtml(day.description || '')}</textarea>
        </div>
        <div class="row">
          <div>
            <label>Suplementos</label>
            <input data-kind="day" data-field="supplements" data-day-index="${dayIndex}" value="${escapeHtml(day.supplements || '')}">
          </div>
          <div>
            <label>Instrucciones</label>
            <input data-kind="day" data-field="instructions" data-day-index="${dayIndex}" value="${escapeHtml(day.instructions || '')}">
          </div>
        </div>
        <div class="nutrition-meals">
          ${(day.meals || []).map((meal, mealIndex) => `
            <div class="nutrition-meal-card">
              <div class="section-title">
                <h5>Comida ${mealIndex + 1}</h5>
                <button class="ghost small" type="button" data-plan-action="remove-meal" data-day-index="${dayIndex}" data-meal-index="${mealIndex}">Eliminar comida</button>
              </div>
              <div class="row">
                <div>
                  <label>Nombre</label>
                  <input data-kind="meal" data-field="mealName" data-day-index="${dayIndex}" data-meal-index="${mealIndex}" value="${escapeHtml(meal.mealName || '')}">
                </div>
                <div>
                  <label>Hora</label>
                  <input data-kind="meal" data-field="time" data-day-index="${dayIndex}" data-meal-index="${mealIndex}" value="${escapeHtml(meal.time || '')}">
                </div>
              </div>
              <div class="nutrition-blocks">
                ${(meal.blocks || []).map((block, blockIndex) => `
                  <div class="nutrition-block-card">
                    <div class="section-title">
                      <h6>Bloque ${blockIndex + 1}</h6>
                      <button class="ghost small" type="button" data-plan-action="remove-block" data-day-index="${dayIndex}" data-meal-index="${mealIndex}" data-block-index="${blockIndex}">Eliminar</button>
                    </div>
                    <div class="row">
                      <div>
                        <label>Tipo</label>
                        <input data-kind="block" data-field="type" data-day-index="${dayIndex}" data-meal-index="${mealIndex}" data-block-index="${blockIndex}" value="${escapeHtml(block.type || '')}" placeholder="Proteína">
                      </div>
                      <div>
                        <label>Cantidad</label>
                        <input data-kind="block" data-field="quantity" data-day-index="${dayIndex}" data-meal-index="${mealIndex}" data-block-index="${blockIndex}" value="${escapeHtml(block.quantity || '')}">
                      </div>
                    </div>
                    <div class="row">
                      <div>
                        <label>Unidad</label>
                        <input data-kind="block" data-field="unit" data-day-index="${dayIndex}" data-meal-index="${mealIndex}" data-block-index="${blockIndex}" value="${escapeHtml(block.unit || '')}">
                      </div>
                      <div>
                        <label>Alternativas</label>
                        <input data-kind="block" data-field="options" data-day-index="${dayIndex}" data-meal-index="${mealIndex}" data-block-index="${blockIndex}" value="${escapeHtml(block.options || '')}">
                      </div>
                    </div>
                  </div>`).join('')}
              </div>
              <button class="secondary small" type="button" data-plan-action="add-block" data-day-index="${dayIndex}" data-meal-index="${mealIndex}">Agregar bloque</button>
            </div>`).join('')}
        </div>
        <button class="secondary small" type="button" data-plan-action="add-meal" data-day-index="${dayIndex}">Agregar comida</button>
      </div>`).join('');

    return `
      <div class="nutrition-day-list">
        ${daysMarkup}
        <button class="secondary small" type="button" data-plan-action="add-day">Agregar día</button>
      </div>`;
  }

  function renderNutritionPlans() {
    const plansMarkup = state.nutritionPlans.map((plan) => `
      <div class="nutrition-plan-card">
        <div>
          <strong>${escapeHtml(plan.name)}</strong>
          <div class="meta">${escapeHtml(plan.description || 'Sin descripción')}</div>
          <div class="meta">Duración ${plan.cycleLength || 0} días · ${plan.days.length || 0} comidas · ${plan.freeDay ? 'Día libre' : 'Sin día libre'}</div>
        </div>
        <div class="inline-actions">
          <button class="ghost small" type="button" data-plan-action="edit" data-plan-id="${plan.id}">Editar</button>
          <button class="ghost small" type="button" data-plan-action="duplicate" data-plan-id="${plan.id}">Duplicar</button>
          <button class="${plan.active ? 'secondary' : 'primary'} small" type="button" data-plan-action="toggle-active" data-plan-id="${plan.id}">${plan.active ? 'Desactivar' : 'Activar'}</button>
        </div>
      </div>`).join('');

    els.nutritionPlans.innerHTML = `
      <div class="card nutrition-panel">
        <div class="section-title">
          <h3>Planes</h3>
          <button class="primary small" type="button" data-plan-action="create">Crear plan</button>
        </div>
        <div class="nutrition-list">${plansMarkup || '<div class="muted">Sin planes guardados.</div>'}</div>
        <form id="nutritionPlanForm" class="form-grid">
          <div class="row">
            <div>
              <label>Nombre del plan</label>
              <input id="planName" name="planName" value="${escapeHtml((nutritionUi.planDraft || getNutritionPlanDraft()).name || '')}">
            </div>
            <div>
              <label>Descripción</label>
              <input id="planDescription" name="planDescription" value="${escapeHtml((nutritionUi.planDraft || getNutritionPlanDraft()).description || '')}">
            </div>
          </div>
          <div class="row">
            <div>
              <label>Días</label>
              <input id="planCycleLength" name="planCycleLength" type="number" min="1" value="${Number((nutritionUi.planDraft || getNutritionPlanDraft()).cycleLength || 10)}">
            </div>
            <div>
              <label>Día libre</label>
              <select id="planFreeDay" name="planFreeDay">
                <option value="true" ${(nutritionUi.planDraft || getNutritionPlanDraft()).freeDay ? 'selected' : ''}>Sí</option>
                <option value="false" ${(nutritionUi.planDraft || getNutritionPlanDraft()).freeDay ? '' : 'selected'}>No</option>
              </select>
            </div>
          </div>
          <div class="row">
            <div>
              <label>Agua mínima (L)</label>
              <input id="planWaterMin" name="planWaterMin" type="text" inputmode="decimal" autocomplete="off" value="${showDecimal(Number((nutritionUi.planDraft || getNutritionPlanDraft()).waterMinLiters || 3))}">
            </div>
            <div>
              <label>Agua máxima (L)</label>
              <input id="planWaterMax" name="planWaterMax" type="text" inputmode="decimal" autocomplete="off" value="${showDecimal(Number((nutritionUi.planDraft || getNutritionPlanDraft()).waterMaxLiters || 5))}">
            </div>
          </div>
          <div>
            <label>Estado</label>
            <select id="planActive" name="planActive">
              <option value="true" ${((nutritionUi.planDraft || getNutritionPlanDraft()).active ?? true) ? 'selected' : ''}>Activo</option>
              <option value="false" ${((nutritionUi.planDraft || getNutritionPlanDraft()).active ?? true) ? '' : 'selected'}>Inactivo</option>
            </select>
          </div>
          <div id="nutritionPlanEditor">${renderNutritionPlanEditor()}</div>
          <button class="primary" type="submit">Guardar cambios</button>
        </form>
      </div>`;

    const planForm = document.getElementById('nutritionPlanForm');
    if (planForm) {
      planForm.addEventListener('submit', handleNutritionPlanSubmit);
    }
  }

  function renderNutritionAssignment() {
    const activeProfile = nutritionUi.selectedClientId ? getActiveNutritionProfile(nutritionUi.selectedClientId) : null;
    const clientOptions = state.clients.map((client) => `<option value="${client.id}" ${nutritionUi.selectedClientId === client.id ? 'selected' : ''}>${escapeHtml(client.name)}</option>`).join('');
    const selectedPlanId = activeProfile?.currentPlanId || '';
    els.nutritionAssignment.innerHTML = `
      <div class="card nutrition-panel">
        <div class="section-title">
          <h3>Asignación</h3>
        </div>
        <form id="nutritionProfileForm" class="form-grid">
          <div>
            <label>Alumno</label>
            <select id="nutritionClientSelect" name="clientId">${clientOptions}</select>
          </div>
          <div>
            <label>Objetivo</label>
            <input id="nutritionObjective" name="objective" value="${escapeHtml(activeProfile?.objective || '')}">
          </div>
          <div>
            <label>Tipo de alimentación</label>
            <select id="nutritionDietType" name="dietType">
              <option value="Tradicional" ${activeProfile?.dietType === 'Tradicional' ? 'selected' : ''}>Tradicional</option>
              <option value="Vegetariana" ${activeProfile?.dietType === 'Vegetariana' ? 'selected' : ''}>Vegetariana</option>
              <option value="Ovo-lacto vegetariana" ${activeProfile?.dietType === 'Ovo-lacto vegetariana' ? 'selected' : ''}>Ovo-lacto vegetariana</option>
              <option value="Pescetariana" ${activeProfile?.dietType === 'Pescetariana' ? 'selected' : ''}>Pescetariana</option>
              <option value="Personalizada" ${activeProfile?.dietType === 'Personalizada' ? 'selected' : ''}>Personalizada</option>
            </select>
          </div>
          <div>
            <label>Restricciones</label>
            <textarea id="nutritionRestrictions" name="restrictions">${escapeHtml(activeProfile?.restrictions || '')}</textarea>
          </div>
          <div class="row">
            <div>
              <label>Fecha de inicio</label>
              <input id="nutritionStartDate" name="cycleStartDate" type="date" value="${escapeHtml(activeProfile?.cycleStartDate || '')}">
            </div>
            <div>
              <label>Plan asignado</label>
              <select id="nutritionPlanSelect" name="currentPlanId">
                <option value="">Sin plan</option>
                ${state.nutritionPlans.map((plan) => `<option value="${plan.id}" ${selectedPlanId === plan.id ? 'selected' : ''}>${escapeHtml(plan.name)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div>
            <label>Notas</label>
            <textarea id="nutritionNotes" name="notes">${escapeHtml(activeProfile?.notes || '')}</textarea>
          </div>
          <button class="primary" type="submit">Guardar perfil nutricional</button>
        </form>
      </div>`;
    document.getElementById('nutritionProfileForm')?.addEventListener('submit', handleNutritionProfileSubmit);
  }

  function renderNutritionDaily() {
    const clientId = nutritionUi.selectedClientId || state.clients[0]?.id || '';
    const profile = getActiveNutritionProfile(clientId);
    const plan = getSelectedPlan(profile);
    const cycleDay = profile ? getCycleDay(profile, nutritionUi.dailyDate) : 1;
    const currentDay = plan?.days.find((day) => Number(day.dayNumber) === cycleDay) || plan?.days[0] || null;
    const mealOptions = currentDay?.meals?.map((meal, index) => `
      <label class="nutrition-check-item">
        <input type="checkbox" name="completedMeals" value="${meal.id}">
        <span>${escapeHtml(meal.mealName || `Comida ${index + 1}`)} · ${escapeHtml(meal.time || 'Sin hora')}</span>
      </label>`).join('') || '<div class="muted">Sin comidas asignadas para este día.</div>';

    els.nutritionDaily.innerHTML = `
      <div class="card nutrition-panel">
        <div class="section-title">
          <h3>Vista diaria</h3>
        </div>
        <form id="nutritionDailyForm" class="form-grid">
          <div class="row">
            <div>
              <label>Alumno</label>
              <select id="dailyClientSelect" name="clientId">${state.clients.map((client) => `<option value="${client.id}" ${client.id === clientId ? 'selected' : ''}>${escapeHtml(client.name)}</option>`).join('')}</select>
            </div>
            <div>
              <label>Fecha</label>
              <input id="dailyDateInput" name="date" type="date" value="${escapeHtml(nutritionUi.dailyDate)}">
            </div>
          </div>
          <div class="row">
            <div>
              <label>Día del ciclo</label>
              <input id="dailyCycleDay" value="${cycleDay}" readonly>
            </div>
            <div>
              <label>Plan</label>
              <input value="${escapeHtml(plan?.name || 'Sin plan')}" readonly>
            </div>
          </div>
          <div>
            <label>Comidas del día</label>
            <div class="nutrition-check-list">${mealOptions}</div>
          </div>
          <div class="row">
            <div>
              <label>Agua consumida (L)</label>
              <input id="dailyWater" name="waterLiters" type="text" inputmode="decimal" autocomplete="off" value="0">
            </div>
            <div>
              <label>Suplementos completados</label>
              <select id="dailySupplements" name="supplementsCompleted">
                <option value="true">Sí</option>
                <option value="false">No</option>
              </select>
            </div>
          </div>
          <div class="row">
            <div>
              <label>Energía 1-5</label>
              <input id="dailyEnergy" name="energy" type="number" min="1" max="5" value="3">
            </div>
            <div>
              <label>Hambre 1-5</label>
              <input id="dailyHunger" name="hunger" type="number" min="1" max="5" value="3">
            </div>
          </div>
          <div class="row">
            <div>
              <label>Digestión</label>
              <select id="dailyDigestion" name="digestion">
                <option value="Buena">Buena</option>
                <option value="Regular">Regular</option>
                <option value="Mala">Mala</option>
              </select>
            </div>
            <div>
              <label>Peso (kg, opcional)</label>
              <input id="dailyWeight" name="weight" type="text" inputmode="decimal" autocomplete="off">
            </div>
          </div>
          <div>
            <label>Observaciones</label>
            <textarea id="dailyNotes" name="notes"></textarea>
          </div>
          <button class="primary" type="submit">Guardar registro</button>
        </form>
      </div>`;
    document.getElementById('nutritionDailyForm')?.addEventListener('submit', handleNutritionDailySubmit);
  }

  function renderNutritionProgress() {
    const clientId = nutritionUi.selectedClientId || state.clients[0]?.id || '';
    const profile = getActiveNutritionProfile(clientId);
    const logs = state.nutritionLogs.filter((log) => log.clientId === clientId).slice(-7);
    const averageWater = logs.length ? logs.reduce((sum, log) => sum + Number(log.waterLiters || 0), 0) / logs.length : 0;
    const averageEnergy = logs.length ? logs.reduce((sum, log) => sum + Number(log.energy || 0), 0) / logs.length : 0;
    const averageHunger = logs.length ? logs.reduce((sum, log) => sum + Number(log.hunger || 0), 0) / logs.length : 0;
    const compliance = getNutritionCompliance(clientId, 7);
    const latestWeight = logs.filter((log) => log.weight !== '' && log.weight !== undefined && log.weight !== null).slice(-5);
    const daysWithout = profile ? Math.max(0, 7 - logs.length) : 0;

    els.nutritionProgress.innerHTML = `
      <div class="card nutrition-panel">
        <div class="section-title">
          <h3>Progreso</h3>
        </div>
        <div class="nutrition-metrics-grid">
          <div class="card metric-card">
            <small>Cumplimiento semanal</small>
            <strong>${compliance}%</strong>
            <div class="progress-bar"><span style="width:${Math.min(100, compliance)}%"></span></div>
          </div>
          <div class="card metric-card">
            <small>Agua promedio</small>
            <strong>${averageWater.toFixed(1)} L</strong>
          </div>
          <div class="card metric-card">
            <small>Energía promedio</small>
            <strong>${averageEnergy.toFixed(1)}/5</strong>
          </div>
          <div class="card metric-card">
            <small>Hambre promedio</small>
            <strong>${averageHunger.toFixed(1)}/5</strong>
          </div>
        </div>
        <div class="row">
          <div>
            <h4>Historial de peso</h4>
            <div class="nutrition-list">${latestWeight.length ? latestWeight.map((log) => `<div class="list-item"><div><strong>${escapeHtml(log.date)}</strong><div class="meta">Peso registrado</div></div><div>${log.weight} kg</div></div>`).join('') : '<div class="muted">Sin pesos registrados.</div>'}</div>
          </div>
          <div>
            <h4>Alertas</h4>
            <div class="nutrition-list">${getNutritionAlerts(clientId).length ? getNutritionAlerts(clientId).map((item) => `<div class="notice">${escapeHtml(item)}</div>`).join('') : '<div class="muted">Sin alertas para revisión.</div>'}</div>
          </div>
        </div>
        <div class="row">
          <div>
            <h4>Días sin registro</h4>
            <div class="notice">${daysWithout} días desde el último registro.</div>
          </div>
          <div>
            <h4>Registros recientes</h4>
            <div class="nutrition-list">${logs.length ? logs.map((log) => `<div class="list-item"><div><strong>${escapeHtml(log.date)}</strong><div class="meta">${log.completedMeals}/${log.totalMeals} comidas · ${log.waterLiters} L</div></div><button class="danger small" data-log-delete="${log.id}" type="button">Eliminar</button></div>`).join('') : '<div class="muted">Sin registros todavía.</div>'}</div>
          </div>
        </div>
      </div>`;
  }

  function renderNutritionSummary() {
    const activeProfiles = state.nutritionProfiles.filter((profile) => profile.active);
    const compliance = activeProfiles.length ? Math.round(activeProfiles.reduce((sum, profile) => sum + getNutritionCompliance(profile.clientId, 7), 0) / activeProfiles.length) : 0;
    const withoutRecent = activeProfiles.filter((profile) => {
      const logs = state.nutritionLogs.filter((log) => log.clientId === profile.clientId).slice(-3);
      return !logs.length;
    });
    const nextControls = activeProfiles.slice(0, 3).map((profile) => {
      const clientName = getClientName(profile.clientId);
      return `<div class="list-item"><div><strong>${escapeHtml(clientName)}</strong><div class="meta">Control sugerido en 3 días o al finalizar el ciclo.</div></div><div>${escapeHtml(profile.objective || 'Objetivo sin definir')}</div></div>`;
    }).join('');

    els.nutritionSummary.innerHTML = `
      <div class="card nutrition-panel">
        <div class="section-title">
          <h3>Resumen</h3>
        </div>
        <div class="nutrition-metrics-grid">
          <div class="card metric-card">
            <small>Alumnos con pauta activa</small>
            <strong>${activeProfiles.length}</strong>
          </div>
          <div class="card metric-card">
            <small>Cumplimiento promedio 7 días</small>
            <strong>${compliance}%</strong>
          </div>
          <div class="card metric-card">
            <small>Próximos controles</small>
            <strong>${activeProfiles.length}</strong>
          </div>
          <div class="card metric-card">
            <small>Sin registro reciente</small>
            <strong>${withoutRecent.length}</strong>
          </div>
        </div>
        <div class="row">
          <div>
            <h4>Alertas de revisión</h4>
            <div class="nutrition-list">${activeProfiles.length ? activeProfiles.map((profile) => {
              const alerts = getNutritionAlerts(profile.clientId);
              return alerts.length ? `<div class="notice"><strong>${escapeHtml(getClientName(profile.clientId))}</strong><div>${alerts.map((item) => `<div>${escapeHtml(item)}</div>`).join('')}</div></div>` : '';
            }).join('') : '<div class="muted">No hay alertas por revisar.</div>'}</div>
          </div>
          <div>
            <h4>Próximos controles</h4>
            <div class="nutrition-list">${nextControls || '<div class="muted">Sin próximos controles definidos.</div>'}</div>
          </div>
        </div>
      </div>`;
  }

  function renderNutrition() {
    renderNutritionSummary();
    renderNutritionPlans();
    renderNutritionAssignment();
    renderNutritionDaily();
    renderNutritionProgress();
  }

  function render() {
    renderDashboard();
    renderClients();
    renderTrainings();
    renderSettings();
    renderNutrition();
  }

  function handleMovementSubmit(event) {
    event.preventDefault();
    const payload = Object.fromEntries(new FormData(els.form));
    const selectedDate = payload.date || getTodayLocalDate();
    const result = financeApi.addMovement(state, {
      type: payload.type,
      amount: Number(payload.amount || 0),
      category: payload.category || 'Otro',
      date: selectedDate,
      description: payload.description || payload.category || 'Movimiento',
      segment: payload.segment || 'personal',
      accountId: payload.accountId || (state.accounts.find((account) => account.isMain)?.id || '')
    });

    if (!result.success) {
      els.formMessage.innerHTML = `<span class="bad">${result.errors.join(', ')}</span>`;
      return;
    }

    els.form.reset();
    const dateInput = document.getElementById('date');
    if (dateInput) {
      dateInput.value = selectedDate;
    }
    els.formMessage.innerHTML = '<span class="ok">Movimiento guardado correctamente. Revisa el resumen y el historial.</span>';
    persist();
  }

  function handleInitialCashSubmit(event) {
    event.preventDefault();
    state.profile.initial_cash = Number(els.initialCashInput.value || 0);
    persist();
  }

  function handleSettingsSubmit(event) {
    event.preventDefault();
    state.profile.minimum_reserve = Number(els.reserve.value || 0);
    state.profile.savings_goal = Number(els.savingsGoal.value || 0);
    state.settings.magic_budget = Number(els.magicBudget.value || 0);
    state.settings.ant_budget = Number(els.antBudget.value || 0);
    state.settings.coach_whatsapp_number = String(els.coachWhatsAppNumber.value || '').replace(/\D/g, '');
    persist();
  }

  async function handleRoutineSubmit(event) {
    event.preventDefault();
    ensureTrainingsV08State();
    const activeClients = getActiveTrainingClients();
    if (!activeClients.length) {
      els.routineMessage.textContent = 'Primero debes crear un cliente';
      return;
    }

    const payload = Object.fromEntries(new FormData(els.routineForm));
    const clientId = payload.clientId || payload.studentId || '';
    if (!clientId) {
      els.routineMessage.textContent = 'Selecciona un cliente activo.';
      return;
    }

    trainingUi.selectedClientId = clientId;

    let activeSession = findSessionById(payload.sessionId || trainingUi.activeSessionId);
    if (!activeSession || activeSession.clientId !== clientId) {
      const createResult = await createSessionForClient(clientId);
      if (!createResult.ok) {
        els.routineMessage.textContent = createResult.error || 'No se pudo crear la sesión.';
        return;
      }
      activeSession = createResult.session;
    }

    activeSession.date = payload.date || getTodayLocalDate();
    activeSession.title = String(payload.title || '').trim() || getDefaultSessionTitle(clientId);
    activeSession.status = payload.status || 'planned';
    activeSession.notes = String(payload.sessionNotes || '').trim();

    const exerciseName = String(payload.exerciseName || payload.exercise || '').trim();
    if (!exerciseName) {
      els.routineMessage.textContent = 'Escribe el ejercicio.';
      return;
    }

    const plannedSets = Math.max(1, Number(payload.plannedSets || payload.sets || 1));
    const plannedRepMin = Math.max(1, Number(payload.plannedRepMin || payload.reps || 1));
    const plannedRepMaxRaw = Number(payload.plannedRepMax || plannedRepMin);
    const plannedRepMax = plannedRepMaxRaw >= plannedRepMin ? plannedRepMaxRaw : plannedRepMin;
    const targetWeight = Math.max(0, readDecimal(payload.targetWeight || payload.weight, 0));
    const restSeconds = payload.restPreset === 'custom'
      ? Math.max(1, parseInt(String(payload.restSeconds || payload.rest || '90').replace(/\D/g, ''), 10) || 90)
      : Math.max(1, Number(payload.restPreset || 90));

    const requestedExerciseId = String(payload.exerciseId || trainingUi.editingExerciseId || '').trim();
    let exercise = requestedExerciseId
      ? getSessionExercises(activeSession).find((item) => item.id === requestedExerciseId)
      : null;
    if (!exercise) {
      exercise = getSessionExercises(activeSession).find((item) => String(item.exerciseName || '').trim().toLowerCase() === exerciseName.toLowerCase());
    }

    if (!exercise) {
      exercise = {
        id: dataApi.createId('tx-exercise'),
        exerciseName,
        order: getSessionExercises(activeSession).length + 1,
        plannedSets,
        plannedRepMin,
        plannedRepMax,
        targetWeight,
        restSeconds,
        coachNotes: String(payload.coachNotes || payload.techniqueNotes || '').trim(),
        sets: []
      };
      activeSession.exercises.push(exercise);
    } else {
      exercise.plannedSets = plannedSets;
      exercise.plannedRepMin = plannedRepMin;
      exercise.plannedRepMax = plannedRepMax;
      exercise.targetWeight = targetWeight;
      exercise.restSeconds = restSeconds;
      exercise.coachNotes = String(payload.coachNotes || payload.techniqueNotes || '').trim();
    }

    normalizeSessionExerciseOrder(activeSession);

    trainingUi.selectedClientId = clientId;
    trainingUi.selectedExercise = exerciseName;
    trainingUi.activeSessionId = activeSession.id;
    trainingUi.activeExerciseId = exercise.id;
    trainingUi.editingSetNumber = null;
    trainingUi.editingExerciseId = '';
    if (els.editingSetNumber) {
      els.editingSetNumber.value = '';
    }
    if (els.exerciseIdInput) {
      els.exerciseIdInput.value = '';
    }
    if (els.setWeightInput) {
      const previousSet = getExerciseSets(exercise)[getExerciseSets(exercise).length - 1] || null;
      els.setWeightInput.value = showDecimal(previousSet ? Number(previousSet.weight || 0) : targetWeight || 0);
    }
    if (els.setRepsInput) {
      els.setRepsInput.value = '';
    }
    if (els.historyClientId) {
      els.historyClientId.value = clientId;
    }
    if (els.historyExercise) {
      els.historyExercise.value = exerciseName;
    }

    if (isCloudSessionActive()) {
      const syncResult = await syncSessionToCloud(activeSession);
      if (!syncResult.ok) {
        els.routineMessage.textContent = syncResult.error || 'No se pudo sincronizar la sesión en Cloud.';
        return;
      }
      els.routineMessage.textContent = requestedExerciseId ? 'Ejercicio actualizado y sincronizado en Cloud.' : 'Ejercicio guardado y sincronizado en Cloud.';
      renderTrainings();
      return;
    }

    els.routineMessage.textContent = requestedExerciseId ? 'Ejercicio actualizado.' : 'Ejercicio guardado. Ahora registra serie por serie.';
    persist();
  }

  async function saveTrainingSetEntry() {
    ensureTrainingsV08State();
    const session = getCurrentTrainingSession();
    const exercise = getCurrentTrainingExercise();
    if (!session || !exercise) {
      if (els.routineMessage) {
        els.routineMessage.textContent = 'Primero prepara un ejercicio para la sesión.';
      }
      return;
    }

    if (session.status === 'planned') {
      session.status = 'in_progress';
    }

    const parsedWeight = decimalApi.parse(els.setWeightInput?.value ?? '');
    let weight = parsedWeight === null ? 0 : parsedWeight;
    let reps = Number(els.setRepsInput?.value || 0);
    const rirValue = String(els.setRirInput?.value || '').trim();
    const rir = rirValue ? Number(rirValue) : null;
    const completed = els.setCompletedInput ? els.setCompletedInput.checked : true;
    if (!Number.isFinite(weight) || weight < 0 || !Number.isFinite(reps) || reps < 0 || (rir !== null && (!Number.isFinite(rir) || rir < 0 || rir > 10))) {
      if (els.setRecordNotice) {
        els.setRecordNotice.textContent = 'Peso y repeticiones deben ser válidos.';
      }
      return;
    }

    const sets = getExerciseSets(exercise);
    const requestedSetNumber = Number(els.editingSetNumber?.value || trainingUi.editingSetNumber || 0);
    const nextSetNumber = requestedSetNumber || (sets.length + 1);
    // v0.9.64: peso o reps raros contra la última vez de este alumno en este ejercicio: se pregunta.
    if (setCheckApi && !isTimedExercise(exercise)) {
      const lastExecution = getLastValidExerciseExecution(session.clientId, exercise.exerciseName, { ignoreSessionId: session.id });
      const effectiveBefore = sets.filter((setEntry) => getSetType(setEntry) === 'S' && Number(setEntry.setNumber || 0) < nextSetNumber).length;
      const reference = setCheckApi.referenceFor(lastExecution?.snapshot?.sets || [], effectiveBefore + 1);
      for (const field of ['weight', 'reps']) {
        const problem = setCheckApi.check({ weight: parsedWeight === null ? null : weight, reps: els.setRepsInput?.value ? reps : null }, reference, { fields: [field] });
        if (!problem) {
          continue;
        }
        // eslint-disable-next-line no-await-in-loop
        if (await setCheckApi.ask(problem) === 'alt') {
          if (field === 'weight') {
            weight = problem.previous;
            if (els.setWeightInput) els.setWeightInput.value = showDecimal(weight);
          } else {
            reps = problem.previous;
            if (els.setRepsInput) els.setRepsInput.value = String(reps);
          }
        }
      }
    }
    const previousBestWeight = getBestWeightForExercise(session.clientId, exercise.exerciseName, { ignoreSessionId: session.id });
    const isPotentialPr = weight > previousBestWeight && weight > 0;

    const existingSet = sets.find((setEntry) => Number(setEntry.setNumber || 0) === Number(nextSetNumber));
    if (existingSet) {
      // Una serie del alumno que el entrenador corrige pasa a ser del entrenador.
      if (existingSet.loggedBy === 'student') {
        existingSet.loggedBy = 'coach';
      }
      existingSet.weight = weight;
      existingSet.reps = reps;
      existingSet.rir = rir;
      existingSet.completed = completed;
      existingSet.setType = getSetType(existingSet);
      existingSet.techniqueStatus = existingSet.techniqueStatus || 'pending';
      existingSet.coachValidated = Boolean(existingSet.coachValidated);
      existingSet.personalRecord = isPotentialPr;
    } else {
      sets.push({
        setNumber: nextSetNumber,
        weight,
        reps,
        rir,
        completed,
        setType: 'S',
        createdAt: new Date().toISOString(),
        techniqueStatus: 'pending',
        coachValidated: false,
        personalRecord: isPotentialPr
      });
    }

    sets.sort((a, b) => Number(a.setNumber || 0) - Number(b.setNumber || 0));
    trainingUi.editingSetNumber = null;
    if (els.editingSetNumber) {
      els.editingSetNumber.value = '';
    }
    if (els.setRepsInput) {
      els.setRepsInput.value = '';
    }
    if (els.setRirInput) {
      els.setRirInput.value = '';
    }
    if (els.setRecordNotice) {
      els.setRecordNotice.textContent = isPotentialPr ? '🏆 Posible nuevo récord' : 'Serie guardada.';
    }
    const plannedSets = Math.max(1, Number(exercise.plannedSets || 1));
    const doneSets = countExerciseSets(exercise);
    const exerciseCompleted = plannedSets > 0 && doneSets >= plannedSets;
    const completionFeedback = exerciseCompleted ? getExerciseCompletionFeedback(session.clientId, exercise, session.id) : null;
    if (exerciseCompleted && completionFeedback?.suggestion && els.setRecordNotice) {
      const comparisonText = completionFeedback.comparison?.status !== 'no_data'
        ? ` ${completionFeedback.comparison.headline}.`
        : '';
      els.setRecordNotice.textContent = `${completionFeedback.suggestion.badge}. ${completionFeedback.suggestion.message}${comparisonText}`;
    }
    if (isCloudSessionActive()) {
      const syncResult = await syncSessionToCloud(session);
      if (!syncResult.ok) {
        if (els.routineMessage) {
          els.routineMessage.textContent = syncResult.error || 'No se pudo sincronizar la serie en Cloud.';
        }
        return;
      }
      if (els.routineMessage) {
        els.routineMessage.textContent = 'Serie guardada y sincronizada en Cloud. Puedes iniciar descanso.';
      }
      renderTrainings();
      return;
    }

    if (els.routineMessage) {
      els.routineMessage.textContent = 'Serie guardada correctamente. Puedes iniciar descanso.';
    }
    persist();
  }

  async function updateSessionStatus(sessionId, nextStatus) {
    const session = findSessionById(sessionId);
    if (!session) {
      return;
    }
    session.status = nextStatus;
    if (isCloudSessionActive()) {
      const syncResult = await syncSessionToCloud(session);
      if (!syncResult.ok) {
        if (els.routineMessage) {
          els.routineMessage.textContent = syncResult.error || 'No se pudo actualizar el estado en Cloud.';
        }
        return;
      }
      renderTrainings();
      return;
    }
    persist();
  }

  async function removeExerciseFromActiveSession(exerciseId) {
    const session = getCurrentTrainingSession();
    if (!session) {
      return;
    }
    session.exercises = getSessionExercises(session).filter((exercise) => exercise.id !== exerciseId);
    normalizeSessionExerciseOrder(session);
    if (trainingUi.activeExerciseId === exerciseId) {
      trainingUi.activeExerciseId = getSessionExercises(session)[0]?.id || '';
    }
    trainingUi.editingExerciseId = '';
    if (els.exerciseIdInput) {
      els.exerciseIdInput.value = '';
    }

    if (isCloudSessionActive()) {
      const syncResult = await syncSessionToCloud(session);
      if (!syncResult.ok) {
        if (els.routineMessage) {
          els.routineMessage.textContent = syncResult.error || 'No se pudo eliminar el ejercicio en Cloud.';
        }
        return;
      }
      renderTrainings();
      return;
    }

    persist();
  }

  async function moveExerciseInSession(exerciseId, direction) {
    const session = getCurrentTrainingSession();
    if (!session) {
      return;
    }
    const exercises = getSessionExercises(session);
    const currentIndex = exercises.findIndex((exercise) => exercise.id === exerciseId);
    if (currentIndex < 0) {
      return;
    }
    const nextIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (nextIndex < 0 || nextIndex >= exercises.length) {
      return;
    }
    const [item] = exercises.splice(currentIndex, 1);
    exercises.splice(nextIndex, 0, item);
    normalizeSessionExerciseOrder(session);

    if (isCloudSessionActive()) {
      const syncResult = await syncSessionToCloud(session);
      if (!syncResult.ok) {
        if (els.routineMessage) {
          els.routineMessage.textContent = syncResult.error || 'No se pudo reordenar en Cloud.';
        }
        return;
      }
      renderTrainings();
      return;
    }

    persist();
  }

  function syncRestCustomField() {
    document.getElementById('restCustomField')?.classList.toggle('hidden', els.restPreset?.value !== 'custom');
  }

  function editExerciseFromActiveSession(exerciseId) {
    const session = getCurrentTrainingSession();
    if (!session) {
      return;
    }
    const exercise = getSessionExercises(session).find((item) => item.id === exerciseId);
    if (!exercise) {
      return;
    }
    trainingUi.activeExerciseId = exercise.id;
    trainingUi.editingExerciseId = exercise.id;
    if (els.exerciseIdInput) {
      els.exerciseIdInput.value = exercise.id;
    }
    if (els.exerciseInput) {
      els.exerciseInput.value = exercise.exerciseName || '';
    }
    if (els.plannedSetsInput) {
      els.plannedSetsInput.value = String(Number(exercise.plannedSets || 1));
    }
    if (els.plannedRepMinInput) {
      els.plannedRepMinInput.value = String(Number(exercise.plannedRepMin || 1));
    }
    if (els.plannedRepMaxInput) {
      els.plannedRepMaxInput.value = String(Number(exercise.plannedRepMax || 1));
    }
    if (els.targetWeightInput) {
      els.targetWeightInput.value = showDecimal(Number(exercise.targetWeight || 0));
    }
    if (els.techniqueNotesInput) {
      els.techniqueNotesInput.value = exercise.coachNotes || '';
    }
    if (els.restInput) {
      els.restInput.value = String(Number(exercise.restSeconds || 90));
    }
    if (els.restPreset) {
      const allowed = ['60', '90', '95', '120'];
      const restString = String(Number(exercise.restSeconds || 90));
      els.restPreset.value = allowed.includes(restString) ? restString : 'custom';
    }
    syncRestCustomField();
    const manualEditor = document.getElementById('manualExerciseEditor');
    if (manualEditor) {
      manualEditor.open = true;
    }
    if (els.routineMessage) {
      els.routineMessage.textContent = `Editando ejercicio: ${exercise.exerciseName}`;
    }
  }

  // ---------------------------------------------------------------------------
  // v0.9.42 · Ajustes → Zona de peligro → "Restaurar desde un respaldo".
  // Paso 1: elegir el archivo (se revisa que sea un respaldo completo; un archivo de programa
  // o sin alumnos queda bloqueado). Paso 2: escribir RESTAURAR. Al tocar "Restaurar" se
  // descarga antes un respaldo de lo actual con "Exportar respaldo" y después se restaura
  // con la misma restauración de siempre (cloud-sync.js), que reemplaza todo sin combinar.
  // ---------------------------------------------------------------------------
  const RESTORE_WORD = 'RESTAURAR';
  const restoreUi = { raw: '', name: '', ok: false };

  function setImportMessage(message, tone = 'neutral') {
    els.importMessage.textContent = message;
    els.importMessage.className = `notice${tone === 'neutral' ? '' : ` ${tone}`}`;
  }

  function resetRestoreUi() {
    restoreUi.raw = '';
    restoreUi.name = '';
    restoreUi.ok = false;
    els.fileInput.value = '';
    els.restoreSummary.hidden = true;
    els.restoreSummary.innerHTML = '';
    els.restoreBlocked.hidden = true;
    els.restoreConfirmInput.value = '';
    updateRestoreButton();
  }

  function updateRestoreButton() {
    els.restoreConfirmInput.disabled = !restoreUi.ok;
    els.restoreBtn.disabled = !(restoreUi.ok && els.restoreConfirmInput.value === RESTORE_WORD);
  }

  function showRestoreSummary(name, check) {
    const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
    els.restoreSummary.innerHTML = `
      <div class="st-summary-name">${escapeHtml(name)}</div>
      <div class="st-summary-counts">${check.readable
        ? `${plural(check.clients, 'alumno', 'alumnos')} · ${plural(check.programs, 'programa', 'programas')}`
        : 'No se pudo leer'}</div>
      ${check.ok ? '' : `<div class="st-muted">${escapeHtml(check.reason)}</div>`}`;
    els.restoreSummary.hidden = false;
    els.restoreBlocked.hidden = check.ok;
  }

  function handleImport(event) {
    const [file] = event.target.files || [];
    restoreUi.raw = '';
    restoreUi.ok = false;
    els.restoreConfirmInput.value = '';
    setImportMessage('');
    updateRestoreButton();
    if (!file) {
      els.restoreSummary.hidden = true;
      els.restoreBlocked.hidden = true;
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result || '');
      const check = window.VALHALLA.settingsCore.inspectBackup(raw);
      let readable = check.ok;
      if (readable) {
        try {
          dataApi.importState(raw);
        } catch (_) {
          readable = false;
        }
      }
      restoreUi.raw = raw;
      restoreUi.name = file.name;
      restoreUi.ok = readable;
      showRestoreSummary(file.name, readable ? check : { ...check, ok: false });
      updateRestoreButton();
    };
    reader.onerror = () => {
      showRestoreSummary(file.name, { ok: false, readable: false, clients: 0, programs: 0, reason: 'No se pudo leer el archivo.' });
      updateRestoreButton();
    };
    reader.readAsText(file);
  }

  async function handleRestoreClick() {
    if (!restoreUi.ok || els.restoreConfirmInput.value !== RESTORE_WORD) {
      updateRestoreButton();
      return;
    }
    let imported;
    try {
      imported = dataApi.importState(restoreUi.raw);
    } catch (_) {
      setImportMessage('No se pudo leer el archivo. No se cambió nada.', 'bad');
      return;
    }
    // Primero, el respaldo de lo que hay ahora (la exportación de siempre).
    try {
      exportData('antes-de-restaurar');
      recordLastExport();
    } catch (_) {
      setImportMessage('No se pudo descargar el respaldo previo. Por seguridad no se cambió nada.', 'bad');
      return;
    }
    els.restoreBtn.disabled = true;
    const restoredName = restoreUi.name;
    // Reemplaza el estado completo (nunca combina listas).
    const apply = () => {
      Object.keys(state).forEach((key) => {
        delete state[key];
      });
      Object.assign(state, imported);
      persist();
      setImportMessage(`Datos restaurados desde ${restoredName}. Se descargó antes un respaldo de lo que había.`, 'ok');
    };
    resetRestoreUi();
    try {
      if (window.VALHALLA.cloudSync?.restoreConfirmed) {
        await window.VALHALLA.cloudSync.restoreConfirmed(imported, apply);
      } else {
        apply();
      }
    } catch (_) {
      setImportMessage('No se pudo terminar la restauración. Revisa el estado de la nube en Cuenta.', 'bad');
    }
  }

  // ---------------------------------------------------------------------------
  // v0.9.42 · Ajustes → Respaldo: fecha del último respaldo exportado en este equipo
  // (localStorage aparte, ver settings-core.js). Nunca va al estado ni a la nube.
  // ---------------------------------------------------------------------------
  function safeLocalStorage() {
    try {
      return window.localStorage;
    } catch (_) {
      return null;
    }
  }

  function recordLastExport() {
    window.VALHALLA.settingsCore.writeLastExport(safeLocalStorage());
    renderLastExport();
  }

  function renderLastExport() {
    if (!els.lastExportAgo) {
      return;
    }
    const core = window.VALHALLA.settingsCore;
    const info = core.describeLastExport(core.readLastExport(safeLocalStorage()));
    els.lastExportAgo.textContent = info.agoText;
    els.lastExportDate.textContent = info.dateText;
    els.lastExportDate.hidden = !info.dateText;
    els.exportReminder.hidden = !info.needsReminder;
  }

  function handleExportClick() {
    els.exportMessage.textContent = '';
    els.exportMessage.className = 'notice';
    try {
      exportData();
      recordLastExport();
    } catch (_) {
      els.exportMessage.textContent = 'No se pudo descargar el respaldo. Inténtalo de nuevo.';
      els.exportMessage.className = 'notice bad';
    }
  }

  // Ajustes → Ingreso de alumnos nuevos: el WhatsApp se guarda al salir del campo o con "Guardar".
  function saveCoachWhatsApp() {
    const number = String(els.coachWhatsAppNumber.value || '').replace(/\D/g, '');
    els.coachWhatsAppNumber.value = number;
    if (number === String(state.settings.coach_whatsapp_number || '')) {
      return;
    }
    state.settings.coach_whatsapp_number = number;
    persist();
    if (els.onboardingQrMessage) {
      els.onboardingQrMessage.textContent = number ? 'WhatsApp guardado.' : 'WhatsApp borrado.';
    }
  }

  function toggleOnboardingQr() {
    const show = els.onboardingQrBox.hidden;
    els.onboardingQrBox.hidden = !show;
    els.toggleQrBtn.textContent = show ? 'Ocultar QR' : 'Mostrar QR';
    els.toggleQrBtn.setAttribute('aria-expanded', String(show));
  }

  // Respaldo completo del equipo (incluidas las finanzas). No depende de la nube.
  // `label` (opcional) va en el nombre: valhalla-respaldo-<label>-FECHA.json.
  function exportData(label = '') {
    const blob = new Blob([dataApi.exportState(state)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `valhalla-respaldo-${label ? `${label}-` : ''}${getTodayLocalDate()}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  function handleNutritionPlanSubmit(event) {
    event.preventDefault();
    const draft = nutritionUi.planDraft || getNutritionPlanDraft();
    const formData = new FormData(document.getElementById('nutritionPlanForm'));
    const payload = Object.fromEntries(formData.entries());
    const nextPlan = {
      ...draft,
      id: nutritionUi.editingPlanId || draft.id,
      name: payload.planName || 'Plan sin nombre',
      description: payload.planDescription || '',
      cycleLength: Number(payload.planCycleLength || 10),
      freeDay: payload.planFreeDay === 'true',
      waterMinLiters: readDecimal(payload.planWaterMin, 0) || 3,
      waterMaxLiters: readDecimal(payload.planWaterMax, 0) || 5,
      active: payload.planActive === 'true',
      days: (draft.days || []).map((day, index) => ({ ...day }))
    };
    if (nutritionUi.editingPlanId) {
      const index = state.nutritionPlans.findIndex((plan) => plan.id === nutritionUi.editingPlanId);
      if (index >= 0) {
        state.nutritionPlans[index] = nextPlan;
      }
    } else {
      state.nutritionPlans.push(nextPlan);
    }
    nutritionUi.editingPlanId = null;
    nutritionUi.planDraft = null;
    els.nutritionMessage.textContent = 'Plan guardado correctamente.';
    persist();
  }

  function handleNutritionProfileSubmit(event) {
    event.preventDefault();
    const payload = Object.fromEntries(new FormData(document.getElementById('nutritionProfileForm')));
    const existing = state.nutritionProfiles.find((item) => item.clientId === payload.clientId && item.active);
    const nextProfile = {
      id: existing?.id || dataApi.createId('profile'),
      clientId: payload.clientId,
      objective: payload.objective || '',
      dietType: payload.dietType || 'Tradicional',
      restrictions: payload.restrictions || '',
      notes: payload.notes || '',
      cycleStartDate: payload.cycleStartDate || '',
      currentPlanId: payload.currentPlanId || '',
      active: true,
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    if (existing) {
      Object.assign(existing, nextProfile);
    } else {
      state.nutritionProfiles.push(nextProfile);
    }
    nutritionUi.selectedClientId = payload.clientId;
    els.nutritionMessage.textContent = 'Perfil nutricional guardado.';
    persist();
  }

  function handleNutritionDailySubmit(event) {
    event.preventDefault();
    const payload = Object.fromEntries(new FormData(document.getElementById('nutritionDailyForm')));
    const profile = getActiveNutritionProfile(payload.clientId);
    const plan = getSelectedPlan(profile);
    const selectedMeals = Array.isArray(payload.completedMeals) ? payload.completedMeals : [payload.completedMeals].filter(Boolean);
    const log = {
      id: dataApi.createId('log'),
      clientId: payload.clientId,
      planId: profile?.currentPlanId || '',
      date: payload.date || getTodayLocalDate(),
      cycleDay: Number(payload.cycleDay || 1),
      completedMeals: selectedMeals.length,
      totalMeals: plan?.days?.find((day) => Number(day.dayNumber) === Number(payload.cycleDay || 1))?.meals?.length || 0,
      waterLiters: readDecimal(payload.waterLiters, 0),
      supplementsCompleted: payload.supplementsCompleted === 'true',
      energy: Number(payload.energy || 3),
      hunger: Number(payload.hunger || 3),
      digestion: payload.digestion || 'Regular',
      weight: readDecimal(payload.weight, '') || '',
      notes: payload.notes || '',
      createdAt: new Date().toISOString()
    };
    state.nutritionLogs.push(log);
    nutritionUi.selectedClientId = payload.clientId;
    nutritionUi.dailyDate = payload.date || nutritionUi.dailyDate;
    els.nutritionMessage.textContent = 'Registro diario guardado.';
    persist();
  }

  function updatePlanDraftFromInputs(event) {
    if (!event.target.dataset.kind) {
      return;
    }
    const plan = nutritionUi.planDraft || getNutritionPlanDraft();
    const dayIndex = Number(event.target.dataset.dayIndex || 0);
    const mealIndex = Number(event.target.dataset.mealIndex || 0);
    const blockIndex = Number(event.target.dataset.blockIndex || 0);
    const baseDay = plan.days[dayIndex] || createEmptyDay(dayIndex + 1);
    if (event.target.dataset.kind === 'day') {
      const field = event.target.dataset.field;
      baseDay[field] = event.target.value;
    } else if (event.target.dataset.kind === 'meal') {
      const field = event.target.dataset.field;
      const meal = baseDay.meals[mealIndex] || createEmptyMeal();
      meal[field] = event.target.value;
      baseDay.meals[mealIndex] = meal;
    } else if (event.target.dataset.kind === 'block') {
      const field = event.target.dataset.field;
      const meal = baseDay.meals[mealIndex] || createEmptyMeal();
      const block = meal.blocks[blockIndex] || { type: '', quantity: '', unit: '', options: '' };
      block[field] = event.target.value;
      meal.blocks[blockIndex] = block;
      baseDay.meals[mealIndex] = meal;
    }
    plan.days[dayIndex] = baseDay;
    nutritionUi.planDraft = plan;
  }

  function handlePlanEditorActions(event) {
    const button = event.target.closest('[data-plan-action]');
    if (!button) {
      return;
    }
    const action = button.getAttribute('data-plan-action');
    const plan = nutritionUi.planDraft || getNutritionPlanDraft();
    if (action === 'create') {
      nutritionUi.editingPlanId = null;
      nutritionUi.planDraft = createDraftPlan();
      renderNutritionPlans();
      return;
    }
    if (action === 'edit') {
      nutritionUi.editingPlanId = button.getAttribute('data-plan-id');
      nutritionUi.planDraft = getNutritionPlanDraft();
      renderNutritionPlans();
      return;
    }
    if (action === 'duplicate') {
      const selectedPlan = state.nutritionPlans.find((item) => item.id === button.getAttribute('data-plan-id'));
      if (selectedPlan) {
        const duplicate = JSON.parse(JSON.stringify(selectedPlan));
        duplicate.id = dataApi.createId('plan');
        duplicate.name = `${duplicate.name} copia`;
        duplicate.active = false;
        state.nutritionPlans.push(duplicate);
        nutritionUi.editingPlanId = null;
        nutritionUi.planDraft = duplicate;
        els.nutritionMessage.textContent = 'Plan duplicado.';
        persist();
      }
      return;
    }
    if (action === 'toggle-active') {
      const selectedPlan = state.nutritionPlans.find((item) => item.id === button.getAttribute('data-plan-id'));
      if (selectedPlan) {
        selectedPlan.active = !selectedPlan.active;
        els.nutritionMessage.textContent = selectedPlan.active ? 'Plan activado.' : 'Plan desactivado.';
        persist();
      }
      return;
    }
    if (action === 'add-day') {
      plan.days.push(createEmptyDay(plan.days.length + 1));
      nutritionUi.planDraft = plan;
      renderNutritionPlans();
      return;
    }
    if (action === 'remove-day') {
      const dayIndex = Number(button.getAttribute('data-day-index') || 0);
      plan.days.splice(dayIndex, 1);
      nutritionUi.planDraft = plan;
      renderNutritionPlans();
      return;
    }
    if (action === 'add-meal') {
      const dayIndex = Number(button.getAttribute('data-day-index') || 0);
      const day = plan.days[dayIndex] || createEmptyDay(dayIndex + 1);
      day.meals.push(createEmptyMeal());
      plan.days[dayIndex] = day;
      nutritionUi.planDraft = plan;
      renderNutritionPlans();
      return;
    }
    if (action === 'remove-meal') {
      const dayIndex = Number(button.getAttribute('data-day-index') || 0);
      const mealIndex = Number(button.getAttribute('data-meal-index') || 0);
      const day = plan.days[dayIndex] || createEmptyDay(dayIndex + 1);
      day.meals.splice(mealIndex, 1);
      plan.days[dayIndex] = day;
      nutritionUi.planDraft = plan;
      renderNutritionPlans();
      return;
    }
    if (action === 'add-block') {
      const dayIndex = Number(button.getAttribute('data-day-index') || 0);
      const mealIndex = Number(button.getAttribute('data-meal-index') || 0);
      const day = plan.days[dayIndex] || createEmptyDay(dayIndex + 1);
      const meal = day.meals[mealIndex] || createEmptyMeal();
      meal.blocks.push({ type: '', quantity: '', unit: '', options: '' });
      day.meals[mealIndex] = meal;
      plan.days[dayIndex] = day;
      nutritionUi.planDraft = plan;
      renderNutritionPlans();
      return;
    }
    if (action === 'remove-block') {
      const dayIndex = Number(button.getAttribute('data-day-index') || 0);
      const mealIndex = Number(button.getAttribute('data-meal-index') || 0);
      const blockIndex = Number(button.getAttribute('data-block-index') || 0);
      const day = plan.days[dayIndex] || createEmptyDay(dayIndex + 1);
      const meal = day.meals[mealIndex] || createEmptyMeal();
      meal.blocks.splice(blockIndex, 1);
      day.meals[mealIndex] = meal;
      plan.days[dayIndex] = day;
      nutritionUi.planDraft = plan;
      renderNutritionPlans();
      return;
    }
  }

  function handleClick(event) {
    const target = event.target;
    const navButton = target.closest('[data-nav]');
    if (navButton) {
      // "Alumnos" en la barra siempre lleva a la lista.
      if (navButton.getAttribute('data-nav') === 'clients' && (clientUi.detailId || cardsUi.view)) {
        cardsUi.view = '';
        closeClientFicha();
        window.scrollTo(0, 0);
      }
      show(navButton.getAttribute('data-nav'));
      if (navButton.hasAttribute('data-nav-view')) {
        trainingUi.readOnlyProgressId = '';
        setTrainingView(navButton.getAttribute('data-nav-view'));
        window.scrollTo(0, 0);
      }
      return;
    }

    // v0.9.61 · Hoy: "Mi semana".
    const weekCell = target.closest('[data-week-cell]');
    if (weekCell && target.closest('[data-week-grid]')) {
      const key = weekCell.getAttribute('data-week-cell');
      weekUi.cell = weekUi.cell !== key ? key : '';
      renderTodayWeek();
      return;
    }
    const weekAction = target.closest('[data-week-action]');
    if (weekAction) {
      applyWeekAction(weekAction.getAttribute('data-week-action'));
      return;
    }
    if (target.closest('[data-week-nohour]')) {
      weekUi.noHourOpen = !weekUi.noHourOpen;
      renderTodayWeek();
      return;
    }
    const weekClient = target.closest('[data-week-client]');
    if (weekClient) {
      show('clients');
      openClientFicha(weekClient.getAttribute('data-week-client'));
      return;
    }
    if (target.closest('[data-week-share]')) {
      openWeekShare();
      return;
    }
    if (target.closest('[data-week-share-send]')) {
      sendWeekShare();
      return;
    }
    if (target.closest('[data-week-share-close]') || target.matches('[data-week-share-sheet]')) {
      closeWeekShare();
      renderTodayWeek();
      return;
    }

    // v0.9.56 · Hoy: ✓ Vino / ✗ No vino, "+ Agregar alumno a esta clase" y × (quitar el cambio de hoy).
    const todayMarkButton = target.closest('[data-today-mark]');
    if (todayMarkButton) {
      toggleTodayMark(todayMarkButton.getAttribute('data-today-slot'), todayMarkButton.getAttribute('data-client-id'), todayMarkButton.getAttribute('data-today-mark'));
      return;
    }
    const todayAddButton = target.closest('[data-today-add]');
    if (todayAddButton) {
      todayAddOpen.add(todayAddButton.getAttribute('data-today-add'));
      renderTrainingAgenda();
      document.querySelector('[data-today-add-select]')?.focus();
      return;
    }
    const todayAddConfirm = target.closest('[data-today-add-confirm]');
    if (todayAddConfirm) {
      const select = todayAddConfirm.closest('[data-today-add-panel]')?.querySelector('[data-today-add-select]');
      addStudentToTodayClass(todayAddConfirm.getAttribute('data-today-add-confirm'), select?.value || '');
      return;
    }
    const todayAddCancel = target.closest('[data-today-add-cancel]');
    if (todayAddCancel) {
      todayAddOpen.delete(todayAddCancel.getAttribute('data-today-add-cancel'));
      renderTrainingAgenda();
      return;
    }
    const todayUnmove = target.closest('[data-today-unmove]');
    if (todayUnmove) {
      setClientClassMove(todayUnmove.getAttribute('data-today-unmove'), todayUnmove.getAttribute('data-today-date'), null);
      return;
    }

    // Hoy: "Asistencia" despliega en la tarjeta los mismos controles de la agenda.
    const todayAttendanceButton = target.closest('[data-today-attendance]');
    if (todayAttendanceButton) {
      const key = todayAttendanceButton.getAttribute('data-today-attendance');
      if (todayAttendanceOpen.has(key)) {
        todayAttendanceOpen.delete(key);
      } else {
        todayAttendanceOpen.add(key);
      }
      renderTrainingAgenda();
      return;
    }

    // Progreso (v0.9.39): volver a la ficha, elegir ejercicio, ver todas y abrir una sesión.
    const progressBack = target.closest('[data-progress-back]');
    if (progressBack) {
      closeClientProgress(progressBack.getAttribute('data-progress-back'));
      return;
    }
    const progressExercise = target.closest('[data-progress-exercise]');
    if (progressExercise) {
      progressUi.exercise = progressExercise.getAttribute('data-progress-exercise') || '';
      renderProgressScreen(progressUi.clientId);
      return;
    }
    if (target.closest('[data-progress-all]')) {
      progressUi.showAll = true;
      renderProgressScreen(progressUi.clientId);
      return;
    }
    const progressSession = target.closest('.pg-session[data-training-open-session]');
    if (progressSession) {
      // v0.9.67: Progreso de un alumno inactivo es solo lectura (no abre el editor de la sesión).
      if (trainingUi.readOnlyProgressId) {
        return;
      }
      openTrainingSession(progressSession.getAttribute('data-training-open-session'), true);
      return;
    }
    if (target.closest('[data-progress-return]')) {
      trainingUi.returnToProgress = false;
      setTrainingView('progress');
      renderTrainings();
      window.scrollTo(0, 0);
      return;
    }

    // v0.9.47: Tarjeta del mes.
    if (target.closest('[data-cards-open]')) {
      openMonthlyCards();
      return;
    }
    const cardFromFicha = target.closest('[data-client-card-month]');
    if (cardFromFicha) {
      openMonthlyCard(cardFromFicha.getAttribute('data-client-card-month'), 'ficha');
      return;
    }
    if (target.closest('[data-cards-back]')) {
      closeMonthlyCards();
      return;
    }
    const cardsMonthButton = target.closest('[data-cards-month]');
    if (cardsMonthButton) {
      cardsUi.month = cardsMonthButton.getAttribute('data-cards-month');
      cardsUi.notice = '';
      renderClients();
      return;
    }
    const cardOpenButton = target.closest('[data-card-open]');
    if (cardOpenButton) {
      openMonthlyCard(cardOpenButton.getAttribute('data-card-open'), 'list');
      return;
    }
    const cardDownloadButton = target.closest('[data-card-download]');
    if (cardDownloadButton) {
      downloadMonthlyCard(cardDownloadButton.getAttribute('data-card-download'));
      return;
    }
    const cardSendButton = target.closest('[data-card-send]');
    if (cardSendButton) {
      sendMonthlyCard(cardSendButton.getAttribute('data-card-send'));
      return;
    }
    const cardMarkButton = target.closest('[data-card-mark], [data-card-unmark]');
    if (cardMarkButton) {
      const markId = cardMarkButton.getAttribute('data-card-mark');
      setMonthlyCardSent(markId || cardMarkButton.getAttribute('data-card-unmark'), Boolean(markId));
      return;
    }

    const clientProgressButton = target.closest('[data-client-progress]');
    if (clientProgressButton) {
      openClientProgress(clientProgressButton.getAttribute('data-client-progress'));
      return;
    }

    const clientFilterButton = target.closest('[data-client-filter]');
    if (clientFilterButton) {
      clientUi.filter = clientFilterButton.getAttribute('data-client-filter') || 'all';
      renderClients();
      return;
    }

    // Ficha del alumno: "◀ Alumnos" y los plegables (Programa actual, Ficha deportiva,
    // Datos y pagos, Editar). El botón "Cerrar ficha deportiva" del panel también la pliega.
    // v0.9.56 · Ficha: "Marcar asistencia", "Cambiar de clase" y "Mensaje del coach".
    // v0.9.67 · Menú "⋯" (Pausar/Reanudar, Desactivar, Quitar acceso), "Reactivar" y "✎ Mensaje del coach".
    const fichaMenuToggle = target.closest('[data-ficha-menu-toggle]');
    if (fichaMenuToggle) {
      const clientId = fichaMenuToggle.getAttribute('data-ficha-menu-toggle');
      clientUi.menuId = clientUi.menuId === clientId ? '' : clientId;
      renderClients();
      return;
    }
    if (target.closest('[data-ficha-menu]')) {
      // Elegir una opción cierra el menú. "Quitar acceso" lo atiende invites.js (su propio aviso).
      clientUi.menuId = '';
      if (target.closest('[data-invite-unlink]')) {
        return;
      }
    }
    const fichaDeactivate = target.closest('[data-ficha-deactivate]');
    if (fichaDeactivate) {
      const clientId = fichaDeactivate.getAttribute('data-ficha-deactivate');
      const client = getClientById(clientId);
      if (client && window.confirm(`¿Desactivar a ${getClientDisplayName(client)}? Queda Inactivo: sale de Hoy, Mi semana y Modo Grupo. Su historial se conserva y puedes reactivarlo.`)) {
        clientUi.sheet = null;
        clientUi.coachMsgOpenId = '';
        updateClientLocal(clientId, () => ({ client_status: 'inactive' }));
        fichaToast(`${getGroupShortName(clientId)}: quedó Inactivo.`);
      }
      renderClients();
      return;
    }
    // v0.9.69 · Propuestas del alumno.
    const proposalApprove = target.closest('[data-proposal-approve]');
    if (proposalApprove) {
      approveStudentProposal(proposalApprove.getAttribute('data-client-id'), proposalApprove.getAttribute('data-proposal-approve'));
      return;
    }
    const proposalReject = target.closest('[data-proposal-reject]');
    if (proposalReject) {
      rejectStudentProposal(proposalReject.getAttribute('data-client-id'), proposalReject.getAttribute('data-proposal-reject'));
      return;
    }
    const fichaReactivate = target.closest('[data-ficha-reactivate]');
    if (fichaReactivate) {
      const clientId = fichaReactivate.getAttribute('data-ficha-reactivate');
      if (getClientById(clientId)) {
        updateClientLocal(clientId, () => ({ client_status: 'active', active: true }));
        fichaToast(`${getGroupShortName(clientId)}: activo otra vez.`);
        renderClients();
      }
      return;
    }
    const coachMsgToggle = target.closest('[data-coach-msg-toggle]');
    if (coachMsgToggle) {
      const clientId = coachMsgToggle.getAttribute('data-coach-msg-toggle');
      clientUi.coachMsgOpenId = clientUi.coachMsgOpenId === clientId ? '' : clientId;
      renderClients();
      if (clientUi.coachMsgOpenId) {
        document.querySelector(`[data-coach-msg-form="${clientId}"] textarea`)?.focus?.({ preventScroll: true });
      }
      return;
    }
    const fichaSheetButton = target.closest('[data-ficha-sheet]');
    if (fichaSheetButton) {
      const type = fichaSheetButton.getAttribute('data-ficha-sheet');
      const clientId = fichaSheetButton.getAttribute('data-client-id');
      clientUi.sheet = clientUi.sheet?.clientId === clientId && clientUi.sheet.type === type ? null : { type, clientId };
      renderClients();
      document.querySelector('[data-ficha-sheet-form], [data-ficha-calendar]')?.scrollIntoView?.({ block: 'nearest' });
      return;
    }
    if (target.closest('[data-ficha-sheet-close]')) {
      closeClientSheet();
      return;
    }
    // v0.9.65 · Calendario de asistencia: toque en un día, cambio de mes y "Vino a otra clase…".
    const fichaCalDay = target.closest('[data-ficha-cal-day]');
    if (fichaCalDay && attendanceCalendarApi) {
      const clientId = fichaCalDay.getAttribute('data-client-id');
      const date = fichaCalDay.getAttribute('data-ficha-cal-day');
      const client = getClientById(clientId);
      const today = getTodayLocalDate();
      if (!client || !attendanceApi.isDate(date) || date > today) {
        return;
      }
      const withSets = getClientClassDates(client, today).sessions.some((session) => session.date === date);
      const next = attendanceCalendarApi.nextStatus(attendanceCalendarApi.dayStatus(attendanceApi.entryFor(client, date), withSets), withSets);
      if (next === null) {
        fichaToast(`${formatFichaDate(date)}: tiene series anotadas, ya cuenta como Vino.`);
        return;
      }
      markClientAttendance(clientId, date, next, {
        time: getClientSlotOn(clientId, date)?.time || '',
        reason: next === 'no_show' ? 'No vino (ficha)' : ''
      });
      renderClients();
      document.querySelector(`[data-ficha-cal-day="${date}"]`)?.focus?.({ preventScroll: true });
      return;
    }
    const fichaCalMonth = target.closest('[data-ficha-cal-month]');
    if (fichaCalMonth && attendanceCalendarApi && clientUi.sheet) {
      const month = fichaCalMonth.getAttribute('data-ficha-cal-month');
      if (attendanceCalendarApi.isMonth(month)) {
        clientUi.sheet = { ...clientUi.sheet, month: attendanceCalendarApi.clampMonth(month, getTodayLocalDate()) };
        renderClients();
      }
      return;
    }
    if (target.closest('[data-ficha-att-form]') && clientUi.sheet) {
      clientUi.sheet = { type: 'attendance', clientId: clientUi.sheet.clientId, form: true, status: 'other' };
      renderClients();
      document.querySelector('[data-ficha-sheet-form]')?.scrollIntoView?.({ block: 'nearest' });
      return;
    }
    // v0.9.66 · "Reanudar": la pausa termina hoy (vuelve a Hoy, Mi semana y Modo Grupo desde ya).
    const fichaResume = target.closest('[data-ficha-resume]');
    if (fichaResume && pauseApi) {
      const clientId = fichaResume.getAttribute('data-ficha-resume');
      const client = getClientById(clientId);
      if (client) {
        updateClientLocal(clientId, (current) => ({ pauses: pauseApi.withResume(current, getTodayLocalDate()) }));
        fichaToast(`${getGroupShortName(clientId)}: volvió de la pausa.`);
        renderClients();
      }
      return;
    }
    const fichaAttClear = target.closest('[data-ficha-att-clear]');
    if (fichaAttClear) {
      const clientId = fichaAttClear.getAttribute('data-client-id');
      const date = fichaAttClear.getAttribute('data-ficha-att-clear');
      markClientAttendance(clientId, date, '');
      clientUi.sheet = null;
      fichaToast(`${getGroupShortName(clientId)}: sin marca el ${formatFichaDate(date)}.`);
      renderClients();
      return;
    }
    const fichaMoveRemove = target.closest('[data-ficha-move-remove]');
    if (fichaMoveRemove) {
      setClientClassMove(fichaMoveRemove.getAttribute('data-client-id'), fichaMoveRemove.getAttribute('data-ficha-move-remove'), null);
      renderClients();
      return;
    }
    const coachMsgClear = target.closest('[data-coach-msg-clear]');
    if (coachMsgClear) {
      saveCoachMessage(coachMsgClear.closest('[data-coach-msg-form]')?.getAttribute('data-coach-msg-form'), '');
      return;
    }

    const clientPayButton = target.closest('[data-client-pay]');
    if (clientPayButton) {
      event.preventDefault();
      toggleClientPayment(clientPayButton.getAttribute('data-client-pay'), clientPayButton.getAttribute('data-pay-to'));
      return;
    }
    if (target.closest('[data-client-back]')) {
      closeClientFicha();
      window.scrollTo(0, 0);
      return;
    }
    const fichaToggle = target.closest('#clientDetailView [data-client-fold], #clientDetailView [data-client-sports], #clientDetailView [data-client-edit]');
    if (fichaToggle) {
      event.preventDefault();
      toggleClientFichaFold(fichaToggle);
      return;
    }

    const clientViewButton = target.closest('[data-client-view]');
    if (clientViewButton) {
      openClientFicha(clientViewButton.getAttribute('data-client-view'));
      return;
    }

    const clientSportsId = target.getAttribute('data-client-sports');
    if (clientSportsId) {
      openClientFicha(clientSportsId, 'sports');
      return;
    }

    const clientEditId = target.getAttribute('data-client-edit');
    if (clientEditId) {
      editClientById(clientEditId);
      return;
    }

    const clientWhatsAppId = target.closest('[data-client-whatsapp]')?.getAttribute('data-client-whatsapp');
    if (clientWhatsAppId) {
      const client = (clientUi.records || []).find((item) => item.id === clientWhatsAppId);
      if (client) {
        openClientWhatsApp(client);
      }
      return;
    }

    const clientStudentViewId = target.getAttribute('data-client-student-view');
    if (clientStudentViewId) {
      openStudentPreview(clientStudentViewId);
      return;
    }

    const sportsOpen = target.getAttribute('data-sports-open');
    const sportsCancel = target.getAttribute('data-sports-cancel');
    if (sportsOpen || sportsCancel) {
      const panel = target.closest('[data-client-panel-type="sports"]');
      const form = panel?.querySelector(`[data-sports-form="${sportsOpen || sportsCancel}"]`);
      if (form) {
        if (sportsCancel) {
          form.reset();
        }
        form.classList.toggle('hidden', Boolean(sportsCancel));
        panel.querySelectorAll(`[data-sports-open="${sportsOpen || sportsCancel}"]`).forEach((button) => button.classList.toggle('hidden', Boolean(sportsOpen)));
        if (sportsOpen) {
          form.querySelector('input:not([type="hidden"]), select, textarea')?.focus();
        }
      }
      return;
    }

    const deleteConsiderationId = target.getAttribute('data-sports-consideration-delete');
    if (deleteConsiderationId) {
      deleteSportsConsiderationById(deleteConsiderationId).catch((error) => {
        setClientNotice(error?.message || 'No se pudo eliminar la consideración.', 'bad');
      });
      return;
    }

    const deleteMovementStatusId = target.getAttribute('data-movement-status-delete');
    if (deleteMovementStatusId) {
      deleteMovementStatusById(deleteMovementStatusId).catch((error) => {
        setClientNotice(error?.message || 'No se pudo eliminar el estado de movimiento.', 'bad');
      });
      return;
    }

    if (target === els.importWhatsAppBtn) {
      els.whatsAppImportPanel.classList.remove('hidden');
      els.whatsAppImportMessage.textContent = '';
      els.whatsAppImportText.focus();
      return;
    }

    if (target === els.parseWhatsAppImportBtn) {
      parseWhatsAppImport();
      return;
    }

    if (target === els.cancelWhatsAppImportBtn) {
      els.whatsAppImportPanel.classList.add('hidden');
      els.whatsAppImportMessage.textContent = '';
      return;
    }

    if (target === els.clientNewBtn) {
      toggleClientForm(true, null);
      renderClients();
      return;
    }

    if (target === els.clientCancelBtn) {
      clientUi.formOpen = false;
      clientUi.editingId = null;
      clearClientForm();
      if (els.clientFormPanel) {
        els.clientFormPanel.classList.add('hidden');
      }
      setClientNotice('Formulario cerrado.', 'neutral');
      renderClients();
      return;
    }

    if (target === els.createSessionBtn) {
      const clientId = trainingUi.selectedClientId || els.studentId?.value || '';
      if (!clientId) {
        if (els.routineMessage) {
          els.routineMessage.textContent = 'Selecciona un cliente activo para crear sesión.';
        }
        return;
      }

      const createMode = els.sessionCreateMode?.value || 'scratch';
      const selectedTemplateId = els.sessionTemplateId?.value || '';
      if (createMode === 'template' && !selectedTemplateId) {
        if (els.routineMessage) {
          els.routineMessage.textContent = 'Selecciona una plantilla para crear la sesión.';
        }
        return;
      }
      const sessionOptions = createMode === 'template'
        ? { templateId: selectedTemplateId }
        : {};

      createSessionForClient(clientId, sessionOptions).then((result) => {
        if (!result.ok && els.routineMessage) {
          els.routineMessage.textContent = result.error || 'No se pudo crear la sesión.';
          return;
        }
        if (els.routineMessage) {
          els.routineMessage.textContent = createMode === 'template'
            ? 'Sesión creada desde plantilla. Ahora ejecuta o ajusta ejercicios.'
            : 'Sesión creada. Ahora agrega ejercicios.';
        }
        renderTrainings();
      }).catch((error) => {
        if (els.routineMessage) {
          els.routineMessage.textContent = error?.message || 'No se pudo crear la sesión.';
        }
      });
      return;
    }

    if (target === els.duplicateSessionBtn) {
      duplicateSessionForSelectedClient().catch((error) => {
        if (els.routineMessage) {
          els.routineMessage.textContent = error?.message || 'No se pudo duplicar la sesión.';
        }
      });
      return;
    }

    if (target === els.saveAsTemplateBtn) {
      saveCurrentSessionAsTemplate().catch((error) => {
        if (els.routineMessage) {
          els.routineMessage.textContent = error?.message || 'No se pudo guardar la sesión como plantilla.';
        }
      });
      return;
    }

    const trainingViewButton = target.closest('[data-training-view]');
    const agendaAttendanceButton = target.closest('[data-agenda-attend]');
    if (agendaAttendanceButton && !agendaAttendanceButton.disabled) {
      markAgendaAttendance(
        agendaAttendanceButton.getAttribute('data-agenda-attend'),
        agendaAttendanceButton.getAttribute('data-client-id')
      );
      return;
    }

    const agendaGroupButton = target.closest('[data-agenda-group]');
    if (agendaGroupButton) {
      openAgendaSlotInGroupMode(agendaGroupButton.getAttribute('data-agenda-group'));
      return;
    }

    const agendaRescheduleButton = target.closest('[data-agenda-reschedule]');
    if (agendaRescheduleButton) {
      const form = agendaRescheduleButton.closest('.training-agenda-student')?.querySelector('[data-agenda-reschedule-form]');
      form?.classList.remove('hidden');
      form?.querySelector('[name="noticeDays"]')?.focus();
      return;
    }

    const agendaRescheduleCloseButton = target.closest('[data-agenda-reschedule-close]');
    if (agendaRescheduleCloseButton) {
      agendaRescheduleCloseButton.closest('[data-agenda-reschedule-form]')?.classList.add('hidden');
      return;
    }

    const agendaNoShowButton = target.closest('[data-agenda-no-show]');
    if (agendaNoShowButton) {
      recordAgendaStatus(
        agendaNoShowButton.getAttribute('data-agenda-no-show'),
        agendaNoShowButton.getAttribute('data-client-id'),
        'no_show'
      );
      return;
    }

    if (handleGroupClick(target)) {
      return;
    }

    const groupDecisionButton = target.closest('[data-group-decision]');
    if (groupDecisionButton) {
      selectGroupDecision(
        groupDecisionButton.getAttribute('data-client-id'),
        groupDecisionButton.getAttribute('data-plan-exercise-id'),
        groupDecisionButton.getAttribute('data-group-decision')
      );
      return;
    }

    const groupRepeatButton = target.closest('[data-group-repeat-last]');
    if (groupRepeatButton) {
      repeatLastGroupPerformance(groupRepeatButton.getAttribute('data-client-id'), groupRepeatButton.getAttribute('data-plan-exercise-id'));
      return;
    }

    const groupSetButton = target.closest('[data-group-set-add], [data-group-set-remove]');
    if (groupSetButton) {
      adjustGroupSetCount(
        groupSetButton.getAttribute('data-client-id'),
        groupSetButton.getAttribute('data-plan-exercise-id'),
        groupSetButton.hasAttribute('data-group-set-add') ? 1 : -1
      );
      return;
    }

    const groupConfirmButton = target.closest('[data-group-confirm]');
    if (groupConfirmButton) {
      // v0.9.64: peso o reps raros: se pregunta antes de confirmar.
      const confirmClientId = groupConfirmButton.getAttribute('data-group-confirm');
      const confirmExerciseId = groupConfirmButton.getAttribute('data-plan-exercise-id');
      reviewGroupDraftValues(confirmClientId, confirmExerciseId).then(() => confirmGroupExercise(confirmClientId, confirmExerciseId));
      return;
    }

    if (trainingViewButton) {
      trainingUi.readOnlyProgressId = '';
      setTrainingView(trainingViewButton.getAttribute('data-training-view') || 'today');
      return;
    }

    if (target === els.newTemplateBtn) {
      resetTemplateDraft();
      setTemplateMessage('Nueva plantilla lista para editar.', 'neutral');
      renderTemplateList();
      return;
    }

    // Tocar la ficha muestra u oculta su detalle (no cambia ningún dato).
    const libraryToggle = target.closest('[data-library-exercise-toggle]');
    if (libraryToggle) {
      const exerciseId = libraryToggle.getAttribute('data-library-exercise-toggle');
      const open = !libraryExpandedIds.has(exerciseId);
      if (open) {
        libraryExpandedIds.add(exerciseId);
      } else {
        libraryExpandedIds.delete(exerciseId);
      }
      libraryToggle.setAttribute('aria-expanded', String(open));
      libraryToggle.closest('.library-exercise-item')?.classList.toggle('is-open', open);
      const details = libraryToggle.parentElement.querySelector('.library-exercise-details');
      if (details) {
        details.hidden = !open;
      }
      return;
    }

    const libraryEditId = target.getAttribute('data-library-exercise-edit');
    if (libraryEditId) {
      editLibraryExercise(libraryEditId);
      return;
    }

    const libraryDeleteId = target.getAttribute('data-library-exercise-delete');
    if (libraryDeleteId) {
      const exerciseToDelete = findLibraryExerciseById(libraryDeleteId);
      const exerciseName = exerciseToDelete?.name || 'este ejercicio';
      if (!window.confirm(`¿Eliminar "${exerciseName}" de la biblioteca?\n\nDejará de aparecer en la biblioteca. Los programas que ya lo usan no cambian.`)) {
        return;
      }
      deleteLibraryExerciseById(libraryDeleteId).catch((error) => {
        setLibraryMessage(error?.message || 'No se pudo eliminar el ejercicio.', 'bad');
      });
      return;
    }

    if (target === els.addProgramDayBtn) {
      addProgramDay();
      return;
    }

    if (target === els.saveProgramBtn) {
      saveProgram();
      return;
    }

    const programEditId = target.getAttribute('data-program-edit');
    if (programEditId) {
      loadProgramIntoForm(programEditId);
      return;
    }

    const programAssignId = target.getAttribute('data-program-assign');
    if (programAssignId) {
      const program = getTrainingProgramById(programAssignId);
      if (program) {
        const clientIds = program.assignedClientIds || [];
        const selectedClients = clientIds.length ? clientIds : [];
        const nextIds = selectedClients.length ? selectedClients : [trainingUi.selectedClientId || ''];
        const assignment = dataApi.normalizeTrainingProgramAssignment({
          id: dataApi.createId('program-assignment'),
          programId: program.id,
          clientId: nextIds[0] || '',
          clientName: getClientById(nextIds[0] || '')?.full_name || '',
          programName: program.name,
          program
        }, { trainingsV08: { programs: getTrainingPrograms() } });
        state.trainingsV08.assignments = [assignment, ...getTrainingAssignments().filter((item) => item.id !== assignment.id)];
        persist();
        if (els.programMessage) {
          els.programMessage.textContent = 'Programa asignado a un alumno.';
        }
      }
      return;
    }

    const programDayEditId = target.getAttribute('data-program-day-edit');
    if (programDayEditId) {
      const draft = getProgramDraft();
      trainingUi.editingProgramDayId = programDayEditId;
      if (els.programMessage) {
        els.programMessage.textContent = 'Edición de día activa.';
      }
      renderProgramDayList(draft);
      return;
    }

    const programExerciseAddId = target.getAttribute('data-program-exercise-add');
    if (programExerciseAddId) {
      addProgramExerciseToDay(programExerciseAddId, 'Ejercicio nuevo');
      return;
    }

    const programExerciseEditId = target.getAttribute('data-program-exercise-edit');
    if (programExerciseEditId) {
      const draft = getProgramDraft();
      const day = draft.days.find((item) => item.exercises.some((exercise) => exercise.id === programExerciseEditId));
      if (day) {
        trainingUi.editingProgramDayId = day.id;
        const exercise = day.exercises.find((item) => item.id === programExerciseEditId);
        if (exercise) {
          populateProgramExerciseForm(exercise);
          renderProgramDayList(draft);
        }
      }
      return;
    }

    const programExerciseMoveUpId = target.getAttribute('data-program-exercise-up');
    if (programExerciseMoveUpId) {
      const draft = getProgramDraft();
      const day = draft.days.find((item) => item.exercises.some((exercise) => exercise.id === programExerciseMoveUpId));
      if (day) {
        moveProgramExercise(day.id, programExerciseMoveUpId, 'up');
      }
      return;
    }

    const programExerciseMoveDownId = target.getAttribute('data-program-exercise-down');
    if (programExerciseMoveDownId) {
      const draft = getProgramDraft();
      const day = draft.days.find((item) => item.exercises.some((exercise) => exercise.id === programExerciseMoveDownId));
      if (day) {
        moveProgramExercise(day.id, programExerciseMoveDownId, 'down');
      }
      return;
    }

    const programExerciseDeleteId = target.getAttribute('data-program-exercise-delete');
    if (programExerciseDeleteId) {
      const draft = getProgramDraft();
      const day = draft.days.find((item) => item.exercises.some((exercise) => exercise.id === programExerciseDeleteId));
      if (day) {
        deleteProgramExercise(day.id, programExerciseDeleteId);
      }
      return;
    }

    const programLibrarySelect = target.getAttribute('data-program-library-select');
    if (programLibrarySelect) {
      const draft = getProgramDraft();
      const dayId = trainingUi.editingProgramDayId || draft.days[0]?.id || createEmptyProgramDay(1).id;
      const day = draft.days.find((item) => item.id === dayId) || draft.days[0] || createEmptyProgramDay(1);
      const exercise = createEmptyProgramExercise();
      exercise.exerciseName = programLibrarySelect;
      day.exercises.push(exercise);
      if (!draft.days.find((item) => item.id === day.id)) {
        draft.days.push(day);
      }
      state.trainingsV08.programs = (getTrainingPrograms()).filter((program) => program.id !== draft.id);
      state.trainingsV08.programs.unshift(draft);
      trainingUi.editingProgramId = draft.id;
      trainingUi.editingProgramDayId = day.id;
      populateProgramExerciseForm(exercise);
      persistPrograms();
      return;
    }

    if (target === els.saveTemplateBtn) {
      saveTemplate().catch((error) => {
        setTemplateMessage(error?.message || 'No se pudo guardar la plantilla.', 'bad');
      });
      return;
    }

    if (target === els.saveTemplateExerciseBtn) {
      saveTemplateExercise().catch((error) => {
        setTemplateMessage(error?.message || 'No se pudo guardar el ejercicio de plantilla.', 'bad');
      });
      return;
    }

    if (target === els.assignTemplateBtn) {
      assignTemplateToSelectedClient(els.templateIdInput?.value || '').catch((error) => {
        setTemplateMessage(error?.message || 'No se pudo asignar la plantilla.', 'bad');
      });
      return;
    }

    const templateUseId = target.getAttribute('data-template-use');
    if (templateUseId) {
      assignTemplateToSelectedClient(templateUseId).catch((error) => {
        setTemplateMessage(error?.message || 'No se pudo asignar la plantilla.', 'bad');
      });
      return;
    }

    const templateEditId = target.getAttribute('data-template-edit');
    if (templateEditId) {
      loadTemplateIntoForm(templateEditId);
      renderTemplateList();
      return;
    }

    const templateDuplicateId = target.getAttribute('data-template-duplicate');
    if (templateDuplicateId) {
      duplicateTemplate(templateDuplicateId).catch((error) => {
        setTemplateMessage(error?.message || 'No se pudo duplicar la plantilla.', 'bad');
      });
      return;
    }

    const templateDeleteId = target.getAttribute('data-template-delete');
    if (templateDeleteId) {
      deleteTemplate(templateDeleteId).catch((error) => {
        setTemplateMessage(error?.message || 'No se pudo eliminar la plantilla.', 'bad');
      });
      return;
    }

    const templateExerciseEditId = target.getAttribute('data-template-exercise-edit');
    if (templateExerciseEditId) {
      editTemplateExercise(templateExerciseEditId);
      return;
    }

    const templateExerciseUpId = target.getAttribute('data-template-exercise-up');
    if (templateExerciseUpId) {
      moveTemplateExercise(templateExerciseUpId, 'up').catch((error) => {
        setTemplateMessage(error?.message || 'No se pudo mover el ejercicio de plantilla.', 'bad');
      });
      return;
    }

    const templateExerciseDownId = target.getAttribute('data-template-exercise-down');
    if (templateExerciseDownId) {
      moveTemplateExercise(templateExerciseDownId, 'down').catch((error) => {
        setTemplateMessage(error?.message || 'No se pudo mover el ejercicio de plantilla.', 'bad');
      });
      return;
    }

    const templateExerciseDeleteId = target.getAttribute('data-template-exercise-delete');
    if (templateExerciseDeleteId) {
      deleteTemplateExercise(templateExerciseDeleteId).catch((error) => {
        setTemplateMessage(error?.message || 'No se pudo eliminar el ejercicio de plantilla.', 'bad');
      });
      return;
    }

    const openSessionId = target.getAttribute('data-training-open-session');
    if (openSessionId) {
      openTrainingSession(openSessionId);
      return;
    }

    const nextStatus = target.getAttribute('data-next-status');
    const statusSessionId = target.getAttribute('data-training-status');
    if (statusSessionId && nextStatus) {
      updateSessionStatus(statusSessionId, nextStatus).catch((error) => {
        if (els.routineMessage) {
          els.routineMessage.textContent = error?.message || 'No se pudo actualizar el estado de la sesión.';
        }
      });
      return;
    }

    const selectExerciseId = target.getAttribute('data-training-select-exercise');
    if (selectExerciseId) {
      trainingUi.activeExerciseId = selectExerciseId;
      trainingUi.editingSetNumber = null;
      if (els.editingSetNumber) {
        els.editingSetNumber.value = '';
      }
      renderTrainings();
      return;
    }

    const editExerciseId = target.getAttribute('data-training-edit-exercise');
    if (editExerciseId) {
      editExerciseFromActiveSession(editExerciseId);
      renderTrainings();
      return;
    }

    const moveUpExerciseId = target.getAttribute('data-training-move-up');
    if (moveUpExerciseId) {
      moveExerciseInSession(moveUpExerciseId, 'up').catch((error) => {
        if (els.routineMessage) {
          els.routineMessage.textContent = error?.message || 'No se pudo mover el ejercicio.';
        }
      });
      return;
    }

    const moveDownExerciseId = target.getAttribute('data-training-move-down');
    if (moveDownExerciseId) {
      moveExerciseInSession(moveDownExerciseId, 'down').catch((error) => {
        if (els.routineMessage) {
          els.routineMessage.textContent = error?.message || 'No se pudo mover el ejercicio.';
        }
      });
      return;
    }

    const deleteExerciseId = target.getAttribute('data-training-delete-exercise');
    if (deleteExerciseId) {
      removeExerciseFromActiveSession(deleteExerciseId).catch((error) => {
        if (els.routineMessage) {
          els.routineMessage.textContent = error?.message || 'No se pudo eliminar el ejercicio.';
        }
      });
      return;
    }

    const setEditNumber = target.getAttribute('data-set-edit');
    if (setEditNumber) {
      const exercise = getCurrentTrainingExercise();
      const setEntry = getExerciseSets(exercise).find((item) => Number(item.setNumber || 0) === Number(setEditNumber));
      if (setEntry) {
        trainingUi.editingSetNumber = Number(setEditNumber);
        if (els.editingSetNumber) {
          els.editingSetNumber.value = String(setEditNumber);
        }
        if (els.setWeightInput) {
          els.setWeightInput.value = showDecimal(Number(setEntry.weight || 0));
        }
        if (els.setRepsInput) {
          els.setRepsInput.value = String(Number(setEntry.reps || 0));
        }
        if (els.setRirInput) {
          els.setRirInput.value = setEntry.rir == null ? '' : String(setEntry.rir);
        }
        if (els.setCompletedInput) {
          els.setCompletedInput.checked = setEntry.completed !== false;
        }
        const editingLabel = getSetDisplayLabel(exercise, setEntry);
        if (els.setProgressLabel) {
          els.setProgressLabel.textContent = editingLabel;
        }
        if (els.setRecordNotice) {
          els.setRecordNotice.textContent = `Editando ${editingLabel.charAt(0).toLowerCase()}${editingLabel.slice(1)}`;
        }
      }
      return;
    }

    const weightDelta = target.getAttribute('data-weight-delta');
    if (weightDelta && els.setWeightInput) {
      const current = readDecimal(els.setWeightInput.value, 0);
      const next = Math.max(0, Math.round((current + Number(weightDelta)) * 10) / 10);
      els.setWeightInput.value = showDecimal(next);
      return;
    }

    const editId = target.getAttribute('data-edit');
    if (editId) {
      const movement = state.movements.find((item) => item.id === editId);
      if (movement) {
        const nextDescription = window.prompt('Descripción', movement.description || '');
        const nextAmount = window.prompt('Monto', movement.amount || 0);
        if (nextDescription !== null && nextAmount !== null) {
          movement.description = nextDescription || movement.description;
          movement.amount = Number(nextAmount || 0);
          persist();
        }
      }
      return;
    }
    const removeId = target.getAttribute('data-remove');
    if (removeId) {
      if (window.confirm('¿Quieres eliminar este movimiento?')) {
        financeApi.removeMovement(state, removeId);
        persist();
      }
      return;
    }
    const payId = target.getAttribute('data-pay');
    if (payId) {
      financeApi.toggleClientStatus(state, payId);
      persist();
      return;
    }
    const quickCategory = target.getAttribute('data-quick-category');
    if (quickCategory) {
      document.getElementById('category').value = quickCategory;
      document.getElementById('description').value = quickCategory;
      return;
    }
    const accountToggleId = target.getAttribute('data-account-toggle');
    if (accountToggleId) {
      const account = state.accounts.find((item) => item.id === accountToggleId);
      if (account) {
        account.isActive = target.checked;
        persist();
      }
      return;
    }
    const accountMainId = target.getAttribute('data-account-main');
    if (accountMainId) {
      state.accounts.forEach((account) => {
        account.isMain = account.id === accountMainId;
      });
      persist();
      return;
    }
    const accountBalanceId = target.getAttribute('data-account-balance');
    if (accountBalanceId) {
      const account = state.accounts.find((item) => item.id === accountBalanceId);
      const nextBalance = window.prompt(`Saldo inicial de ${account?.name || 'cuenta'}`, account?.initialBalance || 0);
      if (nextBalance !== null) {
        account.initialBalance = Number(nextBalance || 0);
        persist();
      }
      return;
    }
    const openNutritionId = target.getAttribute('data-open-nutrition');
    if (openNutritionId) {
      nutritionUi.selectedClientId = openNutritionId;
      show('nutrition');
      render();
      return;
    }
    const logDeleteId = target.getAttribute('data-log-delete');
    if (logDeleteId) {
      if (window.confirm('¿Deseas eliminar este registro diario?')) {
        state.nutritionLogs = state.nutritionLogs.filter((item) => item.id !== logDeleteId);
        persist();
      }
      return;
    }
    if (target.closest('[data-plan-action]')) {
      handlePlanEditorActions(event);
      return;
    }
  }

  function handleDynamicFormSubmit(event) {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) {
      return;
    }
    if (form.matches('[data-agenda-reschedule-form]')) {
      event.preventDefault();
      handleAgendaRescheduleSubmit(form);
      return;
    }
    // v0.9.56 · Ficha: hojas de asistencia y cambio de clase, mensaje del coach e inicio del pago.
    if (form.matches('[data-ficha-sheet-form]')) {
      event.preventDefault();
      submitClientSheet(form);
      return;
    }
    if (form.matches('[data-coach-msg-form]')) {
      event.preventDefault();
      saveCoachMessage(form.getAttribute('data-coach-msg-form'), new FormData(form).get('coachMessage'));
      return;
    }
    if (form.matches('[data-ficha-paid-at-form]')) {
      event.preventDefault();
      saveFichaPaidAt(form);
      return;
    }
    if (form.id === 'sportsProfileForm') {
      event.preventDefault();
      saveSportsProfileForm(form).then(() => {
        setClientNotice('Ficha deportiva guardada.', 'ok');
        renderClients();
      }).catch((error) => {
        setClientNotice(error?.message || 'No se pudo guardar la ficha deportiva.', 'bad');
      });
      return;
    }
    if (form.id === 'sportsConsiderationForm') {
      event.preventDefault();
      saveSportsConsiderationForm(form).then(() => {
        setClientNotice('Consideración guardada.', 'ok');
        renderClients();
      }).catch((error) => {
        setClientNotice(error?.message || 'No se pudo guardar la consideración.', 'bad');
      });
      return;
    }
    if (form.id === 'movementStatusForm') {
      event.preventDefault();
      saveMovementStatusForm(form).then(() => {
        setClientNotice('Estado de movimiento guardado.', 'ok');
        renderClients();
      }).catch((error) => {
        setClientNotice(error?.message || 'No se pudo guardar el estado de movimiento.', 'bad');
      });
    }
  }

  // Programa abierto (v0.9.38): las acciones del armador de siempre, y después se guarda el
  // programa al momento (ya no hay "Guardar y finalizar").
  function handleRoutineBuilderRootClick(event) {
    const action = event.target.closest?.('[data-routine-action]')?.getAttribute('data-routine-action') || '';
    if (!prIsOpen() || !action) {
      handleRoutineBuilderRootClickCore(event);
      return;
    }
    if (action === 'delete-exercise') {
      const index = Number(event.target.closest('[data-routine-action]').getAttribute('data-exercise-index') || -1);
      const name = prCurrentProgram()?.days?.[programsUi.dayIndex]?.exercises?.[index]?.exerciseName || 'este ejercicio';
      if (!window.confirm(`¿Quitar "${name}" de este día?`)) {
        return;
      }
    }
    if (action === 'back-day') {
      Object.assign(routineBuilder, { screen: 'day', editingIndex: null, exerciseId: null });
      resetRoutineBuilderDraft();
    }
    prCurrentProgram();
    handleRoutineBuilderRootClickCore(event);
    if (['save-exercise', 'delete-exercise', 'move-up', 'move-down'].includes(action)) {
      const program = prCurrentProgram();
      if (program) {
        prSaveProgram(program);
      }
      return;
    }
    renderPrFooter();
    if (action === 'edit-exercise' || action === 'back-day') {
      window.scrollTo(0, action === 'edit-exercise' ? (els.routineBuilderRoot?.getBoundingClientRect().top || 0) + window.scrollY - 70 : 0);
    }
  }

  function handleRoutineBuilderRootClickCore(event) {
    const actionTarget = event.target.closest('[data-routine-action]');
    if (!actionTarget || !els.routineBuilderRoot || !event.target.closest('#routineBuilderRoot')) {
      return;
    }

    const action = actionTarget.getAttribute('data-routine-action');
    if (!action) {
      return;
    }

    if (action === 'add-exercise') {
      routineBuilder.screen = 'categories';
      routineBuilder.category = null;
      routineBuilder.search = '';
      renderRoutineBuilder();
      return;
    }

    if (action === 'back-day') {
      routineBuilder.screen = 'day';
      renderRoutineBuilder();
      return;
    }

    if (action === 'back-categories') {
      routineBuilder.screen = 'categories';
      routineBuilder.search = '';
      renderRoutineBuilder();
      return;
    }

    if (action === 'back-exercise-list') {
      routineBuilder.screen = 'exerciseList';
      renderRoutineBuilder();
      return;
    }

    if (action === 'open-category') {
      routineBuilder.category = actionTarget.getAttribute('data-category') || 'PIERNAS';
      routineBuilder.screen = 'exerciseList';
      routineBuilder.search = '';
      renderRoutineBuilder();
      return;
    }

    if (action === 'select-exercise') {
      routineBuilder.exerciseId = actionTarget.getAttribute('data-exercise-id') || routineBuilder.exerciseId;
      routineBuilder.screen = 'exerciseForm';
      const match = findRoutineExercise(routineBuilder.exerciseId);
      if (match) {
        // Si se eligió desde la búsqueda, volver lleva a la categoría del ejercicio.
        routineBuilder.category = match.category || routineBuilder.category;
        routineBuilder.search = '';
      }
      if (match && routineBuilder.editingIndex === null) {
        routineBuilder.draft = {
          sets: 3,
          measure: 'reps',
          seconds: 30,
          repMin: 8,
          repMax: 12,
          targetWeight: '',
          approximations: [],
          zone: '',
          restSeconds: 90,
          notes: '',
          // v0.9.64: la galería trae "Por lado" como valor por defecto.
          perSide: match.perSide === true
        };
      }
      renderRoutineBuilder();
      return;
    }

    if (action === 'increase-sets') {
      routineBuilder.draft.sets = Math.min(10, Math.max(1, Number(routineBuilder.draft.sets || 3) + 1));
      renderRoutineBuilder();
      return;
    }

    if (action === 'decrease-sets') {
      routineBuilder.draft.sets = Math.max(1, Number(routineBuilder.draft.sets || 3) - 1);
      renderRoutineBuilder();
      return;
    }

    if (action === 'toggle-more-options') {
      routineBuilder.showMoreOptions = !routineBuilder.showMoreOptions;
      renderRoutineBuilder();
      return;
    }

    if (action === 'set-measure') {
      routineBuilder.draft.measure = actionTarget.getAttribute('data-measure') === 'time' ? 'time' : 'reps';
      if (!Number(routineBuilder.draft.seconds)) {
        routineBuilder.draft.seconds = 30;
      }
      renderRoutineBuilder();
      return;
    }

    if (action === 'add-approximation') {
      if (routineBuilder.draft.approximations.length >= 3) {
        return;
      }
      routineBuilder.draft.approximations.push({ weight: '', reps: 8 });
      renderRoutineBuilder();
      return;
    }

    if (action === 'remove-approx') {
      const approxIndex = Number(actionTarget.getAttribute('data-approx-index') || -1);
      if (approxIndex >= 0) {
        routineBuilder.draft.approximations.splice(approxIndex, 1);
        renderRoutineBuilder();
      }
      return;
    }

    if (action === 'save-exercise') {
      saveRoutineBuilderExercise();
      return;
    }

    if (action === 'edit-exercise') {
      const exerciseIndex = Number(actionTarget.getAttribute('data-exercise-index') || -1);
      const day = getRoutineBuilderDay();
      const exercise = day?.exercises?.[exerciseIndex];
      if (exercise) {
        routineBuilder.activeDayIndex = planningUi.currentDayIndex;
        routineBuilder.editingIndex = exerciseIndex;
        routineBuilder.category = exercise.category || routineBuilder.category || 'PIERNAS';
        routineBuilder.exerciseId = exercise.libraryExerciseId || exercise.id || null;
        loadRoutineBuilderDraftFromExercise(exercise);
        routineBuilder.screen = 'exerciseForm';
        renderRoutineBuilder();
      }
      return;
    }

    if (action === 'delete-exercise') {
      const exerciseIndex = Number(actionTarget.getAttribute('data-exercise-index') || -1);
      const day = getRoutineBuilderDay();
      if (day && exerciseIndex >= 0) {
        day.exercises.splice(exerciseIndex, 1);
        day.exercises = day.exercises.map((item, index) => ({ ...item, order: index + 1 }));
        // v0.9.45: el circuito que iba después del ejercicio quitado se queda en su lugar.
        if (blocksApi?.shiftCircuitsAfterRemoval && Array.isArray(day.blocks)) {
          day.blocks = blocksApi.shiftCircuitsAfterRemoval(day.blocks, exerciseIndex);
        }
      }
      return;
    }

    if (action === 'move-up') {
      const exerciseIndex = Number(actionTarget.getAttribute('data-exercise-index') || -1);
      const day = getRoutineBuilderDay();
      if (day && exerciseIndex > 0) {
        [day.exercises[exerciseIndex - 1], day.exercises[exerciseIndex]] = [day.exercises[exerciseIndex], day.exercises[exerciseIndex - 1]];
        day.exercises = day.exercises.map((item, index) => ({ ...item, order: index + 1 }));
      }
      return;
    }

    if (action === 'move-down') {
      const exerciseIndex = Number(actionTarget.getAttribute('data-exercise-index') || -1);
      const day = getRoutineBuilderDay();
      if (day && exerciseIndex >= 0 && exerciseIndex < day.exercises.length - 1) {
        [day.exercises[exerciseIndex], day.exercises[exerciseIndex + 1]] = [day.exercises[exerciseIndex + 1], day.exercises[exerciseIndex]];
        day.exercises = day.exercises.map((item, index) => ({ ...item, order: index + 1 }));
      }
      return;
    }
  }

  function handleRoutineBuilderRootInput(event) {
    if (!els.routineBuilderRoot || !event.target.closest('#routineBuilderRoot')) {
      return;
    }

    const field = event.target.getAttribute('data-routine-field');
    if (!field) {
      return;
    }

    if (field === 'search') {
      routineBuilder.search = event.target.value || '';
      renderRoutineBuilder();
      const searchInput = els.routineBuilderRoot?.querySelector('[data-routine-field="search"]');
      if (searchInput) {
        searchInput.focus();
        const end = searchInput.value.length;
        searchInput.setSelectionRange(end, end);
      }
      return;
    }

    if (field === 'perSide') {
      routineBuilder.draft.perSide = event.target.checked;
      return;
    }

    if (field === 'repMin') {
      routineBuilder.draft.repMin = Math.max(1, Number(event.target.value || 1));
      if (routineBuilder.draft.repMax < routineBuilder.draft.repMin) {
        routineBuilder.draft.repMax = routineBuilder.draft.repMin;
      }
      renderRoutineBuilder();
      return;
    }

    if (field === 'repMax') {
      routineBuilder.draft.repMax = Math.max(1, Number(event.target.value || 1));
      if (routineBuilder.draft.repMin > routineBuilder.draft.repMax) {
        routineBuilder.draft.repMin = routineBuilder.draft.repMax;
      }
      renderRoutineBuilder();
      return;
    }

    if (field === 'targetWeight') {
      routineBuilder.draft.targetWeight = event.target.value === '' ? '' : String(event.target.value);
      return;
    }

    if (field === 'seconds') {
      routineBuilder.draft.seconds = Math.min(1000, Math.max(1, Math.round(Number(event.target.value) || 30)));
      const help = els.routineBuilderRoot.querySelector('[data-routine-time-help]');
      if (help) {
        help.textContent = `Cada serie: ${Number(routineBuilder.draft.sets || 3)} × ${routineBuilder.draft.seconds} s. Sin kilos ni repeticiones.`;
      }
      return;
    }

    if (field === 'rir') {
      routineBuilder.draft.rir = String(event.target.value || '').trim();
      routineBuilder.draft.rirTouched = true;
      return;
    }

    if (field === 'zone') {
      routineBuilder.draft.zone = event.target.value || '';
      return;
    }

    if (field === 'restSeconds') {
      routineBuilder.draft.restSeconds = Number(event.target.value || 90);
      return;
    }

    if (field === 'notes') {
      routineBuilder.draft.notes = event.target.value || '';
      return;
    }

    if (field === 'approx-weight') {
      const index = Number(event.target.getAttribute('data-approx-index') || -1);
      if (index >= 0 && routineBuilder.draft.approximations[index]) {
        routineBuilder.draft.approximations[index].weight = event.target.value === '' ? '' : String(event.target.value);
      }
      return;
    }

    if (field === 'approx-reps') {
      const index = Number(event.target.getAttribute('data-approx-index') || -1);
      if (index >= 0 && routineBuilder.draft.approximations[index]) {
        routineBuilder.draft.approximations[index].reps = Math.max(1, Number(event.target.value || 8));
      }
    }
  }

  document.addEventListener('click', handleClick);
  document.addEventListener('submit', handleDynamicFormSubmit);
  if (els.routineBuilderRoot) {
    els.routineBuilderRoot.addEventListener('click', handleRoutineBuilderRootClick);
    els.routineBuilderRoot.addEventListener('input', handleRoutineBuilderRootInput);
  }
  els.trainingPlanningView?.addEventListener('click', handleProgramsClick);
  els.trainingPlanningView?.addEventListener('input', handleProgramsInput);
  els.trainingGroupView?.addEventListener('input', handleGroupSessionInput);
  els.trainingGroupView?.addEventListener('change', handleGroupSessionChange);
  els.form.addEventListener('submit', handleMovementSubmit);
  els.cashForm.addEventListener('submit', handleInitialCashSubmit);
  els.routineForm.addEventListener('submit', handleRoutineSubmit);
  els.clientForm?.addEventListener('submit', handleClientSubmit);
  document.getElementById('settingsForm').addEventListener('submit', handleSettingsSubmit);
  els.copyOnboardingUrlBtn?.addEventListener('click', copyOnboardingUrl);
  document.getElementById('exportBtn').addEventListener('click', handleExportClick);
  document.getElementById('weightReviewList')?.addEventListener('click', handleWeightReviewClick);
  document.getElementById('workHoursForm')?.addEventListener('submit', handleWorkHoursSubmit);
  document.getElementById('workHoursForm')?.addEventListener('input', () => { workHoursUi.dirty = true; });
  document.getElementById('workHoursDefault')?.addEventListener('click', handleWorkHoursDefault);
  document.getElementById('workHoursClear')?.addEventListener('click', handleWorkHoursClear);
  els.fileInput.addEventListener('change', handleImport);
  els.restoreConfirmInput.addEventListener('input', updateRestoreButton);
  els.restoreBtn.addEventListener('click', handleRestoreClick);
  els.coachWhatsAppNumber.addEventListener('change', saveCoachWhatsApp);
  els.saveWhatsAppBtn.addEventListener('click', saveCoachWhatsApp);
  els.toggleQrBtn.addEventListener('click', toggleOnboardingQr);
  // v0.9.56 · Hojas de la ficha: fecha, opción, clase o modo cambian lo que se muestra (se redibuja
  // con lo elegido guardado en clientUi.sheet). Mensaje del coach: contador de caracteres.
  document.addEventListener('change', (event) => {
    const field = event.target;
    const form = field?.closest?.('[data-ficha-sheet-form]');
    if (form && ['date', 'status', 'target', 'mode', 'modality', 'until', 'reason'].includes(field.name)) {
      clientUi.sheet = readClientSheet(form);
      if (field.name === 'mode' || field.name === 'date') {
        delete clientUi.sheet.target;
      }
      renderClients();
      return;
    }
    // Editar: al elegir "Pagado" sin "Inicio del pago", se pide ahí mismo (por defecto hoy).
    if (field?.id === 'clientPaymentStatus') {
      updatePaidAtPrompt(true);
    }
  });
  document.addEventListener('input', (event) => {
    const field = event.target;
    if (field?.name === 'coachMessage' && field.closest?.('[data-coach-msg-form]')) {
      const count = field.closest('[data-coach-msg-form]').querySelector('[data-coach-msg-count]');
      if (count) {
        count.textContent = `${field.value.length}/140`;
      }
    }
    if (field?.id === 'clientPaidAt') {
      updatePaidAtPrompt(false);
    }
  });
  // Ayudas de Editar detrás de un "?".
  document.addEventListener('click', (event) => {
    const help = event.target?.closest?.('[data-help-toggle]');
    if (!help) {
      return;
    }
    event.preventDefault();
    const text = document.getElementById(help.getAttribute('aria-controls'));
    if (text) {
      const open = text.classList.toggle('hidden') === false;
      help.setAttribute('aria-expanded', String(open));
    }
  });

  els.clientSearch?.addEventListener('input', (event) => {
    clientUi.search = event.target.value || '';
    renderClients();
  });
  // v0.9.47: mensaje de la Tarjeta del mes: contador al escribir, se guarda al salir del campo.
  document.getElementById('monthlyCardsView')?.addEventListener('input', (event) => {
    if (event.target.id === 'monthlyCardMessage') {
      const count = document.getElementById('monthlyCardCount');
      if (count) count.textContent = String([...event.target.value].length);
    }
  });
  document.getElementById('monthlyCardsView')?.addEventListener('change', (event) => {
    if (event.target.id === 'monthlyCardMessage') saveMonthlyCardMessage(event.target);
  });
  els.restPreset?.addEventListener('change', (event) => {
    const preset = event.target.value;
    syncRestCustomField();
    if (!els.restInput) {
      return;
    }
    if (preset === 'custom') {
      if (!els.restInput.value || ['60', '90', '95', '120'].includes(String(els.restInput.value))) {
        els.restInput.value = '';
      }
      els.restInput.focus();
      return;
    }
    els.restInput.value = preset;
  });
  els.studentId?.addEventListener('change', (event) => {
    trainingUi.selectedClientId = event.target.value || '';
    trainingUi.programDayClientId = '';
    setActiveSessionForClient(trainingUi.selectedClientId);
    if (els.historyClientId) {
      els.historyClientId.value = trainingUi.selectedClientId;
    }
    renderTrainings();
  });
  els.programDaySelect?.addEventListener('change', (event) => {
    const selectedDayId = event.target.value || '';
    if (!selectedDayId) {
      return;
    }
    if (!startProgramDaySession(trainingUi.selectedClientId, selectedDayId) && els.programDayMessage) {
      els.programDayMessage.textContent = 'No se pudo abrir ese día del programa.';
    }
  });
  els.sessionCreateMode?.addEventListener('change', () => {
    renderTrainings();
  });
  els.sessionTemplateId?.addEventListener('change', () => {
    if ((els.sessionCreateMode?.value || 'scratch') === 'template') {
      const selectedTemplate = getTemplateById(els.sessionTemplateId?.value || '');
      if (selectedTemplate && els.routineName && !els.routineName.value) {
        els.routineName.value = selectedTemplate.name;
      }
    }
  });
  els.trainingSessionId?.addEventListener('change', (event) => {
    const sessionId = event.target.value || '';
    if (!sessionId) {
      trainingUi.activeSessionId = '';
      trainingUi.activeExerciseId = '';
      trainingUi.editingExerciseId = '';
      if (els.exerciseIdInput) {
        els.exerciseIdInput.value = '';
      }
      renderTrainings();
      return;
    }
    setActiveSessionForClient(trainingUi.selectedClientId, sessionId);
    renderTrainings();
  });
  els.historyClientId?.addEventListener('change', (event) => {
    trainingUi.selectedClientId = event.target.value || '';
    setActiveSessionForClient(trainingUi.selectedClientId);
    renderTrainings();
  });
  els.historyExercise?.addEventListener('input', (event) => {
    trainingUi.selectedExercise = event.target.value || '';
    renderTrainings();
  });
  els.exerciseCategorySelect?.addEventListener('change', renderProgramLibrary);
  els.exerciseLibrarySearch?.addEventListener('input', renderProgramLibrary);
  els.libraryExerciseVideoUrlInput?.addEventListener('input', (event) => event.target.setCustomValidity(''));
  els.libraryImportBtn?.addEventListener('click', () => els.libraryImportFile?.click());
  els.libraryImportFile?.addEventListener('change', handleLibraryImportFile);
  els.programImportBtn?.addEventListener('click', () => els.programImportFile?.click());
  els.programImportFile?.addEventListener('change', handleProgramImportFile);
  els.newLibraryExerciseBtn?.addEventListener('click', () => {
    resetLibraryExerciseForm();
    showLibraryExerciseForm();
    setLibraryMessage('Nuevo ejercicio listo para guardar.', 'neutral');
  });
  els.saveLibraryExerciseBtn?.addEventListener('click', () => {
    saveLibraryExercise();
  });
  els.librarySearch?.addEventListener('input', renderLibraryExerciseList);
  els.libraryPatternFilter?.addEventListener('change', renderLibraryExerciseList);
  els.libraryMuscleFilter?.addEventListener('change', renderLibraryExerciseList);
  els.libraryTechnicalLevelFilter?.addEventListener('change', renderLibraryExerciseList);
  els.addProgramDayBtn?.addEventListener('click', addProgramDay);
  els.saveProgramBtn?.addEventListener('click', saveProgram);
  els.addProgramApproximationBtn?.addEventListener('click', () => {
    const draft = getProgramDraft();
    const day = draft.days.find((item) => item.id === trainingUi.editingProgramDayId);
    const exercise = day?.exercises.find((item) => item.id === trainingUi.editingProgramExerciseId) || trainingUi.programExerciseDraft;
    if (exercise) {
      exercise.approximations = Array.isArray(exercise.approximations) ? exercise.approximations : [];
      if (exercise.approximations.length >= 3) {
        return;
      }
      exercise.approximations.push(createProgramApproximation(exercise.approximations.length + 1));
      renderProgramExerciseRows(exercise);
    }
  });
  els.addProgramEffectiveSetBtn?.addEventListener('click', () => {
    const draft = getProgramDraft();
    const day = draft.days.find((item) => item.id === trainingUi.editingProgramDayId);
    const exercise = day?.exercises.find((item) => item.id === trainingUi.editingProgramExerciseId) || trainingUi.programExerciseDraft;
    if (exercise) {
      exercise.effectiveSets = Array.isArray(exercise.effectiveSets) ? exercise.effectiveSets : [];
      exercise.effectiveSets.push(createProgramEffectiveSet(exercise.effectiveSets.length + 1));
      renderProgramExerciseRows(exercise);
    }
  });
  els.saveProgramExerciseBtn?.addEventListener('click', saveProgramExercise);
  els.clearProgramExerciseBtn?.addEventListener('click', clearProgramExerciseForm);
  document.getElementById('exercise')?.addEventListener('input', (event) => {
    if (!els.historyExercise || els.historyExercise.value) {
      return;
    }
    trainingUi.selectedExercise = event.target.value || '';
    renderTrainings();
  });
  els.saveSetBtn?.addEventListener('click', () => {
    saveTrainingSetEntry().catch((error) => {
      if (els.routineMessage) {
        els.routineMessage.textContent = error?.message || 'No se pudo guardar la serie.';
      }
    });
  });
  document.addEventListener('input', (event) => {
    if (event.target.closest('#nutritionPlanForm')) {
      updatePlanDraftFromInputs(event);
    }
  });
  document.addEventListener('change', (event) => {
    if (event.target.closest('#nutritionPlanForm')) {
      updatePlanDraftFromInputs(event);
    }
  });

  // Acceso al estado en memoria para la sincronización (cloud-sync.js): es la misma
  // fuente que persist() guarda, así lo subido coincide con lo guardado en el equipo.
  window.VALHALLA.appState = {
    get: () => state,
    saveNow: () => dataApi.saveState(state)
  };

  window.addEventListener('valhalla:auth-changed', renderAuthPanel);
  window.addEventListener('valhalla:auth-changed', (event) => {
    const ownerId = event.detail?.user?.id || '';
    if (ownerId && ownerId !== groupDraftOwner) {
      resetGroupSessionForAccount(ownerId);
      renderTrainingGroupMode();
    }
  });
  window.addEventListener('valhalla:auth-locked', () => resetGroupSessionForAccount(''));
  window.addEventListener('valhalla:sync-status', (event) => {
    renderSyncChip();
    // B3.3: al abrir la app y al sincronizar se traen solos los registros de alumnos
    // (como máximo una vez por minuto; el botón los trae cuando se quiera).
    if (event.detail?.status === 'synced' && Date.now() - studentImportUi.lastAutoAt >= STUDENT_IMPORT_AUTO_MS) {
      studentImportUi.autoRetries = 0;
      autoImportStudentSets();
    } else if (event.detail?.status === 'synced') {
      // B3.4: lo que el entrenador dejó pendiente para los alumnos sube al volver la nube.
      flushCoachSets();
    }
  });
  window.addEventListener('online', () => {
    flushCoachSets();
    // v0.9.71: si quedó pendiente traer registros (la nube no estaba lista), se intenta ya.
    if (studentImportUi.lastAutoAt === 0 && studentImportUi.autoRetries > 0) {
      autoImportStudentSets();
    }
    refreshPublishAll();
  });
  window.addEventListener('offline', () => refreshPublishAll());
  // v0.9.71: "Publicar a todos" (Hoy y Programas). Siempre lo dispara el entrenador con el botón.
  document.addEventListener('click', (event) => {
    const target = event.target.closest?.('[data-publish-all-start], [data-publish-all-view], [data-publish-all-retry], [data-publish-all-close]');
    if (!target || target.disabled) {
      return;
    }
    event.preventDefault();
    if (target.hasAttribute('data-publish-all-start')) {
      runPublishAll(getPublishAllCandidates().map((item) => ({ clientId: item.client.id, name: getClientDisplayName(item.client) })));
    } else if (target.hasAttribute('data-publish-all-view')) {
      publishAllUi.showFailed = !publishAllUi.showFailed;
      refreshPublishAll();
    } else if (target.hasAttribute('data-publish-all-retry')) {
      runPublishAll((publishAllUi.result?.failed || []).map((item) => ({ clientId: item.clientId, name: item.name })));
    } else {
      publishAllUi.result = null;
      publishAllUi.showFailed = false;
      refreshPublishAll();
    }
  });
  document.getElementById('importStudentSetsBtn')?.addEventListener('click', () => importStudentSets({ manual: true }));
  // Indicador "Publicar al alumno" por cliente (publish.js).
  window.addEventListener('valhalla:publish-changed', () => {
    renderClients();
    refreshProgramsPublishState();
    refreshPublishAll();
  });
  // v0.9.49: invitaciones de alumnos (invites.js) -> se redibuja la ficha abierta.
  window.addEventListener('valhalla:invites-changed', () => {
    if (clientUi.detailId) {
      renderClients();
    }
    refreshPublishAll();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && trainingUi.activeTrainingView === 'group') {
      renderTrainingGroupMode();
    }
  });

  // Pantalla inicial: Entrenamientos mientras el <body> tenga la clase solo-entrenamientos (ver styles.css).
  show(document.body.classList.contains('solo-entrenamientos') ? 'trainings' : 'home');
  render();
  // Los filtros de la biblioteca parten siempre en "Todos" (no se restaura ningún filtro).
  [els.libraryPatternFilter, els.libraryMuscleFilter, els.libraryTechnicalLevelFilter].forEach((select) => {
    if (select) {
      select.value = '';
    }
  });
  if (els.librarySearch) {
    els.librarySearch.value = '';
  }
  renderLibraryExerciseList();
  refreshCloudSessionState()
    .then((hasCloudSession) => {
      if (hasCloudSession) {
        return Promise.all([
          refreshClients(),
          refreshTrainingsV08FromCloud()
        ]);
      }
      return refreshClients();
    })
    .catch(() => {});

  // v0.9.51: revisión de los períodos de pago al abrir la app.
  if (isCloudMode()) {
    window.addEventListener('valhalla:sync-status', (event) => {
      if (['synced', 'offline', 'unavailable', 'notUploaded'].includes(event.detail?.status)) {
        runOpenPaymentCheck();
      }
    });
  } else {
    runOpenPaymentCheck();
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./service-worker.js').catch(() => {});
  }
})();
