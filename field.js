/* Hero drawing: field lines of a synthetic 2D turbulent field, with test particles.
   Field lines are level curves of a vector potential A(x,y) = B0*y + dB * sum of random modes.
   Particles stream along B and random-walk in log-energy at a rate growing as (dB/B0)^2. */
(function () {
  var cv = document.getElementById('field'), ctx = cv.getContext('2d');
  var amp = document.getElementById('amp'), out = document.getElementById('ampv'), btn = document.getElementById('play');
  var lines = document.createElement('canvas'), lctx = lines.getContext('2d');
  var seed = 11, W = 0, H = 0, left = 0, S = 1, modes = [], parts = [], raf = 0, last = 0;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches, playing = !still;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  function gauss() { return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random()); }

  var norm = 0;
  for (var i = 0; i < 26; i++) {
    var k = 5 * Math.pow(7, i / 25), t = rnd() * 6.2832, b = Math.pow(k / 5, -1 / 3);
    modes.push({ x: k * Math.cos(t), y: k * Math.sin(t), p: rnd() * 6.2832, a: b / k });
    norm += b * b / 2;
  }
  norm = 1 / Math.sqrt(norm);

  function ratio() { return +amp.value; }
  // the turbulence fades in from the left so the text sits on calm field
  function fade(x) {
    if (left === 0) return [1, 0];
    var u = Math.min(1, Math.max(0, (x * S - left * 0.72) / (left * 0.5)));
    return [u * u * (3 - 2 * u), u > 0 && u < 1 ? 6 * u * (1 - u) * S / (left * 0.5) : 0];
  }
  function A(x, y) {
    var s = 0;
    for (var j = 0; j < modes.length; j++) { var m = modes[j]; s += m.a * Math.sin(m.x * x + m.y * y + m.p); }
    return y + ratio() * norm * fade(x)[0] * s;
  }
  function B(x, y) {
    var gx = 0, gy = 0, s = 0;
    for (var j = 0; j < modes.length; j++) {
      var m = modes[j], ph = m.x * x + m.y * y + m.p, c = m.a * Math.cos(ph);
      gx += c * m.x; gy += c * m.y; s += m.a * Math.sin(ph);
    }
    var f = fade(x), r = ratio() * norm;
    return [1 + r * f[0] * gy, -r * (f[0] * gx + f[1] * s)];
  }

  function drawLines() {
    var st = 7, nx = Math.ceil(W / st) + 1, ny = Math.ceil(H / st) + 1, g = new Float32Array(nx * ny), i, j, lo = 1e9, hi = -1e9;
    for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) {
      var v = A(i * st / S, j * st / S); g[j * nx + i] = v; if (v < lo) lo = v; if (v > hi) hi = v;
    }
    lctx.clearRect(0, 0, W, H); lctx.beginPath();
    var d = 24 / S;
    for (j = 0; j < ny - 1; j++) for (i = 0; i < nx - 1; i++) {
      var a = g[j * nx + i], b = g[j * nx + i + 1], c = g[(j + 1) * nx + i + 1], e = g[(j + 1) * nx + i];
      var mn = Math.min(a, b, c, e), mx = Math.max(a, b, c, e);
      for (var n = Math.ceil(mn / d); n * d < mx; n++) {
        var L = n * d, q = [];
        if ((a < L) !== (b < L)) q.push((i + (L - a) / (b - a)) * st, j * st);
        if ((b < L) !== (c < L)) q.push((i + 1) * st, (j + (L - b) / (c - b)) * st);
        if ((e < L) !== (c < L)) q.push((i + (L - e) / (c - e)) * st, (j + 1) * st);
        if ((a < L) !== (e < L)) q.push(i * st, (j + (L - a) / (e - a)) * st);
        for (var z = 0; z + 3 < q.length; z += 4) { lctx.moveTo(q[z], q[z + 1]); lctx.lineTo(q[z + 2], q[z + 3]); }
      }
    }
    lctx.strokeStyle = '#3F8FBF'; lctx.lineWidth = 1.1; lctx.stroke();
    if (left) { // quiet the lines behind the text
      var gr = lctx.createLinearGradient(0, 0, left * 1.15, 0);
      gr.addColorStop(0, 'rgba(0,0,0,.93)'); gr.addColorStop(.7, 'rgba(0,0,0,.85)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.globalCompositeOperation = 'destination-out'; lctx.fillStyle = gr; lctx.fillRect(0, 0, left * 1.15, H);
      lctx.globalCompositeOperation = 'source-over';
    }
  }

  function spawn(p) {
    p.x = (left + Math.random() * (W - left)) / S; p.y = Math.random() * H / S;
    p.dir = Math.random() < .5 ? 1 : -1; p.e = 0; p.t = []; return p;
  }
  function step(p, dt) {
    var b = B(p.x, p.y), m = Math.hypot(b[0], b[1]) + 1e-6, v = .085 * p.dir * dt, r = ratio();
    // midpoint step keeps particles on their field line
    var h = B(p.x + b[0] / m * v / 2, p.y + b[1] / m * v / 2), hm = Math.hypot(h[0], h[1]) + 1e-6;
    p.x += h[0] / hm * v; p.y += h[1] / hm * v;
    if (Math.random() < .35 * dt) p.dir = -p.dir;
    var D = .05 * r * r;
    p.e = Math.max(0, p.e + D * dt + Math.sqrt(2 * D * dt) * gauss() * .6);
    p.t.push(p.x * S, p.y * S); if (p.t.length > 44) p.t.splice(0, 2);
    var X = p.x * S, Y = p.y * S;
    if (X < left * .98 || X > W + 10 || Y < -10 || Y > H + 10 || p.e > 4.5) spawn(p);
  }
  function colour(e) { // sky blue to yellow
    var u = Math.min(1, e / 2.2);
    return 'rgb(' + Math.round(154 + 86 * u) + ',' + Math.round(208 + 20 * u) + ',' + Math.round(240 - 174 * u) + ')';
  }
  function draw() {
    ctx.clearRect(0, 0, W, H); ctx.drawImage(lines, 0, 0, W, H);
    ctx.lineCap = 'round';
    parts.forEach(function (p) {
      var c = colour(p.e), R = 1.8 + Math.min(p.e, 3) * 1.1, q = p.t;
      ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = R * .8; ctx.globalAlpha = .45;
      ctx.beginPath(); for (var i = 0; i < q.length; i += 2) i ? ctx.lineTo(q[i], q[i + 1]) : ctx.moveTo(q[i], q[i + 1]);
      ctx.stroke(); ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(p.x * S, p.y * S, R, 0, 6.2832); ctx.fill();
    });
  }
  function advance(n) { while (n--) for (var i = 0; i < parts.length; i++) step(parts[i], 1 / 60); }
  function frame(t) {
    raf = 0; if (!playing || document.hidden) return;
    if (t - last < 250) advance(Math.min(3, Math.max(1, Math.round((t - last) / 16.7))));
    last = t; draw(); raf = requestAnimationFrame(frame);
  }
  function go() { if (!raf && playing) raf = requestAnimationFrame(frame); }

  function size() {
    var r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    if (Math.round(r.width) === W && Math.round(r.height) === H) return;
    W = Math.round(r.width); H = Math.round(r.height); S = Math.max(520, Math.min(W, 1100) * .75);
    left = getComputedStyle(cv).position === 'absolute' ? W * .47 : 0;
    [cv, lines].forEach(function (c) { c.width = W * dpr; c.height = H * dpr; });
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    parts = []; for (var n = Math.round((W - left) * H / 9000); n--;) parts.push(spawn({}));
    drawLines(); advance(240); draw(); go();
  }
  amp.addEventListener('input', function () {
    out.textContent = ratio().toFixed(1); parts.forEach(function (p) { p.t = []; if (!ratio()) p.e = 0; });
    drawLines(); if (!playing) { parts.forEach(spawn); advance(240); } draw();
  });
  btn.textContent = playing ? 'Pause' : 'Play';
  btn.addEventListener('click', function () { playing = !playing; btn.textContent = playing ? 'Pause' : 'Play'; go(); });
  document.addEventListener('visibilitychange', go);
  addEventListener('resize', size); size();
})();
