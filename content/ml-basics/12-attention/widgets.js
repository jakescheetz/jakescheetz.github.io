// Unit 12: one query's attention weights, why scores are divided by √d_k, and the causal mask.
// One color per thing in every figure: the query is purple, scores are blue, weights are orange
// and masked scores are red.
(function () {
  const { svg, stage, controls, slider, buttons, button, readout, loop, fmt } = Learn;
  const ROW = Learn.ROW;
  const PITCH = 1.6 * ROW; // vertical spacing of list rows, roomy enough for phone-sized labels

  const softmax = (z) => {
    const m = Math.max(...z);
    const e = z.map((v) => Math.exp(v - m));
    const s = e.reduce((a, b) => a + b, 0);
    return e.map((v) => v / s);
  };
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const minus = (v) => String(v).replace("-", "−");
  const vec = (v) => `(${v.map(minus).join(", ")})`;
  // Up to `digits` decimals with no trailing zeros: 3, 1.5, −0.25.
  const num = (v, digits = 2) => minus(Number(v.toFixed(digits)));

  // Widget 1: pick a query token, see the score and the weight it gives each token up to itself.
  (function () {
    const figure = document.getElementById("attention-picker");
    if (!figure) return;

    const tokens = "the cat sat on the mat because it was tired".split(" ");
    // Hand-made 4-number vectors (d_k = 4). Positions mean roughly:
    // [animal noun, thing noun, verb, pronoun]. Not taken from a trained model.
    const keys = [
      [0, 0, 0, 0], [2, 0, 0, 0], [0, 0, 2, 0], [0, 0, 0, 0], [0, 0, 0, 0],
      [0, 2, 0, 0], [0, 0, 0, 0], [0, 0, 0, 2], [0, 0, 1, 0], [0, 0, 1, 0],
    ];
    const queries = [
      [0, 0, 0, 0], [0, 0, 0, 0], [2, 0, 0, 0], [0, 0, 2, 0], [0, 0, 0, 0],
      [0, 0, 1.5, 0], [0, 0, 2, 0], [3, -1, 0, 0], [0, 0, 0, 3], [1.5, 0, 0, 1.5],
    ];
    const dk = 4;
    const n = tokens.length;

    // Three columns: the word, its score, then its weight as a bar. Sized for phone-scaled labels.
    const width = 720, rows = 19;
    const labelX = 150, scoreX = 228, barX = 248, barMax = 380;
    const top = 2 * ROW;
    const rowY = (j) => top + (j + 0.5) * PITCH;

    const root = stage(figure, { rows, width });
    root.setAttribute("aria-label", "The score and the attention weight that one query token gives every token up to it in the sentence");
    svg("text", { x: scoreX, y: ROW, "text-anchor": "end", "dominant-baseline": "central", class: "blue", text: "score" }, root);
    const head = svg("text", { x: barX, y: ROW, "dominant-baseline": "central", class: "orange", text: "weight " }, root);
    svg("tspan", { class: "muted", fill: "currentColor", text: "from " }, head);
    const headQuery = svg("tspan", { class: "purple", fill: "currentColor" }, head);
    svg("line", { x1: barX, y1: top, x2: barX, y2: top + n * PITCH, class: "muted thin" }, root);
    const marker = svg("polygon", { class: "purple" }, root); // points at the query token

    const items = tokens.map((tok, j) => {
      const y = rowY(j);
      const label = svg("text", { x: labelX, y, "text-anchor": "end", "dominant-baseline": "central", style: "cursor: pointer" }, root);
      const score = svg("text", { x: scoreX, y, "text-anchor": "end", "dominant-baseline": "central", class: "blue" }, root);
      const bar = svg("rect", { x: barX, y: y - 7, height: 14, fill: "currentColor", class: "orange" }, root);
      const value = svg("text", { y, "dominant-baseline": "central" }, root);
      label.addEventListener("click", () => {
        stop();
        position.set(j + 1);
      });
      return { label, score, bar, value };
    });

    const out = readout(figure);
    const ctl = controls(figure);
    const btns = buttons(figure);

    let query = 7; // 0-based index of "it"
    let scale = 1;

    function draw() {
      const q = queries[query];
      const raw = keys.slice(0, query + 1).map((k) => dot(q, k));
      const scores = raw.map((s) => scale * s / Math.sqrt(dk));
      const w = softmax(scores);
      let best = 0;
      w.forEach((v, j) => { if (v > w[best] + 1e-9) best = j; });
      const tied = w.map((v, j) => j).filter((j) => j !== best && Math.abs(w[j] - w[best]) < 1e-9);

      items.forEach((item, j) => {
        const visible = j <= query;
        item.label.textContent = tokens[j];
        item.label.setAttribute("class", j === query ? "purple" : visible ? "ink" : "muted faint");
        item.label.style.fontWeight = j === query ? 700 : "";
        item.score.textContent = visible ? num(scores[j]) : "";
        item.bar.style.display = visible ? "" : "none";
        if (visible) {
          item.bar.setAttribute("width", Math.max(0.5, w[j] * barMax));
          item.value.setAttribute("x", barX + w[j] * barMax + 8);
          item.value.setAttribute("class", "ink");
          item.value.textContent = w[j] === 1 ? "1" : fmt(w[j]);
        } else {
          item.value.setAttribute("x", barX + 8);
          item.value.setAttribute("class", "muted faint");
          item.value.textContent = "hidden";
        }
      });
      headQuery.textContent = `"${tokens[query]}"`;
      // The marker sits right next to the query token, however long the word is.
      const y = rowY(query), left = labelX - items[query].label.getComputedTextLength();
      marker.setAttribute("points", `${left - 22},${y - 7} ${left - 10},${y} ${left - 22},${y + 7}`);

      const tok = tokens[query], bestTok = tokens[best];
      const lines = [`<span class="purple">query "${tok}"   q = ${vec(q)}</span>`];
      if (query === 0) {
        lines.push(`"${tok}" can only see itself`, `<span class="orange">weight on "${tok}" = <b>1</b></span>`);
      } else if (tied.length === query) {
        lines.push(`<span class="blue">every score is ${num(scores[0])}</span>`,
          `<span class="orange">so the weights are equal: <b>${fmt(w[0])}</b> each</span>`);
      } else {
        const work = scale === 1 ? `q · k ÷ √4 = ${num(raw[best])} ÷ 2` : `${num(raw[best])} ÷ 2 × scale ${scale.toFixed(1)}`;
        lines.push(`best match "${bestTok}"   k = ${vec(keys[best])}`,
          `<span class="blue">score = ${work} = <b>${num(scores[best])}</b></span>`,
          `<span class="orange">weight on "${bestTok}" = <b>${fmt(w[best])}</b>${tied.length ? `, same as "${tokens[tied[0]]}"` : ""}</span>`);
      }
      // Always four lines (a non-breaking space keeps an empty one), so the controls below don't jump.
      while (lines.length < 4) lines.push(String.fromCharCode(160));
      out.innerHTML = lines.join("\n");
    }

    const position = slider(ctl, { label: "query token", min: 1, max: n, step: 1, value: query + 1, format: (v) => tokens[v - 1] }, (v) => {
      query = v - 1;
      draw();
    });
    slider(ctl, { label: "score scale", min: 0, max: 3, step: 0.1, value: 1, format: (v) => `×${v.toFixed(1)}` }, (v) => {
      scale = v;
      draw();
    });

    // Play steps the query through the sentence. The widget starts paused on "it", the query the
    // text works through, so the numbers on screen are the ones the reader has just read.
    let wait = 0;
    const player = loop(figure, (dt) => {
      if (!dt) { draw(); return; }
      wait += dt;
      if (wait < 2) return;
      wait = 0;
      query = (query + 1) % n;
      position.show(query + 1);
      draw();
    });
    player.pause();
    const toggle = button(btns, "Play", () => {
      if (player.playing) player.pause(); else { wait = 1.2; player.play(); }
      toggle.textContent = player.playing ? "Pause" : "Play";
    });
    function stop() {
      player.pause();
      toggle.textContent = "Play";
    }
    ctl.addEventListener("input", stop);
    // Label widths change with the stage's font size and once the web font loads.
    window.addEventListener("resize", draw);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  })();

  // Widget 2: dot products of random vectors grow like √d_k and saturate the softmax.
  (function () {
    const figure = document.getElementById("scaling");
    if (!figure) return;

    const MAXD = 1024, NKEYS = 8;
    // Small seeded generator (mulberry32) so a given sample looks the same every time.
    function rng(seed) {
      let a = seed >>> 0;
      const uniform = () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      return () => Math.sqrt(-2 * Math.log(1 - uniform())) * Math.cos(2 * Math.PI * uniform());
    }
    const draws = (normal, count) => Float64Array.from({ length: count }, normal);

    const width = 720, rows = 18;
    const axisX = 250, half = 170, limit = 20; // the score axis shows −20 to 20
    const weightX = 470, weightMax = 170;
    const top = 2 * ROW;
    const rowY = (j) => top + (j + 0.5) * PITCH;
    const bottom = top + NKEYS * PITCH;

    const root = stage(figure, { rows, width });
    root.setAttribute("aria-label", "Scores of one query against eight random keys, and their softmax weights");
    svg("text", { x: axisX, y: ROW, "text-anchor": "middle", "dominant-baseline": "central", class: "blue", text: "score" }, root);
    svg("text", { x: weightX, y: ROW, "dominant-baseline": "central", class: "orange", text: "weight" }, root);
    // The band a score typically lands in: ±√d_k for a raw dot product, ±1 once it is scaled.
    const band = svg("rect", { y: top, height: bottom - top, fill: "currentColor", class: "blue", style: "opacity: 0.22" }, root);
    const bandLabel = svg("text", { x: axisX, y: bottom + 2.4 * ROW, "text-anchor": "middle", "dominant-baseline": "central", class: "blue" }, root);
    svg("line", { x1: axisX, y1: top, x2: axisX, y2: bottom, class: "muted thin" }, root);
    svg("line", { x1: weightX, y1: top, x2: weightX, y2: bottom, class: "muted thin" }, root);
    for (const s of [-limit, limit]) {
      const x = axisX + s / limit * half;
      svg("line", { x1: x, y1: top, x2: x, y2: bottom, class: "muted dashed thin" }, root);
      svg("text", { x, y: bottom + 0.9 * ROW, "text-anchor": "middle", "dominant-baseline": "central", class: "muted", text: minus(s) }, root);
    }

    const items = Array.from({ length: NKEYS }, (_, j) => {
      const y = rowY(j);
      svg("text", { x: 30, y, "dominant-baseline": "central", text: `k${j + 1}` }, root);
      return {
        score: svg("rect", { y: y - 7, height: 14, fill: "currentColor", class: "blue" }, root),
        clip: svg("polygon", { class: "blue" }, root),
        weight: svg("rect", { x: weightX, y: y - 7, height: 14, fill: "currentColor", class: "orange" }, root),
      };
    });
    // Only the largest weight gets its number: it is the one the readout and the text are about.
    const topValue = svg("text", { "dominant-baseline": "central", class: "orange", style: "font-weight: 700" }, root);

    const out = readout(figure);
    const ctl = controls(figure);
    const btns = buttons(figure);

    let logD = 6;
    let scaled = false;
    let sample = 1;
    let q, ks;

    function resample() {
      const normal = rng(sample);
      q = draws(normal, MAXD);
      ks = Array.from({ length: NKEYS }, () => draws(normal, MAXD));
    }

    // Spread of q · k over many fresh random pairs, measured rather than assumed.
    const spreadCache = new Map();
    function spread(d) {
      if (!spreadCache.has(d)) {
        const normal = rng(12345 + d);
        const pairs = 1000;
        let sum = 0, sumSq = 0;
        for (let p = 0; p < pairs; p++) {
          let s = 0;
          for (let i = 0; i < d; i++) s += normal() * normal();
          sum += s; sumSq += s * s;
        }
        const mean = sum / pairs;
        spreadCache.set(d, Math.sqrt(sumSq / pairs - mean * mean));
      }
      return spreadCache.get(d);
    }

    function draw() {
      const d = 2 ** logD;
      const div = scaled ? Math.sqrt(d) : 1;
      const scores = ks.map((k) => {
        let s = 0;
        for (let i = 0; i < d; i++) s += q[i] * k[i];
        return s / div;
      });
      const w = softmax(scores);
      let best = 0;
      w.forEach((v, j) => { if (v > w[best]) best = j; });

      items.forEach((item, j) => {
        const s = Math.max(-limit, Math.min(limit, scores[j]));
        const x = axisX + s / limit * half;
        const y = rowY(j);
        item.score.setAttribute("x", Math.min(axisX, x));
        item.score.setAttribute("width", Math.max(0.5, Math.abs(x - axisX)));
        const clipped = Math.abs(scores[j]) > limit;
        item.clip.style.display = clipped ? "" : "none";
        if (clipped) {
          const sgn = Math.sign(scores[j]);
          item.clip.setAttribute("points", `${x},${y - 11} ${x + sgn * 12},${y} ${x},${y + 11}`);
        }
        item.weight.setAttribute("width", Math.max(0.5, w[j] * weightMax));
      });
      topValue.setAttribute("x", weightX + w[best] * weightMax + 8);
      topValue.setAttribute("y", rowY(best));
      topValue.textContent = fmt(w[best]);

      const typical = Math.sqrt(d) / div;
      const reach = Math.min(limit, typical) / limit * half;
      band.setAttribute("x", axisX - reach);
      band.setAttribute("width", 2 * reach);
      bandLabel.textContent = scaled ? "typical size 1" : `typical size √${d} = ${num(typical, 1)}`;

      const lo = Math.min(...scores), hi = Math.max(...scores);
      out.innerHTML =
        (scaled ? `score = q · k ÷ √${d} = q · k ÷ ${num(Math.sqrt(d), 1)}` : "score = q · k") + "\n" +
        `typical size over 1,000 pairs: ${fmt(spread(d) / div, 1)}\n` +
        `<span class="blue">these 8 scores: ${minus(fmt(lo, 1))} to ${minus(fmt(hi, 1))}</span>\n` +
        `<span class="orange">largest weight: <b>${fmt(w[best])}</b> on k${best + 1}</span>`;
    }

    slider(ctl, { label: "key size d_k", min: 0, max: 10, step: 1, value: logD, format: (v) => String(2 ** v) }, (v) => {
      logD = v;
      if (q) draw();
    });
    const scaleButton = button(btns, "Scaling: off", () => {
      scaled = !scaled;
      scaleButton.textContent = `Scaling: ${scaled ? "on" : "off"}`;
      draw();
    });
    button(btns, "New sample", () => {
      sample += 1;
      resample();
      draw();
    });

    resample();
    draw();
  })();
})();

// Step-through: "it" looks back at every word so far, scores each key against its query, and
// takes most of its new vector from "cat". The links are as thick as the weights.
(function () {
  // The same hand-made vectors as the attention-picker widget (d_k = 4), for the tokens up to "it".
  const tokens = "the cat sat on the mat because it".split(" ");
  const keys = [[0, 0, 0, 0], [2, 0, 0, 0], [0, 0, 2, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 2, 0, 0], [0, 0, 0, 0], [0, 0, 0, 2]];
  const slots = ["animal", "thing", "verb", "pronoun"]; // the rough meaning of each of the four entries
  const q = [3, -1, 0, 0], dk = 4, last = tokens.length - 1;
  const minus = (v) => String(v).replace("-", "−");
  const vec = (v) => `(${v.map(minus).join(", ")})`;
  const slot = keys.map((k) => k.findIndex((v) => v !== 0)); // each key has at most one non-zero entry
  const dots = keys.map((k) => k.reduce((sum, v, m) => sum + v * q[m], 0));
  const scores = dots.map((v) => v / Math.sqrt(dk));
  const ex = scores.map(Math.exp), total = ex.reduce((a, b) => a + b, 0), w = ex.map((v) => v / total);
  const colX = (j) => 100 + 68 * j, slotX = (m) => 310 + 76 * m;
  const FOOT = 124, TOKEN = 144, KEY = 172, DOT = 196, SCORE = 220, WEIGHT = 244, BAR = 200, BARW = 420;
  Learn.demo(document.getElementById("demo-qkv"), {
    height: 356,
    label: "The sentence up to the token it, with a link from it back to each word. Each word's key is scored against the query of it, and the links end up as thick as the attention weights",
    steps: [
      { s: { k: 0, dp: 0, sc: 0, w: 0, out: 0 }, cap: `"it" has to find out what it refers to, so it looks back at every word so far. Its query is q = ${vec(q)}. With my hand-picked meanings that reads: looking for an animal, not a thing.` },
      { s: { k: 1 }, cap: `Every token up to and including "it" has a key. cat's key is ${vec(keys[1])}, with its 2 in the animal entry. mat's key is ${vec(keys[5])}, with its 2 in the thing entry. Four keys are all zeros.` },
      { s: { dp: 1 }, cap: `Dot the query with each key. For cat the animal entries give 3 × 2 = ${minus(dots[1])}. For mat the thing entries give −1 × 2 = ${minus(dots[5])}. The other six come out to 0.` },
      { s: { sc: 1 }, cap: `Divide by √d_k = √4 = 2. The scores are ${minus(scores[1])} for cat, ${minus(scores[5])} for mat and 0 for the rest.` },
      { s: { w: 1 }, cap: `Softmax turns the eight scores into weights that add up to 1. cat gets ${w[1].toFixed(2)}, mat gets ${w[5].toFixed(2)}, and each of the other six gets ${w[0].toFixed(2)}. Each link is now as thick as its weight.` },
      { s: { out: 1 }, cap: `The new vector for "it" is the weighted sum of the values. That is ${w[1].toFixed(2)} of cat's value plus a thin slice of each other value. The vector for "it" now carries information about the cat.` },
    ],
    draw(ctx, s, c, d) {
      const fade = (alpha, paint) => { if (alpha > 0.01) { ctx.globalAlpha = alpha; paint(); ctx.globalAlpha = 1; } };
      // One link from "it" back to each earlier word: thin and dashed while "it" is only looking,
      // then orange and as thick as the weight once softmax has run.
      for (let j = 0; j < last; j++) {
        const cx = (colX(j) + colX(last)) / 2, rx = (colX(last) - colX(j)) / 2, ry = 14 + 0.4 * rx;
        const link = (alpha, color, width, dash) => fade(alpha, () => {
          ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = "butt"; ctx.setLineDash(dash);
          ctx.beginPath(); ctx.ellipse(cx, FOOT, rx, ry, 0, Math.PI, 2 * Math.PI); ctx.stroke();
          ctx.setLineDash([]);
        });
        link(1 - s.w, c.muted, 1.5, [4, 4]);
        link(s.w, c.orange, 1.5 + (20 * w[j] - 0.7) * s.w, []);
      }
      // Last step: the values flow along the links into "it".
      fade(s.out, () => {
        const x = colX(last);
        ctx.fillStyle = c.orange;
        ctx.beginPath(); ctx.moveTo(x - 13, FOOT - 5); ctx.lineTo(x + 13, FOOT - 5); ctx.lineTo(x, FOOT + 9); ctx.closePath(); ctx.fill();
      });

      fade(s.k, () => d.text("key", 10, KEY, { c: c.muted, s: 12 }));
      fade(s.dp, () => d.text("q · k", 10, DOT, { c: c.muted, s: 12 }));
      fade(s.sc, () => d.text("score", 10, SCORE, { c: c.blue, s: 12 }));
      fade(s.w, () => d.text("weight", 10, WEIGHT, { c: c.orange, s: 12 }));
      tokens.forEach((token, j) => {
        const x = colX(j), m = slot[j], hit = dots[j] !== 0;
        d.text(token, x, TOKEN, { c: j === last ? c.purple : c.ink, s: 15, w: j === last ? 700 : 500, a: "center" });
        // The key, as the one entry that isn't zero: "animal 2" stands for (2, 0, 0, 0).
        fade(s.k, () => d.text(m < 0 ? "zeros" : `${slots[m]} ${keys[j][m]}`, x, KEY, { c: m < 0 ? c.muted : c.ink, s: 12, a: "center" }));
        // q · k: the query's entry (purple) times the key's entry in the same position.
        fade(s.dp, () => {
          if (!hit) d.text("0", x, DOT, { c: c.muted, s: 13, a: "center" });
          else d.parts([[minus(q[m]), c.purple], ["×", c.muted], [String(keys[j][m]), c.ink], [" = ", c.muted], [minus(dots[j]), c.ink]], x, DOT, { s: 13, w: 700, a: "center" });
        });
        fade(s.sc, () => {
          if (!hit) d.text("0", x, SCORE, { c: c.blue, s: 13, a: "center" });
          else d.parts([[minus(dots[j]), c.ink], ["÷", c.muted], ["2", c.ink], [" = ", c.muted], [minus(scores[j]), c.blue]], x, SCORE, { s: 13, w: 700, a: "center" });
        });
        fade(s.w, () => d.text(w[j].toFixed(2), x, WEIGHT, { c: c.orange, s: 13, w: j === 1 ? 700 : 500, a: "center" }));
      });

      // The query of "it", one entry per meaning.
      d.line(10, 264, 630, 264, c.muted, 1);
      d.text('query of "it"', 10, 282, { c: c.purple, s: 13, w: 700 });
      d.text("what it is looking for", 10, 302, { c: c.muted, s: 12 });
      d.text("q = (", slotX(0) - 26, 302, { c: c.purple, s: 15, w: 700, a: "right" });
      q.forEach((v, m) => {
        d.text(slots[m], slotX(m), 282, { c: c.muted, s: 12, a: "center" });
        d.text(minus(v), slotX(m), 302, { c: c.purple, s: 15, w: 700, a: "center" });
        const half = ctx.measureText(minus(v)).width / 2;
        d.text(m < q.length - 1 ? "," : ")", slotX(m) + half + (m < q.length - 1 ? 1 : 7), 302, { c: c.purple, s: 15, w: 700 });
      });

      // The blend: one bar split by the weights, in sentence order. Most of it is cat's value.
      fade(s.out, () => {
        d.text('new vector for "it"', 10, 336, { c: c.ink, s: 13, w: 700 });
        let x = BAR;
        w.forEach((v, j) => {
          d.rect(x + 1, 324, v * BARW - 2, 24, c.orange);
          if (j === 1) d.text(`${v.toFixed(2)} × cat's value`, x + v * BARW / 2, 336, { c: c.bg, s: 13, w: 700, a: "center" });
          x += v * BARW;
        });
      });
    },
  });
})();

// Step-through: why big scores stall the softmax, and what dividing by √d_k does about it.
(function () {
  const X = (gap) => 70 + 34 * gap, Y = (weight) => 280 - 400 * (weight - 0.5);
  const top = (gap) => 1 / (1 + Math.exp(-gap)); // softmax weight on key 1 for scores (gap, 0)
  const f2 = (v) => v.toFixed(2), f4 = (v) => v.toFixed(4);
  // Two decimals, as in the text. Next to 0 or 1 only the fourth decimal moves, so show four.
  const fw = (v) => (v > 0.99 || v < 0.01 ? f4(v) : f2(v));
  const dk = 64, root = Math.sqrt(dk);
  const modes = ["two keys", `d_k = ${dk}, raw scores`, `d_k = ${dk}, scores ÷ ${root}`];
  Learn.demo(document.getElementById("demo-scale"), {
    height: 330,
    label: "The softmax weight on the top key as a curve against the gap between two scores. A dot marks the current gap, and a nudge to the score shows where the curve is flat and where it is steep",
    steps: [
      { s: { a: 1, m: 0, n1: 0, n2: 0, dv: 0 }, cap: `Two keys with scores 1 and 0. Softmax gives weights ${f2(top(1))} and ${f2(1 - top(1))}. The curve shows the weight on key 1 for every gap between the two scores.` },
      { s: { a: root, m: 1 }, cap: `With d_k = ${dk}, a raw dot product is typically about √${dk} = ${root} in size. Scores ${root} and 0 give weights ${f4(top(root))} and ${f4(1 - top(root))}. One key takes almost everything.` },
      { s: { a: root - 1, n1: 1 }, cap: `Nudge the top score down from ${root} to ${root - 1}. Its weight only moves from ${f4(top(root))} to ${f4(top(root - 1))}. The curve is flat here, so the gradient that reaches W_Q and W_K is tiny.` },
      { s: { a: 1, m: 2, n1: 0, dv: 1 }, cap: `Now divide every score by √d_k = ${root}. Scores ${root} and 0 become 1 and 0, and the weights go back to ${f2(top(1))} and ${f2(1 - top(1))}.` },
      { s: { a: (root - 1) / root, n2: 1, dv: 0 }, cap: `The same nudge after scaling: ${root - 1} ÷ ${root} = ${(root - 1) / root}. The weight moves from ${f2(top(1))} to ${f2(top((root - 1) / root))}. The curve is steep here, so training gets a signal it can use.` },
    ],
    draw(ctx, s, c, d) {
      for (let k = 0; k <= 5; k++) {
        const weight = 0.5 + 0.1 * k;
        d.line(X(0), Y(weight), X(10), Y(weight), c.line);
        d.text(weight.toFixed(1), X(0) - 10, Y(weight), { c: c.muted, s: 13, a: "right" });
      }
      for (let gap = 0; gap <= 10; gap += 2) {
        d.line(X(gap), Y(0.5), X(gap), Y(1), c.line);
        d.text(String(gap), X(gap), 298, { c: c.muted, s: 13, a: "center" });
      }
      d.line(X(0), Y(0.5), X(10), Y(0.5), c.muted, 1.5);
      d.line(X(0), Y(0.5), X(0), Y(1), c.muted, 1.5);
      d.text("weight on key 1", X(0) + 12, 56, { c: c.muted, s: 13 });
      d.text("score of key 1 minus score of key 2", X(5), 318, { c: c.muted, s: 13, a: "center" });
      ctx.strokeStyle = c.blue; ctx.lineWidth = 3;
      ctx.beginPath();
      for (let k = 0; k <= 100; k++) {
        const gap = k / 10;
        if (k === 0) ctx.moveTo(X(gap), Y(top(gap))); else ctx.lineTo(X(gap), Y(top(gap)));
      }
      ctx.stroke();
      const weight = top(s.a), px = X(s.a), py = Y(weight);
      const ring = (x, y, color) => { ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.stroke(); };

      // Dividing by √d_k: the gap of 8 slides down the curve to 1.
      if (s.dv > 0.01) {
        ctx.globalAlpha = s.dv;
        d.line(X(root), Y(top(root)), X(root), Y(0.5), c.muted, 1.5, [4, 4]);
        ring(X(root), Y(top(root)), c.muted);
        d.arrow(X(root) - 6, 262, X(1) + 10, 262, c.ink, 2);
        d.text(`÷ ${root}`, X((root + 1) / 2), 246, { c: c.ink, w: 700, a: "center" });
        ctx.globalAlpha = 1;
      }
      // A nudge to the top score: a ring where the dot was, a line with the curve's slope through
      // where it is now, and how far the weight moved.
      const nudge = (alpha, from, word, digits, x, y, align) => {
        if (alpha < 0.01) return;
        ctx.globalAlpha = alpha;
        const slope = weight * (1 - weight) * 400 / 34, run = 46 / Math.hypot(1, slope);
        d.line(px - run, py + run * slope, px + run, py - run * slope, c.orange, 2);
        const gx = X(from), gy = Y(top(from));
        ring(gx, gy, c.orange);
        if (gx - px > 20) d.arrow(gx - 9, gy, px + 9, py, c.orange, 2);
        d.text(`${word} here`, x, y, { c: c.orange, s: 13, w: 700, a: align });
        d.text(`weight drops ${(top(from) - weight).toFixed(digits)}`, x, y + 18, { c: c.ink, s: 13, a: align });
        ctx.globalAlpha = 1;
      };
      nudge(s.n1, root, "flat", 4, X(root - 0.5), 36, "center");
      nudge(s.n2, 1, "steep", 3, 124, 204, "left");

      d.line(px, py, px, Y(0.5), c.orange, 1.5, [4, 4]);
      d.dot(px, py, 7, c.orange);
      // The two scores (blue) and their weights (orange), as the text writes them: (8, 0) gives (0.9997, 0.0003).
      d.panel(c, 424, 80, 208, 138);
      d.text(modes[d.clamp(Math.round(s.m), 0, 2)], 436, 102, { c: c.muted, s: 12 });
      d.text("score", 546, 130, { c: c.blue, s: 13, a: "right" });
      d.text("weight", 622, 130, { c: c.orange, s: 13, a: "right" });
      [[d.fmt(s.a, 3), weight], ["0", 1 - weight]].forEach(([score, share], i) => {
        const y = 160 + 30 * i;
        d.text(`key ${i + 1}`, 436, y, { c: c.ink, s: 13 });
        d.text(score, 546, y, { c: c.blue, s: 15, w: 700, a: "right" });
        d.text(fw(share), 622, y, { c: c.orange, s: 15, w: 700, a: "right" });
      });
    },
  });
})();

// Step-through: the causal mask on a 4 × 4 grid of scores, then softmax along each row.
(function () {
  const tokens = ["the", "cat", "sat", "on"], n = 4;
  // Made-up scores. Row i is the query at position i + 1, column j the key at position j + 1.
  const S = [[0.5, 1.2, 0.3, 2.0], [0.8, 0.2, 2.5, 0.4], [0.3, 1.4, 0.6, 1.8], [0.2, 1.6, 0.9, 0.5]];
  // Causal weights: softmax over the visible part of each row (columns up to the diagonal).
  const A = S.map((row, i) => {
    const e = row.map((v, j) => (j <= i ? Math.exp(v) : 0)), t = e.reduce((a, b) => a + b, 0);
    return e.map((v) => v / t);
  });
  const masked = n * (n - 1) / 2;
  // Scores as they were made up, to one decimal. Weights to two, except an exact 1.
  const f1 = (v) => v.toFixed(1), f2 = (v) => (v === 1 ? "1" : v.toFixed(2));
  const CW = 88, CH = 40, X0 = 170, Y0 = 70;
  Learn.demo(document.getElementById("demo-mask"), {
    height: 280,
    label: "A four by four grid of attention scores. The cells above the diagonal are masked, then each row becomes weights that add up to one",
    steps: [
      { s: { r2: 0, mk: 0, inf: 0, sm: 0 }, cap: "Four tokens give a 4 × 4 grid of scores (made-up numbers). Row i belongs to the query at position i. Column j belongs to the key at position j." },
      { s: { r2: 1 }, cap: `Row 2 is "cat". In training it has to predict the next token, "sat". Its biggest score, ${S[1][2]}, sits in column 3, which is "sat" itself. It could just copy the answer.` },
      { s: { r2: 0, mk: 1 }, cap: `Every cell above the diagonal has the same problem. Its key comes later than its query. There are 3 + 2 + 1 = ${masked} of them.` },
      { s: { inf: 1 }, cap: `Overwrite those ${masked} scores with −∞. e raised to −∞ is 0, so softmax will give them zero weight.` },
      { s: { sm: 1 }, cap: `Run softmax along each row. Row 1 can only see itself, so its weight is ${f2(A[0][0])}. Row 2 splits its weight ${f2(A[1][0])} and ${f2(A[1][1])} between "the" and "cat".` },
      { s: { mk: 0 }, cap: "This grid is the weight matrix A. Nothing is left above the diagonal, and every row adds up to 1." },
    ],
    draw(ctx, s, c, d) {
      tokens.forEach((token, j) => d.text(`k${j + 1} ${token}`, X0 + CW * j + CW / 2, 48, { c: c.muted, s: 13, a: "center" }));
      for (let i = 0; i < n; i++) {
        const cy = Y0 + CH * i + CH / 2;
        d.text(`q${i + 1} ${tokens[i]}`, X0 - 12, cy, { c: c.muted, s: 13, a: "right" });
        for (let j = 0; j < n; j++) {
          const x = X0 + CW * j, y = Y0 + CH * i, cx = x + CW / 2;
          if (j <= i) {
            if (s.sm > 0.01) { ctx.globalAlpha = 0.55 * s.sm * A[i][j]; d.rect(x, y, CW, CH, c.orange); }
            ctx.globalAlpha = 1 - s.sm;
            d.text(f1(S[i][j]), cx, cy, { c: c.blue, s: 15, a: "center" });
            ctx.globalAlpha = s.sm;
            d.text(f2(A[i][j]), cx, cy, { c: c.ink, s: 15, a: "center", w: 700 });
          } else {
            if (s.mk > 0.01) { ctx.globalAlpha = 0.3 * s.mk; d.rect(x, y, CW, CH, c.red); }
            ctx.globalAlpha = 1 - s.inf;
            d.text(f1(S[i][j]), cx, cy, { c: c.blue, s: 15, a: "center" });
            ctx.globalAlpha = s.inf * (1 - s.sm);
            d.text("−∞", cx, cy, { c: c.red, s: 19, a: "center", w: 700 });
            ctx.globalAlpha = s.sm;
            d.text("0", cx, cy, { c: c.muted, s: 15, a: "center" });
          }
          ctx.globalAlpha = 1;
          d.rect(x, y, CW, CH, null, c.muted, 1);
        }
        if (s.sm > 0.01) {
          ctx.globalAlpha = s.sm;
          d.text("sum 1", X0 + CW * n + 14, cy, { c: c.muted });
          ctx.globalAlpha = 1;
        }
      }
      d.rect(X0, Y0, CW * n, CH * n, null, c.ink, 2);
      if (s.r2 > 0.01) {
        // The query row in the query's color, and the score that gives the answer away in red.
        ctx.globalAlpha = s.r2;
        d.rect(X0, Y0 + CH, CW * n, CH, null, c.purple, 3);
        d.rect(X0 + CW * 2 + 5, Y0 + CH + 5, CW - 10, CH - 10, null, c.red, 2);
        d.text("the answer", X0 + CW * 2.5, 26, { c: c.red, s: 13, w: 700, a: "center" });
        ctx.globalAlpha = 1;
      }
      const note = s.sm > 0.5 ? (s.mk < 0.5 ? "the weight matrix A" : "weights: softmax of each row") : s.inf > 0.5 ? "scores, with later positions set to −∞" : "scores: row = query, column = key";
      d.text(note, X0, 254, { c: c.muted, s: 13 });
    },
  });
})();
