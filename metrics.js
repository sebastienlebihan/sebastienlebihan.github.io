/* Citation figures and graph, refreshed from the INSPIRE API on each visit.
   The numbers and dates written in index.html are the fallback if INSPIRE cannot be reached. */
(function () {
  var box = document.getElementById('metrics'), plot = document.getElementById('m-plot');
  if (!box || !plot) return;
  var API = 'https://inspirehep.net/api/literature?size=1000&q=', NS = 'http://www.w3.org/2000/svg';
  var pick = document.getElementById('m-pick'), end = plot.dataset.asof, width = 0;
  // one entry per paper: { id: arXiv number, title, dates of the citing papers }
  var papers = JSON.parse(document.getElementById('m-data').textContent);

  function fill() { // rebuild the menu, keeping the current choice
    var keep = pick.value;
    pick.textContent = '';
    [{ id: '', title: 'All papers' }].concat(papers).forEach(function (p) {
      var o = document.createElement('option'); o.value = p.id; o.textContent = p.title; pick.appendChild(o);
    });
    pick.value = papers.some(function (p) { return p.id === keep; }) ? keep : '';
  }

  function set(id, v) { document.getElementById(id).textContent = v; }
  function cites(n) { return n + (n === 1 ? ' citation' : ' citations'); }
  function day(t, o) { o.timeZone = 'UTC'; return new Date(t).toLocaleDateString('en-GB', o); }
  var FULL = { day: 'numeric', month: 'long', year: 'numeric' };
  // INSPIRE dates can be YYYY, YYYY-MM or YYYY-MM-DD
  function time(s) { var p = s.split('-'); return Date.UTC(+p[0], (p[1] || 1) - 1, +(p[2] || 1)); }
  function el(tag, a, parent, text) {
    var e = document.createElementNS(NS, tag);
    for (var k in a) e.setAttribute(k, a[k]);
    if (text !== undefined) e.textContent = text;
    parent.appendChild(e); return e;
  }

  function draw() {
    width = plot.clientWidth; if (!width) return;
    function sorted(l) { return l.map(time).sort(function (a, b) { return a - b; }); }
    var every = sorted([].concat.apply([], papers.map(function (p) { return p.dates; })));
    var one = papers.filter(function (p) { return p.id === pick.value; })[0], ts = one ? sorted(one.dates) : every, n = ts.length;
    if (!n) { plot.textContent = 'No citations yet.'; return; }
    var W = width, H = 210, L = 30, R = 40, T = 14, B = 30;
    // the time axis is the same for every choice, so graphs can be compared
    var a = new Date(every[0]), t0 = Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), 1), t1 = Math.max(time(end), every[every.length - 1]);
    if (t1 - t0 < 864e5 * 28) t1 = t0 + 864e5 * 28;
    var stepY = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000].filter(function (s) { return n / s <= 4; })[0] || Math.ceil(n / 4);
    var top = Math.ceil(n / stepY) * stepY;
    function X(t) { return L + (t - t0) / (t1 - t0) * (W - L - R); }
    function Y(v) { return H - B - v / top * (H - T - B); }
    plot.textContent = '';
    var s = el('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, role: 'img', tabindex: 0,
      'aria-label': (one ? one.title : 'All papers') + ', cumulative citations: 1 on ' + day(ts[0], FULL) + ', ' + n + ' on ' + day(t1, FULL) + '. Use the arrow keys to step through citations.' }, plot);
    for (var v = 0; v <= top; v += stepY) {
      el('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: v ? 'grid' : 'base' }, s);
      el('text', { x: L - 8, y: Y(v) + 5, 'text-anchor': 'end' }, s, v);
    }
    // month or year ticks, as many as fit
    var months = (new Date(t1).getUTCFullYear() - a.getUTCFullYear()) * 12 + new Date(t1).getUTCMonth() - a.getUTCMonth() + 1;
    var stepM = [1, 2, 3, 6, 12, 24, 60, 120].filter(function (m) { return months / m <= (W - L - R) / 66; })[0] || 120;
    for (var i = 0; i < months; i++) {
      var m = a.getUTCMonth() + i, t = Date.UTC(a.getUTCFullYear(), m, 1);
      if (stepM >= 12 ? (m % 12 || new Date(t).getUTCFullYear() % (stepM / 12)) : i % stepM) continue;
      if (i && (X(t) > W - R - 10 || X(t) < L + 88)) continue; // keep clear of the first label and the edge
      el('text', { x: X(t), y: H - 8, 'text-anchor': i ? 'middle' : 'start' }, s,
        day(t, stepM >= 12 ? { year: 'numeric' } : i === 0 || m % 12 === 0 ? { month: 'short', year: 'numeric' } : { month: 'short' }));
    }
    var d = 'M' + X(t0) + ' ' + Y(0);
    ts.forEach(function (t, i) { d += 'H' + X(t) + 'V' + Y(i + 1); });
    d += 'H' + X(t1);
    el('path', { d: d + 'V' + Y(0) + 'Z', class: 'area' }, s);
    el('path', { d: d, class: 'line' }, s);
    el('circle', { cx: X(t1), cy: Y(n), r: 4, class: 'dot' }, s);
    el('text', { x: X(t1) + 9, y: Y(n) + 5, class: 'last' }, s, n);

    var g = el('g', { visibility: 'hidden' }, s), rule = el('line', { y1: T, y2: H - B, class: 'rule' }, g), dot = el('circle', { r: 4, class: 'dot' }, g);
    var tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; plot.appendChild(tip);
    var at = n;
    function show(x, t, c) {
      g.setAttribute('visibility', 'visible'); rule.setAttribute('x1', x); rule.setAttribute('x2', x);
      dot.setAttribute('cx', x); dot.setAttribute('cy', Y(c));
      tip.hidden = false; tip.textContent = cites(c) + ', ' + day(t, { day: 'numeric', month: 'short', year: 'numeric' });
      var w = tip.offsetWidth; tip.style.left = Math.max(0, Math.min(W - w, x - w / 2)) + 'px';
    }
    function hide() { g.setAttribute('visibility', 'hidden'); tip.hidden = true; }
    s.addEventListener('pointermove', function (e) {
      var x = Math.max(L, Math.min(W - R, e.clientX - s.getBoundingClientRect().left));
      var t = t0 + (x - L) / (W - L - R) * (t1 - t0);
      show(x, t, ts.filter(function (q) { return q <= t; }).length);
    });
    s.addEventListener('pointerleave', hide); s.addEventListener('blur', hide);
    s.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      at = tip.hidden ? n : Math.max(1, Math.min(n, at + (e.key === 'ArrowLeft' ? -1 : 1)));
      show(X(ts[at - 1]), ts[at - 1], at);
    });
  }
  fill(); draw();
  pick.addEventListener('change', draw);
  addEventListener('resize', function () { if (plot.clientWidth !== width) draw(); });

  function get(q, fields) {
    return fetch(API + encodeURIComponent(q) + '&fields=' + fields)
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { return d.hits.hits.map(function (x) { return x.metadata; }); });
  }
  if (!window.fetch) return;
  get('a ' + box.dataset.author, 'control_number,arxiv_eprints.value,citation_count,authors.ids,titles.title').then(function (recs) {
    if (!recs.length) return;
    // dates of the citing papers, one paper at a time to stay under INSPIRE's rate limit
    return recs.reduce(function (p, m) {
      return p.then(function (all) {
        var paper = { id: ((m.arxiv_eprints || [])[0] || {}).value || String(m.control_number), title: m.titles[0].title, dates: [] };
        all.push(paper);
        if (!m.citation_count) return all;
        return get('refersto:recid:' + m.control_number, 'earliest_date').then(function (c) {
          paper.dates = c.map(function (x) { return x.earliest_date; }).filter(Boolean);
          return all;
        });
      });
    }, Promise.resolve([])).then(function (all) {
      var counts = recs.map(function (m) { return m.citation_count || 0; }).sort(function (a, b) { return b - a; });
      set('m-papers', recs.length);
      set('m-first', recs.filter(function (m) { // is the first listed author this INSPIRE profile?
        return (((m.authors || [])[0] || {}).ids || []).some(function (i) { return i.value === box.dataset.author; });
      }).length);
      set('m-cites', counts.reduce(function (a, b) { return a + b; }, 0));
      set('m-h', counts.filter(function (c, i) { return c > i; }).length);
      recs.forEach(function (m) {
        (m.arxiv_eprints || []).forEach(function (e) {
          var a = document.querySelector('[data-arxiv="' + e.value + '"]');
          if (a) a.textContent = cites(m.citation_count || 0);
        });
      });
      end = new Date().toISOString().slice(0, 10); papers = all; fill();
      set('m-date', day(time(end), FULL)); draw();
    });
  }).catch(function () { /* keep the figures already on the page */ });
})();
