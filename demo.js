let shifts = {
  morning: { label: 'Mañana', color: '#f2df9b' },
  afternoon: { label: 'Tarde', color: '#aed9eb' },
  night: { label: 'Noche', color: '#d0bde9' },
  off: { label: 'Libre', color: '#c9dda9' },
  duty: { label: 'Guardia', color: '#edb7d1' },
};

const sampleMonths = [
  {
    year: 2026, month: 10, selected: 26,
    assignments: {
      2: ['morning'], 3: ['afternoon'], 5: ['night'], 6: ['off'],
      9: ['morning'], 10: ['afternoon'], 13: ['duty'], 14: ['off'],
      17: ['morning'], 18: ['night'], 20: ['afternoon'],
      24: ['morning'], 25: ['morning'], 26: ['afternoon', 'night'], 27: ['off'],
    },
    appointments: {5: [['17:00', 'Café']], 14: [['11:30', 'Mercado']], 26: [['10:30', 'Biblioteca']], 29: [['14:00', 'Comida']]},
  },
  {
    year: 2026, month: 11, selected: 16,
    assignments: {
      1: ['morning'], 2: ['morning'], 3: ['morning', 'afternoon'], 4: ['off'],
      5: ['night'], 6: ['off'], 7: ['morning'], 8: ['duty'],
      10: ['afternoon'], 11: ['night'], 12: ['off'], 14: ['morning'],
      15: ['morning'], 16: ['afternoon', 'night'], 17: ['off'], 18: ['morning'],
      19: ['duty'], 20: ['off'], 22: ['afternoon'], 23: ['night'], 24: ['off'],
      25: ['off'], 26: ['afternoon'], 28: ['morning'], 29: ['morning'], 31: ['off'],
    },
    appointments: {
      3: [['08:00', 'Café']], 5: [['11:30', 'Mercado']], 7: [['17:00', 'Dentista']],
      12: [['11:00', 'Paseo']], 16: [['10:30', 'Entreno'], ['13:00', 'Comida']],
      20: [['18:00', 'Teatro']], 24: [['20:30', 'Cena']], 27: [['12:00', 'Museo']],
    },
  },
  {
    year: 2027, month: 0, selected: 6,
    assignments: {
      1: ['off'], 2: ['afternoon'], 3: ['night'], 4: ['off'], 6: ['morning', 'afternoon'],
      8: ['morning'], 9: ['duty'], 10: ['off'], 12: ['afternoon'], 13: ['night'],
      16: ['morning'], 17: ['off'], 19: ['duty'], 21: ['morning'], 22: ['afternoon'],
      25: ['night'], 26: ['off'], 28: ['morning'],
    },
    appointments: {1: [['14:00', 'Comida']], 6: [['18:00', 'Cine']], 10: [['12:00', 'Paseo']], 21: [['17:30', 'Dentista']]},
  },
];

Object.assign(shifts.morning, { start:'08:00', end:'15:00', price:90, unit:'shift' });
Object.assign(shifts.afternoon, { start:'15:00', end:'22:00', price:90, unit:'shift' });
Object.assign(shifts.night, { start:'22:00', end:'08:00', price:120, unit:'shift', night:true });
Object.assign(shifts.duty, { start:'08:00', end:'20:00', price:140, unit:'shift' });
Object.assign(shifts.off, { start:'08:00', end:'15:00', price:0, unit:'shift', free:true });

const months = Array.from({length:24}, (_, index) => {
  const year = 2026 + Math.floor(index / 12);
  const month = index % 12;
  return sampleMonths.find(seed => seed.year === year && seed.month === month)
    ?? {year, month, selected:1, assignments:{}, appointments:{}};
});
const locale = document.documentElement.lang === 'en' ? 'en-GB' : 'es-ES';
const t = value => locale === 'en-GB' && Object.hasOwn(window.demoEnglish, value)
  ? window.demoEnglish[value] : value;
for (const type of Object.values(shifts)) type.label = t(type.label);
for (const month of sampleMonths) {
  for (const events of Object.values(month.appointments)) {
    for (const event of events) event[1] = t(event[1]);
  }
}
const monthFormat = new Intl.DateTimeFormat(locale, { month:'long', year:'numeric', timeZone:'UTC' });
const shortMonth = new Intl.DateTimeFormat(locale, { month:'long', timeZone:'UTC' });
const dayFormat = new Intl.DateTimeFormat(locale, { weekday:'long', day:'numeric', month:'long', timeZone:'UTC' });
const euros = new Intl.NumberFormat(locale, { style:'currency', currency:'EUR' });
const get = id => document.getElementById(id);
const title = get('month-title');
const days = get('calendar-days');
const detail = get('day-detail');
const previous = get('previous');
const next = get('next');
const dialog = get('demo-dialog');
const dialogContent = get('dialog-content');
const defaultRules = { credit:600, bonus:0, bonusMode:'none', sunday:false, holidays:[], template:'general', color:'#315d4c' };
const seedShifts = structuredClone(shifts);
const calendars = [{ name:t('Calendario de ejemplo'), months, types:shifts, rules:{...defaultRules} }];
let calendarIndex = 0;
let monthIndex = 11;
let selected = 16;
let paint = false;
let brush = 'morning';
let lastPaint;
let tonePlayer;
const active = () => calendars[calendarIndex];
const period = () => active().months[monthIndex];
const isoDay = (month, day) => new Date(Date.UTC(month.year, month.month, day)).toISOString().slice(0, 10);
const clockMinutes = value => value.split(':').reduce((hours, minutes) => 60 * Number(hours) + Number(minutes));
const spanMinutes = (start, end) => (clockMinutes(end) - clockMinutes(start) + 1440) % 1440;
const duration = minutes => Math.floor(minutes / 60) + ' h' + (minutes % 60 ? ' ' + minutes % 60 + ' min' : '');

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  if (className) node.className = className;
  return node;
}

function control(label, action) {
  const button = element('button', t(label), 'demo-tool');
  button.type = 'button';
  button.addEventListener('click', action);
  return button;
}

function notify(message) {
  get('demo-feedback').textContent = t(message);
}

function openPanel(heading, ...children) {
  const title = get('dialog-title');
  title.tabIndex = -1;
  title.textContent = t(heading);
  dialogContent.replaceChildren(...children);
  notify('');
  if (!dialog.open) dialog.showModal();
  title.focus();
}

function dot(color) {
  const mark = element('span', undefined, 'dot');
  mark.style.setProperty('--fill', color);
  mark.setAttribute('aria-hidden', 'true');
  return mark;
}

function fillFor(types) {
  if (types.length < 2) return types[0]?.color ?? '';
  const bands = types.map((type, index) => {
    return type.color + ' ' + (index * 100 / types.length) + '% ' + ((index + 1) * 100 / types.length) + '%';
  });
  return 'linear-gradient(90deg, ' + bands.join(', ') + ')';
}

function showDay() {
  for (const button of days.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.day) === selected));
  }
  const heading = element('strong', selectedDayLabel());
  detail.replaceChildren(heading, dayEntries(false));
  detail.hidden = paint;
  if (!paint) {
    const open = control('Abrir día', dayPanel);
    open.classList.add('demo-summary-open');
    detail.append(open);
  }
}

function selectedDayLabel() {
  const month = period();
  return capitalize(dayFormat.format(Date.UTC(month.year, month.month, selected)));
}

function shiftsOn(month, day) {
  return (month.assignments[day] ?? []).filter(id => shifts[id])
    .sort((left, right) => shifts[left].start.localeCompare(shifts[right].start));
}

function dayEntries(interactive) {
  const month = period();
  const list = element('ul', undefined, 'detail-list');
  const currentDay = selected;
  for (const type of shiftsOn(month, selected)) {
    const item = element('li');
    item.append(dot(shifts[type].color));
    if (interactive) {
      const shift = shifts[type];
      item.append(control(shift.label + (shift.free ? '' : ' · ' + shift.start + '–' + shift.end), () => editAssignment(type)));
    } else item.append(shifts[type].label);
    list.append(item);
  }
  for (const [index, [time, name, kind]] of (month.appointments[selected] ?? []).entries()) {
    const item = element('li');
    const label = time + ' · ' + name + (kind === 'alarm' ? ' · ' + t('Alarma') : '');
    item.append(interactive ? control(label, () => editEvent(currentDay, index, kind === 'alarm')) : label);
    list.append(item);
  }
  if (month.photos?.[selected]) {
    const item = element('li');
    item.append(interactive ? control('Ver foto', photoPanel) : t('Foto'));
    list.append(item);
  }
  if (!list.children.length) list.append(element('li', t('Sin turnos ni citas')));
  return list;
}

function dayPanel() {
  const actions = element('div', undefined, 'demo-day-actions');
  actions.append(
    control('Añadir turno', () => editAssignment()),
    control('Añadir cita', () => editEvent(selected)),
    control('Añadir alarma', () => editEvent(selected, undefined, true)),
    control('Foto del día', photoPanel),
  );
  openPanel(selectedDayLabel(), dayEntries(true), actions);
}

function repaint(month, day, replacement) {
  if (paint) lastPaint = { month, day, old:[...(month.assignments[day] ?? [])] };
  month.assignments[day] = replacement;
  renderMonth();
}

function chooseDay(day) {
  selected = day;
  if (!paint) {
    showDay();
    dayPanel();
    return;
  }
  const month = period();
  const assigned = month.assignments[day] ?? [];
  const nextTypes = brush === null ? [] : assigned.includes(brush)
    ? assigned.filter(type => type !== brush)
    : [...assigned, brush];
  repaint(month, day, nextTypes);
  days.querySelector('[data-day="' + day + '"]')?.focus();
}

function renderBrushes() {
  const brushes = get('demo-brushes');
  brushes.hidden = !paint;
  get('demo-agenda').setAttribute('aria-pressed', String(!paint));
  get('demo-paint').setAttribute('aria-pressed', String(paint));
  get('demo-caption').textContent = t(paint
    ? 'Elige un turno y toca las fechas. Toca otra vez para quitarlo.'
    : 'Toca un día para abrir su agenda.');
  if (!paint) return;
  const options = Object.entries(shifts).map(([id, type]) => {
    const item = control(type.label, () => { brush = id; renderBrushes(); });
    item.classList.add('demo-brush');
    item.prepend(dot(type.color));
    item.setAttribute('aria-pressed', String(brush === id));
    return item;
  });
  const eraser = control('Borrador', () => { brush = null; renderBrushes(); });
  eraser.setAttribute('aria-pressed', String(brush === null));
  brushes.replaceChildren(...options, eraser);
  if (lastPaint) brushes.append(control('Deshacer último toque', undoPaint));
}

function renderMonth() {
  const current = period();
  title.textContent = capitalize(monthFormat.format(Date.UTC(current.year, current.month)));
  get('demo-calendars').replaceChildren(dot(active().rules.color), element('span', active().name));
  const minutes = Object.values(current.assignments).flat().reduce((sum, id) => sum + netMinutes(shifts[id]), 0);
  const stats = get('demo-stats');
  stats.textContent = t('{hours} planificadas').replace('{hours}', duration(minutes));
  stats.setAttribute('aria-label', t('Estadísticas') + ' · ' + stats.textContent);
  previous.disabled = monthIndex === 0;
  next.disabled = monthIndex === active().months.length - 1;

  const start = (new Date(Date.UTC(current.year, current.month, 1)).getUTCDay() + 6) % 7;
  const length = new Date(Date.UTC(current.year, current.month + 1, 0)).getUTCDate();
  const cells = Math.ceil((start + length) / 7) * 7;
  const fragment = document.createDocumentFragment();

  for (let index = 0; index < cells; index++) {
    const day = index - start + 1;
    if (day < 1 || day > length) {
      const empty = element('span', undefined, 'day-empty');
      empty.setAttribute('aria-hidden', 'true');
      fragment.append(empty);
      continue;
    }
    const types = shiftsOn(current, day).map(type => shifts[type]);
    const events = current.appointments[day] ?? [];
    const button = element('button', undefined, 'day');
    button.type = 'button';
    button.dataset.day = day;
    button.style.setProperty('--fill', fillFor(types));
    button.setAttribute('aria-label', [
      dayFormat.format(Date.UTC(current.year, current.month, day)),
      ...types.map(type => type.label),
      ...events.map(([time, name]) => time + ' ' + name),
    ].join(', '));
    button.append(element('b', day));
    for (const [time, name] of events.slice(0, 3)) {
      button.append(element('span', time + ' ' + name, 'appointment'));
    }
    if (events.length > 3) button.append(element('span', '+' + (events.length - 3)));
    if (current.photos?.[day]) button.append(element('span', t('Foto'), 'appointment'));
    button.addEventListener('click', () => chooseDay(day));
    fragment.append(button);
  }

  days.replaceChildren(fragment);
  renderBrushes();
  showDay();
}

function moveMonth(index, day = selected) {
  monthIndex = index;
  const month = period();
  selected = Math.min(day, new Date(Date.UTC(month.year, month.month + 1, 0)).getUTCDate());
  renderMonth();
}

function showYear(year = period().year) {
  const navigation = element('div', undefined, 'demo-tools');
  const last = control('Año anterior', () => showYear(year - 1));
  const upcoming = control('Año siguiente', () => showYear(year + 1));
  last.disabled = year === 2026;
  upcoming.disabled = year === 2027;
  navigation.append(last, upcoming);
  const list = element('div', undefined, 'demo-year-grid');
  for (const [index, month] of active().months.entries()) {
    if (month.year !== year) continue;
    const tile = control(capitalize(shortMonth.format(Date.UTC(month.year, month.month))), () => {
      moveMonth(index, 1);
      dialog.close();
    });
    tile.classList.add('demo-year-month');
    const mini = element('span', undefined, 'demo-mini-grid');
    mini.setAttribute('aria-hidden', 'true');
    const start = (new Date(Date.UTC(year, month.month, 1)).getUTCDay() + 6) % 7;
    const end = new Date(Date.UTC(year, month.month + 1, 0)).getUTCDate();
    for (let day = 1 - start; day <= 42 - start; day++) {
      const cell = element('i');
      if (day > 0 && day <= end) {
        const colors = shiftsOn(month, day).map(type => shifts[type]);
        const fill = fillFor(colors);
        if (fill) cell.style.setProperty('--fill', fill);
      } else cell.style.visibility = 'hidden';
      mini.append(cell);
    }
    tile.append(mini);
    list.append(tile);
  }
  openPanel(t('Vista anual') + ' · ' + year, navigation, list);
}

function editor(markup, submit) {
  const form = element('form', undefined, 'demo-form');
  form.innerHTML = markup;
  const labels = document.createTreeWalker(form, NodeFilter.SHOW_TEXT);
  while (labels.nextNode()) {
    const node = labels.currentNode;
    const label = node.nodeValue.trim();
    if (label) node.nodeValue = node.nodeValue.replace(label, t(label));
  }
  const choices = element('div', undefined, 'demo-tools');
  const save = element('button', t('Guardar'), 'demo-tool');
  save.type = 'submit';
  choices.append(save);
  form.append(choices);
  form.addEventListener('submit', event => {
    event.preventDefault();
    submit(new FormData(form), form);
  });
  return [form, choices];
}

function setFields(form, fields) {
  for (const [name, value] of Object.entries(fields)) {
    const field = form.elements.namedItem(name);
    if (!field) continue;
    if (field.type === 'checkbox') field.checked = Boolean(value);
    else field.value = value ?? '';
  }
}

function editAssignment(existing) {
  const month = period();
  const day = selected;
  const [form, choices] = editor('<label class="wide">Tipo de turno<select name="shift" required></select></label>', (values) => {
    const current = (month.assignments[day] ?? []).filter(type => type !== existing);
    repaint(month, day, [...new Set([...current, values.get('shift')])]);
    dialog.close();
  });
  const select = form.elements.namedItem('shift');
  for (const [id, type] of Object.entries(shifts)) select.add(new Option(type.label, id));
  if (existing) {
    select.value = existing;
    choices.append(control('Quitar este turno', () => {
      repaint(month, day, (month.assignments[day] ?? []).filter(type => type !== existing));
      dialog.close();
    }));
  }
  if (!select.options.length) {
    openPanel('Añadir turno', element('p', t('Crea primero un tipo de turno.')), control('Mis turnos', listShifts));
    return;
  }
  openPanel(existing ? 'Cambiar turno' : 'Añadir turno', form);
}

function listShifts() {
  const list = element('ul', undefined, 'demo-list');
  for (const [id, type] of Object.entries(shifts)) {
    const item = element('li');
    const name = element('span');
    name.append(dot(type.color), type.label + (type.free ? ' · ' + t('Sin horas') : ' · ' + type.start + '–' + type.end));
    item.append(name, control('Editar', () => editShift(id)));
    list.append(item);
  }
  openPanel('Mis turnos', control('Crear tipo de turno', () => editShift()), list);
}

function editShift(id) {
  const type = shifts[id] ?? { label:'', color:'#f2df9b', start:'08:00', end:'15:00', unit:'shift', module:60 };
  const [form, choices] = editor(
    '<label class="wide">Nombre<input name="label" required maxlength="40"></label><label>Color<input name="color" type="color"></label>' +
    '<label class="check"><input name="free" type="checkbox"> No suma horas</label>' +
    '<label>Inicio<input name="start" type="time" required></label><label>Fin<input name="end" type="time" required></label>' +
    '<label class="wide check"><input name="split" type="checkbox"> Turno partido</label>' +
    '<label>Segundo inicio<input name="secondStart" type="time"></label><label>Segundo fin<input name="secondEnd" type="time"></label>' +
    '<label>Descanso en minutos<input name="rest" type="number" min="0" max="1439"></label>' +
    '<label class="check"><input name="night" type="checkbox"> Nocturno</label>' +
    '<label>Tarifa de ejemplo (€)<input name="price" type="number" min="0" step=".01"></label>' +
    '<label>Se paga por<select name="unit"><option value="shift">Turno</option><option value="hour">Hora</option><option value="module">Módulo</option></select></label>' +
    '<label>Duración del módulo (min)<input name="module" type="number" min="1" max="1440"></label>',
    (values) => {
      const label = values.get('label').trim();
      const entry = {
        label, color:values.get('color'), start:values.get('start'), end:values.get('end'),
        free:values.has('free'), night:values.has('night'), rest:Number(values.get('rest')),
        price:Number(values.get('price')), unit:values.get('unit'), module:Number(values.get('module')) || 60,
      };
      if (values.has('split')) {
        entry.secondStart = values.get('secondStart');
        entry.secondEnd = values.get('secondEnd');
        if (!entry.secondStart || !entry.secondEnd || entry.secondStart === entry.secondEnd) {
          return notify('Indica el inicio y el fin del segundo tramo.');
        }
        const secondOffset = spanMinutes(entry.start, entry.secondStart);
        if (secondOffset < spanMinutes(entry.start, entry.end) ||
            secondOffset + spanMinutes(entry.secondStart, entry.secondEnd) > 1440) {
          return notify('Los tramos deben estar separados y terminar dentro de las 24 horas desde el inicio.');
        }
      }
      if (!label || entry.start === entry.end || (!entry.free && netMinutes(entry) <= 0)) {
        return notify('Comprueba el nombre, las horas y los minutos de descanso.');
      }
      shifts[id ?? 'custom-' + Date.now()] = entry;
      renderMonth();
      listShifts();
    },
  );
  setFields(form, {...type, split:Boolean(type.secondStart), module:type.module ?? 60});
  const secondFields = ['secondStart', 'secondEnd'].map(name => form.elements.namedItem(name));
  const moduleField = form.elements.namedItem('module');
  function showRelevantFields() {
    for (const field of secondFields) field.closest('label').hidden = !form.elements.namedItem('split').checked;
    moduleField.closest('label').hidden = form.elements.namedItem('unit').value !== 'module';
  }
  form.addEventListener('change', showRelevantFields);
  showRelevantFields();
  if (id) choices.append(control('Eliminar', () => {
    openPanel('Eliminar tipo de turno', element('p', t('¿Quieres eliminar este tipo y sus asignaciones de la demo?')),
      control('Volver', () => editShift(id)), control('Sí, eliminar', () => {
        for (const month of active().months) {
          for (const day of Object.keys(month.assignments)) {
            month.assignments[day] = month.assignments[day].filter(type => type !== id);
          }
        }
        delete shifts[id];
        if (brush === id) brush = Object.keys(shifts)[0] ?? null;
        lastPaint = null;
        renderMonth();
        listShifts();
      }));
  }));
  openPanel(id ? 'Editar turno' : 'Crear tipo de turno', form);
}

function playTone(tone) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return notify('Este navegador no puede reproducir la muestra.');
  tonePlayer ??= new Audio();
  const notes = { soft:[523, 659], classic:[659, 659, 784], bright:[784, 988, 1175] };
  tonePlayer.resume().catch(() => notify('No se pudo reproducir la muestra.'));
  for (const [index, note] of (notes[tone] ?? notes.soft).entries()) {
    const start = tonePlayer.currentTime + index * .19;
    const oscillator = tonePlayer.createOscillator();
    const gain = tonePlayer.createGain();
    oscillator.frequency.value = note;
    gain.gain.setValueAtTime(.15, start);
    gain.gain.exponentialRampToValueAtTime(.001, start + .17);
    oscillator.connect(gain).connect(tonePlayer.destination);
    oscillator.start(start);
    oscillator.stop(start + .18);
  }
  notify('Has escuchado una muestra. La demo no programa avisos.');
}

function editEvent(day, index, alarm = false) {
  const current = period();
  const saved = current.appointments[day]?.[index];
  const [form, choices] = editor(
    '<label class="wide">Título<input name="name" required maxlength="80"></label>' +
    '<label>Fecha<input name="date" type="date" min="2026-01-01" max="2027-12-31" required></label>' +
    '<label>Hora<input name="time" type="time" required></label>' +
    '<label>Recordatorio<select name="notice"><option value="">Sin recordatorio</option><option value="0">En el momento</option><option value="5">5 min antes</option><option value="15">15 min antes</option><option value="30">30 min antes</option><option value="60">60 min antes</option><option value="120">120 min antes</option><option value="1440">1 día antes</option></select></label>' +
    '<label>Sonido<select name="tone"><option value="soft">Suave</option><option value="classic">Clásico</option><option value="bright">Intenso</option></select></label>',
    (values) => {
      const [year, month, dayOfMonth] = values.get('date').split('-').map(Number);
      const target = active().months.findIndex(entry => entry.year === year && entry.month === month - 1);
      const name = values.get('name').trim();
      if (target < 0 || !name) return notify('Elige una fecha disponible y escribe un título.');
      if (saved) current.appointments[day].splice(index, 1);
      const targetMonth = active().months[target];
      const events = targetMonth.appointments[dayOfMonth] ??= [];
      events.push([values.get('time'), name, alarm ? 'alarm' : 'appointment', values.get('notice'), values.get('tone')]);
      events.sort((left, right) => left[0].localeCompare(right[0]));
      monthIndex = target;
      selected = dayOfMonth;
      renderMonth();
      dialog.close();
    },
  );
  setFields(form, {
    name:saved?.[1], date:isoDay(current, day), time:saved?.[0] ?? '17:00',
    notice:saved?.[3] ?? (alarm ? '0' : ''), tone:saved?.[4] ?? 'soft',
  });
  const tone = form.elements.namedItem('tone');
  const reminder = form.elements.namedItem('notice');
  if (alarm) reminder.options[0].remove();
  const preview = control('Escuchar tono', () => playTone(tone.value));
  const showTone = () => {
    tone.closest('label').hidden = !alarm && reminder.value === '';
    preview.hidden = tone.closest('label').hidden;
  };
  reminder.addEventListener('change', showTone);
  showTone();
  choices.append(preview);
  if (saved) choices.append(control('Eliminar', () => {
    current.appointments[day].splice(index, 1);
    renderMonth();
    dialog.close();
  }));
  openPanel(alarm ? 'Alarma' : 'Cita personal', form,
    element('p', t('Aquí puedes escuchar los tonos. En la app puedes programar avisos y elegir un sonido propio.')));
}

function photoPanel() {
  const month = period();
  const day = selected;
  const photos = month.photos ??= {};
  const actions = element('div', undefined, 'demo-tools');
  const current = photos[day];
  const preview = element('div', t(current === 2 ? 'Imagen de ejemplo 2' : 'Imagen de ejemplo 1'), 'demo-photo');
  preview.hidden = !current;
  if (current === 2) preview.style.background = 'linear-gradient(160deg,#d0bde9 30%,#aed9eb 30% 65%,#c9dda9 65%)';
  actions.append(control(current ? 'Cambiar imagen de ejemplo' : 'Añadir imagen de ejemplo', () => {
    photos[day] = current === 1 ? 2 : 1;
    renderMonth();
    photoPanel();
  }));
  if (current) actions.append(control('Quitar foto', () => {
    delete photos[day];
    renderMonth();
    photoPanel();
  }));
  openPanel('Foto del día', element('p', t('La app permite elegir una foto o hacerla con la cámara. En la demo puedes probar con una imagen de ejemplo.')), preview, actions);
}

function switchCalendar(index) {
  calendarIndex = index;
  shifts = active().types;
  lastPaint = null;
  brush = Object.keys(shifts)[0] ?? null;
  paint = false;
  moveMonth(monthIndex);
}

function listCalendars() {
  const list = element('ul', undefined, 'demo-list');
  for (const [index, calendar] of calendars.entries()) {
    const item = element('li');
    const name = element('span');
    const open = control(calendar.name, () => {
      switchCalendar(index);
      dialog.close();
    });
    open.setAttribute('aria-pressed', String(index === calendarIndex));
    name.append(dot(calendar.rules.color), open);
    item.append(name, control('Editar', () => editCalendar(index)));
    list.append(item);
  }
  const tools = element('div', undefined, 'demo-tools');
  tools.append(control('Crear calendario', () => editCalendar()), control('Guardar calendario (.ics)', exportPanel));
  openPanel('Mis calendarios', list, tools);
}

function editCalendar(index) {
  const existing = calendars[index];
  const savedRules = existing?.rules ?? defaultRules;
  const holidays = new Set(savedRules.holidays);
  const [form, choices] = editor(
    '<label class="wide">Nombre<input name="name" required maxlength="32"></label><label>Color<input type="color" name="color"></label>' +
    '<label>Plantilla<select name="template"><option value="general">General</option><option value="nursing">Sanidad · Enfermería</option><option value="medical">Sanidad · Medicina</option><option value="hospitality">Hostelería</option><option value="logistics">Logística</option><option value="custom">Personalizado</option></select></label>' +
    '<p class="wide">Cómputo por 10 h nocturnas</p><label>Horas<input name="creditHours" type="number" min="0" max="50" required></label><label>Minutos<input name="creditMinutes" type="number" min="0" max="59" required></label>' +
    '<label>Cómo se paga el extra<select name="bonusMode"><option value="none">Sin extra</option><option value="shift">Importe fijo por turno</option><option value="hour">Importe por hora trabajada</option><option value="relative">Según el precio del turno</option></select></label>' +
    '<label><span id="demo-bonus-label">Euros extra por turno</span><input name="bonus" type="number" min="0" step=".01"></label>' +
    '<label>Festivo<input name="holiday" type="date"></label>' +
    '<label class="check"><input name="sunday" type="checkbox"> Aplicar extra los domingos</label>',
    (values) => {
      const name = values.get('name').trim();
      if (!name) return notify('Escribe un nombre para el calendario.');
      const credit = Number(values.get('creditHours')) * 60 + Number(values.get('creditMinutes'));
      if (credit > 3000) return notify('El cómputo no puede superar las 50 horas.');
      if (values.get('holiday')) holidays.add(values.get('holiday'));
      const rules = { color:values.get('color'), template:values.get('template'), credit,
        bonus:Number(values.get('bonus')), bonusMode:values.get('bonusMode'), holidays:[...holidays], sunday:values.has('sunday') };
      if (existing) {
        existing.name = name;
        existing.rules = rules;
      } else {
        const choicesByTemplate = {
          general:Object.keys(seedShifts), nursing:['morning','afternoon','night','off'],
          medical:['morning','duty','night','off'], hospitality:['morning','afternoon','off'],
          logistics:['morning','afternoon','night','off'], custom:[],
        };
        const types = Object.fromEntries(choicesByTemplate[rules.template].map(key => [key, {...seedShifts[key]}]));
        calendars.push({ name, rules, types, months:months.map(month => ({
          year:month.year, month:month.month, selected:month.selected, assignments:{}, appointments:{},
        })) });
        switchCalendar(calendars.length - 1);
      }
      renderMonth();
      listCalendars();
    },
  );
  setFields(form, {...savedRules, name:existing?.name, creditHours:Math.floor(savedRules.credit / 60), creditMinutes:savedRules.credit % 60});
  const list = element('div', undefined, 'demo-tools');
  const holidayInput = form.elements.namedItem('holiday');
  const addHoliday = control('Añadir festivo', () => {
    if (!holidayInput.value) return holidayInput.focus();
    holidays.add(holidayInput.value);
    holidayInput.value = '';
    listHolidays();
  });
  function listHolidays() {
    list.replaceChildren(addHoliday, ...[...holidays].sort().map(date => {
      const button = control(date + ' ×', () => { holidays.delete(date); listHolidays(); });
      button.setAttribute('aria-label', t('Quitar festivo') + ' ' + date);
      return button;
    }));
  }
  const bonusMode = form.elements.namedItem('bonusMode');
  const bonus = form.elements.namedItem('bonus');
  const bonusLabel = form.querySelector('#demo-bonus-label');
  function refreshBonus() {
    const labels = { shift:'Euros extra por turno', hour:'Euros extra por hora', relative:'Euros extra por cada 100 €' };
    bonus.closest('label').hidden = bonusMode.value === 'none';
    bonus.disabled = bonusMode.value === 'none';
    bonus.step = bonusMode.value === 'relative' ? '1' : '.01';
    bonus.max = bonusMode.value === 'relative' ? '500' : '';
    bonusLabel.textContent = t(labels[bonusMode.value] ?? labels.shift);
  }
  listHolidays();
  form.insertBefore(list, choices);
  bonusMode.addEventListener('change', refreshBonus);
  refreshBonus();
  if (existing && calendars.length > 1) choices.append(control('Eliminar calendario', () => {
    openPanel('Eliminar calendario', element('p', t('¿Quieres quitar {name} de la demo?').replace('{name}', '«' + existing.name + '»')),
      control('Volver', () => editCalendar(index)), control('Sí, eliminar', () => {
        calendars.splice(index, 1);
        switchCalendar(0);
        listCalendars();
      }));
  }));
  openPanel(existing ? 'Editar calendario y reglas' : 'Crear calendario', form,
    element('p', t('Las cifras son ejemplos. Cada calendario puede tener sus propias reglas de noches y festivos.')));
}

function netMinutes(type) {
  if (type.free) return 0;
  const split = type.secondStart ? spanMinutes(type.secondStart, type.secondEnd) : 0;
  return Math.max(0, spanMinutes(type.start, type.end) + split - (type.rest ?? 0));
}

function statsPanel() {
  const current = period();
  const [form] = editor(
    '<label>Periodo<select name="scope"><option value="month">Mes visible</option><option value="year">Año visible</option><option value="range">Rango de fechas</option></select></label>' +
    '<label>Gráfica<select name="metric"><option value="minutes">Horas</option><option value="money">Importe</option></select></label>' +
    '<label>Desde<input type="date" name="start" min="2026-01-01" max="2027-12-31"></label>' +
    '<label>Hasta<input type="date" name="end" min="2026-01-01" max="2027-12-31"></label>',
    () => render(),
  );
  form.lastElementChild.remove();
  setFields(form, { start:'2026-11-01', end:'2027-01-31' });
  const result = element('div');
  form.addEventListener('change', render);

  function render() {
    const scope = form.elements.namedItem('scope').value;
    const metric = form.elements.namedItem('metric').value;
    const start = form.elements.namedItem('start');
    const end = form.elements.namedItem('end');
    start.disabled = end.disabled = scope !== 'range';
    if (scope === 'range' && (!start.value || !end.value || start.value > end.value)) {
      result.replaceChildren(element('p', t('Elige un rango válido.')));
      return;
    }
    const rows = new Map();
    const rules = active().rules;
    for (const month of active().months) {
      if ((scope === 'month' && month !== current) || (scope === 'year' && month.year !== current.year)) continue;
      for (const [day, ids] of Object.entries(month.assignments)) {
        const date = isoDay(month, Number(day));
        if (scope === 'range' && (date < start.value || date > end.value)) continue;
        for (const id of ids) {
          const type = shifts[id];
          if (!type) continue;
          const row = rows.get(id) ?? { type, minutes:0, credit:0, money:0 };
          const minutes = netMinutes(type);
          const isHoliday = rules.holidays.includes(date) || (rules.sunday && new Date(date).getUTCDay() === 0);
          row.minutes += minutes;
          row.credit += type.night ? Math.round(minutes * rules.credit / 600) : minutes;
          if (!type.free) {
            const base = type.price * (type.unit === 'hour' ? minutes / 60 : type.unit === 'module' ? minutes / type.module : 1);
            const bonus = !isHoliday || rules.bonusMode === 'none' ? 0
              : rules.bonusMode === 'hour' ? rules.bonus * minutes / 60
              : rules.bonusMode === 'relative' ? rules.bonus * base / 100
              : rules.bonus;
            row.money += base + bonus;
          }
          rows.set(id, row);
        }
      }
    }
    const values = [...rows.values()];
    const total = values.reduce((sum, row) => ({
      minutes:sum.minutes + row.minutes, credit:sum.credit + row.credit, money:sum.money + row.money,
    }), { minutes:0, credit:0, money:0 });
    const heading = element('p', t('{hours} planificadas · {pay} estimados')
      .replace('{hours}', duration(total.minutes)).replace('{pay}', euros.format(total.money)) +
      (total.credit === total.minutes ? '' : ' · ' + t('{hours} computadas').replace('{hours}', duration(total.credit))));
    const chart = element('div', undefined, 'demo-chart');
    const max = Math.max(1, ...values.map(row => row[metric]));
    for (const row of values) {
      const line = element('div', undefined, 'demo-chart-row');
      const labels = element('span');
      labels.append(element('b', row.type.label), element('span', duration(row.minutes) + ' · ' + euros.format(row.money)));
      const track = element('span', undefined, 'demo-chart-track');
      const bar = element('i');
      bar.style.width = row[metric] / max * 100 + '%';
      bar.style.backgroundColor = row.type.color;
      track.append(bar);
      line.append(labels, track);
      chart.append(line);
    }
    result.replaceChildren(heading, chart);
  }
  render();
  openPanel('Estadísticas', form, result, element('p', t('Importes ficticios. Las citas no se cuentan como horas de trabajo.')));
}

function icsText(value) {
  return String(value).replace(/[\\;,]/g, character => '\\' + character).replace(/\r?\n/g, '\\n');
}

function exportCalendar() {
  const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Shift & More//Demo web//ES',
    'CALSCALE:GREGORIAN','X-WR-CALNAME:' + icsText(active().name)];
  const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
  const localTime = (date, minute) => new Date(Date.parse(date + 'T00:00:00Z') + minute * 60000)
    .toISOString().replace(/[-:]|\.\d{3}Z/g, '');
  let event = 0;
  function append(label, date, start, end) {
    lines.push('BEGIN:VEVENT', 'UID:demo-' + (++event) + '@shift-and-more', 'DTSTAMP:' + stamp, 'SUMMARY:' + icsText(label));
    if (start === null) {
      lines.push('DTSTART;VALUE=DATE:' + date.replace(/-/g, ''));
    } else {
      lines.push('DTSTART:' + localTime(date, start));
      if (end !== null) lines.push('DTEND:' + localTime(date, end));
    }
    lines.push('END:VEVENT');
  }
  for (const month of active().months) {
    for (const [day, ids] of Object.entries(month.assignments)) {
      const date = isoDay(month, Number(day));
      for (const id of ids) {
        const type = shifts[id];
        if (!type) continue;
        const start = clockMinutes(type.start);
        append(type.label, date, type.free ? null : start, start + spanMinutes(type.start, type.end));
        if (type.secondStart && !type.free) {
          const second = start + spanMinutes(type.start, type.secondStart);
          append(type.label, date, second, second + spanMinutes(type.secondStart, type.secondEnd));
        }
      }
    }
    for (const [day, events] of Object.entries(month.appointments)) {
      for (const [time, name] of events) append(name, isoDay(month, Number(day)), clockMinutes(time), null);
    }
  }
  lines.push('END:VCALENDAR');
  const url = URL.createObjectURL(new Blob([lines.join('\r\n') + '\r\n'], { type:'text/calendar;charset=utf-8' }));
  const link = element('a');
  link.href = url;
  link.download = 'shift-and-more-ejemplo.ics';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  notify('Archivo .ics generado.');
}

function exportPanel() {
  openPanel('Exportar calendario', element('p', t('Descarga los turnos y citas del calendario de ejemplo en un archivo .ics. Puedes importarlo en Google Calendar u Outlook.')),
    control('Descargar .ics', exportCalendar));
}

previous.addEventListener('click', () => {
  if (monthIndex > 0) moveMonth(monthIndex - 1);
  if (previous.disabled) next.focus();
});
next.addEventListener('click', () => {
  if (monthIndex < active().months.length - 1) moveMonth(monthIndex + 1);
  if (next.disabled) previous.focus();
});
get('demo-agenda').addEventListener('click', () => { paint = false; renderMonth(); });
get('demo-paint').addEventListener('click', () => { paint = true; renderMonth(); });
function undoPaint() {
  if (!lastPaint) return;
  const {month,day,old} = lastPaint;
  lastPaint = null;
  month.assignments[day] = old;
  renderMonth();
}
get('demo-calendars').addEventListener('click', listCalendars);
get('demo-shifts').addEventListener('click', listShifts);
get('demo-year').addEventListener('click', () => showYear());
get('demo-today').addEventListener('click', () => {
  const now = new Date();
  const index = active().months.findIndex(month => month.year === now.getFullYear() && month.month === now.getMonth());
  if (index < 0) return moveMonth(11, 16);
  monthIndex = index;
  selected = now.getDate();
  renderMonth();
});
get('demo-stats').addEventListener('click', statsPanel);
renderMonth();
