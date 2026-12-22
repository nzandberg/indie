(function (T) {
  'use strict';

  var el = T.el;
  var DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  function round1(n) { return Math.round(n * 10) / 10; }

  function hm(min) {
    min = Math.round(min);
    var h = Math.floor(min / 60), m = min % 60;
    return h ? h + 'h ' + (m < 10 ? '0' : '') + m + 'm' : m + ' min';
  }

  T.stats.sport = function (state) {
    var box = T.$('s-stats');
    if (!box) return;
    box.textContent = '';
    var today = T.todayStr();
    var ss = T.arr(state.sessions).filter(function (s) { return s.date <= today; });
    if (!ss.length) {
      box.appendChild(el('p', 'empty', 'Log a session to see your stats.'));
      return;
    }

    var total = ss.length, mins = 0, km = 0, longest = 0, first = ss[0].date;
    var weeks = {}, days = [0, 0, 0, 0, 0, 0, 0], types = {};
    ss.forEach(function (s) {
      mins += s.minutes;
      km += s.km || 0;
      longest = Math.max(longest, s.minutes);
      if (s.date < first) first = s.date;
      var wk = T.weekStart(s.date);
      var w = weeks[wk] || (weeks[wk] = { n: 0, min: 0 });
      w.n++;
      w.min += s.minutes;
      days[(T.parse(s.date).getDay() + 6) % 7]++;
      var t = types[s.type] || (types[s.type] = { n: 0, min: 0, km: 0, kmMin: 0 });
      t.n++;
      t.min += s.minutes;
      if (s.km) { t.km += s.km; t.kmMin += s.minutes; }
    });

    var curWeek = T.weekStart(today), numWeeks = 0;
    for (var k = T.weekStart(first); k <= curWeek && numWeeks < 5000; k = T.shift(k, 7)) numWeeks++;

    var streak = 0, wk = curWeek;
    if (!(weeks[wk] && weeks[wk].n >= state.goal)) wk = T.shift(wk, -7);
    while (weeks[wk] && weeks[wk].n >= state.goal) { streak++; wk = T.shift(wk, -7); }

    var tiles = el('div', 'tiles');
    tiles.appendChild(T.tile(hm(mins / total), 'avg session'));
    tiles.appendChild(T.tile(round1(total / numWeeks), 'sessions / week'));
    tiles.appendChild(T.tile(hm(mins / numWeeks), 'training / week'));
    tiles.appendChild(T.tile(hm(longest), 'longest session'));
    tiles.appendChild(T.tile(hm(mins), 'total time'));
    if (km > 0) tiles.appendChild(T.tile(round1(km) + ' km', 'total distance'));
    tiles.appendChild(T.tile(streak, 'week goal streak'));
    box.appendChild(tiles);

    var names = Object.keys(types).sort(function (a, b) { return types[b].n - types[a].n; });
    var maxN = types[names[0]].n;
    var bySport = T.block('By sport (favourite: ' + names[0] + ')');
    names.forEach(function (n) {
      var t = types[n];
      var text = t.n + ' \u00b7 avg ' + hm(t.min / t.n);
      if (t.km > 0) text += ' \u00b7 ' + round1(t.km) + ' km \u00b7 ' + round1(t.kmMin / t.km) + ' min/km';
      bySport.appendChild(T.statRow(n, t.n, maxN, text));
    });
    box.appendChild(bySport);

    var recent = T.block('Training time, last 8 weeks');
    var rows = [], maxMin = 1;
    for (var i = 7; i >= 0; i--) {
      var key = T.shift(curWeek, -7 * i), m = weeks[key] ? weeks[key].min : 0;
      rows.push({ key: key, min: m });
      maxMin = Math.max(maxMin, m);
    }
    rows.forEach(function (r) {
      recent.appendChild(T.statRow(T.shortDate(r.key), r.min, maxMin, hm(r.min)));
    });
    box.appendChild(recent);

    var busy = T.block('Busiest day: ' + DAYS[days.indexOf(Math.max.apply(null, days))]);
    var maxD = Math.max.apply(null, days);
    DAYS.forEach(function (d, i) { busy.appendChild(T.statRow(d, days[i], maxD, String(days[i]))); });
    box.appendChild(busy);
  };
})(window.Tracker);
