// Unit 06: fitting polynomials to ten noisy points.
// Step-through demos: #demo-fit (degrees 1, 3 and 9), #demo-penalty (four penalty strengths) and
// #demo-stop (gradient descent on the degree-9 fit). Widgets: #capacity (degree and penalty
// sliders, with both losses for every degree) and #early-stopping (the same gradient descent,
// stopped at any step). All five use one look: blue for training, orange for validation, a
// dashed grey hidden rule, and green for the choice the validation loss makes.

// Data, fits and the gradient descent run that every figure shares.
const u06 = (function () {
  // Data from the page's worked example: the hidden rule is sin(pi x), plus noise with std 0.25.
  const xTrain = [-1, -0.78, -0.56, -0.33, -0.11, 0.11, 0.33, 0.56, 0.78, 1];
  const yTrain = [-0.23, -0.28, -1.19, -1.31, -0.44, 0.75, 0.64, 1.24, 0.51, -0.21];
  const xVal = [0.63, -0.63, -0.73, -0.08, 0.88, 0.2, -0.16, -0.69, 0.12, 0.32, -0.09, -0.98, -0.92, 0.88, -0.35, -0.05, 0.68, -0.91, 0.94, 0.22];
  const yVal = [1.22, -0.86, -0.65, -0.3, 0.22, 0.36, -0.46, -0.88, 0.46, 0.88, -0.2, -0.6, -0.08, 0.1, -0.61, 0.3, 0.94, -0.74, 0.41, 0.96];
  const xMore = [0.87, 0.31, 0.8, 0.08, 0.19, 0.79, 0.75, 0.49, -0.55, 0.89, 0.81, -0.71, 0.76, -0.61, 0.09, 0.21, -0.44, 0.05, 0.86, -0.45, -0.88, 0.15, 0.14, -0.37, 0.41, 0.19, -0.14, -0.29, 0.64, 0.46];
  const yMore = [0.02, 0.54, 0.75, 0.17, 0.66, 0.72, 0.62, 1.24, -0.91, 0.11, 0.72, -1.18, 0.57, -0.41, 0.1, 0.39, -1.13, 0.43, 0.49, -1.1, -0.57, 0.32, 0.85, -1.04, 0.97, 0.56, -0.24, -0.79, 0.79, 1.03];
  const NOISE = 0.0625; // 0.25 squared: the validation MSE even the hidden rule gets, on average

  // Math ----------------------------------------------------------------------------------

  const powers = (x, k) => { const row = [1]; for (let j = 1; j <= k; j++) row.push(row[j - 1] * x); return row; };
  const poly = (w, x) => { let s = 0; for (let j = w.length - 1; j >= 0; j--) s = s * x + w[j]; return s; };
  const mse = (w, xs, ys) => xs.reduce((s, x, i) => s + (poly(w, x) - ys[i]) ** 2, 0) / xs.length;
  const truth = (x) => Math.sin(Math.PI * x);

  // Degree-k polynomial minimizing MSE + (lam/2)(w_1^2 + ... + w_k^2), like the page's fit():
  // least squares on the data rows plus k penalty rows, solved with Householder QR.
  function fit(xs, ys, k, lam) {
    const n = k + 1, c = Math.sqrt(lam * xs.length / 2);
    const A = xs.map((x) => powers(x, k));
    const b = ys.slice();
    for (let j = 1; j <= k; j++) { const row = new Array(n).fill(0); row[j] = c; A.push(row); b.push(0); }
    const m = A.length;
    for (let j = 0; j < n; j++) {
      let norm = 0;
      for (let i = j; i < m; i++) norm += A[i][j] ** 2;
      norm = Math.sqrt(norm);
      if (norm === 0) continue;
      const alpha = A[j][j] > 0 ? -norm : norm;
      const v = new Array(m).fill(0);
      for (let i = j; i < m; i++) v[i] = A[i][j];
      v[j] -= alpha;
      let vv = 0;
      for (let i = j; i < m; i++) vv += v[i] * v[i];
      if (vv === 0) continue;
      for (let col = j; col < n; col++) {
        let s = 0;
        for (let i = j; i < m; i++) s += v[i] * A[i][col];
        s = 2 * s / vv;
        for (let i = j; i < m; i++) A[i][col] -= s * v[i];
      }
      let s = 0;
      for (let i = j; i < m; i++) s += v[i] * b[i];
      s = 2 * s / vv;
      for (let i = j; i < m; i++) b[i] -= s * v[i];
    }
    const w = new Array(n).fill(0);
    for (let j = n - 1; j >= 0; j--) {
      let s = b[j];
      for (let col = j + 1; col < n; col++) s -= A[j][col] * w[col];
      w[j] = s / A[j][j];
    }
    return w;
  }
  // A fit to the ten training points, with both of its losses and its largest weight.
  const info = (w) => ({ w, train: mse(w, xTrain, yTrain), val: mse(w, xVal, yVal), big: Math.max(...w.map(Math.abs)) });

  // Gradient descent on the degree-9 training MSE, from all-zero weights with learning rate 0.3.
  // The MSE is a bowl: its gradient is H w − g, with H = (2/N) XᵀX and g = (2/N) Xᵀy. Along each
  // axis of the bowl (an eigenvector of H, with curvature lam) the weights close the gap to the
  // exact fit by a factor of 1 − η·lam per step, so the weights after any number of steps have a
  // closed form. Jacobi rotations find those axes.
  const weightsAt = (function () {
    const ETA = 0.3, n = 10, N = xTrain.length;
    const A = [], g = new Array(n).fill(0);
    for (let a = 0; a < n; a++) {
      A.push(new Array(n).fill(0));
      for (let b = 0; b < n; b++) for (const x of xTrain) A[a][b] += 2 * x ** (a + b) / N;
      xTrain.forEach((x, i) => { g[a] += 2 * x ** a * yTrain[i] / N; });
    }
    const V = A.map((_, i) => A.map((_, j) => +(i === j)));
    for (let sweep = 0; sweep < 60; sweep++) for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(A[p][q]) < 1e-300) continue;
      const th = (A[q][q] - A[p][p]) / (2 * A[p][q]);
      const t = (th < 0 ? -1 : 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), co = 1 / Math.sqrt(t * t + 1), si = t * co;
      for (let k = 0; k < n; k++) { const a = A[k][p], b = A[k][q]; A[k][p] = co * a - si * b; A[k][q] = si * a + co * b; }
      for (let k = 0; k < n; k++) { const a = A[p][k], b = A[q][k]; A[p][k] = co * a - si * b; A[q][k] = si * a + co * b; }
      for (let k = 0; k < n; k++) { const a = V[k][p], b = V[k][q]; V[k][p] = co * a - si * b; V[k][q] = si * a + co * b; }
    }
    const lam = A.map((row, i) => row[i]);
    const target = lam.map((l, i) => V.reduce((s, row, k) => s + row[i] * g[k], 0) / l); // the exact fit, along each axis
    return (step) => {
      const w = new Array(n).fill(0);
      lam.forEach((l, i) => { const a = target[i] * (1 - (1 - ETA * l) ** step); for (let k = 0; k < n; k++) w[k] += a * V[k][i]; });
      return w;
    };
  })();
  // The step where validation loss is lowest (305).
  const best = { step: 1, val: Infinity };
  for (let step = 1; step <= 5000; step++) { const v = mse(weightsAt(step), xVal, yVal); if (v < best.val) { best.val = v; best.step = step; } }

  // The data plot the demos share ------------------------------------------------------------
  // Axes with ticks, the hidden rule, the points, one fitted curve, and a thin line from each
  // point to the curve: its miss, the thing the loss squares and averages.
  //   o.curve(x): the fit's height.         o.fit: opacity of the fit and its misses (default 1).
  //   o.val: opacity of the validation points.   o.noise: opacity of the lines from each training
  //   point to the hidden rule, for the step before there is a fit.
  function plot(ctx, c, d, g, o) {
    const X = (x) => g.cx + x * g.sx, Y = (y) => g.cy - y * g.sy;
    const left = X(-1.05), right = X(1.05), top = Y(2.3), bottom = Y(-2.3);
    const fitA = o.fit === undefined ? 1 : o.fit, valA = o.val || 0;
    d.line(left, Y(0), right, Y(0), c.line, 1.5);
    d.line(left, top, left, bottom, c.muted, 1.5);
    d.line(left, bottom, right, bottom, c.muted, 1.5);
    for (const v of [-1, 0, 1]) {
      d.line(X(v), bottom, X(v), bottom + 5, c.muted, 1.5);
      d.text(d.fmt(v, 0), X(v), bottom + 16, { c: c.muted, s: 12, a: "center" });
      d.line(left - 5, Y(v), left, Y(v), c.muted, 1.5);
      d.text(d.fmt(v, 0), left - 9, Y(v), { c: c.muted, s: 12, a: "right" });
    }
    d.text("x", right + 7, bottom, { c: c.muted, s: 12 });
    d.text("y", left, top - 11, { c: c.muted, s: 12, a: "center" });

    ctx.save();
    ctx.beginPath(); ctx.rect(left, top, right - left, bottom - top); ctx.clip();
    ctx.strokeStyle = c.muted; ctx.lineWidth = 1.5; ctx.setLineDash([5, 5]);
    ctx.beginPath();
    for (let i = 0; i <= 100; i++) { const x = -1 + i * 0.02; if (i) ctx.lineTo(X(x), Y(truth(x))); else ctx.moveTo(X(x), Y(truth(x))); }
    ctx.stroke(); ctx.setLineDash([]);
    const misses = (xs, ys, to, color, alpha) => {
      if (alpha < 0.01) return;
      ctx.globalAlpha = alpha;
      xs.forEach((x, i) => d.line(X(x), Y(ys[i]), X(x), Y(d.clamp(to(x), -4, 4)), color, 1.5));
      ctx.globalAlpha = 1;
    };
    misses(xTrain, yTrain, truth, c.blue, o.noise || 0);
    if (o.curve && fitA > 0.01) {
      misses(xVal, yVal, o.curve, c.orange, fitA * valA);
      misses(xTrain, yTrain, o.curve, c.blue, fitA);
      ctx.globalAlpha = fitA;
      ctx.strokeStyle = c.ink; ctx.lineWidth = 3; ctx.lineJoin = "round";
      ctx.beginPath();
      for (let i = 0; i <= 210; i++) { const x = -1.05 + i * 0.01, y = d.clamp(o.curve(x), -4, 4); if (i) ctx.lineTo(X(x), Y(y)); else ctx.moveTo(X(x), Y(y)); }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    const ring = (x, y) => { ctx.strokeStyle = c.orange; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 7); ctx.stroke(); };
    if (valA > 0.01) { ctx.globalAlpha = valA; xVal.forEach((x, i) => ring(X(x), Y(yVal[i]))); ctx.globalAlpha = 1; }
    xTrain.forEach((x, i) => d.dot(X(x), Y(yTrain[i]), 5.5, c.blue));

    // The key sits in the upper left, where there are no points and no fit passes through.
    const kx = X(-0.84), ky = Y(2.02);
    d.line(kx, ky, kx + 22, ky, c.muted, 1.5, [5, 5]);
    d.text("hidden rule", kx + 30, ky, { c: c.muted, s: 12 });
    d.dot(kx + 11, ky + 20, 5.5, c.blue);
    d.text("training points", kx + 30, ky + 20, { c: c.blue, s: 12 });
    if (valA > 0.01) {
      ctx.globalAlpha = valA;
      ring(kx + 11, ky + 40);
      d.text("validation points", kx + 30, ky + 40, { c: c.orange, s: 12 });
      ctx.globalAlpha = 1;
    }
  }
  // Height of a curve part-way between two fits (m = 1.5 is halfway from fit 1 to fit 2).
  const between = (fits, m) => {
    const i = Math.max(0, Math.min(fits.length - 2, Math.floor(m))), t = m - i;
    return (x) => poly(fits[i].w, x) * (1 - t) + poly(fits[i + 1].w, x) * t;
  };
  return { xTrain, yTrain, xVal, yVal, xMore, yMore, NOISE, poly, mse, fit, info, weightsAt, best, plot, between };
})();

// Widgets --------------------------------------------------------------------------------------
(function () {
  const { svg, stage, controls, slider, buttons, button, readout, loop, fmt } = Learn;
  const { xTrain, yTrain, xVal, yVal, xMore, yMore, NOISE, poly, mse, fit, weightsAt, best } = u06;

  // Drawing helpers shared by both widgets -------------------------------------------------
  // Label positions use em units (dy), because the stage's font grows on a narrow screen. SMALL
  // caps that growth for the labels that sit among the data.

  const width = 720, rows = 19;
  const SMALL = "font-size: min(1em, 21px)";
  const DL = 40, DR = 388, DT = 10, DB = 312;       // data plot: x in [-1.05, 1.05], y in [-2.3, 2.3]
  const DX = (x) => (DL + DR) / 2 + x * (DR - DL) / 2.1;
  const DY = (y) => (DT + DB) / 2 - y * (DB - DT) / 4.6;
  const PX0 = 506, PX1 = 706, ETOP = 62, EBOT = DB; // loss chart, log scale from 2 down to 0.005
  const LOG_HI = Math.log10(2), LOG_LO = Math.log10(0.005);
  const EY = (m) => ETOP + (LOG_HI - Math.log10(Math.max(0.005, Math.min(2, m)))) / (LOG_HI - LOG_LO) * (EBOT - ETOP);

  let clipCount = 0;
  function dataPanel(root) {
    const id = `u06-clip-${++clipCount}`;
    const clip = svg("clipPath", { id }, svg("defs", {}, root));
    svg("rect", { x: DL, y: DT, width: DR - DL, height: DB - DT }, clip);
    svg("line", { x1: DL, y1: DY(0), x2: DR, y2: DY(0), class: "muted faint thin" }, root);
    svg("line", { x1: DL, y1: DT, x2: DL, y2: DB, class: "muted thin" }, root);
    svg("line", { x1: DL, y1: DB, x2: DR, y2: DB, class: "muted thin" }, root);
    for (const v of [-1, 0, 1]) {
      const label = v < 0 ? "−1" : String(v);
      svg("line", { x1: DX(v), y1: DB, x2: DX(v), y2: DB + 5, class: "muted thin" }, root);
      svg("text", { x: DX(v), y: DB + 5, dy: "1em", "text-anchor": "middle", class: "muted", text: label }, root);
      svg("line", { x1: DL - 5, y1: DY(v), x2: DL, y2: DY(v), class: "muted thin" }, root);
      svg("text", { x: DL - 8, y: DY(v), dy: "0.35em", "text-anchor": "end", class: "muted", text: label }, root);
    }
    svg("text", { x: DR + 6, y: DB, dy: "0.35em", class: "muted", text: "x" }, root);
    svg("text", { x: DL + 7, y: DT, dy: "0.8em", class: "muted", text: "y" }, root);
    const g = svg("g", { "clip-path": `url(#${id})` }, root);
    const rule = [];
    for (let i = 0; i <= 100; i++) { const x = -1 + i * 0.02; rule.push(`${DX(x)},${DY(Math.sin(Math.PI * x))}`); }
    svg("polyline", { points: rule.join(" "), class: "muted dashed thin" }, g);
    const curve = svg("polyline", { class: "ink", "stroke-linejoin": "round" }, g);
    const valDots = svg("g", { class: "orange" }, g);
    xVal.forEach((x, i) => svg("circle", { cx: DX(x), cy: DY(yVal[i]), r: 3.5, fill: "none", stroke: "currentColor", "stroke-width": 1.5 }, valDots));
    const trainDots = svg("g", { class: "blue" }, g);
    const moreDots = svg("g", { class: "blue" }, g);
    xTrain.forEach((x, i) => svg("circle", { cx: DX(x), cy: DY(yTrain[i]), r: 4, fill: "currentColor" }, trainDots));
    xMore.forEach((x, i) => svg("circle", { cx: DX(x), cy: DY(yMore[i]), r: 3, fill: "currentColor" }, moreDots));
    moreDots.style.display = "none";
    // The key sits in the upper left, where there are no points. Longest line first, so that on
    // a narrow screen (bigger letters) the lines that reach furthest right stay above the hump.
    [["○ validation points", "orange"], ["● training points", "blue"], ["╌ hidden rule", "muted"]].forEach(([text, cls], i) => {
      svg("text", { x: DX(-0.84), y: DT, dy: `${1.1 + 1.25 * i}em`, class: `${cls} halo`, style: SMALL, text }, root);
    });
    return {
      setCurve(w) {
        const pts = [];
        for (let i = 0; i <= 160; i++) {
          const x = -1.05 + 2.1 * i / 160;
          pts.push(`${DX(x)},${DY(Math.max(-4, Math.min(4, poly(w, x))))}`);
        }
        curve.setAttribute("points", pts.join(" "));
      },
      showMore(on) { moreDots.style.display = on ? "" : "none"; },
    };
  }

  // The loss chart's frame. The two names above it are the legend for its two lines. Returns a
  // group for the lines, so that the "noise" label stays on top of them.
  function lossAxes(root, xTitle) {
    for (const [m, label] of [[1, "1"], [0.1, "0.1"], [0.01, "0.01"]]) {
      svg("line", { x1: PX0 - 5, y1: EY(m), x2: PX1, y2: EY(m), class: "muted faint thin" }, root);
      svg("text", { x: PX0 - 9, y: EY(m), dy: "0.35em", "text-anchor": "end", class: "muted", text: label }, root);
    }
    svg("line", { x1: PX0, y1: EY(NOISE), x2: PX1, y2: EY(NOISE), class: "muted dashed thin" }, root);
    svg("line", { x1: PX0, y1: ETOP, x2: PX0, y2: EBOT, class: "muted thin" }, root);
    svg("line", { x1: PX0, y1: EBOT, x2: PX1, y2: EBOT, class: "muted thin" }, root);
    svg("text", { x: PX0 - 40, y: ETOP, dy: "-1.9em", class: "blue", text: "training loss" }, root);
    svg("text", { x: PX0 - 40, y: ETOP, dy: "-0.7em", class: "orange", text: "validation loss" }, root);
    svg("text", { x: (PX0 + PX1) / 2, y: EBOT + 5, dy: "2.25em", "text-anchor": "middle", class: "muted", text: xTitle }, root);
    const lines = svg("g", {}, root);
    svg("text", { x: PX1, y: EY(NOISE), dy: "-0.45em", "text-anchor": "end", class: "muted halo", style: SMALL, text: "noise" }, root);
    return lines;
  }
  const tick = (root, x, label) => {
    svg("line", { x1: x, y1: EBOT, x2: x, y2: EBOT + 5, class: "muted thin" }, root);
    svg("text", { x, y: EBOT + 5, dy: "1em", "text-anchor": "middle", class: "muted", text: label }, root);
  };

  // Small penalties print the way the text writes them (0.0001), down to 0.00001. Below that
  // the digits no longer fit beside a slider on a phone.
  const showLam = (lam) => (lam === 0 ? "0" : lam >= 0.9e-5 ? String(Number(lam.toPrecision(1))) : lam.toExponential(0));

  // Widget 1: degree and penalty ---------------------------------------------------------

  (function () {
    const figure = document.getElementById("capacity");
    if (!figure) return;
    const root = stage(figure, { rows, width });
    root.setAttribute("aria-label", "Left: noisy training and validation points with a polynomial fit. Right: training and validation loss for degrees 0 to 9.");
    const panel = dataPanel(root);
    const lines = lossAxes(root, "degree");
    const KX = (k) => PX0 + 10 + k * (PX1 - PX0 - 20) / 9;
    for (const k of [0, 3, 6, 9]) tick(root, KX(k), String(k));
    const marker = svg("line", { y1: ETOP, y2: EBOT, class: "muted thin" }, lines);
    const trainLine = svg("polyline", { class: "blue" }, lines);
    const valLine = svg("polyline", { class: "orange" }, lines);
    const bestRing = svg("circle", { r: 8, fill: "none", stroke: "currentColor", "stroke-width": 2, class: "green" }, lines);
    const trainDot = svg("circle", { r: 4.5, fill: "currentColor", class: "blue" }, lines);
    const valDot = svg("circle", { r: 4.5, fill: "currentColor", class: "orange" }, lines);

    const out = readout(figure);
    const ctl = controls(figure);
    const btns = buttons(figure);
    let degree = 3, lam = 0, more = false;

    function draw() {
      const xs = more ? xTrain.concat(xMore) : xTrain;
      const ys = more ? yTrain.concat(yMore) : yTrain;
      const tr = [], va = [];
      let current;
      for (let k = 0; k <= 9; k++) {
        const w = fit(xs, ys, k, lam);
        tr.push(mse(w, xs, ys));
        va.push(mse(w, xVal, yVal));
        if (k === degree) current = w;
      }
      panel.setCurve(current);
      panel.showMore(more);
      trainLine.setAttribute("points", tr.map((m, k) => `${KX(k)},${EY(m)}`).join(" "));
      valLine.setAttribute("points", va.map((m, k) => `${KX(k)},${EY(m)}`).join(" "));
      marker.setAttribute("x1", KX(degree)); marker.setAttribute("x2", KX(degree));
      trainDot.setAttribute("cx", KX(degree)); trainDot.setAttribute("cy", EY(tr[degree]));
      valDot.setAttribute("cx", KX(degree)); valDot.setAttribute("cy", EY(va[degree]));
      const lowest = va.indexOf(Math.min(...va));
      bestRing.setAttribute("cx", KX(lowest)); bestRing.setAttribute("cy", EY(va[lowest]));
      const biggest = Math.max(...current.map(Math.abs));
      out.innerHTML =
        `<span class="blue">training loss    ${fmt(tr[degree], 4)}</span>\n` +
        `<span class="orange">validation loss  <b>${fmt(va[degree], 4)}</b></span>  (noise ${NOISE})\n` +
        `largest weight   ${fmt(biggest, 1)}\n` +
        `<span class="green">lowest validation loss at degree ${lowest}</span>`;
    }

    slider(ctl, { label: "degree k", min: 0, max: 9, step: 1, value: degree }, (v) => { degree = v; draw(); });
    // 0 means no penalty; otherwise λ = 10^(-7 + v/4), so the slider spans 1e-7 to 1.
    slider(ctl, { label: "penalty λ", min: 0, max: 28, step: 1, value: 0, format: (v) => showLam(v === 0 ? 0 : 10 ** (-7 + v / 4)) }, (v) => {
      lam = v === 0 ? 0 : 10 ** (-7 + v / 4);
      draw();
    });
    const toggle = button(btns, "Add 30 training points", () => {
      more = !more;
      toggle.textContent = more ? "Back to 10 training points" : "Add 30 training points";
      draw();
    });
    draw();
  })();

  // Widget 2: early stopping ---------------------------------------------------------------
  // The whole run is known from the start (weightsAt), so the slider can stop it anywhere. The
  // widget opens on the finished run: both loss lines drawn and the overfit curve on the left.

  (function () {
    const figure = document.getElementById("early-stopping");
    if (!figure) return;
    const root = stage(figure, { rows, width });
    root.setAttribute("aria-label", "Left: the degree-9 fit after the chosen number of gradient descent steps. Right: training and validation loss against the step number, log scale, with step 305 marked.");
    const panel = dataPanel(root);
    const lines = lossAxes(root, "step");
    const MAX_LOG = 6; // run to a million steps
    const SX = (t) => PX0 + Math.log10(Math.max(1, t)) / MAX_LOG * (PX1 - PX0);
    for (const [t, label] of [[1, "1"], [100, "100"], [1e4, "10k"], [1e6, "1M"]]) tick(root, SX(t), label);

    // Slider stops: step 0, then steps spread evenly on a log scale up to a million. Step 305,
    // where validation loss is lowest, takes the place of the stop nearest to it.
    const STEPS = [0];
    for (let i = 0; i <= 50 * MAX_LOG; i++) { const t = Math.round(10 ** (i / 50)); if (t > STEPS[STEPS.length - 1]) STEPS.push(t); }
    const BEST = STEPS.reduce((b, t, i) => (Math.abs(t - best.step) < Math.abs(STEPS[b] - best.step) ? i : b), 0);
    STEPS[BEST] = best.step;
    const LAST = STEPS.length - 1;
    const runs = STEPS.map((t) => { const w = weightsAt(t); return { w, train: mse(w, xTrain, yTrain), val: mse(w, xVal, yVal) }; });
    const path = (key, upTo) => runs.slice(0, upTo + 1).map((r, i) => `${SX(STEPS[i])},${EY(r[key])}`).join(" ");

    // Faint lines show the whole run; the bold part is the training done so far.
    svg("polyline", { class: "blue faint", points: path("train", LAST) }, lines);
    svg("polyline", { class: "orange faint", points: path("val", LAST) }, lines);
    svg("line", { x1: SX(best.step), x2: SX(best.step), y1: ETOP, y2: EBOT, class: "green" }, lines);
    const marker = svg("line", { y1: ETOP, y2: EBOT, class: "muted thin" }, lines);
    const trainLine = svg("polyline", { class: "blue" }, lines);
    const valLine = svg("polyline", { class: "orange" }, lines);
    const trainDot = svg("circle", { r: 4.5, fill: "currentColor", class: "blue" }, lines);
    const valDot = svg("circle", { r: 4.5, fill: "currentColor", class: "orange" }, lines);
    svg("text", { x: SX(best.step) + 6, y: ETOP, dy: "1em", class: "green halo", text: `step ${best.step}` }, root);

    const out = readout(figure);
    const ctl = controls(figure);
    const btns = buttons(figure);
    let pos = LAST; // which slider stop is showing

    function draw() {
      const r = runs[pos], x = SX(STEPS[pos]);
      panel.setCurve(r.w);
      trainLine.setAttribute("points", path("train", pos));
      valLine.setAttribute("points", path("val", pos));
      marker.setAttribute("x1", x); marker.setAttribute("x2", x);
      trainDot.setAttribute("cx", x); trainDot.setAttribute("cy", EY(r.train));
      valDot.setAttribute("cx", x); valDot.setAttribute("cy", EY(r.val));
      out.innerHTML =
        `<span class="blue">training loss    ${fmt(r.train, 4)}</span>\n` +
        `<span class="orange">validation loss  <b>${fmt(r.val, 4)}</b></span>\n` +
        `<span class="green">its lowest       ${fmt(best.val, 4)}  at step ${best.step}</span>`;
    }

    // Play runs the training from where the slider is (or from step 0, if it is at the end).
    const RATE = LAST / 10; // slider stops per second: the whole run takes ten seconds
    let at = LAST;
    const player = loop(figure, (dt) => {
      if (!dt) return;
      at = Math.min(LAST, at + RATE * dt);
      pos = Math.floor(at);
      steps.show(pos);
      draw();
      if (pos >= LAST) stop();
    });
    player.pause(); // hold the finished run until the reader presses Play
    const stop = () => { player.pause(); toggle.textContent = "Play"; };
    const toggle = button(btns, "Play", () => {
      if (player.playing) { stop(); return; }
      at = pos >= LAST ? 0 : pos;
      player.play();
      toggle.textContent = "Pause";
    });
    button(btns, `Jump to step ${best.step}`, () => { stop(); steps.set(BEST); });
    // A million needs more room than a phone gives the number beside a slider, so it prints as 1M.
    const steps = slider(ctl, { label: "training steps", min: 0, max: LAST, step: 1, value: LAST, format: (i) => (STEPS[i] >= 1e6 ? "1M" : STEPS[i].toLocaleString("en-US")) }, (i) => {
      if (player.playing) stop();
      pos = i;
      draw();
    });
  })();
})();

// Step-through demos -------------------------------------------------------------------------

// Step-through: a straight line underfits, degree 3 fits, degree 9 overfits.
(function () {
  const U = u06, degrees = [1, 3, 9];
  const fits = degrees.map((k) => U.info(U.fit(U.xTrain, U.yTrain, k, 0)));
  const G = { cx: 212, cy: 176, sx: 172, sy: 66 };
  const PX = 420, BAR = 74; // the panel's left edge, and its bars' length per unit of loss
  Learn.demo(document.getElementById("demo-fit"), {
    height: 360,
    label: "Ten noisy training points with polynomial fits of degree 1, 3 and 9, then 20 validation points the fit never saw",
    steps: [
      { s: { fit: 0, m: 0, val: 0 }, cap: "The dashed curve is the hidden rule, sin(πx). The ten blue dots are the training points. Each thin blue line is one dot's noise. It puts the dot about 0.25 above or below the dashed curve." },
      { s: { fit: 1 }, cap: "Fit a straight line (degree 1). It can't bend, so it misses the dip and the hump. The thin lines now show each miss. Square them and average, and you get the training loss, 0.4364. This is underfitting." },
      { s: { m: 1 }, cap: "Degree 3 can turn twice. It follows the dip and the hump and ignores the small wobbles. The misses shrink, and the training loss drops to 0.0979." },
      { s: { m: 2 }, cap: "Degree 9 has ten weights for ten points. It passes through every dot, so there is nothing left to miss and its training loss is 0.0000. Between the dots it swings far away from the hidden rule." },
      { s: { val: 1 }, cap: "Now add the 20 validation points, which the fit never saw (orange rings). Degree 9 misses them badly, most of all near the two ends. Its validation loss is 1.4732. It learned the noise in its ten training points. This is overfitting." },
      { s: { m: 1 }, cap: "Back to degree 3. Its misses on the validation points are short, and its validation loss is 0.0699. The simpler curve does better on new data." },
    ],
    draw(ctx, s, c, d) {
      U.plot(ctx, c, d, G, { curve: U.between(fits, s.m), fit: s.fit, noise: 1 - s.fit, val: s.val });
      // The right-hand side swaps as the fit fades in: the note goes first, then the panel comes.
      const note = d.clamp(1 - 2 * s.fit, 0, 1), box = d.clamp(2 * s.fit - 1, 0, 1);
      if (note > 0.01) {
        // Before there is a fit: what a training point is made of, in the picture's colors.
        ctx.globalAlpha = note;
        d.text("each training point", PX + 14, 64, { c: c.blue, s: 13, w: 700 });
        d.parts([["y = ", c.ink], ["sin(πx)", c.muted], [" + ", c.ink], ["noise", c.blue]], PX + 14, 90, { s: 14, w: 700 });
        ctx.globalAlpha = 1;
      }
      if (box < 0.01) return;
      const i = Math.round(s.m), f = fits[i], lo = Math.min(1, Math.floor(s.m)), t = s.m - lo;
      const mix = (key) => fits[lo][key] * (1 - t) + fits[lo + 1][key] * t;
      const verdict = [["underfits", c.red], ["follows the trend", c.green], s.val > 0.5 ? ["overfits", c.red] : ["hits every dot", c.muted]][i];
      ctx.globalAlpha = box;
      d.panel(c, PX, 40, 208, 158 + 66 * s.val);
      d.text(`degree ${degrees[i]}`, PX + 14, 64, { c: c.ink, s: 17, w: 700 });
      d.text(`${degrees[i] + 1} weights`, PX + 14, 88, { c: c.muted, s: 13 });
      d.text(verdict[0], PX + 14, 110, { c: verdict[1], s: 13, w: 700 });
      // One row per loss: its name, then a bar as long as the loss with the number at its end.
      const row = (name, key, color, y) => {
        d.text(name, PX + 14, y, { c: color, s: 13, w: 700 });
        d.rect(PX + 14, y + 14, 2, 16, color);
        d.rect(PX + 14, y + 16, mix(key) * BAR, 12, color);
        d.text(f[key].toFixed(4), PX + 22 + mix(key) * BAR, y + 22, { c: c.ink, s: 15, w: 700 });
      };
      row("training loss", "train", c.blue, 142);
      // The panel grows first, then the validation row fades in.
      const valRow = d.clamp((s.val - 0.6) / 0.4, 0, 1);
      if (valRow > 0.01) {
        ctx.globalAlpha = box * valRow;
        row("validation loss", "val", c.orange, 204);
      }
      ctx.globalAlpha = 1;
    },
  });
})();

// Step-through: an L2 penalty shrinks the degree-9 fit's weights, and too much flattens it.
(function () {
  const U = u06, lams = [0, 0.0001, 0.01, 1];
  const fits = lams.map((lam) => U.info(U.fit(U.xTrain, U.yTrain, 9, lam)));
  const G = { cx: 204, cy: 176, sx: 164, sy: 66 };
  const PX = 412;                 // left edge of the right-hand column
  const ZERO = 128, UNIT = 9;     // weight chart: the zero line, and a bar's length per unit of weight
  const CUT = 6.2;                // weights bigger than this run off the chart
  const VX = PX + 58, VBAR = 56;  // validation rows: where the bars start, and their length per unit of loss
  Learn.demo(document.getElementById("demo-penalty"), {
    height: 360,
    label: "The degree-9 fit for four penalty strengths, with its nine penalized weights as bars. The weights shrink and the curve goes from wild swings to nearly flat. Validation loss is lowest at 0.01",
    steps: [
      { s: { m: 0, seen: 0, pick: 0 }, cap: "Degree 9 with no penalty (λ = 0). The curve hits every blue dot but swings wildly. Its weights are huge. Most of the purple bars run off the chart, and the largest weight is 270.4. Validation loss is 1.4732." },
      { s: { m: 1, seen: 1 }, cap: "Add a tiny penalty, λ = 0.0001. Big weights now cost something. The largest weight falls to 5.0, the swings calm down and validation loss drops to 0.1325." },
      { s: { m: 2, seen: 2 }, cap: "At λ = 0.01 the weights are smaller again and the curve is smooth. Training loss rises to 0.0954, because the curve no longer hits every blue dot. Validation loss is 0.0663." },
      { s: { m: 3, seen: 3 }, cap: "At λ = 1 the penalty wins. The largest weight is only 0.3, so the curve goes nearly flat. Training loss is 0.4667 and validation loss is 0.2629. Too much penalty underfits." },
      { s: { m: 2, pick: 1 }, cap: "So λ is a setting you pick by comparing validation losses, the same way you pick the degree. Of these four, λ = 0.01 has the lowest." },
    ],
    draw(ctx, s, c, d) {
      U.plot(ctx, c, d, G, { curve: U.between(fits, s.m), val: 1 });
      const i = Math.round(s.m), f = fits[i], lo = Math.min(2, Math.floor(s.m)), t = s.m - lo;
      d.text(`λ = ${lams[i]}`, PX, 22, { c: c.ink, s: 17, w: 700 });
      d.parts([["largest weight ", c.purple], [f.big.toFixed(1), c.ink]], PX, 48, { s: 13, w: 700 });

      // The nine weights the penalty charges for, as bars up (positive) and down (negative).
      for (const v of [-5, 5]) {
        d.line(PX + 22, ZERO - v * UNIT, PX + 216, ZERO - v * UNIT, c.line);
        d.text(d.fmt(v, 0), PX + 18, ZERO - v * UNIT, { c: c.muted, s: 12, a: "right" });
      }
      d.text("0", PX + 18, ZERO, { c: c.muted, s: 12, a: "right" });
      for (let j = 1; j <= 9; j++) {
        const w = fits[lo].w[j] * (1 - t) + fits[lo + 1].w[j] * t, x = PX + 27 + (j - 1) * 21, up = w > 0 ? -1 : 1;
        const len = Math.min(Math.abs(w), CUT) * UNIT;
        d.rect(x, Math.min(ZERO, ZERO + up * len), 15, len, c.purple);
        if (Math.abs(w) > CUT) {
          // Off the chart: an arrowhead where the bar is cut.
          ctx.fillStyle = c.purple;
          ctx.beginPath();
          ctx.moveTo(x - 2, ZERO + up * (len + 3)); ctx.lineTo(x + 17, ZERO + up * (len + 3)); ctx.lineTo(x + 7.5, ZERO + up * (len + 13));
          ctx.closePath(); ctx.fill();
        }
      }
      d.line(PX + 22, ZERO, PX + 216, ZERO, c.muted, 1.5);
      d.text("weights w₁ to w₉", PX + 119, 210, { c: c.muted, s: 12, a: "center" });

      // One row per penalty tried so far: its validation loss as a bar with the number at its end.
      d.text("λ", PX, 240, { c: c.muted, s: 13, w: 700 });
      d.text("validation loss", VX, 240, { c: c.orange, s: 13, w: 700 });
      lams.forEach((lam, k) => {
        const shown = d.clamp(s.seen - k + 1, 0, 1), y = 262 + k * 22;
        if (shown < 0.01) return;
        const picked = k === 2 && s.pick > 0.5, here = k === i;
        const ink = picked ? c.green : here ? c.ink : c.muted;
        ctx.globalAlpha = shown;
        d.text(String(lam), PX, y, { c: ink, s: 12, w: here ? 700 : 500 });
        d.rect(VX, y - 6, 2, 12, c.orange);
        ctx.globalAlpha = shown * (here ? 1 : 0.55);
        d.rect(VX, y - 5, fits[k].val * VBAR, 10, c.orange);
        ctx.globalAlpha = shown;
        const end = d.parts([[fits[k].val.toFixed(4), ink]], VX + 8 + fits[k].val * VBAR, y, { s: 12, w: here ? 700 : 500 });
        if (picked) d.text("lowest", VX + 16 + fits[k].val * VBAR + end, y, { c: c.green, s: 12, w: 700 });
        ctx.globalAlpha = 1;
      });
    },
  });
})();

// Step-through: gradient descent on the degree-9 fit, and the step where validation loss turns.
(function () {
  const U = u06;
  // Both losses at 241 step counts spread evenly on a log scale from 1 to 1,000,000.
  const curve = [];
  for (let i = 0; i <= 240; i++) { const w = U.weightsAt(10 ** (i / 40)); curve.push([U.mse(w, U.xTrain, U.yTrain), U.mse(w, U.xVal, U.yVal)]); }

  const G = { cx: 190, cy: 176, sx: 150, sy: 66 };
  const SX = (u) => 424 + u / 6 * 196;
  const EY = (m) => 116 + (Math.log10(2) - Math.log10(Math.max(m, 0.005))) / (Math.log10(2) - Math.log10(0.005)) * 190;
  const L10 = (v) => Math.log10(v);
  Learn.demo(document.getElementById("demo-stop"), {
    height: 360,
    label: "Left: the degree-9 curve during gradient descent. Right: training and validation loss against the step number, where validation loss turns back up after step 305",
    steps: [
      { s: { u: 0, seen: 0, mk: 0 }, cap: "Train the degree-9 curve with gradient descent, starting from all weights at zero. After 1 step the curve has barely left zero. The chart on the right tracks both losses." },
      { s: { u: L10(30), seen: L10(30) }, cap: "After 30 steps the curve has the rough shape of the data. Both losses are falling together. Training loss is 0.1933 and validation loss is 0.0945." },
      { s: { u: L10(305), seen: L10(305) }, cap: "At step 305 the validation loss reaches its lowest value, 0.0679. Training loss is 0.0836. The curve follows the dip and the hump." },
      { s: { u: 3, seen: 3 }, cap: "By step 1,000 training loss is down to 0.0373, but validation loss is back up to 0.1020. The extra steps are fitting noise in the ten blue dots." },
      { s: { u: 6, seen: 6 }, cap: "After a million steps training loss is 0.0114 and validation loss is 0.1542. The curve now bends to reach each blue dot." },
      { s: { u: L10(305), mk: 1 }, cap: "Early stopping means keeping the weights from step 305, where validation loss was lowest (green line). You get the smooth curve back without choosing a smaller model." },
    ],
    draw(ctx, s, c, d) {
      const w = U.weightsAt(10 ** s.u);
      U.plot(ctx, c, d, G, { curve: (x) => U.poly(w, x), val: 1 });
      const train = U.mse(w, U.xTrain, U.yTrain), val = U.mse(w, U.xVal, U.yVal);
      d.text(`step ${Math.round(10 ** s.u).toLocaleString("en-US")}`, 424, 22, { c: c.ink, s: 17, w: 700 });
      d.text(`training loss    ${train.toFixed(4)}`, 424, 48, { c: c.blue, s: 13, w: 700 });
      d.text(`validation loss  ${val.toFixed(4)}`, 424, 70, { c: c.orange, s: 13, w: 700 });
      for (const [m, label] of [[1, "1"], [0.1, "0.1"], [0.01, "0.01"]]) {
        d.line(SX(0), EY(m), SX(6), EY(m), c.line);
        d.text(label, SX(0) - 8, EY(m), { c: c.muted, s: 12, a: "right" });
      }
      d.line(SX(0), EY(0.005), SX(6), EY(0.005), c.muted, 1.5);
      d.line(SX(0), EY(2), SX(0), EY(0.005), c.muted, 1.5);
      for (const [u, label] of [[0, "1"], [2, "100"], [4, "10k"], [6, "1M"]]) d.text(label, SX(u), EY(0.005) + 15, { c: c.muted, s: 12, a: u === 6 ? "right" : "center" });
      d.text("steps (log scale)", SX(6), EY(0.005) + 34, { c: c.muted, s: 12, a: "right" });
      if (s.mk > 0.01) {
        ctx.globalAlpha = s.mk;
        d.line(SX(L10(U.best.step)), EY(2), SX(L10(U.best.step)), EY(0.005), c.green, 2);
        d.text("lowest validation loss", SX(L10(U.best.step)), EY(2) - 12, { c: c.green, s: 12, w: 700, a: "center" });
        ctx.globalAlpha = 1;
      }
      const last = Math.round(d.clamp(s.seen, 0, 6) * 40);
      for (const [k, color] of [[0, c.blue], [1, c.orange]]) {
        ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.lineJoin = "round";
        ctx.beginPath();
        for (let i = 0; i <= last; i++) { if (i) ctx.lineTo(SX(i / 40), EY(curve[i][k])); else ctx.moveTo(SX(i / 40), EY(curve[i][k])); }
        ctx.stroke();
      }
      d.dot(SX(s.u), EY(train), 5, c.blue);
      d.dot(SX(s.u), EY(val), 5, c.orange);
    },
  });
})();
