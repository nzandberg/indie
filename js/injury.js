(function (T) {
  'use strict';

  var KEY = 'daily-tracker-injury-v1';
  var $ = T.$, el = T.el;
  var SEVERITY = ['Mild', 'Moderate', 'Severe'];
  var STATUS = ['Active', 'Recovering', 'Healed'];

  var raw = T.load(KEY, {});
  var state = T.isObj(raw) ? raw : {};
  state.injuries = T.arr(state.injuries); // {id,part,date,severity,status,notes}
  state.pain = T.arr(state.pain);         // {id,injuryId,date,level}
  state.rehab = T.arr(state.rehab);       // {id,title}
  state.done = T.isObj(state.done) ? state.done : {}; // date -> [rehab ids]

  function save() { T.save(KEY, state); }

  function hasInjury(id) {
    return state.injuries.some(function (i) { return i.id === id; });
  }

  function delBtn(label, fn) {
    var b = el('button', 'del', '\u2715');
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.addEventListener('click', fn);
    return b;
  }

  function renderInjuries() {
    var list = $('i-list');
    list.textContent = '';
    state.injuries.forEach(function (inj) {
      var li = el('li', 'item' + (inj.status === 'Healed' ? ' done' : ''));
      var body = el('div', 'body');
      body.appendChild(el('div', 'title', inj.part + ' \u00b7 ' + inj.severity));
      body.appendChild(el('div', 'meta', 'Since ' + T.shortDate(inj.date) +
        (inj.notes ? ' \u2014 ' + inj.notes : '')));
      var sel = el('select');
      sel.setAttribute('aria-label', 'Status of ' + inj.part);
      T.fillSelect(sel, STATUS);
      sel.value = inj.status;
      sel.addEventListener('change', function () { inj.status = sel.value; save(); renderAll(); });
      li.appendChild(body);
      li.appendChild(sel);
      li.appendChild(delBtn('Delete injury', function () {
        state.injuries = state.injuries.filter(function (x) { return x.id !== inj.id; });
        state.pain = state.pain.filter(function (p) { return p.injuryId !== inj.id; });
        save();
        renderAll();
      }));
      list.appendChild(li);
    });
    $('i-empty').hidden = state.injuries.length > 0;
  }

  function renderPain() {
    var sel = $('p-injury'), keep = sel.value;
    sel.textContent = '';
    state.injuries.forEach(function (i) {
      var o = el('option', '', i.part);
      o.value = i.id;
      sel.appendChild(o);
    });
    if (keep && hasInjury(keep)) sel.value = keep;
    var trend = $('p-trend');
    trend.textContent = '';
    var rows = state.pain.filter(function (p) { return p.injuryId === sel.value; })
      .sort(function (a, b) { return b.date.localeCompare(a.date); }).slice(0, 7).reverse();
    $('p-empty').hidden = rows.length > 0 || !state.injuries.length;
    rows.forEach(function (p) {
      var row = el('div', 'trend-row');
      row.appendChild(el('span', 'trend-date', T.shortDate(p.date)));
      row.appendChild(T.bar(p.level, 10));
      row.appendChild(el('span', 'trend-val', p.level + '/10'));
      trend.appendChild(row);
    });
  }

  function renderRehab() {
    var day = $('r-date').value;
    var list = $('r-list');
    list.textContent = '';
    var doneIds = T.arr(state.done[day]);
    var doneCount = 0;
    state.rehab.forEach(function (r) {
      var isDone = doneIds.indexOf(r.id) >= 0;
      if (isDone) doneCount++;
      var li = el('li', 'item' + (isDone ? ' done' : ''));
      var cb = el('input');
      cb.type = 'checkbox';
      cb.checked = isDone;
      cb.setAttribute('aria-label', 'Done: ' + r.title);
      cb.addEventListener('change', function () {
        var cur = T.arr(state.done[day]).filter(function (x) { return x !== r.id; });
        if (cb.checked) cur.push(r.id);
        if (cur.length) state.done[day] = cur; else delete state.done[day];
        save();
        renderRehab();
      });
      var body = el('div', 'body');
      body.appendChild(el('div', 'title', r.title));
      li.appendChild(cb);
      li.appendChild(body);
      li.appendChild(delBtn('Delete rehab item', function () {
        state.rehab = state.rehab.filter(function (x) { return x.id !== r.id; });
        save();
        renderRehab();
      }));
      list.appendChild(li);
    });
    $('r-empty').hidden = state.rehab.length > 0;
    $('r-summary').textContent = state.rehab.length ?
      doneCount + ' of ' + state.rehab.length + ' done' : '';
  }

  function renderAll() { renderInjuries(); renderPain(); renderRehab(); }

  T.fillSelect($('i-severity'), SEVERITY);
  $('i-date').value = T.todayStr();
  $('p-date').value = T.todayStr();
  $('r-date').value = T.todayStr();
  $('p-level').addEventListener('input', function () { $('p-level-val').textContent = $('p-level').value; });
  $('p-injury').addEventListener('change', renderPain);
  $('r-date').addEventListener('change', function () {
    if (!T.DATE_RE.test($('r-date').value)) $('r-date').value = T.todayStr();
    renderRehab();
  });

  $('i-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var part = $('i-part').value.trim();
    if (!part || !T.DATE_RE.test($('i-date').value)) return;
    state.injuries.push({
      id: T.uid(), part: part, date: $('i-date').value, severity: $('i-severity').value,
      status: 'Active', notes: $('i-notes').value.trim()
    });
    save();
    $('i-part').value = '';
    $('i-notes').value = '';
    renderAll();
  });

  $('p-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var id = $('p-injury').value, date = $('p-date').value;
    if (!id || !T.DATE_RE.test(date)) return;
    state.pain = state.pain.filter(function (p) { return !(p.injuryId === id && p.date === date); });
    state.pain.push({ id: T.uid(), injuryId: id, date: date, level: Number($('p-level').value) });
    save();
    renderPain();
  });

  $('r-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var title = $('r-title').value.trim();
    if (!title) return;
    state.rehab.push({ id: T.uid(), title: title });
    save();
    $('r-title').value = '';
    renderRehab();
  });

  function add(target, source, ok) {
    var ids = {};
    target.forEach(function (x) { ids[x.id] = true; });
    T.arr(source).forEach(function (x) {
      if (x && x.id && !ids[x.id] && ok(x)) target.push(x);
    });
  }

  T.modules.injury = {
    get: function () { return state; },
    merge: function (inc) {
      if (!T.isObj(inc)) return;
      add(state.injuries, inc.injuries, function (x) {
        return typeof x.part === 'string' && T.DATE_RE.test(x.date) &&
          SEVERITY.indexOf(x.severity) >= 0 && STATUS.indexOf(x.status) >= 0;
      });
      add(state.pain, inc.pain, function (x) {
        return T.DATE_RE.test(x.date) && x.level >= 0 && x.level <= 10 && hasInjury(x.injuryId);
      });
      add(state.rehab, inc.rehab, function (x) { return typeof x.title === 'string'; });
      if (T.isObj(inc.done)) {
        Object.keys(inc.done).forEach(function (d) {
          if (!T.DATE_RE.test(d)) return;
          var cur = T.arr(state.done[d]);
          T.arr(inc.done[d]).forEach(function (id) { if (cur.indexOf(id) < 0) cur.push(id); });
          state.done[d] = cur;
        });
      }
      save();
    },
    render: renderAll
  };

  renderAll();
})(window.Tracker);
