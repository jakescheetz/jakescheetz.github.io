// Unit 11: logits -> softmax -> cross-entropy loss, and the p − y gradient step.
// One color per thing in every figure: mat, the right answer, is blue. The loss and its
// gradient p − y are orange. The softmax arithmetic (a total, a shift, a gap) is green.
(function () {
  const figure = document.getElementById("softmax-loss");
  if (!figure) return;
  const { svg, stage, controls, slider, buttons, button, readout, loop, fmt } = Learn;

  const tokens = ["mat", "floor", "sofa", "dog", "ran"];
  const correct = 0; // "the cat sat on the ___": the right answer is "mat"
  const start = [2, 1, 0.5, -1, -2];
  const zMax = 4; // slider range is −4 to 4
  const eta = 1; // learning rate for the Step button

  // The loss curve sits on top of the probability bars and shares their 0-to-1 axis, so the
  // loss is read straight above the tip of mat's bar. Sized for phone-scaled labels.
  const width = 640, rows = 17;
  const rowY = (i) => 172 + 30 * i;
  const barH = 22; // tall enough to hold a phone-sized number
  const labelX = 76; // token labels are right-aligned here
  const zMid = 138, zScale = 52 / zMax; // logit bars grow left or right from zMid
  const pLeft = 210, pWidth = 320; // p = 0, and the length of p = 1
  const gRight = 636; // p − y numbers are right-aligned here
  const cTop = 22, cBottom = 122, lossMax = 5; // the −log p curve, above the bars
  const headY = 142; // column headings, between the curve and the rows
  const pX = (p) => pLeft + p * pWidth;
  const cY = (loss) => cBottom - Math.min(loss, lossMax) / lossMax * (cBottom - cTop);

  const root = stage(figure, { rows, width });
  root.setAttribute("aria-label", "Logit bars and probability bars for five candidate next tokens, with the loss curve drawn above the probability axis");

  // Lines go in first so the labels drawn later sit on top of them.
  const bottom = rowY(tokens.length - 1) + barH / 2 + 4;
  svg("line", { x1: zMid, y1: rowY(0) - barH / 2 - 4, x2: zMid, y2: bottom, class: "muted thin" }, root);
  svg("line", { x1: pLeft, y1: cTop, x2: pLeft, y2: bottom, class: "muted thin" }, root);
  svg("line", { x1: pLeft, y1: cBottom, x2: pX(1), y2: cBottom, class: "muted thin" }, root);
  svg("line", { x1: pX(1), y1: cBottom, x2: pX(1), y2: bottom, class: "muted dashed thin faint" }, root);
  const curve = [];
  for (let k = 0; k <= 60; k++) {
    const p = Math.exp(-lossMax * (1 - k / 60));
    curve.push(`${pX(p)},${cY(-Math.log(p))}`);
  }
  svg("polyline", { points: curve.join(" "), class: "orange" }, root);
  const lossLine = svg("line", { class: "orange dashed thin" }, root); // from the dot across to the loss axis
  // From the tip of mat's bar up to the dot, in two pieces that leave the heading row clear.
  const pLine = [svg("line", { class: "blue dashed thin" }, root), svg("line", { class: "blue dashed thin" }, root)];
  const dot = svg("circle", { r: 6, fill: "currentColor", class: "blue" }, root);

  const heading = (x, anchor, cls, text) =>
    svg("text", { x, y: headY, "text-anchor": anchor, "dominant-baseline": "central", class: cls, text }, root);
  heading(zMid - 16, "middle", "muted", "logit z"); // nudged left, clear of the 0 on a phone
  heading(pLeft, "middle", "muted halo", "0");
  heading(pX(0.5), "middle", "muted halo", "probability p");
  heading(pX(1), "middle", "muted halo", "1");
  heading(gRight, "end", "orange", "p − y");
  svg("text", { x: pLeft + 16, y: cTop + 8, class: "orange", text: "−log p(mat)" }, root);
  svg("text", { x: 4, y: 58, class: "muted", text: "loss" }, root);
  const lossText = svg("text", { x: 4, y: 100, class: "orange", style: "font-size: 2em; font-weight: var(--font-weight-bold)" }, root);

  const bars = tokens.map((token, i) => {
    const main = i === correct, y = rowY(i);
    const text = (attrs) => svg("text", { y, "dominant-baseline": "central", ...attrs }, root);
    text({ x: labelX, "text-anchor": "end", class: main ? "blue" : "ink", style: main ? "font-weight: var(--font-weight-bold)" : "", text: token });
    const rect = () => svg("rect", { y: y - barH / 2, height: barH, fill: "currentColor", class: main ? "blue" : "muted" }, root);
    return { z: rect(), p: rect(), pText: text({ class: main ? "blue" : "ink" }), g: text({ x: gRight, "text-anchor": "end", class: "orange" }) };
  });

  const out = readout(figure);
  const ctl = controls(figure);
  const btns = buttons(figure);

  const z = start.slice();
  const clamp = (v) => Math.max(-zMax, Math.min(zMax, v));
  const softmax = (v) => {
    const m = Math.max(...v);
    const e = v.map((x) => Math.exp(x - m));
    const s = e.reduce((a, b) => a + b, 0);
    return e.map((x) => x / s);
  };
  const gradient = (p) => p.map((pi, i) => pi - (i === correct ? 1 : 0));

  // Width and x of a bar from `mid` to `mid + v * scale` (either direction).
  function placeBar(rect, mid, v, scale) {
    const w = Math.abs(v) * scale;
    rect.setAttribute("x", v < 0 ? mid - w : mid);
    rect.setAttribute("width", w);
  }

  const signed = (v) => (fmt(v) === "0.00" ? "0.00" : (v < 0 ? "−" : "+") + fmt(Math.abs(v)));
  // Readout numbers keep three digits that count, so the sums shown still check out by hand
  // when a logit is dragged far down: 0.0183 ÷ 218.41, not 0.02 ÷ 218.41.
  const exact = (v) => (v >= 1 ? fmt(v) : v.toPrecision(3));

  function draw() {
    const p = softmax(z);
    const g = gradient(p);
    const loss = -Math.log(p[correct]);
    bars.forEach((bar, i) => {
      placeBar(bar.z, zMid, z[i], zScale);
      placeBar(bar.p, pLeft, p[i], pWidth);
      // The number rides on the tip of its bar, and moves inside once the bar is long.
      const inside = p[i] > 0.8;
      bar.pText.textContent = fmt(p[i]);
      bar.pText.setAttribute("x", pX(p[i]) + (inside ? -6 : 6));
      bar.pText.setAttribute("text-anchor", inside ? "end" : "start");
      bar.pText.style.fill = inside ? "var(--background-color)" : "";
      bar.g.textContent = signed(g[i]);
    });
    const dx = pX(p[correct]), dy = cY(loss);
    dot.setAttribute("cx", dx); dot.setAttribute("cy", dy);
    [[rowY(correct) - barH / 2, headY + 14], [headY - 14, dy]].forEach(([y1, y2], k) => {
      pLine[k].setAttribute("x1", dx); pLine[k].setAttribute("y1", y1);
      pLine[k].setAttribute("x2", dx); pLine[k].setAttribute("y2", Math.min(y1, y2));
    });
    lossLine.setAttribute("x1", pLeft); lossLine.setAttribute("y1", dy);
    lossLine.setAttribute("x2", dx); lossLine.setAttribute("y2", dy);
    lossText.textContent = fmt(loss);

    const e = z.map(Math.exp);
    const sum = e.reduce((a, b) => a + b, 0);
    out.innerHTML =
      `<span class="blue">p(mat)</span> = ${exact(e[correct])} ÷ ${exact(sum)} = <span class="blue"><b>${exact(p[correct])}</b></span>\n` +
      `<span class="orange">loss</span>   = −log ${exact(p[correct])} = <span class="orange"><b>${fmt(loss, 3)}</b></span>`;
  }

  const sliders = tokens.map((token, i) =>
    slider(ctl, { label: `${token} logit`, min: -zMax, max: zMax, step: 0.1, value: z[i], format: (v) => fmt(v, 1).replace("-", "−") }, (v) => {
      z[i] = v;
      draw();
    })
  );

  // Move every logit (held inside the slider range) and its slider, then redraw.
  function show(next) {
    next.forEach((v, i) => {
      z[i] = clamp(v);
      sliders[i].show(z[i]);
    });
    draw();
  }
  // Where one gradient-descent step on the logits lands: z − size × (p − y).
  const stepped = (size) => {
    const g = gradient(softmax(z));
    return z.map((v, i) => v - size * g[i]);
  };

  // "Step" glides the bars to where one step lands, so the reader sees which way each logit
  // goes. "Train" runs the same update continuously, about two steps per second, until paused.
  // Logits stop at the edge of the slider range, so mat tops out at 4.
  let training = false, glide = null;
  const player = loop(figure, (dt) => {
    if (!dt) return;
    if (glide) {
      glide.t = Math.min(1, glide.t + dt / 0.4);
      const k = glide.t * (2 - glide.t);
      show(glide.from.map((v, i) => v + (glide.to[i] - v) * k));
      if (glide.t === 1) {
        glide = null;
        if (!training) player.pause();
      }
    } else if (training) show(stepped(2 * eta * dt));
  });
  player.pause();

  // Ends training. A Step that is still gliding jumps to where it was going.
  function stop() {
    if (glide) show(glide.to);
    glide = null;
    training = false;
    player.pause();
    train.textContent = "Train";
  }

  button(btns, "Step", () => {
    stop();
    const to = stepped(eta);
    if (Learn.reducedMotion) show(to);
    else {
      glide = { from: z.slice(), to, t: 0 };
      player.play();
    }
  });
  const train = button(btns, "Train", () => {
    const wasTraining = training;
    stop();
    if (!wasTraining) {
      training = true;
      player.play();
      train.textContent = "Pause";
    }
  });
  button(btns, "Reset", () => {
    stop();
    start.forEach((v, i) => sliders[i].set(v));
  });
  // Grabbing a slider stops training so it doesn't fight the reader.
  ctl.addEventListener("input", () => {
    glide = null;
    stop();
  });

  draw();
})();

// Step-through: softmax on the five example logits, one move at a time. Every column is a row
// of bars, and each total is that column's bars laid end to end.
(function () {
  const names = ["mat", "floor", "sofa", "dog", "ran"], z0 = [2, 1, 0.5, -1, -2];
  const fix = (v, n = 2) => (v < 0 ? "−" : "") + Math.abs(v).toFixed(n);
  const ex0 = z0.map(Math.exp), sum0 = ex0.reduce((a, b) => a + b, 0), p0 = ex0.map((v) => v / sum0);
  const rowY = (i) => 84 + 36 * i;
  const ZX = 134, ZU = 24; // logit bars: the zero line, and pixels per 1.0
  const EX = 262, EU = 6; // e^z bars
  const PX = 474, PU = 120; // probability bars
  const SY = 262, NY = 306; // the totals, and the one-line note under each column
  Learn.demo(document.getElementById("demo-softmax"), {
    height: 326,
    label: "Five tokens with a bar for each logit, a bar for the exponential of each logit, and a bar for the probability softmax gives it",
    steps: [
      { s: { ex: 0, sm: 0, pr: 0, sh: 0, rt: 0 }, cap: "After \"the cat sat on the\", the model gives five logits. mat has the highest, 2.0. Logits can be negative, like dog's and ran's, and they don't add up to 1." },
      { s: { ex: 1 }, cap: `Raise e (about 2.718) to each logit. For mat that is ${fix(ex0[0])}, and for ran it is ${fix(ex0[4])}. Every number is now positive, and the order has not changed.` },
      { s: { sm: 1 }, cap: `Add the five numbers. Laid end to end, the bars make a total of ${fix(sum0)}.` },
      { s: { pr: 1 }, cap: `Divide each number by the total. mat gets ${fix(ex0[0])} ÷ ${fix(sum0)} = ${fix(p0[0])}. The five probabilities add up to 1.` },
      { s: { sh: 1 }, cap: `Add 1 to every logit. Every exponential grows by the same factor, ${fix(Math.E)}, and so does the total. The factor cancels in the division, so the probabilities do not move.` },
      { s: { sh: 0, rt: 1 }, cap: `Back to the original logits. mat's logit is 1 higher than floor's, so mat is ${fix(p0[0] / p0[1])} times as likely, which is ${fix(p0[0], 3)} ÷ ${fix(p0[1], 3)}. Only the gaps between logits matter.` },
    ],
    draw(ctx, s, c, d) {
      const ex = z0.map((v) => Math.exp(v + s.sh)), sum = ex.reduce((a, b) => a + b, 0);
      const tone = (i) => (i === 0 ? c.blue : c.muted), ink = (i) => (i === 0 ? c.blue : c.ink);
      // The last step is about mat and floor, so everything else fades back.
      const fade = 1 - 0.7 * s.rt;
      const alpha = (a, faded) => { ctx.globalAlpha = a * (faded ? fade : 1); };
      // One line of text where a part can be raised, for e to the z: [string, raised?].
      const run = (parts, x, y, o) => {
        let at = x;
        for (const [str, raised] of parts) {
          d.text(str, at, raised ? y - 5 : y, { ...o, s: o.s * (raised ? 0.8 : 1) });
          at += ctx.measureText(str).width;
        }
      };
      const head = { c: c.muted, s: 13 };
      // The probability bars grow first, then slide down into their total.
      const grow = d.clamp(s.pr * 2, 0, 1), drop = d.clamp(s.pr * 2 - 1, 0, 1);

      // The sentence the five tokens are competing to finish.
      const lead = d.parts([["the cat sat on the ", c.ink]], 20, 22, { s: 15, w: 700 });
      d.line(20 + lead, 30, 60 + lead, 30, c.blue, 2);
      d.text("token", 20, 52, head);
      d.text("logit z", ZX, 52, { ...head, a: "center" });
      d.line(ZX, rowY(0) - 16, ZX, rowY(4) + 16, c.muted, 1);
      if (s.ex > 0.01) {
        alpha(s.ex);
        run([["e"], ["z", true]], EX, 52, head);
        d.line(EX, rowY(0) - 16, EX, rowY(4) + 16, c.muted, 1);
      }
      if (grow > 0.01) {
        alpha(grow);
        run([["p = e"], ["z", true], [" ÷ total"]], PX, 52, head);
        d.line(PX, rowY(0) - 16, PX, rowY(4) + 16, c.muted, 1);
      }

      names.forEach((name, i) => {
        const y = rowY(i), main = i === 0, faded = i > 1;
        const z = Math.round((z0[i] + s.sh) * 100) / 100 || 0;
        alpha(1, faded);
        d.text(name, 20, y, { c: ink(i), s: 15, w: main ? 700 : 500 });
        d.rect(ZX + Math.min(0, z) * ZU, y - 9, Math.abs(z) * ZU, 18, tone(i));
        d.text(fix(z, 1), ZX + Math.max(0, z) * ZU + 7, y, { c: ink(i) });
        // Adding 1 moves the tip of every logit bar the same distance to the right.
        if (s.sh > 0.02) d.arrow(ZX + z0[i] * ZU, y + 14, ZX + z * ZU, y + 14, c.green, 2.5);
        if (s.ex > 0.01) {
          const w = Math.max(1.5, ex[i] * EU * s.ex);
          alpha(s.ex, faded);
          d.rect(EX, y - 9, w, 18, tone(i));
          d.text(fix(ex[i]), EX + w + 7, y, { c: ink(i) });
        }
        if (grow > 0.01) {
          const p = ex[i] / sum, w = Math.max(1.5, p * PU * grow);
          alpha(grow, faded);
          d.rect(PX, y - 9, w, 18, tone(i));
          d.text(fix(p), PX + w + 7, y, { c: ink(i), w: main ? 700 : 500 });
        }
      });

      // A total is its column's bars laid end to end. They slide down out of their rows.
      const stack = (x0, lengths, t) => {
        let at = 0;
        lengths.forEach((len, i) => {
          const from = rowY(i) - 9;
          d.rect(x0 + at * t, from + (SY - 7 - from) * t, Math.max(1.5, len - 1), 18 - 4 * t, tone(i));
          at += len;
        });
      };
      if (s.sm > 0.01) {
        alpha(Math.min(1, s.sm * 2), true);
        stack(EX, ex.map((v) => v * EU), s.sm);
        alpha(s.sm, true);
        d.parts([["total ", c.muted], [fix(sum), c.green]], EX, SY + 22, { w: 700 });
      }
      if (drop > 0.01) {
        alpha(Math.min(1, drop * 2), true);
        stack(PX, ex.map((v) => v / sum * PU), drop);
        alpha(drop, true);
        d.parts([["total ", c.muted], ["1", c.green]], PX, SY + 22, { w: 700 });
      }

      const note = { c: c.green, s: 13, w: 700 };
      const shifted = d.clamp(s.sh, 0, 1);
      if (shifted > 0.01) {
        alpha(shifted);
        d.text("every logit +1", ZX, NY, { ...note, a: "center" });
        d.text(`every bar ×${fix(Math.exp(s.sh))}`, EX, NY, note);
        d.text("no change", PX, NY, note);
      }
      if (s.rt > 0.01) {
        alpha(s.rt);
        // The part of mat's logit bar that reaches past floor's: a gap of 1.
        const x1 = ZX + z0[1] * ZU, x2 = ZX + z0[0] * ZU, gy = rowY(0) + 15;
        d.line(x1, gy, x1, rowY(1) - 9, c.green, 1.5, [3, 3]);
        d.line(x1, gy, x2, gy, c.green, 3);
        d.line(x1, gy - 4, x1, gy + 4, c.green, 2);
        d.line(x2, gy - 4, x2, gy + 4, c.green, 2);
        d.text("gap 1", x2 + 8, gy + 1, note);
        // That gap makes mat's bar e times floor's, before and after the division.
        [EX, PX].forEach((x) => {
          d.arrow(x + 8, rowY(1) - 11, x + 8, rowY(0) + 11, c.green, 2);
          d.text(`×${fix(p0[0] / p0[1])}`, x + 18, gy + 3, note);
        });
        d.parts([[fix(p0[0], 3), c.blue], [" ÷ ", c.muted], [fix(p0[1], 3), c.ink], [" = ", c.muted], [fix(p0[0] / p0[1]), c.green]], 626, NY, { s: 13, w: 700, a: "right" });
      }
      ctx.globalAlpha = 1;
    },
  });
})();

// Step-through: the loss −log p for the probabilities in the text's table. The last three are
// each 10 times smaller than the one before, and each adds the same 2.30 to the loss.
(function () {
  const lossMax = 7;
  const X = (p) => 70 + 540 * p, Y = (loss) => 304 - 38 * loss;
  const L = (p) => -Math.log(p);
  const f = (v) => v.toFixed(2);
  const fp = (p) => p.toFixed(p < 0.0095 ? 3 : 2);
  const tens = [0.1, 0.01, 0.001];
  const BX = 176; // the rises between them are marked on this line
  Learn.demo(document.getElementById("demo-loss"), {
    height: 356,
    label: "The curve of minus log p, with a dot showing the loss for the probability the model put on the right token",
    steps: [
      { s: { p: 0.6, st: 0 }, cap: `The right answer is mat, and the model gave it probability 0.60. The loss is −log 0.60 = ${f(L(0.6))}. The curve shows the loss for every possible probability.` },
      { s: { p: 0.9 }, cap: `Suppose the model were more sure, and right, with p = 0.90. The loss drops to ${f(L(0.9))}. Being sure and right costs almost nothing.` },
      { s: { p: 0.5 }, cap: `At p = 0.50, a coin flip on the right answer, the loss is ${f(L(0.5))}.` },
      { s: { p: 0.1 }, cap: `At p = 0.10 the loss is ${f(L(0.1))}. The curve gets steeper as p gets smaller.` },
      { s: { p: 0.01, st: 1 }, cap: `At p = 0.01 the loss is ${f(L(0.01))}. p got 10 times smaller, and the loss rose by another ${f(L(0.1))}.` },
      { s: { p: 0.001, st: 2 }, cap: `At p = 0.001 the loss is ${f(L(0.001))}. Every drop by a factor of 10 adds another ${f(L(0.1))}, with no ceiling. Confident mistakes are the expensive ones.` },
    ],
    draw(ctx, s, c, d) {
      for (let k = 0; k <= lossMax; k++) {
        d.line(X(0), Y(k), X(1), Y(k), c.line);
        d.text(String(k), X(0) - 10, Y(k), { c: c.muted, s: 13, a: "right" });
      }
      [0, 0.25, 0.5, 0.75, 1].forEach((p) => {
        d.line(X(p), Y(0), X(p), Y(lossMax), c.line);
        d.text(String(p), X(p), Y(0) + 16, { c: c.muted, s: 13, a: "center" });
      });
      d.line(X(0), Y(0), X(1), Y(0), c.muted, 1.5);
      d.line(X(0), Y(0), X(0), Y(lossMax), c.muted, 1.5);
      d.text("loss = −log p", X(0), 18, { c: c.orange, s: 13 });
      d.text("probability on the right token", X(0.5), Y(0) + 38, { c: c.blue, s: 13, a: "center" });
      ctx.strokeStyle = c.orange; ctx.lineWidth = 3;
      ctx.beginPath();
      for (let k = 0; k <= 200; k++) {
        const p = Math.exp(-lossMax + lossMax * k / 200); // even steps in log p, so the steep end stays smooth
        if (k === 0) ctx.moveTo(X(p), Y(L(p))); else ctx.lineTo(X(p), Y(L(p)));
      }
      ctx.stroke();

      // p = 0.1, 0.01 and 0.001 stay marked, with the rise between each pair.
      tens.forEach((p, k) => {
        const shown = d.clamp(s.st - Math.max(0, k - 1), 0, 1);
        if (shown < 0.01) return;
        const y = Y(L(p));
        ctx.globalAlpha = shown;
        d.line(X(p), y, BX, y, c.orange, 1.5, [4, 4]);
        d.dot(X(p), y, 4.5, c.blue);
        d.text(`p = ${p}`, BX + 10, y, { c: c.blue, s: 13 });
        if (k > 0) {
          const below = Y(L(tens[k - 1]));
          d.line(BX, below, BX, y, c.orange, 3);
          d.text(`+${f(L(0.1))}`, BX + 10, (below + y) / 2, { c: c.orange, s: 13, w: 700 });
        }
        ctx.globalAlpha = 1;
      });

      // The dot: its place along the bottom is p (blue), its height is the loss (orange).
      const loss = L(s.p), px = X(s.p), py = Y(Math.min(loss, lossMax));
      d.line(px, py, px, Y(0), c.blue, 1.5, [4, 4]);
      d.line(X(0), py, px, py, c.orange, 1.5, [4, 4]);
      d.dot(px, py, 7, c.blue);
      d.panel(c, 470, 58, 142, 124);
      d.text("p(mat)", 484, 80, { c: c.muted, s: 13 });
      d.text(fp(s.p), 484, 104, { c: c.blue, s: 20, w: 700 });
      d.text("loss", 484, 134, { c: c.muted, s: 13 });
      d.text(f(loss), 484, 158, { c: c.orange, s: 22, w: 700 });
    },
  });
})();

// Step-through: the gradient p − y on the example logits, then gradient steps on the logits.
(function () {
  const names = ["mat", "floor", "sofa", "dog", "ran"], y = [1, 0, 0, 0, 0];
  const softmax = (z) => { const e = z.map(Math.exp), t = e.reduce((a, b) => a + b, 0); return e.map((v) => v / t); };
  const f = (v) => (v < 0 ? "−" : "") + Math.abs(v).toFixed(2);
  const signed = (v) => (v < 0 ? "−" : "+") + Math.abs(v).toFixed(2);
  // zs[k] holds the logits after k gradient steps with learning rate 1 (the worked example).
  const zs = [[2, 1, 0.5, -1, -2]];
  for (let k = 0; k < 3; k++) { const p = softmax(zs[k]); zs.push(zs[k].map((v, i) => v - (p[i] - y[i]))); }
  const ps = zs.map(softmax), loss = ps.map((p) => -Math.log(p[0])), g = ps[0].map((v, i) => v - y[i]);
  const rowY = (i) => 66 + 38 * i;
  const PX = 200, PU = 232; // probability bars: p = 0, and pixels per 1.0
  const pX = (p) => PX + PU * p;
  Learn.demo(document.getElementById("demo-gradient"), {
    height: 300,
    label: "Five tokens with their logits, probability bars, one-hot target and the gradient p minus y, before and after gradient steps",
    steps: [
      { s: { k: 0, y: 0, g: 0, ar: 0 }, cap: `The bars are the model's probabilities p. mat is the right answer and has ${f(ps[0][0])}, so the loss is ${f(loss[0])}.` },
      { s: { y: 1 }, cap: "The target y is one-hot. It is 1 for mat and 0 for every other token. The dashed box shows where all the probability should have gone." },
      { s: { g: 1 }, cap: `The gradient is p − y, the orange arrow from each target to the tip of its bar. For mat that is ${f(ps[0][0])} − 1 = ${f(g[0])}. For every other token it is just that token's own probability. The five entries add up to 0.` },
      { s: { ar: 1 }, cap: `Gradient descent subtracts the gradient from the logits. mat's logit goes up by ${f(-g[0])}. floor's goes down by ${f(g[1])}, the most of any wrong token. ran barely moves.` },
      { s: { k: 1, ar: 0 }, cap: `After one step with learning rate 1, mat's logit is ${f(zs[1][0])} and floor's is ${f(zs[1][1])}. p(mat) rose from ${f(ps[0][0])} to ${f(ps[1][0])}, and the loss fell from ${f(loss[0])} to ${f(loss[1])}.` },
      { s: { k: 3 }, cap: `After three steps p(mat) is ${f(ps[3][0])} and the loss is ${f(loss[3])}. The gradient shrinks as p gets closer to y, so each step moves the logits less.` },
    ],
    draw(ctx, s, c, d) {
      const k = d.clamp(s.k, 0, 3), lo = Math.min(2, Math.floor(k)), t = k - lo;
      const z = zs[lo].map((v, i) => v + (zs[lo + 1][i] - v) * t), p = softmax(z);
      const head = { c: c.muted, s: 13 };
      d.text("token", 20, 30, head);
      d.text("logit z", 150, 30, { ...head, a: "right" });
      d.text("probability p", PX, 30, head);
      d.line(PX, rowY(0) - 16, PX, rowY(4) + 20, c.muted, 1);
      d.line(pX(1), rowY(0) - 16, pX(1), rowY(4) + 20, c.muted, 1, [3, 4]);
      d.text("1", pX(1), 30, { ...head, a: "center" });
      names.forEach((name, i) => {
        const yy = rowY(i), main = i === 0, grad = p[i] - y[i], tip = pX(p[i]);
        d.text(name, 20, yy, { c: main ? c.blue : c.ink, s: 15, w: main ? 700 : 500 });
        d.text(f(z[i]), 150, yy, { c: c.ink, s: 15, a: "right" });
        d.rect(PX, yy - 9, PU * p[i], 18, main ? c.blue : c.muted);
        // mat's number sits inside its bar, which leaves the tip free for the target box.
        if (main) d.text(f(p[i]), tip - 7, yy, { c: c.bg, a: "right", w: 700 });
        else d.text(f(p[i]), tip + 7, yy, { c: c.ink });
        if (s.ar > 0.01) {
          const len = 80 * Math.abs(grad), dir = grad < 0 ? -1 : 1; // a negative gradient pushes the logit up
          ctx.globalAlpha = s.ar;
          if (len > 4) d.arrow(172, yy - dir * len / 2, 172, yy + dir * len / 2, grad < 0 ? c.blue : c.orange, 3);
        }
        if (s.y > 0.01) {
          ctx.globalAlpha = s.y;
          if (main) {
            // The rest of the way to p = 1.
            d.line(tip, yy - 9, pX(1), yy - 9, c.blue, 1.5, [4, 3]);
            d.line(tip, yy + 9, pX(1), yy + 9, c.blue, 1.5, [4, 3]);
            d.line(pX(1), yy - 9, pX(1), yy + 9, c.blue, 1.5, [4, 3]);
          }
          d.text(String(y[i]), 504, yy, { c: main ? c.blue : c.ink, s: 15, a: "center", w: main ? 700 : 500 });
        }
        if (s.g > 0.01) {
          ctx.globalAlpha = s.g;
          // p − y points from the target to the tip of the bar: left is negative, right is positive.
          if (PU * Math.abs(grad) > 6) d.arrow(pX(y[i]), yy + 15, pX(y[i] + grad * s.g), yy + 15, c.orange, 2.5);
          d.text("−", 478, yy, { c: c.muted, s: 15, a: "center" });
          d.text("=", 538, yy, { c: c.muted, s: 15, a: "center" });
          d.text(signed(grad), 620, yy, { c: c.orange, s: 15, a: "right", w: 700 });
        }
        ctx.globalAlpha = 1;
      });
      if (s.y > 0.01) {
        ctx.globalAlpha = s.y;
        d.text("target y", 504, 30, { ...head, a: "center" });
      }
      if (s.g > 0.01) {
        ctx.globalAlpha = s.g;
        d.text("p − y", 620, 30, { c: c.orange, s: 13, a: "right", w: 700 });
      }
      ctx.globalAlpha = 1;
      d.line(20, 250, 620, 250, c.muted, 2);
      const done = Math.round(k);
      d.text(done === 0 ? "before any step" : `after ${done} step${done === 1 ? "" : "s"}`, 20, 276, { c: c.muted });
      d.parts([["loss = −log p(mat) = ", c.ink], [f(-Math.log(p[0])), c.orange]], PX, 276, { s: 15, w: 700 });
    },
  });
})();
