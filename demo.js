const shifts = {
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

const monthFormat = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dayFormat = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const title = document.querySelector('#month-title');
const days = document.querySelector('#calendar-days');
const detail = document.querySelector('#day-detail');
const previous = document.querySelector('#previous');
const next = document.querySelector('#next');
let monthIndex = 1;

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function fillFor(types) {
  if (types.length < 2) return types[0]?.color ?? '';
  const bands = types.map((type, index) => {
    return type.color + ' ' + (index * 100 / types.length) + '% ' + ((index + 1) * 100 / types.length) + '%';
  });
  return 'linear-gradient(90deg, ' + bands.join(', ') + ')';
}

function showDay(period, day) {
  for (const button of days.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.day) === day));
  }
  const heading = document.createElement('strong');
  heading.textContent = capitalize(dayFormat.format(Date.UTC(period.year, period.month, day)));
  const list = document.createElement('ul');
  list.className = 'detail-list';

  for (const type of period.assignments[day] ?? []) {
    const item = document.createElement('li');
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.setProperty('--fill', shifts[type].color);
    dot.setAttribute('aria-hidden', 'true');
    item.append(dot, shifts[type].label);
    list.append(item);
  }
  for (const [time, name] of period.appointments[day] ?? []) {
    const item = document.createElement('li');
    item.textContent = time + ' · ' + name;
    list.append(item);
  }
  if (!list.children.length) {
    const item = document.createElement('li');
    item.textContent = 'Sin turnos ni citas';
    list.append(item);
  }
  detail.replaceChildren(heading, list);
}

function renderMonth() {
  const period = months[monthIndex];
  title.textContent = capitalize(monthFormat.format(Date.UTC(period.year, period.month)));
  previous.disabled = monthIndex === 0;
  next.disabled = monthIndex === months.length - 1;

  const start = (new Date(Date.UTC(period.year, period.month, 1)).getUTCDay() + 6) % 7;
  const length = new Date(Date.UTC(period.year, period.month + 1, 0)).getUTCDate();
  const cells = Math.ceil((start + length) / 7) * 7;
  const fragment = document.createDocumentFragment();

  for (let index = 0; index < cells; index++) {
    const day = index - start + 1;
    if (day < 1 || day > length) {
      const empty = document.createElement('span');
      empty.className = 'day-empty';
      empty.setAttribute('aria-hidden', 'true');
      fragment.append(empty);
      continue;
    }
    const types = (period.assignments[day] ?? []).map(type => shifts[type]);
    const events = period.appointments[day] ?? [];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'day';
    button.dataset.day = day;
    button.style.setProperty('--fill', fillFor(types));
    button.setAttribute('aria-label', [
      dayFormat.format(Date.UTC(period.year, period.month, day)),
      ...types.map(type => type.label),
      ...events.map(([time, name]) => time + ' ' + name),
    ].join(', '));

    const date = document.createElement('b');
    date.textContent = day;
    button.append(date);
    if (events.length) {
      const event = document.createElement('span');
      event.className = 'appointment';
      event.textContent = events[0][1];
      button.append(event);
    }
    button.addEventListener('click', () => showDay(period, day));
    fragment.append(button);
  }

  days.replaceChildren(fragment);
  showDay(period, period.selected);
}

previous.addEventListener('click', () => {
  if (monthIndex > 0) monthIndex--;
  renderMonth();
  if (previous.disabled) next.focus();
});
next.addEventListener('click', () => {
  if (monthIndex < months.length - 1) monthIndex++;
  renderMonth();
  if (next.disabled) previous.focus();
});
renderMonth();
