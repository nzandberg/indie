(function (T) {
  'use strict';

  var KEY = 'daily-tracker-sport-v1';
  var $ = T.$, el = T.el;
  var TYPES = ['Running', 'Athletics', 'Surfing', 'Basketball', 'Cycling', 'Walking', 'Hiking', 'Hill running'];

  var raw = T.load(KEY, {});
  var state = T.isObj(raw) ? raw : {};
  state.sessions = T.arr(state.sessions);
  state.goal = Math.floor(T.num(state.goal)) || 3;

  function save() { T.save(KEY, state); }

  function weekCount() {
    var start = T.weekStart(T.todayStr()), end = T.shift(start, 6);
    return state.sessions.filter(function (s) { return s.date >= start && s.date <= end; }).length;
  }

  function renderGoal() {
    var n = weekCount();
    $('s-goal').value = state.goal;
    $('s-goal-text').textContent = n + ' of ' + state.goal + ' sessions this week' +
      (n >= state.goal ? ' \u2014 goal reached!' : '');
    var holder = $('s-goal-bar');
    holder.textContent = '';
    holder.appendChild(T.bar(n, state.goal));
  }

  function render() {
    var list = $('s-list');
    list.textContent = '';
    var sorted = state.sessions.slice().sort(function (a, b) { return b.date.localeCompare(a.date); });
    sorted.slice(0, 30).forEach(function (s) {
      var li = el('li', 'item');
      var body = el('div', 'body');
      body.appendChild(el('div', 'title', s.type + ' \u00b7 ' + s.minutes + ' min' + (s.km ? ' \u00b7 ' + s.km + ' km' : '')));
      var meta = T.shortDate(s.date) + (s.notes ? ' \u2014 ' + s.notes : '');
      body.appendChild(el('div', 'meta', meta));
      var del = el('button', 'del', '\u2715');
      del.type = 'button';
      del.setAttribute('aria-label', 'Delete session');
      del.addEventListener('click', function () {
        state.sessions = state.sessions.filter(function (x) { return x.id !== s.id; });
        save();
        render();
      });
      li.appendChild(body);
      li.appendChild(del);
      list.appendChild(li);
    });
    $('s-empty').hidden = sorted.length > 0;

    var totalKm = state.sessions.reduce(function (sum, s) { return sum + (s.km || 0); }, 0);
    var totalMin = state.sessions.reduce(function (sum, s) { return sum + s.minutes; }, 0);
    $('s-totals').textContent = state.sessions.length + ' sessions \u00b7 ' + totalMin +
      ' min \u00b7 ' + (Math.round(totalKm * 10) / 10) + ' km in total';
    renderGoal();
    if (T.stats.sport) T.stats.sport(state);
  }

  T.fillSelect($('s-type'), TYPES);
  $('s-date').value = T.todayStr();

  $('s-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var date = $('s-date').value;
    var minutes = Math.floor(T.num($('s-minutes').value));
    if (!T.DATE_RE.test(date) || !minutes) return;
    state.sessions.push({
      id: T.uid(), date: date, type: $('s-type').value, minutes: minutes,
      km: Math.round(T.num($('s-km').value) * 100) / 100, notes: $('s-notes').value.trim()
    });
    save();
    $('s-minutes').value = '';
    $('s-km').value = '';
    $('s-notes').value = '';
    render();
  });

  $('s-goal').addEventListener('change', function () {
    var g = Math.floor(T.num($('s-goal').value));
    if (g) { state.goal = g; save(); }
    renderGoal();
  });

  T.modules.sport = {
    get: function () { return state; },
    merge: function (incoming) {
      if (!T.isObj(incoming)) return;
      var ids = {};
      state.sessions.forEach(function (x) { ids[x.id] = true; });
      T.arr(incoming.sessions).forEach(function (x) {
        if (x && x.id && !ids[x.id] && T.DATE_RE.test(x.date) && T.num(x.minutes) &&
            typeof x.type === 'string') {
          state.sessions.push({
            id: x.id, date: x.date, type: x.type, minutes: T.num(x.minutes),
            km: T.num(x.km), notes: typeof x.notes === 'string' ? x.notes : ''
          });
        }
      });
      save();
    },
    render: render
  };

  render();
})(window.Tracker);
