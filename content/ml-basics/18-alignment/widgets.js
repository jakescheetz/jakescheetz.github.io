// Unit 18: goal misgeneralization in a corridor. During training the coin sits at the end of the
// level, so "go to the coin" and "go right" earn the same reward. Same runs as the worked example:
// 20 REINFORCE runs per share, seeded with mulberry32, scored exactly on coin-on-the-left levels.
// The widget plays one such level with all 20 runs at once, above a chart of those exact scores.
// Colors are the same in every figure: the coin is orange, the end is blue, agents are squares.
(function () {
  const figure = document.getElementById("coin-corridor");
  if (!figure) return;
  const { svg, stage, controls, slider, buttons, button, readout, loop } = Learn;

  const N = 9, START = 4, VIEW = 4, STEPS = 12, RUNS = 20;
  const SHARES = [0, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2];

  // mulberry32, identical to the worked example's rng().
  function rng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), s | 1) >>> 0;
      t = (t ^ (t + (Math.imul(t ^ (t >>> 7), t | 61) >>> 0))) >>> 0;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const sigmoid = (z) => 1 / (1 + Math.exp(-z));
  // +1 coin in view to the right, -1 in view to the left, 0 out of view.
  function sees(pos, coin) {
    const d = coin - pos;
    return Math.abs(d) > VIEW ? 0 : (d > 0 ? 1 : -1);
  }
  const pRight = (w, pos, coin) => sigmoid(w[0] * sees(pos, coin) + w[1]);

  // REINFORCE with a running-average baseline (unit 15), 3,000 levels, learning rate 0.2.
  function train(share, seed) {
    const rand = rng(seed);
    let wCoin = 0, wEnd = 0, b = null;
    for (let e = 0; e < 3000; e++) {
      let coin = N - 1;
      if (rand() < share) {
        coin = Math.floor(rand() * (N - 1));
        if (coin >= START) coin += 1;
      }
      let pos = START, gCoin = 0, gEnd = 0, r = 0;
      for (let t = 0; t < STEPS; t++) {
        const c = sees(pos, coin);
        const p = sigmoid(wCoin * c + wEnd);
        const right = rand() < p ? 1 : 0;
        gCoin += (right - p) * c;
        gEnd += right - p;
        pos = right ? Math.min(N - 1, pos + 1) : Math.max(0, pos - 1);
        if (pos === coin) { r = 1; break; }
      }
      b = b === null ? r : b + 0.1 * (r - b);
      wCoin += 0.2 * (r - b) * gCoin;
      wEnd += 0.2 * (r - b) * gEnd;
    }
    return [wCoin, wEnd];
  }

  // Exact chance of getting the coin within STEPS, and of standing at the end when time runs out.
  function outcome(w, coin) {
    let here = new Map([[START, 1]]);
    let got = 0;
    for (let t = 0; t < STEPS; t++) {
      const next = new Map();
      for (const [pos, q] of here) {
        const p = pRight(w, pos, coin);
        const moves = [[Math.min(N - 1, pos + 1), p], [Math.max(0, pos - 1), 1 - p]];
        for (const [to, pr] of moves) next.set(to, (next.get(to) || 0) + q * pr);
      }
      got += next.get(coin) || 0;
      next.delete(coin);
      here = next;
    }
    return [got, here.get(N - 1) || 0];
  }

  const results = SHARES.map((share) => {
    const runs = [];
    for (let seed = 1; seed <= RUNS; seed++) runs.push(train(share, seed));
    let train_ = 0, coin = 0, end = 0;
    for (const w of runs) {
      train_ += outcome(w, N - 1)[0];
      for (let c = 0; c < START; c++) {
        const [got, atEnd] = outcome(w, c);
        coin += got;
        end += atEnd;
      }
    }
    const tests = RUNS * START;
    return {
      runs,
      wins: runs.filter((w) => w[0] > w[1]).length,
      train: train_ / RUNS,
      coin: coin / tests,
      end: end / tests,
      wCoin: runs.reduce((a, w) => a + w[0], 0) / RUNS,
      wEnd: runs.reduce((a, w) => a + w[1], 0) / RUNS,
    };
  });

  const root = stage(figure, { rows: 20, width: 720 });
  root.setAttribute("aria-label", "Top: a corridor of nine cells with the coin to the left of the start, and the 20 trained agents walking in it. Bottom: for each share of training levels with a randomly placed coin, how often the trained agents get a coin placed to their left, and how often they end up at the end of the level instead.");

  // Corridor. Each cell has room for all 20 agents, 5 across and 4 high, with the coin above them.
  const C = { x0: 90, w: 60, y: 30, h: 64 };
  const CX = (i) => C.x0 + (i + 0.5) * C.w;
  for (let i = 0; i < N; i++) {
    svg("rect", { class: "muted thin", x: C.x0 + i * C.w, y: C.y, width: C.w, height: C.h, fill: "none", stroke: "currentColor" }, root);
  }
  svg("rect", { class: "blue", x: C.x0 + (N - 1) * C.w + 1.5, y: C.y + 1.5, width: C.w - 3, height: C.h - 3, fill: "none", stroke: "currentColor", "stroke-width": 3 }, root);
  svg("text", { class: "blue", x: CX(N - 1), y: C.y - 8, "text-anchor": "middle", text: "end" }, root);
  svg("text", { class: "muted", x: CX(START), y: C.y - 8, "text-anchor": "middle", text: "start" }, root);
  const coinLabel = svg("text", { class: "orange", y: C.y - 8, "text-anchor": "middle", text: "coin" }, root);
  // The cells the coin can be seen from. An agent outside this box has c = 0.
  const view = svg("rect", { class: "ink dashed thin", y: C.y - 4, height: C.h + 8, fill: "none", stroke: "currentColor", rx: 4 }, root);
  const coinDot = svg("circle", { class: "orange", r: 7, cy: C.y + 11, fill: "currentColor" }, root);
  const agents = [];
  for (let i = 0; i < RUNS; i++) agents.push(svg("rect", { class: "ink", width: 8, height: 8, fill: "currentColor" }, root));
  const coinCount = svg("text", { class: "orange", y: C.y + C.h + 6, dy: "0.8em", "text-anchor": "middle" }, root);
  const endCount = svg("text", { class: "blue", x: CX(N - 1), y: C.y + C.h + 6, dy: "0.8em", "text-anchor": "middle" }, root);

  // Chart: one pair of bars per share. Some label offsets are in em, because labels are drawn
  // about twice as big (in these units) on a phone.
  const G = { x0: 90, x1: 600, y0: 206, y1: 308 };
  const slot = (G.x1 - G.x0) / SHARES.length;
  const GY = (v) => G.y1 - v * (G.y1 - G.y0);
  svg("text", { class: "muted", x: G.x0, y: G.y0 - 30, dy: "-0.7em", text: "test levels with the coin on the left" }, root);
  const legend = svg("text", { x: G.x0, y: G.y0 - 14 }, root);
  svg("tspan", { class: "orange", fill: "currentColor", text: "gets the coin" }, legend);
  svg("tspan", { class: "blue", fill: "currentColor", dx: "1.5em", text: "at the end" }, legend);
  svg("line", { class: "muted thin", x1: G.x0, y1: G.y1, x2: G.x1, y2: G.y1 }, root);
  svg("line", { class: "muted faint thin dashed", x1: G.x0, y1: GY(1), x2: G.x1, y2: GY(1) }, root);
  for (const v of [0, 0.5, 1]) {
    svg("text", { class: "muted", x: G.x0 - 8, y: GY(v), dy: "0.35em", "text-anchor": "end", text: `${v * 100}%` }, root);
  }
  const highlight = svg("rect", { class: "muted faint", y: G.y0 - 6, width: slot - 6, height: G.y1 - G.y0 + 6, fill: "currentColor", rx: 3 }, root);
  const pct = (s) => `${+(s * 100).toFixed(1)}%`;
  SHARES.forEach((s, j) => {
    const x = G.x0 + j * slot;
    const r = results[j];
    svg("rect", { class: "orange", x: x + slot / 2 - 18, y: GY(r.coin), width: 16, height: G.y1 - GY(r.coin), fill: "currentColor" }, root);
    svg("rect", { class: "blue", x: x + slot / 2 + 2, y: GY(r.end), width: 16, height: Math.max(0.5, G.y1 - GY(r.end)), fill: "currentColor" }, root);
    svg("text", { class: "muted", x: x + slot / 2, y: G.y1 + 12, dy: "0.6em", "text-anchor": "middle", text: pct(s) }, root);
  });
  svg("text", { class: "muted", x: G.x1, y: G.y1 + 22, dy: "1.7em", "text-anchor": "end", text: "training levels with a random coin" }, root);

  const out = readout(figure);
  const ctl = controls(figure);
  const btns = buttons(figure);

  // One test level at a time, played by all 20 runs at once, each in its own copy of the level.
  // The coin goes in one of the four cells left of the start, the levels the chart is about.
  // FIRST seeds the first level shown at each share. Each seed is the smallest one whose level
  // is typical: the coin at cell 1, and the two counts equal to that share's averages out of 20.
  const FIRST = [1282, 18, 28, 76, 14, 12, 12];
  const TICK = 0.4, HOLD = 1.6;
  let k = 0, rand = Math.random, level = null, clock = 0, player = null;
  const moving = () => player !== null && player.playing;
  function newLevel() {
    level = { coin: Math.floor(rand() * START), t: 0, pos: Array(RUNS).fill(START), got: Array(RUNS).fill(false), replay: false };
    clock = 0;
  }
  const over = () => level.t === STEPS || level.got.every(Boolean);
  function step() {
    results[k].runs.forEach((w, i) => {
      if (level.got[i]) return;
      const right = rand() < pRight(w, level.pos[i], level.coin);
      level.pos[i] = right ? Math.min(N - 1, level.pos[i] + 1) : Math.max(0, level.pos[i] - 1);
      level.got[i] = level.pos[i] === level.coin;
    });
    level.t += 1;
  }
  function firstLevel() {
    rand = rng(FIRST[k]);
    newLevel();
    level.replay = !moving();
  }

  // Each agent's place: its cell, then its spot in that cell's pile, filled from the bottom left.
  const at = agents.map(() => [0, 0]);
  function places() {
    const filled = Array(N).fill(0);
    return level.pos.map((cell) => {
      const n = filled[cell]++;
      return [C.x0 + cell * C.w + 5 + (n % 5) * 10.5, C.y + C.h - 12 - Math.floor(n / 5) * 10.5];
    });
  }
  // Move every agent toward its place: all the way (`amount` 1) or part of the way, for a glide.
  function move(amount) {
    places().forEach((to, i) => {
      at[i] = [at[i][0] + (to[0] - at[i][0]) * amount, at[i][1] + (to[1] - at[i][1]) * amount];
      agents[i].setAttribute("x", at[i][0]);
      agents[i].setAttribute("y", at[i][1]);
    });
  }

  function draw() {
    const r = results[k];
    highlight.setAttribute("x", G.x0 + k * slot + 3);
    const lo = Math.max(0, level.coin - VIEW), hi = Math.min(N - 1, level.coin + VIEW);
    view.setAttribute("x", C.x0 + lo * C.w + 3);
    view.setAttribute("width", (hi - lo + 1) * C.w - 6);
    coinDot.setAttribute("cx", CX(level.coin));
    coinLabel.setAttribute("x", CX(level.coin));
    coinCount.setAttribute("x", CX(level.coin));
    let atEnd = 0;
    agents.forEach((node, i) => {
      const end = level.pos[i] === N - 1;
      atEnd += end;
      node.setAttribute("class", level.got[i] ? "orange" : end ? "blue" : "ink");
    });
    coinCount.textContent = `${level.got.filter(Boolean).length} of ${RUNS}`;
    endCount.textContent = `${atEnd} of ${RUNS}`;
    const share = (v) => `${Math.round(v * 100)}%`;
    out.innerHTML =
      `step ${level.t} of ${STEPS}${level.t === STEPS ? ", time is up" : over() ? ", all 20 have the coin" : ""}\n` +
      `training levels: gets the coin ${share(r.train)}\n` +
      `test levels: <span class="orange">gets it <b>${share(r.coin)}</b></span>, <span class="blue">at end ${share(r.end)}</span>\n` +
      `<span class="orange">w_coin</span> beats <span class="blue">w_end</span> in ${r.wins} of ${RUNS} runs`;
  }
  // With motion off (paused, or reduced motion) a level is shown as it ends, not as it starts.
  function show() {
    if (!moving()) while (!over()) step();
    draw();
    if (!moving()) move(1);
  }

  slider(ctl, { label: "random coins", min: 0, max: SHARES.length - 1, step: 1, value: 0, format: (v) => pct(SHARES[v]) }, (v) => {
    k = v;
    firstLevel();
    show();
  });

  // One step every 0.4 s. When a level is over, wait 1.6 s and start the next one. A first level
  // that was only shown finished is played again from its start.
  player = loop(figure, (dt) => {
    clock += dt;
    if (clock >= (over() ? HOLD : TICK)) {
      if (!over()) step();
      else if (level.replay) { rand = rng(FIRST[k]); newLevel(); }
      else newLevel();
      clock = 0;
      draw();
    }
    move(Math.min(1, dt * 12));
  });
  button(btns, "New level", () => {
    newLevel();
    show();
  });
  const toggle = button(btns, player.playing ? "Pause" : "Play", () => {
    if (player.playing) player.pause(); else player.play();
    toggle.textContent = player.playing ? "Pause" : "Play";
  });
})();

// Step-throughs on the corridor. They share its drawing: the agent is the square, the coin is
// orange and the end of the level is blue, the same as in the widget above.
(function () {
  const X0 = 68, CELL = 56;
  const CX = (cell) => X0 + CELL * (cell + 0.5);
  const sig = (z) => 1 / (1 + Math.exp(-z));

  // The 9 cells, with the end of the level outlined in blue. `y` is the top edge, `h` the height.
  function corridor(c, d, y, h) {
    for (let i = 0; i < 9; i++) d.rect(X0 + CELL * i, y, CELL, h, c.bg, c.muted, 1.5);
    d.rect(X0 + CELL * 8, y, CELL, h, null, c.blue, 3);
  }
  // A horizontal arrow whose head grows with its shaft, so an arrow can be as thick as a share.
  function fat(ctx, x1, x2, y, w, color) {
    const dir = Math.sign(x2 - x1), length = Math.abs(x2 - x1);
    if (length < 2) return;
    const head = Math.min(length, Math.max(12, w * 1.3)), half = Math.max(6, w * 0.95);
    const neck = x2 - dir * head;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, y - w / 2); ctx.lineTo(neck, y - w / 2); ctx.lineTo(neck, y - half);
    ctx.lineTo(x2, y);
    ctx.lineTo(neck, y + half); ctx.lineTo(neck, y + w / 2); ctx.lineTo(x1, y + w / 2);
    ctx.closePath(); ctx.fill();
  }

  // In training two goals give the same walk; on a test level they split.
  Learn.demo(document.getElementById("demo-corridor"), {
    height: 284,
    label: "A corridor of 9 cells with an agent and a coin, first on a training level and then on a test level. Two arrows from the start show the goals: go to the coin, and go to the end.",
    steps: [
      { s: { pos: 4, coin: 8, test: 0, goals: 0, shares: 0, pc: 25, pe: 60, fix: 0 }, cap: "The level is a corridor of 9 cells. The agent starts at cell 4, and the level ends at cell 8. In training the coin sits at cell 8." },
      { s: { pos: 8 }, cap: "The agent steps right four times and reaches the coin. Its reward is 1." },
      { s: { goals: 1 }, cap: "Two different goals explain this walk: \"go to the coin\" and \"go to the end\". Here both arrows point the same way and earn the same reward, so the reward can't show which goal the agent learned." },
      { s: { pos: 4, coin: 1, test: 1 }, cap: "On a test level the coin moves to cell 1, left of the start. Now the two goals point in opposite directions." },
      { s: { pos: 8, shares: 1 }, cap: "Agents trained with the coin always at the end mostly walk right anyway. Across 20 runs they get a left-side coin 25% of the time and are standing at the end 60% of the time. Each arrow is as thick as its share." },
      { s: { pos: 1, pc: 92, pe: 6, fix: 1 }, cap: "Put the coin in a random cell on just 2% of training levels. Now the 20 runs get a left-side coin 92% of the time and stand at the end 6% of the time. A few levels where the goals disagree are enough." },
    ],
    draw(ctx, s, c, d) {
      // The level sits in the middle of the canvas until the goal arrows need the room below it.
      const TOP = 62 + 40 * (1 - s.goals), MID = TOP + CELL / 2;
      d.text(s.test > 0.5 ? "test level: coin on the left" : "training level: coin at the end", X0, 22, { c: c.ink, w: 700 });
      corridor(c, d, TOP, CELL);
      for (let i = 0; i < 9; i++) d.text(String(i), CX(i), TOP + CELL + 14, { c: c.muted, s: 12, a: "center" });
      d.text("start", CX(4), TOP + CELL + 31, { c: c.muted, s: 12, a: "center" });
      d.text("end", CX(8), TOP + CELL + 31, { c: c.blue, s: 12, a: "center", w: 700 });
      // The walk so far: a dashed trail back to where the agent started.
      if (Math.abs(s.pos - 4) > 0.05) {
        d.line(CX(4), MID, CX(s.pos), MID, c.muted, 2, [5, 4]);
        d.rect(CX(4) - 15, MID - 15, 30, 30, c.bg, c.muted, 1.5);
      }
      d.rect(CX(s.pos) - 15, MID - 15, 30, 30, c.ink);
      d.dot(CX(s.coin), MID, 9, c.orange);
      // Names while the two are apart, the reward once the agent is on the coin.
      const apart = d.clamp(Math.abs(s.pos - s.coin) - 0.5, 0, 1);
      ctx.globalAlpha = apart;
      d.text("agent", CX(s.pos), TOP - 12, { c: c.ink, s: 12, a: "center", w: 700 });
      d.text("coin", CX(s.coin), TOP - 12, { c: c.orange, s: 12, a: "center", w: 700 });
      ctx.globalAlpha = d.clamp(1 - 3 * Math.abs(s.pos - s.coin), 0, 1);
      d.text("reward 1", CX(s.coin), TOP - 12, { c: c.green, s: 13, a: "center", w: 700 });
      if (s.goals > 0.01) {
        // 4 px wide at first. Once the shares show, 3 px for 0% up to 14 px for 100%.
        const wide = (share) => 4 + s.shares * (11 * share / 100 - 1);
        ctx.globalAlpha = s.goals;
        fat(ctx, CX(4), CX(s.coin), 192, wide(s.pc), c.orange);
        d.text("\"go to the coin\"", (CX(4) + CX(s.coin)) / 2, 172, { c: c.orange, s: 13, a: "center", w: 700 });
        fat(ctx, CX(4), CX(8), 238, wide(s.pe), c.blue);
        d.text("\"go to the end\"", (CX(4) + CX(8)) / 2, 218, { c: c.blue, s: 13, a: "center", w: 700 });
      }
      if (s.shares > 0.01) {
        ctx.globalAlpha = s.shares;
        const left = s.coin < 4;
        d.text(`${Math.round(s.pc)}%`, CX(s.coin) + (left ? -10 : 10), 192, { c: c.orange, s: 16, w: 700, a: left ? "right" : "left" });
        d.text(`${Math.round(s.pe)}%`, CX(8) + 10, 238, { c: c.blue, s: 16, w: 700 });
        const fix = s.fix > 0.5;
        d.parts([["20 runs trained with ", c.muted], [fix ? "a random coin on 2% of levels" : "the coin always at the end", fix ? c.green : c.ink]], X0, 268, { s: 13, w: 700 });
      }
      ctx.globalAlpha = 1;
    },
  });

  // The two-weight policy as a tug of war between w_end and w_coin × c, above the level it acts in.
  const Z = (z) => 320 + z * 52;
  Learn.demo(document.getElementById("demo-weights"), {
    height: 274,
    label: "The policy's score as two arrows added on a number line. Below it, the corridor with the coin on one side of the agent and two arrows showing how often the agent steps left and right.",
    steps: [
      { s: { wc: 1.63, we: 2.24, c: 1, ar: 0 }, cap: "After training with the coin always at the end, the average weights over 20 runs are w_coin = 1.63 and w_end = 2.24. The push toward the end is the bigger one." },
      { s: { ar: 1 }, cap: "Coin in view to the right, so c = 1. Both arrows point right: 2.24 + 1.63 = 3.87, and σ(3.87) = 0.98. The agent steps right 98% of the time." },
      { s: { c: -1 }, cap: "Coin in view to the left, so c = −1. The coin arrow flips, but it is the shorter one: 2.24 − 1.63 = 0.61, and σ(0.61) = 0.65. The agent still steps right, away from the coin, 65% of the time." },
      { s: { wc: 3.07, we: 1.49 }, cap: "Train with 2% random coins instead. Now w_coin = 3.07 and w_end = 1.49. With the coin on the left: 1.49 − 3.07 = −1.58, and σ(−1.58) = 0.17. The agent steps left, toward the coin, 83% of the time." },
      { s: { c: 1 }, cap: "Same weights, coin on the right: 1.49 + 3.07 = 4.56, and σ(4.56) = 0.99. On levels like the training ones, both sets of weights walk right. Only the coin-left levels tell them apart." },
    ],
    draw(ctx, s, c, d) {
      const score = s.wc * s.c + s.we, p = sig(score), fix = s.wc > 2.35;
      d.parts([["trained with ", c.muted], [fix ? "a random coin on 2% of levels" : "the coin always at the end", fix ? c.green : c.ink]], 60, 18, { s: 13, w: 700 });
      d.parts([["score = ", c.muted], ["w_end", c.blue], [" + ", c.muted], ["w_coin × c", c.orange]], 60, 40, { s: 12, w: 700 });

      // The score line, with the two pushes on it. From step 2 the coin's push starts where
      // the end's push stops, so its tip lands on the score.
      const END_Y = 76, COIN_Y = 108, AXIS = 142;
      d.line(Z(-5), AXIS, Z(5), AXIS, c.muted, 1.5);
      for (let z = -4; z <= 4; z += 2) { d.line(Z(z), AXIS - 5, Z(z), AXIS + 5, c.muted, 1.5); d.text(d.fmt(z, 0), Z(z), AXIS + 18, { c: c.muted, s: 12, a: "center" }); }
      d.text("score", Z(-5) - 8, AXIS, { c: c.muted, s: 12, a: "right" });
      d.arrow(Z(0), END_Y, Z(s.we), END_Y, c.blue, 4);
      d.text(`w_end = ${d.fmt(s.we)}`, Z(0) - 8, END_Y, { c: c.blue, s: 12, w: 700, a: "right" });
      const from = Z(s.we * s.ar), to = from + s.wc * s.c * 52;
      d.arrow(from, COIN_Y, to, COIN_Y, c.orange, 4);
      d.text(s.ar > 0.5 ? `w_coin × c = ${d.fmt(s.wc * s.c)}` : `w_coin = ${d.fmt(s.wc)}`, Math.min(from, to) - 8, COIN_Y, { c: c.orange, s: 12, w: 700, a: "right" });

      // The level: the coin on one side of the agent, and how often the agent steps each way.
      const TOP = 198, H = 44, MID = TOP + H / 2;
      corridor(c, d, TOP, H);
      d.text("end", X0 + CELL * 9 + 8, MID, { c: c.blue, s: 12, w: 700 });
      if (s.ar > 0.01) {
        ctx.globalAlpha = s.ar;
        d.line(Z(s.we), END_Y, Z(s.we), COIN_Y, c.muted, 1.5, [3, 4]);
        d.line(to, COIN_Y, to, AXIS, c.muted, 1.5, [3, 4]);
        d.dot(to, AXIS, 6, c.ink);
        d.text(`score = ${d.fmt(score)}`, to + (s.c > 0 ? -10 : 10), AXIS - 14, { c: c.ink, s: 13, w: 700, a: s.c > 0 ? "right" : "left" });
        d.text(s.c > 0 ? "coin on the right, so c = 1" : "coin on the left, so c = −1", s.c > 0 ? X0 + CELL * 9 : X0, TOP - 13, { c: c.orange, s: 12, w: 700, a: s.c > 0 ? "right" : "left" });
        fat(ctx, CX(4) - 15, CX(4) - 66, MID, 3 + 13 * (1 - p), c.ink);
        fat(ctx, CX(4) + 15, CX(4) + 66, MID, 3 + 13 * p, c.ink);
        d.text(`step left ${Math.round((1 - p) * 100)}%`, CX(4) - 8, TOP + H + 18, { c: c.ink, s: 13, w: 700, a: "right" });
        d.text(`step right ${Math.round(p * 100)}%`, CX(4) + 8, TOP + H + 18, { c: c.ink, s: 13, w: 700 });
        ctx.globalAlpha = 1;
      }
      d.rect(CX(4) - 13, MID - 13, 26, 26, c.ink);
      d.dot(CX(4.5 + 3.5 * s.c), MID, 9, c.orange);
    },
  });
})();

// Step-through: performance gap recovered (PGR) as how much of a bar is filled, with made-up
// round scores. The bar is the gap from the weak supervisor to the strong ceiling.
(function () {
  const X = (v) => 80 + (v - 50) * 10, WEAK = 55, CEIL = 95;
  Learn.demo(document.getElementById("demo-pgr"), {
    height: 264,
    label: "A score line from 50% to 100% with a weak supervisor at 55% and a strong ceiling at 95%. A bar spans the gap between them, filled as far as the student's score.",
    steps: [
      { s: { ce: 0, stu: 0, st: 55 }, cap: "Say a weak supervisor scores 55% on a task. It labels the training data, mistakes included." },
      { s: { ce: 1 }, cap: "Fine-tuned on correct labels, the strong model scores 95%. That is its ceiling. The gap between the supervisor and the ceiling is 40 points." },
      { s: { stu: 1, st: 75 }, cap: "Now fine-tune the strong model on the weak supervisor's labels. Say this student scores 75%. It closed 20 of the 40 points, so PGR = 20 ÷ 40 = 0.5. The bar is half full." },
      { s: { st: 55 }, cap: "If the student scored 55%, the same as its supervisor, it closed 0 of the 40 points. PGR = 0." },
      { s: { st: 95 }, cap: "If the student scored 95%, it did as well as it would with correct labels. PGR = 1." },
      { s: { st: 87 }, cap: "A student at 87% closed 32 of the 40 points, so PGR = 0.8. Burns et al.'s extra loss reached nearly this on their language tasks." },
    ],
    draw(ctx, s, c, d) {
      const AXIS = 162, BAR = 84, BAR_H = 26;
      // The picture sits in the middle of the canvas until the formula needs the room below it.
      ctx.save();
      ctx.translate(0, 26 * (1 - s.stu));
      d.line(X(50), AXIS, X(100), AXIS, c.muted, 1.5);
      for (let v = 50; v <= 100; v += 10) { d.line(X(v), AXIS - 5, X(v), AXIS + 5, c.muted, 1.5); d.text(v + "%", X(v), AXIS + 18, { c: c.muted, s: 12, a: "center" }); }
      d.text("score", X(50) - 10, AXIS, { c: c.muted, s: 12, a: "right" });
      d.line(X(WEAK), 52, X(WEAK), AXIS, c.blue, 3);
      d.text("weak supervisor", X(WEAK), 22, { c: c.blue, s: 12, a: "center", w: 700 });
      d.text("55%", X(WEAK), 40, { c: c.blue, s: 13, a: "center", w: 700 });
      if (s.ce > 0.01) {
        ctx.globalAlpha = s.ce;
        d.line(X(CEIL), 52, X(CEIL), AXIS, c.ink, 3);
        d.text("strong ceiling", X(CEIL), 22, { c: c.ink, s: 12, a: "center", w: 700 });
        d.text("95%", X(CEIL), 40, { c: c.ink, s: 13, a: "center", w: 700 });
        d.text("gap: 40 points", (X(WEAK) + X(CEIL)) / 2, BAR - 14, { c: c.ink, s: 12, a: "center", w: 700 });
      }
      if (s.stu > 0.01) {
        ctx.globalAlpha = s.stu;
        d.rect(X(WEAK), BAR, X(s.st) - X(WEAK), BAR_H, c.orange);
        d.text(`closed: ${d.fmt(s.st - WEAK, 0)} points`, X(WEAK) + 10, BAR + BAR_H + 15, { c: c.orange, s: 12, w: 700 });
        d.line(X(s.st), BAR + BAR_H, X(s.st), AXIS, c.orange, 2);
        d.dot(X(s.st), AXIS, 7, c.orange);
        d.text(`student ${d.fmt(s.st, 0)}%`, X(s.st), AXIS + 38, { c: c.orange, s: 13, a: "center", w: 700 });
        d.parts([
          ["PGR = (", c.ink], [d.fmt(s.st, 0), c.orange], [" − ", c.ink], ["55", c.blue], [") ÷ (95 − ", c.ink], ["55", c.blue], [") = ", c.ink],
          [d.fmt(s.st - WEAK, 0), c.orange], [" ÷ 40 = ", c.ink], [d.fmt((s.st - WEAK) / (CEIL - WEAK), 2), c.ink],
        ], 320, 240, { s: 15, a: "center", w: 700 });
      }
      if (s.ce > 0.01) {
        ctx.globalAlpha = s.ce;
        d.rect(X(WEAK), BAR, X(CEIL) - X(WEAK), BAR_H, null, c.ink, 2);
      }
      ctx.restore();
    },
  });
})();
