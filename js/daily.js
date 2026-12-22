(function (T) {
  'use strict';

  var KEY = 'daily-tracker-v1'; // same key as the first version, so old entries are kept
  var $ = T.$, el = T.el;
  var CATEGORIES = ['General', 'Work', 'Health', 'Learning', 'Social', 'Chores', 'Fun'];

  var raw = T.load(KEY, {});
  var data = T.isObj(raw) ? raw : {};
  var current = T.todayStr();

  function items(day) { return T.arr(data[day]); }
  function save() { T.save(KEY, data); }

  function setDay(s) {
    if (!T.DATE_RE.test(s)) return;
    current = s;
    render();
    if (T.modules.todos) T.modules.todos.render(current);
  }

  function buildItem(it) {
    var cat = String(it.category || '').toLowerCase().replace(/[^a-z]/g, '');
    var li = el('li', 'item' + (cat ? ' cat-' + cat : '') + (it.done ? ' done' : ''));
    var cb = el('input');
    cb.type = 'checkbox';
    cb.checked = !!it.done;
    cb.setAttribute('aria-label', 'Mark done');
    cb.addEventListener('change', function () { it.done = cb.checked; save(); render(); });

    var body = el('div', 'body');
    body.appendChild(el('div', 'title', it.title));
    var bits = [];
    if (it.time) bits.push(it.time);
    if (it.minutes) bits.push(it.minutes + ' min');
    if (it.category) bits.push(it.category);
    body.appendChild(el('div', 'meta', bits.join(' \u00b7 ')));

    var del = el('button', 'del', '\u2715');
    del.type = 'button';
    del.setAttribute('aria-label', 'Delete');
    del.addEventListener('click', function () {
      data[current] = items(current).filter(function (x) { return x.id !== it.id; });
      if (!data[current].length) delete data[current];
      save();
      render();
    });

    li.appendChild(cb);
    li.appendChild(body);
    li.appendChild(del);
    return li;
  }

  function renderWeek() {
    var week = $('d-week');
    week.textContent = '';
    for (var i = 6; i >= 0; i--) {
      (function (s) {
        var b = el('button', 'day' + (s === current ? ' active' : ''));
        b.type = 'button';
        b.appendChild(document.createTextNode(T.parse(s).toLocaleDateString(undefined, { weekday: 'short' })));
        b.appendChild(el('strong', '', items(s).length));
        b.addEventListener('click', function () { setDay(s); });
        week.appendChild(b);
      })(T.shift(T.todayStr(), -i));
    }
  }

  function render() {
    $('d-date').value = current;
    var list = $('d-list');
    list.textContent = '';
    var day = items(current).slice().sort(function (a, b) {
      return (a.time || '99:99').localeCompare(b.time || '99:99');
    });
    day.forEach(function (it) { list.appendChild(buildItem(it)); });
    $('d-empty').hidden = day.length > 0;
    var done = day.filter(function (x) { return x.done; }).length;
    var mins = day.reduce(function (s, x) { return s + (x.minutes || 0); }, 0);
    $('d-summary').textContent = T.longDate(current) + ' \u2014 ' + day.length +
      ' logged, ' + done + ' done, ' + mins + ' min tracked';
    renderWeek();
  }

  T.fillSelect($('d-category'), CATEGORIES);

  $('d-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var title = $('d-title').value.trim();
    if (!title) return;
    data[current] = items(current);
    data[current].push({
      id: T.uid(), title: title, time: $('d-time').value || '',
      minutes: Math.floor(T.num($('d-minutes').value)),
      category: $('d-category').value, done: false
    });
    save();
    $('d-title').value = '';
    $('d-time').value = '';
    $('d-minutes').value = '';
    $('d-title').focus();
    render();
  });

  $('d-prev').addEventListener('click', function () { setDay(T.shift(current, -1)); });
  $('d-next').addEventListener('click', function () { setDay(T.shift(current, 1)); });
  $('d-today').addEventListener('click', function () { setDay(T.todayStr()); });
  $('d-date').addEventListener('change', function (e) { setDay(e.target.value); });
  $('d-clear').addEventListener('click', function () {
    if (items(current).length && confirm('Delete all log entries for this day?')) {
      delete data[current];
      save();
      render();
    }
  });

  T.modules.daily = {
    get: function () { return data; },
    merge: function (incoming) {
      if (!T.isObj(incoming)) return;
      Object.keys(incoming).forEach(function (day) {
        if (!T.DATE_RE.test(day)) return;
        var existing = items(day), ids = {};
        existing.forEach(function (x) { ids[x.id] = true; });
        T.arr(incoming[day]).forEach(function (x) {
          if (x && typeof x.title === 'string' && x.id && !ids[x.id]) existing.push(x);
        });
        if (existing.length) data[day] = existing;
      });
      save();
    },
    render: render
  };

  render();
})(window.Tracker);
