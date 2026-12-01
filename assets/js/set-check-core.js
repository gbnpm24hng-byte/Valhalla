(function () {
  // v0.9.64 · Anotar mejor (lo usan app.js y student-view.js; se carga después de decimal-core.js).
  //
  // 1) Aviso de peso raro: al guardar una serie se compara con la última vez de ese alumno en ese
  //    ejercicio. Si el peso es 3 veces mayor o menor (y la última vez fue más de 0), o si el peso
  //    pasa de 400 o las reps de 40, se pregunta antes de guardar: "¿75 kg? La última vez fueron
  //    7,5 kg" con "Sí, 75" y "Era 7,5". Sin última vez solo preguntan los límites (400 kg, 40 reps).
  // 2) Ejercicio "por lado" (perSide: true en el ejercicio del programa o de la galería): las
  //    repeticiones se leen y se anotan por lado ("10-12 por lado"). Sin el campo, nada cambia.
  // 3) Doble progresión: si en la sesión hizo el techo del rango (repMax) o más en TODAS las series
  //    efectivas, la decisión sugerida es "Subir" aunque el RIR sea 1-2 ("Subir: llegó a 12 en
  //    todas"). Solo con un rango real: repMin de 3 o más y repMax mayor que repMin. Si no, la regla
  //    del RIR de siempre (3 o más Subir; 0 a 2 Mantener).

  const RATIO = 3;
  const MAX_WEIGHT = 400;
  const MAX_REPS = 40;

  const decimal = (typeof window !== 'undefined' && window.VALHALLA && window.VALHALLA.decimal)
    || (typeof require === 'function' ? require('./decimal-core.js') : null);

  function num(value) {
    if (value === null || value === undefined || value === '') return null;
    const parsed = decimal ? decimal.parse(value) : Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  // 7.5 -> "7,5"; 40 -> "40".
  function show(value) {
    const number = num(value);
    return number === null ? '' : String(Math.round(number * 100) / 100).replace('.', ',');
  }

  // Serie de la última vez con la que se compara la serie n: la misma serie; si esa vez hubo
  // menos, la última que tenga datos. lastSets: [{ weight, reps }] en orden.
  function referenceFor(lastSets, n) {
    const list = (Array.isArray(lastSets) ? lastSets : []).filter((set) => set && (num(set.weight) !== null || num(set.reps) !== null));
    if (!list.length) return null;
    return list[n - 1] || list[list.length - 1];
  }

  // ¿Hay que preguntar? typed: { weight, reps } (texto o número). last: la serie de la última vez
  // (o null). Devuelve null o { field, typed, previous, text, yes, alt }. Primero el peso.
  // fields: qué revisar (['weight', 'reps'] por defecto).
  // v0.9.64 (decisión del usuario): más de 400 kg o más de 40 reps preguntan SIEMPRE. Sin última
  // vez (o sin ese dato) el otro botón propone el número sin el último dígito: "¿750 kg? Es más de
  // 400 kg" · "Sí, 750" / "Era 75".
  function absolute(field, value, max, unit) {
    const guess = Math.floor(value / 10);
    return {
      field,
      typed: value,
      previous: guess,
      text: `¿${show(value)} ${unit}? Es más de ${max}${unit === 'kg' ? ' kg' : ''}`,
      yes: `Sí, ${show(value)}`,
      alt: `Era ${show(guess)}`
    };
  }

  function check(typed, last, { fields = ['weight', 'reps'] } = {}) {
    const weight = num(typed?.weight);
    const reps = num(typed?.reps);
    if (!last) {
      if (fields.includes('weight') && weight !== null && weight > MAX_WEIGHT) return absolute('weight', weight, MAX_WEIGHT, 'kg');
      if (fields.includes('reps') && reps !== null && reps > MAX_REPS) return absolute('reps', reps, MAX_REPS, 'reps');
      return null;
    }
    const lastWeight = num(last.weight);
    if (fields.includes('weight') && weight !== null && weight > MAX_WEIGHT && !(lastWeight !== null && lastWeight > 0)) {
      return absolute('weight', weight, MAX_WEIGHT, 'kg');
    }
    if (fields.includes('weight') && weight !== null && lastWeight !== null && lastWeight > 0) {
      const odd = weight >= lastWeight * RATIO || weight <= lastWeight / RATIO || weight > MAX_WEIGHT;
      if (odd && weight !== lastWeight) {
        return {
          field: 'weight',
          typed: weight,
          previous: lastWeight,
          text: `¿${show(weight)} kg? La última vez fueron ${show(lastWeight)} kg`,
          yes: `Sí, ${show(weight)}`,
          alt: `Era ${show(lastWeight)}`
        };
      }
    }
    const lastReps = num(last.reps);
    if (fields.includes('reps') && reps !== null && reps > MAX_REPS && !(lastReps !== null && lastReps > 0)) {
      return absolute('reps', reps, MAX_REPS, 'reps');
    }
    if (fields.includes('reps') && reps !== null && reps > MAX_REPS && lastReps !== null && lastReps > 0 && reps !== lastReps) {
      return {
        field: 'reps',
        typed: reps,
        previous: lastReps,
        text: `¿${show(reps)} reps? La última vez fueron ${show(lastReps)}`,
        yes: `Sí, ${show(reps)}`,
        alt: `Era ${show(lastReps)}`
      };
    }
    return null;
  }

  // Pregunta en pantalla (encima de todo). Devuelve una promesa con 'yes' o 'alt'. Sin pantalla
  // (pruebas de Node) responde 'yes'.
  function ask(problem, { doc = (typeof document !== 'undefined' ? document : null) } = {}) {
    if (!problem) return Promise.resolve('yes');
    if (!doc) return Promise.resolve('yes');
    doc.getElementById('setCheckDialog')?.remove();
    return new Promise((resolve) => {
      const overlay = doc.createElement('div');
      overlay.id = 'setCheckDialog';
      overlay.className = 'set-check';
      overlay.setAttribute('role', 'alertdialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-labelledby', 'setCheckText');
      const card = doc.createElement('div');
      card.className = 'set-check-card';
      const text = doc.createElement('p');
      text.id = 'setCheckText';
      text.className = 'set-check-text';
      text.textContent = problem.text;
      const actions = doc.createElement('div');
      actions.className = 'set-check-actions';
      const button = (label, answer, cls) => {
        const element = doc.createElement('button');
        element.type = 'button';
        element.className = cls;
        element.textContent = label;
        element.setAttribute('data-set-check', answer);
        element.addEventListener('click', (event) => {
          event.stopPropagation();
          overlay.remove();
          resolve(answer);
        });
        return element;
      };
      actions.append(button(problem.yes, 'yes', 'set-check-yes'), button(problem.alt, 'alt', 'set-check-alt'));
      card.append(text, actions);
      overlay.append(card);
      overlay.addEventListener('click', (event) => event.stopPropagation());
      doc.body.appendChild(overlay);
      actions.querySelector('[data-set-check="alt"]')?.focus();
    });
  }

  // ---- 2) Por lado ----
  function isPerSide(exercise) {
    return exercise?.perSide === true;
  }

  // "10-12" -> "10-12 por lado" (solo si el ejercicio es por lado y hay repeticiones).
  function sideText(text, exercise) {
    const base = String(text ?? '');
    return isPerSide(exercise) && base && !/por lado$/.test(base) ? `${base} por lado` : base;
  }

  // ---- 3) Doble progresión ----
  function realRange(repMin, repMax) {
    const min = num(repMin);
    const max = num(repMax);
    return min !== null && max !== null && min >= 3 && max > min ? { min, max } : null;
  }

  // reps: repeticiones de las series efectivas de la sesión. Devuelve el motivo o ''.
  function topOfRange({ reps, repMin, repMax }) {
    const range = realRange(repMin, repMax);
    const list = Array.isArray(reps) ? reps.map(num) : [];
    if (!range || !list.length || list.some((value) => value === null || value < range.max)) return '';
    return `Subir: llegó a ${show(range.max)} en todas`;
  }

  // Decisión sugerida: { decision: 'up' | 'keep' | '', reason }. Primero la doble progresión;
  // después el RIR (3 o más Subir; 0 a 2 Mantener; sin RIR, sin sugerencia).
  function suggest({ rir, reps, repMin, repMax }) {
    const reason = topOfRange({ reps, repMin, repMax });
    if (reason) return { decision: 'up', reason };
    const value = num(rir);
    if (value === null) return { decision: '', reason: '' };
    return { decision: value >= 3 ? 'up' : 'keep', reason: '' };
  }

  const api = { RATIO, MAX_WEIGHT, MAX_REPS, show, referenceFor, check, ask, isPerSide, sideText, realRange, topOfRange, suggest };
  if (typeof window !== 'undefined') {
    window.VALHALLA = window.VALHALLA || {};
    window.VALHALLA.setCheck = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})();
