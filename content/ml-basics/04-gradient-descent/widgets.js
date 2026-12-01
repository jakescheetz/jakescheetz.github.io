// Unit 04: gradient descent on the line-fit loss. Left: the data and the current line.
// Right: the loss bowl over (w, b) seen from above, and the path gradient descent takes.
// One color per thing, here and in the step-throughs below: the line and its (w, b) are blue,
// the misses and the loss are orange, the bottom is green, and red means the run diverged.
(function () {
  const figure = document.getElementById("descent");
  if (!figure) return;
  const { svg, stage, controls, slider, buttons, button, readout, arrow, loop } = Learn;

  // The four points from the text, and the loss L(w, b) = mean((w x + b - y)^2).
  const xs = [0, 1, 2, 3], ys = [1, 3, 4, 7];
  const N = xs.length;
  const loss = (w, b) => xs.reduce((s, x, i) => s + (w * x + b - ys[i]) ** 2, 0) / N;
  const grad = (w, b) => {
    let gw = 0, gb = 0;
    xs.forEach((x, i) => { const e = w * x + b - ys[i]; gw += e * x; gb += e; });
    return [2 * gw / N, 2 * gb / N];
  };

  // Exact minimum and the bowl's shape. The second derivatives of L are constant:
  // H = (2/N) [[sum x^2, sum x], [sum x, N]]. Its eigenvalues are the curvatures along the
  // ellipse axes (steep and flat), its eigenvectors the axis directions.
  const sx = xs.reduce((s, x) => s + x, 0), sxx = xs.reduce((s, x) => s + x * x, 0);
  const sy = ys.reduce((s, y) => s + y, 0), sxy = xs.reduce((s, x, i) => s + x * ys[i], 0);
  const wStar = (N * sxy - sx * sy) / (N * sxx - sx * sx), bStar = (sy - wStar * sx) / N;
  const lossStar = loss(wStar, bStar);
  const h11 = 2 * sxx / N, h12 = 2 * sx / N, h22 = 2;
  const mid = (h11 + h22) / 2, gap = Math.sqrt(((h11 - h22) / 2) ** 2 + h12 * h12);
  const steep = mid + gap, flat = mid - gap;
  const flatDir = [h12, flat - h11]; // eigenvector for the flat curvature (unnormalized)

  const width = 720, rows = 18, height = rows * Learn.ROW;
  const root = stage(figure, { rows, width });
  root.setAttribute("aria-label", "Left: four data points and the current line. Right: the loss bowl over w and b seen from above, with the gradient descent path.");
  const defs = svg("defs", {}, root);

  // Left panel: data space.
  const left = { x0: 0, x1: 230 };
  const dx = (x) => 30 + x * 56;           // x in [-0.5, 3.5]
  const dy = (y) => height - 26 - y * 30;  // y in [-0.8, 9]
  const clipData = svg("clipPath", { id: "descent-clip-data" }, defs);
  svg("rect", { x: left.x0, y: 0, width: left.x1 - left.x0, height }, clipData);
  const dataG = svg("g", { "clip-path": "url(#descent-clip-data)" }, root);
  svg("line", { x1: dx(-0.5), y1: dy(0), x2: dx(3.6), y2: dy(0), class: "muted faint thin" }, dataG);
  svg("line", { x1: dx(0), y1: dy(-0.8), x2: dx(0), y2: dy(9.5), class: "muted faint thin" }, dataG);
  svg("text", { x: dx(3.6) - 12, y: dy(0) - 8, class: "muted", text: "x" }, root);
  svg("text", { x: dx(0) + 8, y: 16, class: "muted", text: "y" }, root);
  const residuals = xs.map(() => svg("line", { class: "orange dashed" }, dataG));
  const fitLine = svg("line", { class: "blue", style: "stroke-width: 3px" }, dataG);
  xs.forEach((x, i) => svg("circle", { cx: dx(x), cy: dy(ys[i]), r: 4, fill: "currentColor", class: "ink" }, dataG));

  // Right panel: parameter space (w across, b up), equal scale on both axes.
  const panel = { x0: 250, x1: width };
  const scale = 64, cw = 1.6, cb = 1.8;
  const PX = (w) => (panel.x0 + panel.x1) / 2 + (w - cw) * scale;
  const PY = (b) => height / 2 - (b - cb) * scale;
  const clipBowl = svg("clipPath", { id: "descent-clip-bowl" }, defs);
  svg("rect", { x: panel.x0, y: 0, width: panel.x1 - panel.x0, height }, clipBowl);
  const bowl = svg("g", { "clip-path": "url(#descent-clip-bowl)" }, root);
  svg("line", { x1: panel.x0, y1: PY(0), x2: panel.x1, y2: PY(0), class: "muted faint thin" }, bowl);
  svg("line", { x1: PX(0), y1: 0, x2: PX(0), y2: height, class: "muted faint thin" }, bowl);
  svg("line", { x1: panel.x0, y1: 0, x2: panel.x0, y2: height, class: "muted faint thin" }, root);
  svg("text", { x: panel.x1 - 14, y: PY(0) + 18, class: "muted", text: "w" }, root);
  svg("text", { x: PX(0) + 8, y: 16, class: "muted", text: "b" }, root);

  // Contours: L - L* = c is an ellipse with radius sqrt(2c / curvature) along each axis.
  // The rings sit at loss 0.4, 1, 4, 16 and 64, the same levels as the step-through's map.
  const tilt = Math.atan2(-flatDir[1], flatDir[0]) * 180 / Math.PI; // screen y points down
  const contours = svg("g", { class: "muted" }, bowl);
  for (const level of [0.4, 1, 4, 16, 64]) {
    const c = level - lossStar;
    svg("ellipse", {
      cx: PX(wStar), cy: PY(bStar),
      rx: Math.sqrt(2 * c / flat) * scale, ry: Math.sqrt(2 * c / steep) * scale,
      transform: `rotate(${tilt} ${PX(wStar)} ${PY(bStar)})`,
      fill: "none", stroke: "currentColor", "stroke-width": 1,
    }, contours);
  }

  // Name the bowl's two directions on the stretch of valley the path never visits, past the
  // bottom: a long arrow along the valley floor (flat) and a short one across it (steep).
  const fLen = Math.hypot(flatDir[0], flatDir[1]);
  const along = [flatDir[0] / fLen, flatDir[1] / fLen], across = [-along[1], along[0]];
  const rose = [wStar + 1.25 * along[0], bStar + 1.25 * along[1]];
  const roseG = svg("g", { class: "ink" }, bowl);
  for (const [dir, reach] of [[along, 0.5], [along, -0.5], [across, 0.36], [across, -0.36]]) {
    arrow(roseG).update(PX(rose[0]), PY(rose[1]), PX(rose[0] + dir[0] * reach), PY(rose[1] + dir[1] * reach), 7);
  }
  for (const line of roseG.querySelectorAll("line")) line.style.strokeWidth = "1.5px";
  svg("text", { x: PX(rose[0] + across[0] * 0.36) + 7, y: PY(rose[1] + across[1] * 0.36), "dominant-baseline": "middle", class: "ink halo", text: "steep" }, bowl);
  svg("text", { x: PX(rose[0] + along[0] * 0.5) + 9, y: PY(rose[1] + along[1] * 0.5) - 2, "dominant-baseline": "middle", class: "ink halo", text: "flat" }, bowl);

  const best = svg("g", { class: "green" }, bowl);
  svg("line", { x1: PX(wStar) - 6, y1: PY(bStar), x2: PX(wStar) + 6, y2: PY(bStar) }, best);
  svg("line", { x1: PX(wStar), y1: PY(bStar) - 6, x2: PX(wStar), y2: PY(bStar) + 6 }, best);
  // "bottom" hangs below and right of the cross, the one side no preset's path comes from.
  svg("text", { x: PX(wStar) + 10, y: PY(bStar) + 8, "dominant-baseline": "hanging", class: "green halo", text: "bottom" }, bowl);
  // The whole path for this learning rate is drawn faintly from the start, so the widget never
  // opens blank; the part already walked is drawn solid on top of it.
  const ghost = svg("g", { class: "blue", opacity: 0.5 }, bowl);
  const ghostLine = svg("polyline", { "stroke-linejoin": "round" }, ghost);
  const ghostDots = svg("g", {}, ghost);
  const trail = svg("polyline", { class: "blue", "stroke-linejoin": "round" }, bowl);
  const dots = svg("g", { class: "blue" }, bowl);
  const startLabel = svg("text", { class: "muted halo", "text-anchor": "middle", text: "start" }, bowl);
  const current = svg("circle", { r: 6.5, fill: "currentColor", class: "blue", style: "stroke: var(--background-color); stroke-width: 2px" }, bowl);

  const out = readout(figure);
  const ctl = controls(figure);
  const btns = buttons(figure);

  const MAX_STEPS = 100, INTERVAL = 0.12;
  let eta = 0.1;
  let start = [-1, 3];
  let points, ending, k; // the planned path, how it ends, and how far along it the dot is
  let drawn;             // how many of the path's points are drawn before it leaves the picture for good

  const empty = (node) => { while (node.firstChild) node.removeChild(node.firstChild); };
  const dot = (parent, [w, b]) => svg("circle", { cx: PX(w), cy: PY(b), r: 2.5, fill: "currentColor" }, parent);
  const pointList = (list) => list.map(([w, b]) => `${PX(w).toFixed(1)},${PY(b).toFixed(1)}`).join(" ");

  // Walk the whole run ahead of time: up to MAX_STEPS steps, or until it settles or blows up.
  function reset() {
    let [w, b] = start;
    points = [[w, b]];
    ending = "";
    while (!ending && points.length <= MAX_STEPS) {
      const [gw, gb] = grad(w, b);
      w -= eta * gw;
      b -= eta * gb;
      points.push([w, b]);
      const L = loss(w, b);
      if (!isFinite(L) || L > 1000) ending = "diverged";
      else if (L - lossStar < 1e-4) ending = "reached the bottom";
    }
    ending = ending || "stopped short of the bottom";
    k = 0;
    // Two points in a row off the picture mean the run has left it. Drawing the rest would only
    // fill the bowl with lines that cross it from one far side to the other.
    const off = ([pw, pb]) => PX(pw) < panel.x0 || PX(pw) > panel.x1 || PY(pb) < 0 || PY(pb) > height;
    drawn = points.findIndex((p, i) => i > 0 && off(p) && off(points[i - 1]));
    if (drawn < 0) drawn = points.length;
    ghostLine.setAttribute("points", pointList(points.slice(0, drawn)));
    empty(ghostDots);
    points.slice(0, drawn).forEach((p) => dot(ghostDots, p));
    empty(dots);
    dot(dots, points[0]);
    // "start" sits under the first dot, or over it when that would leave the picture.
    const below = PY(start[1]) < height - 40;
    startLabel.setAttribute("x", Math.max(panel.x0 + 42, Math.min(panel.x1 - 42, PX(start[0]))));
    startLabel.setAttribute("y", PY(start[1]) + (below ? 10 : -10));
    startLabel.setAttribute("dominant-baseline", below ? "hanging" : "auto");
    draw();
  }

  const finished = () => k >= points.length - 1;

  function step() {
    if (finished()) return;
    k += 1;
    if (k < drawn) dot(dots, points[k]);
    draw();
  }

  // Up to two decimals (none once a number is in the hundreds), with a real minus sign.
  const num = (v, digits = 2) => {
    const r = Math.abs(v) >= 100 ? Math.round(v) : Number(v.toFixed(digits));
    return (r < 0 ? "−" : "") + Math.abs(r);
  };
  const times = (f) => "×" + (Number(f.toFixed(2)) < 0 ? `(${num(f)})` : num(f));

  function draw() {
    const [w, b] = points[k];
    trail.setAttribute("points", pointList(points.slice(0, Math.min(k + 1, drawn))));
    current.setAttribute("cx", PX(w));
    current.setAttribute("cy", PY(b));
    fitLine.setAttribute("x1", dx(-0.5)); fitLine.setAttribute("y1", dy(b - 0.5 * w));
    fitLine.setAttribute("x2", dx(3.6)); fitLine.setAttribute("y2", dy(b + 3.6 * w));
    xs.forEach((x, i) => {
      residuals[i].setAttribute("x1", dx(x)); residuals[i].setAttribute("y1", dy(ys[i]));
      residuals[i].setAttribute("x2", dx(x)); residuals[i].setAttribute("y2", dy(w * x + b));
    });
    const L = loss(w, b);
    const fs = 1 - eta * steep, ff = 1 - eta * flat;
    const red = (text) => `<span style="color: var(--accent-red)">${text}</span>`;
    const note = !finished() ? "" : ending === "diverged" ? red(ending) : ending.startsWith("reached") ? `<span class="green">${ending}</span>` : ending;
    out.innerHTML =
      `step ${k}${note ? `   ${note}` : ""}\n` +
      `<span class="blue">w = ${num(w)}   b = ${num(b)}</span>\n` +
      `loss = <b>${num(L, L < 1 ? 3 : 2)}</b>   (lowest ${num(lossStar, 3)})\n` +
      `each step: steep ${Math.abs(fs) >= 1 ? red(times(fs)) : times(fs)}   flat ${times(ff)}`;
  }

  let player = null, toggle = null, motion = false, acc = 0;
  const stop = () => { player.pause(); toggle.textContent = "Play"; };
  // Run from the first step again, unless the reader asked for reduced motion.
  const rerun = () => {
    if (!player || !toggle || !motion) return;
    acc = 0;
    player.play();
    toggle.textContent = "Pause";
  };

  const trim = (v) => String(Number(v.toFixed(3)));
  const etaControl = slider(ctl, { label: "learning rate η", min: 0.01, max: 0.26, step: 0.005, value: eta, format: trim }, (v) => {
    eta = v;
    reset();
    rerun();
  });

  // The run plays once and then holds its last step, so the step count stays on screen.
  player = loop(figure, (dt) => {
    if (!dt) return;
    acc += dt;
    while (acc > INTERVAL && !finished()) {
      acc -= INTERVAL;
      step();
    }
    if (finished()) stop();
  });
  motion = player.playing;

  toggle = button(btns, player.playing ? "Pause" : "Play", () => {
    if (player.playing) { stop(); return; }
    if (finished()) reset();
    acc = 0;
    player.play();
    toggle.textContent = "Pause";
  });
  button(btns, "Step", () => { stop(); if (finished()) reset(); else step(); });
  // A preset always starts from the text's bad guess, so its numbers match the text.
  for (const [label, value] of [["slow", 0.02], ["steady", 0.1], ["zig-zag", 0.2], ["diverge", 0.25]]) {
    button(btns, label, () => { start = [-1, 3]; etaControl.set(value); });
  }

  // Click or tap in the bowl to start from that (w, b) instead.
  root.addEventListener("click", (event) => {
    const ctm = root.getScreenCTM();
    if (!ctm) return;
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(ctm.inverse());
    if (p.x < panel.x0) return;
    start = [cw + (p.x - (panel.x0 + panel.x1) / 2) / scale, cb - (p.y - height / 2) / scale];
    reset();
    rerun();
  });
})();

// Step-through: the loss of a line is the average of its squared misses. Each miss is a dashed
// bar, and its square is drawn as a real square on that bar, so a big miss visibly costs more.
(function () {
  const xs = [0, 1, 2, 3], ys = [1, 3, 4, 7];
  const U = 29; // pixels per unit of y, and so the side of the square on a miss of 1
  const X = (x) => 84 + x * 112, Y = (y) => 322 - y * U;
  Learn.demo(document.getElementById("demo-loss"), {
    height: 350,
    label: "Four data points, a straight line, the miss at each point drawn as a bar, a square on each bar, and the mean squared error",
    steps: [
      { s: { pts: 1, line: 0, w: 2, b: 0, pred: 0, miss: 0, sq: 0 }, cap: "Here are four points: (0, 1), (1, 3), (2, 4) and (3, 7). We want one straight line that comes close to all of them." },
      { s: { pts: 0, line: 1, pred: 1 }, cap: "Try the line ŷ = 2x + 0, so w = 2 and b = 0. It predicts 0, 2, 4 and 6 at the four x values." },
      { s: { pred: 0, miss: 1 }, cap: "A miss is the prediction minus the target. The dashed bars are the misses: −1, −1, 0 and −1. This line sits below three of the points." },
      { s: { sq: 1 }, cap: "Square each miss. Each orange square has a miss as its side, so its area is the miss squared. Average the four areas: (1 + 1 + 0 + 1) ÷ 4 = 0.75. That one number is the loss of this line." },
      { s: { w: -1, b: 3 }, cap: "Now a bad guess: w = −1, b = 3. The line slopes the wrong way. The misses are 2, −1, −3 and −7. The miss of −7 alone makes a square of 49, and the loss jumps to 63 ÷ 4 = 15.75." },
      { s: { w: 1.9, b: 0.9 }, cap: "This is the best line: w = 1.9, b = 0.9. Its squares are tiny and its loss is 0.175. No straight line scores lower on these four points." },
    ],
    draw(ctx, s, c, d) {
      for (let gx = 0; gx <= 3; gx++) d.line(X(gx), Y(7.6), X(gx), Y(0), c.line);
      for (let gy = 2; gy <= 6; gy += 2) d.line(X(-0.45), Y(gy), X(3.4), Y(gy), c.line);
      d.line(X(-0.45), Y(0), X(3.4), Y(0), c.muted, 1.5);
      d.line(X(-0.45), Y(7.6), X(-0.45), Y(0), c.muted, 1.5);
      for (let gx = 0; gx <= 3; gx++) d.text(String(gx), X(gx), Y(0) + 15, { c: c.muted, s: 12, a: "center" });
      for (let gy = 2; gy <= 6; gy += 2) d.text(String(gy), X(-0.45) - 7, Y(gy), { c: c.muted, s: 12, a: "right" });
      d.text("x", X(3.4), Y(0) + 15, { c: c.muted, s: 13, a: "right" });
      d.text("y", X(-0.45), Y(7.6) - 11, { c: c.muted, s: 13, a: "center" });
      const pred = xs.map((x) => s.w * x + s.b), e = pred.map((p, i) => p - ys[i]);
      const loss = e.reduce((t, v) => t + v * v, 0) / 4;
      // The squares grow sideways out of the miss bars. Their fill is drawn under the line.
      const squares = xs.map((x, i) => ({ x: X(x), top: Math.min(Y(ys[i]), Y(pred[i])), side: Math.abs(e[i]) * U }));
      if (s.sq > 0.01) {
        for (const q of squares) {
          ctx.globalAlpha = 0.2 * s.sq;
          d.rect(q.x, q.top, q.side * s.sq, q.side, c.orange);
          ctx.globalAlpha = s.sq;
          d.rect(q.x, q.top, q.side * s.sq, q.side, null, c.orange, 1.5);
        }
      }
      if (s.line > 0.01) {
        ctx.globalAlpha = s.line;
        d.line(X(-0.45), Y(s.b - 0.45 * s.w), X(3.3), Y(s.b + 3.3 * s.w), c.blue, 3);
      }
      if (s.miss > 0.01) {
        ctx.globalAlpha = s.miss;
        xs.forEach((x, i) => {
          d.line(X(x), Y(ys[i]), X(x), Y(pred[i]), c.orange, 3, [5, 4]);
          // The miss sits beside its point, on the side away from the line.
          d.text(d.fmt(e[i], 1), X(x) - 10, Y(ys[i]) + (e[i] > 0 ? 6 : -6), { c: c.orange, s: 13, w: 700, a: "right" });
        });
      }
      if (s.line > 0.01) {
        // Where the line is at each x: its four predictions.
        ctx.globalAlpha = s.line;
        xs.forEach((x, i) => d.dot(X(x), Y(pred[i]), 3.5, c.blue));
        ctx.globalAlpha = s.line * s.pred;
        if (s.pred > 0.01) xs.forEach((x, i) => d.text(d.fmt(pred[i], 1), X(x) - 9, Y(pred[i]) - 12, { c: c.blue, s: 13, w: 700, a: "right" }));
      }
      ctx.globalAlpha = 1;
      xs.forEach((x, i) => d.dot(X(x), Y(ys[i]), 5.5, c.ink));
      if (s.pts > 0.01) {
        ctx.globalAlpha = s.pts;
        xs.forEach((x, i) => d.text(`(${x}, ${ys[i]})`, X(x) + 10, Y(ys[i]) - 12, { c: c.ink, s: 13 }));
      }
      if (s.sq > 0.01) {
        // Each square's area: inside it when there is room, beside it when it is tiny.
        ctx.globalAlpha = s.sq;
        squares.forEach((q, i) => {
          const area = d.fmt(e[i] * e[i], 2);
          if (q.side >= 26) d.text(area, q.x + q.side / 2, q.top + q.side / 2, { c: c.orange, s: d.clamp(q.side * 0.3, 14, 30), w: 700, a: "center" });
          else d.text(area, q.x + Math.max(q.side, 6) + 6, e[i] > 0 ? q.top + q.side / 2 : q.top + q.side + 9, { c: c.orange, s: 13, w: 700 });
        });
      }
      if (s.line > 0.01) {
        // The line's equation, and from the squares step on, the sum that makes its loss.
        const pw = 170 + 144 * s.sq, ph = 34 + 50 * s.sq, px = 628 - pw;
        ctx.globalAlpha = s.line;
        d.panel(c, px, 10, pw, ph);
        ctx.save();
        ctx.beginPath(); ctx.rect(px, 10, pw, ph); ctx.clip();
        d.text(`ŷ = ${d.fmt(s.w, 1)}x + ${d.fmt(s.b, 1)}`.replace("+ −", "− "), px + 14, 27, { c: c.blue, w: 700 });
        if (s.sq > 0.01) {
          ctx.globalAlpha = s.sq * s.line;
          const sum = [["(", c.muted]];
          e.forEach((v, i) => { if (i) sum.push([" + ", c.muted]); sum.push([d.fmt(v * v, 2), c.orange]); });
          sum.push([") ÷ 4", c.muted]);
          d.parts(sum, px + 14, 50, { s: 13, w: 700 });
          d.text(`loss = ${d.fmt(loss, 3)}`, px + 14, 72, { c: c.ink, s: 19, w: 700 });
        }
        ctx.restore();
      }
    },
  });
})();

// Step-through: gradient descent on the line fit. Left: the line on the data. Right: the same
// line as a dot on a map of the loss over (w, b), stepping against the gradient toward the bottom.
(function () {
  const xs = [0, 1, 2, 3], ys = [1, 3, 4, 7], eta = 0.1;
  const loss = (w, b) => xs.reduce((t, x, i) => t + (w * x + b - ys[i]) ** 2, 0) / 4;
  const grad = (w, b) => {
    let gw = 0, gb = 0;
    xs.forEach((x, i) => { const e = w * x + b - ys[i]; gw += e * x; gb += e; });
    return [gw / 2, gb / 2]; // (2 / N) times the sums, with N = 4
  };
  const path = [[-1, 3]];
  for (let k = 0; k < 50; k++) { const [w, b] = path[k], [gw, gb] = grad(w, b); path.push([w - eta * gw, b - eta * gb]); }
  const at = (k) => {
    const i = Math.min(49, Math.floor(k)), t = k - i;
    return [path[i][0] + (path[i + 1][0] - path[i][0]) * t, path[i][1] + (path[i + 1][1] - path[i][1]) * t];
  };
  const L0 = loss(-1, 3), best = [1.9, 0.9], lowest = loss(1.9, 0.9);
  // The data plot on the left, and the map on the right with w across and b up.
  const X = (x) => 62 + x * 58, Y = (y) => 264 - y * 29;
  const M = 60, map = { x1: 322, x2: 630, y1: 26, y2: 276 };
  const MX = (w) => map.x1 + (w + 2.7) * M, MY = (b) => map.y2 - (b - 0.2) * M;
  // The bowl's shape, as in the widget: curvature 8.41 across the valley and 0.59 along it.
  const steep = 4.5 + Math.sqrt(15.25), flat = 4.5 - Math.sqrt(15.25);
  const fLen = Math.hypot(3, flat - 7), along = [3 / fLen, (flat - 7) / fLen], across = [-along[1], along[0]];
  const turn = Math.atan2(-along[1], along[0]); // screen y points down
  const rings = [[16, 1.6], [4, 1.2], [1, 0.6], [0.4, 0]]; // loss level, and how far up the valley its label sits
  Learn.demo(document.getElementById("demo-step"), {
    height: 360,
    label: "Left: a line through four points. Right: a map of the loss over w and b, with the line as a dot that steps downhill toward the lowest spot",
    steps: [
      { s: { k: 0, tag: 1, rings: 0, g: 0, st: 0, best: 0 }, cap: "Start from the bad guess w = −1, b = 3. Its loss is 15.75. On the right is a map with w across and b up. The blue dot is this same line." },
      { s: { tag: 0, rings: 1 }, cap: "Every spot on the map is a line, and every line has a loss. Each ring is a contour line. It joins spots with the same loss, like a height line on a hiking map. The green cross is the bottom, the lowest spot." },
      { s: { g: 1 }, cap: "Compute the gradient here: ∂L/∂w = −14 and ∂L/∂b = −4.5. The purple arrow shows it at a tenth of its length. It points uphill. Both parts are negative, so raising w or raising b lowers the loss." },
      { s: { k: 1, st: 1 }, cap: "Step the opposite way with η = 0.1: w = −1 + 1.4 = 0.4 and b = 3 + 0.45 = 3.45. The loss drops from 15.75 to 3.08." },
      { s: { k: 2 }, cap: "Compute the gradient again at the new spot, then step. Now w = 0.685, b = 3.39 and the loss is 2.47. The gradient is smaller here, so the step is smaller." },
      { s: { k: 10, g: 0, st: 0 }, cap: "After 10 steps: w = 1.18, b = 2.44 and the loss is 1.03. The line now tilts the right way." },
      { s: { k: 50, best: 1 }, cap: "After 50 steps: w = 1.84, b = 1.03 and the loss is 0.18. The dashed green line is the best one, w = 1.9, b = 0.9, with loss 0.175." },
    ],
    draw(ctx, s, c, d) {
      // Text with an outline in the background color, so it stays readable on top of the rings.
      const label = (str, x, y, o) => {
        d.text(str, x, y, { ...o, c: c.bg });
        ctx.strokeStyle = c.bg; ctx.lineWidth = 5; ctx.lineJoin = "round"; ctx.strokeText(str, x, y);
        d.text(str, x, y, o);
      };
      const [w, b] = at(s.k), L = loss(w, b);

      // Left: the data, the misses and the line.
      for (let gx = 0; gx <= 3; gx++) d.line(X(gx), Y(7.9), X(gx), Y(0), c.line);
      for (let gy = 2; gy <= 6; gy += 2) d.line(X(-0.45), Y(gy), X(3.4), Y(gy), c.line);
      d.line(X(-0.45), Y(0), X(3.4), Y(0), c.muted, 1.5);
      d.line(X(-0.45), Y(7.9), X(-0.45), Y(0), c.muted, 1.5);
      for (let gx = 0; gx <= 3; gx++) d.text(String(gx), X(gx), Y(0) + 14, { c: c.muted, s: 12, a: "center" });
      for (let gy = 2; gy <= 6; gy += 2) d.text(String(gy), X(-0.45) - 6, Y(gy), { c: c.muted, s: 12, a: "right" });
      d.text("x", X(3.4) + 7, Y(0), { c: c.muted, s: 13 });
      d.text("y", X(-0.45), Y(7.9) - 10, { c: c.muted, s: 13, a: "center" });
      ctx.save();
      ctx.beginPath(); ctx.rect(X(-0.45), Y(7.9), X(3.4) - X(-0.45), Y(-0.2) - Y(7.9)); ctx.clip();
      if (s.best > 0.01) {
        ctx.globalAlpha = s.best;
        d.line(X(-0.45), Y(best[1] - 0.45 * best[0]), X(3.4), Y(best[1] + 3.4 * best[0]), c.green, 2, [5, 5]);
        ctx.globalAlpha = 1;
      }
      xs.forEach((x, i) => d.line(X(x), Y(ys[i]), X(x), Y(w * x + b), c.orange, 2.5, [4, 4]));
      d.line(X(-0.45), Y(b - 0.45 * w), X(3.4), Y(b + 3.4 * w), c.blue, 3);
      ctx.restore();
      xs.forEach((x, i) => d.dot(X(x), Y(ys[i]), 5, c.ink));
      d.text(`w = ${d.fmt(w, 3)}`, X(-0.45) + 16, 36, { c: c.blue, s: 15, w: 700 });
      d.text(`b = ${d.fmt(b, 3)}`, X(-0.45) + 16, 56, { c: c.blue, s: 15, w: 700 });
      if (s.best > 0.01) {
        ctx.globalAlpha = s.best;
        d.text("best line", X(3.4) - 28, Y(7.9) + 6, { c: c.green, s: 12, w: 700, a: "right" });
        ctx.globalAlpha = 1;
      }

      // Right: the map. Its frame carries the w and b scales.
      d.rect(map.x1, map.y1, map.x2 - map.x1, map.y2 - map.y1, null, c.muted, 1.5);
      for (let tw = -2; tw <= 2; tw++) {
        d.line(MX(tw), map.y2, MX(tw), map.y2 + 4, c.muted, 1.5);
        d.text(d.fmt(tw, 0), MX(tw), map.y2 + 14, { c: c.muted, s: 12, a: "center" });
      }
      for (let tb = 1; tb <= 4; tb++) {
        d.line(map.x1 - 4, MY(tb), map.x1, MY(tb), c.muted, 1.5);
        d.text(String(tb), map.x1 - 7, MY(tb), { c: c.muted, s: 12, a: "right" });
      }
      d.text("w", map.x2 + 2, map.y2 + 14, { c: c.muted, s: 13, a: "right" });
      d.text("b", map.x1 - 7, map.y1 - 10, { c: c.muted, s: 13, a: "right" });
      ctx.save();
      ctx.beginPath(); ctx.rect(map.x1, map.y1, map.x2 - map.x1, map.y2 - map.y1); ctx.clip();
      if (s.rings > 0.01) {
        for (const [level, up] of rings) {
          const rf = Math.sqrt(2 * (level - lowest) / flat), rs = Math.sqrt(2 * (level - lowest) / steep);
          ctx.globalAlpha = 0.75 * s.rings; ctx.strokeStyle = c.muted; ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.ellipse(MX(best[0]), MY(best[1]), rf * M, rs * M, turn, 0, 7); ctx.stroke();
          if (!up) continue;
          // The label sits on the ring's left wall, where the path never goes.
          const out = rs * Math.sqrt(1 - (up / rf) ** 2);
          ctx.globalAlpha = s.rings;
          label(`loss ${level}`, MX(best[0] - up * along[0] - out * across[0]) - 5, MY(best[1] - up * along[1] - out * across[1]), { c: c.muted, s: 12, a: "right" });
        }
        ctx.globalAlpha = s.rings;
        d.line(MX(best[0]) - 7, MY(best[1]), MX(best[0]) + 7, MY(best[1]), c.green, 2.5);
        d.line(MX(best[0]), MY(best[1]) - 7, MX(best[0]), MY(best[1]) + 7, c.green, 2.5);
        label("bottom", MX(best[0]), MY(best[1]) + 19, { c: c.green, s: 12, w: 700, a: "center" });
      }
      if (s.tag > 0.01) {
        // How to read the dot: straight down to its w, straight across to its b.
        ctx.globalAlpha = s.tag;
        d.line(MX(w), MY(b), MX(w), map.y2, c.blue, 1.5, [4, 4]);
        d.line(map.x1, MY(b), MX(w), MY(b), c.blue, 1.5, [4, 4]);
        label("w = −1, b = 3", MX(w), MY(b) - 20, { c: c.blue, w: 700, a: "center" });
      }
      // The steps taken so far.
      ctx.globalAlpha = 1;
      const done = Math.floor(s.k);
      ctx.strokeStyle = c.blue; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(MX(path[0][0]), MY(path[0][1]));
      for (let j = 1; j <= done; j++) ctx.lineTo(MX(path[j][0]), MY(path[j][1]));
      ctx.lineTo(MX(w), MY(b)); ctx.stroke();
      for (let j = 0; j <= done; j++) d.dot(MX(path[j][0]), MY(path[j][1]), 3, c.blue);
      // The arrows belong to the step being taken: from spot i to spot i + 1.
      const i = Math.max(0, Math.ceil(s.k - 1e-6) - 1), [pw, pb] = path[i], [gw, gb] = grad(pw, pb);
      const first = i === 0 ? 1 : 0;
      if (s.st > 0.01) {
        ctx.globalAlpha = s.st;
        if (first) {
          // "w + 1.4, b + 0.45": the two legs of the first step.
          d.line(MX(pw), MY(pb), MX(pw - eta * gw), MY(pb), c.blue, 1.5, [4, 4]);
          d.line(MX(pw - eta * gw), MY(pb), MX(pw - eta * gw), MY(pb - eta * gb), c.blue, 1.5, [4, 4]);
          label("+1.4", MX(pw - eta * gw / 2), MY(pb) + 14, { c: c.blue, s: 13, w: 700, a: "center" });
          label("+0.45", MX(pw - eta * gw) + 8, MY(pb - eta * gb / 2), { c: c.blue, s: 13, w: 700 });
          label("step (downhill)", MX(pw) + 4, MY(pb - eta * gb) - 20, { c: c.blue, s: 13, w: 700 });
        }
        // Stop at the rim of the big dot, so the arrowhead shows once the dot has arrived.
        const len = Math.hypot(eta * gw, eta * gb) * M, keep = Math.max(0, len - 9) / len;
        d.arrow(MX(pw), MY(pb), MX(pw - eta * gw * keep), MY(pb - eta * gb * keep), c.blue, 3);
      }
      if (s.g > 0.01) {
        ctx.globalAlpha = s.g;
        d.arrow(MX(pw), MY(pb), MX(pw + eta * gw), MY(pb + eta * gb), c.purple, 3);
        if (first) label("gradient (uphill)", MX(pw + eta * gw) - 8, MY(pb + eta * gb) + 20, { c: c.purple, s: 13, w: 700 });
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      d.dot(MX(w), MY(b), 8.5, c.bg);
      d.dot(MX(w), MY(b), 6.5, c.blue);

      // Bottom: the loss as a bar, with a mark at the lowest it can go.
      d.text(`step ${Math.round(s.k)}`, X(-0.45), 308, { c: c.muted, s: 13, w: 700 });
      d.text(`loss = ${d.fmt(L, 2)}`, X(-0.45), 332, { c: c.ink, s: 18, w: 700 });
      const bar = { x: 200, y: 322, w: 430, h: 20 };
      d.rect(bar.x, bar.y, Math.max(2, bar.w * L / L0), bar.h, c.orange);
      d.rect(bar.x, bar.y, bar.w, bar.h, null, c.muted, 1);
      const mark = bar.x + bar.w * lowest / L0;
      d.line(mark, bar.y - 6, mark, bar.y + bar.h + 5, c.green, 2.5);
      d.text("lowest possible, 0.175", mark + 7, 308, { c: c.green, s: 12, w: 700 });
    },
  });
})();

// Step-through: the learning rate on the one-parameter bowl. Each step multiplies θ by 1 − ηλ.
(function () {
  // The bowl as drawn: K × (pixels from the middle)² high. A parabola looks the same at every
  // zoom, so zooming out (the last step) leaves the curve alone and only moves the θ scale.
  const CX = 320, Y0 = 284, K = 0.0036;
  const box = { x1: 14, x2: 626, y1: 8 };
  const inside = ([x, y]) => x >= box.x1 && x <= box.x2 && y >= box.y1;
  // Where a hop that starts inside the picture and ends outside it crosses the edge.
  const leave = (a, b) => {
    let t = 1;
    if (b[1] < box.y1) t = Math.min(t, (box.y1 - a[1]) / (b[1] - a[1]));
    if (b[0] < box.x1) t = Math.min(t, (box.x1 - a[0]) / (b[0] - a[0]));
    if (b[0] > box.x2) t = Math.min(t, (box.x2 - a[0]) / (b[0] - a[0]));
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
  Learn.demo(document.getElementById("demo-rate"), {
    height: 340,
    label: "A bowl-shaped loss with the path gradient descent takes for four different learning rates",
    steps: [
      { s: { k: 0.1, n: 0, z: 205 }, cap: "The loss is a bowl with its bottom at θ = 0. The ball starts at θ = 1. Every step multiplies θ by the factor 1 − ηλ." },
      { s: { n: 5 }, cap: "With ηλ = 0.1 the factor is 0.9. Five steps only move θ from 1 to 0.59. This is safe but slow." },
      { s: { k: 0.9 }, cap: "With ηλ = 0.9 the factor is 0.1. θ goes 1, 0.1, 0.01. The ball is at the bottom after two or three steps." },
      { s: { k: 1.5 }, cap: "With ηλ = 1.5 the factor is −0.5. Each step jumps over the bottom to the other side but lands half as far away: 1, −0.5, 0.25, −0.125." },
      { s: { k: 2.5, z: 118 }, cap: "With ηλ = 2.5 the factor is −1.5. Each jump lands farther out than the last: 1, −1.5, 2.25, −3.375. The picture has zoomed out, and the ball still leaves it. Training has diverged." },
    ],
    draw(ctx, s, c, d) {
      const f = 1 - s.k, th = [1];
      for (let j = 1; j <= 5; j++) th.push(th[j - 1] * f);
      const X = (t) => CX + t * s.z, P = (t) => [X(t), Y0 - K * (t * s.z) ** 2];
      const wild = Math.abs(f) > 1, color = wild ? c.red : c.blue;

      // The θ scale. Half steps are labeled only while the picture is zoomed in.
      d.line(box.x1 + 6, Y0, box.x2 - 6, Y0, c.muted, 1.5);
      for (let t = -2.5; t <= 2.5; t += 0.5) {
        if (X(t) < box.x1 + 14 || X(t) > box.x2 - 26) continue;
        const whole = Number.isInteger(t);
        d.line(X(t), Y0, X(t), Y0 + (whole ? 6 : 4), c.muted, 1.5);
        ctx.globalAlpha = whole ? 1 : d.clamp((s.z - 150) / 40, 0, 1);
        d.text(d.fmt(t, 1), X(t), Y0 + 17, { c: c.muted, s: 12, a: "center" });
        ctx.globalAlpha = 1;
      }
      d.text("θ", box.x2 - 12, Y0 + 17, { c: c.muted, s: 13 });
      d.arrow(30, Y0 - 14, 30, Y0 - 86, c.muted, 1.5);
      d.text("loss", 38, Y0 - 80, { c: c.muted, s: 13 });
      d.line(CX, Y0 - 7, CX, Y0 + 7, c.green, 2.5);
      d.text("bottom", CX, Y0 + 35, { c: c.green, s: 12, w: 700, a: "center" });

      ctx.save();
      ctx.beginPath(); ctx.rect(0, box.y1 - 2, 640, Y0 + 12 - box.y1); ctx.clip();
      ctx.strokeStyle = c.ink; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let px = -300; px <= 300; px += 5) { if (px > -300) ctx.lineTo(CX + px, Y0 - K * px * px); else ctx.moveTo(CX + px, Y0 - K * px * px); }
      ctx.stroke();
      // The hops so far. A hop that lands outside the picture is drawn up to the edge.
      let ball = P(th[0]);
      for (let j = 0; j < 5 && ball; j++) {
        const part = d.clamp(s.n - j, 0, 1);
        if (part <= 0) break;
        const a = P(th[j]), b = P(th[j + 1]);
        const tip = [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part];
        if (inside(tip)) {
          // A finished hop gets an arrowhead if it is long enough to carry one. The arrow stops
          // at the rim of the landing dot so the head stays in view.
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]), keep = (len - 6) / len;
          if (part < 1 || len < 40) d.line(a[0], a[1], tip[0], tip[1], color, 2);
          else d.arrow(a[0], a[1], a[0] + (b[0] - a[0]) * keep, a[1] + (b[1] - a[1]) * keep, color, 2);
          ball = tip;
        } else {
          const edge = leave(a, tip);
          d.arrow(a[0], a[1], edge[0], edge[1], color, 2);
          ball = null;
        }
        d.dot(a[0], a[1], 4, color);
      }
      if (ball) d.dot(ball[0], ball[1], 7, color);
      ctx.restore();
      d.text("start", X(1) + 12, P(1)[1] + 8, { c: c.muted, s: 12 });

      // Inside the bowl, top left: the factor with its verdict, then the values of θ so far.
      const shown = Math.min(5, Math.ceil(s.n - 0.001));
      const note = wild ? "diverges" : f < 0 ? "zig-zag" : f < 0.5 ? "fast" : "slow";
      const head = [[`ηλ = ${d.fmt(s.k, 2)}`, c.ink], ["  each step: θ × ", c.muted], [f < 0 ? `(${d.fmt(f, 2)})` : d.fmt(f, 2), color]];
      if (s.n > 0.5) head.push([`  ${note}`, wild ? c.red : note === "fast" ? c.green : c.muted]);
      d.parts(head, 84, 26, { s: 15, w: 700 });
      d.text("θ = " + th.slice(0, shown + 1).map((t) => d.fmt(t, 3)).join(" → "), 84, 50, { c: color, s: 13, w: 700 });
    },
  });
})();
