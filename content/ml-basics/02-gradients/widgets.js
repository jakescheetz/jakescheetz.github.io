// Unit 02: a secant line closing in on the tangent of x², the chain rule on (2w − 3)², and the
// gradient of x² + 3y² on its contour map. Colors mean the same thing in every figure: blue is
// the derivative (the tangent and its slope, the gradient), orange is the second point and its
// secant on the curve and the point and its contour on the map, green is a step or a nudge.
(function () {
  const figure = document.getElementById("tangent");
  if (!figure) return;
  const { svg, stage, controls, slider, buttons, button, readout, loop, fmt } = Learn;

  // A stage narrower than the usual 720 is drawn larger, which a phone-sized panel needs.
  const width = 600, rows = 14, height = rows * Learn.ROW;
  const X = (x) => width / 2 + x * 80;      // x from -3.75 to 3.75
  const Y = (v) => height - 34 - v * 22;    // f from about -1.5 to 10.7
  const f = (x) => x * x;

  const root = stage(figure, { rows, width });
  root.setAttribute("aria-label", "The curve f(x) = x squared with a tangent line at x and a secant line through x and x + h");
  const clip = svg("clipPath", { id: "tangent-clip" }, svg("defs", {}, root));
  svg("rect", { x: 0, y: 0, width, height }, clip);
  svg("line", { x1: 0, y1: Y(0), x2: width, y2: Y(0), class: "muted thin" }, root);
  svg("line", { x1: X(0), y1: 0, x2: X(0), y2: height, class: "muted thin" }, root);
  // A tick at each whole number, so "x = −2" can be found on the picture.
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    svg("line", { x1: X(i), y1: Y(0), x2: X(i), y2: Y(0) + 5, class: "muted thin" }, root);
    svg("text", { x: X(i), y: Y(0) + 6, dy: "1em", "text-anchor": "middle", class: "muted", text: String(i).replace("-", "−") }, root);
  }
  svg("text", { x: width - 6, y: Y(0) - 8, "text-anchor": "end", class: "muted", text: "x" }, root);
  // Two heights as well: the picture is squashed, so a slope of 4 looks gentler than it is.
  for (const v of [5, 10]) {
    svg("line", { x1: X(0) - 5, y1: Y(v), x2: X(0), y2: Y(v), class: "muted thin" }, root);
    svg("text", { x: X(0) - 9, y: Y(v), dy: "0.35em", "text-anchor": "end", class: "muted", text: String(v) }, root);
  }

  const plot = svg("g", { "clip-path": "url(#tangent-clip)" }, root);
  const curve = [];
  for (let x = -3.8; x <= 3.8001; x += 0.05) curve.push(`${X(x).toFixed(1)},${Y(f(x)).toFixed(1)}`);
  svg("polyline", { points: curve.join(" "), class: "ink" }, plot);
  // The curve's name sits high inside the bowl, where neither line and no label ever goes.
  svg("text", { x: X(0) + 10, y: 6, dy: "1em", class: "ink", text: "f(x) = x²" }, plot);
  const run = svg("line", { class: "ink dashed thin" }, plot);
  const rise = svg("line", { class: "ink dashed thin" }, plot);
  const secant = svg("line", { class: "orange" }, plot);
  const tangent = svg("line", { class: "blue" }, plot);
  const runLabel = svg("text", { class: "ink halo", "text-anchor": "middle", text: "run h" }, plot);
  const riseLabel = svg("text", { class: "ink halo", text: "rise" }, plot);
  const q = svg("circle", { r: 4.5, class: "orange", fill: "currentColor" }, plot);
  const p = svg("circle", { r: 4.5, class: "blue", fill: "currentColor" }, plot);

  // Draw the straight line through (x0, y0) with the given slope across the whole stage.
  function lineThrough(node, x0, y0, slope) {
    node.setAttribute("x1", X(-5)); node.setAttribute("y1", Y(y0 + slope * (-5 - x0)));
    node.setAttribute("x2", X(5)); node.setAttribute("y2", Y(y0 + slope * (5 - x0)));
  }

  const out = readout(figure);
  const ctl = controls(figure);
  const btns = buttons(figure);

  let x = -2, h = 0.5; // the text's example: at x = −2 the slope is −4
  let phase = Math.asin(x / 2.5);
  const num = (v) => fmt(v).replace("-", "−");

  function draw() {
    const fx = f(x), fq = f(x + h);
    const sec = (fq - fx) / h, tan = 2 * x;
    lineThrough(secant, x, fx, sec);
    lineThrough(tangent, x, fx, tan);
    run.setAttribute("x1", X(x)); run.setAttribute("y1", Y(fx));
    run.setAttribute("x2", X(x + h)); run.setAttribute("y2", Y(fx));
    rise.setAttribute("x1", X(x + h)); rise.setAttribute("y1", Y(fx));
    rise.setAttribute("x2", X(x + h)); rise.setAttribute("y2", Y(fq));
    p.setAttribute("cx", X(x)); p.setAttribute("cy", Y(fx));
    q.setAttribute("cx", X(x + h)); q.setAttribute("cy", Y(fq));

    // Name the two dashed sides. "run h" goes on the side of the run away from the second
    // point, and each name hides when its side is too short to carry it.
    const em = parseFloat(root.style.fontSize) || 13;
    const wide = h * 80 > 1.4 * em;
    const below = fq >= fx; // under the run when the curve rises, and then it must clear the x axis
    runLabel.setAttribute("x", Math.max(X(x) + 1.6 * em, X(x + h / 2))); // centered, but never left of the point
    runLabel.setAttribute("y", Y(fx) + (below ? 1.15 : -0.45) * em);
    runLabel.style.display = wide && !(below && Y(fx) + 1.5 * em > Y(0)) ? "" : "none";
    riseLabel.setAttribute("x", X(x + h) + 0.5 * em);
    riseLabel.setAttribute("y", (Y(fx) + Y(fq)) / 2 + 0.35 * em);
    riseLabel.style.display = wide && Math.abs(Y(fq) - Y(fx)) > 1.1 * em ? "" : "none";

    const sign = Math.abs(tan) < 0.005 ? "zero: the bottom of the valley"
      : tan > 0 ? "positive: raise x and f goes up" : "negative: raise x and f goes down";
    // Lines stay under about 38 characters so they don't wrap on a phone.
    out.innerHTML =
      `<span class="blue">tangent slope = 2x = <b>${num(tan)}</b></span>\n` +
      `<span class="orange">secant slope = rise ÷ run = ${num(sec)}</span>\n` +
      sign;
  }

  const xControl = slider(ctl, { label: "point x", min: -3, max: 3, step: 0.01, value: x, format: num }, (v) => {
    x = v;
    phase = Math.asin(Math.max(-1, Math.min(1, x / 2.5)));
    draw();
  });
  slider(ctl, { label: "gap h", min: 0.01, max: 1.5, step: 0.01, value: h, format: (v) => v.toFixed(2) }, (v) => {
    h = v;
    draw();
  });

  const player = loop(figure, (dt) => {
    if (dt) {
      phase += 0.5 * dt;
      x = 2.5 * Math.sin(phase);
      xControl.show(x.toFixed(2));
    }
    draw();
  });
  const toggle = button(btns, player.playing ? "Pause" : "Play", () => {
    if (player.playing) player.pause(); else player.play();
    toggle.textContent = player.playing ? "Pause" : "Play";
  });
  ctl.addEventListener("input", () => {
    player.pause();
    toggle.textContent = "Play";
  });
})();

(function () {
  const figure = document.getElementById("gradient");
  if (!figure) return;
  const { svg, stage, controls, slider, buttons, button, readout, arrow, loop, fmt } = Learn;

  // A stage narrower than the usual 720, so the map fills it and is drawn larger on a phone.
  const width = 600, rows = 18, height = rows * Learn.ROW;
  const S = 64; // SVG units per unit of x or y
  const ox = width / 2, oy = height / 2;
  const X = (x) => ox + x * S;
  const Y = (y) => oy - y * S;
  const f = (x, y) => x * x + 3 * y * y;
  const grad = (x, y) => [2 * x, 6 * y];
  const ARROW_SCALE = 0.2; // the gradient arrow is drawn at a fifth of its length
  // Keep the point where the gradient arrow and its label stay inside the stage.
  const LIMIT_X = 2.8, LIMIT_Y = 1.05;

  const root = stage(figure, { rows, width });
  root.setAttribute("aria-label", "Contour lines of f(x, y) = x squared plus 3 y squared, with the gradient arrow at a point, a step arrow, and the gradient's shadow on the step");
  svg("line", { x1: 0, y1: oy, x2: width, y2: oy, class: "muted faint thin" }, root);
  svg("line", { x1: ox, y1: 0, x2: ox, y2: height, class: "muted faint thin" }, root);
  svg("text", { x: width - 6, y: oy - 8, "text-anchor": "end", class: "muted", text: "x" }, root);
  svg("text", { x: ox + 8, y: 2, dy: "1em", class: "muted", text: "y" }, root);
  for (const c of [1, 2, 4, 7, 11, 16]) {
    svg("ellipse", { cx: ox, cy: oy, rx: Math.sqrt(c) * S, ry: Math.sqrt(c / 3) * S, class: "muted thin", fill: "none", stroke: "currentColor" }, root);
  }
  svg("circle", { cx: ox, cy: oy, r: 3, class: "muted", fill: "currentColor" }, root);
  svg("text", { x: ox, y: oy + 4, dy: "1em", "text-anchor": "middle", class: "muted halo", text: "bottom" }, root);
  const contour = svg("ellipse", { cx: ox, cy: oy, class: "orange", fill: "none", stroke: "currentColor", "stroke-width": 2 }, root);
  // The gradient's shadow on s, drawn the way unit 1 draws b's shadow on a.
  const shadow = svg("line", { class: "blue", style: "stroke-width: 9px; opacity: 0.7" }, root);
  const drop = svg("line", { class: "ink dashed thin" }, root);
  const corner = svg("polyline", { class: "ink thin" }, root); // right-angle mark where the shadow ends
  const gradArrow = arrow(root, "blue");
  const step = arrow(root, "green"); // drawn after the gradient so it stays visible when they line up
  const gradLabel = svg("text", { class: "blue halo", text: "∇f" }, root);
  const stepLabel = svg("text", { class: "green halo", text: "s" }, root);
  const dot = svg("circle", { r: 5.5, class: "orange", fill: "currentColor" }, root);
  // A larger invisible target so the point is easy to grab, also focusable for arrow keys.
  const handle = svg("circle", { r: 18, fill: "transparent", tabindex: 0, "aria-label": "Point; drag it or use the arrow keys" }, root);
  handle.style.cursor = "grab";
  handle.style.touchAction = "none";

  const out = readout(figure);
  const ctl = controls(figure);
  const btns = buttons(figure);

  // The point, and the direction of the step s in degrees. s starts along (1, 1), which points
  // straight away from the bottom, so the gradient's lean toward y shows next to it.
  let px = 1, py = 1, angle = 45;
  const num = (v) => String(Number(fmt(v))).replace("-", "−"); // 4, not 4.00

  function draw() {
    const [gx, gy] = grad(px, py);
    const value = f(px, py);
    const g = Math.hypot(gx, gy);
    const rad = angle * Math.PI / 180;
    const s = [Math.cos(rad), Math.sin(rad)];
    const rate = gx * s[0] + gy * s[1];

    contour.setAttribute("rx", Math.sqrt(value) * S);
    contour.setAttribute("ry", Math.sqrt(value / 3) * S);
    step.update(X(px), Y(py), X(px + s[0]), Y(py + s[1]));
    // Label s beside the middle of its shaft, on the side away from ∇f, so the two never overlap.
    const em = parseFloat(root.style.fontSize) || 13;
    const side = -s[1] * gx + s[0] * gy > 0 ? -1 : 1;
    const off = (8 + 0.6 * em) / S;
    stepLabel.setAttribute("x", X(px + 0.6 * s[0] - side * off * s[1]) - 0.3 * em);
    stepLabel.setAttribute("y", Y(py + 0.6 * s[1] + side * off * s[0]) + 0.35 * em);
    const tip = [px + ARROW_SCALE * gx, py + ARROW_SCALE * gy];
    gradArrow.update(X(px), Y(py), X(tip[0]), Y(tip[1]));
    const away = g ? [gx / g, gy / g] : [0, 0];
    gradLabel.setAttribute("x", X(tip[0] + off * away[0]) - 0.6 * em);
    gradLabel.setAttribute("y", Y(tip[1] + off * away[1]) + 0.35 * em);
    gradLabel.style.display = g < 0.5 ? "none" : "";

    // The shadow: drop a line from the gradient's tip straight onto the line through s.
    const along = ARROW_SCALE * rate; // signed length of the drawn shadow
    const foot = [px + along * s[0], py + along * s[1]];
    shadow.setAttribute("x1", X(px)); shadow.setAttribute("y1", Y(py));
    shadow.setAttribute("x2", X(foot[0])); shadow.setAttribute("y2", Y(foot[1]));
    drop.setAttribute("x1", X(tip[0])); drop.setAttribute("y1", Y(tip[1]));
    drop.setAttribute("x2", X(foot[0])); drop.setAttribute("y2", Y(foot[1]));
    const gap = Math.hypot(tip[0] - foot[0], tip[1] - foot[1]) * S;
    const toTip = gap > 1 ? [(tip[0] - foot[0]) * S / gap, -(tip[1] - foot[1]) * S / gap] : [0, 0];
    const back = along >= 0 ? -1 : 1, fx = X(foot[0]), fy = Y(foot[1]), m = 8;
    const ux = back * s[0] * m, uy = -back * s[1] * m;
    corner.setAttribute("points", `${fx + ux},${fy + uy} ${fx + ux + toTip[0] * m},${fy + uy + toTip[1] * m} ${fx + toTip[0] * m},${fy + toTip[1] * m}`);
    corner.style.display = gap > 14 && Math.abs(along) * S > 14 ? "" : "none";

    for (const node of [dot, handle]) {
      node.setAttribute("cx", X(px));
      node.setAttribute("cy", Y(py));
    }

    let last;
    if (g < 1e-9) {
      last = `the bowl is flat in every direction`;
    } else {
      const between = Math.acos(Math.max(-1, Math.min(1, rate / g))) * 180 / Math.PI;
      const where = between < 0.05 ? ", steepest way up" : between > 179.95 ? ", steepest way down"
        : Math.abs(between - 90) < 0.05 ? ", along the contour" : "";
      const does = Math.abs(rate) < 0.005 ? "stays level" : rate > 0 ? "climbs" : "falls";
      last = `<span class="green">s</span> is ${fmt(between, 0)}° from ∇f${where}\n` +
        `∇f · s = <b>${fmt(rate).replace("-", "−")}</b>, so f ${does} along s`;
    }
    // Lines stay under about 40 characters so they don't wrap on a phone.
    out.innerHTML =
      `<span class="orange">point (${num(px)}, ${num(py)})   height f = ${num(value)}</span>\n` +
      `<span class="blue">∇f = (${num(gx)}, ${num(gy)})   length ${num(g)}</span>\n` +
      last;
  }

  // Turning s by hand snaps to ∇f, to its opposite and to the contour when within 2°, so the
  // three exact cases from the text are easy to land on.
  function snapped(v) {
    const [gx, gy] = grad(px, py);
    if (!gx && !gy) return v;
    const uphill = Math.atan2(gy, gx) * 180 / Math.PI;
    for (const turn of [0, 90, 180, 270]) {
      const target = ((uphill + turn) % 360 + 360) % 360;
      if (Math.abs(((v - target + 540) % 360) - 180) < 2) return target;
    }
    return v;
  }
  // step "any": the button below can point s exactly along ∇f, not at a rounded angle.
  const angleControl = slider(ctl, { label: "direction of s", min: 0, max: 360, step: "any", value: angle, format: (v) => `${Math.round(v) % 360}°` }, (v) => {
    angle = snapped(v);
    draw();
  });

  // Play turns s all the way around, so the shadow grows, vanishes and flips.
  const player = loop(figure, (dt) => {
    if (dt) {
      angle = (angle + 24 * dt) % 360;
      angleControl.show(angle);
    }
    draw();
  });
  player.pause(); // start still, at (1, 1), so the readout matches the text
  const toggle = button(btns, "Play", () => {
    if (player.playing) player.pause(); else player.play();
    toggle.textContent = player.playing ? "Pause" : "Play";
  });
  function stop() {
    player.pause();
    toggle.textContent = "Play";
  }
  button(btns, "Point s along ∇f", () => {
    const [gx, gy] = grad(px, py);
    if (gx === 0 && gy === 0) return;
    stop();
    angleControl.set(((Math.atan2(gy, gx) * 180 / Math.PI) + 360) % 360);
  });

  function moveTo(x, y) {
    px = Math.max(-LIMIT_X, Math.min(LIMIT_X, x));
    py = Math.max(-LIMIT_Y, Math.min(LIMIT_Y, y));
    // A click or drag that lands next to the bottom means the bottom, where the gradient is 0.
    if (Math.hypot(px, py) < 0.06) px = py = 0;
    draw();
  }
  function toData(event) {
    const pt = root.createSVGPoint();
    pt.x = event.clientX; pt.y = event.clientY;
    const local = pt.matrixTransform(root.getScreenCTM().inverse());
    return [(local.x - ox) / S, (oy - local.y) / S];
  }

  let dragging = false;
  handle.addEventListener("pointerdown", (event) => {
    dragging = true;
    handle.setPointerCapture(event.pointerId);
    handle.style.cursor = "grabbing";
    event.preventDefault();
  });
  handle.addEventListener("pointermove", (event) => {
    if (dragging) moveTo(...toData(event));
  });
  const release = () => {
    dragging = false;
    handle.style.cursor = "grab";
  };
  handle.addEventListener("pointerup", release);
  handle.addEventListener("pointercancel", release);
  // Clicking anywhere else on the map moves the point there.
  root.addEventListener("click", (event) => {
    if (event.target === handle) return;
    moveTo(...toData(event));
  });
  handle.addEventListener("keydown", (event) => {
    const moves = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    moveTo(px + move[0], py + move[1]);
  });
  ctl.addEventListener("input", stop);
})();

// Step-through: a secant line on x² turning into the tangent as the gap h shrinks.
(function () {
  const X = (x) => 56 + x * 94, Y = (y) => 320 - y * 10; // room on the right for "rise = 16"
  const gaps = [2, 1, 0.5, 0.1, 0.01];
  Learn.demo(document.getElementById("demo-secant"), {
    height: 350,
    label: "A secant line on the curve x squared turning into the tangent line at x = 3 as the gap shrinks",
    steps: [
      { s: { lh: Math.log10(2), tan: 0 }, cap: "The curve is f(x) = x². The blue point sits at x = 3. The orange point sits a gap h = 2 to the right. The line through both is a secant. Its slope is rise ÷ run = 16 ÷ 2 = 8." },
      { s: { lh: 0 }, cap: "Shrink the gap to h = 1. The secant swings down and its slope drops to 7. The faint line shows where it was." },
      { s: { lh: Math.log10(0.5) }, cap: "Shrink it to h = 0.5. The slope is now 6.5." },
      { s: { lh: -1 }, cap: "At h = 0.1 the slope is 6.1. Each swing is smaller than the last. The slope is closing in on one number." },
      { s: { lh: -2, tan: 1 }, cap: "At h = 0.01 the two points nearly touch and the slope is 6.01. The secant now lies on the tangent (dashed blue), the line that just touches the curve at x = 3. The tangent's slope, 6, is the derivative of x² at x = 3." },
    ],
    draw(ctx, s, c, d) {
      const h = Math.pow(10, s.lh), m = 6 + h;
      const qx = 3 + h, qy = qx * qx;
      d.line(X(0), Y(0), X(5.6), Y(0), c.muted, 1.5);
      d.line(X(0), Y(0), X(0), Y(30), c.muted, 1.5);
      for (let i = 1; i <= 5; i++) { d.line(X(i), Y(0), X(i), Y(0) + 5, c.muted); d.text(String(i), X(i), Y(0) + 16, { c: c.muted, s: 12, a: "center" }); }
      for (let j = 10; j <= 30; j += 10) { d.line(X(0) - 5, Y(j), X(0), Y(j), c.muted); d.text(String(j), X(0) - 9, Y(j), { c: c.muted, s: 12, a: "right" }); }
      d.text("x", X(5.6) + 8, Y(0), { c: c.muted, s: 13 });
      ctx.strokeStyle = c.ink; ctx.lineWidth = 2.5; ctx.beginPath();
      for (let x = 0; x <= 5.45; x += 0.05) { if (x === 0) ctx.moveTo(X(x), Y(x * x)); else ctx.lineTo(X(x), Y(x * x)); }
      ctx.stroke();
      d.text("f(x) = x²", X(0.4), Y(5), { c: c.ink, w: 700 });

      const through = (slope, color, w, dash) => d.line(X(0.8), Y(9 + slope * (0.8 - 3)), X(5.6), Y(9 + slope * 2.6), color, w, dash);
      ctx.save(); ctx.beginPath(); ctx.rect(X(0), Y(30), X(5.6) - X(0), Y(0) - Y(30)); ctx.clip();
      // Earlier secants stay as faint lines, so the swing toward the tangent can be seen.
      for (const g of gaps) {
        const passed = d.clamp((Math.log10(g) - s.lh) * 8, 0, 1);
        if (passed > 0.01) { ctx.globalAlpha = 0.3 * passed; through(6 + g, c.orange, 1.5); ctx.globalAlpha = 1; }
      }
      through(m, c.orange, 2.5);
      // The tangent is dashed on top of the secant, so both show where they lie together.
      if (s.tan > 0.01) { ctx.globalAlpha = s.tan; through(6, c.blue, 2.5, [9, 9]); ctx.globalAlpha = 1; }
      ctx.restore();

      // The rise and the run, with their sizes while the triangle is big enough to label.
      const tri = d.clamp((h - 0.2) * 6, 0, 1);
      ctx.globalAlpha = d.clamp(h * 12, 0, 1);
      d.line(X(3), Y(9), X(qx), Y(9), c.ink, 1.5, [4, 4]);
      d.line(X(qx), Y(9), X(qx), Y(qy), c.ink, 1.5, [4, 4]);
      ctx.globalAlpha = tri;
      if (tri > 0.01) {
        d.text(`run h = ${d.fmt(h, 2)}`, X(3) + 4, Y(9) + 15, { c: c.ink, s: 13 });
        d.text(`rise = ${d.fmt(qy - 9, 2)}`, X(qx) + 8, (Y(9) + Y(qy)) / 2, { c: c.ink, s: 13 });
        d.text(`(${d.fmt(qx, 2)}, ${d.fmt(qy, 2)})`, X(qx) - 10, Y(qy) - 12, { c: c.orange, s: 13, w: 700, a: "right" });
      }
      ctx.globalAlpha = 1;
      d.text("(3, 9)", X(3) - 10, Y(9) - 12, { c: c.blue, s: 13, w: 700, a: "right" });
      // When the points meet, the orange one becomes a ring around the blue one.
      d.dot(X(qx), Y(qy), 6 + 3 * s.tan, c.orange);
      d.dot(X(3), Y(9), 6, c.blue);
      if (s.tan > 0.01) { ctx.globalAlpha = s.tan; d.text("tangent, slope 6", X(4.25), Y(16.5) + 26, { c: c.blue, w: 700 }); ctx.globalAlpha = 1; }

      d.panel(c, 84, 22, 286, 106);
      const gap = d.fmt(h, h >= 0.1 ? 2 : 3);
      d.text(`gap h = ${gap}`, 100, 44, { c: c.ink });
      d.text(`rise ÷ run = ${d.fmt(qy - 9, h >= 0.1 ? 2 : 4)} ÷ ${gap}`, 100, 70, { c: c.ink });
      d.text(`slope = ${d.fmt(m, 2)}`, 100, 102, { c: c.orange, s: 19, w: 700 });
    },
  });
})();

// Step-through: the chain rule on L = (2w − 3)², values forward and rates backward.
(function () {
  // `value(t)` is the box's number after w is nudged by 0.01 × t (the last step runs t from 0 to 1).
  const nodes = [
    { x: 90, name: "w", role: "weight", value: (t) => 1 + 0.01 * t, digits: 2, moved: "+0.01" },
    { x: 320, name: "u", role: "miss", value: (t) => -1 + 0.02 * t, digits: 2, moved: "+0.02" },
    { x: 550, name: "L", role: "loss", value: (t) => (-1 + 0.02 * t) ** 2, digits: 4, moved: "−0.0396" },
  ];
  const Yn = 86, LANE = 188; // the row of boxes, and the lane the rates travel back along
  Learn.demo(document.getElementById("demo-chain"), {
    height: 322,
    label: "The chain rule: a value flows from w to u to L, then the rates of the two links multiply going backward",
    steps: [
      { s: { fw: 0, r1: 0, r2: 0, prod: 0, bw: 0, chk: 0 }, cap: "The loss L depends on the weight w, but not directly. First w turns into a middle value, the miss u = 2w − 3. Then u turns into the loss, L = u². We want dL/dw, which says how much L moves when w moves." },
      { s: { fw: 1 }, cap: "Push a value forward. Start at w = 1. Then u = 2(1) − 3 = −1. Then L = (−1)² = 1." },
      { s: { r1: 1 }, cap: "Find the rate of the first link, from w to u. When w moves by 1, u = 2w − 3 moves by 2. So du/dw = 2." },
      { s: { r2: 1 }, cap: "Find the rate of the second link, from u to L. For L = u², the power rule gives dL/du = 2u = 2 × (−1) = −2. If u grows a little, L shrinks twice as much." },
      { s: { prod: 1, bw: 1 }, cap: "Now go backward from L to w and multiply the rates you pass. dL/dw = (−2) × 2 = −4. That is the chain rule." },
      { s: { chk: 1 }, cap: "Check it. Nudge w from 1 to 1.01. Then u moves by 0.02 and L moves by about −0.04, which is −4 × 0.01. The slope is negative, so raising w lowers the loss." },
    ],
    draw(ctx, s, c, d) {
      const show = (alpha, fn) => { if (alpha > 0.01) { ctx.globalAlpha = alpha; fn(); ctx.globalAlpha = 1; } };
      // One text giving way to another in the same spot: the old one leaves before the new one comes.
      const swap = (t, before, after) => { show(d.clamp(1 - 2 * t, 0, 1), before); show(d.clamp(2 * t - 1, 0, 1), after); };
      const span = nodes[2].x - nodes[0].x;
      // Forward: w feeds u, and u feeds L. The dot is drawn first, so it passes behind the boxes.
      d.arrow(nodes[0].x + 54, Yn, nodes[1].x - 56, Yn, c.muted, 2);
      d.arrow(nodes[1].x + 54, Yn, nodes[2].x - 56, Yn, c.muted, 2);
      d.text("u = 2w − 3", (nodes[0].x + nodes[1].x) / 2, Yn - 20, { c: c.ink, s: 15, a: "center" });
      d.text("L = u²", (nodes[1].x + nodes[2].x) / 2, Yn - 20, { c: c.ink, s: 15, a: "center" });
      if (s.fw > 0.01 && s.fw < 0.99) d.dot(nodes[0].x + span * s.fw, Yn, 8, c.ink);
      nodes.forEach((node, k) => {
        // A box gets its value when the forward dot reaches it.
        const has = d.clamp((s.fw - k * 0.45) * 10, 0, 1);
        d.rect(node.x - 50, Yn - 40, 100, 80, c.bg, c.ink, 2.5);
        d.text(node.role, node.x, Yn - 56, { c: c.muted, s: 13, a: "center" });
        d.text(node.name, node.x, Yn - 12 * has, { c: c.ink, s: 22, w: 700, a: "center" });
        show(has, () => d.text(`= ${d.fmt(node.value(s.chk), node.digits)}`, node.x, Yn + 16, { c: c.ink, s: 15, a: "center" }));
        // The check: how far each value moved after the nudge.
        show(s.chk, () => d.text(node.moved, node.x, Yn + 60, { c: c.green, s: 15, w: 700, a: "center" }));
      });
      // Backward: one arrow per link, carrying that link's rate from L toward w.
      // Each rate is a grey "?" until its step works it out.
      const lane = (k, color, name, rate, found) => {
        const mid = (nodes[k].x + nodes[k - 1].x) / 2;
        show(1 - found, () => d.arrow(nodes[k].x - 14, LANE, nodes[k - 1].x + 14, LANE, c.muted, 2));
        show(found, () => d.arrow(nodes[k].x - 14, LANE, nodes[k - 1].x + 14, LANE, color, 3));
        swap(found,
          () => d.text(`${name} = ?`, mid, LANE + 22, { c: c.muted, s: 16, a: "center" }),
          () => d.text(`${name} = ${rate}`, mid, LANE + 22, { c: color, s: 16, a: "center", w: 700 }));
      };
      lane(1, c.orange, "du/dw", "2", s.r1);
      lane(2, c.blue, "dL/du", "2u = −2", s.r2);
      if (s.bw > 0.01 && s.bw < 0.99) d.dot(nodes[2].x - 14 - (span - 28) * s.bw, LANE, 8, c.ink);
      // The answer: empty until the two rates are multiplied, each in its arrow's color.
      d.panel(c, 150, 236, 340, 44);
      swap(s.prod,
        () => d.parts([["dL/dw = ", c.ink], ["?", c.muted]], 320, 258, { s: 18, a: "center", w: 700 }),
        () => d.parts([["dL/dw = ", c.ink], ["(−2)", c.blue], [" × ", c.muted], ["2", c.orange], [" = ", c.muted], ["−4", c.ink]], 320, 258, { s: 18, a: "center", w: 700 }));
      show(s.chk, () => d.parts([["chain rule says ", c.muted], ["−4 × 0.01 = −0.04", c.ink], ["   L moved ", c.muted], ["−0.0396", c.green]], 320, 302, { s: 13, a: "center", w: 700 }));
    },
  });
})();

// Step-through: the gradient on a contour map of x² + 3y², then a few steps downhill.
(function () {
  const O = { x: 320, y: 178 }, S = 100;
  const X = (x) => O.x + x * S, Y = (y) => O.y - y * S;
  const DRAWN = 0.1; // the gradient arrow is drawn at a tenth of its length, the size of one step
  const path = [[1, 1]];
  for (let k = 0; k < 6; k++) { const q = path[path.length - 1]; path.push([q[0] - 0.1 * 2 * q[0], q[1] - 0.1 * 6 * q[1]]); }
  const at = (kf) => {
    const a = Math.floor(kf), b = Math.min(path.length - 1, a + 1), t = kf - a;
    return [path[a][0] + (path[b][0] - path[a][0]) * t, path[a][1] + (path[b][1] - path[a][1]) * t];
  };
  Learn.demo(document.getElementById("demo-gradient"), {
    height: 360,
    label: "A contour map of a bowl, the gradient arrow at the point (1, 1), and steps downhill toward the center",
    steps: [
      { s: { k: 0, pt: 0, lg: 0, ga: 0, da: 0 }, cap: "This is a top-down map of the bowl f(x, y) = x² + 3y². Each ring is a contour, and every point on one ring has the same height. The bottom of the bowl is the center, (0, 0)." },
      { s: { pt: 1, lg: 1 }, cap: "Stand at the point (1, 1). That is 1 along x and 1 along y. Its height is 1² + 3 × 1² = 4, so it sits on the ring for height 4." },
      { s: { ga: 1, lg: 0 }, cap: "The gradient here is (2x, 6y) = (2, 6). The blue arrow shows it, drawn at a tenth of its length. It points uphill and crosses the ring at a right angle. It leans toward y because the bowl is steeper in the y direction." },
      { s: { da: 1 }, cap: "To go downhill, step the opposite way. Use a small step. New point = (1, 1) − 0.1 × (2, 6) = (0.8, 0.4). The green arrow is that step." },
      { s: { k: 1 }, cap: "Take the step. The height drops from 4 to 1.12. At the new point the gradient is different, so work it out again." },
      { s: { k: 2 }, cap: "Repeat from the new point with its own gradient. The height drops to about 0.49." },
      { s: { k: 5 }, cap: "Three more steps. The height is about 0.11. Near the bottom the bowl is almost flat, so the gradient is short and the steps are small. This loop is called gradient descent. Unit 4 covers it." },
    ],
    draw(ctx, s, c, d) {
      // Text with an outline in the background color, so it stays readable on top of the rings.
      const label = (str, x, y, o) => {
        d.text(str, x, y, { ...o, c: c.bg });
        ctx.strokeStyle = c.bg; ctx.lineWidth = 5; ctx.lineJoin = "round"; ctx.strokeText(str, x, y);
        d.text(str, x, y, o);
      };
      // 1 while the point still stands on the height 4 ring, 0 once it has stepped off.
      const first = 1 - d.clamp(s.k * 2, 0, 1);
      d.line(30, O.y, 606, O.y, c.line);
      d.line(O.x, 14, O.x, 322, c.line);
      d.text("x", 614, O.y, { c: c.muted, s: 13 });
      d.text("y", O.x + 9, 12, { c: c.muted, s: 13 });
      for (const level of [0.25, 1, 2, 4, 6]) {
        const on = level === 4 ? s.pt * first : 0;
        ctx.beginPath(); ctx.ellipse(O.x, O.y, Math.sqrt(level) * S, Math.sqrt(level / 3) * S, 0, 0, 7);
        ctx.strokeStyle = c.muted; ctx.globalAlpha = 0.6 + 0.4 * on; ctx.lineWidth = 1.3 + 0.9 * on; ctx.stroke(); ctx.globalAlpha = 1;
        if (level === 1 || level === 4 || level === 6) label(`height ${level}`, O.x, O.y - Math.sqrt(level / 3) * S - 9, { c: c.muted, s: 12, a: "center" });
      }
      d.dot(O.x, O.y, 4, c.ink);
      label("bottom (0, 0)", O.x - 8, O.y + 15, { c: c.ink, s: 12, a: "right" });
      if (s.pt < 0.01) return;

      const p = at(s.k), done = Math.floor(s.k);
      const gx = 2 * p[0], gy = 6 * p[1], g = Math.hypot(gx, gy);
      // "1 along x and 1 along y": the dashed path from the bottom to the point.
      if (s.lg > 0.01) {
        ctx.globalAlpha = s.lg * s.pt;
        d.line(X(0), Y(0), X(1), Y(0), c.orange, 2.5, [5, 5]);
        d.line(X(1), Y(0), X(1), Y(1), c.orange, 2.5, [5, 5]);
        label("1", X(0.72), Y(0) + 15, { c: c.orange, w: 700, a: "center" });
        label("1", X(1) + 10, Y(0.5), { c: c.orange, w: 700 });
        label("(1, 1)", X(1) + 13, Y(1) - 2, { c: c.orange, w: 700 });
      }
      // The steps taken so far.
      ctx.globalAlpha = s.pt;
      ctx.strokeStyle = c.green; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(X(path[0][0]), Y(path[0][1]));
      for (let i = 1; i <= done; i++) ctx.lineTo(X(path[i][0]), Y(path[i][1]));
      ctx.lineTo(X(p[0]), Y(p[1])); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = s.pt * 0.8;
      for (let j = 0; j <= done; j++) d.dot(X(path[j][0]), Y(path[j][1]), 3.5, c.green);
      if (s.ga > 0.01) {
        if (first > 0.01 && g > 0) {
          // A small square where the arrow leaves the ring: they cross at a right angle.
          const m = 15 / S, ux = gx / g * m, uy = gy / g * m;
          ctx.globalAlpha = s.ga * s.pt * first; ctx.strokeStyle = c.ink; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(X(p[0] + ux), Y(p[1] + uy)); ctx.lineTo(X(p[0] + ux + uy), Y(p[1] + uy - ux)); ctx.lineTo(X(p[0] + uy), Y(p[1] - ux)); ctx.stroke();
        }
        ctx.globalAlpha = s.ga * s.pt;
        d.arrow(X(p[0]), Y(p[1]), X(p[0] + DRAWN * gx), Y(p[1] + DRAWN * gy), c.blue, 3);
        ctx.globalAlpha = s.ga * s.pt * first;
        if (first > 0.01) label("gradient (uphill)", X(p[0] + DRAWN * gx) + 10, Y(p[1] + DRAWN * gy) + 6, { c: c.blue, s: 13, w: 700 });
      }
      if (s.da > 0.01) {
        ctx.globalAlpha = s.da * s.pt;
        d.arrow(X(p[0]), Y(p[1]), X(p[0] - 0.1 * gx), Y(p[1] - 0.1 * gy), c.green, 3);
        ctx.globalAlpha = s.da * s.pt * first;
        if (first > 0.01) {
          // Name the step, and mark where it lands.
          label("step (downhill)", X(0.9) + 16, Y(0.7) - 4, { c: c.green, s: 13, w: 700 });
          ctx.strokeStyle = c.green; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(0.8), Y(0.4), 7, 0, 7); ctx.stroke();
          label("(0.8, 0.4)", X(0.8) + 14, Y(0.4) + 6, { c: c.green, s: 13, w: 700 });
        }
      }
      ctx.globalAlpha = s.pt;
      d.dot(X(p[0]), Y(p[1]), 7, c.orange);
      // One line of numbers under the map, each in the color of the thing it describes.
      d.text(`point (${d.fmt(p[0], 2)}, ${d.fmt(p[1], 2)})`, 50, 342, { c: c.orange, w: 700 });
      d.text(`height ${d.fmt(p[0] * p[0] + 3 * p[1] * p[1], 2)}`, 262, 342, { c: c.ink, w: 700 });
      ctx.globalAlpha = s.pt * s.ga;
      d.text(`gradient (${d.fmt(gx, 2)}, ${d.fmt(gy, 2)})`, 398, 342, { c: c.blue, w: 700 });
    },
  });
})();
