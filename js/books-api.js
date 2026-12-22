(function (T) {
  'use strict';

  // Open Library: free, no API key. Used for covers, genres and author suggestions.
  var BASE = 'https://openlibrary.org/search.json';
  var el = T.el;

  var GENRES = [
    ['Fantasy', /fantasy/], ['Science fiction', /science fiction|sci-fi/],
    ['Mystery', /mystery|detective/], ['Thriller', /thriller|suspense/],
    ['Crime', /\bcrime\b/], ['Horror', /horror/], ['Romance', /romance/],
    ['Historical fiction', /historical fiction/], ['Adventure', /adventure/],
    ['Dystopian', /dystopi/], ['Classics', /classic/], ['Young adult', /young adult/],
    ['Biography & memoir', /biograph|memoir/], ['History', /\bhistory\b/],
    ['Science', /\bscience\b(?! fiction)/], ['Psychology', /psycholog/],
    ['Philosophy', /philosoph/], ['Self-help', /self-help|self help|personal development/],
    ['Business', /business|economics|entrepreneur/], ['Poetry', /poetry|poems/],
    ['Humor', /humou?r|comedy/], ['Graphic novels', /graphic novel|comics/],
    ['Travel', /travel/], ['Religion & spirituality', /religio|spiritual/],
    ['Cooking', /cook/]
  ];

  function get(url, ctrl) {
    if (typeof fetch !== 'function') return Promise.reject(new Error('fetch unavailable'));
    ctrl = ctrl || (typeof AbortController !== 'undefined' ? new AbortController() : null);
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 8000);
    return fetch(url, ctrl ? { signal: ctrl.signal } : undefined).then(function (r) {
      clearTimeout(timer);
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    }, function (e) {
      clearTimeout(timer);
      throw e;
    });
  }

  // Map noisy subject tags onto a short list of readable genres (most frequent first).
  function genresOf(subjects) {
    var list = T.arr(subjects).map(function (s) { return String(s).toLowerCase(); });
    var counts = [];
    GENRES.forEach(function (g) {
      var n = list.filter(function (s) { return g[1].test(s); }).length;
      if (n) counts.push({ name: g[0], n: n });
    });
    counts.sort(function (a, b) { return b.n - a.n; });
    var out = counts.slice(0, 3).map(function (c) { return c.name; });
    if (!out.length && list.some(function (s) { return /fiction/.test(s); })) out.push('Fiction');
    return out;
  }

  function lookup(title, author) {
    var url = BASE + '?title=' + encodeURIComponent(title) +
      (author ? '&author=' + encodeURIComponent(author) : '') +
      '&limit=1&fields=key,title,author_name,cover_i,subject';
    return get(url).then(function (j) {
      var d = T.arr(j && j.docs)[0];
      if (!d) return { found: false };
      return {
        found: true,
        coverId: Math.floor(T.num(d.cover_i)),
        genres: genresOf(d.subject),
        author: T.arr(d.author_name)[0] || ''
      };
    });
  }

  function worksBy(author) {
    var url = BASE + '?author=' + encodeURIComponent(author) +
      '&sort=editions&limit=20&fields=key,title,cover_i';
    return get(url).then(function (j) {
      return T.arr(j && j.docs).filter(function (d) {
        return d && typeof d.title === 'string' && /^\/works\/OL\d+W$/.test(d.key || '');
      }).map(function (d) {
        return { key: d.key, title: d.title, coverId: Math.floor(T.num(d.cover_i)) };
      });
    });
  }

  // Type-ahead search: returns up to 6 matches with title, author, cover, pages and genres.
  function search(query, ctrl) {
    var url = BASE + '?q=' + encodeURIComponent(query) + '&limit=6' +
      '&fields=key,title,author_name,cover_i,number_of_pages_median,subject';
    return get(url, ctrl).then(function (j) {
      return T.arr(j && j.docs).filter(function (d) {
        return d && typeof d.title === 'string' && d.title;
      }).map(function (d) {
        return {
          title: d.title,
          author: T.arr(d.author_name)[0] || '',
          coverId: Math.floor(T.num(d.cover_i)),
          pages: Math.floor(T.num(d.number_of_pages_median)),
          genres: genresOf(d.subject)
        };
      });
    });
  }

  function coverUrl(id, size) {
    return 'https://covers.openlibrary.org/b/id/' + Math.floor(T.num(id)) + '-' + (size || 'M') + '.jpg';
  }

  function norm(title) {
    return String(title || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  }

  function coverEl(id, title, size) {
    if (id) {
      var img = el('img', 'cover');
      img.src = coverUrl(id, size);
      img.alt = 'Cover of ' + title;
      img.loading = 'lazy';
      img.addEventListener('error', function () {
        img.replaceWith(el('div', 'cover placeholder', '\ud83d\udcd6'));
      });
      return img;
    }
    return el('div', 'cover placeholder', '\ud83d\udcd6');
  }

  T.library = {
    lookup: lookup, worksBy: worksBy, search: search, coverUrl: coverUrl, coverEl: coverEl,
    norm: norm, genresOf: genresOf
  };
})(window.Tracker);
