/* Hero drawing: a black-hole corona seen face-on, with test protons.

   Units: lengths in RS (Schwarzschild radius) and times in RS/c on the grid; protons and rays use box units.

   Space-time: Schwarzschild in Painleve-Gullstrand coordinates. Space is flat but falls inwards at
   u = r^(-1/2) (units RS = c = 1), so light moves at n - u r^ : nothing can move outwards inside r = 1.

   Plasma flow (prescribed): rotation at the Keplerian rate c sqrt(1/2) r^(-3/2), inflow at ALPHA times the
   orbital speed as in a hot, thick flow; inside the last stable orbit (3 RS) a geodesic plunge. Turbulence: eddies of random size,
   sign and lifetime, born outside 3 RS and carried around by the mean flow; they fade as ((r - 1) / 2)^2
   inside 3 RS, where the plunge leaves turbulence no time to develop. Speeds stay below c
   in the local free-falling frame.

   Magnetic field: B = curl(A z) in the page. A solves the induction equation on a polar grid,
     dA/dt = - v.grad(A) + eta lap(A) + s
   so field lines are carried, wound up and folded by the plasma, and reconnect through the resistivity eta.
   s feeds in new loops, because a flow in the plane cannot sustain a dynamo (Cowling's theorem).
   The electric field is E = -dA/dt = -(v x B)z - eta lap(A) - s: Faraday's law holds, and protons drift with
   the plasma at E x B / B^2.

   Protons: ultra-relativistic, H = |p| - u p_r, so
     dx/dt = p/|p| - u r^,   dp/dt = q(E + dx/dt x B) + r^(-3/2) [p - 3/2 p_r r^]
   with p measured in the local free-falling frame. In the plane this is the exact geodesic plus the exact
   Lorentz force; the momentum along z feels no gravity, as the field is taken to be uniform along z.
   Boris scheme, with a half kick of gravity on each side.
   Above ln(p/p0) = ETH a proton interacts with ambient light at a mean rate RATE, losing a fraction KAPPA of
   its momentum to one photon and one neutrino (in reality: pi0 gives photons, pi+ gives neutrinos).
   The photon is absorbed after a mean path LGG; the neutrino leaves, or falls into the hole.
   Photons and neutrinos follow null geodesics of the Schwarzschild metric (exact path shape).

   Not included: feedback of the field and of the protons on the flow, spin, other radiative losses. Larmor radii are exaggerated.
   Thin ring: photon sphere, 1.5 RS. */
(function () {
  var cv = document.getElementById('field'), ctx = cv.getContext('2d');
  var amp = document.getElementById('amp'), out = document.getElementById('ampv'), btn = document.getElementById('play');
  var lines = document.createElement('canvas'), lctx = lines.getContext('2d');
  var W = 0, H = 0, left = 0, S = 1, parts = [], rays = [], dust = [], raf = 0, last = 0, tick = 0;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches, playing = !still;
  var C = .085, RL0 = .006, SUB = 3; // c (box units per second), Larmor radius at p0 in B0, substeps
  var RS = .045, hx = 0, hy = 0; // black hole radius and position (box units)
  var ETH = 2.6, RATE = .2, KAPPA = .5, LGG = .12; // p-gamma threshold, rate (1/s), inelasticity, photon path
  var ALPHA = .12, ETA = .0008, RC = 6.5; // inflow / orbital speed, resistivity / r, corona radius (RS)

  // ---- grid: uniform in ln r and phi
  var NR = 100, NP = 200, RMAX = 22, DS = Math.log(RMAX) / (NR - 1), DP = 2 * Math.PI / NP, N = NR * NP;
  var A = new Float32Array(N), A2 = new Float32Array(N), psi = new Float32Array(N), src = new Float32Array(N);
  var A0 = new Float32Array(N), ur = new Float32Array(N), up = new Float32Array(N); // A0: A one step earlier
  var wa = new Float64Array(4), da = new Float64Array(4), wb = new Float64Array(4), db = new Float64Array(4), when = 1;
  var c4 = new Float64Array(4);
  var rad = [], mr = [], mp = [], eddies = [], DT = C / RS / 30; // the grid advances 30 times per second
  for (var i = 0; i < NR; i++) { rad[i] = Math.exp(i * DS); var f = flow(rad[i]); mr[i] = f[0]; mp[i] = f[1]; }

  function flow(r) { // mean radial and azimuthal speed / c
    var vk = Math.sqrt(.5 / r);
    if (r >= 3) return [-ALPHA * vk, vk];
    var E = Math.sqrt(8 / 9), g = Math.pow(3 / r - 1, 1.5) / 3, q = Math.max(r, 1.0005), T = (E - g / Math.sqrt(q)) / (1 - 1 / q);
    return [-ALPHA * vk * (r - 1) / 2 - g / T, Math.sqrt(3) / r / T];
  }
  function level() { return +amp.value; }
  function eddy(q, old) {
    q.r = Math.exp(Math.log(3) + Math.random() * Math.log(RC / 3)); q.f = 6.2832 * Math.random();
    q.s = q.r * (.13 + .15 * Math.random()); // size
    q.a = Math.random() < .5 ? -1 : 1; q.b = Math.random() < .5 ? -1 : 1; // sense of rotation, polarity of the loop
    q.life = 18 + 22 * Math.random(); q.t = old ? q.life * Math.random() : 0; return q;
  }
  // add h * exp(-d^2 / 2 s^2) around (r0, f0) to an array
  function bump(a, r0, f0, s, h) {
    var i0 = Math.max(0, Math.ceil(Math.log(Math.max(1, r0 - 3 * s)) / DS)), i1 = Math.min(NR - 1, Math.floor(Math.log(r0 + 3 * s) / DS));
    for (var i = i0; i <= i1; i++) {
      var r = rad[i], w = Math.min(NP / 2 - 1, Math.ceil(3 * s / Math.sqrt(r * r0) / DP)), c = Math.round(f0 / DP);
      for (var j = c - w; j <= c + w; j++) {
        var d2 = r * r + r0 * r0 - 2 * r * r0 * Math.cos(j * DP - f0);
        a[i * NP + ((j % NP) + NP) % NP] += h * Math.exp(-d2 / (2 * s * s));
      }
    }
  }
  function cubic(a, b, c, d, t) { return b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); }

  function evolve() { // one time step of the flow and of the induction equation
    var U = level(), i, j, k;
    psi.fill(0); src.fill(0); A0.set(A);
    eddies.forEach(function (q) {
      var m = flow(q.r); q.t += DT; q.r += m[0] * DT; q.f = (q.f + m[1] / q.r * DT) % 6.283185307;
      if (q.t > q.life || q.r < 1.3) eddy(q);
      var e = Math.sin(3.14159 * q.t / q.life); e *= e;
      if (U) { bump(psi, q.r, q.f, q.s, q.a * e * 1.65 * U * q.s); bump(src, q.r, q.f, q.s, q.b * e * 2 * 5.5 * U * q.s / q.life); }
    });
    for (i = 0; rad[i] < 3; i++) { // eddies and loops fade inside the last stable orbit
      var w = Math.pow((rad[i] - 1) / 2, 2);
      for (k = i * NP; k < (i + 1) * NP; k++) { psi[k] *= w; src[k] *= w; }
    }
    for (i = 0; i < NR; i++) {
      var r = rad[i], lo = Math.max(0, i - 1) * NP, hi = Math.min(NR - 1, i + 1) * NP, ds = (i === 0 || i === NR - 1 ? 1 : 2) * DS;
      for (j = 0; j < NP; j++) {
        k = i * NP + j;
        var jp = i * NP + (j + 1) % NP, jm = i * NP + (j + NP - 1) % NP;
        var a = mr[i] + (psi[jp] - psi[jm]) / (2 * DP * r), b = mp[i] - (psi[hi + j] - psi[lo + j]) / (ds * r), g = Math.min(1, 1 / Math.sqrt(r)), v = Math.sqrt((a + g) * (a + g) + b * b);
        if (v > .95) { a = (a + g) * .95 / v - g; b *= .95 / v; } // local speed below c
        ur[k] = a; up[k] = b;
        // semi-Lagrangian step: fetch A where this plasma was one step ago (bicubic)
        var x = Math.min(NR - 1.001, Math.max(0, i - a / r * DT / DS)), y = j - b / r * DT / DP + NP;
        var x0 = Math.floor(x), y0 = Math.floor(y), tx = x - x0, ty = y - y0;
        for (var m = -1; m < 3; m++) {
          var q = Math.min(NR - 1, Math.max(0, x0 + m)) * NP;
          c4[m + 1] = cubic(A[q + (y0 - 1) % NP], A[q + y0 % NP], A[q + (y0 + 1) % NP], A[q + (y0 + 2) % NP], ty);
        }
        A2[k] = cubic(c4[0], c4[1], c4[2], c4[3], tx) + src[k] * DT;
      }
    }
    for (i = 0; i < NR; i++) {
      r = rad[i]; lo = Math.max(0, i - 1) * NP; hi = Math.min(NR - 1, i + 1) * NP;
      for (j = 0; j < NP; j++) {
        k = i * NP + j; jp = i * NP + (j + 1) % NP; jm = i * NP + (j + NP - 1) % NP;
        var lap = i === 0 || i === NR - 1 ? 0 : ((A2[hi + j] - 2 * A2[k] + A2[lo + j]) / (DS * DS) + (A2[jp] - 2 * A2[k] + A2[jm]) / (DP * DP)) / (r * r);
        A[k] = i === NR - 1 ? r * Math.sin(j * DP) : A2[k] + ETA * r * lap * DT; // uniform field far away
      }
    }
  }
  function reset() { // start from a field already wound up and tangled, then let it relax
    var i, j, U = level();
    for (i = 0; i < NR; i++) for (j = 0; j < NP; j++) A[i * NP + j] = rad[i] * Math.sin(j * DP - 14 * mp[i] / rad[i]);
    eddies = []; for (i = 0; i < 40; i++) { var q = eddy({}, true); eddies.push(q); bump(A, q.r, q.f, q.s, q.b * 5.5 * U * q.s); }
    for (i = 0; i < 60; i++) evolve();
  }
  function weights(t, w, d) { // cubic interpolation: weights of the four nodes, and of the derivative
    w[0] = .5 * t * (-1 + t * (2 - t)); w[1] = 1 + .5 * t * t * (3 * t - 5); w[2] = .5 * t * (1 + t * (4 - 3 * t)); w[3] = .5 * t * t * (t - 1);
    d[0] = .5 * (-1 + t * (4 - 3 * t)); d[1] = .5 * t * (9 * t - 10); d[2] = .5 * (1 + t * (8 - 9 * t)); d[3] = .5 * t * (3 * t - 2);
  }
  // Fields at a point in box units: Bx, By and Ez/c in fx, fy, fz. All three are derivatives of one smooth
  // interpolation of A in space and time, so protons keep to their field lines and p_z + qA is conserved.
  var fx = 0, fy = 0, fz = 0, vx = 0, vy = 0;
  function sample(px, py) {
    var x = (px - hx) / RS, y = (py - hy) / RS, r = Math.sqrt(x * x + y * y), c = x / r, s = y / r;
    if (r >= RMAX) { fx = 1; fy = 0; fz = 0; return; }
    var a = Math.max(0, Math.log(r) / DS), b = Math.atan2(y, x) / DP; if (b < 0) b += NP;
    var i = Math.min(NR - 2, Math.floor(a)), j = Math.floor(b), Ar = 0, Af = 0, At = 0;
    weights(a - i, wa, da); weights(b - j, wb, db);
    for (var m = 0; m < 4; m++) {
      var o = Math.min(NR - 1, Math.max(0, i + m - 1)) * NP;
      for (var n = 0; n < 4; n++) {
        var k = o + (j + n - 1 + NP) % NP, d = A[k] - A0[k], v = A0[k] + when * d;
        Ar += da[m] * wb[n] * v; Af += wa[m] * db[n] * v; At += wa[m] * wb[n] * d;
      }
    }
    var R = Af / DP / r, F = -Ar / DS / r;
    fx = R * c - F * s; fy = R * s + F * c; fz = -At / DT;
  }
  function wind(px, py) { // plasma velocity / c at a point, in vx, vy (bilinear)
    var x = (px - hx) / RS, y = (py - hy) / RS, r = Math.sqrt(x * x + y * y), c = x / r, s = y / r;
    if (r >= RMAX) { vx = vy = 0; return; }
    var a = Math.max(0, Math.log(r) / DS), b = Math.atan2(y, x) / DP; if (b < 0) b += NP;
    var i = Math.min(NR - 2, Math.floor(a)), j = Math.floor(b) % NP, j1 = (j + 1) % NP, t = Math.min(1, a - i), u = b - Math.floor(b);
    var k0 = i * NP + j, k1 = i * NP + j1, w0 = (1 - t) * (1 - u), w1 = (1 - t) * u, w2 = t * (1 - u), w3 = t * u;
    var R = w0 * ur[k0] + w1 * ur[k1] + w2 * ur[k0 + NP] + w3 * ur[k1 + NP], F = w0 * up[k0] + w1 * up[k1] + w2 * up[k0 + NP] + w3 * up[k1 + NP];
    vx = R * c - F * s; vy = R * s + F * c;
  }

  // ---- field lines: level curves of A
  var pix = null; // for each screen node: grid cell and weights
  function drawLines() {
    var st = 8, nx = Math.ceil(W / st) + 1, ny = Math.ceil(H / st) + 1, i, j, n;
    if (!pix || pix.nx !== nx || pix.ny !== ny || pix.W !== W) {
      pix = { nx: nx, ny: ny, W: W, k: new Int32Array(nx * ny), j1: new Int32Array(nx * ny), t: new Float32Array(nx * ny), u: new Float32Array(nx * ny), g: new Float32Array(nx * ny) };
      for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) {
        var x = (i * st / S - hx) / RS, y = (j * st / S - hy) / RS, r = Math.hypot(x, y), o = j * nx + i;
        if (r >= RMAX) { pix.k[o] = -1; pix.g[o] = y; continue; }
        var a = Math.max(0, Math.log(r) / DS), b = Math.atan2(y, x) / DP; if (b < 0) b += NP;
        var i0 = Math.min(NR - 2, Math.floor(a)), j0 = Math.floor(b) % NP;
        pix.k[o] = i0 * NP + j0; pix.j1[o] = i0 * NP + (j0 + 1) % NP; pix.t[o] = a - i0; pix.u[o] = b - Math.floor(b);
      }
    }
    var g = pix.g;
    for (n = nx * ny; n--;) {
      var k = pix.k[n]; if (k < 0) continue;
      var k1 = pix.j1[n], t = pix.t[n], u = pix.u[n];
      g[n] = (1 - t) * ((1 - u) * A[k] + u * A[k1]) + t * ((1 - u) * A[k + NP] + u * A[k1 + NP]);
    }
    lctx.clearRect(0, 0, W, H); lctx.beginPath();
    var d = 1.2;
    for (j = 0; j < ny - 1; j++) for (i = 0; i < nx - 1; i++) {
      var a = g[j * nx + i], b = g[j * nx + i + 1], c = g[(j + 1) * nx + i + 1], e = g[(j + 1) * nx + i];
      var mn = Math.min(a, b, c, e), mx = Math.max(a, b, c, e);
      for (n = Math.ceil(mn / d); n * d < mx; n++) {
        var L = n * d, c1 = 0, X0 = 0, Y0 = 0, X1, Y1;
        for (var s = 0; s < 4; s++) { // the four sides of the cell
          var p = s === 0 ? a : s === 1 ? b : s === 2 ? e : a, q = s === 0 ? b : s === 1 ? c : s === 2 ? c : e;
          if ((p < L) === (q < L)) continue;
          var f = (L - p) / (q - p);
          X1 = (s === 1 ? i + 1 : s === 3 ? i : i + f) * st; Y1 = (s === 0 ? j : s === 2 ? j + 1 : j + f) * st;
          if (c1++ % 2) { lctx.moveTo(X0, Y0); lctx.lineTo(X1, Y1); } else { X0 = X1; Y0 = Y1; }
        }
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

  function spawn(p) { // injected in the corona, isotropic
    var r = Math.sqrt(4 + Math.random() * (RC * RC - 4)) * RS, a = 6.2832 * Math.random();
    p.x = hx + r * Math.cos(a); p.y = hy + r * Math.sin(a);
    var m = 2 * Math.random() - 1, f = 6.2832 * Math.random(), q = Math.sqrt(1 - m * m);
    p.u = m; p.v = q * Math.cos(f); p.w = q * Math.sin(f); // momentum / p0
    p.e = 0; p.t = []; return p;
  }
  function fall(p, h) { // motion for a time h: along p at c, while space falls inwards
    var P = Math.hypot(p.u, p.v, p.w), x = p.x - hx, y = p.y - hy, r = Math.sqrt(x * x + y * y), g = Math.sqrt(RS / r) / r;
    p.x += (p.u / P - g * x) * C * h; p.y += (p.v / P - g * y) * C * h;
  }
  function pull(p, h) { // gravity acting on the momentum
    var x = (p.x - hx) / RS, y = (p.y - hy) / RS, r2 = x * x + y * y, k = Math.pow(r2, -.75) * C * h / RS, d = 1.5 * (p.u * x + p.v * y) / r2;
    p.u += k * (p.u - d * x); p.v += k * (p.v - d * y);
  }
  function push(p, h) { // half motion, half gravity, Boris (half E, rotation about B, half E), half gravity, half motion
    var k = C * h / RL0, P;
    fall(p, h / 2); pull(p, h / 2);
    sample(p.x, p.y);
    var m = Math.hypot(fx, fy), x = p.x - hx, y = p.y - hy, r = Math.sqrt(x * x + y * y);
    var e = (fz - Math.sqrt(RS / r) * (x * fy - y * fx) / r) * k / 2; // electric field in the free-falling frame
    p.w += e; P = Math.hypot(p.u, p.v, p.w);
    if (m > 1e-9) {
      var bx = fx / m, by = fy / m, t = -m * k / P, c = Math.cos(t), s = Math.sin(t);
      var u = p.u, v = p.v, w = p.w, d = (u * bx + v * by) * (1 - c);
      p.u = u * c + by * w * s + bx * d;
      p.v = v * c - bx * w * s + by * d;
      p.w = w * c + (bx * v - by * u) * s;
    }
    p.w += e; pull(p, h / 2); fall(p, h / 2);
    p.e = Math.log(Math.hypot(p.u, p.v, p.w));
  }
  function out_(p) {
    var X = p.x * S, Y = p.y * S;
    return X < left * .98 || X > W + 10 || Y < -10 || Y > H + 10;
  }
  function hole(q) { return Math.hypot(q.x - hx, q.y - hy); }
  function ray(p, nu, f, end) {
    rays.push({ nu: nu, x: p.x, y: p.y, x0: p.x, y0: p.y, u: Math.cos(f), v: Math.sin(f), d: 0, end: end, t: [p.x * S, p.y * S], gone: false });
  }
  function fly(q, l) { // move a photon or neutrino by a length l along its geodesic (midpoint rule)
    function bend(x, y, u, v) {
      var r2 = x * x + y * y, h = x * v - y * u, k = 1.5 * RS * h * h / (r2 * r2 * Math.sqrt(r2)), a = x * u + y * v;
      return [-k * (x - a * u), -k * (y - a * v)];
    }
    var x = q.x - hx, y = q.y - hy, a = bend(x, y, q.u, q.v), u = q.u + a[0] * l / 2, v = q.v + a[1] * l / 2, n = Math.hypot(u, v);
    u /= n; v /= n; a = bend(x + u * l / 2, y + v * l / 2, u, v);
    q.x += u * l; q.y += v * l;
    q.u += a[0] * l; q.v += a[1] * l; n = Math.hypot(q.u, q.v); q.u /= n; q.v /= n;
  }
  function interact(p) {
    var f = Math.atan2(p.v, p.u);
    p.u *= 1 - KAPPA; p.v *= 1 - KAPPA; p.w *= 1 - KAPPA; p.e += Math.log(1 - KAPPA);
    // a small opening angle keeps the two tracks apart on screen
    ray(p, false, f - .14, Math.min(.4, .05 - LGG * Math.log(1 - Math.random())));
    ray(p, true, f + .14, 9);
  }
  function drawRays() {
    rays.forEach(function (q) {
      var t = q.t, n = t.length, i;
      if (q.d < .05) { // flash at the interaction point
        ctx.globalAlpha = 1 - q.d / .05; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(q.x0 * S, q.y0 * S, 4 + q.d * 280, 0, 6.2832); ctx.stroke();
      }
      if (n < 4) return;
      var edge = left ? (t[n - 2] - left * .92) / 60 : 1;
      ctx.beginPath();
      if (q.nu) {
        for (i = 0; i < n; i += 2) i ? ctx.lineTo(t[i], t[i + 1]) : ctx.moveTo(t[i], t[i + 1]);
        ctx.strokeStyle = '#FFA9D6'; ctx.lineWidth = 2.2; ctx.globalAlpha = Math.max(0, Math.min(1, edge));
      } else { // wave packet laid along the path
        var step = C / 60 * S, s0 = q.d * S - (n / 2 - 1) * step;
        for (i = 0; i < n; i += 2) {
          var a = Math.max(0, i - 2), b = Math.min(n - 2, i + 2), dx = t[b] - t[a], dy = t[b + 1] - t[a + 1], m = Math.hypot(dx, dy) || 1;
          var w = 4 * Math.sin((s0 + i / 2 * step) * .75) * Math.sin(3.1416 * i / (n - 2));
          i ? ctx.lineTo(t[i] - dy / m * w, t[i + 1] + dx / m * w) : ctx.moveTo(t[i], t[i + 1]);
        }
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.globalAlpha = Math.max(0, Math.min(1, (q.end - q.d) / .04, edge));
      }
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
  }
  function stepRay(q) { // false once there is nothing left to draw
    var keep = Math.round((q.nu ? 70 : 44) / (C / 60 * S)) * 2 + 2;
    q.d += C / 60;
    if (!q.gone) {
      for (var i = 0; i < 2; i++) { // coordinate speed of light along the path
        var r = hole(q), g = Math.sqrt(RS / r), c = (q.u * (q.x - hx) + q.v * (q.y - hy)) / r;
        fly(q, C / 120 * (Math.sqrt(Math.max(0, 1 - g * g * (1 - c * c))) - g * c));
      } q.t.push(q.x * S, q.y * S);
      if (hole(q) < RS) q.gone = true;
    } else q.t.splice(0, 2); // swallowed: the tail follows
    if (q.t.length > keep) q.t.splice(0, 2);
    return q.d < q.end && q.t.length > 2 && q.t[0] > left * .85 - 1 && q.t[0] < W && q.t[1] > 0 && q.t[1] < H;
  }
  function step(p) {
    if (p.e > ETH && Math.random() < RATE / 60) interact(p);
    p.t.push(p.x * S, p.y * S); if (p.t.length > 120) p.t.splice(0, 2);
    if (out_(p) || p.e < -2 || hole(p) < RS) spawn(p);
  }

  // ---- plasma: specks carried by the flow
  function feed(q, old) {
    var r = (old ? 1.5 + (RC - 1.5) * Math.pow(Math.random(), .67) : RC + .8 * Math.random()) * RS, a = 6.2832 * Math.random();
    q.x = hx + r * Math.cos(a); q.y = hy + r * Math.sin(a); q.t = []; q.n = Math.floor(5 * Math.random()); return q;
  }
  function drift(q) {
    wind(q.x, q.y); q.x += vx * C / 60; q.y += vy * C / 60;
    if (q.n++ % 5 === 0) { q.t.push(q.x, q.y); if (q.t.length > 26) q.t.splice(0, 2); }
    var r = hole(q) / RS; if (r < 1 || r > RC + 1.5) feed(q);
  }
  function drawDust() {
    ctx.lineWidth = 1.8; ctx.strokeStyle = '#FFB347';
    dust.forEach(function (q) {
      var t = q.t; if (t.length < 4) return;
      ctx.beginPath(); for (var i = 0; i < t.length; i += 2) i ? ctx.lineTo(t[i] * S, t[i + 1] * S) : ctx.moveTo(t[i] * S, t[i + 1] * S);
      ctx.lineTo(q.x * S, q.y * S); ctx.globalAlpha = .8 * Math.max(0, Math.min(1, (RC + 1 - hole(q) / RS) / 1.5)); ctx.stroke();
    });
    ctx.globalAlpha = 1;
  }
  function drawGlow() { // hot corona, brighter towards the hole
    var X = hx * S, Y = hy * S, R = RS * S * (RC + 1.5), g = ctx.createRadialGradient(X, Y, 0, X, Y, R), i, r;
    for (i = 0; i <= 30; i++) { r = Math.max(1, (RC + 1.5) * i / 30); g.addColorStop(i / 30, 'rgba(120,200,240,' + (.55 * (Math.pow(r, -.8) - Math.pow(RC + 1.5, -.8))).toFixed(3) + ')'); }
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X, Y, R, 0, 6.2832); ctx.fill();
  }
  function drawHole() {
    var X = hx * S, Y = hy * S, R = RS * S;
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(X, Y, R, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.globalAlpha = .8;
    ctx.beginPath(); ctx.arc(X, Y, R * 1.5, 0, 6.2832); ctx.stroke(); ctx.globalAlpha = 1;
  }
  function colour(e) { // sky blue to yellow
    var u = Math.min(1, Math.max(0, e / 2.2));
    return 'rgb(' + Math.round(154 + 86 * u) + ',' + Math.round(208 + 20 * u) + ',' + Math.round(240 - 174 * u) + ')';
  }
  function draw() {
    ctx.clearRect(0, 0, W, H); drawGlow(); ctx.drawImage(lines, 0, 0, W, H);
    ctx.lineCap = 'round'; drawDust(); drawRays();
    parts.forEach(function (p) {
      var c = colour(p.e), R = 1.8 + Math.max(0, Math.min(p.e, 3)) * 1.1, q = p.t;
      ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = R * .8; ctx.globalAlpha = .45;
      ctx.beginPath(); for (var i = 0; i < q.length; i += 2) i ? ctx.lineTo(q[i], q[i + 1]) : ctx.moveTo(q[i], q[i + 1]);
      ctx.stroke(); ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(p.x * S, p.y * S, R, 0, 6.2832); ctx.fill();
    });
    drawHole();
  }
  function advance(n) {
    var h = 1 / 60 / SUB, i, s;
    while (n--) {
      if (tick % 2 === 0) evolve();
      for (s = 0; s < SUB; s++) { // time within the current grid step
        when = (tick % 2 + (s + .5) / SUB) / 2;
        for (i = 0; i < parts.length; i++) push(parts[i], h);
      }
      tick++;
      for (i = 0; i < parts.length; i++) step(parts[i]);
      rays = rays.filter(stepRay);
      for (i = 0; i < dust.length; i++) drift(dust[i]);
    }
  }
  var shown = 0;
  function frame(t) {
    raf = 0; if (!playing || document.hidden) return;
    if (t - last < 250) advance(Math.min(3, Math.max(1, Math.round((t - last) / 16.7))));
    last = t; if (shown++ % 2 === 0) drawLines(); draw(); raf = requestAnimationFrame(frame);
  }
  function go() { if (!raf && playing) raf = requestAnimationFrame(frame); }

  function size() {
    var r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1), i;
    if (Math.round(r.width) === W && Math.round(r.height) === H) return;
    W = Math.round(r.width); H = Math.round(r.height); S = Math.max(520, Math.min(W, 1100) * .75);
    left = getComputedStyle(cv).position === 'absolute' ? W * .47 : 0;
    [cv, lines].forEach(function (c) { c.width = W * dpr; c.height = H * dpr; });
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    hx = (left + .56 * (W - left)) / S; hy = (left ? .4 : .5) * H / S; pix = null;
    if (!eddies.length) reset();
    parts = []; rays = []; dust = [];
    for (i = left ? 70 : 36; i--;) parts.push(spawn({}));
    for (i = left ? 110 : 70; i--;) dust.push(feed({}, true));
    advance(120); drawLines(); draw(); go();
  }
  amp.addEventListener('input', function () {
    out.textContent = level().toFixed(2);
    if (!playing) { rays = []; reset(); parts.forEach(spawn); advance(120); drawLines(); draw(); }
  });
  btn.textContent = playing ? 'Pause' : 'Play';
  btn.addEventListener('click', function () { playing = !playing; btn.textContent = playing ? 'Pause' : 'Play'; go(); });
  document.addEventListener('visibilitychange', go);
  addEventListener('resize', size); size();
})();
