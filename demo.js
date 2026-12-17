let shifts = {
  morning: { label: 'Mañana', color: '#f2df9b' },
  afternoon: { label: 'Tarde', color: '#aed9eb' },
  night: { label: 'Noche', color: '#d0bde9' },
  off: { label: 'Libre', color: '#c9dda9' },
  duty: { label: 'Guardia', color: '#edb7d1' },
};

const months = [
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

const monthFormat = new Intl.DateTimeFormat('es-ES', { month:'long', year:'numeric', timeZone:'UTC' });
const dayFormat = new Intl.DateTimeFormat('es-ES', { weekday:'long', day:'numeric', month:'long', timeZone:'UTC' });
const euros = new Intl.NumberFormat('es-ES', { style:'currency', currency:'EUR' });
const get = id => document.getElementById(id);
const title = get('month-title');
const days = get('calendar-days');
const detail = get('day-detail');
const previous = get('previous');
const next = get('next');
const dialog = get('demo-dialog');
const dialogContent = get('dialog-content');
const defaultRules = { credit:600, bonus:0, sunday:false, holiday:'', template:'general', color:'#315d4c' };
const seedShifts = structuredClone(shifts);
const calendars = [{ name:'Calendario de ejemplo', months, types:shifts, rules:{...defaultRules} }];
let calendarIndex = 0;
let monthIndex = 1;
let selected = 16;
let paint = false;
let brush = 'night';
let history = [];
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
  const button = element('button', label, 'demo-tool');
  button.type = 'button';
  button.addEventListener('click', action);
  return button;
}

function notify(message) {
  get('demo-feedback').textContent = message;
}

function openPanel(heading, ...children) {
  get('dialog-title').textContent = heading;
  dialogContent.replaceChildren(...children);
  notify('');
  if (!dialog.open) dialog.showModal();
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
  const month = period();
  for (const button of days.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.day) === selected));
  }
  const heading = element('strong', capitalize(dayFormat.format(Date.UTC(month.year, month.month, selected))));
  const list = element('ul', undefined, 'detail-list');
  const currentDay = selected;
  for (const type of month.assignments[selected] ?? []) {
    const item = element('li');
    const edit = element('button', shifts[type].label);
    edit.type = 'button';
    edit.addEventListener('click', () => editAssignment(type));
    item.append(dot(shifts[type].color), edit);
    list.append(item);
  }
  for (const [index, [time, name, kind]] of (month.appointments[selected] ?? []).entries()) {
    const item = element('li');
    const edit = element('button', time + ' · ' + name + (kind === 'alarm' ? ' · Alarma' : ''));
    edit.type = 'button';
    edit.addEventListener('click', () => editEvent(currentDay, index, kind === 'alarm'));
    item.append(edit);
    list.append(item);
  }
  if (month.photos?.[selected]) {
    const item = element('li');
    item.append(control('Ver foto', photoPanel));
    list.append(item);
  }
  if (!list.children.length) list.append(element('li', 'Sin turnos ni citas'));
  detail.replaceChildren(heading, list);
}

function repaint(month, day, replacement) {
  history.push({ month, day, old:[...(month.assignments[day] ?? [])] });
  month.assignments[day] = replacement;
  renderMonth();
}

function chooseDay(day) {
  selected = day;
  if (!paint) return showDay();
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
  get('demo-undo').disabled = history.length === 0;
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
}

function renderMonth() {
  const current = period();
  title.textContent = capitalize(monthFormat.format(Date.UTC(current.year, current.month)));
  get('demo-calendars').textContent = active().name;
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
    const types = (current.assignments[day] ?? []).map(type => shifts[type]).filter(Boolean);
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
    if (events.length) button.append(element('span', events[0][1], 'appointment'));
    if (current.photos?.[day]) button.append(element('span', 'Foto', 'appointment'));
    button.addEventListener('click', () => chooseDay(day));
    fragment.append(button);
  }

  days.replaceChildren(fragment);
  renderBrushes();
  showDay();
}

function moveMonth(index) {
  monthIndex = index;
  selected = period().selected;
  renderMonth();
}

function showYear() {
  const list = element('div', undefined, 'demo-tools');
  for (const [index, month] of active().months.entries()) {
    list.append(control(capitalize(monthFormat.format(Date.UTC(month.year, month.month))), () => {
      moveMonth(index);
      dialog.close();
    }));
  }
  openPanel('Vista anual', element('p', 'Elige uno de los meses disponibles en la demo.'), list);
}

function editor(markup, submit) {
  const form = element('form', undefined, 'demo-form');
  form.innerHTML = markup;
  const choices = element('div', undefined, 'demo-tools');
  const save = element('button', 'Guardar', 'demo-tool');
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
    openPanel('Añadir turno', element('p', 'Crea primero un tipo de turno.'), control('Mis turnos', listShifts));
    return;
  }
  openPanel(existing ? 'Cambiar turno' : 'Añadir turno', form);
}

function listShifts() {
  const list = element('ul', undefined, 'demo-list');
  for (const [id, type] of Object.entries(shifts)) {
    const item = element('li');
    const name = element('span');
    name.append(dot(type.color), type.label + (type.free ? ' · Sin horas' : ' · ' + type.start + '–' + type.end));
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
  if (id) choices.append(control('Eliminar', () => {
    openPanel('Eliminar tipo de turno', element('p', '¿Quieres eliminar este tipo y sus asignaciones de la demo?'),
      control('Volver', () => editShift(id)), control('Sí, eliminar', () => {
        for (const month of active().months) {
          for (const day of Object.keys(month.assignments)) {
            month.assignments[day] = month.assignments[day].filter(type => type !== id);
          }
        }
        delete shifts[id];
        if (brush === id) brush = Object.keys(shifts)[0] ?? null;
        history = [];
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
    '<label>Fecha<input name="date" type="date" min="2026-11-01" max="2027-01-31" required></label>' +
    '<label>Hora<input name="time" type="time" required></label>' +
    '<label>Recordatorio<select name="notice"><option value="">Sin recordatorio</option><option value="0">En el momento</option><option value="10">10 minutos antes</option><option value="30">30 minutos antes</option></select></label>' +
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
  choices.append(control('Escuchar tono', () => playTone(form.elements.namedItem('tone').value)));
  if (saved) choices.append(control('Eliminar', () => {
    current.appointments[day].splice(index, 1);
    renderMonth();
    dialog.close();
  }));
  openPanel(alarm ? 'Alarma' : 'Cita personal', form,
    element('p', 'Aquí puedes escuchar los tonos. En la app puedes programar avisos y elegir un sonido propio.'));
}

function photoPanel() {
  const month = period();
  const day = selected;
  const photos = month.photos ??= {};
  const actions = element('div', undefined, 'demo-tools');
  const current = photos[day];
  const preview = element('div', current === 2 ? 'Imagen de ejemplo 2' : 'Imagen de ejemplo 1', 'demo-photo');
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
  openPanel('Foto del día', element('p', 'La app permite elegir una foto o hacerla con la cámara. En la demo puedes probar con una imagen de ejemplo.'), preview, actions);
}

function switchCalendar(index) {
  calendarIndex = index;
  shifts = active().types;
  history = [];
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
  openPanel('Mis calendarios', control('Crear calendario', () => editCalendar()), list);
}

function editCalendar(index) {
  const existing = calendars[index];
  const [form, choices] = editor(
    '<label class="wide">Nombre<input name="name" required maxlength="32"></label><label>Color<input type="color" name="color"></label>' +
    '<label>Plantilla<select name="template"><option value="general">General</option><option value="nursing">Sanidad · Enfermería</option><option value="medical">Sanidad · Medicina</option><option value="hospitality">Hostelería</option><option value="logistics">Logística</option><option value="custom">Personalizado</option></select></label>' +
    '<label>Minutos computados por 10 h de noche<input name="credit" type="number" min="0" max="3000"></label>' +
    '<label>Extra por turno festivo (€)<input name="bonus" type="number" min="0" step=".01"></label>' +
    '<label>Fecha festiva de ejemplo<input name="holiday" type="date"></label>' +
    '<label class="check"><input name="sunday" type="checkbox"> Aplicar extra los domingos</label>',
    (values) => {
      const name = values.get('name').trim();
      if (!name) return notify('Escribe un nombre para el calendario.');
      const rules = { color:values.get('color'), template:values.get('template'), credit:Number(values.get('credit')),
        bonus:Number(values.get('bonus')), holiday:values.get('holiday'), sunday:values.has('sunday') };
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
  setFields(form, {...(existing?.rules ?? defaultRules), name:existing?.name});
  if (existing && calendars.length > 1) choices.append(control('Eliminar calendario', () => {
    openPanel('Eliminar calendario', element('p', '¿Quieres quitar «' + existing.name + '» de la demo?'),
      control('Volver', () => editCalendar(index)), control('Sí, eliminar', () => {
        calendars.splice(index, 1);
        switchCalendar(0);
        listCalendars();
      }));
  }));
  openPanel(existing ? 'Editar calendario y reglas' : 'Crear calendario', form,
    element('p', 'Las cifras son ejemplos. Cada calendario puede tener sus propias reglas de noches y festivos.'));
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
    '<label>Desde<input type="date" name="start" min="2026-11-01" max="2027-01-31"></label>' +
    '<label>Hasta<input type="date" name="end" min="2026-11-01" max="2027-01-31"></label>',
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
      result.replaceChildren(element('p', 'Elige un rango válido.'));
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
          const isHoliday = rules.holiday === date || (rules.sunday && new Date(date).getUTCDay() === 0);
          row.minutes += minutes;
          row.credit += type.night ? Math.round(minutes * rules.credit / 600) : minutes;
          if (!type.free) row.money += type.price * (type.unit === 'hour' ? minutes / 60 : type.unit === 'module' ? minutes / type.module : 1) + (isHoliday ? rules.bonus : 0);
          rows.set(id, row);
        }
      }
    }
    const values = [...rows.values()];
    const total = values.reduce((sum, row) => ({
      minutes:sum.minutes + row.minutes, credit:sum.credit + row.credit, money:sum.money + row.money,
    }), { minutes:0, credit:0, money:0 });
    const heading = element('p', duration(total.minutes) + ' planificadas · ' + euros.format(total.money) + ' estimados' +
      (total.credit === total.minutes ? '' : ' · ' + duration(total.credit) + ' computadas'));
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
  openPanel('Estadísticas', form, result, element('p', 'Importes ficticios. Las citas no se cuentan como horas de trabajo.'));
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

function showHelp() {
  const topics = [
    ['Recorrer el calendario', showYear], ['Calendarios y reglas', listCalendars],
    ['Editar tipos de turno', listShifts], ['Pintar días', () => { paint = true; renderBrushes(); dialog.close(); }],
    ['Citas y recordatorios', () => editEvent(selected)], ['Alarmas y tonos', () => editEvent(selected, undefined, true)],
    ['Fotos del día', photoPanel], ['Estadísticas', statsPanel], ['Exportar .ics', exportPanel],
  ];
  const menu = element('div', undefined, 'demo-tools');
  for (const [label, action] of topics) menu.append(control(label, action));
  openPanel('Ayuda de la demo', element('p', 'Elige qué quieres probar. Los datos son ficticios y los cambios se descartan al recargar la web.'), menu);
}

function exportPanel() {
  openPanel('Exportar calendario', element('p', 'Descarga los turnos y citas del calendario de ejemplo en un archivo .ics. Puedes importarlo en Google Calendar u Outlook.'),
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
get('demo-agenda').addEventListener('click', () => { paint = false; renderBrushes(); });
get('demo-paint').addEventListener('click', () => { paint = true; renderBrushes(); });
get('demo-undo').addEventListener('click', () => {
  if (!history.length) return;
  const {month,day,old} = history.pop();
  month.assignments[day] = old;
  renderMonth();
});
get('demo-help').addEventListener('click', showHelp);
get('demo-calendars').addEventListener('click', listCalendars);
get('demo-shifts').addEventListener('click', listShifts);
get('demo-year').addEventListener('click', showYear);
get('demo-stats').addEventListener('click', statsPanel);
get('demo-export').addEventListener('click', exportPanel);
get('demo-add-shift').addEventListener('click', () => editAssignment());
get('demo-appointment').addEventListener('click', () => editEvent(selected));
get('demo-alarm').addEventListener('click', () => editEvent(selected, undefined, true));
get('demo-photo').addEventListener('click', photoPanel);
renderMonth();
