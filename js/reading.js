(function (T) {
  'use strict';

  var KEY = 'daily-tracker-reading-v1';
  var $ = T.$, el = T.el;
  var STATUS = ['Want to read', 'Reading', 'Finished'];

  var raw = T.load(KEY, {});
  var state = T.isObj(raw) ? raw : {};
  state.books = T.arr(state.books); // {id,title,author,status,pages,current,rating,notes,finished}
  state.log = T.arr(state.log);     // {id,date,pages,minutes,bookId}
  state.goal = Math.floor(T.num(state.goal)) || 12;

  function save() { T.save(KEY, state); }
  function year() { return String(new Date().getFullYear()); }

  function bookTitle(id) {
    var b = state.books.filter(function (x) { return x.id === id; })[0];
    return b ? b.title : '';
  }

  function stars(n) {
    var s = '';
    for (var i = 1; i <= 5; i++) s += i <= n ? '\u2605' : '\u2606';
    return s;
  }

  function renderGoal() {
    var n = state.books.filter(function (b) {
      return b.status === 'Finished' && (b.finished || '').slice(0, 4) === year();
    }).length;
    $('b-goal').value = state.goal;
    $('b-goal-text').textContent = n + ' of ' + state.goal + ' books finished in ' + year() +
      (n >= state.goal ? ' \u2014 goal reached!' : '');
    $('b-goal-bar').textContent = '';
    $('b-goal-bar').appendChild(T.bar(n, state.goal));
  }

  function buildBook(b) {
    var li = el('li', 'item book' + (b.status === 'Finished' ? ' done' : ''));
    li.appendChild(T.library.coverEl(b.coverId, b.title, 'S'));
    var body = el('div', 'body');
    body.appendChild(el('div', 'title', b.title + (b.author ? ' \u2014 ' + b.author : '')));
    var meta = [b.status];
    if (b.pages) meta.push(b.current + '/' + b.pages + ' pages');
    if (b.rating) meta.push(stars(b.rating));
    if (T.arr(b.genres).length) meta.push(b.genres.join(', '));
    body.appendChild(el('div', 'meta', meta.join(' \u00b7 ')));
    if (b.pages) body.appendChild(T.bar(b.current, b.pages));
    if (b.notes) body.appendChild(el('div', 'meta', b.notes));

    var controls = el('div', 'controls');
    var st = el('select');
    st.setAttribute('aria-label', 'Status of ' + b.title);
    T.fillSelect(st, STATUS);
    st.value = b.status;
    st.addEventListener('change', function () {
      b.status = st.value;
      if (b.status === 'Finished') {
        b.finished = b.finished || T.todayStr();
        if (b.pages) b.current = b.pages;
      } else {
        b.finished = '';
      }
      save();
      render();
    });
    var pg = el('input');
    pg.type = 'number';
    pg.min = '0';
    pg.value = b.current;
    pg.setAttribute('aria-label', 'Current page of ' + b.title);
    pg.addEventListener('change', function () {
      var v = Math.floor(Number(pg.value)) || 0;
      b.current = Math.max(0, b.pages ? Math.min(v, b.pages) : v);
      save();
      render();
    });
    var rt = el('select');
    rt.setAttribute('aria-label', 'Rating of ' + b.title);
    [0, 1, 2, 3, 4, 5].forEach(function (n) {
      var o = el('option', '', n ? stars(n) : 'No rating');
      o.value = n;
      rt.appendChild(o);
    });
    rt.value = b.rating;
    rt.addEventListener('change', function () { b.rating = Number(rt.value); save(); render(); });
    var del = el('button', 'del', '\u2715');
    del.type = 'button';
    del.setAttribute('aria-label', 'Delete book');
    del.addEventListener('click', function () {
      state.books = state.books.filter(function (x) { return x.id !== b.id; });
      state.log = state.log.filter(function (l) { return l.bookId !== b.id; });
      save();
      render();
    });
    controls.appendChild(st);
    if (b.pages) controls.appendChild(pg);
    controls.appendChild(rt);
    controls.appendChild(del);
    li.appendChild(body);
    li.appendChild(controls);
    return li;
  }

  function renderLog() {
    var sel = $('l-book'), keep = sel.value;
    sel.textContent = '';
    var none = el('option', '', 'No book');
    none.value = '';
    sel.appendChild(none);
    state.books.filter(function (b) { return b.status === 'Reading'; }).forEach(function (b) {
      var o = el('option', '', b.title);
      o.value = b.id;
      sel.appendChild(o);
    });
    sel.value = keep;
    var list = $('l-list');
    list.textContent = '';
    var sorted = state.log.slice().sort(function (a, b) { return b.date.localeCompare(a.date); });
    sorted.slice(0, 14).forEach(function (l) {
      var li = el('li', 'item');
      var body = el('div', 'body');
      var what = [];
      if (l.pages) what.push(l.pages + ' pages');
      if (l.minutes) what.push(l.minutes + ' min');
      body.appendChild(el('div', 'title', what.join(' \u00b7 ')));
      body.appendChild(el('div', 'meta', T.shortDate(l.date) + (bookTitle(l.bookId) ? ' \u00b7 ' + bookTitle(l.bookId) : '')));
      var del = el('button', 'del', '\u2715');
      del.type = 'button';
      del.setAttribute('aria-label', 'Delete reading entry');
      del.addEventListener('click', function () {
        state.log = state.log.filter(function (x) { return x.id !== l.id; });
        save();
        render();
      });
      li.appendChild(body);
      li.appendChild(del);
      list.appendChild(li);
    });
    $('l-empty').hidden = sorted.length > 0;
    var today = T.todayStr();
    var tp = 0, tm = 0;
    state.log.forEach(function (l) { if (l.date === today) { tp += l.pages; tm += l.minutes; } });
    $('l-summary').textContent = 'Today: ' + tp + ' pages, ' + tm + ' min';
  }

  function render() {
    var list = $('b-list');
    list.textContent = '';
    state.books.forEach(function (b) { list.appendChild(buildBook(b)); });
    $('b-empty').hidden = state.books.length > 0;
    renderGoal();
    renderLog();
    if (T.stats.reading) T.stats.reading(state);
  }

  // Look the book up on Open Library to fetch its cover, genres and (if missing) author.
  function enrich(book) {
    if (!window.fetch) return;
    T.library.lookup(book.title, book.author).then(function (res) {
      if (state.books.indexOf(book) < 0) return;
      book.looked = true;
      if (res.found) {
        if (res.coverId) book.coverId = res.coverId;
        book.genres = res.genres;
        if (!book.author && res.author) book.author = res.author;
      }
      save();
      render();
    }, function () { /* offline or blocked: keep the book as is, retry on a later visit */ });
  }

  function addBook(o) {
    var status = STATUS.indexOf(o.status) >= 0 ? o.status : 'Want to read';
    var pages = Math.floor(T.num(o.pages));
    var picked = Array.isArray(o.genres);
    var book = {
      id: T.uid(), title: o.title, author: o.author || '', status: status,
      pages: pages, current: status === 'Finished' ? pages : 0, rating: 0,
      notes: o.notes || '', finished: status === 'Finished' ? T.todayStr() : '',
      coverId: Math.floor(T.num(o.coverId)), genres: picked ? o.genres : [], looked: picked
    };
    state.books.push(book);
    save();
    render();
    if (!picked) enrich(book);
  }

  T.fillSelect($('b-status'), STATUS);
  $('l-date').value = T.todayStr();

  $('b-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var title = $('b-title').value.trim();
    if (!title) return;
    var pick = T.picked && T.picked.title === title ? T.picked : null;
    addBook({
      title: title, author: $('b-author').value.trim(), status: $('b-status').value,
      pages: $('b-pages').value, notes: $('b-notes').value.trim(),
      coverId: pick ? pick.coverId : 0, genres: pick ? pick.genres : null
    });
    T.picked = null;
    $('b-title').value = '';
    $('b-author').value = '';
    $('b-pages').value = '';
    $('b-notes').value = '';
  });

  $('b-goal').addEventListener('change', function () {
    var g = Math.floor(T.num($('b-goal').value));
    if (g) { state.goal = g; save(); }
    renderGoal();
  });

  $('l-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var date = $('l-date').value;
    var pages = Math.floor(T.num($('l-pages').value));
    var minutes = Math.floor(T.num($('l-minutes').value));
    if (!T.DATE_RE.test(date) || (!pages && !minutes)) return;
    var bookId = $('l-book').value;
    state.log.push({ id: T.uid(), date: date, pages: pages, minutes: minutes, bookId: bookId });
    var book = state.books.filter(function (b) { return b.id === bookId; })[0];
    if (book && pages) {
      book.current = book.pages ? Math.min(book.pages, book.current + pages) : book.current + pages;
    }
    save();
    $('l-pages').value = '';
    $('l-minutes').value = '';
    render();
  });

  function add(target, source, ok) {
    var ids = {};
    target.forEach(function (x) { ids[x.id] = true; });
    T.arr(source).forEach(function (x) {
      if (x && x.id && !ids[x.id] && ok(x)) target.push(x);
    });
  }

  T.modules.reading = {
    get: function () { return state; },
    merge: function (inc) {
      if (!T.isObj(inc)) return;
      add(state.books, inc.books, function (x) {
        if (typeof x.title !== 'string' || STATUS.indexOf(x.status) < 0) return false;
        x.author = typeof x.author === 'string' ? x.author : '';
        x.notes = typeof x.notes === 'string' ? x.notes : '';
        x.pages = Math.floor(T.num(x.pages));
        x.current = Math.floor(T.num(x.current));
        x.rating = Math.min(5, Math.floor(T.num(x.rating)));
        x.finished = T.DATE_RE.test(x.finished) ? x.finished : '';
        x.coverId = Math.floor(T.num(x.coverId));
        x.genres = T.arr(x.genres).filter(function (s) { return typeof s === 'string'; });
        x.looked = !!x.looked;
        return true;
      });
      add(state.log, inc.log, function (x) {
        x.pages = Math.floor(T.num(x.pages));
        x.minutes = Math.floor(T.num(x.minutes));
        x.bookId = typeof x.bookId === 'string' ? x.bookId : '';
        return T.DATE_RE.test(x.date) && (x.pages || x.minutes);
      });
      save();
    },
    render: render,
    addBook: addBook
  };

  render();
  // Books added before covers existed (or while offline) get looked up now, a few at a time.
  state.books.filter(function (b) { return !b.looked; }).slice(0, 5).forEach(enrich);
})(window.Tracker);
