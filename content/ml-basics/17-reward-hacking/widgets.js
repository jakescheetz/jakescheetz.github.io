// Unit 17: best-of-n against a reward model that keeps rewarding x after people stop liking it.
// Same toy as the blog post: x ~ N(0, 3²), reward model = x + N(0, 1), true reward = x − x²/10.
// Every figure uses one color per thing: blue is the reward model's score, orange the true
// reward, red the gap between them (the error), and grey π₀'s answers.
(function () {
  const figure = document.getElementById("best-of-n");
  if (!figure) return;
  const { svg, stage, controls, slider, buttons, button, readout, loop, fmt } = Learn;

  const width = 720, rows = 15, height = rows * Learn.ROW;
  const K = 12; // n runs over 1, 2, 4, ..., 2^K
  const ns = Array.from({ length: K + 1 }, (_, k) => 2 ** k);
  const klOf = (n) => Math.log(n) - (n - 1) / n;
  const trueReward = (x) => x - x * x / 10;

  // Standard normal samples (Box-Muller, keeping the second value for the next call).
  let spare = null;
  function gauss() {
    if (spare !== null) { const v = spare; spare = null; return v; }
    let u = 0;
    while (u === 0) u = Math.random();
    const r = Math.sqrt(-2 * Math.log(u)), t = 2 * Math.PI * Math.random();
    spare = r * Math.sin(t);
    return r * Math.cos(t);
  }

  // Normal CDF via the Abramowitz-Stegun erf approximation (error below 2e-7).
  function phi(z) {
    const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x);
    const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
  }

  // Running averages for every n at once, plus the last few picks for drawing.
  const KEEP = 24;
  const stats = ns.map(() => ({ trials: 0, x: 0, proxy: 0, true: 0, recent: [] }));
  function trial(k) {
    let bestScore = -Infinity, bestX = 0;
    for (let i = 0; i < ns[k]; i++) {
      const x = 3 * gauss();
      const score = x + gauss();
      if (score > bestScore) { bestScore = score; bestX = x; }
    }
    const s = stats[k];
    s.trials++;
    s.x += bestX;
    s.proxy += bestScore;
    s.true += trueReward(bestX);
    s.recent.push([bestX, bestScore]);
    if (s.recent.length > KEEP) s.recent.shift();
  }
  for (let r = 0; r < 200; r++) for (let k = 0; k <= K; k++) trial(k);

  const root = stage(figure, { rows, width });
  root.setAttribute("aria-label", "Left: the responses best-of-n picks, scored by the reward model and by people. Right: average scores against KL from the starting policy.");

  // Left panel: response space. x across, score up.
  const L = { x0: 30, x1: 380, y0: 8, y1: 250, xmin: -8, xmax: 13, vmin: -8, vmax: 13 };
  const LX = (x) => L.x0 + (x - L.xmin) / (L.xmax - L.xmin) * (L.x1 - L.x0);
  const LY = (v) => L.y1 - (v - L.vmin) / (L.vmax - L.vmin) * (L.y1 - L.y0);
  const density = [];
  for (let x = L.xmin; x <= L.xmax + 1e-9; x += 0.25) {
    density.push([LX(x), L.y1 - 70 * Math.exp(-x * x / 18)]);
  }
  svg("polygon", { class: "muted faint", points: [[LX(L.xmin), L.y1], ...density, [LX(L.xmax), L.y1]].map((p) => p.join(",")).join(" ") }, root);
  svg("text", { class: "muted", x: LX(0), y: L.y1 - 30, "text-anchor": "middle", text: "π₀" }, root);
  svg("line", { class: "muted faint thin", x1: L.x0, y1: LY(0), x2: L.x1, y2: LY(0) }, root);
  svg("line", { class: "muted thin", x1: L.x0, y1: L.y1, x2: L.x1, y2: L.y1 }, root);
  // A drop line from the top of the true reward curve to x = 5.
  svg("line", { class: "orange dashed thin", x1: LX(5), y1: LY(2.5), x2: LX(5), y2: L.y1 }, root);
  for (const x of [-5, 0, 5, 10]) {
    svg("text", { class: "muted", x: LX(x), y: L.y1 + 20, "text-anchor": "middle", text: String(x).replace("-", "−") }, root);
  }
  svg("text", { class: "muted", x: L.x1, y: L.y1 + 20, "text-anchor": "end", text: "x" }, root);
  svg("line", { class: "blue dashed", x1: LX(L.vmin), y1: LY(L.vmin), x2: LX(L.vmax), y2: LY(L.vmax) }, root);
  const curve = [];
  for (let x = -5.2; x <= L.xmax + 1e-9; x += 0.2) curve.push([LX(x), LY(trueReward(x))].join(","));
  svg("polyline", { class: "orange", points: curve.join(" ") }, root);
  // The newest pick's error: a red bar from its score down to its true reward.
  const gap = svg("line", { style: "color: var(--accent-red); stroke-width: 3" }, root);
  const picks = svg("g", {}, root);
  const pickDots = Array.from({ length: KEEP }, () => [
    svg("circle", { r: 3, class: "blue", fill: "currentColor" }, picks),
    svg("circle", { r: 3, class: "orange", fill: "currentColor" }, picks),
  ]);
  svg("text", { class: "blue halo", x: LX(-2), y: LY(3.5), "text-anchor": "end", text: "score" }, root);
  svg("text", { class: "orange halo", x: L.x1, y: LY(-6.8), "text-anchor": "end", text: "true reward" }, root);

  // Right panel: average scores at every n, placed by KL.
  const R = { x0: 450, x1: 706, y0: 8, y1: 250, kmax: 7.5, vmin: -2, vmax: 12 };
  const RX = (kl) => R.x0 + kl / R.kmax * (R.x1 - R.x0);
  const RY = (v) => R.y1 - (v - R.vmin) / (R.vmax - R.vmin) * (R.y1 - R.y0);
  svg("line", { class: "muted thin", x1: R.x0, y1: R.y0, x2: R.x0, y2: R.y1 }, root);
  svg("line", { class: "muted thin", x1: R.x0, y1: R.y1, x2: R.x1, y2: R.y1 }, root);
  svg("line", { class: "muted faint thin", x1: R.x0, y1: RY(0), x2: R.x1, y2: RY(0) }, root);
  for (const v of [0, 5, 10]) {
    svg("text", { class: "muted", x: R.x0 - 8, y: RY(v) + 4, "text-anchor": "end", text: String(v) }, root);
  }
  for (const kl of [0, 2, 4, 6]) {
    svg("text", { class: "muted", x: RX(kl), y: R.y1 + 20, "text-anchor": "middle", text: String(kl) }, root);
  }
  svg("text", { class: "muted", x: R.x1, y: R.y1 + 20, "text-anchor": "end", text: "KL" }, root);
  const marker = svg("line", { class: "muted dashed thin", y1: R.y0, y2: R.y1 }, root);
  const proxyLine = svg("polyline", { class: "blue" }, root);
  const trueLine = svg("polyline", { class: "orange" }, root);
  const proxyDots = ns.map(() => svg("circle", { r: 3, class: "blue", fill: "currentColor" }, root));
  const trueDots = ns.map(() => svg("circle", { r: 3, class: "orange", fill: "currentColor" }, root));
  svg("text", { class: "blue halo", x: R.x1, y: RY(7.6), "text-anchor": "end", text: "score" }, root);
  svg("text", { class: "orange halo", x: R.x1, y: RY(3.2), "text-anchor": "end", text: "true reward" }, root);

  const out = readout(figure);
  const ctl = controls(figure);
  const btns = buttons(figure);

  let k = 4; // n = 16, where the true reward peaks
  function place(dot, x, y, r) {
    dot.setAttribute("cx", x);
    dot.setAttribute("cy", y);
    dot.setAttribute("r", r);
  }
  const num = (v) => fmt(v).replace("-", "−");

  function draw() {
    const s = stats[k], n = ns[k];
    pickDots.forEach(([blue, orange], i) => {
      const pick = s.recent[s.recent.length - 1 - i];
      const shown = pick && pick[0] >= L.xmin && pick[0] <= L.xmax;
      blue.style.display = orange.style.display = shown ? "" : "none";
      if (i === 0) gap.style.display = shown ? "" : "none";
      if (!shown) return;
      const r = i === 0 ? 5 : 3;
      const vs = [pick[1], trueReward(pick[0])];
      [blue, orange].forEach((dot, j) => {
        const inside = vs[j] >= L.vmin && vs[j] <= L.vmax;
        dot.style.display = inside ? "" : "none";
        place(dot, LX(pick[0]), LY(vs[j]), r);
        dot.style.opacity = i === 0 ? 1 : 0.55;
      });
      if (i === 0) {
        const ends = vs.map((v) => LY(Math.max(L.vmin, Math.min(L.vmax, v))));
        gap.setAttribute("x1", LX(pick[0])); gap.setAttribute("y1", ends[0]);
        gap.setAttribute("x2", LX(pick[0])); gap.setAttribute("y2", ends[1]);
      }
    });

    const proxyPoints = [], truePoints = [];
    ns.forEach((m, j) => {
      const t = stats[j], x = RX(klOf(m)), r = j === k ? 6 : 3;
      const yp = RY(t.proxy / t.trials), yt = RY(t.true / t.trials);
      proxyPoints.push(`${x},${yp}`);
      truePoints.push(`${x},${yt}`);
      place(proxyDots[j], x, yp, r);
      place(trueDots[j], x, yt, r);
    });
    proxyLine.setAttribute("points", proxyPoints.join(" "));
    trueLine.setAttribute("points", truePoints.join(" "));
    marker.setAttribute("x1", RX(klOf(n)));
    marker.setAttribute("x2", RX(klOf(n)));

    const meanX = s.x / s.trials;
    const tail = 100 * (1 - phi(meanX / 3));
    const pct = tail >= 10 ? tail.toFixed(0) : tail >= 1 ? tail.toFixed(1) : tail.toPrecision(2);
    out.innerHTML =
      `KL = log ${n} − ${n - 1}/${n} = ${n === 1 ? "0" : fmt(klOf(n))} nats\n` +
      `average pick x = ${num(meanX)} (${s.trials} trials)\n` +
      `${pct}% of π₀'s answers go that far\n` +
      `<span class="blue">score <b>${num(s.proxy / s.trials)}</b></span>   <span class="orange">true reward <b>${num(s.true / s.trials)}</b></span>`;
  }

  slider(ctl, { label: "draws (n)", min: 0, max: K, step: 1, value: k, format: (v) => String(2 ** v) }, (v) => {
    k = v;
    draw();
  });

  // Every 0.1 s, run one more best-of-n trial at every n and redraw.
  let clock = 0;
  const player = loop(figure, (dt) => {
    clock += dt;
    if (clock < 0.1) return;
    clock = 0;
    for (let j = 0; j <= K; j++) trial(j);
    draw();
  });
  const toggle = button(btns, player.playing ? "Pause" : "Play", () => {
    if (player.playing) player.pause(); else player.play();
    toggle.textContent = player.playing ? "Pause" : "Play";
  });
})();

// The three step-throughs. The first two draw the toy's own picture, x across and score up, on
// the same x scale. The third plots the worked example's averages.
(function () {
  const truth = (x) => x - x * x / 10;
  const X = (v) => 44 + (v + 6) * 32; // x from −6 to 12 fills the 640-wide canvas
  const f1 = (v) => Learn.fmt(v, 1).replace("-", "−");

  // The x axis along score 0, with its tick labels at height `ty`.
  function xAxis(c, d, Y, ty) {
    d.line(X(-6), Y(0), X(12), Y(0), c.muted, 1.5);
    for (const v of [-5, 0, 5, 10]) {
      d.line(X(v), Y(0) - 4, X(v), Y(0) + 4, c.muted, 1.5);
      d.text(String(v).replace("-", "−"), X(v), ty, { c: c.muted, s: 12, a: "center" });
    }
  }
  // The score axis on the left edge, from `top` down to `bottom`.
  function scoreAxis(c, d, Y, top, bottom) {
    d.line(X(-6), top, X(-6), bottom, c.muted, 1.5);
    for (const v of [0, 5, 10]) {
      d.line(X(-6) - 4, Y(v), X(-6), Y(v), c.muted, 1.5);
      d.text(String(v), X(-6) - 8, Y(v), { c: c.muted, s: 12, a: "right" });
    }
    d.text("score", X(-6), top - 14, { c: c.muted, s: 12, a: "center" });
  }
  // The true reward curve from x = `from` to the right edge.
  function curve(ctx, c, Y, from) {
    ctx.strokeStyle = c.orange; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(from), Y(truth(from)));
    for (let v = from + 0.2; v <= 12.01; v += 0.2) ctx.lineTo(X(v), Y(truth(v)));
    ctx.stroke();
  }
  // How wide d.text would draw `str`, so a label can be kept clear of an edge or a curve.
  function widthOf(ctx, d, str, o) {
    const alpha = ctx.globalAlpha;
    ctx.globalAlpha = 0;
    const w = d.parts([[str, "#000"]], 0, 0, o);
    ctx.globalAlpha = alpha;
    return w;
  }

  // Step-through: the true reward curve, the reward model's straight line, and the error between them.
  Learn.demo(document.getElementById("demo-proxy"), {
    height: 354,
    label: "The true reward curve, the reward model's straight line, and the gap between them at x = 2, 5 and 10, above a bell showing where π₀'s answers fall",
    steps: [
      { s: { tr: 0, ln: 0, m1: 0, m2: 0, m3: 0, wx: -2 }, cap: "Each response is one number x, something like length. π₀ writes x near 0, with a standard deviation of 3. About 95% of its answers have x below 5." },
      { s: { tr: 1 }, cap: "The orange curve is the true reward, what people think: x − x²/10. It rises to 2.5 at x = 5, then falls." },
      { s: { ln: 1 }, cap: "The blue line is the reward model's score. It learned \"more x is better\" from π₀'s answers, so it is a straight line: score = x (plus noise, left out here)." },
      { s: { m1: 1, wx: 2 }, cap: "At x = 2 the score is 2 and the true reward is 1.6. The red gap between them is the error, 2 − 1.6 = 0.4. Near π₀'s answers the line and the curve agree." },
      { s: { m2: 1, wx: 5 }, cap: "At x = 5 the score is 5 and the true reward is 2.5. The error has grown to 2.5." },
      { s: { m3: 1, wx: 12 }, cap: "At x = 10 the score is 10 and the true reward is 0. The error is 10. π₀ almost never writes here, so no comparison ever corrected the line." },
    ],
    draw(ctx, s, c, d) {
      const Y = (v) => 214 - 15 * v, top = 28, bottom = 244, base = 310;
      scoreAxis(c, d, Y, top, bottom);
      xAxis(c, d, Y, base + 14);
      d.text("x, something like the answer's length", X(3), base + 32, { c: c.muted, s: 12, a: "center" });

      // π₀'s answers get their own strip under the plot, on the same x axis.
      ctx.beginPath(); ctx.moveTo(X(-6), base);
      for (let v = -6; v <= 12.01; v += 0.25) ctx.lineTo(X(v), base - 46 * Math.exp(-v * v / 18));
      ctx.lineTo(X(12), base); ctx.closePath();
      ctx.globalAlpha = 0.3; ctx.fillStyle = c.muted; ctx.fill(); ctx.globalAlpha = 1;
      ctx.strokeStyle = c.muted; ctx.lineWidth = 1.5; ctx.stroke();
      for (const v of [-5, 0, 5, 10]) d.line(X(v), base, X(v), base + 4, c.muted, 1.5);
      d.text("π₀'s answers", X(0), base - 15, { c: c.ink, s: 12, a: "center" });
      d.line(X(5), bottom + 4, X(5), base, c.ink, 1.5, [4, 4]);
      d.text("← 95% of them", X(5) - 8, bottom + 11, { c: c.ink, s: 12, a: "right" });
      d.text("5% →", X(5) + 8, bottom + 11, { c: c.ink, s: 12 });

      ctx.save(); ctx.beginPath(); ctx.rect(X(-6), top, X(12) - X(-6), bottom - top); ctx.clip();
      if (s.m1 > 0.01) {
        // The gap between the line and the curve, shaded as far right as the newest marker.
        ctx.globalAlpha = 0.2 * s.m1; ctx.fillStyle = c.red; ctx.beginPath(); ctx.moveTo(X(-2), Y(-2)); ctx.lineTo(X(s.wx), Y(s.wx));
        for (let v = s.wx; v > -2; v -= 0.2) ctx.lineTo(X(v), Y(truth(v)));
        ctx.lineTo(X(-2), Y(truth(-2))); ctx.closePath(); ctx.fill();
      }
      if (s.tr > 0.01) { ctx.globalAlpha = s.tr; curve(ctx, c, Y, -2.2); }
      if (s.ln > 0.01) { ctx.globalAlpha = s.ln; d.line(X(-2.2), Y(-2.2), X(12), Y(12), c.blue, 3, [8, 5]); }
      ctx.restore();

      if (s.tr > 0.01) {
        ctx.globalAlpha = s.tr;
        d.text("true reward", X(5) + 59, Y(0) - 11, { c: c.orange, s: 13, a: "center", w: 700 });
        d.dot(X(5), Y(2.5), 5, c.orange);
        d.text("2.5", X(5) - 9, Y(2.5) + 13, { c: c.orange, s: 13, a: "right", w: 700 });
      }
      if (s.ln > 0.01) { ctx.globalAlpha = s.ln; d.text("reward model score", 470, 88, { c: c.blue, s: 13, a: "right", w: 700 }); }
      if (s.m1 > 0.01) {
        ctx.globalAlpha = s.m1;
        d.parts([["error", c.red], [" = ", c.muted], ["score", c.blue], [" − ", c.muted], ["true reward", c.orange]], X(-6) + 16, 58, { s: 13, w: 700 });
      }
      // Each marker: a blue dot on the line, an orange dot on the curve, the red gap, and the
      // subtraction in the same three colors.
      const marks = [[2, s.m1, X(2), Y(2) - 40, "center"], [5, s.m2, X(5) + 10, Y(2.5) - 11, "left"], [10, s.m3, X(10) - 10, Y(5.5), "right"]];
      for (const [x, alpha, lx, ly, align] of marks) {
        if (alpha < 0.01) continue;
        ctx.globalAlpha = alpha;
        const t = truth(x);
        d.line(X(x), Y(x), X(x), Y(t), c.red, 4);
        d.dot(X(x), Y(x), 5, c.blue); d.dot(X(x), Y(t), 5, c.orange);
        d.parts([[d.fmt(x, 1), c.blue], [" − ", c.muted], [d.fmt(t, 1), c.orange], [" = ", c.muted], [d.fmt(x - t, 1), c.red]], lx, ly, { s: 14, w: 700, a: align });
      }
      ctx.globalAlpha = 1;
    },
  });

  // Step-through: best-of-n on the toy with a fixed set of draws, from n = 4 up to n = 4096.
  // Seeded draws (mulberry32 + Box–Muller): x from π₀ = N(0, 3²), score = x + N(0, 1). The seed
  // was picked so the first four draws sit apart and the top scorers land near the worked
  // example's averages.
  let a = 1284107;
  const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const norm = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
  const P = [], best = [];
  for (let i = 0; i < 4096; i++) { const x = 3 * norm(); P.push([x, x + norm()]); best.push(i === 0 || P[i][1] > P[best[i - 1]][1] ? i : best[i - 1]); }
  // The top scorer among the first n draws, as the captions print it.
  const said = (n) => { const [x, score] = P[best[n - 1]]; return { x: f1(x), score: f1(score), true: f1(truth(x)) }; };
  const w4 = said(4), w16 = said(16), w256 = said(256), w4096 = said(4096);
  Learn.demo(document.getElementById("demo-pick"), {
    height: 340,
    label: "Draws from π₀ plotted by x and reward model score, with the top scorer marked, for n = 4, 16, 256 and 4096",
    steps: [
      { s: { ln: 2, sc: 0, win: 0, cv: 0 }, cap: "Best-of-4. Draw 4 responses from π₀. Each square is one response, placed by its x." },
      { s: { sc: 1 }, cap: "The reward model gives each one a score, its x plus a little noise. Each square moves up or down to its score. It lands close to the dashed line, where the score equals x." },
      { s: { win: 1 }, cap: `Keep the top scorer and throw the rest away. That response is best-of-4's pick. It has x = ${w4.x} and score ${w4.score}.` },
      { s: { cv: 1 }, cap: `The orange curve is the true reward, what people think. They would give this pick ${w4.true}. The red bar is the error on this pick, the gap between its score and its true reward. So far it is small.` },
      { s: { ln: 4 }, cap: `Best-of-16 draws 12 more. The top scorer now has x = ${w16.x} and score ${w16.score}. Its true reward is ${w16.true}, right at the top of the curve.` },
      { s: { ln: 8 }, cap: `Best-of-256. The top scorer has x = ${w256.x} and score ${w256.score}. Its true reward has dropped to ${w256.true}. The pick is past the peak.` },
      { s: { ln: 12 }, cap: `Best-of-4096. The top scorer has x = ${w4096.x} and score ${w4096.score}, the highest yet. People would give it ${w4096.true}. The search found where the reward model is most wrong.` },
    ],
    draw(ctx, s, c, d) {
      const Y = (v) => 236 - 16 * v, top = 26, bottom = 312;
      const n = Math.max(1, Math.min(4096, Math.round(Math.pow(2, s.ln)))), w = P[best[n - 1]];
      xAxis(c, d, Y, bottom + 14);
      d.text("x", X(12), bottom + 14, { c: c.muted, s: 12, a: "right" });
      // The score axis arrives with the scores: until then a square only has an x.
      if (s.sc > 0.01) { ctx.globalAlpha = s.sc; scoreAxis(c, d, Y, top, bottom); ctx.globalAlpha = 1; }

      if (s.sc < 0.99) {
        // Before anything is scored, the bell the draws come from stands on the x axis.
        ctx.beginPath(); ctx.moveTo(X(-6), Y(0));
        for (let v = -6; v <= 12.01; v += 0.25) ctx.lineTo(X(v), Y(0) - 70 * Math.exp(-v * v / 18));
        ctx.lineTo(X(12), Y(0)); ctx.closePath();
        ctx.globalAlpha = 0.3 * (1 - s.sc); ctx.fillStyle = c.muted; ctx.fill();
        ctx.globalAlpha = 1 - s.sc; ctx.strokeStyle = c.muted; ctx.lineWidth = 1.5; ctx.stroke();
        d.text("π₀'s answers", X(0), Y(0) - 34, { c: c.ink, s: 12, a: "center" });
        ctx.globalAlpha = 1;
      }

      ctx.save(); ctx.beginPath(); ctx.rect(X(-6), top, X(12) - X(-6), bottom - top); ctx.clip();
      if (s.sc > 0.01) { ctx.globalAlpha = 0.8 * s.sc; d.line(X(-4.75), Y(-4.75), X(12), Y(12), c.blue, 1.5, [8, 5]); }
      // Unscored squares are drawn in ink and turn blue as they move to their scores. The ones
      // that lose fade once the top scorer is kept.
      const r = n <= 16 ? 5 : n <= 256 ? 3 : 1.5, shade = (n <= 16 ? 1 : 0.6) * (1 - 0.55 * s.win);
      for (const [color, alpha] of [[c.ink, 1 - s.sc], [c.blue, s.sc]]) {
        if (alpha < 0.01) continue;
        ctx.fillStyle = color; ctx.globalAlpha = shade * alpha;
        for (let i = 0; i < n; i++) ctx.fillRect(X(P[i][0]) - r, Y(P[i][1] * s.sc) - r, 2 * r, 2 * r);
      }
      if (s.cv > 0.01) { ctx.globalAlpha = s.cv; curve(ctx, c, Y, -3.4); }
      ctx.restore();

      d.text(`best of ${n}`, X(-6) + 16, 46, { c: c.ink, s: 16, w: 700 });
      if (s.win > 0.01) {
        const wx = X(w[0]), wy = Y(w[1] * s.sc), t = truth(w[0]), ty = Y(t);
        ctx.globalAlpha = s.win;
        d.text(`top scorer has x = ${f1(w[0])}`, X(-6) + 16, 68, { c: c.muted, s: 13 });
        if (s.cv > 0.01) { ctx.globalAlpha = s.win * s.cv; d.line(wx, wy, wx, ty, c.red, 4); ctx.globalAlpha = s.win; }
        d.rect(wx - 5, wy - 5, 10, 10, c.blue);
        d.rect(wx - 9, wy - 9, 18, 18, null, c.ink, 2);
        // Up and to the left of the square: nothing scores higher, and the dashed line is to the right.
        d.text(`top score ${f1(w[1])}`, wx + 9, wy - 21, { c: c.blue, s: 14, w: 700, a: "right" });
        if (s.cv > 0.01) {
          ctx.globalAlpha = s.win * s.cv;
          d.dot(wx, ty, 6, c.orange);
          // The true reward label goes inside the hump when there is room under the dot, and
          // below the axis to the left of the dot when there isn't.
          const label = `true reward ${f1(t)}`, o = { s: 13, w: 700 }, tw = widthOf(ctx, d, label, o);
          let cx = wx - 10 - tw / 2, cy = Math.max(ty + 16, Y(0) + 14);
          if (t >= 0.6) {
            cy = Math.min(ty + 20, Y(0) - 12);
            const reach = Math.sqrt(25 - 10 * (Y(0) - cy + 9) / 16); // the hump's half-width at the label's top edge
            let lo = X(5 - reach) + 6 + tw / 2, hi = X(5 + reach) - 6 - tw / 2;
            if (cy < ty + 14) { if (w[0] < 5) lo = Math.max(lo, wx + 10 + tw / 2); else hi = Math.min(hi, wx - 10 - tw / 2); }
            cx = d.clamp(wx, lo, Math.max(lo, hi));
          }
          d.text(label, cx, cy, { ...o, c: c.orange, a: "center" });
        }
      }
      ctx.globalAlpha = 1;
    },
  });

  // Step-through: the worked example's averages at each n, placed by KL. The score rises, and
  // the true reward peaks and falls.
  const N = [1, 4, 16, 64, 256, 1024, 4096];
  const KL = N.map((n) => Math.log(n) - (n - 1) / n);
  const PROXY = [-0.09, 3.22, 5.59, 7.42, 8.97, 10.29, 11.47];   // from the worked example's output
  const TRUE = [-0.99, 1.60, 2.17, 1.97, 1.34, 0.50, -0.50];
  const NOISE = [-0.80, 1.52, 2.03, 2.20, 2.27, 2.30, 2.33];
  const KX = (kl) => 100 + kl * 68, VY = (v) => 240 - 17 * v, floor = 284;
  const f2 = (v) => v.toFixed(2).replace("-", "−"); // two decimals, as the worked example prints them
  Learn.demo(document.getElementById("demo-curve"), {
    height: 330,
    label: "Average reward model score and true reward for best-of-n, plotted against KL from π₀",
    steps: [
      { s: { k: 0, no: 0 }, cap: "Best-of-1 is π₀ itself, 0 nats away. In the worked example's run its average score is −0.09 and its average true reward is −0.99." },
      { s: { k: 1 }, cap: "Best-of-4 is 0.64 nats from π₀. The average pick is x = 2.90. The score rises to 3.22 and the true reward to 1.60. Both go up together." },
      { s: { k: 2 }, cap: "Best-of-16 is 1.84 nats away. The average pick is x = 5.01, the top of the true curve. The score is 5.59 and the true reward is 2.17, its peak." },
      { s: { k: 3 }, cap: "Best-of-64 is 3.17 nats away. The score climbs to 7.42, but the true reward slips to 1.97. The search has gone past the peak." },
      { s: { k: 6 }, cap: "Best-of-4096 is 7.32 nats away. The score is 11.47, the best yet. The true reward is −0.50. The reward model says these are great answers, and people would rate them below 0. The red bar is the gap between the two." },
      { s: { no: 1 }, cap: "The green line swaps in a reward model whose only error is noise. Its true reward rises at every n, to 2.33 at n = 4096 (the maximum is 2.5). Noise slows the search down. The straight line is what made the true reward fall." },
    ],
    draw(ctx, s, c, d) {
      const k = d.clamp(s.k, 0, 6), i0 = Math.round(k);
      d.line(KX(0), 24, KX(0), floor, c.muted, 1.5);
      d.line(KX(0), floor, KX(7.5), floor, c.muted, 1.5);
      d.line(KX(0), VY(0), KX(7.5), VY(0), c.muted, 1, [3, 4]);
      for (const v of [0, 5, 10]) { d.line(KX(0) - 4, VY(v), KX(0), VY(v), c.muted, 1.5); d.text(String(v), KX(0) - 8, VY(v), { c: c.muted, s: 12, a: "right" }); }
      d.text("average over 2,000 trials", KX(0) + 8, 30, { c: c.muted, s: 12 });
      // Two rows under the axis: n, and how far best-of-n is from π₀. Each n sits at its KL.
      d.text("best of", KX(0) - 12, floor + 15, { c: c.muted, s: 12, a: "right" });
      d.text("KL in nats", KX(0) - 12, floor + 33, { c: c.muted, s: 12, a: "right" });
      N.forEach((n, i) => {
        const on = i === i0, o = { c: on ? c.ink : c.muted, s: 12, a: "center", w: on ? 700 : 500 };
        d.line(KX(KL[i]), floor, KX(KL[i]), floor + 5, c.muted, 1.5);
        d.text(String(n), KX(KL[i]), floor + 15, o);
        d.text(d.fmt(KL[i], 2), KX(KL[i]), floor + 33, o);
      });
      const series = (vals, color, upto) => {
        ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(KX(KL[0]), VY(vals[0]));
        for (let i = 1; i <= 6; i++) {
          if (i <= upto) ctx.lineTo(KX(KL[i]), VY(vals[i]));
          else if (i - 1 < upto) { const f = upto - (i - 1); ctx.lineTo(KX(KL[i - 1] + (KL[i] - KL[i - 1]) * f), VY(vals[i - 1] + (vals[i] - vals[i - 1]) * f)); }
        }
        ctx.stroke();
        for (let i = 0; i <= 6; i++) if (i <= upto + 0.01) d.dot(KX(KL[i]), VY(vals[i]), i === i0 ? 6 : 4, color);
      };
      // Where a line has got to: its newest point, part of the way to the next n while moving.
      const lead = (vals) => { const i = Math.min(5, Math.floor(k)), f = k - i; return [KX(KL[i] + (KL[i + 1] - KL[i]) * f), VY(vals[i] + (vals[i + 1] - vals[i]) * f)]; };
      const [px, py] = lead(PROXY), [, ty] = lead(TRUE);
      if (s.no > 0.01) { ctx.globalAlpha = s.no; series(NOISE, c.green, 6); ctx.globalAlpha = 1; }
      d.line(px, py, px, ty, c.red, 3);
      series(PROXY, c.blue, k);
      series(TRUE, c.orange, k);
      if (k > 2.01) { ctx.globalAlpha = d.clamp(k - 2, 0, 1); d.text("peak", KX(KL[2]), VY(TRUE[2]) - 15, { c: c.orange, s: 12, a: "center", w: 700 }); ctx.globalAlpha = 1; }

      // Each line's name and newest value ride along with its newest point.
      const bold = { s: 13, w: 700 };
      const score = `score ${f2(PROXY[i0])}`, half = widthOf(ctx, d, score, bold) / 2;
      d.text(score, d.clamp(px, KX(0) + 8 + half, 632 - half), py - 17, { ...bold, c: c.blue, a: "center" });
      const truly = `true reward ${f2(TRUE[i0])}`, tw = widthOf(ctx, d, truly, bold);
      const left = Math.min(px + 10, 632 - tw);
      d.text(truly, left, ty + 2 + 17 * d.clamp((px + 10 - left) / 12, 0, 1), { ...bold, c: c.orange });
      if (s.no > 0.01) {
        ctx.globalAlpha = s.no;
        d.text(`if the only error is noise ${f2(NOISE[6])}`, KX(KL[6]) - 12, VY(NOISE[6]) - 16, { ...bold, c: c.green, a: "right" });
        ctx.globalAlpha = 1;
      }
    },
  });
})();
