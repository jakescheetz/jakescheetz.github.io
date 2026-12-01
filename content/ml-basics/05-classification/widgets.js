// Unit 05: logistic regression trained by gradient descent on 22 emails.
// Left: the emails, the decision boundary, the p = 0.1 and 0.9 lines and probability shading.
// Right: every email's score z placed on the sigmoid curve, with a line for its miss p − y.
// Colors, here and in the step-throughs below: spam is an orange dot, not spam a blue ring,
// w is purple, and log loss (with the miss p − y it pushes with) is green.
(function () {
  const figure = document.getElementById("logistic");
  if (!figure) return;
  const { svg, stage, buttons, button, readout, arrow, loop, fmt } = Learn;
  const num = (v, digits = 2) => (v === 0 ? "0" : fmt(v, digits).replace("-", "−"));
  const sigmoid = (z) => 1 / (1 + Math.exp(-z));
  const LN9 = Math.log(9); // z where p = 0.9 (and −LN9 where p = 0.1)
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // (links, exclamation marks), the same 22 emails as the worked example.
  const ham = [[0, 0], [1, 0], [0, 2], [2, 1], [1, 3], [3, 0], [2, 4], [4, 2], [3, 3], [5, 1], [6, 3]];
  const spam = [[5, 6], [7, 3], [6, 5], [8, 7], [4, 7], [9, 4], [6, 8], [7, 6], [3, 6], [8, 2], [3, 2]];
  const all = ham.map((x) => ({ x, y: 0 })).concat(spam.map((x) => ({ x, y: 1 })));
  // Without these two, a straight line can split the classes perfectly.
  const stray = (e) => (e.x[0] === 6 && e.x[1] === 3) || (e.x[0] === 3 && e.x[1] === 2);
  const datasets = { overlapping: all, separable: all.filter((e) => !stray(e)) };

  const width = 720, rows = 18, height = rows * Learn.ROW;
  const root = stage(figure, { rows, width });
  root.setAttribute("aria-label", "Left: emails by links and exclamation marks, with the decision boundary and probability shading. Right: each email's score on the sigmoid curve.");

  // Left panel: feature space, equal scale on both axes so w looks perpendicular to the line.
  const lo = -0.5, hi = 10, S = 30;
  const DX = (v) => 30 + (v - lo) * S;
  const DY = (v) => height - 22 - (v - lo) * S;
  const cell = 0.5, cells = Math.round((hi - lo) / cell);
  const shade = svg("g", {}, root);
  const tiles = [];
  for (let i = 0; i < cells; i++) {
    for (let j = 0; j < cells; j++) {
      const cx = lo + (i + 0.5) * cell, cy = lo + (j + 0.5) * cell;
      const rect = svg("rect", {
        x: DX(lo + i * cell), y: DY(lo + (j + 1) * cell), width: cell * S + 0.5, height: cell * S + 0.5,
        fill: "currentColor", "fill-opacity": 0,
      }, shade);
      tiles.push({ rect, cx, cy, cls: "" });
    }
  }
  svg("line", { x1: DX(lo), y1: DY(0), x2: DX(hi), y2: DY(0), class: "muted faint thin" }, root);
  svg("line", { x1: DX(0), y1: DY(lo), x2: DX(0), y2: DY(hi), class: "muted faint thin" }, root);
  for (const t of [5, 10]) {
    svg("text", { x: DX(t) - 5, y: DY(lo) + 16, class: "muted", text: String(t) }, root);
    svg("text", { x: DX(lo) - 24, y: DY(t) + 4, class: "muted", text: String(t) }, root);
  }
  svg("text", { x: DX(7.5), y: DY(lo) + 16, "text-anchor": "middle", class: "muted", text: "links" }, root);
  svg("text", { x: DX(lo) + 6, y: DY(hi) + 2, dy: "1em", class: "muted halo", text: "exclamation marks" }, root);
  const band = [svg("line", { class: "muted dashed thin" }, root), svg("line", { class: "muted dashed thin" }, root)];
  const boundary = svg("line", { class: "ink", "stroke-width": 2 }, root);
  const wArrow = arrow(root, "purple");
  const wLabel = svg("text", { class: "purple halo", "font-weight": 700, text: "w" }, root);

  // Spam: filled orange dots. Not spam: hollow blue rings.
  function marker(parent, e) {
    return e.y
      ? svg("circle", { r: 5, fill: "currentColor", class: "orange" }, parent)
      : svg("circle", { r: 4.5, fill: "none", stroke: "currentColor", "stroke-width": 2, class: "blue" }, parent);
  }
  const dataG = svg("g", {}, root);

  // Right panel: the sigmoid over z in [−10, 10].
  const px0 = 392, px1 = 708;
  const ZX = (z) => (px0 + px1) / 2 + Math.max(-10, Math.min(10, z)) * (px1 - px0) / 20;
  const SY = (p) => 26 + (1 - p) * (height - 56);
  svg("line", { x1: 368, y1: 0, x2: 368, y2: height, class: "muted faint thin" }, root);
  svg("line", { x1: px0, y1: SY(1), x2: px1, y2: SY(1), class: "muted dashed thin" }, root);
  svg("line", { x1: px0, y1: SY(0.5), x2: px1, y2: SY(0.5), class: "muted faint thin" }, root);
  svg("line", { x1: px0, y1: SY(0), x2: px1, y2: SY(0), class: "muted thin" }, root);
  svg("line", { x1: ZX(0), y1: SY(0), x2: ZX(0), y2: SY(1), class: "muted faint thin" }, root);
  svg("text", { x: px0 - 9, y: SY(1) + 4, "text-anchor": "end", class: "muted", text: "1" }, root);
  svg("text", { x: px0 - 9, y: SY(0) + 4, "text-anchor": "end", class: "muted", text: "0" }, root);
  svg("text", { x: ZX(0), y: 16, "text-anchor": "middle", class: "muted", text: "probability p" }, root);
  svg("text", { x: ZX(0), y: SY(0) + 26, "text-anchor": "middle", class: "muted", text: "score z" }, root);
  svg("text", { x: ZX(-10) - 4, y: SY(0) + 26, class: "muted", text: "−10" }, root);
  svg("text", { x: ZX(10) - 30, y: SY(0) + 26, class: "muted", text: "10" }, root);
  const curve = [];
  for (let z = -10; z <= 10.001; z += 0.25) curve.push(`${ZX(z).toFixed(1)},${SY(sigmoid(z)).toFixed(1)}`);
  svg("polyline", { points: curve.join(" "), class: "ink" }, root);
  const sigG = svg("g", {}, root);
  // Each class's label sits on its own level, in the corner the curve stays out of. A dot's
  // miss line runs to that level.
  const level = (x, y, anchor, cls, lines, first) => {
    const text = svg("text", { x, y, "text-anchor": anchor, class: `${cls} halo` }, root);
    lines.forEach((line, i) => svg("tspan", { x, dy: i ? "1.2em" : first, text: line }, text));
  };
  level(px0 + 4, SY(1) + 4, "start", "orange", ["spam", "y = 1"], "1em");
  level(px1, SY(0) - 8, "end", "blue", ["not spam", "y = 0"], "-1.2em");

  const out = readout(figure);
  const btns = buttons(figure);

  const MAX_STEPS = 10000, eta = 0.1;
  let which = "overlapping";
  let data, dots, w, b, k, acc;

  function load() {
    data = datasets[which];
    while (dataG.firstChild) dataG.removeChild(dataG.firstChild);
    while (sigG.firstChild) sigG.removeChild(sigG.firstChild);
    // The emails the separable set drops stay on the plot, faint, so you can see which they were.
    for (const e of all) {
      if (data.includes(e)) continue;
      const ghost = marker(dataG, e);
      ghost.setAttribute("cx", DX(e.x[0]));
      ghost.setAttribute("cy", DY(e.x[1]));
      ghost.setAttribute("opacity", 0.3);
    }
    dots = data.map((e) => {
      const miss = svg("line", { class: "green thin", opacity: 0.75 }, sigG);
      const onCurve = marker(sigG, e);
      const inData = marker(dataG, e);
      inData.setAttribute("cx", DX(e.x[0]));
      inData.setAttribute("cy", DY(e.x[1]));
      return { miss, onCurve };
    });
    reset();
  }

  function reset() {
    w = [0, 0];
    b = 0;
    k = 0;
    acc = 0;
    draw();
  }

  // One full-batch gradient step: w ← w − η · mean((p − y) x), b ← b − η · mean(p − y).
  function step() {
    let g0 = 0, g1 = 0, gb = 0;
    for (const e of data) {
      const r = sigmoid(w[0] * e.x[0] + w[1] * e.x[1] + b) - e.y;
      g0 += r * e.x[0]; g1 += r * e.x[1]; gb += r;
    }
    const n = data.length;
    w = [w[0] - eta * g0 / n, w[1] - eta * g1 / n];
    b -= eta * gb / n;
    k += 1;
  }

  // The part of the line w · x + b = z inside the plotted square, or null.
  function segment(z) {
    const c = z - b, pts = [];
    if (Math.abs(w[1]) > 1e-9) for (const x of [lo, hi]) { const v = (c - w[0] * x) / w[1]; if (v >= lo && v <= hi) pts.push([x, v]); }
    if (Math.abs(w[0]) > 1e-9) for (const v of [lo, hi]) { const x = (c - w[1] * v) / w[0]; if (x >= lo && x <= hi) pts.push([x, v]); }
    let best = null, far = 1e-6;
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
        if (d > far) { far = d; best = [pts[i], pts[j]]; }
      }
    }
    return best;
  }

  function placeLine(line, z) {
    const s = segment(z);
    line.style.display = s ? "" : "none";
    if (!s) return s;
    line.setAttribute("x1", DX(s[0][0])); line.setAttribute("y1", DY(s[0][1]));
    line.setAttribute("x2", DX(s[1][0])); line.setAttribute("y2", DY(s[1][1]));
    return s;
  }

  function draw() {
    for (const t of tiles) {
      const p = sigmoid(w[0] * t.cx + w[1] * t.cy + b);
      const cls = p >= 0.5 ? "orange" : "blue";
      if (cls !== t.cls) { t.rect.setAttribute("class", cls); t.cls = cls; }
      t.rect.setAttribute("fill-opacity", (0.4 * Math.abs(2 * p - 1)).toFixed(3));
    }

    const s = placeLine(boundary, 0);
    placeLine(band[0], LN9);
    placeLine(band[1], -LN9);
    const len = Math.hypot(w[0], w[1]);
    if (s && len > 1e-9) {
      // w drawn from the middle of the visible boundary, pointing to the spam side.
      const mx = DX((s[0][0] + s[1][0]) / 2), my = DY((s[0][1] + s[1][1]) / 2);
      const ux = w[0] / len, uy = -w[1] / len;
      wArrow.update(mx, my, mx + 44 * ux, my + 44 * uy);
      wLabel.setAttribute("x", mx + 58 * ux - 4);
      wLabel.setAttribute("y", my + 58 * uy + 4);
      wArrow.group.style.display = "";
      wLabel.style.display = "";
    } else {
      wArrow.group.style.display = "none";
      wLabel.style.display = "none";
    }

    let loss = 0, right = 0;
    data.forEach((e, i) => {
      const z = w[0] * e.x[0] + w[1] * e.x[1] + b;
      const p = sigmoid(z);
      // −log of the probability given to the true label, computed stably from z.
      const m = e.y ? z : -z;
      loss += m > 0 ? Math.log1p(Math.exp(-m)) : -m + Math.log1p(Math.exp(m));
      if ((p >= 0.5) === (e.y === 1)) right += 1;
      const { miss, onCurve } = dots[i];
      onCurve.setAttribute("cx", ZX(z));
      onCurve.setAttribute("cy", SY(p));
      miss.setAttribute("x1", ZX(z)); miss.setAttribute("y1", SY(p));
      miss.setAttribute("x2", ZX(z)); miss.setAttribute("y2", SY(e.y));
    });
    loss /= data.length;

    // The number to watch: the loss, or on separable data the length of w, which never settles.
    const bold = (on, text) => (on ? `<b>${text}</b>` : text);
    out.innerHTML =
      `step ${k}   loss = ${bold(which === "overlapping", fmt(loss, 4))}\n` +
      `<span class="purple">w = (${num(w[0])}, ${num(w[1])})</span>   b = ${num(b)}\n` +
      `length of w = ${bold(which === "separable", num(len))}   right: ${right} of ${data.length}`;
  }

  // Steps per second grow with the step count, so the first few steps are slow enough to
  // follow and the long crawl toward 10,000 takes a few seconds. Training stops there and the
  // final state stays on screen.
  const player = loop(figure, (dt) => {
    if (!dt) return;
    if (k >= MAX_STEPS) { stop(); return; }
    acc += dt * (4 + 0.8 * k);
    let moved = false;
    while (acc >= 1 && k < MAX_STEPS) { acc -= 1; step(); moved = true; }
    if (moved) draw();
  });

  const toggle = button(btns, player.playing ? "Pause" : "Play", () => {
    if (player.playing) stop(); else play();
  });
  const stop = () => { player.pause(); toggle.textContent = "Play"; };
  // Play after the last step starts training over.
  const play = () => { if (k >= MAX_STEPS) reset(); player.play(); toggle.textContent = "Pause"; };
  button(btns, "+1000 steps", () => { stop(); for (let i = 0; i < 1000; i++) step(); draw(); });
  button(btns, "Restart", () => { reset(); play(); });
  const swap = button(btns, "Separable data", () => {
    which = which === "separable" ? "overlapping" : "separable";
    swap.textContent = which === "separable" ? "All 22 emails" : "Separable data";
    load();
    if (!reducedMotion) play();
  });

  load();
})();

// Step-through: the sigmoid turns a score into a probability.
(function () {
  const X = (z) => 330 + z * 44, Y = (p) => 262 - p * 200;
  const sig = (z) => 1 / (1 + Math.exp(-z));
  Learn.demo(document.getElementById("demo-sigmoid"), {
    height: 320,
    label: "The S-shaped sigmoid curve, with the scores of emails A and B on the horizontal axis and their probabilities read off the vertical axis",
    steps: [
      { s: { cur: 0, a: 0, b: 0, mid: 0, tails: 0 }, cap: "Email A has 4 links and 2 exclamation marks, so its score is z = 2 + 2 − 5 = −1. Email B scores z = 3. A score can be any number, so it is not a probability yet." },
      { s: { cur: 1 }, cap: "This S-shaped curve is the sigmoid. It takes any score (across) and returns a number between 0 and 1 (up)." },
      { s: { a: 1 }, cap: "Lift email A from z = −1 up to the curve, then read across: p = 0.27. The model gives A a 27% chance of being spam." },
      { s: { b: 1 }, cap: "Do the same for email B at z = 3. The sigmoid gives p = 0.95. B is very likely spam." },
      { s: { mid: 1 }, cap: "A score of exactly 0 gives p = 0.5. Here the model can't decide either way." },
      { s: { tails: 1 }, cap: "Far out on both sides the curve flattens. At z = −5, p is about 0.007. At z = 5 it is about 0.993. The curve gets close to 0 and 1 but never reaches them." },
    ],
    draw(ctx, s, c, d) {
      d.line(X(-6), Y(1), X(6), Y(1), c.line);
      d.line(X(-6), Y(0.5), X(6), Y(0.5), c.line);
      d.line(X(-6), Y(0), X(6), Y(0), c.muted, 1.5);
      d.line(X(-6), Y(1) - 14, X(-6), Y(0), c.muted, 1.5);
      // The ticks a marker sits on turn bold in that marker's color.
      const tick = (str, x, y, a, color) => d.text(str, x, y, { c: color || c.muted, s: color ? 13 : 12, w: color ? 700 : 500, a });
      for (let z = -6; z <= 6; z += 2) tick(d.fmt(z, 0), X(z), Y(0) + 16, "center", z === 0 && s.mid > 0.5 ? c.ink : null);
      for (const p of [0, 0.5, 1]) tick(String(p), X(-6) - 8, Y(p), "right", p === 0.5 && s.mid > 0.5 ? c.ink : null);
      tick("−1", X(-1), Y(0) + 16, "center", c.blue);
      tick("3", X(3), Y(0) + 16, "center", c.orange);
      d.text("score z", X(6), Y(0) + 36, { c: c.muted, s: 13, a: "right" });
      d.text("probability p", X(-6) - 28, Y(1) - 28, { c: c.muted, s: 13 });
      if (s.cur > 0.01) {
        ctx.globalAlpha = s.cur;
        ctx.strokeStyle = c.ink; ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i <= 120; i++) { const z = -6 + i * 0.1; if (i) ctx.lineTo(X(z), Y(sig(z))); else ctx.moveTo(X(z), Y(sig(z))); }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      // A marker for one score: it starts on the z axis and `lift` raises it to the curve.
      // The dashed lines lead up from the score and across to the probability.
      const mark = (z, lift, color, ring) => {
        const x = X(z), y = Y(sig(z) * lift);
        if (lift > 0.01) {
          ctx.globalAlpha = lift * (1 - 0.55 * s.mid);
          d.line(x, Y(0), x, y, color, 1.5, [4, 4]);
          d.line(X(-6), y, x, y, color, 1.5, [4, 4]);
          ctx.globalAlpha = 1;
        }
        if (ring) { d.dot(x, y, 7, color); d.dot(x, y, 4, c.bg); } else d.dot(x, y, 7, color);
        return [x, y];
      };
      const [ax, ay] = mark(-1, s.a, c.blue, true);
      const [bx, by] = mark(3, s.b, c.orange, false);
      // Each letter rides with its marker. Each probability sits where the dashed line meets
      // the p axis, which is where you read it off.
      d.text("A", ax - 12, ay - 13, { c: c.blue, s: 15, w: 700, a: "right" });
      d.text("B", bx + 13, by - 13 + 30 * s.b, { c: c.orange, s: 15, w: 700 });
      ctx.globalAlpha = s.a;
      d.text("p = 0.27", X(-6) + 9, ay - 11, { c: c.blue, w: 700 });
      ctx.globalAlpha = s.b;
      d.text("p = 0.95", X(-6) + 9, by + 13, { c: c.orange, w: 700 });
      if (s.mid > 0.01) {
        ctx.globalAlpha = s.mid;
        d.line(X(0), Y(0), X(0), Y(0.5), c.ink, 1.5, [4, 4]);
        d.line(X(-6), Y(0.5), X(0), Y(0.5), c.ink, 1.5, [4, 4]);
        d.dot(X(0), Y(0.5), 6, c.ink);
        d.text("p = 0.5", X(-6) + 9, Y(0.5) - 11, { c: c.ink, w: 700 });
      }
      if (s.tails > 0.01) {
        ctx.globalAlpha = s.tails;
        tick("−5", X(-5), Y(0) + 16, "center", c.ink);
        tick("5", X(5), Y(0) + 16, "center", c.ink);
        d.dot(X(-5), Y(sig(-5)), 6, c.ink);
        d.dot(X(5), Y(sig(5)), 6, c.ink);
        d.text("p = 0.007", X(-5) - 4, Y(0) - 24, { c: c.ink, w: 700 });
        d.text("p = 0.993", X(5), Y(1) - 18, { c: c.ink, w: 700, a: "center" });
      }
    },
  });
})();

// Step-through: the decision boundary, the direction of w, and what the length of w does.
(function () {
  const X = (x) => 72 + x * 33, Y = (y) => 330 - y * 33;
  const normal = [[0, 0], [1, 0], [0, 2], [2, 1], [1, 3], [3, 0], [2, 4], [4, 2], [3, 3], [5, 1], [6, 3]];
  const spam = [[5, 6], [7, 3], [6, 5], [8, 7], [4, 7], [9, 4], [6, 8], [7, 6], [3, 6], [8, 2], [3, 2]];
  const sig = (z) => 1 / (1 + Math.exp(-z));
  const LEN = Math.hypot(0.5, 1), Z9 = Math.log(9); // score where p = 0.9 (about 2.2)
  // On the canvas the boundary runs down to the right along (TX, TY). (NX, NY) is the
  // direction of w, at a right angle to it.
  const TILT = Math.atan(0.5), TX = Math.cos(TILT), TY = Math.sin(TILT), NX = TY, NY = -TX;
  Learn.demo(document.getElementById("demo-boundary"), {
    height: 360,
    label: "Emails plotted by links and exclamation marks, split by a straight decision boundary with the weight vector crossing it",
    steps: [
      { s: { ln: 0, sh: 0, wv: 0, band: 0, sc: 1 }, cap: "Each mark is one email, placed by its links (across) and exclamation marks (up). Orange dots are spam. Blue rings are normal email. A and B are the two emails from the text." },
      { s: { ln: 1 }, cap: "With w = (0.5, 1) and b = −5, the score is zero on the line 0.5 x₁ + x₂ = 5. It runs from (0, 5) to (10, 0). This line is the decision boundary." },
      { s: { sh: 1 }, cap: "Above the line the score is positive, so the model says spam. Below it the score is negative, so the model says not spam. B is above. A is below. The shading is stronger where the model is surer." },
      { s: { wv: 1 }, cap: "The arrow is w = (0.5, 1). It crosses the boundary at a right angle and points to the spam side. Moving along w raises the score fastest." },
      { s: { band: 1 }, cap: "The dashed lines mark p = 0.1 and p = 0.9, where the score is −2.2 and 2.2. They sit 2.2 ÷ 1.12 = 1.97 units from the boundary. Between them the model is unsure." },
      { s: { sc: 2 }, cap: "Double w and b. The boundary stays put, because the same points score zero. The dashed lines move in to 0.98 units, and A's p drops from 0.27 to 0.12. The model is now surer about every email." },
    ],
    draw(ctx, s, c, d) {
      // A theme color with some see-through, for the shading. The canvas hands any solid
      // color back as #rrggbb.
      const tint = (color, alpha) => {
        ctx.fillStyle = color;
        const hex = ctx.fillStyle;
        return `rgba(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)}, ${alpha})`;
      };
      for (let g = 0; g <= 10; g++) d.line(X(g), Y(0), X(g), Y(9), c.line);
      for (let g = 0; g <= 9; g++) d.line(X(0), Y(g), X(10), Y(g), c.line);
      d.line(X(0), Y(0), X(10), Y(0), c.muted, 1.5);
      d.line(X(0), Y(0), X(0), Y(9), c.muted, 1.5);
      // The boundary's two ends, (0, 5) and (10, 0), turn bold once the line is drawn.
      const end = s.ln > 0.5;
      d.text("0", X(0), Y(0) + 15, { c: c.muted, s: 12, a: "center" });
      d.text("5", X(5), Y(0) + 15, { c: c.muted, s: 12, a: "center" });
      d.text("10", X(10), Y(0) + 15, { c: end ? c.ink : c.muted, s: end ? 13 : 12, w: end ? 700 : 500, a: "center" });
      d.text("5", X(0) - 9, Y(5), { c: end ? c.ink : c.muted, s: end ? 13 : 12, w: end ? 700 : 500, a: "right" });
      d.text("links x₁", X(7.5), Y(0) + 15, { c: c.muted, s: 12, a: "center" });
      d.text("exclamation marks x₂", X(0) + 4, Y(9) - 13, { c: c.muted, s: 12 });

      ctx.save();
      ctx.beginPath(); ctx.rect(X(0), Y(9), X(10) - X(0), Y(0) - Y(9)); ctx.clip();
      if (s.sh > 0.01) {
        // Shading for p, as in the widget below: pale near the boundary, where p is close to
        // 0.5, and stronger where the model is surer. A longer w makes it change faster.
        const far = 9 * 33, stops = 48;
        const fade = ctx.createLinearGradient(X(4) - far * NX, Y(3) - far * NY, X(4) + far * NX, Y(3) + far * NY);
        for (let i = 0; i <= stops; i++) {
          const units = 9 * (2 * i / stops - 1), p = sig(LEN * s.sc * units);
          fade.addColorStop(i / stops, tint(units < 0 ? c.blue : c.orange, 0.3 * Math.abs(2 * p - 1) * s.sh));
        }
        ctx.fillStyle = fade;
        ctx.fillRect(X(0), Y(9), X(10) - X(0), Y(0) - Y(9));
      }
      const off = Z9 / s.sc; // the dashed lines are 0.5 x₁ + x₂ = 5 ± off
      if (s.band > 0.01) {
        ctx.globalAlpha = s.band;
        d.line(X(0), Y(5 + off), X(10), Y(off), c.ink, 1.5, [6, 5]);
        d.line(X(0), Y(5 - off), X(10), Y(-off), c.ink, 1.5, [6, 5]);
      }
      if (s.ln > 0.01) {
        ctx.globalAlpha = s.ln;
        d.line(X(0), Y(5), X(10), Y(0), c.ink, 3);
      }
      ctx.restore();
      ctx.globalAlpha = 1;

      // Text that runs along the boundary's direction, centered on (x, y) in canvas units.
      const along = (str, x, y, o) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(TILT);
        d.text(str, 0, 0, { ...o, a: "center" });
        ctx.restore();
      };
      if (s.ln > 0.01) {
        ctx.globalAlpha = s.ln;
        along("boundary: z = 0", X(8.1) + 12 * NX, Y(0.95) + 12 * NY, { c: c.ink, s: 13, w: 700 });
      }
      if (s.band > 0.01) {
        ctx.globalAlpha = s.band;
        d.text("p = 0.9", X(0) - 9, Y(5 + off), { c: c.orange, s: 12, w: 700, a: "right" });
        d.text("p = 0.1", X(0) - 9, Y(5 - off), { c: c.blue, s: 12, w: 700, a: "right" });
        // The gap from the boundary to the p = 0.9 line, measured straight across.
        const gap = 33 * Z9 / (LEN * s.sc), x0 = X(1.3), y0 = Y(4.35), x1 = x0 + gap * NX, y1 = y0 + gap * NY;
        d.line(x0, y0, x1, y1, c.ink, 1.5);
        d.line(x0 - 5 * TX, y0 - 5 * TY, x0 + 5 * TX, y0 + 5 * TY, c.ink, 1.5);
        d.line(x1 - 5 * TX, y1 - 5 * TY, x1 + 5 * TX, y1 + 5 * TY, c.ink, 1.5);
        along(d.fmt(gap / 33, 2), (x0 + x1) / 2 - 27 * TX, (y0 + y1) / 2 - 27 * TY, { c: c.ink, s: 13, w: 700 });
      }
      ctx.globalAlpha = 1;

      ctx.lineWidth = 2; ctx.strokeStyle = c.blue;
      for (const [x, y] of normal) { ctx.beginPath(); ctx.arc(X(x), Y(y), 5, 0, 7); ctx.stroke(); }
      for (const [x, y] of spam) d.dot(X(x), Y(y), 5.5, c.orange);
      d.text("A", X(4) - 9, Y(2) + 14, { c: c.blue, s: 15, w: 700, a: "right" });
      d.text("B", X(6) + 10, Y(5) + 12, { c: c.orange, s: 15, w: 700 });
      if (s.wv > 0.01) {
        ctx.globalAlpha = s.wv;
        // The small square marks the right angle between w and the boundary.
        const m = 9, x0 = X(4), y0 = Y(3);
        ctx.strokeStyle = c.ink; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x0 + m * TX, y0 + m * TY); ctx.lineTo(x0 + m * (TX + NX), y0 + m * (TY + NY)); ctx.lineTo(x0 + m * NX, y0 + m * NY); ctx.stroke();
        d.arrow(x0, y0, X(4 + 0.5 * s.sc), Y(3 + s.sc), c.purple, 3.5);
        d.text("w", X(4 + 0.5 * s.sc) + 9, Y(3 + s.sc) - 3, { c: c.purple, s: 15, w: 700 });
      }
      if (s.sh > 0.01) {
        ctx.globalAlpha = s.sh;
        d.text("spam side", X(10) - 6, Y(8.45), { c: c.orange, s: 13, w: 700, a: "right" });
        d.text("not-spam side", X(0.35), Y(0.5), { c: c.blue, s: 13, w: 700 });
      }

      // The numbers behind the picture. The panel grows as the steps add to it.
      const px = 424, left = px + 14;
      ctx.globalAlpha = 1;
      d.panel(c, px, 40, 206, 44 + 56 * s.ln + 56 * s.sh + 30 * s.wv);
      d.dot(left + 5, 62, 5.5, c.orange);
      d.text("spam", left + 17, 62, { c: c.orange, s: 13, w: 700 });
      ctx.lineWidth = 2; ctx.strokeStyle = c.blue;
      ctx.beginPath(); ctx.arc(left + 79, 62, 5, 0, 7); ctx.stroke();
      d.text("not spam", left + 91, 62, { c: c.blue, s: 13, w: 700 });
      if (s.ln > 0.01) {
        ctx.globalAlpha = s.ln;
        d.text(`w = (${d.fmt(0.5 * s.sc, 2)}, ${d.fmt(s.sc, 2)})`, left, 96, { c: c.purple, w: 700 });
        d.text(`b = ${d.fmt(-5 * s.sc, 1)}`, left, 120, { c: c.ink, w: 700 });
      }
      if (s.sh > 0.01) {
        ctx.globalAlpha = s.sh;
        const row = (name, color, z, y) => {
          const p = sig(z);
          d.parts([[name, color], [`  z = ${d.fmt(z, 1)}  p = ${d.fmt(p, p > 0.995 ? 3 : 2)}`, c.ink]], left, y, { s: 13, w: 700 });
        };
        row("A", c.blue, -1 * s.sc, 152);
        row("B", c.orange, 3 * s.sc, 176);
      }
      if (s.wv > 0.01) {
        ctx.globalAlpha = s.wv;
        d.text(`length of w = ${d.fmt(LEN * s.sc, 2)}`, left, 208, { c: c.ink, s: 13 });
      }
    },
  });
})();

// Step-through: log loss against the probability the model gave to the true label.
(function () {
  const X = (q) => 64 + q * 540, Y = (L) => 276 - L * 48;
  Learn.demo(document.getElementById("demo-logloss"), {
    height: 330,
    label: "The log loss curve: zero when the true label gets probability 1, rising without limit as that probability falls toward 0",
    steps: [
      { s: { eb: 0, ea: 0, ec: 0, low: 0 }, cap: "Across: the probability the model gave to what really happened. Up: the loss, minus the log of that probability. The loss is 0 at probability 1 and climbs as the probability falls." },
      { s: { eb: 1 }, cap: "Email B is spam and the model said p = 0.95. The true label got 0.95, so the loss is −log 0.95 = 0.05. Right and confident costs almost nothing." },
      { s: { ea: 1 }, cap: "Email A is normal and the model said p = 0.27 for spam. That leaves 0.73 on the true label. The loss is −log 0.73 = 0.31." },
      { s: { ec: 1 }, cap: "The spam email at (3, 2) got p = 0.182. The model is wrong and fairly sure of itself. The loss is 1.70, more than A and B put together." },
      { s: { low: 1 }, cap: "Push the probability on the truth down to 0.1 and the loss is 2.30. At 0.01 it is 4.61. Each drop by a factor of 10 adds another 2.30. There is no ceiling." },
    ],
    draw(ctx, s, c, d) {
      for (let L = 1; L <= 5; L++) d.line(X(0), Y(L), X(1), Y(L), c.line);
      d.line(X(0), Y(0), X(1), Y(0), c.muted, 1.5);
      d.line(X(0), Y(5) - 10, X(0), Y(0), c.muted, 1.5);
      for (const q of [0, 0.5, 1]) d.text(String(q), X(q), Y(0) + 16, { c: c.muted, s: 12, a: "center" });
      for (let L = 1; L <= 5; L++) d.text(String(L), X(0) - 9, Y(L), { c: c.muted, s: 12, a: "right" });
      d.text("loss", X(0) - 9, Y(5) - 20, { c: c.muted, s: 13, a: "right" });
      // What the two ends of the axis mean, with the axis name between them.
      d.text("sure and wrong", X(0), Y(0) + 38, { c: c.ink, s: 12, w: 700 });
      d.text("probability on the true label", X(0.5), Y(0) + 38, { c: c.muted, s: 13, a: "center" });
      d.text("sure and right", X(1), Y(0) + 38, { c: c.ink, s: 12, w: 700, a: "right" });
      ctx.strokeStyle = c.green; ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i <= 200; i++) {
        const L = 5.3 * (1 - i / 200), x = X(Math.exp(-L));
        if (i) ctx.lineTo(x, Y(L)); else ctx.moveTo(x, Y(L));
      }
      ctx.stroke();

      // One email on the curve: its probability on the axis, a dashed line up to its dot, and
      // its loss beside the dot. `place` says where the label sits so the three don't collide.
      const email = (alpha, name, q, color, ring, place) => {
        if (alpha < 0.01) return;
        const L = -Math.log(q), x = X(q), y = Y(L);
        ctx.globalAlpha = alpha;
        d.line(x, Y(0), x, y, color, 1.5, [4, 4]);
        // B's tick shifts left a little so it clears the "1" at the end of the axis.
        d.text(String(q), place === "end" ? x - 7 : x, Y(0) + 16, { c: color, s: 13, w: 700, a: "center" });
        if (ring) { d.dot(x, y, 7, color); d.dot(x, y, 4, c.bg); } else d.dot(x, y, 7, color);
        const [lx, ly, a] = place === "right" ? [x + 14, y, "left"] : place === "end" ? [X(1) + 24, y - 22, "right"] : [x, y - 22, "center"];
        d.parts([[`${name} `, color], [`loss ${L.toFixed(2)}`, c.ink]], lx, ly, { w: 700, a });
        ctx.globalAlpha = 1;
      };
      email(s.eb, "B", 0.95, c.orange, false, "end");
      email(s.ea, "A", 0.73, c.blue, true, "above");
      email(s.ec, "spam at (3, 2)", 0.182, c.orange, false, "right");
      if (s.low > 0.01) {
        ctx.globalAlpha = s.low;
        for (const q of [0.1, 0.01]) {
          const L = -Math.log(q);
          d.dot(X(q), Y(L), 6, c.ink);
          d.text(`at ${q}, loss ${L.toFixed(2)}`, X(q) + 13, Y(L), { c: c.ink, w: 700 });
        }
        // The climb from one to the next.
        d.arrow(150, Y(Math.log(10)) - 14, 150, Y(Math.log(100)) + 14, c.ink, 2);
        d.text("+2.30", 160, (Y(Math.log(10)) + Y(Math.log(100))) / 2, { c: c.ink, w: 700 });
      }
    },
  });
})();

// Step-through: how hard log loss and squared error push on the score of a misjudged spam email.
(function () {
  const X = (z) => 400 + z * 42, Y = (p) => 186 - p * 136;
  const sig = (z) => 1 / (1 + Math.exp(-z));
  const PUSH = 150; // canvas units of arrow per unit of push
  Learn.demo(document.getElementById("demo-push"), {
    height: 300,
    label: "A spam email sliding left along the sigmoid, with arrows comparing how hard log loss and squared error push on its score",
    steps: [
      { s: { z: 0, bars: 0 }, cap: "A spam email (y = 1) sits on the sigmoid at score z = 0, so p = 0.5. The line up to y = 1 shows how far p is from the label: p − y = −0.5. Training should push the score to the right. The short line through the dot shows the curve's slope there." },
      { s: { bars: 1 }, cap: "The arrows show how hard each loss pushes on the score. Log loss pushes with p − y = −0.5. Squared error pushes with 2(p − y) × slope = 2 × (−0.5) × 0.25 = −0.25. A negative push moves the score up." },
      { s: { z: -2 }, cap: "Move the email to z = −2, so p = 0.12. The model is more wrong now. Log loss pushes harder: −0.88. Squared error pushes less: −0.18, because the curve is flatter here." },
      { s: { z: -6 }, cap: "At z = −6, p = 0.0025. The model is badly wrong. Log loss pushes with −0.9975. Squared error pushes with only −0.0049, about 200 times weaker." },
    ],
    draw(ctx, s, c, d) {
      // Two decimals, or four where two would round a tiny number to 0 or a near-miss to −1.
      const nf = (v) => d.fmt(v, Math.abs(v) < 0.01 || (Math.abs(v) > 0.99 && Math.abs(v) < 1) ? 4 : 2);
      d.line(X(-9), Y(1), X(5.2), Y(1), c.muted, 1, [5, 4]);
      d.line(X(-9), Y(0), X(5.2), Y(0), c.muted, 1.5);
      for (let z = -8; z <= 4; z += 2) d.text(d.fmt(z, 0), X(z), Y(0) + 16, { c: c.muted, s: 12, a: "center" });
      d.text("score z", X(5.2), Y(0) - 12, { c: c.muted, s: 13, a: "right" });
      d.text("label y = 1", X(5.2), Y(1) - 14, { c: c.muted, s: 13, a: "right" });
      ctx.strokeStyle = c.ink; ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i <= 142; i++) { const z = -9 + i * 0.1; if (i) ctx.lineTo(X(z), Y(sig(z))); else ctx.moveTo(X(z), Y(sig(z))); }
      ctx.stroke();

      const p = sig(s.z), slope = p * (1 - p);
      const push = p - 1, pushSq = 2 * push * slope;
      const x = X(s.z), y = Y(p);
      // How far p is from the label: the line from the dot up to y = 1, with the sum above it.
      d.line(x, y, x, Y(1), c.green, 2);
      d.text(`p − y = ${nf(p)} − 1 = ${nf(push)}`, x, Y(1) - 14, { c: c.green, s: 13, w: 700, a: "center" });
      // The slope: a piece of the line that touches the sigmoid at this score, cut off at p = 0.
      const back = Math.min(1.5, p / slope);
      d.line(X(s.z - back), Y(p - back * slope), X(s.z + 1.5), Y(p + 1.5 * slope), c.red, 2.5);
      d.dot(x, y, 7, c.orange);
      d.text("spam email", x - 14, y - 36, { c: c.orange, s: 13, w: 700, a: "right" });
      d.text(`slope ${slope < 0.01 ? d.fmt(slope, 4) : slope.toFixed(2)}`, x - 14, y - 18, { c: c.red, s: 13, w: 700, a: "right" });

      // Under the plot, the pushes on the score, starting below the dot and pointing the way
      // a step moves it.
      d.line(x, 220, x, 290, c.ink, 2);
      if (s.bars < 0.99) {
        ctx.globalAlpha = 1 - s.bars;
        d.text("push the score this way", x - 12, 255, { c: c.ink, s: 13, a: "right" });
        d.arrow(x, 255, x + 80, 255, c.ink, 3);
      }
      if (s.bars > 0.01) {
        ctx.globalAlpha = s.bars;
        const row = (name, color, value, at) => {
          d.text(name, x - 12, at, { c: color, s: 13, w: 700, a: "right" });
          d.arrow(x, at, x + PUSH * Math.abs(value), at, color, 5);
          d.text(nf(value), x + PUSH * Math.abs(value) + 9, at, { c: c.ink, w: 700 });
        };
        row("log loss", c.green, push, 240);
        row("squared error", c.red, pushSq, 270);
      }
    },
  });
})();
