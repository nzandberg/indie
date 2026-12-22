(function (T) {
  'use strict';

  var KEY = 'daily-tracker-todos-v1';
  var $ = T.$, el = T.el;

  var raw = T.load(KEY, []);
  var todos = Array.isArray(raw) ? raw : [];
  var day = T.todayStr();

  function save() { T.save(KEY, todos); }

  // Visible on a day if created by then and either still open or finished on/after that day.
  function visible(t, d) {
    return t.created <= d && (!t.done || (t.doneOn || t.created) >= d);
  }

  function render(d) {
    if (d) day = d;
    var list = $('t-list');
    list.textContent = '';
    var shown = todos.filter(function (t) { return visible(t, day); });
    shown.sort(function (a, b) { return (a.done ? 1 : 0) - (b.done ? 1 : 0); });

    shown.forEach(function (t) {
      var li = el('li', 'item' + (t.done ? ' done' : ''));
      var cb = el('input');
      cb.type = 'checkbox';
      cb.checked = !!t.done;
      cb.setAttribute('aria-label', 'Mark to-do done');
      cb.addEventListener('change', function () {
        t.done = cb.checked;
        t.doneOn = cb.checked ? T.todayStr() : '';
        save();
        render();
      });
      var body = el('div', 'body');
      body.appendChild(el('div', 'title', t.title));
      if (t.created < day) body.appendChild(el('div', 'meta', 'From ' + T.shortDate(t.created)));
      var del = el('button', 'del', '\u2715');
      del.type = 'button';
      del.setAttribute('aria-label', 'Delete to-do');
      del.addEventListener('click', function () {
        todos = todos.filter(function (x) { return x.id !== t.id; });
        save();
        render();
      });
      li.appendChild(cb);
      li.appendChild(body);
      li.appendChild(del);
      list.appendChild(li);
    });

    $('t-empty').hidden = shown.length > 0;
  }

  $('t-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var title = $('t-title').value.trim();
    if (!title) return;
    todos.push({ id: T.uid(), title: title, done: false, created: day, doneOn: '' });
    save();
    $('t-title').value = '';
    $('t-title').focus();
    render();
  });

  T.modules.todos = {
    get: function () { return todos; },
    merge: function (incoming) {
      var ids = {};
      todos.forEach(function (x) { ids[x.id] = true; });
      T.arr(incoming).forEach(function (x) {
        if (x && typeof x.title === 'string' && x.id && !ids[x.id] && T.DATE_RE.test(x.created)) {
          todos.push(x);
        }
      });
      save();
    },
    render: render
  };

  render();
})(window.Tracker);
