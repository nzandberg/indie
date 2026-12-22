window.Tracker = (function () {
  'use strict';

  var DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

  function $(id) { return document.getElementById(id); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function fmt(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parse(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function todayStr() { return fmt(new Date()); }

  function shift(s, days) {
    var d = parse(s);
    d.setDate(d.getDate() + days);
    return fmt(d);
  }

  // Monday of the week containing date s
  function weekStart(s) { return shift(s, -((parse(s).getDay() + 6) % 7)); }

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }

  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function arr(x) { return Array.isArray(x) ? x : []; }
  function num(x) { x = Number(x); return isFinite(x) && x > 0 ? x : 0; }

  function load(key, fallback) {
    try {
      var p = JSON.parse(localStorage.getItem(key));
      return p === null || p === undefined ? fallback : p;
    } catch (e) {
      return fallback;
    }
  }

  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      alert('Could not save: browser storage is unavailable or full.');
    }
  }

  // Progress bar element; value/max are clamped to 0..100%
  function bar(value, max) {
    var wrap = el('div', 'bar');
    var fill = el('span');
    var pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
    fill.style.width = pct + '%';
    wrap.setAttribute('role', 'progressbar');
    wrap.setAttribute('aria-valuemin', '0');
    wrap.setAttribute('aria-valuemax', '100');
    wrap.setAttribute('aria-valuenow', pct);
    wrap.appendChild(fill);
    return wrap;
  }

  function longDate(s) {
    return parse(s).toLocaleDateString(undefined, {
      weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'
    });
  }

  function shortDate(s) {
    return parse(s).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  // Stat tile, bar row and titled block, shared by the stats panels.
  function tile(value, label) {
    var t = el('div', 'tile');
    t.appendChild(el('strong', '', value));
    t.appendChild(el('span', '', label));
    return t;
  }

  function statRow(label, value, max, text) {
    var r = el('div', 'stat-row');
    r.appendChild(el('span', '', label));
    r.appendChild(bar(value, max));
    r.appendChild(el('span', 'val', text));
    return r;
  }

  function block(title) {
    var b = el('div', 'stat-block');
    b.appendChild(el('h3', '', title));
    return b;
  }

  function fillSelect(select, options) {
    options.forEach(function (o) { select.appendChild(el('option', '', o)).value = o; });
  }

  return {
    DATE_RE: DATE_RE, $: $, fmt: fmt, parse: parse, todayStr: todayStr, shift: shift,
    weekStart: weekStart, uid: uid, el: el, isObj: isObj, arr: arr, num: num,
    load: load, save: save, bar: bar, longDate: longDate, shortDate: shortDate,
    fillSelect: fillSelect, tile: tile, statRow: statRow, block: block,
    stats: {}, // name -> function (state) that renders a stats panel
    modules: {} // name -> { get(), merge(value) }
  };
})();
