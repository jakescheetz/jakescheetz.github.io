// Unit 15: REINFORCE on a three-armed bandit. One color per arm in every figure: A is blue,
// B is orange, C is green. An outline marks the arm that was just pulled.

// Widget: the whole training loop, 300 pulls a run, with the baseline switched on or off.
(function () {
  const figure = document.getElementById("bandit");
  if (!figure) return;
  const { svg, stage, buttons, button, readout, arrow, loop, fmt } = Learn;

  const width = 720, rows = 15;
  const means = [4, 5, 6]; // average reward of arms A, B, C (each pull adds N(0, 1) noise)
  const names = ["A", "B", "C"];
  const colors = ["blue", "orange", "green"];
  const runLength = 300, eta = 0.1, speed = 30; // speed in pulls per second

  // Left: one bar per arm, height = the policy's probability of pulling it.
  const barBottom = 224, barTop = 64, barWidth = 50;
  const barX = [90, 200, 310];
  const BY = (p) => barBottom - (barBottom - barTop) * p;
  // Right: each arm's probability over the 300 pulls of the current run.
  const cx0 = 425, cx1 = 700;
  const CX = (i) => cx0 + (cx1 - cx0) * i / runLength;

  const root = stage(figure, { rows, width });
  root.setAttribute("aria-label", "Bars for the policy's probability of each of three slot-machine arms, and lines for how those probabilities change over one training run");

  svg("text", { x: barX[1], y: 20, "text-anchor": "middle", class: "muted", text: "probability of each arm" }, root);
  svg("text", { x: (cx0 + cx1) / 2, y: 20, "text-anchor": "middle", class: "muted", text: "over one run" }, root);
  svg("line", { x1: 15, y1: barBottom, x2: 360, y2: barBottom, class: "muted thin" }, root);
  // One "pays" for the row of payouts. dx is in em because labels are drawn larger on a phone.
  svg("text", { x: barX[0], dx: "-1.2em", y: 272, "text-anchor": "end", class: "muted", text: "pays" }, root);
  const bars = barX.map((x, i) => {
    const group = svg("g", { class: colors[i] }, root);
    const rect = svg("rect", { x: x - barWidth / 2, width: barWidth, fill: "currentColor" }, group);
    svg("text", { x, y: 246, "text-anchor": "middle", style: "font-weight: 700", text: names[i] }, group);
    svg("text", { x, y: 272, "text-anchor": "middle", class: "muted", text: `~${means[i]}` }, root);
    const label = svg("text", { x, "text-anchor": "middle", class: "ink" }, root);
    return { rect, label };
  });
  // Outline on the arm just pulled, and an arrow beside it for how hard the pull pushed.
  const pulled = svg("rect", { width: barWidth + 8, fill: "none", stroke: "currentColor", "stroke-width": 2, class: "ink" }, root);
  const push = arrow(root, "ink");
  push.group.querySelector("line").classList.add("thick");

  svg("line", { x1: cx0, y1: barTop, x2: cx0, y2: barBottom, class: "muted thin" }, root);
  svg("line", { x1: cx0, y1: barBottom, x2: cx1, y2: barBottom, class: "muted thin" }, root);
  svg("line", { x1: cx0, y1: barTop, x2: cx1, y2: barTop, class: "muted faint dashed thin" }, root);
  svg("text", { x: cx0 - 8, y: barTop + 5, "text-anchor": "end", class: "muted", text: "1" }, root);
  svg("text", { x: cx0 - 8, y: barBottom + 5, "text-anchor": "end", class: "muted", text: "0" }, root);
  svg("text", { x: (cx0 + cx1) / 2, y: 246, "text-anchor": "middle", class: "muted", text: "pulls" }, root);
  svg("text", { x: cx1, y: 246, "text-anchor": "end", class: "muted", text: "300" }, root);
  const traces = colors.map((c) => svg("polyline", { class: c }, root));

  const out = readout(figure);
  const btns = buttons(figure);

  const softmax = (z) => {
    const m = Math.max(...z);
    const e = z.map((v) => Math.exp(v - m));
    const s = e[0] + e[1] + e[2];
    return e.map((v) => v / s);
  };
  const gauss = () => {
    const u = 1 - Math.random(), v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  const sample = (p) => {
    const u = Math.random();
    return u < p[0] ? 0 : u < p[0] + p[1] ? 1 : 2;
  };

  let useBaseline = false;
  let theta, b, pull, last, history, hold = 0, acc = 0;
  // How many finished runs each arm won: tally[0] with the baseline off, tally[1] with it on.
  const tally = [[0, 0, 0], [0, 0, 0]];

  function newRun() {
    theta = [0, 0, 0];
    b = null;
    pull = 0;
    last = null;
    history = [softmax(theta)];
    hold = 0;
    acc = 0;
  }

  // One REINFORCE step: sample an arm, get its reward, theta += eta * advantage * (onehot(a) - p).
  function step() {
    const p = softmax(theta);
    const a = sample(p);
    const r = means[a] + gauss();
    if (b === null) b = r;
    const used = useBaseline ? b : 0;
    const advantage = r - used;
    for (let k = 0; k < 3; k++) theta[k] += eta * advantage * ((k === a ? 1 : 0) - p[k]);
    b += 0.1 * (r - b); // running average of rewards
    pull++;
    const q = softmax(theta);
    history.push(q);
    last = { a, r, used, advantage, age: 0 };
    if (pull === runLength) {
      tally[useBaseline ? 1 : 0][q.indexOf(Math.max(...q))]++;
      hold = 1.5; // show the finished run briefly before starting the next one
    }
  }

  // Finish the current run, or play a whole new one if it has already ended.
  function finishRun() {
    if (pull >= runLength) newRun();
    while (pull < runLength) step();
  }

  const minus = (text) => text.replace("-", "−");

  function draw() {
    const p = softmax(theta);
    bars.forEach(({ rect, label }, i) => {
      rect.setAttribute("y", BY(p[i]));
      rect.setAttribute("height", barBottom - BY(p[i]));
      label.setAttribute("y", BY(p[i]) - 10);
      label.textContent = fmt(p[i]);
    });
    traces.forEach((line, i) => {
      line.setAttribute("points", history.map((q, t) => `${CX(t).toFixed(1)},${BY(q[i]).toFixed(1)}`).join(" "));
    });

    if (last) {
      const x = barX[last.a];
      const opacity = Math.max(0.3, 1 - last.age);
      pulled.setAttribute("x", x - barWidth / 2 - 4);
      pulled.setAttribute("y", BY(p[last.a]) - 4);
      pulled.setAttribute("height", barBottom - BY(p[last.a]) + 4);
      pulled.style.opacity = opacity;
      // The arrow starts at the top of the bar; near the top of the chart it slides down to fit.
      const length = Math.max(-56, Math.min(56, last.advantage * 10));
      const tip = Math.max(barTop - 4, BY(p[last.a]) - length);
      push.group.setAttribute("class", `arrow ${colors[last.a]}`);
      push.update(x + barWidth / 2 + 16, tip + length, x + barWidth / 2 + 16, tip, 12);
      push.group.style.opacity = opacity;
    }
    pulled.style.display = last ? "" : "none";
    if (!last) push.group.style.display = "none";

    // Round first, so the subtraction on screen adds up.
    const r = last ? Number(fmt(last.r)) : 0, used = last ? Number(fmt(last.used)) : 0;
    const gap = Number(fmt(r - used)), sign = gap < 0 ? "−" : gap > 0 ? "+" : "";
    const lastLines = last
      ? `pull ${pull} of ${runLength}, pulled <span class="${colors[last.a]}">${names[last.a]}</span>\n` +
        `reward ${minus(fmt(r))} − baseline ${useBaseline ? minus(fmt(used)) : "0"} = <b>${sign}${fmt(Math.abs(gap))}</b>`
      : `pull 0 of ${runLength}\nno pulls yet in this run`;
    const wins = (on) => `runs won, baseline ${on ? "on " : "off"} ` + tally[on ? 1 : 0].map((n, i) =>
      ` <span class="${colors[i]}">${names[i]}</span> ${on === useBaseline ? `<b>${n}</b>` : n}`).join(" ");
    out.innerHTML = `${lastLines}\n${wins(false)}\n${wins(true)}`;
  }

  newRun();
  // With motion off nothing plays by itself, so open on a finished run instead of an empty chart.
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) finishRun();

  const player = loop(figure, (dt) => {
    if (dt) {
      if (last) last.age += dt;
      if (hold > 0) {
        hold -= dt;
        if (hold <= 0) newRun();
      } else {
        acc += dt * speed;
        while (acc >= 1 && pull < runLength) { step(); acc -= 1; }
      }
    }
    draw();
  });

  const toggle = button(btns, player.playing ? "Pause" : "Play", () => {
    if (player.playing) player.pause();
    else {
      if (pull >= runLength) newRun(); // don't sit on a finished run after Play
      player.play();
    }
    toggle.textContent = player.playing ? "Pause" : "Play";
  });
  button(btns, "Pull once", () => {
    player.pause();
    toggle.textContent = "Play";
    if (pull >= runLength) newRun();
    step();
    draw();
  });
  // Ten whole runs at once, so the tallies fill up without a long wait.
  button(btns, "+10 runs", () => {
    for (let k = 0; k < 10; k++) finishRun();
    draw();
  });
  const baselineButton = button(btns, "Baseline: off", () => {
    useBaseline = !useBaseline;
    baselineButton.textContent = `Baseline: ${useBaseline ? "on" : "off"}`;
    newRun();
    draw();
  });
})();

// Step-through: the agent-environment loop, on one pull of the bandit.
(function () {
  const names = ["A", "B", "C"], means = [4, 5, 6], leverX = [495, 540, 585];
  Learn.demo(document.getElementById("demo-rl-loop"), {
    height: 272,
    label: "An agent and a slot machine trading a state, an action and a reward, then the rewards of one episode added up into the return",
    steps: [
      { s: { st: 0, act: 0, rew: 0, G: 0, chess: 0 }, cap: "Two parts. The agent learns and makes choices. The environment is everything else. Here the environment is a slot machine with three arms." },
      { s: { st: 1 }, cap: "The environment shows the agent a state. The bandit has only one state, three arms waiting to be pulled." },
      { s: { act: 1 }, cap: "The agent picks an action. It doesn't know yet which arm pays best, so each arm has the same chance, 1/3. This time it pulls B." },
      { s: { rew: 1 }, cap: "The environment answers with a reward, a single number. Arm B pays 5 on average plus noise, and this pull pays 5.2. The arm and that number are all the agent gets to see." },
      { s: { G: 1 }, cap: "For the bandit, one pull is a whole episode. The return is the total reward in the episode, so G = 5.2." },
      { s: { chess: 1 }, cap: "In chess an episode is a whole game. The reward can be 0 after every move and +1 for a win at the end, so G = 1. The agent has to work out which moves earned it." },
    ],
    draw(ctx, s, c, d) {
      const arm = [c.blue, c.orange, c.green];
      // The loop sits in the middle of the canvas, then slides up to make room for the episodes.
      ctx.save();
      ctx.translate(0, 43 * (1 - s.G));
      // The agent, and the only thing it learns from a pull.
      d.rect(30, 20, 170, 146, null, c.ink, 2);
      d.text("agent", 115, 44, { c: c.ink, s: 17, a: "center", w: 700 });
      d.text("picks an arm", 115, 70, { c: c.ink, a: "center" });
      d.text("knows so far", 115, 114, { c: c.muted, s: 12, a: "center" });
      ctx.globalAlpha = 1 - s.rew;
      d.text("nothing", 115, 136, { c: c.ink, a: "center" });
      ctx.globalAlpha = s.rew;
      d.text("B paid 5.2", 115, 136, { c: arm[1], a: "center", w: 700 });
      ctx.globalAlpha = 1;
      // The environment: three levers. B's knob drops when the agent pulls it.
      d.rect(440, 20, 170, 146, null, c.ink, 2);
      d.text("environment", 525, 44, { c: c.ink, s: 17, a: "center", w: 700 });
      d.text("a slot machine", 525, 64, { c: c.ink, s: 13, a: "center" });
      d.line(474, 120, 606, 120, c.ink, 2);
      names.forEach((name, i) => {
        const knob = 88 + (i === 1 ? 20 * s.act : 0);
        d.line(leverX[i], 120, leverX[i], knob, arm[i], 4);
        d.dot(leverX[i], knob, 7, arm[i]);
        d.text(name, leverX[i], 134, { c: arm[i], a: "center", w: 700 });
        d.text(`~${means[i]}`, leverX[i], 152, { c: c.muted, s: 12, a: "center" });
      });
      d.text("pays", 448, 152, { c: c.muted, s: 12 });
      const link = (alpha, y, toAgent, label, color) => {
        if (alpha < 0.02) return;
        ctx.globalAlpha = alpha;
        if (toAgent) d.arrow(434, y, 206, y, color, 2.5); else d.arrow(206, y, 434, y, color, 2.5);
        d.text(label, 320, y - 13, { c: color, s: 13, a: "center", w: 700 });
        ctx.globalAlpha = 1;
      };
      link(s.st, 52, true, "state: three arms", c.ink);
      link(s.act, 98, false, "action: pull B", arm[1]);
      link(s.rew, 144, true, "reward: 5.2", arm[1]);
      ctx.restore();
      // One episode as a row of rewards, added up into the return.
      const episode = (alpha, y, label, rewards, color, total) => {
        if (alpha < 0.02) return;
        ctx.globalAlpha = alpha;
        d.text(label, 30, y, { c: c.ink, w: 700 });
        rewards.forEach((r, i) => {
          const x = 180 + i * 46;
          if (i) d.text("+", x - 7, y, { c: c.ink, a: "center" });
          if (r !== "…") d.rect(x, y - 13, 32, 26, null, color, 2);
          d.text(r, x + 16, y, { c: color, a: "center", w: 700 });
        });
        d.text(`return G = ${total}`, 458, y, { c: c.ink, w: 700 });
        ctx.globalAlpha = 1;
      };
      episode(s.G, 206, "bandit episode", ["5.2"], arm[1], "5.2");
      episode(s.chess, 246, "chess episode", ["0", "0", "0", "…", "0", "+1"], c.ink, "1");
    },
  });
})();

// Step-throughs: one REINFORCE step, then the same update with a baseline. Both draw the same
// two charts on one floor line. Left: the policy's probability for each arm. Right: the reward
// that came back, with each arm's average payout as a dashed outline.
(function () {
  const names = ["A", "B", "C"], means = [4, 5, 6], eta = 0.1;
  const softmax = (z) => { const e = z.map(Math.exp), t = e.reduce((a, b) => a + b, 0); return e.map((v) => v / t); };
  const FLOOR = 250;
  const barX = [50, 160, 270], BW = 56, PH = 440; // policy bars: PH px for a probability of 1
  const colX = [470, 535, 600], CW = 44, RU = 30; // reward columns: RU px for a reward of 1
  const PY = (p) => FLOOR - PH * p, RY = (r) => FLOOR - RU * r;
  const signed = (d, v, digits) => (v > 0 ? "+" : "") + d.fmt(v, digits);

  // A vertical arrow from y0 to y1. A very short one is only its head, so a tiny push still shows.
  function push(ctx, d, x, y0, y1, color, dashed) {
    const length = Math.abs(y1 - y0), dir = Math.sign(y1 - y0);
    if (length < 1) return;
    const head = Math.min(12, Math.max(7, length * 0.6));
    if (length > head) d.line(x, y0, x, y1 - dir * head * 0.8, color, dashed ? 2.5 : 4, dashed ? [5, 4] : null);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(x, y1);
    ctx.lineTo(x - head * 0.55, y1 - dir * head); ctx.lineTo(x + head * 0.55, y1 - dir * head);
    ctx.closePath(); ctx.fill();
  }

  // The policy chart. o.pulled is the arm to outline (o.mark fades it in), o.start fades in
  // marks at 1/3, where every bar began.
  function policy(ctx, c, d, p, o) {
    const arm = [c.blue, c.orange, c.green];
    d.text("probability of each arm", barX[1] + BW / 2, 10, { c: c.muted, s: 13, a: "center" });
    d.line(16, FLOOR, 356, FLOOR, c.muted, 1.5);
    names.forEach((name, i) => {
      const x = barX[i], top = PY(p[i]);
      d.rect(x, top, BW, FLOOR - top, arm[i]);
      d.text(d.fmt(p[i], o.digits || 2), x + BW / 2, top - 16, { c: c.ink, a: "center", w: 700 });
      d.text(name, x + BW / 2, FLOOR + 18, { c: arm[i], a: "center", w: 700 });
    });
    if (o.start > 0.02) {
      ctx.globalAlpha = o.start;
      barX.forEach((x, i) => d.line(x + BW + 8, PY(1 / 3), x + BW + (i < 2 ? 46 : 26), PY(1 / 3), c.muted, 1.5, [4, 4]));
      d.text("1/3", 44, PY(1 / 3), { c: c.muted, s: 12, a: "right" });
      ctx.globalAlpha = 1;
    }
    if (o.pulled != null && o.mark > 0.02) {
      const x = barX[o.pulled], top = PY(p[o.pulled]);
      ctx.globalAlpha = o.mark;
      d.rect(x - 4, top - 4, BW + 8, FLOOR - top + 4, null, c.ink, 2);
      d.text("pulled", x + BW / 2, top + 16, { c: c.bg, s: 12, a: "center", w: 700 });
      ctx.globalAlpha = 1;
    }
  }

  // The reward chart: a scale from 0 to 7, one column per arm.
  function rewards(ctx, c, d) {
    const arm = [c.blue, c.orange, c.green];
    d.text("reward r", (colX[0] + colX[2]) / 2, 10, { c: c.muted, s: 13, a: "center" });
    d.line(436, RY(7), 436, FLOOR, c.muted, 1.5);
    d.line(436, FLOOR, 628, FLOOR, c.muted, 1.5);
    for (const v of [0, 2, 4, 6]) {
      d.line(431, RY(v), 436, RY(v), c.muted, 1.5);
      d.text(String(v), 426, RY(v), { c: c.muted, s: 12, a: "right" });
    }
    names.forEach((name, i) => {
      const x = colX[i] - CW / 2, top = RY(means[i]);
      ctx.strokeStyle = arm[i]; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(x, FLOOR); ctx.lineTo(x, top); ctx.lineTo(x + CW, top); ctx.lineTo(x + CW, FLOOR); ctx.stroke();
      ctx.setLineDash([]);
      d.text(name, colX[i], FLOOR + 18, { c: arm[i], a: "center", w: 700 });
      d.text(`~${means[i]}`, colX[i], FLOOR + 40, { c: c.muted, s: 13, a: "center" });
    });
    d.text("pays", 426, FLOOR + 40, { c: c.muted, s: 12, a: "right" });
  }

  // One REINFORCE step with no baseline. Pull B, get 5.2, move the logits.
  (function () {
    const r = 5.2, pulled = 1;
    const p0 = softmax([0, 0, 0]);
    const delta = p0.map((p, i) => eta * r * ((i === pulled ? 1 : 0) - p)); // (-0.173, 0.347, -0.173)
    const p1 = softmax(delta);                                               // (0.272, 0.457, 0.272)
    Learn.demo(document.getElementById("demo-reinforce"), {
      height: 304,
      label: "Bars for the policy's probabilities of arms A, B and C before and after one REINFORCE step, next to the reward that pull of B paid",
      steps: [
        { s: { pull: 0, push: 0, upd: 0, hl: 0 }, cap: "The policy starts with all three logits at 0, so each arm has probability 0.33. The dashed outlines on the right are the arms' average payouts of 4, 5 and 6. The agent doesn't know them." },
        { s: { pull: 1 }, cap: "Sample an arm from the policy. The draw comes up B, and the machine pays r = 5.2." },
        { s: { push: 1 }, cap: "REINFORCE now moves the logits, with η = 0.1. The pulled arm's logit goes up by η × r × (1 − its probability). For B that's 0.1 × 5.2 × 2/3 ≈ 0.35. A's and C's each go down by 0.1 × 5.2 × 1/3 ≈ 0.17." },
        { s: { upd: 1 }, cap: "Take the softmax of the new logits (−0.17, 0.35, −0.17). The probabilities become 0.27, 0.46 and 0.27. The policy will now pull B more often." },
        { s: { hl: 1 }, cap: "B isn't the best arm, though. C is. Every arm pays around 5, so a pull of A or C would have pushed its own arm up about as hard (dashed arrows). One step like this is mostly noise." },
      ],
      draw(ctx, s, c, d) {
        const arm = [c.blue, c.orange, c.green];
        policy(ctx, c, d, p0.map((p, i) => p + s.upd * (p1[i] - p)), { pulled, mark: s.pull, start: s.upd });
        d.text("logit", 44, FLOOR + 40, { c: c.muted, s: 12, a: "right" });
        names.forEach((name, i) => {
          const x = barX[i] + BW / 2;
          ctx.globalAlpha = 1 - s.push;
          d.text("0", x, FLOOR + 40, { c: c.ink, s: 13, a: "center" });
          ctx.globalAlpha = s.push;
          d.text(signed(d, delta[i], 2), x, FLOOR + 40, { c: c.ink, s: 13, a: "center", w: 700 });
          // Which way each logit is pushed, and how hard. The arrows leave as the bars move.
          ctx.globalAlpha = s.push * (1 - s.upd);
          push(ctx, d, barX[i] + BW + 16, PY(p0[i]), PY(p0[i]) - delta[i] * 150, arm[i]);
          ctx.globalAlpha = 1;
        });
        if (s.hl > 0.02) {
          ctx.globalAlpha = s.hl;
          d.text("best arm", barX[2] + BW / 2, PY(p1[2]) - 40, { c: arm[2], s: 13, a: "center", w: 700 });
          ctx.globalAlpha = 1;
        }
        rewards(ctx, c, d);
        if (s.pull > 0.02) {
          ctx.globalAlpha = s.pull;
          push(ctx, d, colX[pulled], FLOOR, RY(r * s.pull), arm[pulled]);
          d.text("r = 5.2", colX[pulled], RY(r) - 14, { c: arm[pulled], a: "center", w: 700 });
          ctx.globalAlpha = 1;
        }
        if (s.hl > 0.02) {
          ctx.globalAlpha = s.hl;
          for (const i of [0, 2]) push(ctx, d, colX[i], FLOOR, RY(means[i]), arm[i], true);
          ctx.globalAlpha = 1;
        }
      },
    });
  })();

  // The same update with a baseline of 5. Three pulls, each scaled by r - b.
  (function () {
    const b = 5;
    const pulls = [{ arm: 1, r: 5.2 }, { arm: 0, r: 4.1 }, { arm: 2, r: 6 }];
    // probs[t] is the policy after t pulls; each pull moves the logits by eta * (r - b) * (one-hot - p).
    let theta = [0, 0, 0];
    const probs = [softmax(theta)];
    for (const pull of pulls) {
      const p = softmax(theta);
      pull.adv = pull.r - b;
      theta = theta.map((v, i) => v + eta * pull.adv * ((i === pull.arm ? 1 : 0) - p[i]));
      probs.push(softmax(theta));
    }
    const noBaseline = softmax(probs[0].map((p, i) => eta * 5.2 * ((i === 1 ? 1 : 0) - p)))[1]; // 0.457
    Learn.demo(document.getElementById("demo-baseline"), {
      height: 304,
      label: "Bars for the policy's probabilities over three pulls, next to each pull's reward measured from a baseline of 5",
      steps: [
        { s: { t: 0, pull: -1, cmp: 0 }, cap: "Same start, with each arm at 0.33. This time the agent keeps a baseline b = 5, about the average reward. Each update uses r − b, the advantage." },
        { s: { t: 1, pull: 0 }, cap: "Pull B and get 5.2 again. That's just above the baseline, so the advantage is only 5.2 − 5 = 0.2. B gets a tiny push up, and the probabilities barely move. They become 0.331, 0.338 and 0.331." },
        { s: { t: 2, pull: 1 }, cap: "Pull A and get 4.1. That's below the baseline, so the advantage is 4.1 − 5 = −0.9. A negative advantage pushes the pulled arm down, and A drops to 0.311." },
        { s: { t: 3, pull: 2 }, cap: "Pull C and get 6. The advantage is 6 − 5 = 1, so C rises to 0.363. After three pulls the arms rank C, B, A, the same order as their real payouts." },
        { s: { cmp: 1 }, cap: "Without the baseline, that first pull alone took B from 0.33 to 0.46 (dashed outline). With it, an arm only goes up when it beats the usual reward." },
      ],
      draw(ctx, s, c, d) {
        const arm = [c.blue, c.orange, c.green];
        const lo = Math.min(2, Math.floor(s.t)), f = s.t - lo;
        const cur = Math.round(s.pull), now = cur >= 0 ? pulls[cur] : null;
        policy(ctx, c, d, probs[lo].map((p, i) => p + f * (probs[lo + 1][i] - p)),
          { digits: 3, pulled: now && now.arm, mark: 1, start: d.clamp(s.t, 0, 1) });
        if (now) {
          // The same arrow as on the right, beside the bar it pushes.
          const y0 = PY(probs[cur][now.arm]);
          push(ctx, d, barX[now.arm] + BW + 16, y0, y0 - now.adv * RU, arm[now.arm]);
        }
        if (s.cmp > 0.02) {
          ctx.globalAlpha = s.cmp;
          ctx.strokeStyle = c.ink; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
          ctx.strokeRect(barX[1], PY(noBaseline), BW, FLOOR - PY(noBaseline));
          ctx.setLineDash([]);
          d.text(`no baseline ${d.fmt(noBaseline, 2)}`, barX[1] + BW / 2, PY(noBaseline) - 14, { c: c.ink, s: 12, a: "center" });
          ctx.globalAlpha = 1;
        }
        rewards(ctx, c, d);
        d.line(436, RY(b), 628, RY(b), c.ink, 2.5);
        d.text("baseline", 428, RY(b) - 8, { c: c.ink, s: 13, a: "right", w: 700 });
        d.text("b = 5", 428, RY(b) + 8, { c: c.ink, s: 13, a: "right", w: 700 });
        // Each pull's advantage: an arrow from the baseline to the reward. Earlier pulls stay, dimmed.
        pulls.forEach((pull, j) => {
          const alpha = d.clamp(s.t - j, 0, 1);
          if (alpha < 0.02) return;
          ctx.globalAlpha = alpha * (j === cur ? 1 : 0.6);
          const x = colX[pull.arm], y = RY(pull.r);
          push(ctx, d, x, RY(b), y, arm[pull.arm]);
          d.text(signed(d, pull.adv, 1), x, y + (pull.adv > 0 ? -13 : 20), { c: arm[pull.arm], a: "center", w: 700 });
          ctx.globalAlpha = 1;
        });
      },
    });
  })();
})();
