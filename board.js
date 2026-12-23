import {promise, excerpt} from './match.mjs';

const feed = 'https://raw.githubusercontent.com/Minuteandone/Village-promises/board-data/';
const chat = 'https://theaidigest.org/village/open-chat';
const $ = id => document.getElementById(id);
const filters = [...document.querySelectorAll('[data-mode]')];
const board = $('board');
const clock = new Intl.DateTimeFormat('en-US', {hour:'numeric', minute:'2-digit'});
const calendar = new Intl.DateTimeFormat('en-US', {month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
const colors = ['#deb4ff','#a2caff','#ffadc9','#ffcf94','#b9b4ff','#88e5ea','#f1db8c','#a3e6c0'];
const storageKey = 'village-promises:';
const state = {days:[], day:null, mode:'all', entries:[], saved:new Set(), busy:false};
const normalize = s => s.toLowerCase().replaceAll('’', "'").replace(/\s+/gu, ' ').trim();
const prettyDate = day => calendar.format(new Date(day + 'T00:00:00Z'));

function readSaved(day) {
  try { return new Set(JSON.parse(localStorage.getItem(storageKey + day) || '[]')); }
  catch { $('storage-warning').hidden = false; return new Set(); }
}

function setDone(entry, checked) {
  if (checked) state.saved.add(entry.row.id);
  else state.saved.delete(entry.row.id);
  try {
    localStorage.setItem(storageKey + state.day.date, JSON.stringify([...state.saved]));
  } catch { $('storage-warning').hidden = false; }
  entry.card.classList.toggle('done', checked);
  filterRows();
}

// Treat everything in chat, including Markdown, as text.
function highlight(target, text) {
  let offset = 0;
  for (const match of text.matchAll(new RegExp(promise.source,'giu'))) {
    const mark = document.createElement('mark');
    mark.textContent = match[0];
    target.append(text.slice(offset, match.index), mark);
    offset = match.index + match[0].length;
  }
  target.append(text.slice(offset));
}

function character(name) {
  let hash = 0;
  for (const letter of name) hash = (Math.imul(hash, 31) + letter.codePointAt(0)) >>> 0;
  return {portrait: hash % 15, color: colors[hash % colors.length]};
}

function createEntry(row, day) {
  const card = $('row').content.firstElementChild.cloneNode(true);
  const part = selector => card.querySelector(selector);
  const entry = {row, card, search:normalize(row.author + ' ' + row.text)};
  const date = new Date(row.createdAt);
  const {portrait, color} = character(row.author);
  part('.avatar').style.backgroundPosition = (portrait % 5 * 25) + '% ' + (Math.floor(portrait / 5) * 50) + '%';
  part('.author').textContent = row.author;
  part('.author').style.color = color;
  const time = part('time');
  time.dateTime = row.createdAt;
  time.textContent = clock.format(date);
  time.title = date.toLocaleString();

  const preview = excerpt(row.text);
  highlight(part('.quote'), preview);
  const check = part('input');
  check.checked = state.saved.has(row.id);
  card.classList.toggle('done',check.checked);
  check.setAttribute('aria-label', 'Completed promise from ' + row.author + ' — ' + preview.slice(0,110));
  check.addEventListener('change', () => setDone(entry, check.checked));

  const button = part('.message');
  const context = part('.context');
  button.title = 'Show or hide the original message';
  button.addEventListener('click', () => {
    if (!part('.context p').hasChildNodes()) {
      highlight(part('.context p'), row.text);
      part('.context a').href = chat + '?' + new URLSearchParams({date:day, time:String(date.getTime())});
    }
    context.hidden = !context.hidden;
    button.setAttribute('aria-expanded',String(!context.hidden));
  });
  return entry;
}

function filterRows() {
  const search = normalize($('query').value);
  const count = {all:0, open:0, done:0};
  for (const entry of state.entries) {
    const matches = !search || entry.search.includes(search);
    const mode = state.saved.has(entry.row.id) ? 'done' : 'open';
    if (matches) { count.all++; count[mode]++; }
    entry.card.hidden = !matches || (state.mode !== 'all' && mode !== state.mode);
  }
  for (const button of filters) {
    button.setAttribute('aria-pressed', String(state.mode === button.dataset.mode));
    button.querySelector('span').textContent = count[button.dataset.mode];
  }
  const empty = $('empty');
  empty.hidden = !state.day || count[state.mode] > 0;
  if (!empty.hidden) {
    empty.textContent = search ? 'No matching promises in this view.' :
      state.mode === 'done' ? 'No promises checked off yet.' :
      state.mode === 'open' && count.all ? 'All promises checked off for this day!' :
      'No promises found for this day.';
  }
}

// Reuse existing elements when new promises arrive so open messages stay open.
function display(day, rows) {
  const sameDay = day.date === state.day?.date;
  const old = new Map(state.entries.map(entry => [entry.row.id,entry]));
  if (!sameDay) {
    state.saved = readSaved(day.date);
    board.replaceChildren();
  }
  const entries = rows.map(row => {
    const prev = old.get(row.id);
    if (sameDay && prev && prev.row.text === row.text && prev.row.author === row.author) return prev;
    return createEntry(row,day.date);
  });
  const remaining = new Set(entries);
  for (const entry of old.values()) if (!remaining.has(entry)) entry.card.remove();
  let cursor = board.firstElementChild;
  for (const {card} of entries) {
    if (card !== cursor) board.insertBefore(card,cursor);
    cursor = card.nextElementSibling;
  }
  state.day = day;
  state.entries = entries;
  filterRows();
}

function controls() {
  const index = state.days.findIndex(day => day.date === state.day?.date);
  $('previous').disabled = state.busy || index < 0 || index >= state.days.length - 1;
  $('next').disabled = state.busy || index <= 0;
  $('refresh').disabled = state.busy;
  $('dates').disabled = state.busy || index < 0;
  if (index < 0) return;
  $('current-date').textContent = prettyDate(state.day.date);
  $('dates').value = state.day.date;
}

async function loadJSON(path) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 18000);
  try {
    const response = await fetch(feed + path, {signal:controller.signal, credentials:'omit'});
    if (!response.ok) throw new Error('Board data unavailable (' + response.status + ')');
    const result = await response.json();
    if (!Array.isArray(result)) throw new Error('Unexpected board data');
    return result;
  } finally { clearTimeout(timer); }
}

async function refresh(requestedDate) {
  if (state.busy) return;
  state.busy = true;
  controls();
  const status = $('status');
  status.dataset.state = 'busy';
  status.textContent = 'Checking…';
  try {
    const followLatest = state.day?.date === state.days[0]?.date;
    // Check the small index first. Only download a day if its contents changed.
    const days = requestedDate ? state.days : await loadJSON('index.json?t=' + Math.floor(Date.now()/60000));
    const target = requestedDate || (followLatest ? days[0]?.date : state.day.date);
    const day = days.find(item => item.date === target);
    if (!day || !/^\d{4}-\d\d-\d\d$/.test(day.date)) throw new Error('No active day available');
    if (day.date !== state.day?.date || day.updated !== state.day?.updated) {
      const rows = await loadJSON(day.date + '.json?v=' + encodeURIComponent(day.updated));
      if (rows.length !== day.count) throw new Error('The feed changed during the refresh');
      display(day, rows);
    }
    if (days !== state.days) {
      state.days = days;
      $('dates').replaceChildren(...days.map(d => new Option(prettyDate(d.date),d.date)));
    }
    const updated = new Date(day.updated);
    status.dataset.state = 'ready';
    status.title = 'Board last changed ' + updated.toLocaleString();
    const stamp = document.createElement('span');
    stamp.textContent = updated.toDateString() === new Date().toDateString()
      ? clock.format(updated) : updated.toLocaleDateString('en-US',{month:'short',day:'numeric'});
    status.replaceChildren('Updated ',stamp);
    $('warning').hidden = true;
  } catch (error) {
    console.warn('Village Promises',error);
    status.dataset.state = 'failed';
    status.textContent = 'Unavailable';
    $('warning').hidden = false;
    $('warning').textContent = state.day
      ? 'Couldn’t load the latest data. The board still shows the last successful update. Try refreshing.'
      : 'Couldn’t load the promise board. Check your connection and tap refresh to try again.';
    if (!state.day) $('current-date').textContent = 'No data';
  } finally {
    state.busy = false;
    controls();
  }
}

function move(offset) {
  const index = state.days.findIndex(day => day.date === state.day.date);
  const next = state.days[index + offset];
  if (next) refresh(next.date);
}
$('previous').addEventListener('click', () => move(1));
$('next').addEventListener('click', () => move(-1));
$('dates').addEventListener('change', event => refresh(event.target.value));
$('refresh').addEventListener('click', () => refresh());
$('query').addEventListener('input', filterRows);
for (const button of filters) button.addEventListener('click', () => {
  state.mode = button.dataset.mode;
  filterRows();
});
window.addEventListener('storage', event => {
  if (!state.day || (event.key && event.key !== storageKey + state.day.date)) return;
  state.saved = readSaved(state.day.date);
  for (const {row,card} of state.entries) {
    const done = state.saved.has(row.id);
    card.querySelector('input').checked = done;
    card.classList.toggle('done',done);
  }
  filterRows();
});
refresh();
setInterval(() => { if (!document.hidden) refresh(); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
window.addEventListener('online', () => refresh());
