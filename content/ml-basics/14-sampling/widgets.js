// Unit 14: temperature, top-k and top-p over a fixed next-token distribution, plus 20 draws.
// Colors across the unit: blue is a probability, orange is a token that got picked, and
// purple is a setting (T, k, the top-p threshold).
(function () {
  const figure = document.getElementById("sampler");
  if (!figure) return;
  const { svg, stage, controls, slider, buttons, button, readout, fmt, reducedMotion } = Learn;

  // The same eight candidates and logits as the text, after "The cat sat on the".
  const tokens = ["mat", "floor", "bed", "couch", "roof", "table", "dog", "moon"];
  const logits = [3.0, 2.3, 1.9, 1.4, 0.8, 0.3, -0.5, -1.5];
  const DRAWS = 20;
  // The widget opens on the worked example: top-p 0.9 at T = 1, and the 20 draws it prints
  // (as indices into `tokens`).
  const OPEN = { T: 1, k: 8, topP: 0.9 };
  const WORKED = [1, 0, 0, 0, 2, 3, 1, 1, 1, 3, 2, 0, 2, 0, 1, 0, 2, 1, 0, 0];

  const width = 720, rows = 18, ROW = Learn.ROW;
  const header = 2 * ROW;            // band for the column labels
  const pitch = 2 * ROW;             // per token: a bar with a row of blocks under it
  const barX = 110, barMax = 520;    // a bar of length barMax is probability 1
  const block = barMax / DRAWS;      // one draw is 1/20, so 20 blocks are as wide as probability 1
  const rowY = (i) => header + pitch * (i + 0.5);

  const root = stage(figure, { rows, width });
  root.setAttribute("aria-label", "Probability bars for eight candidate next tokens, with cut tokens greyed out and one block per draw under each bar");
  svg("text", { x: 0, y: header / 2, "dominant-baseline": "central", class: "muted", text: "token" }, root);
  svg("text", { x: barX, y: header / 2, "dominant-baseline": "central", class: "blue", text: "probability" }, root);
  svg("rect", { x: barX + 226, y: header / 2 - 5, width: block - 2, height: 9, class: "orange", fill: "currentColor" }, root);
  svg("text", { x: barX + 226 + block + 6, y: header / 2, "dominant-baseline": "central", class: "orange", text: "= one draw" }, root);
  svg("text", { x: barX + barMax, y: header / 2, "dominant-baseline": "central", "text-anchor": "end", class: "muted", text: "100%" }, root);
  svg("line", { x1: barX + barMax, y1: header - 6, x2: barX + barMax, y2: rows * ROW, class: "thin", style: "stroke: var(--demo-line)" }, root);

  const rowsUI = tokens.map((token, i) => {
    const y = rowY(i);
    const group = svg("g", {}, root);
    const label = svg("text", { x: 0, y, "dominant-baseline": "central", text: token }, group);
    // Faint bar: probability after temperature, before any cut. Solid bar: what actually gets sampled.
    // The tick on a kept token's bar marks where it ended before renormalizing.
    const before = svg("rect", { x: barX, y: y - 13, height: 14, class: "muted", style: "opacity: 0.45", fill: "currentColor" }, group);
    const after = svg("rect", { x: barX, y: y - 13, height: 14, class: "blue", fill: "currentColor" }, group);
    const tick = svg("line", { y1: y - 17, y2: y + 5, class: "ink" }, group);
    const value = svg("text", { y: y - 8, "dominant-baseline": "central" }, group);   // clear of the blocks at phone text size
    const blocks = svg("g", { class: "orange" }, group);
    return { y, label, before, after, tick, value, blocks };
  });

  const out = readout(figure);
  const ctl = controls(figure);
  const btns = buttons(figure);

  function softmax(values) {
    const m = Math.max(...values);
    const e = values.map((v) => Math.exp(v - m));
    const s = e.reduce((a, b) => a + b, 0);
    return e.map((v) => v / s);
  }

  // Temperature, then top-k, then top-p on what top-k left. Tokens are already sorted by logit.
  function distribution(T, k, topP) {
    const p = softmax(logits.map((z) => z / T));
    const keep = p.map((_, i) => i < k);
    let mass = 0;
    for (let i = 0; i < k; i++) mass += p[i];
    let running = 0;
    for (let i = 0; i < k; i++) {
      if (topP < 1 && running >= topP - 1e-9) keep[i] = false;   // the set already reached p (top-p 1 cuts nothing)
      running += p[i] / mass;
    }
    const kept = p.map((v, i) => (keep[i] ? v : 0));
    const keptMass = kept.reduce((a, b) => a + b, 0);
    return { p, keep, keptMass, q: kept.map((v) => v / keptMass) };
  }

  // A draw is a random number u between 0 and 1. Walk down q until the running total passes u.
  function pick(q, u) {
    let i = 0;
    while (i < q.length - 1 && (u -= q[i]) >= 0) i++;
    while (q[i] === 0) i--;            // guard against rounding landing on a cut token
    return i;
  }

  // Random numbers that land on the worked example's 20 tokens under the opening settings.
  function openingRolls() {
    const { q } = distribution(OPEN.T, OPEN.k, OPEN.topP);
    const count = tokens.map((_, i) => WORKED.filter((w) => w === i).length);
    const seen = tokens.map(() => 0);
    return WORKED.map((i) => {
      const below = q.slice(0, i).reduce((a, b) => a + b, 0);
      return below + q[i] * (seen[i]++ + 0.5) / count[i];
    });
  }

  // 49%, 9.0%, and one decimal near the ends so 99.9% doesn't read as 100%.
  const percent = (v) => (v < 0.0005 ? "<0.1%" : `${fmt(100 * v, v < 0.095 || (v > 0.995 && v < 0.99995) ? 1 : 0)}%`);

  let { T, k, topP } = OPEN;
  let rolls = openingRolls();   // the 20 random numbers behind the current draws
  let shown = DRAWS;            // how many of them are on screen (fewer while a batch is being drawn)
  let pending = 0;              // timer of a batch still being drawn

  function draw() {
    const { p, keep, keptMass, q } = distribution(T, k, topP);
    const picks = rolls.slice(0, shown).map((u) => pick(q, u));
    const tally = tokens.map(() => 0);
    for (const i of picks) tally[i]++;
    rowsUI.forEach((row, i) => {
      row.before.setAttribute("width", p[i] * barMax);
      row.after.setAttribute("width", q[i] * barMax);
      const tickX = barX + p[i] * barMax;
      row.tick.setAttribute("x1", tickX);
      row.tick.setAttribute("x2", tickX);
      // Hide the tick when renormalizing barely moves the bar (nothing cut, or a sliver).
      row.tick.style.display = keep[i] && (q[i] - p[i]) * barMax > 2 ? "" : "none";
      row.value.setAttribute("x", barX + Math.max(p[i], q[i]) * barMax + 8);
      row.value.textContent = keep[i] ? percent(q[i]) : "cut";
      row.value.setAttribute("class", keep[i] ? "ink" : "muted");
      row.label.setAttribute("class", keep[i] ? "ink" : "muted");
      row.label.style.opacity = keep[i] ? 1 : 0.6;
      row.blocks.replaceChildren();
      for (let n = 0; n < tally[i]; n++) {
        svg("rect", { x: barX + n * block, y: row.y + 5, width: block - 2, height: 9, fill: "currentColor" }, row.blocks);
      }
    });
    const nKept = keep.filter(Boolean).length;
    // The picks in order, broken into lines of at most 38 characters so they fit a phone-width readout.
    // Twenty picks almost never need a fourth line, so the readout keeps its height and the
    // sliders below it stay put while one is dragged.
    const lines = [[]];
    let used = -1;
    picks.forEach((i) => {
      if (used + 1 + tokens[i].length > 38) { lines.push([]); used = -1; }
      lines[lines.length - 1].push(tokens[i]);
      used += 1 + tokens[i].length;
    });
    while (lines.length < 3) lines.push([]);
    out.innerHTML =
      `<span class="blue">kept <b>${nKept}</b> of 8</span>, which held ${keptMass > 0.9995 ? "1" : fmt(keptMass, 3)}. Draws:\n` +
      lines.map((words) => `<span class="orange">${words.join(" ") || "\u00a0"}</span>`).join("\n");
  }

  function stopBatch() {
    clearTimeout(pending);
    pending = 0;
    shown = DRAWS;
  }

  function drawAgain() {
    stopBatch();
    rolls = Array.from({ length: DRAWS }, Math.random);
    if (reducedMotion) { draw(); return; }
    // One draw every 60 ms so you can watch the blocks build up.
    shown = 0;
    const next = () => {
      shown++;
      draw();
      pending = shown < DRAWS ? setTimeout(next, 60) : 0;
    };
    next();
  }

  // A slider keeps the same 20 random numbers and shows which tokens they pick under the new settings.
  function changed() {
    stopBatch();
    draw();
  }

  const short = (v) => String(Number(v.toFixed(2)));   // 1, 0.5, 0.85
  const tControl = slider(ctl, { label: "temperature T", min: 0.1, max: 3, step: 0.05, value: T, format: short }, (v) => { T = v; changed(); });
  const kControl = slider(ctl, { label: "top-k", min: 1, max: 8, step: 1, value: k, format: (v) => String(v) }, (v) => { k = v; changed(); });
  const pControl = slider(ctl, { label: "top-p", min: 0.05, max: 1, step: 0.01, value: topP, format: short }, (v) => { topP = v; changed(); });
  // On a phone each slider row sizes its own label column. Give all three the longest label's
  // width so the tracks line up.
  for (const control of [tControl, kControl, pControl]) control.input.previousElementSibling.style.minWidth = "13ch";

  button(btns, "Draw again", drawAgain);
  button(btns, "Reset", () => {
    rolls = openingRolls();
    tControl.set(OPEN.T);
    kControl.set(OPEN.k);
    pControl.set(OPEN.topP);
  });
})();

// Step-through: the generation loop. Run the model, pick a token, append it, run again.
(function () {
  const context = ["The", "cat", "sat", "on", "the"];
  const first = [["mat", 0.444], ["floor", 0.221], ["bed", 0.148], ["couch", 0.090]]; // from the unit's table
  // What might follow "mat". Made up, like the picks in the figure below the demo, so it shows no numbers.
  const second = [[".", 0.5], [",", 0.21], ["and", 0.12], ["in", 0.06]];
  const slotX = (i) => 20 + i * 72;
  const BOX_Y = 28, ROW0 = 146;       // top of the context boxes; first row of the probability list
  Learn.demo(document.getElementById("demo-loop"), {
    height: 292,
    label: "A prompt goes into the model, the model gives probabilities, one token is picked and appended to the prompt",
    steps: [
      { s: { run: 0, m: 0, pick: 0, mv: 0, o: 0, again: 0, dot: 0 }, cap: "The prompt is 5 tokens: The cat sat on the. The ? is token 6, which nobody knows yet. The grey arrows are the loop the tokens are about to go around." },
      { s: { run: 1, m: 1 }, cap: "Run the model on all 5 tokens. Softmax turns the last position's logits into p, one probability per candidate for token 6: mat 0.444, floor 0.221, bed 0.148, and so on." },
      { s: { m: 0, pick: 1 }, cap: "The decoding strategy picks one token from that list. Here it picks mat. The model only made the list. The picking rule sits outside the model." },
      { s: { mv: 1, o: 1 }, cap: "Append mat to the context. The context is now 6 tokens long, and token 7 is the next unknown." },
      { s: { again: 1, m: 1, o: 0 }, cap: "Run the model again, this time on all 6 tokens. It makes a fresh list of probabilities for token 7." },
      { s: { m: 0, o: 1, dot: 1 }, cap: "The strategy picks again (say, a period) and appends it. That was 2 forward passes for 2 new tokens, so each new token costs one forward pass. The loop ends at an end-of-text token or a length limit." },
    ],
    draw(ctx, s, c, d) {
      const size = (token) => (/^[.,]$/.test(token) ? 22 : 14);   // a lone "." or "," needs to be bigger to be seen
      const box = (label, x, y, color, dash) => {
        ctx.setLineDash(dash || []);
        d.rect(x, y, 64, 34, c.bg, color, 2);
        ctx.setLineDash([]);
        d.text(label, x + 32, y + 17, { c: color, a: "center", w: 700, s: size(label) });
      };
      // Paint a part of the loop in grey, then again in `color` at strength `on`: a part lights up while it is in use.
      const lit = (on, color, paint) => {
        paint(c.muted);
        if (on > 0.02) { ctx.globalAlpha = on; paint(color); ctx.globalAlpha = 1; }
      };

      // The context, with a dashed slot for the token nobody knows yet.
      d.text("context", 20, 14, { c: c.muted, s: 13 });
      context.forEach((token, i) => box(token, slotX(i), BOX_Y, c.ink));
      [[5, 1 - s.mv], [6, s.mv * (1 - s.dot)], [7, s.dot]].forEach(([slot, alpha]) => {
        if (alpha < 0.02) return;
        ctx.globalAlpha = alpha;
        box("?", slotX(slot), BOX_Y, c.muted, [5, 4]);
        ctx.globalAlpha = 1;
      });

      // Into the model: a bracket under every token of the context, and an arrow down.
      const fed = 5 + s.again;
      lit(s.m, c.blue, (color) => {
        const end = slotX(fed - 1) + 64;
        d.line(20, 68, end, 68, color, 2);
        d.line(21, 63, 21, 68, color, 2);
        d.line(end - 1, 63, end - 1, 68, color, 2);
        d.arrow(130, 69, 130, 146, color, 2.5);
        d.text(`${Math.round(fed)} tokens in`, 118, 106, { c: color, s: 13, a: "right" });
        d.arrow(204, 180, 254, 180, color, 2.5);
      });
      d.rect(60, 150, 140, 60, c.soft, c.ink, 2);
      if (s.m > 0.02) { ctx.globalAlpha = s.m; d.rect(60, 150, 140, 60, null, c.blue, 2); ctx.globalAlpha = 1; }
      d.text("model", 130, 172, { c: c.ink, s: 16, a: "center", w: 700 });
      d.text("(unit 13)", 130, 193, { c: c.muted, s: 12, a: "center" });
      d.parts([["forward passes: ", c.muted], [String(Math.round(s.run) + Math.round(s.again)), c.ink]], 130, 232, { a: "center", w: 700 });

      // Out of the model: the list of probabilities. Dashed and empty until the model has run.
      d.text(`p for token ${6 + Math.round(s.again)}`, 262, 104, { c: c.muted, s: 13 });
      if (s.run < 0.98) {
        ctx.globalAlpha = 1 - s.run;
        ctx.setLineDash([5, 4]);
        d.rect(260, 118, 360, 160, null, c.muted, 2);
        ctx.setLineDash([]);
      }
      ctx.globalAlpha = s.run;
      d.rect(260, 118, 360, 160, null, c.ink, 2);
      const list = (items, alpha, picked, more) => {
        if (alpha < 0.02) return;
        items.forEach(([token, p], j) => {
          const y = ROW0 + j * 28, on = j === 0 ? picked : 0;
          ctx.globalAlpha = alpha * (1 - on);
          d.text(token, 276, y, { c: c.ink, w: 700, s: size(token) });
          ctx.globalAlpha = alpha * on;
          d.text(token, 276, y, { c: c.orange, w: 700, s: size(token) });
          ctx.globalAlpha = alpha;
          d.rect(340, y - 8, 300 * p, 16, c.blue);
          if (items === first) d.text(p.toFixed(3), 348 + 300 * p, y, { c: c.ink, s: 13 });
        });
        d.text(more, 276, ROW0 + 4 * 28, { c: c.muted, s: 13 });
        ctx.globalAlpha = alpha * picked;
        d.rect(266, ROW0 - 14, 348, 28, null, c.orange, 2);
        d.text("picked", 606, ROW0, { c: c.orange, s: 13, w: 700, a: "right" });
      };
      list(first, s.run * (1 - s.again), s.pick, "… and 4 more");
      list(second, s.again, s.dot, "… and more");
      ctx.globalAlpha = 1;

      // Back to the context: the picked token goes into the open slot.
      const target = slotX(5 + s.again) + 32;
      lit(s.o, c.orange, (color) => {
        d.arrow(target, 114, target, 66, color, 2.5);
        d.text("append", target + 10, 92, { c: color, s: 13 });
      });
      const fly = (label, slot, t) => {
        if (t < 0.02) return;
        ctx.globalAlpha = Math.min(1, t * 4);
        box(label, 270 + (slotX(slot) - 270) * t, ROW0 - 17 + (BOX_Y - ROW0 + 17) * t, c.orange);
        ctx.globalAlpha = 1;
      };
      fly("mat", 5, s.mv);
      fly(".", 6, s.dot);
    },
  });
})();

// Step-through: temperature sharpens or flattens the bars; the order stays.
(function () {
  // The unit's eight candidates and a softmax with temperature.
  const demoTokens = ["mat", "floor", "bed", "couch", "roof", "table", "dog", "moon"];
  const demoLogits = [3.0, 2.3, 1.9, 1.4, 0.8, 0.3, -0.5, -1.5];
  const demoSoftmax = (T) => {
    const e = demoLogits.map((z) => Math.exp((z - demoLogits[0]) / T));
    const total = e.reduce((a, b) => a + b, 0);
    return e.map((v) => v / total);
  };
  const base = demoSoftmax(1), X0 = 96, W = 400;
  const rowY = (i) => 78 + i * 28;
  const p3 = (v) => (v < 0.0005 ? "<0.001" : v.toFixed(3));   // three places, like the unit's table
  Learn.demo(document.getElementById("demo-temperature"), {
    height: 296,
    label: "Probability bars for eight candidate tokens as the temperature changes",
    steps: [
      { s: { T: 1, ord: 0 }, cap: "At T = 1 you get the model's own distribution. mat has 0.444, floor has 0.221 and moon has 0.005. The bracket compares the top two. mat is 2.01 times as likely as floor." },
      { s: { T: 0.5 }, cap: "Lower T to 0.5. The top bar grows and the others shrink. mat climbs to 0.706 and floor drops to 0.174. mat is now 4.06 times as likely as floor." },
      { s: { T: 2 }, cap: "Raise T to 2. The bars even out. mat falls to 0.278 and moon rises to 0.029. mat is only 1.42 times as likely as floor." },
      { s: { T: 0.1 }, cap: "Push T down to 0.1. mat takes 0.999 of the probability, so nearly every draw picks it. That is why T = 0 is taken to mean greedy decoding." },
      { s: { T: 1, ord: 1 }, cap: "Back to T = 1. Through every change the bars stayed in the same order, 1 to 8. Temperature changes how far apart the tokens are. It can't change which one is ahead." },
    ],
    draw(ctx, s, c, d) {
      const p = demoSoftmax(s.T);
      d.text(`T = ${d.fmt(s.T, 2)}`, 20, 26, { c: c.purple, s: 20, w: 700 });
      d.text(s.T < 0.95 ? "less than 1: sharper" : s.T > 1.05 ? "more than 1: flatter" : "the model's own distribution", 150, 27, { c: c.ink, w: 700 });
      const end = (i) => X0 + W * Math.max(p[i], base[i]);   // where a row's bar or tick stops, whichever is further
      demoTokens.forEach((token, i) => {
        const y = rowY(i);
        if (s.ord > 0.02) {
          ctx.globalAlpha = s.ord;
          d.text(String(i + 1), 14, y, { c: c.ink, s: 13, w: 700 });
          ctx.globalAlpha = 1;
        }
        d.text(token, 36, y, { c: c.ink });
        d.rect(X0, y - 9, W * p[i], 18, c.blue);
        d.line(X0 + W * base[i], y - 12, X0 + W * base[i], y + 12, c.ink, 2);
        d.text(p3(p[i]), end(i) + 10, y, { c: c.ink, s: 13 });
      });
      d.line(X0, 60, X0, rowY(7) + 14, c.muted, 1.5);
      // Name the ticks on the top one, once the bars have moved away from them.
      const moved = d.clamp(Math.abs(s.T - 1) * 5, 0, 1);
      if (moved > 0.02) {
        ctx.globalAlpha = moved;
        d.text("bar at T = 1", X0 + W * base[0], 56, { c: c.muted, s: 12, a: "center" });
        ctx.globalAlpha = 1;
      }
      // A bracket joining mat and floor: how many times as likely mat is.
      const ratio = Math.exp((demoLogits[0] - demoLogits[1]) / s.T);
      const bx = end(0) + 72, y0 = rowY(0), y1 = rowY(1);
      d.line(end(0) + 62, y0, bx, y0, c.muted, 1.5);
      d.line(end(1) + 62, y1, bx, y1, c.muted, 1.5);
      d.line(bx, y0, bx, y1, c.muted, 1.5);
      d.text(`${d.fmt(ratio, ratio < 100 ? 2 : 0)}×`, bx + 8, (y0 + y1) / 2, { c: c.ink, w: 700 });
    },
  });
})();

// Step-through: top-k and top-p cut the tail, then the kept bars are renormalized.
// The bars are laid end to end, so the right end of a bar is the running total.
(function () {
  // The unit's eight candidates and a softmax with temperature.
  const demoTokens = ["mat", "floor", "bed", "couch", "roof", "table", "dog", "moon"];
  const demoLogits = [3.0, 2.3, 1.9, 1.4, 0.8, 0.3, -0.5, -1.5];
  const demoSoftmax = (T) => {
    const e = demoLogits.map((z) => Math.exp((z - demoLogits[0]) / T));
    const total = e.reduce((a, b) => a + b, 0);
    return e.map((v) => v / total);
  };
  const NAME = 20, VALUE = 80, X0 = 134, W = 466, THRESHOLD = 0.9, K = 3;
  const x = (v) => X0 + W * v;          // where a running total of v sits
  const rowY = (i) => 84 + i * 28, TOTAL_Y = 326;
  const p3 = (v) => (v > 0.9995 ? "1" : v.toFixed(3));   // three places, like the unit's table
  Learn.demo(document.getElementById("demo-cut"), {
    height: 348,
    label: "Eight probability bars laid end to end, with the least likely tokens cut by top-k or top-p and the kept bars stretched to add up to 1",
    steps: [
      { s: { T: 1, rule: "none", cut: 0, norm: 0 }, cap: "Start from the model's distribution at T = 1, most likely first. Each bar starts where the one above it stopped, so the bars make stairs and the right end of a bar is the running total. The stairs end at 1." },
      { s: { rule: "k", cut: 1 }, cap: "Top-k with k = 3 keeps the 3 most likely tokens: mat, floor and bed. Their stairs only reach 0.813. The other five are cut." },
      { s: { norm: 1 }, cap: "Now renormalize. Divide each kept probability by 0.813. The bars stretch to 0.547, 0.271 and 0.182, so the stairs reach 1 again. The ratios between the bars stay the same." },
      { s: { rule: "p", norm: 0 }, cap: "Now use top-p with a threshold of 0.9 instead. Walk down the stairs: 0.444, 0.665, 0.813, 0.903. The fourth bar is the first to reach the 0.9 line, so top-p keeps four." },
      { s: { norm: 1 }, cap: "Renormalize by the kept total, 0.903. The four bars become 0.492, 0.244, 0.164 and 0.099." },
      { s: { T: 2, norm: 0 }, cap: "Raise the temperature to 2 and cut again. The bars are more even, so the stairs climb more slowly. Now it takes six tokens to reach 0.9 (their total is 0.923). Top-k would still keep exactly 3." },
    ],
    draw(ctx, s, c, d) {
      const p = demoSoftmax(s.T);
      const cum = [];
      p.reduce((sum, v, i) => (cum[i] = sum + v), 0);
      let keep = 8;
      if (s.rule === "k") keep = K;
      if (s.rule === "p") keep = cum.findIndex((v) => v >= THRESHOLD - 1e-9) + 1;
      const total = cum[keep - 1];
      const stretch = 1 + s.norm * (1 / total - 1);   // renormalizing multiplies every kept bar by this

      // The settings, and the renormalizing step once it happens.
      d.text(`T = ${d.fmt(s.T, 1)}`, NAME, 24, { c: c.purple, w: 700 });
      const rule = s.rule === "k" ? "top-k, k = 3" : s.rule === "p" ? "top-p, threshold 0.9" : "no cut";
      const ruleWidth = d.parts([[rule, c.purple]], X0, 24, { w: 700 });
      if (s.norm > 0.02 && keep < 8) {
        ctx.globalAlpha = s.norm;
        d.text(`then every kept bar ÷ ${p3(total)}`, X0 + ruleWidth + 16, 24, { c: c.ink });
        ctx.globalAlpha = 1;
      }

      // The scale for the running total: 0 on the left, 1 on the right.
      d.text("0", x(0), 52, { c: c.muted, s: 13, a: "center" });
      d.text("running total", x(0) + 16, 52, { c: c.muted, s: 13 });
      d.text("1", x(1), 52, { c: c.muted, s: 13, a: "center" });
      d.line(x(0), 64, x(0), TOTAL_Y + 14, c.muted, 1.5);
      d.line(x(1), 64, x(1), TOTAL_Y - 20, c.muted, 1);
      // The top-p threshold applies to the running total before renormalizing, so it fades when the bars stretch.
      const line = s.rule === "p" ? 1 - s.norm : 0;
      if (line > 0.02) {
        ctx.globalAlpha = line;
        d.line(x(THRESHOLD), 64, x(THRESHOLD), TOTAL_Y + 14, c.purple, 1.5, [6, 5]);
        d.text("0.9", x(THRESHOLD), 52, { c: c.purple, s: 13, w: 700, a: "center" });
        ctx.globalAlpha = 1;
      }

      demoTokens.forEach((token, i) => {
        const y = rowY(i), kept = i < keep, scale = kept ? stretch : 1;
        const from = (i ? cum[i - 1] : 0) * scale, to = cum[i] * scale;
        ctx.globalAlpha = kept ? 1 : 1 - 0.45 * s.cut;
        d.text(token, NAME, y, { c: kept ? c.ink : c.muted });
        d.text(kept ? p3(p[i] * stretch) : s.cut > 0.5 ? "cut" : p3(p[i]), VALUE, y, { c: kept ? c.ink : c.muted, s: 13 });
        // A cut bar fades out for good once the kept ones are renormalized: its probability is 0.
        ctx.globalAlpha = kept ? 1 : (1 - 0.55 * s.cut) * (1 - s.norm);
        d.rect(x(from), y - 9, W * (to - from), 18, kept ? c.blue : c.muted);
        // A thin step down to the next bar of the same kind.
        if (i < 7 && (i + 1 < keep) === kept) d.line(x(to), y + 9, x(to), y + 19, c.muted, 1);
        ctx.globalAlpha = 1;
      });
      if (keep < 8) {
        ctx.globalAlpha = s.cut;
        d.line(NAME, rowY(keep) - 14, x(1) + 20, rowY(keep) - 14, c.purple, 1.5, [6, 5]);
        ctx.globalAlpha = 1;
      }

      // The kept bars again, pushed together into one: their total.
      d.line(NAME, TOTAL_Y - 20, x(1) + 20, TOTAL_Y - 20, c.ink, 1.5);
      d.text("total", NAME, TOTAL_Y, { c: c.ink, w: 700 });
      d.text(p3(total * stretch), VALUE, TOTAL_Y, { c: c.ink, s: 13, w: 700 });
      d.rect(x(0), TOTAL_Y - 9, W * total * stretch, 18, c.blue);
      for (let i = 0; i < keep - 1; i++) d.line(x(cum[i] * stretch), TOTAL_Y - 9, x(cum[i] * stretch), TOTAL_Y + 9, c.bg, 2);
      if (line > 0.02) {
        ctx.globalAlpha = line;
        d.text("≥ 0.9", x(total * stretch) + 10, TOTAL_Y, { c: c.purple, s: 13, w: 700 });
        ctx.globalAlpha = 1;
      }
    },
  });
})();
