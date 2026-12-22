(function (T) {
  'use strict';

  var el = T.el;
  var cache = {}; // author -> promise of works, so we don't refetch on every render
  var token = 0;  // guards against stale async renders

  function round1(n) { return Math.round(n * 10) / 10; }

  function tally(map, key, by) { map[key] = (map[key] || 0) + by; }

  function top(map) {
    return Object.keys(map).map(function (k) { return { name: k, n: map[k] }; })
      .sort(function (a, b) { return b.n - a.n; });
  }

  function longestStreak(log) {
    var seen = {};
    log.forEach(function (l) { seen[l.date] = true; });
    var list = Object.keys(seen).sort(), best = 0, run = 0, prev = '';
    list.forEach(function (d) {
      run = prev && T.shift(prev, 1) === d ? run + 1 : 1;
      best = Math.max(best, run);
      prev = d;
    });
    return { best: best, days: list.length };
  }

  function worksFor(author) {
    if (!cache[author]) {
      cache[author] = T.library.worksBy(author).catch(function (e) {
        delete cache[author];
        throw e;
      });
    }
    return cache[author];
  }

  function cover(id, title) {
    if (id) {
      var img = el('img', 'cover');
      img.src = T.library.coverUrl(id, 'M');
      img.alt = 'Cover of ' + title;
      img.loading = 'lazy';
      img.addEventListener('error', function () {
        img.replaceWith(el('div', 'cover placeholder', '\ud83d\udcd6'));
      });
      return img;
    }
    return el('div', 'cover placeholder', '\ud83d\udcd6');
  }

  function card(c) {
    var d = el('div', 'suggest');
    d.appendChild(cover(c.coverId, c.title));
    d.appendChild(el('div', 'title', c.title));
    d.appendChild(el('div', 'meta', c.author));
    var b = el('button', '', '+ Want to read');
    b.type = 'button';
    b.addEventListener('click', function () {
      T.modules.reading.addBook({
        title: c.title, author: c.author, status: 'Want to read', coverId: c.coverId
      });
    });
    d.appendChild(b);
    return d;
  }

  function suggest(box, books, authors) {
    var mine = ++token, owned = {};
    books.forEach(function (b) { owned[T.library.norm(b.title)] = true; });
    box.textContent = '';
    box.appendChild(el('p', 'empty', 'Finding suggestions\u2026'));
    Promise.all(authors.map(function (a) {
      return worksFor(a.name).then(function (w) {
        return { author: a.name, works: w };
      }, function () { return null; });
    })).then(function (res) {
      if (mine !== token) return;
      box.textContent = '';
      var seen = {}, cards = [];
      res.forEach(function (r) {
        if (!r) return;
        var n = 0;
        r.works.forEach(function (w) {
          var key = T.library.norm(w.title);
          if (n >= 3 || owned[key] || seen[key]) return;
          seen[key] = true;
          n++;
          cards.push({ title: w.title, author: r.author, coverId: w.coverId });
        });
      });
      if (!cards.length) {
        box.appendChild(el('p', 'empty', res.some(Boolean) ?
          'No new books found by your favourite authors.' :
          'Could not load suggestions (are you offline?).'));
        return;
      }
      cards.forEach(function (c) { box.appendChild(card(c)); });
    });
  }

  T.stats.reading = function (state) {
    var box = T.$('b-stats');
    if (!box) return;
    box.textContent = '';
    var finished = state.books.filter(function (b) { return b.status === 'Finished'; });
    var pages = 0, rSum = 0, rN = 0;
    state.log.forEach(function (l) { pages += l.pages; });
    state.books.forEach(function (b) { if (b.rating) { rSum += b.rating; rN++; } });
    var streak = longestStreak(state.log);
    var yr = String(new Date().getFullYear());

    var tiles = el('div', 'tiles');
    tiles.appendChild(T.tile(finished.length, 'books finished'));
    tiles.appendChild(T.tile(finished.filter(function (b) {
      return (b.finished || '').slice(0, 4) === yr;
    }).length, 'finished this year'));
    tiles.appendChild(T.tile(pages, 'pages logged'));
    tiles.appendChild(T.tile(streak.days ? round1(pages / streak.days) : 0, 'pages / reading day'));
    tiles.appendChild(T.tile(rN ? round1(rSum / rN) + ' \u2605' : '-', 'avg rating'));
    tiles.appendChild(T.tile(streak.best, 'longest streak (days)'));
    box.appendChild(tiles);

    // Genres: every book you've started counts once, highly rated ones (4+) count double.
    var g = {}, a = {}, aInfo = {};
    state.books.forEach(function (b) {
      if (b.status === 'Want to read') return;
      T.arr(b.genres).forEach(function (n) { tally(g, n, b.rating >= 4 ? 2 : 1); });
    });
    finished.forEach(function (b) {
      var name = (b.author || '').trim();
      if (!name) return;
      var key = name.toLowerCase();
      aInfo[key] = aInfo[key] || { name: name, rSum: 0, rN: 0 };
      if (b.rating) { aInfo[key].rSum += b.rating; aInfo[key].rN++; }
      tally(a, key, 1);
    });

    var genres = top(g).slice(0, 5);
    var gBlock = T.block('Favourite genres');
    if (genres.length) {
      genres.forEach(function (x) {
        gBlock.appendChild(T.statRow(x.name, x.n, genres[0].n, String(x.n)));
      });
    } else {
      gBlock.appendChild(el('p', 'empty', 'Genres appear once your books are matched online.'));
    }
    box.appendChild(gBlock);

    var authors = top(a).slice(0, 5).map(function (x) {
      var i = aInfo[x.name];
      return { name: i.name, n: x.n, avg: i.rN ? i.rSum / i.rN : 0 };
    });
    var aBlock = T.block('Favourite authors');
    if (authors.length) {
      authors.forEach(function (x) {
        var text = x.n + (x.n > 1 ? ' books' : ' book') + (x.avg ? ' \u00b7 ' + round1(x.avg) + ' \u2605' : '');
        aBlock.appendChild(T.statRow(x.name, x.n, authors[0].n, text));
      });
    } else {
      aBlock.appendChild(el('p', 'empty', 'Finish a book to see your authors.'));
    }
    box.appendChild(aBlock);

    var nBlock = T.block('Read next, from authors you like');
    var picks = authors.filter(function (x) { return !x.avg || x.avg >= 3; }).slice(0, 3);
    var list = el('div', 'suggestions');
    nBlock.appendChild(list);
    box.appendChild(nBlock);
    if (picks.length) {
      suggest(list, state.books, picks);
    } else {
      token++;
      list.appendChild(el('p', 'empty', 'Finish and rate some books to get suggestions.'));
    }
  };
})(window.Tracker);
