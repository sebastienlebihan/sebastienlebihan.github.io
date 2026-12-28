/* Hero drawing: test particles in a synthetic, time-dependent 2D turbulent field.
   A_z(x,y,t) = B0*y + dB * sum of 26 random modes, amplitudes giving E(k) ~ k^-5/3.
   B = curl(A_z z) and E_z = -dA_z/dt, so div B = 0, Faraday's law and E.B = 0 hold exactly.
   Mode frequencies: w = +-VA * (|k_x| + min(1, dB/B0) * kmin^(1/3) * k^(2/3)),
   i.e. counter-propagating Alfven waves plus an eddy-turnover term; phase speeds stay below c.
   Ultra-relativistic particles obey dp/dt = q(E + v x B) (Boris scheme): E_z does all the work.
   Photohadronic losses: above ln(p/p0) = ETH a proton interacts at a mean rate RATE and loses a fraction
   KAPPA of its momentum. Each event shows one photon and one neutrino, sent along the proton's direction
   in the page; in reality the pi0 channel gives photons and the pi+ channel gives neutrinos.
   The photon is absorbed after a mean path LGG (pair production); the neutrino leaves freely.
   Not included: feedback on the turbulence, other radiative losses, a self-consistent plasma flow.
   Larmor radii are exaggerated. B lies in the page, so a helix is seen side-on, as a wave. */
(function () {
  var cv = document.getElementById('field'), ctx = cv.getContext('2d');
  var amp = document.getElementById('amp'), out = document.getElementById('ampv'), btn = document.getElementById('play');
  var lines = document.createElement('canvas'), lctx = lines.getContext('2d');
  var seed = 11, W = 0, H = 0, left = 0, S = 1, modes = [], parts = [], rays = [], raf = 0, last = 0, grid = null, tick = 0;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches, playing = !still;
  var C = .085, RL0 = .008, SUB = 3; // c, Larmor radius at p0 in B0 (box units), substeps
  var VA = .2; // Alfven speed / c
  var ETH = 2.6, RATE = .35, KAPPA = .5, LGG = .12; // p-gamma threshold, rate (1/s), inelasticity, photon path
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

  var norm = 0;
  for (var i = 0; i < 26; i++) {
    var k = 5 * Math.pow(7, i / 25), t = rnd() * 6.2832, b = Math.pow(k / 5, -1 / 3);
    modes.push({ x: k * Math.cos(t), y: k * Math.sin(t), p: rnd() * 6.2832, a: b / k, k: k, s: rnd() < .5 ? -1 : 1, w: 0 });
    norm += b * b / 2;
  }
  norm = 1 / Math.sqrt(norm);

  function ratio() { return +amp.value; }
  function clock(dt) { // advance the phases
    var r = Math.min(1, ratio());
    modes.forEach(function (m) {
      m.w = m.s * VA * C * (Math.abs(m.x) + r * Math.pow(5, 1 / 3) * Math.pow(m.k, 2 / 3));
      m.p = (m.p + m.w * dt) % 6.283185307179586;
    });
  }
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
  function F(x, y) { // Bx, By, Ez/c in units of B0
    var gx = 0, gy = 0, s = 0, g = 0;
    for (var j = 0; j < modes.length; j++) {
      var m = modes[j], ph = m.x * x + m.y * y + m.p, c = m.a * Math.cos(ph);
      gx += c * m.x; gy += c * m.y; s += m.a * Math.sin(ph); g += c * m.w;
    }
    var f = fade(x), r = ratio() * norm;
    return [1 + r * f[0] * gy, -r * (f[0] * gx + f[1] * s), -r * f[0] * g / C];
  }

  function drawLines() {
    var st = 8, nx = Math.ceil(W / st) + 1, ny = Math.ceil(H / st) + 1, i, j, n, N = modes.length;
    if (!grid || grid.length !== nx * ny) grid = new Float32Array(nx * ny);
    var g = grid, r = ratio() * norm, f = [], sx = new Float32Array(N * nx), cx = new Float32Array(N * nx), sy = new Float32Array(N), cy = new Float32Array(N);
    for (i = 0; i < nx; i++) {
      f[i] = fade(i * st / S)[0] * r;
      for (n = 0; n < N; n++) { var ph = modes[n].x * i * st / S + modes[n].p; sx[i * N + n] = modes[n].a * Math.sin(ph); cx[i * N + n] = modes[n].a * Math.cos(ph); }
    }
    for (j = 0; j < ny; j++) {
      for (n = 0; n < N; n++) { sy[n] = Math.sin(modes[n].y * j * st / S); cy[n] = Math.cos(modes[n].y * j * st / S); }
      for (i = 0; i < nx; i++) {
        var sum = 0, o = i * N;
        if (f[i]) for (n = 0; n < N; n++) sum += sx[o + n] * cy[n] + cx[o + n] * sy[n];
        g[j * nx + i] = j * st / S + f[i] * sum;
      }
    }
    lctx.clearRect(0, 0, W, H); lctx.beginPath();
    var d = 24 / S;
    for (j = 0; j < ny - 1; j++) for (i = 0; i < nx - 1; i++) {
      var a = g[j * nx + i], b = g[j * nx + i + 1], c = g[(j + 1) * nx + i + 1], e = g[(j + 1) * nx + i];
      var mn = Math.min(a, b, c, e), mx = Math.max(a, b, c, e);
      for (n = Math.ceil(mn / d); n * d < mx; n++) {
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
    var m = 2 * Math.random() - 1, f = 6.2832 * Math.random(), q = Math.sqrt(1 - m * m);
    p.u = m; p.v = q * Math.cos(f); p.w = q * Math.sin(f); // momentum / p0, isotropic
    p.e = 0; p.t = []; return p;
  }
  function push(p, h) { // Boris: half drift, half E kick, rotation about B, half E kick, half drift
    var P = Math.hypot(p.u, p.v, p.w), k = C * h / RL0;
    p.x += p.u / P * C * h / 2; p.y += p.v / P * C * h / 2;
    var f = F(p.x, p.y), m = Math.hypot(f[0], f[1]);
    p.w += f[2] * k / 2;
    P = Math.hypot(p.u, p.v, p.w);
    if (m > 1e-9) {
      var bx = f[0] / m, by = f[1] / m, t = -m * k / P, c = Math.cos(t), s = Math.sin(t);
      var u = p.u, v = p.v, w = p.w, d = (u * bx + v * by) * (1 - c);
      p.u = u * c + by * w * s + bx * d;
      p.v = v * c - bx * w * s + by * d;
      p.w = w * c + (bx * v - by * u) * s;
    }
    p.w += f[2] * k / 2;
    P = Math.hypot(p.u, p.v, p.w);
    p.x += p.u / P * C * h / 2; p.y += p.v / P * C * h / 2;
    p.e = Math.log(P);
  }
  function out_(p) {
    var X = p.x * S, Y = p.y * S;
    return X < left * .98 || X > W + 10 || Y < -10 || Y > H + 10;
  }
  function interact(p) {
    var f = Math.atan2(p.v, p.u);
    p.u *= 1 - KAPPA; p.v *= 1 - KAPPA; p.w *= 1 - KAPPA; p.e += Math.log(1 - KAPPA);
    // a small opening angle keeps the two tracks apart on screen
    rays.push({ nu: false, x: p.x, y: p.y, f: f - .14, d: 0, end: Math.min(.4, .05 - LGG * Math.log(1 - Math.random())) });
    rays.push({ nu: true, x: p.x, y: p.y, f: f + .14, d: 0, end: 9 });
  }
  function drawRays() {
    rays.forEach(function (q) {
      var c = Math.cos(q.f), s = Math.sin(q.f), D = q.d * S, X = q.x * S, Y = q.y * S, a, l;
      if (q.d < .05) { // flash at the interaction point
        ctx.globalAlpha = 1 - q.d / .05; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(X, Y, 4 + q.d * 280, 0, 6.2832); ctx.stroke();
      }
      ctx.beginPath();
      if (q.nu) { // straight track
        a = Math.max(0, D - 70); ctx.moveTo(X + c * a, Y + s * a); ctx.lineTo(X + c * D, Y + s * D);
        ctx.strokeStyle = '#FFA9D6'; ctx.lineWidth = 2.2;
        ctx.globalAlpha = left ? Math.max(0, Math.min(1, (X + c * D - left * .92) / 60)) : 1;
      } else { // wave packet
        for (l = a = Math.max(0, D - 44); l <= D; l += 1.5) {
          var w = 4 * Math.sin(l * .75) * Math.sin(3.1416 * (l - a) / 44);
          l === a ? ctx.moveTo(X + c * l - s * w, Y + s * l + c * w) : ctx.lineTo(X + c * l - s * w, Y + s * l + c * w);
        }
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.globalAlpha = Math.max(0, Math.min(1, (q.end - q.d) / .04, left ? (X + c * D - left * .92) / 60 : 1));
      }
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
  }
  function step(p) {
    if (p.e > ETH && Math.random() < RATE / 60) interact(p);
    p.t.push(p.x * S, p.y * S); if (p.t.length > 120) p.t.splice(0, 2);
    if (out_(p) || p.e < -2) spawn(p);
  }
  function colour(e) { // sky blue to yellow
    var u = Math.min(1, Math.max(0, e / 2.2));
    return 'rgb(' + Math.round(154 + 86 * u) + ',' + Math.round(208 + 20 * u) + ',' + Math.round(240 - 174 * u) + ')';
  }
  function draw() {
    ctx.clearRect(0, 0, W, H); ctx.drawImage(lines, 0, 0, W, H);
    ctx.lineCap = 'round';
    drawRays();
    parts.forEach(function (p) {
      var c = colour(p.e), R = 1.8 + Math.max(0, Math.min(p.e, 3)) * 1.1, q = p.t;
      ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = R * .8; ctx.globalAlpha = .45;
      ctx.beginPath(); for (var i = 0; i < q.length; i += 2) i ? ctx.lineTo(q[i], q[i + 1]) : ctx.moveTo(q[i], q[i + 1]);
      ctx.stroke(); ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(p.x * S, p.y * S, R, 0, 6.2832); ctx.fill();
    });
  }
  function advance(n) { var h = 1 / 60 / SUB, i, s;
    while (n--) {
      for (s = 0; s < SUB; s++) { clock(h / 2); for (i = 0; i < parts.length; i++) push(parts[i], h); clock(h / 2); }
      for (i = 0; i < parts.length; i++) step(parts[i]);
      rays = rays.filter(function (q) {
        q.d += C / 60;
        var a = (q.d * S - 70), X = q.x * S + Math.cos(q.f) * a, Y = q.y * S + Math.sin(q.f) * a;
        return q.d < q.end && (a < 0 || (X > left * .85 && X < W && Y > 0 && Y < H));
      });
    }
  }
  function frame(t) {
    raf = 0; if (!playing || document.hidden) return;
    if (t - last < 250) advance(Math.min(3, Math.max(1, Math.round((t - last) / 16.7))));
    last = t; if (tick++ % 3 === 0) drawLines(); draw(); raf = requestAnimationFrame(frame);
  }
  function go() { if (!raf && playing) raf = requestAnimationFrame(frame); }

  function size() {
    var r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    if (Math.round(r.width) === W && Math.round(r.height) === H) return;
    W = Math.round(r.width); H = Math.round(r.height); S = Math.max(520, Math.min(W, 1100) * .75);
    left = getComputedStyle(cv).position === 'absolute' ? W * .47 : 0;
    [cv, lines].forEach(function (c) { c.width = W * dpr; c.height = H * dpr; });
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    parts = []; rays = []; for (var n = Math.round((W - left) * H / 9000); n--;) parts.push(spawn({}));
    advance(240); drawLines(); draw(); go();
  }
  amp.addEventListener('input', function () {
    out.textContent = ratio().toFixed(1); if (!playing || !ratio()) rays = []; parts.forEach(function (p) { p.t = []; if (!ratio()) spawn(p); });
    if (!playing) { parts.forEach(spawn); advance(240); } drawLines(); draw();
  });
  btn.textContent = playing ? 'Pause' : 'Play';
  btn.addEventListener('click', function () { playing = !playing; btn.textContent = playing ? 'Pause' : 'Play'; go(); });
  document.addEventListener('visibilitychange', go);
  addEventListener('resize', size); size();
})();
