// Unit 13: the transformer block. One color per thing in every figure: a token's vector (the
// stream) is blue, what attention adds is orange, what the MLP adds is green, layer norm is cyan
// and position vectors are purple.

// Widget: a tiny two-block, pre-norm transformer with random weights runs on four tokens in this
// script. Each row shows every token's vector after one more sublayer has added to it.
(function () {
  const figure = document.getElementById("residual-stream");
  if (!figure) return;
  const { svg, stage, controls, slider, buttons, button, readout, loop, fmt } = Learn;

  // The model ----------------------------------------------------------------------------
  const tokens = ["the", "cat", "sat", "on"];
  const n = tokens.length, d = 8, dff = 32, blocks = 2;

  // Seeded random numbers so every reader sees the same model.
  let seed = 8;
  const uniform = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const normal = () => Math.sqrt(-2 * Math.log(1 - uniform())) * Math.cos(2 * Math.PI * uniform());
  const matrix = (rows, cols, std) => Array.from({ length: rows }, () => Array.from({ length: cols }, () => std * normal()));

  // x is a vector (length = rows of W); returns x W.
  const times = (x, W) => W[0].map((_, c) => x.reduce((s, xi, r) => s + xi * W[r][c], 0));
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const layerNorm = (x) => {
    const mean = x.reduce((s, v) => s + v, 0) / x.length;
    const variance = x.reduce((s, v) => s + (v - mean) ** 2, 0) / x.length;
    return x.map((v) => (v - mean) / Math.sqrt(variance + 1e-5)); // gamma = 1, beta = 0
  };

  const E = matrix(n, d, 0.6); // one embedding row per token in this sentence
  const P = matrix(n, d, 0.6); // one position row per position
  const layers = Array.from({ length: blocks }, () => ({
    WQ: matrix(d, d, 0.5), WK: matrix(d, d, 0.5), WV: matrix(d, d, 0.35), WO: matrix(d, d, 0.22),
    W1: matrix(d, dff, 0.35), W2: matrix(dff, d, 0.15),
  }));

  // states[k][i] = token i's vector after k sublayers.
  const states = [E.map((e, i) => add(e, P[i]))];
  const weights = [null]; // attention weights for attention sublayers, weights[k][i][j]
  for (const L of layers) {
    let h = states[states.length - 1];
    const x = h.map(layerNorm);
    const q = x.map((v) => times(v, L.WQ)), k = x.map((v) => times(v, L.WK)), v = x.map((u) => times(u, L.WV));
    const w = q.map((qi, i) => {
      const s = k.slice(0, i + 1).map((kj) => qi.reduce((sum, a, c) => sum + a * kj[c], 0) / Math.sqrt(d));
      const top = Math.max(...s);
      const e = s.map((z) => Math.exp(z - top));
      const total = e.reduce((a, b) => a + b, 0);
      return e.map((z) => z / total);
    });
    const attn = w.map((wi) => times(wi.reduce((acc, a, j) => add(acc, v[j].map((u) => a * u)), new Array(d).fill(0)), L.WO));
    weights.push(w);
    h = h.map((hi, i) => add(hi, attn[i]));
    states.push(h);

    const mlp = h.map((hi) => times(times(layerNorm(hi), L.W1).map((u) => Math.max(0, u)), L.W2));
    weights.push(null);
    states.push(h.map((hi, i) => add(hi, mlp[i])));
  }
  const stages = states.length; // 5: embeddings, then 2 blocks × (attention, MLP)
  const isAttn = (k) => Boolean(weights[k]);
  const colorOf = (k) => (k === 0 ? "blue" : isAttn(k) ? "orange" : "green");
  // The text's names for what each row adds: h_top = h₀ + a₁ + m₁ + a₂ + m₂.
  const symbols = ["h₀", "a₁", "m₁", "a₂", "m₂"];

  // The drawing ----------------------------------------------------------------------------
  const width = 720, rows = 22, height = rows * Learn.ROW;
  const left = 150, colWidth = (width - left) / n; // the label column fits "attention" on a phone
  const pitch = 15, barWidth = 11;
  const amp = 22;
  // The gap under an attention row is tall, so the lines it draws between columns can be seen.
  const gapAttn = 48, gapMlp = 24;
  const rowYs = [height - 30 - amp];
  for (let k = 1; k < stages; k++) rowYs.push(rowYs[k - 1] - 2 * amp - (isAttn(k) ? gapAttn : gapMlp));
  const rowY = (k) => rowYs[k]; // baseline of stage row k
  const colX = (i) => left + colWidth * (i + 0.5);
  const barX = (i, j) => colX(i) - (pitch * d) / 2 + j * pitch + (pitch - barWidth) / 2;
  const maxAbs = Math.max(...states.flat(2).map(Math.abs));
  const scale = amp / maxAbs;
  const laneTop = 6;

  const root = stage(figure, { rows, width });
  root.setAttribute("aria-label", "Four token vectors drawn as bar charts, one row per sublayer, each row adding to the one below");

  for (let i = 0; i < n; i++) {
    // The lane each token's vector travels up.
    const x = colX(i);
    svg("line", { x1: x, y1: rowY(0) + amp, x2: x, y2: laneTop + 8, class: "muted faint thin" }, root);
    svg("polygon", { points: `${x},${laneTop} ${x - 5},${laneTop + 10} ${x + 5},${laneTop + 10}`, class: "muted faint" }, root);
  }
  for (let k = 0; k < stages; k++) {
    svg("line", { x1: left, y1: rowY(k), x2: width, y2: rowY(k), class: "muted faint thin" }, root);
    // Row labels: the block on one line and the sublayer under it, in the color of what it adds.
    const label = svg("text", { x: 0, y: rowY(k), "dominant-baseline": "central" }, root);
    if (k === 0) {
      svg("tspan", { class: "blue", fill: "currentColor", text: "embedding" }, label);
    } else {
      svg("tspan", { x: 0, dy: "-0.6em", class: "muted", fill: "currentColor", text: `block ${Math.ceil(k / 2)}` }, label);
      svg("tspan", { x: 0, dy: "1.2em", class: colorOf(k), fill: "currentColor", text: isAttn(k) ? "attention" : "MLP" }, label);
    }
  }
  const linkLayer = svg("g", {}, root);

  // Bars: for each stage row, a blue bar for the value that came up the lane, a colored piece for
  // what this sublayer added, and an ink tick at the new value. One group per token, so the
  // tokens that aren't selected can be dimmed together.
  const columns = tokens.map(() => svg("g", {}, root));
  const bars = [];
  for (let k = 0; k < stages; k++) {
    bars.push(Array.from({ length: n }, (_, i) => Array.from({ length: d }, (_, j) => ({
      before: svg("rect", { x: barX(i, j), width: barWidth, class: "blue", fill: "currentColor", opacity: 0.55 }, columns[i]),
      added: svg("rect", { x: barX(i, j), width: barWidth, class: colorOf(k), fill: "currentColor" }, columns[i]),
      tick: svg("line", { x1: barX(i, j) - 1, x2: barX(i, j) + barWidth + 1, class: "ink thin" }, columns[i]),
    }))));
  }

  const labels = tokens.map((t, i) => svg("text", { x: colX(i), y: height - 8, "text-anchor": "middle", text: t }, root));
  // Clicking a column picks that token.
  tokens.forEach((_, i) => {
    const hit = svg("rect", { x: colX(i) - colWidth / 2, y: 0, width: colWidth, height, fill: "transparent", style: "cursor: pointer" }, root);
    hit.addEventListener("click", () => tokenControl.set(i + 1));
  });

  const setBar = (rect, from, to) => {
    rect.setAttribute("y", Math.min(from, to));
    rect.setAttribute("height", Math.abs(to - from));
  };
  // Progress value that shows rows 0..k fully drawn.
  const fullRow = (k) => (k >= stages - 1 ? stages : k + 0.99);

  const out = readout(figure);
  const ctl = controls(figure);
  const btns = buttons(figure);

  let progress = stages; // integer part = row being added, fraction = how far; `stages` = all done
  let selected = 2;

  function draw() {
    const current = Math.min(stages - 1, Math.floor(progress));
    const raw = Math.min(1, (progress - current) * 1.6);
    const frac = progress >= stages ? 1 : raw * raw * (3 - 2 * raw);

    for (let k = 0; k < stages; k++) {
      const shown = k < current ? 1 : k === current ? frac : 0;
      const base = rowY(k);
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < d; j++) {
          const b = bars[k][i][j];
          const before = k === 0 ? 0 : states[k - 1][i][j];
          const after = before + (states[k][i][j] - before) * shown;
          const visible = k <= current && (k < current || frac > 0);
          b.before.style.display = b.added.style.display = b.tick.style.display = visible ? "" : "none";
          setBar(b.before, base, base - before * scale);
          setBar(b.added, base - before * scale, base - after * scale);
          b.tick.setAttribute("y1", base - after * scale);
          b.tick.setAttribute("y2", base - after * scale);
        }
      }
    }
    columns.forEach((column, i) => { column.style.opacity = i === selected ? "" : "0.55"; });
    labels.forEach((label, i) => {
      label.setAttribute("class", i === selected ? "ink" : "muted");
      label.style.fontWeight = i === selected ? 700 : "";
    });

    // What each sublayer read to make its piece for the selected token. Attention reads every
    // token up to this one (one line each, as thick as its weight). The MLP reads this token only.
    linkLayer.replaceChildren();
    for (let k = 1; k <= current; k++) {
      const fade = k === current ? frac : 1;
      if (!fade) continue;
      const x = colX(selected), from = rowY(k - 1) - amp - 3, tip = rowY(k) + amp + 2;
      const group = svg("g", { class: colorOf(k), style: `opacity: ${fade}` }, linkLayer);
      if (isAttn(k)) {
        weights[k][selected].forEach((w, j) => {
          svg("line", { x1: colX(j), y1: from, x2: x, y2: tip + 8, style: `opacity: ${0.3 + 0.7 * w}; stroke-width: ${1 + 6 * w}; stroke-linecap: round` }, group);
        });
      } else {
        svg("line", { x1: x, y1: from, x2: x, y2: tip + 8, style: "stroke-width: 4" }, group);
      }
      svg("polygon", { points: `${x},${tip} ${x - 7},${tip + 10} ${x + 7},${tip + 10}` }, group);
    }

    // Three lines in every state so the layout below doesn't jump.
    const i = selected, t = `"${tokens[i]}"`, sym = symbols[current];
    const sum = symbols.slice(0, current + 1).map((s, k) => `<span class="${colorOf(k)}">${s}</span>`).join(" + ");
    const lines = [`${t}  h = ${sum}`];
    if (current === 0) {
      lines.push(`<span class="blue">h₀ = embedding of ${t} + position ${i + 1}</span>`, "nothing added yet");
    } else if (isAttn(current)) {
      lines.push(`<span class="orange">attention added ${sym}, built from`,
        weights[current][i].map((w, j) => `${tokens[j]} ${w === 1 ? "1" : fmt(w)}`).join("  ") + "</span>");
    } else {
      lines.push(`<span class="green">the MLP added ${sym}, built from`, `${tokens[i]} only</span>`);
    }
    out.innerHTML = lines.join("\n");
  }

  const currentRow = () => Math.min(stages - 1, Math.floor(progress));
  const rowControl = slider(ctl, { label: "rows shown", min: 1, max: stages, step: 1, value: stages, format: (v) => `${v} of ${stages}` }, (v) => {
    progress = fullRow(v - 1);
    draw();
  });
  const tokenControl = slider(ctl, { label: "token", min: 1, max: n, step: 1, value: selected + 1, format: (v) => tokens[Math.round(v) - 1] }, (v) => {
    selected = v - 1;
    draw();
  });

  // The widget opens with the whole stack drawn and stays there, since the text below talks about
  // it. Play clears the stage and adds one row at a time, then stops.
  const player = loop(figure, (dt) => {
    if (dt) {
      progress = Math.min(stages, progress + 0.55 * dt);
      if (progress >= stages) stop();
    }
    rowControl.show(currentRow() + 1);
    draw();
  });
  player.pause();
  const toggle = button(btns, "Play", () => {
    if (player.playing) { stop(); return; }
    if (progress >= stages) progress = 0;
    player.play();
    toggle.textContent = "Pause";
  });
  function stop() {
    player.pause();
    toggle.textContent = "Play";
  }
  // Grabbing the row slider stops the animation so it doesn't fight the reader.
  rowControl.input.addEventListener("input", stop);
})();

// Step-through: one token's lane through two blocks. Each sublayer reads the lane, computes a
// vector and adds it back in.
(function () {
  const h0 = [1, -2, 0.5, 3];
  const adds = [
    { name: "attention", sym: "a₁", v: [0.5, 0, -1, 0.5], attn: true },
    { name: "MLP", sym: "m₁", v: [-1, 1.5, 0, 0.5], attn: false },
    { name: "attention", sym: "a₂", v: [0, 1, 0.5, -1], attn: true },
    { name: "MLP", sym: "m₂", v: [1, 0, 1.5, 0], attn: false },
  ];
  const stream = [h0];
  for (const add of adds) stream.push(stream[stream.length - 1].map((v, k) => v + add.v[k]));
  // The lane is a vertical line at x = LANE with one stream row every PITCH. Each sublayer sits to
  // the left of the lane, halfway between the row it reads and the row it makes.
  const LANE = 454, PITCH = 72, TOP = 64;
  const SX = LANE - 102, SP = 52, SW = 48; // stream boxes: left edge, pitch, width
  const AX = 158, AP = 44, AW = 40; // a sublayer's boxes
  const AMID = AX + 2 * AP - 2; // where a sublayer's boxes are entered from below
  const rowY = (i) => TOP + (adds.length - i) * PITCH;
  const addY = (i) => rowY(i) + PITCH / 2;
  Learn.demo(document.getElementById("demo-residual"), {
    height: 396,
    label: "One token's vector moving up through two transformer blocks, with each sublayer's output added to it",
    steps: [
      { s: { pc: 0, n: 0, sum: 0 }, cap: "One token's lane starts at the bottom with its embedding, h₀ = (1, −2, 0.5, 3). The lane runs straight up through two blocks." },
      { s: { pc: 1 }, cap: "Block 1's attention reads the lane and computes a vector, a₁ = (0.5, 0, −1, 0.5). It has not touched the lane yet." },
      { s: { n: 1 }, cap: "Add a₁ to the lane, entry by entry: (1, −2, 0.5, 3) + (0.5, 0, −1, 0.5) = (1.5, −2, −0.5, 3.5). The old numbers were added to, not replaced." },
      { s: { pc: 2, n: 2 }, cap: "Block 1's MLP reads the new lane and adds m₁ = (−1, 1.5, 0, 0.5). The lane is now (0.5, −0.5, −0.5, 4). That finishes block 1." },
      { s: { pc: 4, n: 4 }, cap: "Block 2 does the same two moves. Its attention adds a₂ and its MLP adds m₂. The lane ends at (1.5, 0.5, 1.5, 3)." },
      { s: { sum: 1 }, cap: "The top vector is the embedding plus everything the sublayers added. Check the first entry: 1 + 0.5 − 1 + 0 + 1 = 1.5." },
    ],
    draw(ctx, s, c, d) {
      // One vector as a row of 4 boxes. The last step dims every box except the first entry of
      // the vectors in the sum (`inSum`).
      const boxes = (v, x0, pitch, w, y, color, alpha, bold, inSum) => {
        for (let k = 0; k < 4; k++) {
          const lit = inSum && k === 0;
          ctx.globalAlpha = alpha * (lit ? 1 : 1 - 0.65 * s.sum);
          d.rect(x0 + k * pitch, y - 14, w, 28, c.bg, color, lit ? 2 + 2 * s.sum : 2);
          d.text(d.fmt(v[k], 1), x0 + k * pitch + w / 2, y, { c: c.ink, a: "center", w: bold ? 700 : 500 });
        }
        ctx.globalAlpha = alpha;
      };
      // A row of the stream, covering the lane behind it.
      const streamRow = (i, alpha) => {
        ctx.globalAlpha = alpha;
        d.rect(SX, rowY(i) - 14, 3 * SP + SW, 28, c.bg);
        boxes(stream[i], SX, SP, SW, rowY(i), c.blue, alpha, true, i === 0 || i === adds.length);
      };
      // "h" with a small "top" set low, as in the text's formula.
      const hTop = (x, y) => {
        d.text("h", x, y, { c: c.blue, w: 700 });
        d.text("top", x + ctx.measureText("h").width + 1, y + 5, { c: c.blue, s: 10, w: 700 });
      };

      // The lane and the two blocks are there from the first step.
      d.arrow(LANE, rowY(0) - 14, LANE, 16, c.blue, 2);
      d.text("the lane", LANE + 12, 22, { c: c.muted, s: 12 });
      streamRow(0, 1);
      d.text("h₀", SX + 4 * SP + 6, rowY(0), { c: c.blue, w: 700 });
      d.text("embedding", LANE, rowY(0) + 28, { c: c.muted, s: 12, a: "center" });
      for (const block of [1, 2]) {
        const top = addY(2 * block) - 16, bottom = addY(2 * block - 1) + 16;
        d.line(9, top, 9, bottom, c.muted, 1.5);
        d.line(9, top, 15, top, c.muted, 1.5);
        d.line(9, bottom, 15, bottom, c.muted, 1.5);
        ctx.save();
        ctx.translate(20, (top + bottom) / 2);
        ctx.rotate(-Math.PI / 2);
        d.text(`block ${block}`, 0, 0, { c: c.muted, s: 12, a: "center" });
        ctx.restore();
      }

      adds.forEach((add, j) => {
        const y = addY(j + 1), color = add.attn ? c.orange : c.green;
        const read = d.clamp(s.pc - j, 0, 1), added = d.clamp(s.n - j, 0, 1);
        // Until its turn, a sublayer is only a name, with a dotted line to an empty plus on the lane.
        ctx.globalAlpha = 1 - read;
        d.text(add.name, 32, y, { c: c.muted, s: 12, w: 700 });
        ctx.globalAlpha = 1 - added;
        d.line(AX + 4 * AP * read, y, LANE - 13, y, c.muted, 1, [2, 5]);
        ctx.globalAlpha = 1;
        d.dot(LANE, y, 12, c.muted);
        d.dot(LANE, y, 10.5, c.bg);
        d.text("+", LANE, y, { c: c.muted, s: 18, a: "center", w: 700 });
        if (read > 0.02) {
          ctx.globalAlpha = read;
          // Read: a dashed branch off the row below, up into the sublayer.
          d.line(SX - 4, rowY(j), AMID, rowY(j), color, 1.5, [4, 4]);
          d.arrow(AMID, rowY(j), AMID, y + 16, color, 1.5);
          if (j === 0) d.text("reads", (AMID + SX) / 2, rowY(j) - 10, { c: c.muted, s: 12, a: "center" });
          d.text(add.name, 32, y, { c: color, s: 12, w: 700 });
          d.text(`${add.sym} =`, AX - 8, y, { c: color, a: "right", w: 700 });
          boxes(add.v, AX, AP, AW, y, color, read, false, true);
        }
        if (added > 0.02) {
          ctx.globalAlpha = added;
          // Add: the sublayer's vector joins the lane at the plus, and the next row is the sum.
          d.arrow(AX + 4 * AP, y, LANE - 13, y, color, 3);
          d.dot(LANE, y, 12, color);
          d.dot(LANE, y, 10, c.bg);
          d.text("+", LANE, y, { c: color, s: 18, a: "center", w: 700 });
          streamRow(j + 1, added);
          if (j === adds.length - 1) hTop(SX + 4 * SP + 6, rowY(j + 1));
        }
        ctx.globalAlpha = 1;
      });

      // Last step: the formula for the top vector, with each vector's first entry under its name.
      if (s.sum > 0.02) {
        ctx.globalAlpha = s.sum;
        const terms = [{ sym: "h₀", v: h0, color: c.blue }, ...adds.map((add) => ({ sym: add.sym, v: add.v, color: add.attn ? c.orange : c.green }))];
        hTop(58, 20);
        d.text(d.fmt(stream[adds.length][0], 1), 74, 42, { c: c.blue, a: "center", w: 700 });
        terms.forEach((term, k) => {
          const x = 130 + 50 * k, first = term.v[0];
          d.text(k ? "+" : "=", x - 25, 20, { c: c.muted, a: "center" });
          d.text(k ? (first < 0 ? "−" : "+") : "=", x - 25, 42, { c: c.muted, a: "center" });
          d.text(term.sym, x, 20, { c: term.color, a: "center", w: 700 });
          d.text(d.fmt(k ? Math.abs(first) : first, 1), x, 42, { c: term.color, a: "center", w: 700 });
        });
        ctx.globalAlpha = 1;
      }
    },
  });
})();

// Step-through: layer norm on one token's vector, then on the same vector made twice as long.
// Three small charts, left to right: the vector, the vector minus its mean, and the result.
(function () {
  const x = [2, 4, 4, 10], MEAN = 5, STD = 3; // mean and standard deviation of x
  const U = 12; // pixels per unit in the first two charts
  const UR = U * STD; // pixels per unit in the result chart, so a bar of 1 is as tall as one std
  const BASE = 292; // the first chart's zero line
  const ZERO = BASE - MEAN * U; // the zero line of the other two charts, level with the first mean line
  const charts = [{ x: 14, bar: 26, pitch: 34 }, { x: 212, bar: 26, pitch: 34 }, { x: 402, bar: 30, pitch: 50 }];
  const right = (chart) => chart.x + 8 + 4 * chart.pitch;
  Learn.demo(document.getElementById("demo-layernorm"), {
    height: 344,
    label: "Layer norm on a four-entry vector: subtract the mean, then divide by the standard deviation",
    steps: [
      { s: { k: 1, mean: 0, sub: 0, div: 0, gb: 0 }, cap: "One token's vector has 4 entries: (2, 4, 4, 10). Layer norm works on these 4 numbers and ignores every other token." },
      { s: { mean: 1 }, cap: "Find the mean of the entries: (2 + 4 + 4 + 10) ÷ 4 = 5. The dashed line marks it." },
      { s: { sub: 1 }, cap: "Subtract the mean from every entry: (−3, −1, −1, 5). The entries now average 0." },
      { s: { div: 1 }, cap: "Find the standard deviation (std): square these entries, average them, take the square root. √((9 + 1 + 1 + 25) ÷ 4) = 3. Divide every entry by 3: (−1, −0.33, −0.33, 1.67)." },
      { s: { gb: 1 }, cap: "Last, layer norm multiplies each entry by a learned γ and adds a learned β. Here γ = 1 and β = 0, so nothing moves. Training can change them." },
      { s: { k: 2 }, cap: "Now suppose many blocks have added to the stream and the vector is twice as long: (4, 8, 8, 20). Its mean is 10 and its standard deviation is 6. The output is the same four numbers." },
    ],
    draw(ctx, s, c, d) {
      // One chart's bars, up or down from `zero`, each with its value at the far end. Values on
      // the first chart sit under the zero line, where the mean line can't cross them. `fade`
      // dims the bars but not their numbers.
      const chart = (at, zero, values, unit, color, digits, alpha = 1, fade = 1) => {
        values.forEach((v, i) => {
          const bx = at.x + 8 + i * at.pitch, tip = zero - v * unit;
          ctx.globalAlpha = alpha * fade;
          d.rect(bx, Math.min(zero, tip), at.bar, Math.abs(v * unit), color);
          ctx.globalAlpha = alpha;
          d.text(d.fmt(v, digits), bx + at.bar / 2, zero === BASE ? zero + 14 : v >= 0 ? tip - 11 : tip + 12, { c: c.ink, s: 13, a: "center", w: 700 });
        });
        ctx.globalAlpha = 1;
      };
      // The move from one chart to the next: named in grey until its step, then with its number.
      const move = (from, to, name, value, on) => {
        const x1 = right(from) + 8, x2 = to.x - 8, mid = (right(from) + to.x) / 2;
        d.line(to.x, ZERO, right(to), ZERO, c.muted, 1.5);
        ctx.globalAlpha = 1 - on;
        d.arrow(x1, ZERO, x2, ZERO, c.muted, 2);
        d.text(name, mid, ZERO - 14, { c: c.muted, s: 12, a: "center" });
        ctx.globalAlpha = on;
        d.arrow(x1, ZERO, x2, ZERO, c.cyan, 2.5);
        d.text(value, mid, ZERO - 15, { c: c.cyan, a: "center", w: 700 });
        ctx.globalAlpha = 1;
      };
      const mean = MEAN * s.k, std = STD * s.k, longer = d.clamp(s.k - 1, 0, 1);
      const [first, second, third] = charts;

      // 1: the vector itself.
      d.text("h", first.x + 8, 22, { c: c.blue, s: 15, w: 700 });
      d.line(first.x, BASE, right(first), BASE, c.muted, 1.5);
      chart(first, BASE, x.map((v) => v * s.k), U, c.blue, 0);
      if (longer > 0.02) {
        // The vector's old size, outlined inside the longer bars.
        ctx.globalAlpha = longer;
        d.text("twice as long", first.x + 24, 22, { c: c.blue, s: 13 });
        x.forEach((v, i) => d.rect(first.x + 8 + i * first.pitch + 3, BASE - v * U, first.bar - 6, v * U - 3, null, c.bg, 1.5));
        ctx.globalAlpha = 1;
      }
      if (s.mean > 0.02) {
        ctx.globalAlpha = s.mean;
        const my = BASE - mean * U;
        d.line(first.x, my, right(first), my, c.ink, 1.5, [6, 5]);
        d.text(`mean ${d.fmt(mean, 0)}`, first.x + 2, my - 10, { c: c.ink, s: 13 });
        ctx.globalAlpha = 1;
      }

      // 2: minus the mean. The mean line has become this chart's zero line.
      move(first, second, "− mean", `− ${d.fmt(mean, 0)}`, s.sub);
      d.parts([["h", s.sub > 0.5 ? c.blue : c.muted], [" − mean", s.sub > 0.5 ? c.cyan : c.muted]], second.x + 8, 22, { s: 15, w: 700 });
      if (s.sub > 0.02) chart(second, ZERO, x.map((v) => (v - MEAN) * s.k), U, c.cyan, 0, s.sub, 0.55);

      // 3: divided by the standard deviation. The dotted lines one std from zero land on 1 and −1.
      move(second, third, "÷ std", `÷ ${d.fmt(std, 0)}`, s.div);
      d.text("LN(h)", third.x + 8, 22, { c: s.div > 0.5 ? c.cyan : c.muted, s: 15, w: 700 });
      if (s.div > 0.02) {
        ctx.globalAlpha = s.div;
        for (const sign of [1, -1]) d.line(second.x, ZERO - sign * std * U, right(second), ZERO - sign * std * U, c.ink, 1.5, [2, 4]);
        d.text(`std ${d.fmt(std, 0)}`, second.x + 2, ZERO - std * U - 10, { c: c.ink, s: 13 });
        for (const sign of [1, -1]) {
          d.line(third.x, ZERO - sign * UR, right(third), ZERO - sign * UR, c.ink, 1.5, [2, 4]);
          d.text(d.fmt(sign, 0), right(third) + 5, ZERO - sign * UR, { c: c.ink, s: 13 });
        }
        chart(third, ZERO, x.map((v) => (v - MEAN) / STD), UR, c.cyan, 2, s.div);
      }
      if (s.gb > 0.02) {
        ctx.globalAlpha = s.gb;
        d.text("then × γ, + β", third.x + 8, 46, { c: c.muted, s: 13 });
        d.text("here γ = 1, β = 0", third.x + 8, 64, { c: c.muted, s: 13 });
        ctx.globalAlpha = 1;
      }
      if (longer > 0.02) {
        ctx.globalAlpha = longer;
        d.text("same as before", (third.x + right(third)) / 2, BASE + 14, { c: c.cyan, s: 13, a: "center", w: 700 });
        ctx.globalAlpha = 1;
      }
    },
  });
})();

// Step-through: attention at the final "." in two sentences, without and with position vectors.
(function () {
  const E = { dog: [2, 0], bites: [0, 2], man: [1, 1], ".": [1, 0] };
  const P = [[0.5, 0], [0, 0.5], [-0.5, 0], [0, -0.5]];
  const sentences = [["dog", "bites", "man", "."], ["man", "bites", "dog", "."]];
  const tops = [44, 224];
  const colX = (i) => 20 + i * 112; // left edge of token box i
  // Each token's vector with `pos` of its position vector mixed in (0 = none, 1 = all of it).
  const vectors = (sentence, pos) => sentence.map((t, i) => [E[t][0] + pos * P[i][0], E[t][1] + pos * P[i][1]]);
  function attend(v) {
    const q = v[3];
    const e = v.map((k) => Math.exp(q[0] * k[0] + q[1] * k[1]));
    const total = e.reduce((a, b) => a + b, 0);
    const w = e.map((x) => x / total);
    const out = [0, 1].map((j) => v.reduce((sum, vec, i) => sum + w[i] * vec[j], 0));
    return { w, out };
  }
  Learn.demo(document.getElementById("demo-position"), {
    height: 358,
    label: "Attention weights and output at the last token of two sentences, before and after adding position vectors",
    steps: [
      { s: { w: 0, out: 0, pos: 0, wpos: 0, mark: 0, hl: 0 }, cap: "Two sentences with the same four tokens. Only dog and man trade places. Under each token is its vector, and the same token has the same vector in both sentences." },
      { s: { w: 1 }, cap: "Attention at the final \".\" scores each token with a dot product, and softmax turns the scores into weights (orange bars). dog gets 0.53 and man gets 0.20 in both sentences, wherever they sit." },
      { s: { out: 1 }, cap: "The output is the weighted sum of the vectors. Both sentences give (1.46, 0.34). From this output, the model can't tell who bit whom." },
      { s: { pos: 1, w: 0, out: 0, mark: 1 }, cap: "Now add a position vector to each token first. dog is (2, 0). In position 1 it becomes (2.5, 0), and in position 3 it becomes (1.5, 0). The same word now has a different vector in each sentence." },
      { s: { w: 1, out: 1, wpos: 1, mark: 0, hl: 1 }, cap: "Run attention again. dog gets 0.72 in the top sentence and 0.41 in the bottom one. The outputs are (2.03, 0.00) and (1.30, 0.15), so later layers can tell the sentences apart." },
    ],
    draw(ctx, s, c, d) {
      const vec = (v) => `(${d.fmt(v[0], 1)}, ${d.fmt(v[1], 1)})`;
      // Rounded results keep both decimals (0.20, not 0.2), with a real minus sign and no "−0.00".
      const two = (v) => (v <= -0.005 ? "−" : "") + Math.abs(v).toFixed(2);
      // dog and man trade places between the two sentences.
      const crossTop = tops[0] + 104, crossBottom = tops[1] - 42;
      for (const [a, b] of [[0, 2], [2, 0]]) d.line(colX(a) + 50, crossTop, colX(b) + 50, crossBottom, c.muted, 1.5);
      d.text("trade places", colX(2) + 62, (crossTop + crossBottom) / 2, { c: c.muted, s: 12 });

      sentences.forEach((sentence, r) => {
        const T = tops[r], shown = vectors(sentence, s.pos), { w, out } = attend(vectors(sentence, s.wpos));
        sentence.forEach((token, i) => {
          const bx = colX(i), last = i === 3;
          if (s.pos > 0.02) {
            ctx.globalAlpha = s.pos;
            d.text(`position ${i + 1}`, bx + 50, T - 27, { c: c.purple, s: 12, a: "center" });
            d.text(`+ ${vec(P[i])}`, bx + 50, T - 11, { c: c.purple, s: 12, a: "center", w: 700 });
            ctx.globalAlpha = 1;
          }
          d.rect(bx, T, 100, 34, c.bg, last ? c.blue : c.ink, 2);
          d.text(token, bx + 50, T + 17, { c: last ? c.blue : c.ink, s: 15, a: "center", w: 700 });
          d.text(vec(shown[i]), bx + 50, T + 47, { c: s.pos > 0.5 ? c.ink : c.muted, s: 12, a: "center", w: s.pos > 0.5 ? 700 : 500 });
          if (s.w > 0.02) {
            ctx.globalAlpha = s.w;
            d.rect(bx, T + 62, 100, 12, c.line);
            d.rect(bx, T + 62, 100 * w[i], 12, c.orange);
            d.text(two(w[i]), bx + 50, T + 88, { c: c.orange, s: 13, a: "center", w: 700 });
            ctx.globalAlpha = 1;
          }
        });
        // The output box is there from the start, empty until attention has run.
        d.rect(480, T + 2, 148, 72, c.bg, s.out > 0.5 ? c.ink : c.muted, 2);
        d.text("output at \".\"", 492, T + 22, { c: c.muted, s: 13 });
        ctx.globalAlpha = d.clamp(1 - 2 * s.out, 0, 1);
        d.text("?", 554, T + 50, { c: c.muted, s: 15, a: "center", w: 700 });
        ctx.globalAlpha = d.clamp(2 * s.out - 1, 0, 1);
        d.text(`(${two(out[0])}, ${two(out[1])})`, 492, T + 50, { c: c.blue, s: 15, w: 700 });
        ctx.globalAlpha = 1;
        // dog's vector once positions are in (step 4), then dog's weight (step 5): neither is
        // the same in both sentences any more.
        const dog = colX(sentence.indexOf("dog"));
        if (s.mark > 0.02) {
          ctx.globalAlpha = s.mark;
          d.rect(dog + 10, T + 36, 80, 22, null, c.purple, 2);
        }
        if (s.hl > 0.02) {
          ctx.globalAlpha = s.hl;
          d.rect(dog - 5, T + 57, 110, 42, null, c.orange, 2);
        }
        ctx.globalAlpha = 1;
      });

      if (s.out > 0.02) {
        // Same or different: the sign between the two outputs says which.
        const same = s.wpos < 0.02, color = same ? c.red : c.blue;
        ctx.globalAlpha = s.out * (same ? 1 : s.wpos);
        d.text(same ? "=" : "≠", 554, (tops[0] + 74 + tops[1] + 2) / 2, { c: color, s: 34, a: "center", w: 700 });
        d.text(same ? "without positions, the two outputs match" : "with positions, the two outputs differ", 320, 340, { c: color, s: 14, a: "center", w: 700 });
        ctx.globalAlpha = 1;
      }
    },
  });
})();
