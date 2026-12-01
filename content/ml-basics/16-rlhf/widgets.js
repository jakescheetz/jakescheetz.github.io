// Unit 16: the Bradley–Terry curve, and a reward model fitting four answers from comparisons.
// One color per thing. In the three Bradley–Terry figures blue is the answer people picked and
// the probability the model gave that pick; orange is the other answer and what's left, the push.
// In the two pipeline figures π0 is blue, the policy being trained is orange, rewards are green
// and β is purple.
(function () {
  const { svg, stage, controls, slider, buttons, button, readout, loop, fmt } = Learn;
  const sigmoid = (t) => 1 / (1 + Math.exp(-t));
  const num = (v) => fmt(v).replace("-", "−");
  // Up to one decimal with no trailing zero: 0.9, 3, −0.9.
  const short = (v) => String(Number(v.toFixed(1))).replace("-", "−");
  // Centers a label on its y whatever the stage's font size is.
  const central = { "dominant-baseline": "central" };

  // Widget 1: P(y_w beats y_l) = sigmoid(reward gap), and the push 1 − P each comparison gives.
  (function () {
    const figure = document.getElementById("bt-curve");
    if (!figure) return;

    const width = 720, rows = 13;
    const left = 70, right = 690, top = 46, bottom = 206;
    const X = (d) => left + (d + 5) / 10 * (right - left);
    const Y = (p) => bottom - p * (bottom - top);

    const root = stage(figure, { rows, width });
    root.setAttribute("aria-label", "The sigmoid curve of reward gap against probability, split at the current gap into P and the push, 1 − P");
    svg("line", { x1: left, y1: Y(1), x2: right, y2: Y(1), class: "muted dashed thin" }, root);
    svg("line", { x1: left, y1: Y(0.5), x2: right, y2: Y(0.5), class: "muted faint thin" }, root);
    svg("line", { x1: left, y1: Y(0), x2: right, y2: Y(0), class: "muted thin" }, root);
    svg("line", { x1: X(0), y1: Y(0), x2: X(0), y2: Y(1), class: "muted faint thin" }, root);
    for (const [p, label] of [[1, "1"], [0.5, "0.5"], [0, "0"]]) {
      svg("text", { x: left - 10, y: Y(p), "text-anchor": "end", class: "muted", text: label, ...central }, root);
    }
    svg("text", { x: left, y: top - 16, class: "muted", text: "probability" }, root);
    for (const d of [-5, 0, 5]) {
      svg("text", { x: X(d), y: bottom + 30, "text-anchor": "middle", class: "muted", text: d < 0 ? `−${-d}` : String(d) }, root);
    }
    svg("text", { x: X(2.5), y: bottom + 30, "text-anchor": "middle", class: "muted", text: "reward gap" }, root);

    const points = [];
    for (let d = -5; d <= 5.001; d += 0.1) points.push(`${X(d).toFixed(1)},${Y(sigmoid(d)).toFixed(1)}`);
    svg("polyline", { points: points.join(" "), class: "ink" }, root);

    const pBar = svg("line", { class: "blue thick" }, root);
    const pushBar = svg("line", { class: "orange thick" }, root);
    const dot = svg("circle", { r: 7, fill: "currentColor", class: "blue" }, root);
    const pLabel = svg("text", { class: "blue halo", ...central }, root);
    const pushLabel = svg("text", { class: "orange halo", ...central }, root);

    const out = readout(figure);
    const ctl = controls(figure);
    const btns = buttons(figure);

    // A label sits beside the middle of its part of the bar. The curve rises left to right, so
    // the push label goes on the left and the P label on the right, where the curve isn't. Near
    // an edge of the stage a label swaps sides and moves to the far end of its part instead.
    function place(label, str, x, yCurve, yEnd, preferLeft) {
      const size = parseFloat(root.style.fontSize) || 13;
      const room = str.length * 0.6 * size + 14;
      const onLeft = preferLeft ? x - room > left : x + room > width;
      const swapped = onLeft !== preferLeft;
      label.textContent = str;
      label.setAttribute("x", onLeft ? x - 12 : x + 12);
      label.setAttribute("text-anchor", onLeft ? "end" : "start");
      label.setAttribute("y", swapped ? yEnd + Math.sign(yCurve - yEnd) * size * 0.8 : (yCurve + yEnd) / 2);
      label.style.display = Math.abs(yEnd - yCurve) < size + 4 ? "none" : "";
    }

    function draw(d) {
      const p = sigmoid(d);
      const x = X(d), y = Y(p);
      pBar.setAttribute("x1", x); pBar.setAttribute("y1", Y(0));
      pBar.setAttribute("x2", x); pBar.setAttribute("y2", y);
      pushBar.setAttribute("x1", x); pushBar.setAttribute("y1", y);
      pushBar.setAttribute("x2", x); pushBar.setAttribute("y2", Y(1));
      dot.setAttribute("cx", x); dot.setAttribute("cy", y);
      place(pLabel, `P ${fmt(p)}`, x, y, Y(0), false);
      place(pushLabel, `push ${fmt(1 - p)}`, x, y, Y(1), true);

      out.innerHTML =
        `gap ${short(d)}: ${d > 0 ? "the model expected this pick" : d < 0 ? "a surprise to the model" : "a coin flip to the model"}\n` +
        `<span class="blue">P</span> = σ(${short(d)}) = <span class="blue">${fmt(p)}</span>\n` +
        `loss = −log <span class="blue">P</span> = ${fmt(-Math.log(p))}\n` +
        `<span class="orange">push</span> = 1 − <span class="blue">P</span> = <span class="orange"><b>${fmt(1 - p)}</b></span>`;
    }

    const gap = slider(ctl, { label: "reward gap", min: -5, max: 5, step: 0.1, value: 0.9, format: short }, draw);
    button(btns, "People pick A", () => gap.set(0.9));
    button(btns, "People pick B", () => gap.set(-0.9));
    // The stage's font size changes with its width, and the labels are placed by it.
    window.addEventListener("resize", () => draw(gap.value));
  })();

  // Widget 2: four answers, rewards learned one comparison at a time.
  (function () {
    const figure = document.getElementById("bt-fit");
    if (!figure) return;

    const names = ["A", "B", "C", "D"];
    const hidden = [1.5, 0.6, -0.4, -1.7]; // what the simulated people go by
    const SPEED = 5; // comparisons per second while playing
    const width = 720, rows = 16;
    const left = 70, right = 590, axisY = 254;
    const X = (r) => left + (Math.max(-3.2, Math.min(3.2, r)) + 3) / 6 * (right - left);
    const rowY = (i) => 62 + i * 50;

    const root = stage(figure, { rows, width });
    root.setAttribute("aria-label", "Four answers on a reward axis: hollow rings at the hidden rewards, filled dots at the learned estimates");
    svg("line", { x1: left, y1: axisY, x2: right, y2: axisY, class: "muted thin" }, root);
    for (let r = -3; r <= 3; r++) {
      svg("line", { x1: X(r), y1: axisY - 4, x2: X(r), y2: axisY + 4, class: "muted thin" }, root);
    }
    for (const r of [-3, 0, 3]) {
      svg("text", { x: X(r), y: axisY + 30, "text-anchor": "middle", class: "muted", text: r < 0 ? `−${-r}` : String(r) }, root);
    }
    svg("text", { x: X(1.5), y: axisY + 30, "text-anchor": "middle", class: "muted", text: "reward" }, root);
    svg("line", { x1: X(0), y1: 40, x2: X(0), y2: axisY, class: "muted faint thin dashed" }, root);
    svg("text", { x: width - 14, y: 14, "text-anchor": "end", text: "estimate", ...central }, root);

    // One row per answer: its name, a ring at the hidden reward with the value above it (clear
    // of the moving dot), the estimate's dot and, at the end of the row, the estimate's value.
    const dots = [], values = [];
    names.forEach((name, i) => {
      const y = rowY(i), h = hidden[i];
      svg("line", { x1: left, y1: y, x2: right, y2: y, class: "muted faint thin" }, root);
      svg("text", { x: 34, y, "text-anchor": "middle", text: name, ...central }, root);
      svg("circle", { cx: X(h), cy: y, r: 9, fill: "none", stroke: "currentColor", "stroke-width": 2, class: "muted" }, root);
      svg("text", { x: X(h), y: y - 24, "text-anchor": "middle", class: "muted", text: (i ? "" : "hidden ") + short(h), ...central }, root);
      dots.push(svg("circle", { cy: y, r: 7, fill: "currentColor" }, root));
      values.push(svg("text", { x: width - 14, y, "text-anchor": "end", ...central }, root));
    });

    const out = readout(figure);
    const ctl = controls(figure);
    const btns = buttons(figure);

    let r, count, last, history, carry;
    let eta = 0.1;

    function reset() {
      r = [0, 0, 0, 0];
      count = 0;
      last = null;
      history = [];
      carry = 0;
    }

    function compare() {
      const i = Math.floor(Math.random() * 4);
      const j = (i + 1 + Math.floor(Math.random() * 3)) % 4;
      const iWins = Math.random() < sigmoid(hidden[i] - hidden[j]);
      const w = iWins ? i : j, l = iWins ? j : i;
      const p = sigmoid(r[w] - r[l]); // the model's probability for the pick people made
      const move = eta * (1 - p); // the push, scaled by the step size
      r[w] += move;
      r[l] -= move;
      history.push([p > 0.5 ? 1 : p === 0.5 ? 0.5 : 0, hidden[w] > hidden[l] ? 1 : 0]);
      if (history.length > 100) history.shift();
      last = { w, l, p, move };
      count++;
    }

    function draw() {
      dots.forEach((dot, i) => {
        const role = last && i === last.w ? "blue" : last && i === last.l ? "orange" : "ink";
        dot.setAttribute("cx", X(r[i]));
        dot.setAttribute("class", role);
        values[i].textContent = r[i] === 0 ? "0" : num(r[i]);
        values[i].setAttribute("class", role);
      });
      if (!last) {
        out.innerHTML = "no comparisons yet\nevery estimate starts at 0\nthe model only sees who won\ncalled right: no picks yet";
        return;
      }
      const right100 = (k) => Math.round(history.reduce((s, h) => s + h[k], 0) / history.length * 100);
      const W = names[last.w], L = names[last.l];
      out.innerHTML =
        `comparison ${count}: <span class="blue">${W}</span> beat <span class="orange">${L}</span>\n` +
        `model gave that <span class="blue">${fmt(last.p)}</span>, so push <span class="orange"><b>${fmt(1 - last.p)}</b></span>\n` +
        `${W} +${fmt(last.move, 3)}, ${L} −${fmt(last.move, 3)} (push × step size)\n` +
        `called right: model ${right100(0)}%, hidden ${right100(1)}%`;
    }

    slider(ctl, { label: "step size", min: 0.02, max: 0.5, step: 0.02, value: eta, format: (v) => v.toFixed(2) }, (v) => { eta = v; });

    reset();
    const player = loop(figure, (dt) => {
      carry += dt * SPEED;
      while (carry >= 1) { compare(); carry -= 1; }
      draw();
    });
    const toggle = button(btns, player.playing ? "Pause" : "Play", () => {
      if (player.playing) player.pause(); else player.play();
      toggle.textContent = player.playing ? "Pause" : "Play";
    });
    button(btns, "1 comparison", () => { compare(); draw(); });
    button(btns, "+100", () => { for (let k = 0; k < 100; k++) compare(); draw(); });
    button(btns, "Reset", () => { reset(); draw(); });
  })();
})();

// Step-through: the three RLHF steps as one diagram. What people prefer runs through it in
// green: their pick, the reward model that learned from it, its score and the update.
(function () {
  Learn.demo(document.getElementById("demo-steps"), {
    height: 330,
    label: "The three RLHF steps: fine-tune a model, train a reward model on people's picks, then train the policy against the reward model",
    steps: [
      { s: { p2: 0, p3: 0, upd: 0, leash: 0 }, cap: "Step 1. Take a pretrained model and fine-tune it on answers written by people. Call the result π0. It is already a decent chatbot." },
      { s: { p2: 1 }, cap: "Step 2. π0 writes a few answers to one prompt, and people say which they prefer. A second model, the reward model, learns to predict those picks." },
      { s: { p3: 1 }, cap: "Step 3. The policy starts as a copy of π0. It writes an answer, and the reward model scores it with one number. Say this answer scores 1.5." },
      { s: { upd: 1 }, cap: "RL (the PPO algorithm) updates the policy toward answers that score higher. No person is in this loop. The reward model stands in for them." },
      { s: { leash: 1 }, cap: "A penalty, the KL term, charges the policy for moving away from π0. It works like a leash, and a larger β makes the leash shorter." },
    ],
    draw(ctx, s, c, d) {
      const fade = (alpha, paint) => { if (alpha > 0.01) { ctx.globalAlpha = alpha; paint(); ctx.globalAlpha = 1; } };
      const box = (x, y, w, h, str, color, size) => { d.rect(x, y, w, h, c.bg, color, 2); d.text(str, x + w / 2, y + h / 2, { c: color, a: "center", w: 700, s: size }); };
      const note = (str, x, y, a, color) => d.text(str, x, y, { c: color || c.muted, s: 12, a: a || "center" });
      note("step 1", 16, 50, "left");
      box(72, 30, 158, 40, "pretrained model", c.ink, 13);
      d.arrow(230, 50, 292, 50, c.muted, 2);
      note("fine-tune", 261, 20);
      box(292, 30, 70, 40, "π0", c.blue);
      fade(s.p2, () => {
        d.arrow(362, 50, 437, 50, c.muted, 2);
        note("writes", 399, 20);
        box(437, 32, 50, 36, "A", c.green);
        box(495, 32, 50, 36, "B", c.ink);
        note("step 2", 626, 50, "right");
        d.arrow(491, 68, 491, 113, c.muted, 2);
        d.text("people pick A", 481, 91, { c: c.green, s: 12, a: "right", w: 700 });
        box(423, 115, 136, 36, "reward model", c.green);
      });
      // The link from π0 to the policy: first "a copy of", then the leash that keeps it near.
      fade(s.p3 * (1 - s.leash), () => {
        d.line(327, 72, 327, 208, c.muted, 2, [5, 5]);
        d.arrow(327, 206, 327, 229, c.muted, 2);
        note("starts as a copy", 317, 150, "right");
      });
      fade(s.leash, () => {
        d.line(327, 72, 327, 228, c.purple, 2.5, [6, 5]);
        d.dot(327, 72, 4, c.purple); d.dot(327, 228, 4, c.purple);
        d.text("KL penalty (β)", 317, 142, { c: c.purple, s: 13, a: "right", w: 700 });
        note("stay near π0", 317, 162, "right", c.purple);
      });
      fade(s.p3, () => {
        note("step 3", 16, 250, "left");
        box(277, 230, 100, 40, "policy πθ", c.orange);
        d.arrow(377, 250, 446, 250, c.muted, 2);
        note("writes", 411, 236);
        box(446, 230, 90, 40, "answer y", c.ink);
        d.arrow(491, 230, 491, 153, c.muted, 2);
        d.arrow(559, 133, 580, 133, c.green, 2);
        box(580, 118, 46, 30, "1.5", c.green);
        note("score", 603, 104, "center", c.green);
      });
      fade(s.upd, () => {
        d.line(603, 148, 603, 301, c.green, 2);
        d.line(603, 300, 326, 300, c.green, 2);
        d.arrow(327, 300, 327, 272, c.green, 2);
        note("PPO update: more like the high scorers", 465, 314, "center", c.green);
      });
    },
  });
})();

// Step-through: Bradley–Terry on the four example answers. The gap between two rewards is read
// off the sigmoid curve, the same picture as the bt-curve widget below it.
(function () {
  const R = [["A", 1.5, "correct, with code"], ["B", 0.6, "correct, no example"], ["C", -0.4, "long, hedges, half right"], ["D", -1.7, "wrong"]];
  const sig = (t) => 1 / (1 + Math.exp(-t));
  const RY = (r) => 158 - 54 * r; // a reward's height on the reward axis
  const GX = (g) => 442 + 43.5 * g, PY = (p) => 232 - 172 * p; // the curve: gap across, probability up
  Learn.demo(document.getElementById("demo-bt"), {
    height: 320,
    label: "Four answers on a reward axis, and the sigmoid curve that turns the gap between two of them into a probability",
    steps: [
      { s: { cmp: 0, other: 0.6, sh: 0, pick: 0, dir: 1 }, cap: "A reward model gives each answer one number. Here A (correct, with code) gets 1.5, B gets 0.6, C gets −0.4 and D (wrong) gets −1.7." },
      { s: { cmp: 1 }, cap: "Compare A and B. The gap is 1.5 − 0.6 = 0.9. Bradley–Terry puts the gap through the sigmoid, the curve on the right. At 0.9 the curve is 0.71 high, so σ(0.9) = 0.71. The model says people pick A 71% of the time and B the other 29%." },
      { s: { other: -1.7 }, cap: "Compare A and D. The gap is 1.5 − (−1.7) = 3.2, and σ(3.2) = 0.96. A bigger gap means the model is surer of the pick." },
      { s: { sh: 10 }, cap: "Add 10 to every reward. The gap is still 3.2, so the probability is still 0.96. Only the gap matters, so a reward of 0 means nothing on its own." },
      { s: { sh: 0, other: 0.6, pick: 1 }, cap: "Back to A and B. People pick A. The model gave that pick 0.71, so the loss is −log 0.71 = 0.34. The push is what's left, 0.29. It raises A's reward and lowers B's." },
      { s: { dir: -1 }, cap: "Now say people pick B. B is the winner, so the gap flips to 0.6 − 1.5 = −0.9. The model gave that pick only 0.29, so the loss is −log 0.29 = 1.24 and the push is 0.71. A surprise moves the rewards more." },
    ],
    draw(ctx, s, c, d) {
      const fade = (alpha, paint) => { if (alpha > 0.01) { ctx.globalAlpha = alpha; paint(); ctx.globalAlpha = 1; } };
      // Several strings on one line, each with its own color and weight: [[str, color, bold], ...].
      const run = (list, x, y, align) => {
        const widths = list.map(([str, , bold]) => { d.text("", 0, 0, { s: 13, w: bold ? 700 : 500 }); return ctx.measureText(str).width; });
        let at = align === "center" ? x - widths.reduce((sum, w) => sum + w, 0) / 2 : x;
        list.forEach(([str, color, bold], i) => { d.text(str, at, y, { c: color, s: 13, w: bold ? 700 : 500 }); at += widths[i]; });
      };
      const other = Math.abs(s.other - 0.6) < Math.abs(s.other + 1.7) ? "B" : "D";
      const aWins = s.dir > 0, win = aWins ? "A" : other, lose = aWins ? other : "A";
      const gap = s.dir * (1.5 - s.other), p = sig(gap);
      const yA = RY(1.5), yOther = RY(s.other);

      // The reward axis. It starts in the middle with a word about each answer, then moves left.
      const rx = 104 + 150 * (1 - s.cmp);
      d.text(s.sh > 0.5 ? "reward + 10" : "reward", rx, 14, { c: c.muted, s: 12, a: "center" });
      d.arrow(rx, 290, rx, 26, c.muted, 1.5);
      for (const [n, r, about] of R) {
        const y = RY(r), on = s.cmp > 0.5 && (n === "A" || n === other);
        const color = !on ? c.ink : n === win ? c.blue : c.orange;
        d.dot(rx, y, 7, color);
        d.text(n, rx - 74, y, { c: color, w: 700 });
        d.text(d.fmt(r + s.sh, 1), rx - 16, y, { c: on ? color : c.muted, s: 13, a: "right" });
        fade(1 - s.cmp, () => d.text(about, rx + 18, y, { c: c.ink, s: 13 }));
      }
      fade(s.cmp, () => {
        d.line(rx + 28, yA, rx + 28, yOther, c.ink, 2);
        d.line(rx + 22, yA, rx + 34, yA, c.ink, 2);
        d.line(rx + 22, yOther, rx + 34, yOther, c.ink, 2);
        d.text(`gap ${d.fmt(gap, 1)}`, rx + 40, (yA + yOther) / 2, { c: c.ink, s: 13, w: 700 });
      });
      // The push: arrows outside the gap, as long as the push. They point apart when the pick
      // raises the higher answer and together when it raises the lower one.
      fade(s.cmp * s.pick, () => {
        const x = rx + 28, len = 62 * (1 - p), y1 = yA - 5, y2 = yOther + 5;
        if (aWins) { d.arrow(x, y1, x, y1 - len, c.orange, 3); d.arrow(x, y2, x, y2 + len, c.orange, 3); }
        else { d.arrow(x, y1 - len, x, y1, c.orange, 3); d.arrow(x, y2 + len, x, y2, c.orange, 3); }
        d.text(`push ${d.fmt(1 - p, 2)}`, rx + 40, y1 - len / 2, { c: c.orange, s: 13, w: 700 });
        ctx.strokeStyle = c.blue; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(rx, aWins ? yA : yOther, 11, 0, 7); ctx.stroke();
        d.text(`people pick ${win}, ${aWins ? "as expected" : "a surprise"}`, 20, 304, { c: c.blue, s: 13, w: 700 });
        run([["loss = −log ", c.ink], [d.fmt(p, 2), c.blue], [" = ", c.ink], [d.fmt(-Math.log(p), 2), c.ink, 1],
          ["   push = ", c.ink], [d.fmt(1 - p, 2), c.orange, 1]], GX(0), 304, "center");
      });

      // The curve, with the gap marked along the bottom and the bar above it split into the
      // probability of each pick.
      fade(s.cmp, () => {
        const x0 = GX(-4), x1 = GX(4), x = GX(gap), y = PY(p);
        d.line(x0, PY(1), x1, PY(1), c.muted, 1, [4, 4]);
        d.line(x0, PY(0.5), x1, PY(0.5), c.line);
        d.line(GX(0), PY(0), GX(0), PY(1), c.line);
        d.line(x0, PY(0), x1, PY(0), c.muted, 1.5);
        for (const v of [0, 0.5, 1]) d.text(String(v), x0 - 8, PY(v), { c: c.muted, s: 12, a: "right" });
        for (const g of [-4, 0, 4]) if (g || Math.abs(gap) > 0.6) d.text(d.fmt(g, 0), GX(g), PY(0) + 16, { c: c.muted, s: 12, a: "center" });
        d.text("probability", x0, PY(1) - 14, { c: c.muted, s: 12 });
        d.text("reward gap", GX(0), PY(0) + 34, { c: c.muted, s: 12, a: "center" });
        ctx.strokeStyle = c.ink; ctx.lineWidth = 2; ctx.beginPath();
        for (let g = -4; g <= 4.001; g += 0.1) ctx.lineTo(GX(g), PY(sig(g)));
        ctx.stroke();
        d.line(GX(0), PY(0), x, PY(0), c.ink, 4);
        d.text(d.fmt(gap, 1), x, PY(0) + 16, { c: c.ink, s: 13, w: 700, a: "center" });
        d.line(x, PY(0), x, y, c.blue, 5);
        d.line(x, y, x, PY(1), c.orange, 5);
        d.dot(x, y, 6, c.blue);
        // Labels go where the curve isn't: the winner's on the right, the loser's on the left.
        const pLeft = x + 112 > 636, restRight = x - 112 < x0;
        d.text(`pick ${win} ${d.fmt(p, 2)}`, x + (pLeft ? -10 : 10), (PY(0) + y) / 2, { c: c.blue, s: 13, w: 700, a: pLeft ? "right" : "left" });
        const rest = `pick ${lose} ${d.fmt(1 - p, 2)}`;
        if (y - PY(1) > 24) d.text(rest, x + (restRight ? 10 : -10), (y + PY(1)) / 2, { c: c.orange, s: 13, w: 700, a: restRight ? "left" : "right" });
        else d.text(rest, Math.min(x, 584), PY(1) - 14, { c: c.orange, s: 13, w: 700, a: "center" });

        const paren = (r) => (r + s.sh < 0 ? `(${d.fmt(r + s.sh, 1)})` : d.fmt(r + s.sh, 1));
        run([["gap = ", c.ink], [d.fmt((aWins ? 1.5 : s.other) + s.sh, 1), c.blue], [" − ", c.ink], [paren(aWins ? s.other : 1.5), c.orange],
          [" = ", c.ink], [d.fmt(gap, 1), c.ink, 1], ["   σ(", c.ink], [d.fmt(gap, 1), c.ink, 1], [") = ", c.ink], [d.fmt(p, 2), c.blue, 1]], x0, 20);
      });
    },
  });
})();

// Step-through: the best policy is π0 reweighted by exp(reward / β), then divided by Z. The
// last two steps run it backward for A and B.
(function () {
  const R = [["A", 1.5], ["B", 0.6], ["C", -0.4], ["D", -1.7]], P0 = 0.25, BASE = 250, SC = 180;
  Learn.demo(document.getElementById("demo-dpo"), {
    height: 320,
    label: "Bars for four answers: π0's probabilities next to the best policy's, for different values of β",
    steps: [
      { s: { w: 0, z: 0, beta: 1, back: 0, same: 0 }, cap: "Pretend a prompt has only four possible answers and π0 gives each one 25%. The rewards are the same as before: 1.5, 0.6, −0.4 and −1.7." },
      { s: { w: 1 }, cap: "Multiply each 25% by e to the power of reward ÷ β. With β = 1, A's multiplier is e^1.5 = 4.48 and D's is e^−1.7 = 0.18. High rewards grow, low rewards shrink." },
      { s: { z: 1 }, cap: "The four products add up to 1.79, not 1. Divide each by that sum, called Z, and they are probabilities again. A now gets 63% and D gets 3%." },
      { s: { beta: 0.5 }, cap: "Lower β to 0.5. Leaving π0 now costs less, so the best policy leans harder on the reward. A gets 84% and D gets 0.1%." },
      { s: { beta: 4 }, cap: "Raise β to 4. Leaving π0 now costs a lot, so the best policy stays close to 25% each. A gets 35% and D gets 16%." },
      { s: { beta: 1, back: 1 }, cap: "DPO runs this backward, here with β = 1. A went from 25% to 62.6%, and log(62.6 ÷ 25) = 0.92. B went from 25% to 25.5%, and log(25.5 ÷ 25) = 0.02." },
      { s: { same: 1 }, cap: "Each log is that answer's reward minus the same number, log Z = 0.58. Subtract B's from A's and that number cancels. What's left is 0.92 − 0.02 = 0.9, the reward gap between A and B. Z dropped out." },
    ],
    draw(ctx, s, c, d) {
      const fade = (alpha, paint) => { if (alpha > 0.01) { ctx.globalAlpha = alpha; paint(); ctx.globalAlpha = 1; } };
      const prod = R.map(([, r]) => P0 * Math.exp(r / s.beta));
      const Z = prod.reduce((a, b) => a + b, 0);
      const prob = prod.map((v) => v / Z);
      const pct = (v, digits) => d.fmt(v * 100, digits) + "%";
      d.line(40, BASE, 480, BASE, c.muted, 1.5);
      R.forEach(([n, r], i) => {
        const x0 = 40 + i * 112;
        const group = i > 1 ? 1 - 0.65 * s.back : 1; // the last two steps are about A and B
        ctx.globalAlpha = group;
        d.rect(x0 + 10, BASE - P0 * SC, 36, P0 * SC, c.bg, c.blue, 2);
        d.text("25%", x0 + 28, BASE - P0 * SC - 12, { c: c.blue, s: 12, a: "center" });
        d.text(n, x0 + 49, 268, { c: c.ink, a: "center", w: 700 });
        d.text(`r = ${d.fmt(r, 1)}`, x0 + 49, 286, { c: c.green, s: 12, a: "center" });
        ctx.globalAlpha = group * s.w;
        if (s.w > 0.01) {
          const v = P0 + (prod[i] - P0) * s.w + (prob[i] - prod[i]) * s.z, h = v * SC;
          d.rect(x0 + 52, BASE - h, 36, h, c.orange);
          // First the multiplier (it comes from the reward, so green), then the new probability.
          if (s.z < 0.5) d.text("×" + d.fmt(Math.exp(r / s.beta), 2), x0 + 70, BASE - h - 12, { c: c.green, s: 12, a: "center", w: 700 });
          else d.text(pct(prob[i], prob[i] < 0.01 || (s.back > 0.5 && i < 2) ? 1 : 0), x0 + 70, BASE - h - 12, { c: c.orange, s: 12, a: "center", w: 700 });
        }
        ctx.globalAlpha = 1;
      });
      d.panel(c, 496, 30, 132, 156);
      d.text(`β = ${d.fmt(s.beta, 1)}`, 510, 54, { c: c.purple, s: 16, w: 700 });
      fade(s.z, () => d.text(`Z = ${d.fmt(Z, 2)}`, 510, 80, { c: c.ink }));
      fade(s.same, () => d.text(`log Z = ${d.fmt(Math.log(Z), 2)}`, 510, 102, { c: c.ink, s: 13 }));
      d.rect(510, 126, 12, 12, c.bg, c.blue, 2);
      d.text("π0", 530, 132, { c: c.blue, s: 12 });
      fade(s.w, () => {
        d.rect(510, 152, 12, 12, c.orange);
        d.text(s.z < 0.5 ? "product" : "best policy", 530, 158, { c: c.orange, s: 12 });
      });
      // Backward: log(new ÷ old) for A and B, lined up in columns so the two rows can be subtracted.
      if (s.back > 0.01) {
        const logs = [Math.log(prob[0] / P0), Math.log(prob[1] / P0)], plain = { s: 13 }, bold = { s: 13, w: 700 };
        let end = 56;
        [46, 70].forEach((y, i) => {
          ctx.globalAlpha = s.back;
          let x = 56 + d.parts([[R[i][0].padEnd(7), c.ink]], 56, y, bold);
          x += d.parts([["log(", c.ink], [pct(prob[i], 1), c.orange], [" ÷ ", c.ink], ["25%", c.blue], [") = ", c.ink]], x, y, plain);
          x += d.parts([[d.fmt(logs[i], 2), c.ink]], x, y, bold);
          ctx.globalAlpha = s.back * s.same;
          end = x + d.parts([[" = ", c.ink], [d.fmt(R[i][1], 1), c.green], [" − ", c.ink], [d.fmt(Math.log(Z), 2), c.ink]], x, y, plain);
        });
        d.line(56, 84, end, 84, c.muted, 1);
        let x = 56 + d.parts([["A − B".padEnd(26), c.ink]], 56, 98, bold);
        x += d.parts([[d.fmt(logs[0] - logs[1], 2).padEnd(4), c.ink]], x, 98, bold);
        d.parts([[" = ", c.ink], ["1.5", c.green], [" − ", c.ink], ["0.6", c.green]], x, 98, plain);
        ctx.globalAlpha = 1;
      }
    },
  });
})();
