// Unit 07: a threshold over 100 scored emails (precision, recall, F1), and a reliability
// diagram for a model whose logits get stretched.
// One color per thing in every figure of the unit: phishing is orange, legitimate is grey,
// wrong answers and calibration gaps are red, precision is blue and recall is green.
// The last step-through's two filters take the colors nothing else uses, cyan and purple.
(function () {
  const { svg, stage, controls, slider, buttons, button, readout, fmt } = Learn;
  const sigmoid = (t) => 1 / (1 + Math.exp(-t));
  const RED = "color: var(--accent-red)"; // learn.css has no .red class

  (function () {
    const figure = document.getElementById("threshold");
    if (!figure) return;

    // The worked example's test set: the first 100 emails from default_rng(145), scores in
    // hundredths (round(p, 2) * 100) and labels (1 = phishing).
    const S = [0, 1, 0, 0, 0, 0, 1, 1, 0, 2, 6, 0, 0, 1, 1, 1, 1, 0, 0, 2, 3, 17, 86, 3, 0, 0, 3, 56, 8, 0,
      0, 1, 19, 0, 0, 63, 0, 0, 0, 0, 0, 0, 0, 0, 4, 3, 1, 1, 3, 1, 5, 0, 0, 2, 31, 8, 27, 17, 54, 90,
      0, 0, 0, 0, 0, 0, 36, 13, 73, 1, 0, 0, 2, 0, 20, 0, 0, 6, 0, 96, 4, 0, 3, 19, 22, 2, 0, 1, 13, 1,
      29, 1, 42, 1, 0, 51, 1, 0, 0, 0];
    const Y = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1,
      0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0,
      0, 0, 1, 0, 0, 1, 0, 0, 0, 0];
    const emails = S.map((s, i) => ({ s, y: Y[i] })).sort((a, b) => a.s - b.s || a.y - b.y);

    // Thresholds are whole hundredths too, so "p ≥ t" compares integers and matches NumPy exactly.
    function counts(t) {
      let tp = 0, fp = 0, fn = 0, tn = 0;
      for (const e of emails) {
        const flagged = e.s >= t;
        if (flagged && e.y) tp++; else if (flagged) fp++; else if (e.y) fn++; else tn++;
      }
      const precision = tp + fp ? tp / (tp + fp) : null;
      const recall = tp / (tp + fn);
      const f1 = tp ? 2 * precision * recall / (precision + recall) : 0;
      return { tp, fp, fn, tn, precision, recall, f1 };
    }

    // Same picture as the step-through above: score runs across and the threshold is a vertical
    // line. The curves sit underneath on the same axis, so one line crosses dots and curves.
    const width = 720, rows = 19;
    const x0 = 70, x1 = 700;
    const X = (v) => x0 + v * (x1 - x0);                    // score or threshold, 0..1, across
    const roof = 30, rowP = 100, floor = 130;               // phishing row; legit stacks stand on the floor
    const top = 162, bottom = 296;                          // curves: a metric's value, 1 at the top
    const Yv = (v) => bottom - v * (bottom - top);
    const guide = "stroke: var(--demo-line)";

    const root = stage(figure, { rows, width });
    root.setAttribute("aria-label", "100 emails placed by the filter's phishing score, a threshold line, and curves for precision, recall and F1 at every threshold");

    for (let g = 0; g <= 5; g++) svg("line", { x1: X(g / 5), y1: roof, x2: X(g / 5), y2: bottom, class: "thin", style: guide }, root);
    for (const v of [0.5, 1]) svg("line", { x1: x0, y1: Yv(v), x2: x1, y2: Yv(v), class: "thin", style: guide }, root);
    const shade = svg("rect", { y: roof, height: floor - roof, class: "ink", fill: "currentColor", opacity: 0.1 }, root);
    svg("line", { x1: x0, y1: floor, x2: x1, y2: floor, class: "muted thin" }, root);
    svg("line", { x1: x0, y1: bottom, x2: x1, y2: bottom, class: "muted thin" }, root);
    svg("line", { x1: x0, y1: top, x2: x0, y2: bottom, class: "muted thin" }, root);
    for (const v of [0, 0.5, 1]) {
      svg("text", { x: x0 - 8, y: Yv(v), "text-anchor": "end", "dominant-baseline": "central", class: "muted", text: String(v) }, root);
    }
    for (let g = 0; g <= 5; g++) {
      svg("text", { x: X(g / 5), y: bottom + 8, "text-anchor": "middle", "dominant-baseline": "hanging", class: "muted", text: String(g / 5) }, root);
    }
    svg("text", { x: (x0 + x1) / 2, y: bottom + 36, "text-anchor": "middle", "dominant-baseline": "hanging", class: "muted", text: "score p, threshold t" }, root);

    // Precision, recall and F1 at every threshold.
    const curve = (key) => {
      const pts = [];
      for (let t = 0; t <= 100; t++) {
        const v = counts(t)[key];
        if (v !== null) pts.push(`${X(t / 100)},${Yv(v)}`);
      }
      return pts.join(" ");
    };
    svg("polyline", { points: curve("precision"), class: "blue" }, root);
    svg("polyline", { points: curve("recall"), class: "green" }, root);
    svg("polyline", { points: curve("f1"), class: "ink dashed" }, root);
    // Each name sits on its own curve near t = 0.8, where the three are furthest apart.
    svg("text", { x: X(0.96), y: Yv(1) + 6, "text-anchor": "end", "dominant-baseline": "hanging", class: "blue halo", text: "precision" }, root);
    svg("text", { x: X(0.8), y: Yv(0.46) - 7, "text-anchor": "middle", class: "ink halo", text: "F1" }, root);
    svg("text", { x: X(0.8), y: Yv(0.3) + 6, "text-anchor": "middle", "dominant-baseline": "hanging", class: "green halo", text: "recall" }, root);

    // One dot per email. Emails with the same score stack up, so the 44 legitimate emails
    // that score 0.00 make the tall pile at the left.
    const stacked = {};
    const dots = emails.map((e) => {
      const j = e.y ? 0 : (stacked[e.s] = (stacked[e.s] || 0) + 1) - 1;
      return svg("circle", {
        cx: X(e.s / 100), cy: e.y ? rowP : floor - 4.5 - j * 2.2, r: 3.6, "stroke-width": 1.5,
        class: e.y ? "orange" : "muted", stroke: "currentColor",
      }, root);
    });
    svg("text", { x: X(0.22) - 4, y: rowP - 14, class: "orange halo", text: "phishing" }, root);
    svg("text", { x: X(0.1), y: 58, class: "muted halo", text: "legit" }, root);

    const line = svg("line", { y1: roof, y2: bottom, class: "ink dashed", style: "stroke-width: 1.5" }, root);
    const label = svg("text", { y: 22, class: "ink halo" }, root);
    const marks = ["precision", "recall", "f1"].map((key) => ({
      key, node: svg("circle", { r: 4.5, fill: "currentColor", class: key === "precision" ? "blue" : key === "recall" ? "green" : "ink" }, root),
    }));

    const out = readout(figure);
    const ctl = controls(figure);
    const btns = buttons(figure);

    function draw(t) {
      const c = counts(t), x = X(t / 100);
      line.setAttribute("x1", x); line.setAttribute("x2", x);
      shade.setAttribute("x", x); shade.setAttribute("width", x1 + 10 - x);
      shade.style.display = c.tp + c.fp ? "" : "none";
      // The label sits on the flagged side of the line unless it would run off the stage.
      label.textContent = `flag if p ≥ ${t / 100} →`;
      const fits = x + 8 + label.getComputedTextLength() <= width;
      label.setAttribute("x", fits ? x + 8 : x - 8);
      label.setAttribute("text-anchor", fits ? "start" : "end");
      emails.forEach((e, i) => { dots[i].style.fill = e.s >= t ? "currentColor" : "var(--background-color)"; });
      for (const m of marks) {
        const v = c[m.key];
        m.node.style.display = v === null ? "none" : "";
        if (v !== null) { m.node.setAttribute("cx", x); m.node.setAttribute("cy", Yv(v)); }
      }
      out.innerHTML =
        `TP ${c.tp}   FP ${c.fp}   FN ${c.fn}   TN ${c.tn}\n` +
        (c.precision === null
          ? `<span class="blue">precision 0 ÷ 0, undefined</span>\n`
          : `<span class="blue">precision ${c.tp} ÷ (${c.tp} + ${c.fp}) = <b>${fmt(c.precision)}</b></span>\n`) +
        `<span class="green">recall    ${c.tp} ÷ (${c.tp} + ${c.fn}) = <b>${fmt(c.recall)}</b></span>\n` +
        `F1 ${c.tp ? fmt(c.f1) : "0"}   accuracy ${fmt((c.tp + c.tn) / 100)}`;
    }

    const tSlider = slider(ctl, { label: "threshold t", min: 0, max: 1, step: 0.01, value: 0.5, format: (v) => v.toFixed(2) }, (v) => draw(Math.round(v * 100)));
    for (const v of [0.2, 0.5, 0.8]) button(btns, `t = ${v}`, () => tSlider.set(v));
    button(btns, "Flag nothing", () => tSlider.set(1));
    // Labels change size with the stage, so the threshold label may need to switch sides.
    window.addEventListener("resize", () => draw(Math.round(tSlider.value * 100)));
  })();

  (function () {
    const figure = document.getElementById("reliability");
    if (!figure) return;

    // 10,000 simulated emails drawn the same way as the worked example (not the same draws):
    // logit z ~ N(-5, 3.5²), phishing with probability σ(z). The model reports σ(k z).
    // The first seed is one whose 0.8 to 0.9 bin comes out like the worked example's: 122 emails,
    // 85% phishing at k = 1, and 88 emails, 64% phishing at k = 2.
    const N = 10000, BINS = 10, SHOWN = 8;
    let seed = 12565968, z, y;
    function draw10k() {
      let a = seed >>> 0;
      const uniform = () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      const normal = () => Math.sqrt(-2 * Math.log(1 - uniform())) * Math.cos(2 * Math.PI * uniform());
      z = new Float64Array(N); y = new Uint8Array(N);
      for (let i = 0; i < N; i++) {
        z[i] = -5 + 3.5 * normal();
        y[i] = uniform() < sigmoid(z[i]) ? 1 : 0;
      }
    }

    const width = 720, rows = 15, height = rows * Learn.ROW;
    const x0 = 64, x1 = 700, top = 14, bottom = height - 62;
    const X = (v) => x0 + v * (x1 - x0);
    const Yv = (v) => bottom - v * (bottom - top);

    const root = stage(figure, { rows, width });
    root.setAttribute("aria-label", "Reliability diagram: for each band of reported scores, the share of emails that were actually phishing");
    // The bin from the step-through above, shaded so its dot is easy to find.
    svg("rect", { x: X(SHOWN / BINS), y: top, width: X(1 / BINS) - X(0), height: bottom - top, class: "ink", fill: "currentColor", opacity: 0.1 }, root);
    svg("line", { x1: x0, y1: bottom, x2: x1, y2: bottom, class: "muted thin" }, root);
    svg("line", { x1: x0, y1: top, x2: x0, y2: bottom, class: "muted thin" }, root);
    for (let m = 1; m < BINS; m++) svg("line", { x1: X(m / BINS), y1: top, x2: X(m / BINS), y2: bottom, class: "thin", style: "stroke: var(--demo-line)" }, root);
    svg("line", { x1: X(0), y1: Yv(0), x2: X(1), y2: Yv(1), class: "muted dashed thin" }, root);
    for (const v of [0, 0.5, 1]) {
      svg("text", { x: x0 - 8, y: Yv(v), "text-anchor": "end", "dominant-baseline": "central", class: "muted", text: String(v) }, root);
      svg("text", { x: X(v), y: bottom + 8, "text-anchor": v === 0 ? "start" : v === 1 ? "end" : "middle", "dominant-baseline": "hanging", class: "muted", text: String(v) }, root);
    }
    svg("text", { x: (x0 + x1) / 2, y: bottom + 36, "text-anchor": "middle", "dominant-baseline": "hanging", class: "muted", text: "average score" }, root);
    svg("text", { x: x0 + 10, y: top + 2, "dominant-baseline": "hanging", class: "orange", text: "share phishing" }, root);
    // The bottom right corner never holds a dot, so the note about the diagonal goes there.
    svg("text", { x: x1 - 6, y: bottom - 8, "text-anchor": "end", class: "muted", text: "dashed line: calibrated" }, root);

    const gaps = svg("g", { style: RED }, root);
    const gapLines = Array.from({ length: BINS }, () => svg("line", { class: "thick" }, gaps));
    const path = svg("polyline", { class: "orange" }, root);
    const dotGroup = svg("g", { class: "orange" }, root);
    const binDots = Array.from({ length: BINS }, () => svg("circle", { r: 4.5, fill: "currentColor" }, dotGroup));
    const gapLabel = svg("text", { "dominant-baseline": "central", class: "halo", style: RED, text: "gap" }, root);

    const out = readout(figure);
    const ctl = controls(figure);
    const btns = buttons(figure);
    let k = 1;

    function render() {
      const n = new Array(BINS).fill(0), sumQ = new Array(BINS).fill(0), pos = new Array(BINS).fill(0);
      for (let i = 0; i < N; i++) {
        const q = sigmoid(k * z[i]);
        const m = Math.min(BINS - 1, Math.floor(q * BINS));
        n[m]++; sumQ[m] += q; pos[m] += y[i];
      }
      const pts = [];
      let ece = 0, lines = ["shaded bin, 0.8 to 0.9: no emails", " "];
      gapLabel.style.display = "none";
      for (let m = 0; m < BINS; m++) {
        const show = n[m] > 0;
        binDots[m].style.display = gapLines[m].style.display = show ? "" : "none";
        if (!show) continue;
        const conf = sumQ[m] / n[m], acc = pos[m] / n[m];
        ece += n[m] / N * Math.abs(acc - conf);
        binDots[m].setAttribute("cx", X(conf)); binDots[m].setAttribute("cy", Yv(acc));
        gapLines[m].setAttribute("x1", X(conf)); gapLines[m].setAttribute("y1", Yv(conf));
        gapLines[m].setAttribute("x2", X(conf)); gapLines[m].setAttribute("y2", Yv(acc));
        pts.push(`${X(conf)},${Yv(acc)}`);
        if (m !== SHOWN) continue;
        // The gap is the difference of the two rounded numbers printed beside it, so the line adds up.
        const gap = Math.abs(Number(fmt(conf)) - Number(fmt(acc)));
        lines = [
          `shaded bin, 0.8 to 0.9: ${n[m]} emails`,
          `score ${fmt(conf)}, <span class="orange">phishing ${fmt(acc)}</span>, <span style="${RED}">gap ${fmt(gap)}</span>`,
        ];
        if (gap >= 0.05) {
          gapLabel.style.display = "";
          gapLabel.setAttribute("x", X(conf) + 9); gapLabel.setAttribute("y", (Yv(conf) + Yv(acc)) / 2);
        }
      }
      path.setAttribute("points", pts.join(" "));
      lines.push(`<span style="${RED}">ECE, the weighted average gap = <b>${fmt(ece, 3)}</b></span>`);
      out.innerHTML = lines.join("\n");
    }

    const kSlider = slider(ctl, { label: "stretch k", min: 0.25, max: 3, step: 0.05, value: 1, format: (v) => v.toFixed(2) }, (v) => {
      k = v;
      if (z) render();
    });
    button(btns, "Calibrated", () => kSlider.set(1));
    button(btns, "Overconfident", () => kSlider.set(2));
    button(btns, "New 10,000 emails", () => { seed++; draw10k(); render(); });
    draw10k();
    render();
  })();
})();

// Step-through: 100 test emails, the never-flag filter, the real filter, then the same squares
// sorted into the four confusion-matrix groups.
(function () {
  const SQ = 17;
  // Squares 0..9 are the phishing emails. The real filter flags squares 0..6 (TP) and 10 (FP).
  const flagged = (i) => i < 7 || i === 10;
  const TP = 7, FN = 3, FP = 1, TN = 89;
  // Where square i sits in the 10 × 10 test set (whose left edge is x0), and in its matrix cell.
  const inGrid = (i, x0) => [x0 + (i % 10) * 25, 40 + Math.floor(i / 10) * 25];
  const inCell = (i) => (i < 7 ? [114 + i * 22, 64] : i < 10 ? [286 + (i - 7) * 22, 64]
    : i === 10 ? [114, 114] : [286 + ((i - 11) % 15) * 22, 114 + Math.floor((i - 11) / 15) * 22]);
  const L = 104, M = 276, R = 624, T = 40, MID = 90, B = 250; // the matrix's edges and dividers
  Learn.demo(document.getElementById("demo-confusion"), {
    height: 320,
    label: "A grid of 100 test emails, 10 of them phishing, sorted into true and false positives and negatives",
    steps: [
      { s: { never: 0, flag: 0, side: 0, sort: 0, prec: 0, rec: 0 }, cap: "The test set is 100 emails. The 10 orange squares are phishing. The 90 grey squares are legitimate." },
      { s: { never: 1, side: 1 }, cap: "A filter that never flags anything is right about all 90 legitimate emails and wrong about all 10 phishing ones. Each red × is a wrong answer. Its accuracy is 90 ÷ 100 = 0.90, and it caught no phishing at all." },
      { s: { never: 0, flag: 1 }, cap: "The real filter flags 8 emails, drawn as filled squares. 7 are phishing and 1 is legitimate. It misses 3 phishing emails. It gets 96 right, so its accuracy is 0.96." },
      { s: { sort: 1 }, cap: "Now sort the 100 answers into four groups. The phishing row has 7 flagged (TP) and 3 missed (FN). The legit row has 1 flagged (FP) and 89 left alone (TN)." },
      { s: { prec: 1 }, cap: "Precision looks only at the flagged column. Of the 8 flagged emails, 7 are phishing. So precision is 7 ÷ 8 = 0.875." },
      { s: { prec: 0, rec: 1 }, cap: "Recall looks only at the phishing row. Of the 10 phishing emails, the filter caught 7. So recall is 7 ÷ 10 = 0.70." },
    ],
    draw(ctx, s, c, d) {
      // While the squares travel, the old labels leave first and the new ones arrive last.
      const grid = d.clamp(1 - s.sort / 0.4, 0, 1), frame = d.clamp(s.sort * 2 - 1, 0, 1);
      const tally = d.clamp((s.never + s.flag) * 2 - 1, 0, 1) * grid;
      const x0 = 199 - 169 * s.side; // the grid starts centered, then moves left to make room

      if (grid > 0.01) {
        ctx.globalAlpha = grid;
        d.text("10 phishing", x0 + 121, 24, { c: c.orange, s: 13, a: "center", w: 700 });
        d.text("90 legit", x0 + 121, 300, { c: c.muted, s: 13, a: "center", w: 700 });
      }
      if (tally > 0.01) {
        const right = Math.round(100 - 10 * s.never - 4 * s.flag);
        ctx.globalAlpha = tally;
        d.panel(c, 300, 40, 320, 242);
        d.text(s.never > s.flag ? "never-flag filter" : "real filter, p ≥ 0.5", 318, 66, { c: c.muted, s: 13, w: 700 });
        d.text(`right   ${right}`, 318, 108, { c: c.ink, s: 16 });
        const mark = 332 + d.parts([[`wrong   ${100 - right}`, c.red]], 318, 138, { s: 16 }); // the same × as on the squares
        d.line(mark - 5, 133, mark + 5, 143, c.red, 2.5); d.line(mark + 5, 133, mark - 5, 143, c.red, 2.5);
        d.text("accuracy", 318, 184, { c: c.muted, s: 13 });
        d.text(`${right} ÷ 100 = ${(right / 100).toFixed(2)}`, 318, 212, { c: c.ink, s: 20, w: 700 });
        d.text(`phishing caught: ${Math.round(7 * s.flag)} of 10`, 318, 258, { c: c.orange, s: 14, w: 700 });
      }

      // A step that looks at one column or one row dims everything outside it.
      const dimmed = (isFlagged, isPhish) => 1 - 0.75 * s.sort * Math.max(isFlagged ? 0 : s.prec, isPhish ? 0 : s.rec);
      if (frame > 0.01) {
        ctx.globalAlpha = frame;
        d.text("flagged", (L + M) / 2, 24, { c: c.muted, s: 13, a: "center", w: 700 });
        d.text("not flagged", (M + R) / 2, 24, { c: c.muted, s: 13, a: "center", w: 700 });
        d.text("phishing", 22, (T + MID) / 2, { c: c.orange, s: 13, w: 700 });
        d.text("legit", 22, (MID + B) / 2, { c: c.muted, s: 13, w: 700 });
        d.rect(L, T, R - L, B - T, null, c.muted, 1.5);
        d.line(M, T, M, B, c.muted, 1.5); d.line(L, MID, R, MID, c.muted, 1.5);
        const tag = (str, x, y, color, isFlagged, isPhish) => {
          ctx.globalAlpha = frame * dimmed(isFlagged, isPhish);
          d.text(str, x, y, { c: color, s: 13, w: 700 });
        };
        tag(`TP ${TP}`, 114, 53, c.ink, true, true); tag(`FN ${FN}`, 286, 53, c.red, false, true);
        tag(`FP ${FP}`, 114, 103, c.red, true, false); tag(`TN ${TN}`, 286, 103, c.ink, false, false);
        if (s.prec > 0.01) { ctx.globalAlpha = frame * s.prec; d.rect(L, T, M - L, B - T, null, c.blue, 4); }
        if (s.rec > 0.01) { ctx.globalAlpha = frame * s.rec; d.rect(L, T, R - L, MID - T, null, c.green, 4); }
        const equation = (alpha, name, color, formula, numbers) => {
          if (alpha < 0.05) return;
          ctx.globalAlpha = frame * alpha;
          d.parts([[name, color], [formula, c.muted], [numbers, c.ink]], 320, 288, { s: 15, a: "center", w: 700 });
        };
        equation(s.prec, "precision", c.blue, " = TP ÷ (TP + FP) = ", `${TP} ÷ (${TP} + ${FP}) = 0.875`);
        equation(s.rec, "recall", c.green, " = TP ÷ (TP + FN) = ", `${TP} ÷ (${TP} + ${FN}) = 0.70`);
        equation(1 - Math.max(s.prec, s.rec), "accuracy", c.ink, " = (TP + TN) ÷ 100 = ", `(${TP} + ${TN}) ÷ 100 = 0.96`);
      }

      for (let i = 0; i < 100; i++) {
        const [gx, gy] = inGrid(i, x0), [cx, cy] = inCell(i);
        const x = gx + (cx - gx) * s.sort, y = gy + (cy - gy) * s.sort;
        const phish = i < 10, color = phish ? c.orange : c.muted, alpha = dimmed(flagged(i), phish);
        ctx.globalAlpha = alpha;
        d.rect(x, y, SQ, SQ, null, color, 2);
        if (flagged(i) && s.flag > 0.01) { ctx.globalAlpha = alpha * s.flag; d.rect(x, y, SQ, SQ, color); }
        const wrong = d.clamp((phish ? s.never : 0) + (flagged(i) !== phish ? s.flag : 0), 0, 1);
        if (wrong > 0.01) {
          // On a filled square the × gets a dark edge first, so the red stays readable.
          ctx.globalAlpha = alpha * wrong;
          for (const [stroke, w] of flagged(i) ? [[c.bg, 6.5], [c.red, 2.5]] : [[c.red, 2.5]]) {
            d.line(x + 3, y + 3, x + SQ - 3, y + SQ - 3, stroke, w);
            d.line(x + SQ - 3, y + 3, x + 3, y + SQ - 3, stroke, w);
          }
        }
      }
      ctx.globalAlpha = 1;
    },
  });
})();

// Step-through: slide the threshold across the scored emails and watch precision and recall trade.
(function () {
  // Scores in hundredths, from the worked example's 100 test emails. The other 79 legitimate
  // emails score under 0.10 and are drawn as one box.
  const phish = [22, 36, 42, 51, 54, 56, 73, 86, 90, 96];
  const legit = [13, 13, 17, 17, 19, 19, 20, 27, 29, 31, 63];
  const X = (v) => 76 + v * 510, ROOF = 44, ROW_P = 78, ROW_L = 116, AX = 164;
  const BAR = { x: 112, w: 220, h: 16 };
  Learn.demo(document.getElementById("demo-threshold"), {
    height: 280,
    label: "Test emails placed along a line by score, with a threshold that moves and bars for the recall and precision at each position",
    steps: [
      { s: { t: 0.5, show: 0, f1: 0 }, cap: "Each dot is one test email, placed by its score p. The 10 orange dots are phishing and the grey dots are legitimate. The box marked +79 stands for 79 more legitimate emails that all score under 0.10." },
      { s: { show: 1 }, cap: "Set the threshold t = 0.5. Filled dots are flagged. The filter catches 7 of the 10 phishing emails, so recall is 0.70. 7 of its 8 flags are right, so precision is 0.88." },
      { s: { t: 0.2 }, cap: "Lower t to 0.2. Now all 10 phishing emails are flagged, so recall is 1.00. But 5 legitimate emails are flagged too. Precision drops to 10 ÷ 15 = 0.67." },
      { s: { t: 0.8 }, cap: "Raise t to 0.8. Only 3 emails are flagged and all 3 are phishing, so precision is 1.00. The filter now misses 7 phishing emails. Recall is 0.30." },
      { s: { t: 0.34, f1: 1 }, cap: "At t = 0.34 the filter flags 9 phishing emails and 1 legitimate one. Precision and recall are both 0.90, and so is F1, its highest value on this test set." },
    ],
    draw(ctx, s, c, d) {
      const tx = X(s.t), cut = s.t * 100 - 1e-6;
      if (s.show > 0.01) { // the flagged side of the threshold
        ctx.globalAlpha = 0.12 * s.show;
        d.rect(tx, ROOF, X(1) + 24 - tx, AX - ROOF, c.ink);
        ctx.globalAlpha = 1;
      }
      d.line(X(0), AX, X(1) + 24, AX, c.muted, 1.5);
      for (let k = 0; k <= 10; k++) {
        d.line(X(k / 10), AX - 4, X(k / 10), AX + 4, c.muted, 1.5);
        if (k % 2 === 0) d.text(d.fmt(k / 10, 1), X(k / 10), AX + 16, { c: c.muted, s: 12, a: "center" });
      }
      d.text("phishing", 8, ROW_P, { c: c.orange, s: 12, w: 700 });
      d.text("legit", 8, ROW_L, { c: c.muted, s: 12, w: 700 });
      d.text("score p", 8, AX, { c: c.muted, s: 12 });
      const mark = (x, y, color, on) => {
        d.dot(x, y, 7, color);
        if (on < 0.99) { ctx.globalAlpha = 1 - on; d.dot(x, y, 4.5, c.bg); ctx.globalAlpha = 1; }
      };
      let tp = 0, fp = 0;
      for (const v of phish) { const on = v >= cut; if (on) tp++; mark(X(v / 100), ROW_P, c.orange, on ? s.show : 0); }
      let prev = -1, stack = 0;
      for (const v of legit) {
        stack = v === prev ? stack + 1 : 0; prev = v;
        const on = v >= cut; if (on) fp++;
        mark(X(v / 100), ROW_L + stack * 16, c.muted, on ? s.show : 0);
      }
      d.rect(X(0) + 2, ROW_L - 10, X(0.09) - X(0) - 2, 20, c.bg, c.muted, 2);
      d.text("+79", (X(0) + 2 + X(0.09)) / 2, ROW_L, { c: c.muted, s: 12, a: "center", w: 700 });
      if (s.show > 0.01) {
        ctx.globalAlpha = s.show;
        d.line(tx, 30, tx, AX, c.ink, 2, [6, 5]);
        d.text(`t = ${d.fmt(s.t, 2)}`, d.clamp(tx, 110, 590), 16, { c: c.ink, a: "center", w: 700 });
        d.text("flagged →", Math.min(tx + 8, 540), ROOF + 10, { c: c.ink, s: 12 });
      }
      // Each bar is a whole group of emails, and its colored part is the share that counts.
      // Before there is a threshold the two bars wait, dimmed and empty.
      const P = tp / (tp + fp), R = tp / 10, F = 2 * P * R / (P + R);
      const bar = (y, name, color, value, pieces, note, alpha) => {
        ctx.globalAlpha = alpha * (0.3 + 0.7 * s.show);
        d.text(name, 8, y, { c: color, s: 13, w: 700 });
        d.rect(BAR.x, y - BAR.h / 2, BAR.w, BAR.h, null, c.muted, 1.5);
        if (s.show < 0.01) return;
        ctx.globalAlpha = alpha * s.show;
        d.rect(BAR.x, y - BAR.h / 2, BAR.w * value, BAR.h, color);
        for (let k = 1; k < pieces; k++) d.line(BAR.x + BAR.w * k / pieces, y - BAR.h / 2, BAR.x + BAR.w * k / pieces, y + BAR.h / 2, c.bg, 2);
        d.rect(BAR.x, y - BAR.h / 2, BAR.w, BAR.h, null, c.muted, 1.5);
        d.text(value.toFixed(2), BAR.x + BAR.w + 12, y, { c: color, s: 15, w: 700 });
        d.text(note, BAR.x + BAR.w + 66, y, { c: c.muted, s: 12 });
      };
      bar(208, "recall", c.green, R, 10, `${tp} of 10 phishing caught`, 1);
      bar(234, "precision", c.blue, P, tp + fp, `${tp} of ${tp + fp} flags right`, 1);
      if (s.f1 > 0.01) bar(260, "F1", c.ink, F, 1, "high only when both are", s.f1);
      ctx.globalAlpha = 1;
    },
  });
})();

// Step-through: one bin of scores, calibrated and then stretched (overconfident).
(function () {
  const X = (v) => 40 + v * 560, rowA = 92, rowB = 216, H = 34;
  Learn.demo(document.getElementById("demo-calibration"), {
    height: 280,
    label: "Two bars comparing what a filter claims for emails scored 0.8 to 0.9 with the share that really were phishing",
    steps: [
      { s: { fillA: 0, b: 0, fillB: 0, gap: 0 }, cap: "The filter scored 122 emails between 0.8 and 0.9. Their average score is 0.85. So the filter claims about 85% of these emails are phishing." },
      { s: { fillA: 0.85 }, cap: "Check the labels. 85% of them really are phishing. The claim and the count match, so the filter is calibrated in this bin." },
      { s: { b: 1 }, cap: "Now double every raw score z before the sigmoid. The stretched filter puts 88 emails in the same bin, again with an average score of 0.85." },
      { s: { fillB: 0.64 }, cap: "Check the labels again. Only 64% of these 88 emails are phishing." },
      { s: { gap: 1 }, cap: "The gap is 0.85 − 0.64 = 0.21. The stretched filter is overconfident. It claims more than the labels support. ECE averages gaps like this one over all the bins." },
    ],
    draw(ctx, s, c, d) {
      // One row per filter: the box is every email in the bin, the orange part is the share that
      // really is phishing, and the bracket on top is the share the filter claims.
      const row = (y, title, fill, alpha) => {
        ctx.globalAlpha = alpha;
        d.text(title, X(0), y - 48, { c: c.ink, s: 13, w: 700 });
        if (fill > 0.005) {
          d.rect(X(0), y - H / 2, X(fill) - X(0), H, c.orange);
          d.text(`${Math.round(fill * 100)}% are phishing`, X(0) + 10, y, { c: c.bg, s: 13, w: 700 });
        }
        d.rect(X(0), y - H / 2, X(1) - X(0), H, null, c.muted, 2);
        d.line(X(0), y - H / 2 - 12, X(0.85), y - H / 2 - 12, c.ink, 2);
        d.line(X(0), y - H / 2 - 17, X(0), y - H / 2 - 7, c.ink, 2);
        d.line(X(0.85), y - H / 2 - 17, X(0.85), y + H / 2 + 6, c.ink, 3);
        d.text("claims 0.85", X(0.85) + 8, y - H / 2 - 13, { c: c.ink, s: 12, w: 700 });
        d.text("0", X(0), y + H / 2 + 14, { c: c.muted, s: 12, a: "center" });
        d.text("1", X(1), y + H / 2 + 14, { c: c.muted, s: 12, a: "center" });
      };
      row(rowA, "calibrated filter: 122 emails scored 0.8 to 0.9", s.fillA, 1);
      if (s.fillA > 0.84) d.text("match", X(0.85), rowA + H / 2 + 16, { c: c.ink, s: 13, a: "center", w: 700 });
      // The second filter waits, dimmed, until its step.
      const b = 0.28 + 0.72 * s.b;
      row(rowB, "stretched filter (2z): 88 emails scored 0.8 to 0.9", s.fillB, b);
      if (s.gap > 0.01) {
        ctx.globalAlpha = b * s.gap * 0.4;
        d.rect(X(0.64), rowB - H / 2, X(0.85) - X(0.64), H, c.red);
        ctx.globalAlpha = b * s.gap;
        d.rect(X(0.64), rowB - H / 2, X(0.85) - X(0.64), H, null, c.red, 2.5);
        d.text("gap 0.21", (X(0.64) + X(0.85)) / 2, rowB, { c: c.ink, s: 13, a: "center", w: 700 });
        d.text("overconfident", (X(0.64) + X(0.85)) / 2, rowB + H / 2 + 16, { c: c.red, s: 13, a: "center", w: 700 });
      }
      ctx.globalAlpha = 1;
    },
  });
})();

// Step-through: the standard error of an accuracy, and what a 4 times bigger test set buys.
(function () {
  const X = (v) => 70 + (v - 0.9) * 5000, A = 0.96, B = 0.94, AX = 244, U = 22;
  const se = (a, n) => Math.sqrt(a * (1 - a) / n);
  // Scores that other test sets of the same size might give: [standard errors from the measured
  // score, a little height so the rings don't sit on each other]. 7 of the 10 are within one.
  const others = [[-1.7, 3], [-1.15, -5], [-0.85, 5], [-0.55, -2], [-0.3, 6], [0.15, -6], [0.4, 4], [0.65, -4], [0.9, 2], [1.45, -3]];
  Learn.demo(document.getElementById("demo-stderr"), {
    height: 300,
    label: "Two filters' accuracies on an axis with error bars that shrink as the test set grows",
    steps: [
      { s: { bar: 0, b: 0, k: 1 }, cap: "Filter A scores 0.96 on 100 test emails. A different 100 emails would give a slightly different number. The small rings show where other test sets might land." },
      { s: { bar: 1 }, cap: "The standard error is the typical size of that difference. For 100 emails it is about 0.02. The bar reaches one standard error to each side of 0.96." },
      { s: { b: 1 }, cap: "Filter B scores 0.94 on the same 100 emails. The gap between A and B is 0.02, about one standard error. The bars overlap, so this test can't tell which filter is better." },
      { s: { k: 2 }, cap: "Suppose the scores held on 400 emails. 4 times the emails halves each standard error, to about 0.01. The bars still touch." },
      { s: { k: 4 }, cap: "On 1,600 emails each standard error halves again, to about 0.005. The bars no longer overlap. A gap of 0.02 on a test set this size is worth believing." },
    ],
    draw(ctx, s, c, d) {
      const n = 100 * s.k * s.k;
      d.line(X(0.9), AX, X(1), AX, c.muted, 1.5);
      for (let k = 0; k <= 10; k++) {
        const v = 0.9 + k / 100;
        d.line(X(v), AX - 4, X(v), AX + 4, c.muted, 1.5);
        if (k % 2 === 0) d.text(v.toFixed(2), X(v), AX + 18, { c: c.muted, s: 12, a: "center" });
      }
      d.text("accuracy", X(0.95), AX + 40, { c: c.muted, s: 12, a: "center" });

      // The test set as a square of emails: 4 times the emails doubles its side.
      const side = U * s.k;
      ctx.globalAlpha = 0.3;
      d.rect(24, 18, side, side, c.ink);
      ctx.globalAlpha = 1;
      for (let g = U; g < side - 1; g += U) { d.line(24 + g, 18, 24 + g, 18 + side, c.bg, 1.5); d.line(24, 18 + g, 24 + side, 18 + g, c.bg, 1.5); }
      d.rect(24, 18, side, side, null, c.ink, 2);
      d.text("test set", 36 + side, 28, { c: c.muted, s: 12 });
      d.text(`${Math.round(n).toLocaleString("en-US")} emails`, 36 + side, 48, { c: c.ink, s: 15, w: 700 });

      const row = (y, name, a, color, alpha, labelEnd) => {
        if (alpha < 0.01) return;
        const e = se(a, n);
        ctx.globalAlpha = alpha;
        d.line(X(a), y + 12, X(a), AX, color, 1, [3, 4]);
        if (s.bar > 0.01) {
          ctx.globalAlpha = alpha * s.bar * 0.3;
          d.rect(X(a - e), y - 11, X(a + e) - X(a - e), 22, color);
          ctx.globalAlpha = alpha * s.bar;
          d.line(X(a - e), y - 11, X(a - e), y + 11, color, 2);
          d.line(X(a + e), y - 11, X(a + e), y + 11, color, 2);
        }
        ctx.globalAlpha = alpha * 0.85;
        for (const [far, dy] of others) { d.dot(X(a + far * e), y + dy, 4, color); d.dot(X(a + far * e), y + dy, 2.4, c.bg); }
        ctx.globalAlpha = alpha;
        d.dot(X(a), y, 7, color);
        if (labelEnd) {
          d.parts([[`${name}: ${a.toFixed(2)} ± ${d.fmt(e, 3)}`, color]], labelEnd, y - 26, { s: 13, a: "right", w: 700 });
        } else { // the ± part arrives with the bar
          const w = d.parts([[`${name}: ${a.toFixed(2)}`, color]], X(a) - 55, y - 26, { s: 13, w: 700 });
          ctx.globalAlpha = alpha * s.bar;
          d.text(` ± ${d.fmt(e, 3)}`, X(a) - 55 + w, y - 26, { c: color, s: 13, w: 700 });
        }
        ctx.globalAlpha = 1;
      };
      row(126, "filter A", A, c.cyan, 1);
      row(186, "filter B", B, c.purple, s.b, X(A) - 10); // its label stops short of A's dashed line
      if (s.b > 0.01) { // the gap between the two scores, to compare with the bars
        ctx.globalAlpha = s.b;
        d.line(X(B), AX - 14, X(A), AX - 14, c.ink, 1.5);
        d.line(X(B), AX - 19, X(B), AX - 9, c.ink, 1.5); d.line(X(A), AX - 19, X(A), AX - 9, c.ink, 1.5);
        d.text("gap 0.02", (X(A) + X(B)) / 2, AX - 26, { c: c.ink, s: 12, a: "center", w: 700 });
        ctx.globalAlpha = 1;
      }
    },
  });
})();
