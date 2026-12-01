// Unit 03: a die's running average closing in on E[X], and Bayes' rule counted out on 1,000 emails.
// Colors, shared with the step-through above it: blue is what the rolls gave, orange is the true
// value, and the green funnel is the typical miss.
(function () {
  const figure = document.getElementById("dice");
  if (!figure) return;
  const { svg, stage, buttons, button, readout, loop, fmt } = Learn;

  const width = 720, rows = 15;
  const top = 40, bottom = 214;
  const maxN = 10000;

  // `marks` are the true chances to print beside the orange ticks.
  const dice = {
    fair: { name: "fair die", p: [1, 1, 1, 1, 1, 1].map((v) => v / 6), marks: [[1 / 6, "1/6"]] },
    loaded: { name: "loaded die", p: [0.1, 0.1, 0.1, 0.1, 0.1, 0.5], marks: [[0.1, "0.1"], [0.5, "0.5"]] },
  };
  for (const d of Object.values(dice)) {
    // Rounded, so adding up tenths can't leave 4.5 as 4.499999.
    d.mean = Number(d.p.reduce((s, q, i) => s + q * (i + 1), 0).toFixed(6));
    d.sd = Math.sqrt(d.p.reduce((s, q, i) => s + q * (i + 1 - d.mean) ** 2, 0));
  }
  let die = dice.fair;

  // Left: share of rolls per face (blue bars) against the true chances (orange ticks).
  const barW = 30, barGap = 14, hx0 = 62;
  const pMax = 0.6;
  const BX = (i) => hx0 + i * (barW + barGap);
  // A bar stops at the top of the chart: after one roll, one face holds every roll so far.
  const HY = (q) => bottom - (Math.min(q, pMax) / pMax) * (bottom - top);
  // Right: running average against the number of rolls, on a log scale from 1 to 10,000.
  const rx0 = 392, rx1 = 702;
  const RX = (n) => rx0 + (Math.log10(n) / 4) * (rx1 - rx0);
  const RY = (m) => bottom - ((m - 1) / 5) * (bottom - top);

  const root = stage(figure, { rows, width });
  root.setAttribute("aria-label", "Histogram of die rolls next to the running average of the rolls, which closes in on the expected value as rolls pile up");

  svg("text", { x: hx0, y: 18, class: "blue", text: "share of rolls" }, root);
  svg("line", { x1: hx0 - 6, y1: bottom, x2: BX(5) + barW + 6, y2: bottom, class: "muted thin" }, root);
  const bars = [], ticks = [];
  for (let i = 0; i < 6; i++) {
    bars.push(svg("rect", { x: BX(i), width: barW, y: bottom, height: 0, class: "blue", fill: "currentColor" }, root));
    ticks.push(svg("line", { x1: BX(i) - 4, x2: BX(i) + barW + 4, class: "orange" }, root));
    svg("text", { x: BX(i) + barW / 2, y: bottom + 22, "text-anchor": "middle", text: String(i + 1) }, root);
  }
  const marks = [0, 1].map(() => svg("text", { x: hx0 - 10, "text-anchor": "end", class: "orange" }, root));
  svg("text", { x: (BX(0) + BX(5) + barW) / 2, y: bottom + 52, "text-anchor": "middle", class: "muted", text: "face" }, root);

  svg("text", { x: rx0, y: 18, class: "blue", text: "running average" }, root);
  const funnel = svg("polygon", { class: "green", style: "opacity: 0.3" }, root);
  svg("line", { x1: rx0, y1: bottom, x2: rx1, y2: bottom, class: "muted thin" }, root);
  svg("line", { x1: rx0, y1: top, x2: rx0, y2: bottom, class: "muted thin" }, root);
  [[1, "1"], [10, "10"], [100, "100"], [1000, "1k"], [10000, "10k"]].forEach(([n, label]) => {
    svg("line", { x1: RX(n), y1: bottom, x2: RX(n), y2: bottom + 5, class: "muted thin" }, root);
    svg("text", { x: RX(n), y: bottom + 22, "text-anchor": "middle", class: "muted", text: label }, root);
  });
  svg("text", { x: (rx0 + rx1) / 2, y: bottom + 52, "text-anchor": "middle", class: "muted", text: "number of rolls (N)" }, root);
  // Set back from the axis so this "1" doesn't run into the x-axis "1" when labels scale up on phones.
  [1, 6].forEach((m) => svg("text", { x: rx0 - 14, y: RY(m) + 4, "text-anchor": "end", class: "muted", text: String(m) }, root));
  const meanLine = svg("line", { x1: rx0, x2: rx1, class: "orange dashed" }, root);
  const meanLabel = svg("text", { x: rx1, "text-anchor": "end", class: "orange halo" }, root);
  const path = svg("polyline", { class: "blue" }, root);
  const dot = svg("circle", { r: 4, class: "blue", fill: "currentColor" }, root);

  const out = readout(figure);
  const btns = buttons(figure);

  let counts, N, sum, points, pending;
  function reset() {
    counts = [0, 0, 0, 0, 0, 0];
    N = 0; sum = 0; points = []; pending = 0;
  }

  // Everything that depends on which die is in use: the funnel, the E[X] line and the true chances.
  function drawDie() {
    const clamp = (m) => Math.max(1, Math.min(6, m));
    const edge = (sign) => {
      const pts = [];
      for (let e = 0; e <= 4.0001; e += 0.05) {
        const n = 10 ** e;
        pts.push(`${RX(n).toFixed(1)},${RY(clamp(die.mean + sign * die.sd / Math.sqrt(n))).toFixed(1)}`);
      }
      return pts;
    };
    funnel.setAttribute("points", edge(1).concat(edge(-1).reverse()).join(" "));
    meanLine.setAttribute("y1", RY(die.mean));
    meanLine.setAttribute("y2", RY(die.mean));
    meanLabel.setAttribute("y", RY(die.mean) - 8);
    meanLabel.textContent = `E[X] = ${die.mean}`;
    die.p.forEach((q, i) => { ticks[i].setAttribute("y1", HY(q)); ticks[i].setAttribute("y2", HY(q)); });
    marks.forEach((node, k) => {
      const mark = die.marks[k];
      node.textContent = mark ? mark[1] : "";
      if (mark) node.setAttribute("y", HY(mark[0]) + 4);
    });
  }

  function rollOnce() {
    let u = Math.random(), face = 5;
    for (let i = 0; i < 6; i++) {
      if (u < die.p[i]) { face = i; break; }
      u -= die.p[i];
    }
    counts[face]++;
    N++;
    sum += face + 1;
    // Keep a point whenever the path has moved at least a unit to the right, so 10,000 rolls stay cheap to draw.
    const x = RX(N);
    if (!points.length || x - points[points.length - 1][0] >= 1) points.push([x, RY(sum / N)]);
  }

  function roll(k) {
    for (let j = 0; j < k && N < maxN; j++) rollOnce();
  }

  // The widget opens with ten rolls already made, so the bars and the path are on screen.
  function start() {
    reset();
    roll(10);
  }

  let player = null, toggle = null, once = null;
  function draw() {
    counts.forEach((c, i) => {
      const share = N ? c / N : 0;
      bars[i].setAttribute("y", HY(share));
      bars[i].setAttribute("height", bottom - HY(share));
    });
    const current = N ? [RX(N), RY(sum / N)] : null;
    const pts = current ? points.concat([current]) : [];
    path.setAttribute("points", pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" "));
    dot.style.display = current ? "" : "none";
    if (current) { dot.setAttribute("cx", current[0]); dot.setAttribute("cy", current[1]); }

    const mean = N ? sum / N : NaN;
    const rolls = N.toLocaleString("en-US");
    // Two decimals are enough until the misses get small.
    const digits = N < 1000 ? 2 : 3;
    out.innerHTML =
      `${die.name}: <span class="orange">E[X] = ${die.mean}</span>, σ = ${fmt(die.sd)}\n` +
      `rolls N = ${rolls}\n` +
      (N ? `<span class="blue">running average = <b>${fmt(mean, digits)}</b></span>   miss = ${fmt(Math.abs(mean - die.mean), digits)}\n` : "no rolls yet\n") +
      `<span class="green">typical miss</span> σ/√N = ${fmt(die.sd)}/√${N ? rolls : "N"}` + (N ? ` = ${fmt(die.sd / Math.sqrt(N), digits)}` : "");
    if (!toggle) return;
    toggle.textContent = player.playing ? "Pause" : N >= maxN ? "Replay" : "Play";
    // No rolls are left after 10,000, so the button dims instead of doing nothing.
    once.disabled = N >= maxN;
    once.style.opacity = once.disabled ? 0.4 : "";
  }

  start();
  drawDie();

  player = loop(figure, (dt) => {
    if (dt) {
      // Roll faster as N grows, so each tenfold step on the log axis takes about the same time.
      pending += Math.max(5, N * 0.75) * dt;
      const k = Math.floor(pending);
      pending -= k;
      roll(k);
      if (N >= maxN) player.pause();
    }
    draw();
  });
  // It waits for the reader. Playing on its own would use up the rolls before they try one.
  player.pause();

  toggle = button(btns, "Play", () => {
    if (player.playing) player.pause();
    else {
      if (N >= maxN) reset();
      player.play();
    }
    draw();
  });
  once = button(btns, "Roll once", () => { player.pause(); roll(1); draw(); });
  button(btns, "Clear", () => { player.pause(); reset(); draw(); });
  const which = button(btns, "Use loaded die", () => {
    die = die === dice.fair ? dice.loaded : dice.fair;
    which.textContent = die === dice.fair ? "Use loaded die" : "Use fair die";
    player.pause();
    start();
    drawDie();
    draw();
  });
})();

(function () {
  const figure = document.getElementById("bayes");
  if (!figure) return;
  const { svg, stage, controls, slider, readout } = Learn;

  const width = 720, rows = 17;
  const cols = 50, gridRows = 20, cell = 11, total = cols * gridRows;
  const x0 = (width - cols * cell) / 2, x1 = x0 + cols * cell, y0 = 6, gridBottom = y0 + gridRows * cell;
  // Under the grid: the flagged pile stretched into one bar, so its orange share can be read off.
  const barY = gridBottom + 44, barH = 24;

  const root = stage(figure, { rows, width });
  root.setAttribute("aria-label", "1,000 emails as squares, colored by whether they are phishing and whether the filter flagged them, above a bar that shows how much of the flagged pile is phishing");

  // Column by column: missed phishing, flagged phishing, flagged legit, then the unflagged legit rest.
  // That keeps every flagged email in one run, so you can compare orange to blue inside it.
  const cells = [];
  for (let i = 0; i < total; i++) {
    const c = Math.floor(i / gridRows), r = i % gridRows;
    cells.push(svg("rect", { x: x0 + c * cell + 1, y: y0 + r * cell + 1, width: cell - 2, height: cell - 2, fill: "currentColor" }, root));
  }
  const zoom = [0, 1].map(() => svg("polyline", { class: "ink thin" }, root));
  const outline = svg("path", { class: "ink" }, root);
  // Low in the wedge between the two lines, where it is widest.
  svg("text", { x: x0 + 8, y: barY - 7, class: "halo", text: "flagged pile" }, root);
  const barPhish = svg("rect", { x: x0, y: barY, height: barH, class: "orange", fill: "currentColor" }, root);
  const barLegit = svg("rect", { y: barY, height: barH, class: "blue", fill: "currentColor" }, root);
  svg("rect", { x: x0, y: barY, width: x1 - x0, height: barH, class: "ink", fill: "none", stroke: "currentColor", "stroke-width": 2 }, root);
  const phishLabel = svg("text", { x: x0, y: barY + barH + 22, class: "orange" }, root);
  const legitLabel = svg("text", { x: x1, y: barY + barH + 22, "text-anchor": "end", class: "blue" }, root);

  const out = readout(figure);
  const ctl = controls(figure);
  const pct = (v) => `${Number((v * 100).toFixed(1))}%`;
  // Up to four decimals, without trailing zeros: 0.009, not 0.0090.
  const num = (v) => String(Number(v.toFixed(4)));
  let prior = 0.01, hit = 0.9, falseAlarm = 0.05;

  function draw() {
    const nPhish = Math.round(total * prior);
    const nCaught = Math.min(nPhish, Math.round(total * prior * hit));
    const nLegit = total - nPhish;
    const nFalse = Math.min(nLegit, Math.round(nLegit * falseAlarm));
    const missed = nPhish - nCaught;
    cells.forEach((rect, i) => {
      let cls;
      if (i < missed) cls = "orange faint";
      else if (i < nPhish) cls = "orange";
      else if (i < nPhish + nFalse) cls = "blue";
      else cls = "muted faint";
      rect.setAttribute("class", cls);
    });

    // Outline the flagged run. It can start partway down one column and end partway down another.
    const last = nPhish + nFalse - 1;
    const c0 = Math.floor(missed / gridRows), r0 = missed % gridRows;
    const c1 = Math.floor(last / gridRows), r1 = last % gridRows;
    const X = (c) => x0 + c * cell, Y = (r) => y0 + r * cell;
    outline.setAttribute("d", c0 === c1
      ? `M${X(c0)},${Y(r0)} H${X(c0 + 1)} V${Y(r1 + 1)} H${X(c0)} Z`
      : `M${X(c0)},${Y(r0)} H${X(c0 + 1)} V${Y(0)} H${X(c1 + 1)} V${Y(r1 + 1)} H${X(c1)} V${Y(gridRows)} H${X(c0)} Z`);
    // Two lines open the pile out into the bar below it. A pile that ends partway down its
    // only column first drops to the foot of the grid, so the lines never cut across the squares.
    const pileRight = X(c0 === c1 || r1 === gridRows - 1 ? c1 + 1 : c1);
    const pileBottom = c0 === c1 ? Y(r1 + 1) : gridBottom;
    [[X(c0), x0], [pileRight, x1]].forEach(([from, to], k) => {
      zoom[k].setAttribute("points", `${from},${pileBottom} ${from},${gridBottom} ${to},${barY}`);
    });

    const flagPhish = hit * prior, flagLegit = falseAlarm * (1 - prior);
    const pFlag = flagPhish + flagLegit;
    // The sliders keep the base rate and catch rate above zero, so P(flag) never is.
    const posterior = flagPhish / pFlag;
    // The total as printed: the two rounded parts added up, so the line's own sum is right.
    const shownFlag = num(Number(num(flagPhish)) + Number(num(flagLegit)));
    const split = x0 + (x1 - x0) * posterior;
    barPhish.setAttribute("width", split - x0);
    barLegit.setAttribute("x", split);
    barLegit.setAttribute("width", x1 - split);
    const share = Math.round(posterior * 100);
    phishLabel.textContent = `${share}% phishing`;
    legitLabel.textContent = `${100 - share}% false alarms`;

    out.innerHTML =
      `<span class="orange">phishing: ${nPhish} of 1,000, ${nCaught} flagged</span>\n` +
      `legit:    ${nLegit} of 1,000, <span class="blue">${nFalse} flagged</span>\n` +
      `P(flag) = <span class="orange">${num(flagPhish)}</span> + <span class="blue">${num(flagLegit)}</span> = ${shownFlag}\n` +
      `P(phish|flag) = <span class="orange">${num(flagPhish)}</span> / ${shownFlag} = <span class="orange"><b>${posterior.toFixed(3)}</b></span>`;
  }

  slider(ctl, { label: "base rate", min: 0.005, max: 0.5, step: 0.005, value: prior, format: pct }, (v) => { prior = v; draw(); });
  slider(ctl, { label: "catch rate", min: 0.5, max: 1, step: 0.01, value: hit, format: pct }, (v) => { hit = v; draw(); });
  slider(ctl, { label: "false alarms", min: 0, max: 0.3, step: 0.005, value: falseAlarm, format: pct }, (v) => { falseAlarm = v; draw(); });
})();

// A small seeded generator, so the step-through pictures are the same on every visit.
function demoRng(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// Step-through: the running average of die rolls settling toward 3.5 inside the σ/√N funnel.
// Same colors as the dice widget below it: blue average, orange true mean, green typical miss.
(function () {
  const random = demoRng(15), N = 10000, avg = new Float64Array(N + 1), sigma = Math.sqrt(17.5 / 6);
  let sum = 0;
  for (let i = 1; i <= N; i++) { sum += 1 + Math.floor(random() * 6); avg[i] = sum / i; }
  const X = (lg) => 70 + lg / 4 * 520, Y = (v) => 300 - (v - 2) / 3 * 265;
  const miss = (n) => sigma / Math.sqrt(n);
  const off = Math.abs(avg[100] - 3.5).toFixed(2);
  Learn.demo(document.getElementById("demo-montecarlo"), {
    height: 350,
    label: "The running average of die rolls settling toward 3.5 inside a narrowing funnel",
    steps: [
      { s: { lg: 1, fun: 0, cmp: 0 }, cap: `Roll a fair die and keep a running average, in blue. The dashed orange line is the true mean, E[X] = 3.5. After 10 rolls the average is ${avg[10].toFixed(2)}, and it still jumps around a lot.` },
      { s: { lg: 2 }, cap: `After 100 rolls the average is ${avg[100].toFixed(2)}. That is closer to 3.5, but still ${off} off.` },
      { s: { fun: 1 }, cap: `The green funnel shows the typical miss, σ ÷ √N. At 100 rolls that is 1.71 ÷ 10 ≈ 0.17, so being ${off} off is normal.` },
      { s: { lg: 4 }, cap: `Keep rolling. After 10,000 rolls the average is ${avg[10000].toFixed(3)}. The funnel has narrowed to about 0.017.` },
      { s: { cmp: 1 }, cap: "Compare the two bars. 100 times more rolls made the typical miss only 10 times smaller. That is the square-root rule." },
    ],
    draw(ctx, s, c, d) {
      const n = Math.min(N, Math.max(1, Math.round(Math.pow(10, s.lg))));
      const digits = n < 1000 ? 2 : 3;
      ctx.save(); ctx.beginPath(); ctx.rect(X(0), Y(5), X(4) - X(0), Y(2) - Y(5)); ctx.clip();
      if (s.fun > 0.01) {
        ctx.globalAlpha = s.fun * 0.3; ctx.fillStyle = c.green; ctx.beginPath();
        for (let lg = 0; lg <= 4.0001; lg += 0.02) { const e = miss(Math.pow(10, lg)); if (lg === 0) ctx.moveTo(X(lg), Y(3.5 + e)); else ctx.lineTo(X(lg), Y(3.5 + e)); }
        for (let lg = 4; lg >= -0.0001; lg -= 0.02) { const l = Math.max(0, lg); ctx.lineTo(X(l), Y(3.5 - miss(Math.pow(10, l)))); }
        ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
      }
      d.line(X(0), Y(3.5), X(4), Y(3.5), c.orange, 2, [6, 5]);
      ctx.strokeStyle = c.blue; ctx.lineWidth = 2; ctx.beginPath();
      for (let k = 1; k <= n; k++) { const x = X(Math.log10(k)), y = Y(avg[k]); if (k === 1) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.stroke();
      ctx.restore();
      // The funnel's half-width, marked at the two roll counts the last step compares.
      const beam = (alpha, lg, label) => {
        if (alpha < 0.01) return;
        ctx.globalAlpha = alpha;
        const x = X(lg), e = miss(Math.pow(10, lg)), y1 = Y(3.5 + e), y2 = Y(3.5 - e);
        d.line(x, y1, x, y2, c.ink, 2); d.line(x - 5, y1, x + 5, y1, c.ink, 2); d.line(x - 5, y2, x + 5, y2, c.ink, 2);
        d.text(label, x, y1 - 12, { c: c.green, s: 13, w: 700, a: "center" });
        ctx.globalAlpha = 1;
      };
      beam(s.fun, 2, "±0.17");
      beam(s.fun * d.clamp((s.lg - 3.6) / 0.4, 0, 1), 4, "±0.017");
      d.dot(X(Math.log10(n)), Y(avg[n]), 5, c.blue);
      d.line(X(0), Y(2), X(4), Y(2), c.muted, 1.5);
      d.line(X(0), Y(2), X(0), Y(5), c.muted, 1.5);
      ["1", "10", "100", "1,000", "10,000"].forEach((name, k) => {
        const hot = s.cmp > 0.5 && (k === 2 || k === 4);
        d.line(X(k), Y(2), X(k), Y(2) + 5, c.muted);
        d.text(name, X(k), Y(2) + 17, { c: hot ? c.ink : c.muted, s: 12, a: "center", w: hot ? 700 : 500 });
      });
      for (const v of [2, 3, 3.5, 4, 5]) d.text(String(v), X(0) - 8, Y(v), { c: v === 3.5 ? c.orange : c.muted, s: 12, a: "right", w: v === 3.5 ? 700 : 500 });
      d.text("running average", X(0), 18, { c: c.blue, s: 12 });
      d.text("E[X] = 3.5", X(4) - 2, Y(3.5) + 16, { c: c.orange, s: 12, w: 700, a: "right" });
      d.text("number of rolls (N)", X(2), 338, { c: c.muted, s: 12, a: "center" });
      d.panel(c, 378, 36, 250, 64 + 24 * Math.max(s.fun, s.cmp));
      if (s.cmp < 0.99) {
        ctx.globalAlpha = 1 - s.cmp;
        d.text(`rolls N = ${n.toLocaleString("en-US")}`, 392, 56, { c: c.ink, s: 13 });
        d.text(`average = ${avg[n].toFixed(digits)}`, 392, 80, { c: c.blue, s: 13, w: 700 });
        ctx.globalAlpha = (1 - s.cmp) * s.fun;
        d.text(`typical miss = ${miss(n).toFixed(digits)}`, 392, 104, { c: c.green, s: 13, w: 700 });
        ctx.globalAlpha = 1;
      }
      if (s.cmp > 0.01) {
        // The two typical misses as bars on one scale, so "10 times smaller" can be seen.
        ctx.globalAlpha = s.cmp;
        d.text("typical miss", 392, 56, { c: c.green, s: 13, w: 700 });
        [["100 rolls", 0.17, "0.17"], ["10,000 rolls", 0.017, "0.017"]].forEach(([name, e, label], k) => {
          const y = 80 + k * 24, length = e / 0.17 * 76;
          d.text(name, 392, y, { c: c.ink, s: 12 });
          d.rect(500, y - 7, length, 14, c.green);
          d.text(label, 500 + length + 6, y, { c: c.green, s: 12, w: 700 });
        });
        ctx.globalAlpha = 1;
      }
    },
  });
})();

// Step-through: Bayes' rule as counts on a grid of 10,000 emails. Same colors as the widget
// below it: orange is phishing, blue is a legit email the filter flagged.
(function () {
  // 0 legit, 1 legit and flagged, 2 phishing and missed, 3 phishing and flagged.
  const type = new Uint8Array(10000), legit = [];
  for (let r = 0; r < 100; r++) for (let k = 0; k < 100; k++) {
    const i = r * 100 + k;
    if (r < 10 && k < 10) type[i] = r < 9 ? 3 : 2; else legit.push(i);
  }
  const random = demoRng(5);
  for (let i = legit.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [legit[i], legit[j]] = [legit[j], legit[i]]; }
  for (let f = 0; f < 495; f++) type[legit[f]] = 1;
  // The squares of each type, and each flagged square's place in the pile:
  // 15 rows, with 6 columns of phishing (90) and then 33 columns of false alarms (495).
  const groups = [[], [], [], []], slot = new Int16Array(10000);
  let caught = 0, alarms = 0;
  for (let i = 0; i < 10000; i++) {
    groups[type[i]].push(i);
    if (type[i] === 3) slot[i] = caught++; else if (type[i] === 1) slot[i] = 90 + alarms++;
  }
  const CELL = 3.1, GX = 14, GY = 24, DOT = CELL - 0.6;
  const PX = 340, PY = 152, PCELL = 7.4, PROWS = 15, PDOT = PCELL - 1;
  Learn.demo(document.getElementById("demo-bayes"), {
    height: 350,
    label: "10,000 emails as a grid: the phishing ones, the ones the filter flagged, the false alarms, and the flagged pile, where only 90 of 585 emails are phishing",
    steps: [
      { s: { pa: 0, ca: 0, fa: 0, pile: 0, res: 0 }, cap: "Each tiny square is one email. There are 10,000 of them." },
      { s: { pa: 1 }, cap: "1% of email is phishing. That is 100 emails, shown in orange in the top-left corner." },
      { s: { ca: 1 }, cap: "The filter flags 90% of the phishing, so it catches 90 of them. The 10 it missed turn faint." },
      { s: { fa: 1 }, cap: "It also flags 5% of the legit email by mistake. 5% of 9,900 is 495 false alarms, shown in blue." },
      { s: { pile: 1 }, cap: "Now pull every flagged email into one pile and ignore the rest. The flagged pile holds 90 + 495 = 585 emails." },
      { s: { res: 1 }, cap: "Only the 90 orange squares in the pile are phishing. 90 ÷ 585 ≈ 15%. That is P(phish | flag). Most flags are false alarms because phishing is rare." },
    ],
    draw(ctx, s, c, d) {
      const gx = (i) => GX + (i % 100) * CELL, gy = (i) => GY + Math.floor(i / 100) * CELL;
      // Squares that stay in the grid.
      const stay = (list, color, alpha) => {
        if (alpha < 0.01) return;
        ctx.globalAlpha = alpha; ctx.fillStyle = color;
        for (const i of list) ctx.fillRect(gx(i), gy(i), DOT, DOT);
        ctx.globalAlpha = 1;
      };
      // Flagged squares, which slide from the grid to their place in the pile and grow on the way.
      // `grow` makes a square in the grid a little bigger than its neighbors, so it stands out.
      const flag = (list, color, alpha, grow = 0) => {
        if (alpha < 0.01) return;
        ctx.globalAlpha = alpha; ctx.fillStyle = color;
        const size = DOT + grow + (PDOT - DOT - grow) * s.pile, shift = grow / 2 * (1 - s.pile);
        for (const i of list) {
          const tx = PX + Math.floor(slot[i] / PROWS) * PCELL, ty = PY + (slot[i] % PROWS) * PCELL;
          ctx.fillRect(gx(i) + (tx - gx(i)) * s.pile - shift, gy(i) + (ty - gy(i)) * s.pile - shift, size, size);
        }
        ctx.globalAlpha = 1;
      };
      stay(groups[0], c.muted, 0.4 * (1 - 0.6 * s.pile));
      stay(groups[2], c.muted, 0.4 * (1 - s.pa));
      stay(groups[2], c.orange, s.pa * (1 - 0.5 * s.ca));
      flag(groups[1], c.muted, 0.4 * (1 - s.fa));
      flag(groups[1], c.blue, s.fa, 1.2);
      flag(groups[3], c.muted, 0.4 * (1 - s.pa));
      flag(groups[3], c.orange, s.pa, 0.6 * s.ca);
      // The phishing block's own label, right above it.
      const tag = (alpha, str) => {
        if (alpha < 0.01) return;
        ctx.globalAlpha = alpha;
        d.text(str, GX, 11, { c: c.orange, s: 12, w: 700 });
        ctx.globalAlpha = 1;
      };
      tag(s.pa * (1 - s.ca), "100 phishing");
      tag(s.ca * (1 - s.pile), "90 caught, 10 missed");
      tag(s.pile, "10 missed");

      const x = 340;
      const row = (alpha, y, swatch, name, value, color) => {
        if (alpha < 0.01) return;
        ctx.globalAlpha = alpha;
        d.rect(x, y - 6, 12, 12, swatch);
        d.text(name, x + 20, y, { c: c.ink, s: 13 });
        d.text(value, 630, y, { c: color, s: 14, a: "right", w: 700 });
        ctx.globalAlpha = 1;
      };
      row(1, 30, c.muted, "All emails", "10,000", c.ink);
      row(s.pa, 56, c.orange, "Phishing (1%)", "100", c.orange);
      row(s.ca, 82, c.orange, "Caught (90%)", "90", c.orange);
      row(s.fa, 108, c.blue, "False alarms (5%)", "495", c.blue);
      if (s.pile > 0.01) {
        ctx.globalAlpha = s.pile;
        d.parts([["Flagged pile  ", c.ink], ["90", c.orange], [" + ", c.ink], ["495", c.blue], [" = 585", c.ink]], x, PY - 14, { s: 13, w: 700 });
        ctx.globalAlpha = 1;
      }
      if (s.res > 0.01) {
        ctx.globalAlpha = s.res;
        d.panel(c, x, 274, 290, 58);
        d.text("P(phish | flag)", x + 14, 291, { c: c.muted, s: 13 });
        const run = d.parts([["= ", c.ink], ["90", c.orange], [" ÷ 585 ≈ ", c.ink]], x + 14, 314, { s: 16, w: 700 });
        d.text("15%", x + 14 + run, 313, { c: c.orange, s: 22, w: 700 });
        ctx.globalAlpha = 1;
      }
    },
  });
})();

// Step-through: multiplying probabilities underflows; adding log-probabilities doesn't.
// The product is written out digit by digit in a box that ends at the smallest number a 64-bit
// float can hold, so the reader watches it run out of room. The log sum stays a short number.
(function () {
  const LOG10_HALF = Math.log10(0.5), LN_HALF = Math.log(0.5);
  const superscript = (n) => String(n).split("").map((ch) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[+ch]).join("");
  // The smallest float is about 5 × 10⁻³²⁴: "0." and 323 zeros, then the digits. The box has
  // 55 slots a line, and its last used slot is the last digit that number would need.
  const PER = 55, PITCH = 11, LINE = 19, BX = 18, BY = 54, ROOM = 323, SLOTS = 2 + ROOM + 2;
  // The product as "0.", some zeros, then its first two digits (all of them for 3 tokens or fewer).
  function written(n) {
    if (n <= 3) return { zeros: 0, digits: String(Math.pow(0.5, n)).slice(2), short: String(Math.pow(0.5, n)) };
    const e = n * LOG10_HALF, exp = Math.floor(e), lead = Math.pow(10, e - exp);
    return { zeros: -exp - 1, digits: String(Math.min(99, Math.round(lead * 10))), short: `${lead.toFixed(1)} × 10⁻${superscript(-exp)}` };
  }
  const chain = (n, term, op) => (n <= 3 ? Array(n).fill(term).join(` ${op} `) : `${term} ${op} ${term} ${op} … ${op} ${term}`);
  Learn.demo(document.getElementById("demo-logprob"), {
    height: 290,
    label: "A product of probabilities written out with more and more zeros until it no longer fits, next to the sum of log-probabilities, which stays a short number",
    steps: [
      { s: { lg: 0 }, cap: "One token with a 0.5 chance. The box shows the probability written out, 0.5. Its log is −0.69." },
      { s: { lg: 1 }, cap: "10 tokens. Multiply 0.5 ten times and you get about 0.001. Add ten logs instead and you get about −6.9." },
      { s: { lg: 2 }, cap: "100 tokens. The product is about 7.9 × 10⁻³¹. Written out, it starts with 30 zeros. The log sum is −69.3, a normal number." },
      { s: { lg: 3 }, cap: "1,000 tokens. The product is about 9.3 × 10⁻³⁰², with 301 zeros. The box ends at the smallest number a computer can store, and it is almost full. The log sum is −693.1." },
      { s: { lg: Math.log10(2000) }, cap: "2,000 tokens. The product needs 602 zeros and only 323 fit, so the computer stores it as 0. Every long text would tie at 0. The log sum, −1386.3, still works and ranks texts the same way." },
    ],
    draw(ctx, s, c, d) {
      const n = Math.max(1, Math.round(Math.pow(10, s.lg))), under = n > 1074;
      const { zeros, digits, short } = written(n);
      const tokens = `   ${n.toLocaleString("en-US")} token${n === 1 ? "" : "s"}`;

      d.text("Multiply the chances", BX, 20, { c: c.orange, s: 15, w: 700 });
      d.parts([[chain(n, "0.5", "×"), c.ink], [tokens, c.muted]], 622, 20, { s: 13, a: "right" });
      d.panel(c, BX - 8, BY - 16, PER * PITCH + 16, 5 * LINE + 32);
      if (under) d.rect(BX - 8, BY - 16, PER * PITCH + 16, 5 * LINE + 32, null, c.red, 2);
      // One character per slot. d.text sets the font once; the rest reuse it.
      const at = (k) => [BX + (k % PER + 0.5) * PITCH, BY + Math.floor(k / PER) * LINE];
      const filled = under ? SLOTS : 2 + zeros + digits.length;
      d.text("0", ...at(0), { c: under ? c.red : c.orange, s: 15, a: "center" });
      ctx.fillText(".", ...at(1));
      for (let k = 2; k < (under ? SLOTS : 2 + zeros); k++) ctx.fillText("0", ...at(k));
      if (!under) for (let j = 0; j < digits.length; j++) d.text(digits[j], ...at(2 + zeros + j), { c: c.ink, s: 15, w: 700, a: "center" });
      for (let k = filled; k < SLOTS; k++) d.dot(...at(k), 1.2, c.muted);
      // The end of the box: the last digit of the smallest number that can be stored.
      const [ex, ey] = at(SLOTS - 1);
      d.line(ex + PITCH / 2 + 2, ey - 9, ex + PITCH / 2 + 2, ey + 9, c.red, 3);
      d.text("limit: 323 zeros", 622, 181, { c: c.red, s: 13, a: "right", w: 700 });
      if (under) d.text(`needs ${zeros} zeros, so it is stored as 0`, BX, 181, { c: c.red, s: 13, w: 700 });
      else if (zeros > 0) d.parts([[`${zeros} zero${zeros === 1 ? "" : "s"}`, c.orange], zeros >= 5 ? [`   about ${short}`, c.ink] : ["", c.ink]], BX, 181, { s: 13, w: 700 });

      d.line(BX - 8, 203, 630, 203, c.line);
      d.text("Add the logs", BX, 226, { c: c.blue, s: 15, w: 700 });
      d.parts([[chain(n, n === 1 ? "−0.69" : "(−0.69)", "+"), c.ink], [tokens, c.muted]], 622, 226, { s: 13, a: "right" });
      d.text(d.fmt(n * LN_HALF, n < 10 ? 2 : 1), BX, 262, { c: c.blue, s: 26, w: 700 });
    },
  });
})();
