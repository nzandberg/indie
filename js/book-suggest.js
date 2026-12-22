(function (T) {
  'use strict';

  var $ = T.$, el = T.el;
  var MIN_CHARS = 3, DELAY = 300;

  var input = $('b-title');
  var list = $('b-suggest');
  if (!input || !list) return;

  var cache = {};     // query -> results
  var timer = null;
  var ctrl = null;    // aborts the in-flight request
  var seq = 0;        // ignores out-of-date responses
  var results = [];
  var active = -1;

  // The book the user picked from the list (read by reading.js on submit).
  T.picked = null;

  function setOpen(open) {
    list.hidden = !open;
    input.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (!open) { active = -1; input.removeAttribute('aria-activedescendant'); }
  }

  function setActive(i) {
    var opts = list.children;
    if (active >= 0 && opts[active]) opts[active].setAttribute('aria-selected', 'false');
    active = i;
    if (i >= 0 && opts[i]) {
      opts[i].setAttribute('aria-selected', 'true');
      input.setAttribute('aria-activedescendant', opts[i].id);
      opts[i].scrollIntoView({ block: 'nearest' });
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  }

  function choose(r) {
    input.value = r.title;
    $('b-author').value = r.author;
    if (r.pages) $('b-pages').value = r.pages;
    T.picked = r;
    setOpen(false);
    $('b-status').focus();
  }

  function message(text) {
    list.textContent = '';
    var li = el('li', 'ac-msg', text);
    li.setAttribute('role', 'presentation');
    list.appendChild(li);
    setOpen(true);
  }

  function show(rs) {
    results = rs;
    list.textContent = '';
    active = -1;
    if (!rs.length) { message('No matches. You can still add it as typed.'); return; }
    rs.forEach(function (r, i) {
      var li = el('li', 'ac-item');
      li.id = 'b-suggest-' + i;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', 'false');
      li.appendChild(T.library.coverEl(r.coverId, r.title, 'S'));
      var text = el('div', 'ac-text');
      text.appendChild(el('div', 'title', r.title));
      var meta = [r.author];
      if (r.pages) meta.push(r.pages + ' pages');
      if (r.genres.length) meta.push(r.genres.join(', '));
      text.appendChild(el('div', 'meta', meta.filter(Boolean).join(' \u00b7 ')));
      li.appendChild(text);
      // mousedown (not click) so the input doesn't lose focus first
      li.addEventListener('mousedown', function (e) { e.preventDefault(); choose(r); });
      list.appendChild(li);
    });
    setOpen(true);
  }

  function run(query) {
    if (cache[query]) { show(cache[query]); return; }
    if (ctrl) ctrl.abort();
    ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var mine = ++seq;
    message('Searching\u2026');
    var timeout = setTimeout(function () { if (ctrl) ctrl.abort(); }, 8000);
    T.library.search(query, ctrl).then(function (rs) {
      clearTimeout(timeout);
      if (mine !== seq) return;
      cache[query] = rs;
      show(rs);
    }, function () {
      clearTimeout(timeout);
      if (mine !== seq) return;
      message('Suggestions unavailable. You can still add it as typed.');
    });
  }

  input.addEventListener('input', function () {
    T.picked = null; // typing again discards a previous pick
    clearTimeout(timer);
    var q = input.value.trim();
    if (q.length < MIN_CHARS) {
      seq++;
      if (ctrl) ctrl.abort();
      setOpen(false);
      return;
    }
    timer = setTimeout(function () { run(q); }, DELAY);
  });

  input.addEventListener('keydown', function (e) {
    if (list.hidden) return;
    var n = results.length;
    if (e.key === 'ArrowDown' && n) { e.preventDefault(); setActive((active + 1) % n); }
    else if (e.key === 'ArrowUp' && n) { e.preventDefault(); setActive((active - 1 + n) % n); }
    else if (e.key === 'Enter' && active >= 0 && results[active]) { e.preventDefault(); choose(results[active]); }
    else if (e.key === 'Escape') { setOpen(false); }
  });

  input.addEventListener('blur', function () { setOpen(false); });
  input.addEventListener('focus', function () {
    var q = input.value.trim();
    if (q.length >= MIN_CHARS && cache[q] && !T.picked) show(cache[q]);
  });
})(window.Tracker);
