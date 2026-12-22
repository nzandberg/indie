(function (T) {
  'use strict';

  var $ = T.$;
  var TABS = ['daily', 'sport', 'reading'];

  function show(name) {
    if (TABS.indexOf(name) < 0) name = 'daily';
    TABS.forEach(function (t) {
      var on = t === name;
      $('tab-' + t).setAttribute('aria-selected', on ? 'true' : 'false');
      $('tab-' + t).tabIndex = on ? 0 : -1;
      $('panel-' + t).hidden = !on;
    });
    document.body.setAttribute('data-tab', name);
    try { history.replaceState(null, '', '#' + name); } catch (e) { /* ignore */ }
  }

  TABS.forEach(function (t, i) {
    var btn = $('tab-' + t);
    btn.addEventListener('click', function () { show(t); });
    btn.addEventListener('keydown', function (e) {
      var next = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!next) return;
      var target = TABS[(i + next + TABS.length) % TABS.length];
      show(target);
      $('tab-' + target).focus();
    });
  });

  show(location.hash.replace('#', ''));

  $('export').addEventListener('click', function () {
    var out = { app: 'daily-tracker', version: 2 };
    Object.keys(T.modules).forEach(function (k) { out[k] = T.modules[k].get(); });
    var blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'daily-tracker-' + T.todayStr() + '.json';
    a.click();
    URL.revokeObjectURL(a.href);
  });

  $('import').addEventListener('change', function (e) {
    var input = e.target, file = input.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(reader.result);
        if (!T.isObj(parsed)) throw new Error('bad');
        // Version 1 files were just the daily log keyed by date.
        var isV2 = parsed.app === 'daily-tracker';
        if (!isV2) parsed = { daily: parsed };
        ['daily', 'todos', 'sport', 'injury', 'reading'].forEach(function (k) {
          if (parsed[k] !== undefined && T.modules[k]) T.modules[k].merge(parsed[k]);
        });
        Object.keys(T.modules).forEach(function (k) { T.modules[k].render(); });
      } catch (err) {
        alert('Invalid file.');
      }
      input.value = '';
    };
    reader.readAsText(file);
  });

  $('clear').addEventListener('click', function () {
    if (confirm('Delete ALL data in every tab? Export first if unsure.')) {
      ['daily-tracker-v1', 'daily-tracker-todos-v1', 'daily-tracker-sport-v1',
        'daily-tracker-injury-v1', 'daily-tracker-reading-v1'].forEach(function (k) {
        localStorage.removeItem(k);
      });
      location.reload();
    }
  });
})(window.Tracker);
