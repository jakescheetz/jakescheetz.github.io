// Unit 09: optimizers on unit 04's stretched bowl.
// Widget 1 races gradient descent, momentum and Adam on three bowls.
// Widget 2 runs mini-batch SGD on unit 04's four points under three learning-rate schedules.
// Colors across the unit: blue is the gradient and gradient descent, orange is momentum's
// velocity (and the "now" dot), purple is Adam, cyan is the learning rate, green is the bottom.
(function () {
  const { svg, stage, controls, slider, buttons, button, readout, arrow, loop, fmt } = Learn;

  // Unit 04's line fit: points (0, 1), (1, 3), (2, 4), (3, 7). Its loss is a bowl with its
  // bottom at w = 1.9, b = 0.9 and constant second derivatives H = [[7, 3], [3, 2]].
  const STAR = [1.9, 0.9], START = [-1, 3], LOWEST = 0.175;
  const STEEP = 4.5 + Math.sqrt(15.25);     // curvatures of H (its eigenvalues): 8.41 and 0.59
  const FLAT = 4.5 - Math.sqrt(15.25);
  const TILT = Math.atan2(STEEP - 7, 3) * 180 / Math.PI; // steep axis vs the w axis: 25.1°
  const LEVELS = [0.05, 0.2, 0.8, 3.2, 12.8];             // contour heights above the lowest loss

  // H = R diag(steep, flat) R^T, with R rotating the w axis onto the steep axis.
  function bowl(steep, flat, tiltDeg) {
    const a = tiltDeg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    return {
      steep, flat, tilt: tiltDeg,
      h11: steep * c * c + flat * s * s, h12: (steep - flat) * c * s, h22: steep * s * s + flat * c * c,
    };
  }
  const grad = (H, d) => [H.h11 * d[0] + H.h12 * d[1], H.h12 * d[0] + H.h22 * d[1]];
  const excess = (H, d) => 0.5 * (d[0] * (H.h11 * d[0] + H.h12 * d[1]) + d[1] * (H.h12 * d[0] + H.h22 * d[1]));

  // Contour ellipses around the bottom.
  function drawBowl(group, H, PX, PY) {
    while (group.firstChild) group.removeChild(group.firstChild);
    const cx = PX(STAR[0]), cy = PY(STAR[1]), scale = PX(1) - PX(0);
    const contours = svg("g", { class: "muted" }, group);
    for (const c of LEVELS) {
      svg("ellipse", {
        cx, cy,
        rx: Math.min(1e5, Math.sqrt(2 * c / H.steep) * scale), ry: Math.min(1e5, Math.sqrt(2 * c / H.flat) * scale),
        transform: `rotate(${-H.tilt} ${cx} ${cy})`, // screen y points down
        fill: "none", stroke: "currentColor", "stroke-width": 1,
      }, contours);
    }
  }

  // What the picture measures, in the bottom left corner: w runs right and b runs up.
  // Also the start's name, and the green cross at the bottom with its name. Call it once the
  // paths are in place, so the cross sits on top of them. `below` puts "start" under its
  // point, for a panel with no room to the left of it.
  function landmarks(root, PX, PY, height, below) {
    const x = 14, y = height - 14, n = 34, cx = PX(STAR[0]), cy = PY(STAR[1]);
    arrow(root, "muted").update(x, y, x + n, y, 7);
    arrow(root, "muted").update(x, y, x, y - n, 7);
    svg("text", { x: x + n + 6, y: y + 4, class: "muted halo", text: "w" }, root);
    svg("text", { x: x - 4, y: y - n - 7, class: "muted halo", text: "b" }, root);
    if (below) svg("text", { x: PX(START[0]) - 12, y: PY(START[1]) + 10, "dominant-baseline": "hanging", class: "muted halo", text: "start" }, root);
    else svg("text", { x: PX(START[0]) - 12, y: PY(START[1]) + 4, "text-anchor": "end", class: "muted halo", text: "start" }, root);
    const best = svg("g", { class: "green" }, root);
    svg("line", { x1: cx - 7, y1: cy, x2: cx + 7, y2: cy }, best);
    svg("line", { x1: cx, y1: cy - 7, x2: cx, y2: cy + 7 }, best);
    svg("text", { x: cx + 13, y: cy + 4, class: "green halo", text: "bottom" }, root);
  }

  function clipped(root, id, x, width, height) {
    const defs = svg("defs", {}, root);
    const clip = svg("clipPath", { id }, defs);
    svg("rect", { x, y: 0, width, height }, clip);
    return svg("g", { "clip-path": `url(#${id})` }, root);
  }

  // Play/Pause plus Step, wired the same way as unit 04's widget.
  function playControls(btns, player, onStep) {
    const toggle = button(btns, player.playing ? "Pause" : "Play", () => {
      if (player.playing) player.pause(); else player.play();
      toggle.textContent = player.playing ? "Pause" : "Play";
    });
    button(btns, "Step", () => { player.pause(); toggle.textContent = "Play"; onStep(); });
  }

  // Widget 1: the race ---------------------------------------------------------------------
  // η = 0.1 for all three and β = 0.5 for momentum, the numbers the text uses. The only
  // thing the reader changes is the bowl.
  (function () {
    const figure = document.getElementById("optimizer-race");
    if (!figure) return;

    const width = 640, rows = 19, height = rows * Learn.ROW;
    const scale = 80, cw = 1.02, cb = 2.4;
    const PX = (w) => width / 2 + (w - cw) * scale;
    const PY = (b) => height / 2 - (b - cb) * scale;
    const root = stage(figure, { rows, width });
    root.setAttribute("aria-label", "Loss contours over w and b with the paths of gradient descent, momentum and Adam from the same start.");
    const view = clipped(root, "race-clip", 0, width, height);
    const bowlG = svg("g", {}, view);

    // `shift` draws a path a hair to one side, so two runners on the same route show as two
    // lines. `push` is the way a dot moves aside when another dot sits on the same spot.
    const RUNNERS = [
      { name: "GD", cls: "blue", shift: [1.4, -1.4], push: [-0.87, 0.5] },
      { name: "momentum", cls: "orange", shift: [-1.4, 1.4], push: [0.87, 0.5] },
      { name: "Adam", cls: "purple", shift: [0, 0], push: [0, -1] },
    ];
    for (const r of RUNNERS) r.trail = svg("polyline", { class: r.cls, "stroke-linejoin": "round" }, view);
    landmarks(root, PX, PY, height);
    const dots = svg("g", { "clip-path": "url(#race-clip)" }, root);
    for (const r of RUNNERS) r.dot = svg("circle", { r: 5, fill: "currentColor", class: r.cls }, dots);
    for (const r of RUNNERS) r.label = svg("text", { class: `${r.cls} halo`, style: "font-weight: 700", text: r.name }, root);

    // Where each bowl's three names sit, placed by hand: [step, dx, dy, text-anchor]. With a
    // step, the name stays at that point of the path, where it runs clear of the other two.
    // With null it rides along with the dot, for runners that end the race apart.
    const BOWLS = [
      { name: "unit 4's bowl", stretch: STEEP / FLAT, tilt: TILT, labels: [[2, -4, 24, "end"], [2, 10, -2, "start"], [9, -10, -8, "end"]] },
      { name: "1000× along w", stretch: 1000, tilt: 0, labels: [[null, -9, 17, "end"], [null, 10, -8, "start"], [9, -8, 18, "end"]] },
      { name: "1000× tilted 45°", stretch: 1000, tilt: 45, labels: [[null, 10, -8, "start"], [null, -10, 16, "end"], [null, 10, -8, "start"]] },
    ];

    const out = readout(figure);
    const btns = buttons(figure);

    const MAX_STEPS = 600, HOLD = 3;
    const ETA = 0.1, BETA = 0.5, B1 = 0.9, B2 = 0.999, EPS = 1e-8;
    let current, last, k = 0, wait = 0;
    let fresh = true; // the first paint shows a finished race; motion then replays it from the start

    // Run the whole race up front: every runner's path and its loss above the lowest.
    function race(spec) {
      current = spec;
      const H = bowl(STEEP, STEEP / spec.stretch, spec.tilt);
      drawBowl(bowlG, H, PX, PY);
      for (const r of RUNNERS) {
        const d = [START[0] - STAR[0], START[1] - STAR[1]], v = [0, 0], m = [0, 0], s = [0, 0];
        r.points = [START.slice()];
        r.gaps = [excess(H, d)];
        r.done = 0;
        for (let n = 1; n <= MAX_STEPS && !r.done; n++) {
          const g = grad(H, d);
          for (let i = 0; i < 2; i++) {
            if (r.name === "GD") d[i] -= ETA * g[i];
            else if (r.name === "momentum") { v[i] = BETA * v[i] + g[i]; d[i] -= ETA * v[i]; }
            else {
              m[i] = B1 * m[i] + (1 - B1) * g[i];
              s[i] = B2 * s[i] + (1 - B2) * g[i] * g[i];
              d[i] -= ETA * (m[i] / (1 - B1 ** n)) / (Math.sqrt(s[i] / (1 - B2 ** n)) + EPS);
            }
          }
          r.points.push([d[0] + STAR[0], d[1] + STAR[1]]);
          r.gaps.push(excess(H, d));
          if (r.gaps[n] < 1e-4) r.done = n;
        }
      }
      last = Math.max(...RUNNERS.map((r) => r.points.length - 1));
    }

    // Two digits are enough to tell the runners apart: 16, 0.25, 0.0068.
    const gap = (v) => String(Number(v.toPrecision(2)));

    function draw() {
      const step = Math.floor(k);
      const spot = (r, n) => [PX(r.points[n][0]) + r.shift[0], PY(r.points[n][1]) + r.shift[1]];
      const at = RUNNERS.map((r) => spot(r, Math.min(step, r.points.length - 1)));
      RUNNERS.forEach((r, i) => {
        const n = Math.min(step, r.points.length - 1);
        r.trail.setAttribute("points", r.points.slice(0, n + 1).map((_, j) => spot(r, j).join(",")).join(" "));
        // Dots that share a spot move apart, so all three show at the start and at the bottom.
        const near = Math.min(...at.filter((_, j) => j !== i).map((p) => Math.hypot(p[0] - at[i][0], p[1] - at[i][1])));
        const nudge = 7 * Math.max(0, 1 - near / 12);
        r.dot.setAttribute("cx", at[i][0] + r.push[0] * nudge);
        r.dot.setAttribute("cy", at[i][1] + r.push[1] * nudge);
        const [from, dx, dy, anchor] = current.labels[i];
        const [lx, ly] = from === null ? at[i] : spot(r, Math.min(from, r.points.length - 1));
        r.label.setAttribute("x", lx + dx);
        r.label.setAttribute("y", ly + dy);
        r.label.setAttribute("text-anchor", anchor);
        // A name that rides with its dot waits until that dot is clear of the other two.
        r.label.style.display = (from === null ? near > 30 : n >= Math.min(from, r.points.length - 1)) ? "" : "none";
      });
      const line = (r) => {
        const state = r.done && step >= r.done
          ? `<span class="green">at the bottom in <b>${r.done}</b> steps</span>`
          : `${gap(r.gaps[Math.min(step, r.gaps.length - 1)])} above the lowest loss`;
        return `<span class="${r.cls}">${r.name.padEnd(9)}</span>${state}`;
      };
      out.innerHTML = `${current.name}, step ${step}\n` + RUNNERS.map(line).join("\n");
    }

    // The first steps go slowly enough to follow; the long crawl after them speeds up.
    const player = loop(figure, (dt) => {
      if (!dt) return;
      if (fresh) { fresh = false; k = 0; }
      if (k >= last) {
        wait += dt;
        if (wait > HOLD) { k = 0; wait = 0; }
      } else k = Math.min(last, k + (12 + 0.25 * k) * dt);
      draw();
    });

    playControls(btns, player, () => {
      fresh = false;
      wait = 0;
      k = k >= last ? 0 : Math.floor(k) + 1;
      draw();
    });
    for (const spec of BOWLS) {
      button(btns, spec.name, () => {
        race(spec);
        // Paused: show how this bowl's race ends. Playing: run it from the start.
        fresh = !player.playing;
        k = fresh ? last : 0;
        wait = 0;
        draw();
      });
    }

    race(BOWLS[0]);
    k = last;
    draw();
  })();

  // Widget 2: mini-batch noise and schedules ----------------------------------------------
  (function () {
    const figure = document.getElementById("sgd-schedule");
    if (!figure) return;

    const xs = [0, 1, 2, 3], ys = [1, 3, 4, 7];
    const lossAll = (w, b) => xs.reduce((s, x, i) => s + (w * x + b - ys[i]) ** 2, 0) / xs.length;

    const width = 720, rows = 17, height = rows * Learn.ROW;
    const panelW = 450, scale = 88, cw = 0.85, cb = 2.15;
    const PX = (w) => panelW / 2 + (w - cw) * scale;
    const PY = (b) => height / 2 - (b - cb) * scale;
    const root = stage(figure, { rows, width });
    root.setAttribute("aria-label", "Left: mini-batch gradient descent on unit 04's loss bowl. Right: the learning rate over the run.");
    const view = clipped(root, "sgd-clip", 0, panelW, height);
    drawBowl(svg("g", {}, view), bowl(STEEP, FLAT, TILT), PX, PY);
    const trail = svg("polyline", { class: "blue", "stroke-width": 1.8, "stroke-linejoin": "round" }, view);
    landmarks(root, PX, PY, height, true);
    const top = svg("g", { "clip-path": "url(#sgd-clip)" }, root);
    const ends = svg("g", { class: "ink" }, top); // a ring where each of the last ten runs ended
    const dot = svg("circle", { r: 5.5, fill: "currentColor", class: "orange" }, top);

    // Right: η over the run, scaled to the peak.
    const T = 200, WARMUP = 20;
    const sx0 = 500, sx1 = 700, sy0 = height - 44, sy1 = 56;
    const SX = (t) => sx0 + (sx1 - sx0) * t / T;
    const SY = (f) => sy0 - (sy0 - sy1) * f;
    svg("line", { x1: panelW + 14, y1: 0, x2: panelW + 14, y2: height, class: "muted faint thin" }, root);
    svg("line", { x1: sx0, y1: sy0, x2: sx1, y2: sy0, class: "muted thin" }, root);
    svg("line", { x1: sx0, y1: sy0, x2: sx0, y2: sy1 - 12, class: "muted thin" }, root);
    svg("text", { x: panelW + 26, y: 24, class: "cyan", text: "learning rate η" }, root);
    svg("text", { x: sx0, y: sy0 + 22, class: "muted", "text-anchor": "middle", text: "0" }, root);
    svg("text", { x: (sx0 + sx1) / 2, y: sy0 + 22, class: "muted", "text-anchor": "middle", text: "step" }, root);
    svg("text", { x: sx1, y: sy0 + 22, class: "muted", "text-anchor": "end", text: "200" }, root);
    const curve = svg("polyline", { class: "cyan", "stroke-width": 2.5 }, root);
    const marker = svg("circle", { r: 5.5, fill: "currentColor", class: "orange" }, root);

    const out = readout(figure);
    const ctl = controls(figure);
    const btns = buttons(figure);

    const SCHEDULES = {
      constant: () => 1,
      cosine: (t) => 0.5 * (1 + Math.cos(Math.PI * t / T)),
      "warmup + cosine": (t) => (t < WARMUP ? (t + 1) / WARMUP : 0.5 * (1 + Math.cos(Math.PI * (t - WARMUP) / (T - WARMUP)))),
    };
    const big = (v) => (!isFinite(v) ? "∞" : Math.abs(v) < 1e4 ? fmt(v, 3) : v.toExponential(1));
    let schedule = "constant", etaMax = 0.05, batch = 1;
    let w, b, t, points, wait, finals = [], player;
    let fresh = true; // the first paint shows a finished run; motion then starts a new one

    function drawCurve() {
      const f = SCHEDULES[schedule];
      const pts = [];
      for (let s = 0; s <= T; s++) pts.push(`${SX(s)},${SY(f(Math.min(s, T - 1)))}`);
      curve.setAttribute("points", pts.join(" "));
    }

    function reset(keepHistory) {
      [w, b] = START;
      t = 0;
      wait = 0;
      points = [[w, b]];
      if (!keepHistory) finals = [];
      drawCurve();
    }

    // One step on a random batch of `batch` distinct points out of the four.
    function step() {
      if (t >= T) return;
      const idx = [0, 1, 2, 3];
      for (let i = 3; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
      let gw = 0, gb = 0;
      for (const i of idx.slice(0, batch)) { const e = w * xs[i] + b - ys[i]; gw += 2 * e * xs[i]; gb += 2 * e; }
      const lr = etaMax * SCHEDULES[schedule](t);
      w -= lr * gw / batch;
      b -= lr * gb / batch;
      t += 1;
      if (Math.abs(w) < 100 && Math.abs(b) < 100) points.push([w, b]);
      if (t === T) finals.push({ w, b, gap: lossAll(w, b) - LOWEST });
    }

    function draw() {
      trail.setAttribute("points", points.map(([pw, pb]) => `${PX(pw)},${PY(pb)}`).join(" "));
      const [pw, pb] = points[points.length - 1];
      dot.setAttribute("cx", PX(pw)); dot.setAttribute("cy", PY(pb));
      const f = SCHEDULES[schedule](Math.min(t, T - 1));
      marker.setAttribute("cx", SX(t)); marker.setAttribute("cy", SY(f));
      const recent = finals.slice(-10);
      while (ends.firstChild) ends.removeChild(ends.firstChild);
      for (const run of recent) {
        if (Math.abs(run.w) < 100 && Math.abs(run.b) < 100) svg("circle", { cx: PX(run.w), cy: PY(run.b), r: 5, fill: "none", stroke: "currentColor", "stroke-width": 2 }, ends);
      }
      const mean = recent.reduce((s, run) => s + run.gap, 0) / (recent.length || 1);
      out.innerHTML =
        `${schedule}, batch of ${batch}\n` +
        `step ${t} of ${T}, η = ${Number(fmt(etaMax * f, 3))}\n` +
        `<span class="orange">now ${big(lossAll(w, b) - LOWEST)} above the lowest loss</span>\n` +
        (recent.length
          ? `last ${recent.length} run${recent.length > 1 ? "s" : ""} ended <b>${big(mean)}</b> above it`
          : "no finished runs yet");
    }

    // A new setting. Paused, it shows a whole run at once; playing, the run starts over.
    function restart() {
      reset();
      fresh = !player || !player.playing;
      if (fresh) while (t < T) step();
      draw();
    }

    slider(ctl, { label: "batch size", min: 1, max: 4, step: 1, value: batch }, (v) => { batch = v; restart(); });
    slider(ctl, { label: "peak rate η", min: 0.01, max: 0.1, step: 0.005, value: etaMax, format: (v) => String(v) }, (v) => { etaMax = v; restart(); });

    const INTERVAL = 1 / 40, HOLD = 1;
    let acc = 0;
    player = loop(figure, (dt) => {
      if (!dt) return;
      if (fresh) { fresh = false; reset(); acc = 0; }
      acc += dt;
      if (t >= T) {
        wait += dt;
        if (wait > HOLD) { reset(true); acc = 0; }
      }
      while (acc > INTERVAL && t < T) { acc -= INTERVAL; step(); }
      draw();
    });
    playControls(btns, player, () => {
      if (fresh || t >= T) reset(!fresh);
      fresh = false;
      step();
      draw();
    });
    for (const name of Object.keys(SCHEDULES)) {
      button(btns, name, () => { schedule = name; restart(); });
    }
  })();
})();

// Step-through: the four single-point gradients against their average, at the start and at the bottom.
(function () {
  const xs = [0, 1, 2, 3], ys = [1, 3, 4, 7];
  const START = [-1, 3], BEST = [1.9, 0.9], OY = 116;
  const SLOT = [34, 156, 305, 436]; // where each point's numbers start in the box below
  Learn.demo(document.getElementById("demo-noise"), {
    height: 340,
    label: "Four arrows, one gradient per data point, and a thicker arrow for their average, first at the starting line and then at the best line",
    steps: [
      { s: { n: 1, go: 1, avg: 0, pos: 0, zoom: 9, ox: 500 }, cap: "Start at w = −1, b = 3. Each arrow is the gradient from one data point. Point 1 alone gives (0, 4). A step goes against the arrow, so point 1 says: lower b." },
      { s: { n: 4, go: 0 }, cap: "The other three points give (−2, −2), (−12, −6) and (−42, −14). Four points, four different arrows." },
      { s: { avg: 1 }, cap: "Their average is the full gradient, (−14, −4.5). A batch of one uses a single blue arrow. Any one of them can be far off. Averaged over many steps, they add up to the orange one." },
      { s: { pos: 1, zoom: 60, ox: 320 }, cap: "Now move to the best line, w = 1.9, b = 0.9, and zoom in. The average is exactly (0, 0), the orange dot. But single arrows as long as about 3 remain, so a batch of one keeps getting kicked off the bottom." },
    ],
    draw(ctx, s, c, d) {
      const w = START[0] + (BEST[0] - START[0]) * s.pos, b = START[1] + (BEST[1] - START[1]) * s.pos;
      const grads = xs.map((x, i) => { const e = w * x + b - ys[i]; return [2 * e * x, 2 * e]; });
      const mean = [0, 1].map((k) => grads.reduce((a, g) => a + g[k], 0) / 4);
      const PX = (v) => s.ox + v * s.zoom, PY = (v) => OY - v * s.zoom;
      d.line(20, OY, 620, OY, c.line, 1.5);
      d.line(s.ox, 16, s.ox, 250, c.line, 1.5);
      d.text("w part", 616, OY + 14, { c: c.muted, s: 12, a: "right" });
      d.text("b part", s.ox + 8, 22, { c: c.muted, s: 12 });
      const unit = s.pos < 0.5 ? 10 : 1;
      d.line(24, 42, 24 + unit * s.zoom, 42, c.muted, 2);
      d.line(24, 37, 24, 47, c.muted, 2);
      d.line(24 + unit * s.zoom, 37, 24 + unit * s.zoom, 47, c.muted, 2);
      d.text(`length ${unit}`, 24, 24, { c: c.muted, s: 12 });
      // Mid-zoom the arrows overshoot; keep them out of the readout below.
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 640, 256); ctx.clip();
      // Step 1 only: the step point 1 asks for, straight against its arrow.
      if (s.go > 0.01) {
        ctx.globalAlpha = s.go;
        const tip = PY(-grads[0][1]);
        d.line(PX(0), PY(0) + 6, PX(0), tip - 8, c.ink, 2.5, [5, 4]);
        ctx.fillStyle = c.ink; ctx.beginPath();
        ctx.moveTo(PX(0), tip); ctx.lineTo(PX(0) - 5, tip - 11); ctx.lineTo(PX(0) + 5, tip - 11);
        ctx.closePath(); ctx.fill();
        d.text("the step goes the other way", PX(0) - 14, tip - 10, { c: c.ink, s: 13, a: "right" });
        ctx.globalAlpha = 1;
      }
      grads.forEach((g, i) => {
        const alpha = d.clamp(s.n - i, 0, 1);
        if (alpha < 0.01) return;
        ctx.globalAlpha = alpha;
        d.arrow(PX(0), PY(0), PX(g[0]), PY(g[1]), c.blue, 3);
        const len = Math.hypot(g[0], g[1]) || 1, off = 14;
        d.text(String(i + 1), d.clamp(PX(g[0]) + g[0] / len * off, 12, 628), d.clamp(PY(g[1]) - g[1] / len * off, 14, 246), { c: c.blue, s: 13, a: "center", w: 700 });
        ctx.globalAlpha = 1;
      });
      d.dot(PX(0), PY(0), 4, c.ink);
      if (s.avg > 0.01) {
        ctx.globalAlpha = s.avg;
        const tx = PX(mean[0]), ty = PY(mean[1]);
        d.arrow(PX(0), PY(0), tx, ty, c.orange, 5);
        // An average of (0, 0) has no arrow to draw, so it shows as a dot on the origin.
        if (Math.hypot(tx - PX(0), ty - PY(0)) < 12) d.dot(tx, ty, 6, c.orange);
        d.text("average", tx - 10, ty - 20, { c: c.orange, s: 13, a: "right", w: 700 });
        ctx.globalAlpha = 1;
      }
      ctx.restore();
      d.panel(c, 20, 262, 600, 66);
      grads.forEach((g, i) => {
        ctx.globalAlpha = d.clamp(s.n - i, 0, 1);
        d.text(`${i + 1}: (${d.fmt(g[0], 1)}, ${d.fmt(g[1], 1)})`, SLOT[i], 282, { c: c.blue, s: 13, w: 700 });
      });
      ctx.globalAlpha = s.avg;
      d.text(`average = full gradient: (${d.fmt(mean[0], 1)}, ${d.fmt(mean[1], 1)})`, 34, 308, { c: c.orange, s: 13, w: 700 });
      ctx.globalAlpha = 1;
      d.text(`w = ${d.fmt(w, 1)}, b = ${d.fmt(b, 1)}`, 606, 308, { c: c.muted, s: 13, a: "right" });
    },
  });
})();

// Step-through: momentum's velocity when the gradient is steady, then when it flips every step.
// Each step is drawn as the sum it is: the half of the old velocity that is kept (pale orange
// bar), the new gradient pushing on from there (blue arrow), and the new velocity where the
// arrow lands (orange line).
(function () {
  const BETA = 0.5, U = 80;
  const X = (k) => 70 + (k - 1) * 82;
  Learn.demo(document.getElementById("demo-momentum"), {
    height: 336,
    label: "Six steps of momentum, first with a steady gradient and then with one that flips sign. Each step shows half of the old velocity, the new gradient added to it, and the new velocity",
    steps: [
      { s: { t: 1, flip: 0 }, cap: "Momentum keeps a velocity v. Each step it keeps half of the old v (β = 0.5) and adds the new gradient. Here the gradient is 1 on every step. v starts at 0, so after step 1, v = 1." },
      { s: { t: 2 }, cap: "Step 2: half of the old velocity is 0.5, the pale bar. The new gradient pushes up from there by 1, the blue arrow. 0.5 × 1 + 1 = 1.5." },
      { s: { t: 6 }, cap: "Keep going: 1.75, 1.88, 1.94, 1.97. The velocity levels off at 2, which is 1 ÷ (1 − 0.5). A steady gradient doubles the step." },
      { s: { t: 1, flip: 1 }, cap: "Now the gradient flips sign on every step: +1, −1, +1, −1. After step 1, v = 1 again." },
      { s: { t: 2 }, cap: "Step 2: the pale bar is 0.5 again, but now the gradient pushes down by 1. 0.5 × 1 + (−1) = −0.5. The leftover velocity cancels half of the new gradient." },
      { s: { t: 6 }, cap: "Keep going: 0.75, −0.63, 0.69, −0.66. The size settles at 0.67, which is 1 ÷ (1 + 0.5). A flipping gradient shrinks the step." },
    ],
    draw(ctx, s, c, d) {
      const flip = s.flip > 0.5;
      const BASE = 232 - 67 * s.flip; // the zero line moves up to make room below it
      const Y = (v) => BASE - v * U;
      const num = (v) => (v < 0 ? `(${d.fmt(v, 2)})` : d.fmt(v, 2));
      // Legend, drawn with the same marks as the chart and read as the sum it is.
      const bold = { s: 13, w: 700 };
      let lx = 24;
      ctx.globalAlpha = 0.35; d.rect(lx, 16, 14, 16, c.orange); ctx.globalAlpha = 1;
      d.rect(lx, 16, 14, 16, null, c.orange, 1.5);
      lx += 22 + d.parts([["half of old v", c.orange], ["  +  ", c.muted]], lx + 22, 24, bold);
      d.arrow(lx + 5, 34, lx + 5, 13, c.blue, 3.5);
      lx += 16 + d.parts([["gradient g", c.blue], ["  =  ", c.muted]], lx + 16, 24, bold);
      d.line(lx, 24, lx + 20, 24, c.orange, 4);
      d.text("new v", lx + 28, 24, { c: c.orange, ...bold });
      d.text(flip ? "gradient flips: +1, −1, +1, ..." : "gradient steady: 1, 1, 1, ...", 616, 50, { c: c.blue, s: 13, a: "right", w: 700 });

      d.line(52, BASE, 552, BASE, c.muted, 1.5);
      d.text("0", 562, BASE, { c: c.muted, s: 13 });
      const limit = flip ? 1 / (1 + BETA) : 1 / (1 - BETA);
      for (const sign of flip ? [1, -1] : [1]) {
        d.line(52, Y(sign * limit), 552, Y(sign * limit), c.muted, 1.5, [6, 5]);
        d.text(d.fmt(sign * limit, 2), 562, Y(sign * limit), { c: c.muted, s: 13, w: 700 });
      }
      const now = d.clamp(Math.round(s.t), 1, 6);
      let v = 0, sum = [];
      for (let k = 1; k <= 6; k++) {
        const g = flip && k % 2 === 0 ? -1 : 1, kept = BETA * v;
        if (k === now) sum = [v, g, kept + g];
        v = kept + g;
        d.text(`step ${k}`, X(k) + 28, 262, { c: k === now ? c.ink : c.muted, s: 12, a: "center", w: k === now ? 700 : 500 });
        const alpha = d.clamp(s.t - k + 1, 0, 1);
        if (alpha < 0.01) continue;
        if (kept) {
          ctx.globalAlpha = alpha * 0.35;
          d.rect(X(k), Math.min(BASE, Y(kept)), 24, Math.abs(kept) * U, c.orange);
          ctx.globalAlpha = alpha;
          d.rect(X(k), Math.min(BASE, Y(kept)), 24, Math.abs(kept) * U, null, c.orange, 1.5);
          d.line(X(k) + 24, Y(kept), X(k) + 46, Y(kept), c.orange, 1.5);
        }
        ctx.globalAlpha = alpha;
        d.arrow(X(k) + 40, Y(kept), X(k) + 40, Y(v), c.blue, 4);
        d.line(X(k) - 2, Y(v), X(k) + 58, Y(v), c.orange, 4);
        d.text(d.fmt(v, 2), X(k) + 28, 280, { c: c.orange, s: 13, a: "center", w: 700 });
        ctx.globalAlpha = 1;
      }
      d.text("v", 46, 280, { c: c.orange, s: 13, a: "right", w: 700 });
      d.panel(c, 24, 294, 592, 34);
      d.parts([[`0.5 × ${num(sum[0])}`, c.orange], [" + ", c.muted], [num(sum[1]), c.blue], [" = ", c.muted], [d.fmt(sum[2], 2), c.orange]], 38, 311, { s: 13, w: 700 });
      d.text(flip ? "settles at 1 ÷ (1 + 0.5) = 0.67" : "settles at 1 ÷ (1 − 0.5) = 2", 602, 311, { c: c.muted, s: 13, a: "right" });
    },
  });
})();

// Step-through: Adam's first step on unit 4's line. Every row holds a number for w and one for
// b, drawn to scale so their sizes can be compared: unequal for the gradient and for gradient
// descent's step, equal once Adam has divided each by its own size.
(function () {
  const g = [-14, -4.5], ETA = 0.1;
  const A = 13, B = 130; // pixels per unit: bars for gradient-sized rows, arrows for the two steps
  const COL = [234, 486];
  // Rows 0 and 1 are gradient descent's; a gap sets Adam's four rows apart.
  const RY = (i) => 72 + i * 36 + 16 * Math.max(0, Math.min(1, i - 1));
  Learn.demo(document.getElementById("demo-adam"), {
    height: 310,
    label: "Rows of bars for w and b: the gradient, gradient descent's step, then Adam's average, typical size, their ratio and Adam's step",
    steps: [
      { s: { r: 2, h0: 0, h1: 1, mc: 0, cmp: 0 }, cap: "The start of unit 4's line. The gradient is −14 for w and −4.5 for b, the bars. Plain gradient descent with η = 0.1 moves w by 1.4 and b by 0.45, the arrows." },
      { s: { r: 3, h0: 2, h1: 2 }, cap: "Adam keeps m, a running average of the gradient. It starts at 0, so after one step m = 0.1 × g. That is −1.4 for w and −0.45 for b, far too small." },
      { s: { mc: 1 }, cap: "Bias correction divides m by 0.1. That gives m̂ = −14 and −4.5, the gradient itself." },
      { s: { r: 4, h0: 3, h1: 3 }, cap: "Adam also keeps s, a running average of the squared gradient. After bias correction (divide by 0.001) it is ŝ = 196 for w and 20.25 for b. The square roots, 14 and 4.5, are each gradient's typical size." },
      { s: { r: 5, h0: 4, h1: 4 }, cap: "Divide m̂ by the square root of ŝ. For w: −14 ÷ 14 = −1. For b: −4.5 ÷ 4.5 = −1. The size of the gradient cancels. Only its sign is left." },
      { s: { r: 6, h0: 5, h1: 5, cmp: 1 }, cap: "Adam's step is −η times that: 0.1 for w and 0.1 for b. Gradient descent moved w 14 times as far and b 4.5 times as far. Adam moves every parameter the same distance." },
    ],
    draw(ctx, s, c, d) {
      const keep = 0.1 + 0.9 * s.mc; // m before bias correction is 0.1 × g; after it, g
      const rows = [
        ["gradient g", g, A, c.blue, false],
        ["GD step: −η × g", g.map((v) => -ETA * v), B, c.blue, true],
        [s.mc < 0.5 ? "m = 0.1 × g" : "m̂ = m ÷ 0.1", g.map((v) => keep * v), A, c.purple, false],
        ["typical size √ŝ", g.map(Math.abs), A, c.purple, false],
        ["m̂ ÷ √ŝ", g.map(Math.sign), A, c.purple, false],
        ["Adam step: −η × that", g.map((v) => -ETA * Math.sign(v)), B, c.purple, true],
      ];
      d.text("w", COL[0], 30, { c: c.ink, s: 14, w: 700 });
      d.text("b", COL[1], 30, { c: c.ink, s: 14, w: 700 });
      d.line(22, 46, 618, 46, c.muted, 1.5);
      rows.forEach(([name, vals, per, color, result], i) => {
        const alpha = d.clamp(s.r - i, 0, 1);
        if (alpha < 0.01) return;
        ctx.globalAlpha = alpha;
        d.text(name, 32, RY(i), { c: result ? color : c.muted, s: 13, w: 700 });
        vals.forEach((v, j) => {
          const len = Math.abs(v) * per;
          // A step is a move, so it is drawn as an arrow; everything else is a bar.
          if (result) d.arrow(COL[j], RY(i), COL[j] + len, RY(i), color, 3.5);
          else d.rect(COL[j], RY(i) - 9, len, 18, color);
          d.text(d.fmt(v, 2), COL[j] + len + 8, RY(i), { c: color, s: 14, w: 700 });
        });
        ctx.globalAlpha = 1;
      });
      // The outline marks what this step adds. On the last step gradient descent's row gets one
      // too, so the two steps can be compared.
      d.rect(22, RY(s.h0) - 17, 596, RY(s.h1) - RY(s.h0) + 34, null, s.h0 < 1.5 ? c.blue : c.purple, 2);
      ctx.globalAlpha = s.cmp;
      d.rect(22, RY(1) - 17, 596, 34, null, c.blue, 2);
      ctx.globalAlpha = 1;
    },
  });
})();

// Step-through: warmup then cosine decay over a 200-step run.
(function () {
  const T = 200, W = 20, MAX = 0.05, MIN = 0.005;
  const eta = (t) => (t <= W ? MAX * t / W : MIN + 0.5 * (MAX - MIN) * (1 + Math.cos(Math.PI * (t - W) / (T - W))));
  const X = (t) => 96 + t * 2.6, Y = (v) => 256 - v * 4000;
  Learn.demo(document.getElementById("demo-schedule"), {
    height: 320,
    label: "The learning rate over a 200-step run: a straight climb for 20 steps, then a cosine-shaped fall to a floor",
    steps: [
      { s: { t: 0 }, cap: "An example run: 200 steps, 20 of them warmup, a peak learning rate of 0.05 and a floor of 0.005 (10% of the peak). The dashed line is the whole schedule. At step 0 the learning rate is 0." },
      { s: { t: 10 }, cap: "Step 10 is halfway through warmup, so the learning rate is half the peak: 0.05 × 10 ÷ 20 = 0.025." },
      { s: { t: 20 }, cap: "Step 20: warmup ends and the learning rate is at its peak, 0.05. From here the cosine formula takes over." },
      { s: { t: 110 }, cap: "Step 110 is halfway through the decay. The cosine is 0 there, so the learning rate sits halfway between peak and floor: 0.0275. This is where it falls fastest." },
      { s: { t: 200 }, cap: "Step 200: the curve levels off at the floor, 0.005. Small steps at the end let the parameters settle instead of bouncing." },
    ],
    draw(ctx, s, c, d) {
      const top = Y(MAX), zero = Y(0);
      // Warmup's share of the run, tinted, with a line where the cosine takes over.
      ctx.globalAlpha = 0.13; d.rect(X(0), top, X(W) - X(0), zero - top, c.cyan); ctx.globalAlpha = 1;
      d.line(X(W), top - 8, X(W), zero, c.muted, 1.5, [3, 4]);
      d.line(X(0), zero, X(T), zero, c.muted, 1.5);
      d.line(X(0), zero, X(0), top - 22, c.muted, 1.5);
      d.text("learning rate η", X(0) - 8, 20, { c: c.cyan, s: 13, w: 700 });
      for (const [v, name] of [[MAX, "peak"], [MIN, "floor"]]) {
        d.line(X(0), Y(v), X(T), Y(v), c.muted, 1, [5, 5]);
        d.text(name, X(0) - 8, Y(v) - 16, { c: c.muted, s: 12, a: "right" });
        d.text(String(v), X(0) - 8, Y(v), { c: c.muted, s: 12, a: "right" });
      }
      d.text("0", X(0) - 8, zero, { c: c.muted, s: 12, a: "right" });
      d.text("step", X(0) - 8, zero + 18, { c: c.muted, s: 12, a: "right" });
      for (const t of [0, 10, 20, 110, 200]) {
        const here = Math.abs(s.t - t) < 0.5;
        d.line(X(t), zero - 4, X(t), zero + 4, c.muted, 1.5);
        d.text(String(t), X(t), zero + 18, { c: here ? c.orange : c.muted, s: 12, a: "center", w: here ? 700 : 500 });
      }
      // The two parts of the run, named under the axis.
      for (const [from, to, name] of [[0, W, "warmup"], [W, T, "cosine decay"]]) {
        d.line(X(from) + 2, zero + 36, X(to) - 2, zero + 36, c.muted, 1.5);
        d.line(X(from) + 2, zero + 31, X(from) + 2, zero + 41, c.muted, 1.5);
        d.line(X(to) - 2, zero + 31, X(to) - 2, zero + 41, c.muted, 1.5);
        d.text(name, (X(from) + X(to)) / 2, zero + 52, { c: c.muted, s: 12, a: "center" });
      }
      // The whole schedule as a thin dashed line, and the part of it the run has done so far.
      const trace = (upTo, color, width, dash) => {
        ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash);
        ctx.beginPath(); ctx.moveTo(X(0), zero);
        for (let t = 1; t <= upTo; t++) ctx.lineTo(X(t), Y(eta(t)));
        ctx.lineTo(X(upTo), Y(eta(upTo)));
        ctx.stroke(); ctx.setLineDash([]);
      };
      trace(T, c.muted, 1.5, [4, 4]);
      trace(s.t, c.cyan, 3.5, []);
      const px = X(s.t), py = Y(eta(s.t));
      d.line(px, zero, px, py, c.orange, 1.5, [3, 4]);
      d.dot(px, py, 7, c.orange);
      // The value rides next to the dot. Near the right edge it slides left and up, off the curve.
      const label = `η = ${d.fmt(eta(s.t), 4)}`;
      ctx.globalAlpha = 0; const wide = d.parts([[label, c.ink]], 0, 0, { s: 14, w: 700 }); ctx.globalAlpha = 1; // measure only
      const lx = Math.min(px + 14, X(T) - wide), ly = py - 14 - (px + 14 - lx) * 0.35;
      d.rect(lx - 4, ly - 11, wide + 8, 22, c.bg);
      const over = Math.min(lx + wide + 4, X(W)) - (lx - 4); // the part of that box on the warmup tint
      if (over > 0) { ctx.globalAlpha = 0.13; d.rect(lx - 4, ly - 11, over, 22, c.cyan); ctx.globalAlpha = 1; }
      d.text(label, lx, ly, { c: c.ink, s: 14, w: 700 });
    },
  });
})();
