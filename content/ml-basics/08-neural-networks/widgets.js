// Unit 08: stepping through one forward and backward pass, and a network learning XOR.
(function () {
  const { svg, stage, buttons, button, readout, arrow, loop, fmt } = Learn;
  // fmt() with a real minus sign, and no trailing zeros on whole numbers.
  const num = (v, digits = 2) => {
    const s = Number(fmt(v, digits)).toString();
    return s.startsWith("-") ? "−" + s.slice(1) : s;
  };

  // Widget 1: forward values, then gradients, on a 2-2-1 network for the input (1, 0).
  (function () {
    const figure = document.getElementById("backprop-steps");
    if (!figure) return;
    const width = 720, rows = 16;

    const pos = {
      x1: [50, 58], x2: [50, 246],
      z1: [240, 58], z2: [240, 246],
      h1: [400, 58], h2: [400, 246],
      yh: [545, 152], L: [670, 152],
    };
    const names = { x1: "x₁", x2: "x₂", z1: "z₁", z2: "z₂", h1: "h₁", h2: "h₂", yh: "ŷ", L: "L" };
    const value = { x1: 1, x2: 0, z1: 0.5, z2: -0.5, h1: 0.5, h2: 0, yh: 0.5, L: 0.25 };
    const grad = { L: 1, yh: -1, h1: -1, h2: -0.5, z1: -1, z2: 0 };
    const bias = { z2: 0.5 }; // the only bias that isn't zero, so the only one drawn
    // Every line of the graph. `w` is its weight and `dw` that weight's gradient, which the last
    // step shows. `at` is how far along the line the label sits: the two crossing lines carry
    // theirs near the far end, so the labels stay apart.
    const edges = {
      "x1-z1": { w: 0.5, dw: -1, at: 0.5 }, "x2-z1": { w: -0.5, dw: 0, at: 0.68 },
      "x1-z2": { w: -1, dw: 0, at: 0.68 }, "x2-z2": { w: 1, dw: 0, at: 0.5 },
      "z1-h1": { label: "ReLU", at: 0.5 }, "z2-h2": { label: "ReLU", at: 0.5 },
      "h1-yh": { w: 1, dw: -0.5, at: 0.5 }, "h2-yh": { w: 0.5, dw: 0, at: 0.5 },
      "yh-L": { label: "", at: 0.5 },
    };

    // The readout uses the picture's colors: forward values blue, gradients orange. A forward
    // value that a backward step reads again is underlined in both places.
    const fwd = (v) => `<span class="blue">${v}</span>`;
    const bwd = (v) => `<span class="orange">${v}</span>`;
    const again = (v) => `<span class="blue"><u>${v}</u></span>`;

    // One entry per click. `node` gets its value (forward) or gradient (backward) at this step;
    // `reuse` lists forward values the backward step reads again, `gate` is what a ReLU line
    // multiplies by on the way back, and `target` marks the steps that use y. Text lines stay
    // at 40 characters or fewer so they fit a phone.
    const steps = [
      { node: ["x1", "x2"], target: true, text: `Inputs x = (${fwd(1)}, ${fwd(0)}). The target is y = 1.\nThe number on each line is its weight.\nb=0.5 is z₂'s bias. The others are 0.` },
      { node: ["z1"], edges: ["x1-z1", "x2-z1"], text: `z₁ = 0.5×${fwd(1)} + (−0.5)×${fwd(0)} + 0 = <b>${fwd(0.5)}</b>\nWeight × input, added up, plus the bias.` },
      { node: ["z2"], edges: ["x1-z2", "x2-z2"], text: `z₂ = (−1)×${fwd(1)} + 1×${fwd(0)} + 0.5 = <b>${fwd("−0.5")}</b>` },
      { node: ["h1"], edges: ["z1-h1"], text: `h₁ = ReLU(${fwd(0.5)}) = <b>${fwd(0.5)}</b>\nz₁ is positive, so ReLU keeps it.` },
      { node: ["h2"], edges: ["z2-h2"], text: `h₂ = ReLU(${fwd("−0.5")}) = <b>${fwd(0)}</b>\nz₂ is negative, so ReLU makes it 0.` },
      { node: ["yh"], edges: ["h1-yh", "h2-yh"], text: `ŷ = 1×${fwd(0.5)} + 0.5×${fwd(0)} + 0 = <b>${fwd(0.5)}</b>` },
      { node: ["L"], edges: ["yh-L"], target: true, text: `L = (ŷ − y)² = (${fwd(0.5)} − 1)² = <b>${fwd(0.25)}</b>\nForward pass done. Every value is kept.` },
      { back: true, node: ["L"], text: `∂L/∂L = <b>${bwd(1)}</b>\nThe backward pass starts at the loss\nand moves right to left.` },
      { back: true, node: ["yh"], edges: ["yh-L"], reuse: ["yh"], target: true, text: `∂L/∂ŷ = ∂L/∂L × 2(ŷ − y)\n      = ${bwd(1)} × 2(${again(0.5)} − 1) = <b>${bwd("−1")}</b>` },
      { back: true, node: ["h1"], edges: ["h1-yh"], text: `∂L/∂h₁ = ∂L/∂ŷ × weight\n       = ${bwd("−1")} × 1 = <b>${bwd("−1")}</b>` },
      { back: true, node: ["h2"], edges: ["h2-yh"], text: `∂L/∂h₂ = ∂L/∂ŷ × weight\n       = ${bwd("−1")} × 0.5 = <b>${bwd("−0.5")}</b>` },
      { back: true, node: ["z1"], edges: ["z1-h1"], reuse: ["z1"], gate: "×1", text: `∂L/∂z₁ = ∂L/∂h₁ × 1\n       = ${bwd("−1")} × 1 = <b>${bwd("−1")}</b>\nz₁ = ${again(0.5)} &gt; 0, so ReLU passes it on.` },
      { back: true, node: ["z2"], edges: ["z2-h2"], reuse: ["z2"], gate: "×0", text: `∂L/∂z₂ = ∂L/∂h₂ × 0\n       = ${bwd("−0.5")} × 0 = <b>${bwd(0)}</b>\nz₂ = ${again("−0.5")} &lt; 0, so ReLU blocks it.` },
      {
        back: true, node: [], edges: ["x1-z1", "x2-z1", "x1-z2", "x2-z2", "h1-yh", "h2-yh"], weights: true, reuse: ["x1", "x2", "h1", "h2"],
        text: `Weight gradients, now on the lines:\n${bwd("gradient at right end")} × ${again("value at left")}.\nFor x₁ → z₁ that is ${bwd("−1")} × ${again(1)} = <b>${bwd("−1")}</b>.`,
      },
    ];
    // The step at which each node's value and gradient first appear.
    const valueAt = {}, gradAt = {};
    steps.forEach((s, i) => s.node.forEach((n) => { (s.back ? gradAt : valueAt)[n] = i; }));

    const root = stage(figure, { rows, width });
    root.setAttribute("aria-label", "A network with inputs x1 and x2, weighted sums z1 and z2, ReLU outputs h1 and h2, output y-hat and loss L. Each line carries its weight.");
    const R = 24;
    for (const [id, edge] of Object.entries(edges)) {
      const [a, b] = id.split("-");
      const [x1, y1] = pos[a], [x2, y2] = pos[b];
      const d = Math.hypot(x2 - x1, y2 - y1);
      const ux = (x2 - x1) / d, uy = (y2 - y1) / d;
      edge.ends = [x1 + ux * R, y1 + uy * R, x2 - ux * R, y2 - uy * R];
      edge.mid = [x1 + (x2 - x1) * edge.at, y1 + (y2 - y1) * edge.at];
      edge.rest = svg("line", { x1: edge.ends[0], y1: edge.ends[1], x2: edge.ends[2], y2: edge.ends[3] }, root);
      edge.flow = arrow(root);
    }
    // Labels sit on their lines. The outline is wide enough to hide the line behind the text.
    for (const edge of Object.values(edges)) {
      edge.text = svg("text", { x: edge.mid[0], y: edge.mid[1], "text-anchor": "middle", "dominant-baseline": "central", style: "stroke-width: 0.9em" }, root);
    }
    for (const [id, b] of Object.entries(bias)) {
      svg("text", { x: pos[id][0] + 30, y: pos[id][1] + 32, "dominant-baseline": "central", class: "muted", text: `b=${num(b)}` }, root);
    }
    // The target feeds the loss from below. The loss's gradient is drawn over this line later.
    svg("line", { x1: pos.L[0], y1: pos.L[1] + R, x2: pos.L[0], y2: 246, class: "muted dashed thin" }, root);
    const target = svg("text", { x: 712, y: 266, "text-anchor": "end", text: "target y = 1" }, root);
    const nodes = {}, valueText = {}, gradText = {};
    for (const [id, [x, y]] of Object.entries(pos)) {
      const g = svg("g", { class: "muted" }, root);
      nodes[id] = svg("circle", { cx: x, cy: y, r: R, fill: "none", stroke: "currentColor", "stroke-width": 2 }, g);
      svg("text", { x, y, "text-anchor": "middle", "dominant-baseline": "central", text: names[id], class: "ink" }, g);
      // Values sit on a baseline just above the circle; gradients hang just below it, so both
      // clear the circle at any label size.
      valueText[id] = svg("text", { x, y: y - R - 7, "text-anchor": "middle", class: "blue" }, root);
      gradText[id] = svg("text", { x, y: y + R + 6, "text-anchor": "middle", "dominant-baseline": "hanging", class: "orange halo" }, root);
    }

    const out = readout(figure);
    const btns = buttons(figure);
    let current = 0;

    function draw() {
      const s = steps[current], color = s.back ? "orange" : "blue";
      for (const [id, edge] of Object.entries(edges)) {
        const on = Boolean(s.edges && s.edges.includes(id));
        // A lit line is an arrow pointing the way the pass is moving. At the last step nothing
        // moves: the weight lines turn orange and show their gradients instead of their weights.
        const flowing = on && !s.weights;
        const [x1, y1, x2, y2] = edge.ends;
        if (s.back) edge.flow.update(x2, y2, x1, y1); else edge.flow.update(x1, y1, x2, y2);
        edge.flow.group.setAttribute("class", `arrow ${color}`);
        edge.flow.group.style.display = flowing ? "" : "none";
        edge.rest.setAttribute("class", on ? color : "muted thin");
        edge.rest.style.display = flowing ? "none" : "";
        const showGrad = on && s.weights;
        edge.text.textContent = showGrad ? num(edge.dw) : on && s.gate ? s.gate : "w" in edge ? num(edge.w) : edge.label;
        edge.text.setAttribute("class", `halo ${showGrad ? "orange" : on ? "ink" : "muted"}`);
        edge.text.setAttribute("font-weight", on ? "bold" : "normal");
      }
      for (const id of Object.keys(pos)) {
        const active = s.node.includes(id);
        nodes[id].parentNode.setAttribute("class", active ? color : "muted");
        nodes[id].setAttribute("stroke-width", active ? 3 : 2);
        valueText[id].textContent = current >= valueAt[id] ? num(value[id]) : "";
        valueText[id].setAttribute("font-weight", s.reuse && s.reuse.includes(id) ? "bold" : "normal");
        valueText[id].setAttribute("text-decoration", s.reuse && s.reuse.includes(id) ? "underline" : "none");
        gradText[id].textContent = id in gradAt && current >= gradAt[id] ? num(grad[id]) : "";
      }
      target.setAttribute("class", s.target ? "ink" : "muted");
      target.setAttribute("font-weight", s.target ? "bold" : "normal");
      // Always four text lines, so the buttons below don't jump between steps.
      const lines = s.text.split("\n");
      while (lines.length < 3) lines.push(" ");
      out.innerHTML = `step ${current + 1} of ${steps.length}, <span class="${color}">${s.back ? "backward" : "forward"}</span>\n` + lines.join("\n");
      back.disabled = current === 0;
      next.disabled = current === steps.length - 1;
    }

    const back = button(btns, "Back", () => { current = Math.max(0, current - 1); draw(); });
    const next = button(btns, "Next", () => { current = Math.min(steps.length - 1, current + 1); draw(); });
    button(btns, "Start over", () => { current = 0; draw(); });
    draw();
  })();

  // Widget 2: a 2-H-1 ReLU network trained on XOR by full-batch gradient descent, live.
  (function () {
    const figure = document.getElementById("xor-training");
    if (!figure) return;
    const { controls, slider } = Learn;
    const width = 720, rows = 17;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const X = [[0, 0], [0, 1], [1, 0], [1, 1]];
    const Y = [0, 1, 1, 0];
    const eta = 0.1, maxSteps = 1000, stepsPerSecond = 50;

    // Seeded random numbers so "New start" is repeatable from the same seed.
    function mulberry32(seed) {
      return function () {
        seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    function normal(rand) {
      const u = 1 - rand(), v = rand();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    }

    let H = 8, seed = 1, net, step, history;
    function init() {
      const rand = mulberry32(seed * 7919);
      net = {
        W1: Array.from({ length: H }, () => [normal(rand), normal(rand)]),
        b1: new Array(H).fill(0),
        W2: Array.from({ length: H }, () => 0.5 * normal(rand)),
        b2: 0,
      };
      step = 0;
      history = [lossNow()];
    }
    function predict(x1, x2) {
      let y = net.b2;
      for (let j = 0; j < H; j++) {
        const z = net.W1[j][0] * x1 + net.W1[j][1] * x2 + net.b1[j];
        if (z > 0) y += net.W2[j] * z;
      }
      return y;
    }
    function lossNow() {
      let L = 0;
      for (let i = 0; i < 4; i++) L += (predict(X[i][0], X[i][1]) - Y[i]) ** 2;
      return L / 4;
    }
    // Same forward and backward pass as the Python in the worked example.
    function train() {
      const dW1 = Array.from({ length: H }, () => [0, 0]), db1 = new Array(H).fill(0), dW2 = new Array(H).fill(0);
      let db2 = 0;
      for (let i = 0; i < 4; i++) {
        const [x1, x2] = X[i];
        const z = net.W1.map((w, j) => w[0] * x1 + w[1] * x2 + net.b1[j]);
        const h = z.map((v) => Math.max(0, v));
        let y = net.b2;
        for (let j = 0; j < H; j++) y += net.W2[j] * h[j];
        const dy = 2 * (y - Y[i]) / 4;
        db2 += dy;
        for (let j = 0; j < H; j++) {
          dW2[j] += dy * h[j];
          const dz = z[j] > 0 ? dy * net.W2[j] : 0;
          dW1[j][0] += dz * x1; dW1[j][1] += dz * x2; db1[j] += dz;
        }
      }
      for (let j = 0; j < H; j++) {
        net.W1[j][0] -= eta * dW1[j][0]; net.W1[j][1] -= eta * dW1[j][1];
        net.b1[j] -= eta * db1[j]; net.W2[j] -= eta * dW2[j];
      }
      net.b2 -= eta * db2;
      step++;
      history.push(lossNow());
    }
    function finish() {
      while (step < maxSteps) train();
    }
    // A hidden unit is dead when its weighted sum is ≤ 0 on all four inputs: no gradient reaches it.
    function deadUnits() {
      let dead = 0;
      for (let j = 0; j < H; j++) {
        if (X.every(([x1, x2]) => net.W1[j][0] * x1 + net.W1[j][1] * x2 + net.b1[j] <= 0)) dead++;
      }
      return dead;
    }

    const root = stage(figure, { rows, width });
    root.setAttribute("aria-label", "The network's output over the input square, the four XOR points, and the loss curve");

    // Left: output map over x1, x2 in [-0.5, 1.5]. Blue where the output is above 0.5, orange below.
    const mapSize = 290, mapX = 40, mapY = 14, lo = -0.5, hi = 1.5, cells = 29, cell = mapSize / cells;
    const MX = (v) => mapX + (v - lo) / (hi - lo) * mapSize;
    const MY = (v) => mapY + mapSize - (v - lo) / (hi - lo) * mapSize;
    const clipId = "xor-map-clip";
    const defs = svg("defs", {}, root);
    const clip = svg("clipPath", { id: clipId }, defs);
    svg("rect", { x: mapX, y: mapY, width: mapSize, height: mapSize }, clip);
    // The output at every corner of the grid: each cell is shaded by its corners' average, and
    // the 0.5 line is traced between corners that fall on opposite sides of it.
    const corner = new Float64Array((cells + 1) ** 2);
    const cellRects = [];
    const blue = svg("g", { class: "blue" }, root), orange = svg("g", { class: "orange" }, root);
    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        cellRects.push({ r, c, rect: svg("rect", { x: mapX + c * cell, y: mapY + r * cell, width: cell + 0.3, height: cell + 0.3, fill: "currentColor", stroke: "none" }) });
      }
    }
    const folds = svg("g", { class: "ink", opacity: 0.6, "clip-path": `url(#${clipId})` }, root);
    const boundary = svg("path", { class: "ink" }, root);
    svg("rect", { x: mapX, y: mapY, width: mapSize, height: mapSize, fill: "none", stroke: "currentColor", class: "muted", "stroke-width": 1 }, root);
    const outputText = [];
    for (let i = 0; i < 4; i++) {
      const g = svg("g", { class: Y[i] ? "blue" : "orange" }, root);
      svg("circle", { cx: MX(X[i][0]), cy: MY(X[i][1]), r: 8, fill: "currentColor", stroke: "var(--background-color)", "stroke-width": 2 }, g);
      outputText.push(svg("text", { x: MX(X[i][0]), y: MY(X[i][1]) - 15, "text-anchor": "middle", class: "ink halo" }, root));
    }
    svg("text", { x: MX(0), y: mapY + mapSize + 20, "text-anchor": "middle", class: "muted", text: "0" }, root);
    svg("text", { x: MX(1), y: mapY + mapSize + 20, "text-anchor": "middle", class: "muted", text: "1" }, root);
    svg("text", { x: mapX + mapSize, y: mapY + mapSize + 20, "text-anchor": "end", class: "muted", text: "x₁" }, root);
    svg("text", { x: mapX - 8, y: MY(0) + 5, "text-anchor": "end", class: "muted", text: "0" }, root);
    svg("text", { x: mapX - 8, y: MY(1) + 5, "text-anchor": "end", class: "muted", text: "1" }, root);
    svg("text", { x: mapX - 8, y: mapY + 14, "text-anchor": "end", class: "muted", text: "x₂" }, root);

    // Right: loss on a log scale, from 1 down to 0.0001, over maxSteps steps.
    const px = 444, pw = 262, py = mapY, ph = mapSize, floor = 1e-4;
    const PX = (s) => px + s / maxSteps * pw;
    const PY = (L) => py + Math.min(1, Math.max(0, Math.log10(Math.max(L, floor)) / Math.log10(floor))) * ph;
    svg("line", { x1: px, y1: py, x2: px, y2: py + ph, class: "muted thin" }, root);
    svg("line", { x1: px, y1: py + ph, x2: px + pw, y2: py + ph, class: "muted thin" }, root);
    for (const [L, label] of [[1, "1"], [0.01, "0.01"], [floor, "0.0001"]]) {
      svg("line", { x1: px - 4, y1: PY(L), x2: px, y2: PY(L), class: "muted thin" }, root);
      svg("text", { x: px - 8, y: PY(L) + 5, "text-anchor": "end", class: "muted", text: label }, root);
    }
    svg("text", { x: px + pw, y: py + 14, "text-anchor": "end", class: "purple", text: "loss" }, root);
    svg("text", { x: px + pw, y: py + ph + 20, "text-anchor": "end", class: "muted", text: `step ${maxSteps}` }, root);
    const curve = svg("polyline", { class: "purple" }, root);
    const curveEnd = svg("circle", { r: 4, class: "purple", fill: "currentColor" }, root);

    const out = readout(figure);
    const ctl = controls(figure);
    const btns = buttons(figure);

    function draw() {
      const side = cells + 1;
      for (let r = 0; r < side; r++) {
        for (let c = 0; c < side; c++) corner[r * side + c] = predict(lo + c / cells * (hi - lo), hi - r / cells * (hi - lo));
      }
      let path = "";
      for (const { r, c, rect } of cellRects) {
        const i = r * side + c, x = mapX + c * cell, y = mapY + r * cell;
        const tl = corner[i], tr = corner[i + 1], bl = corner[i + side], br = corner[i + side + 1];
        const mean = (tl + tr + bl + br) / 4;
        const strength = Math.min(1, Math.abs(mean - 0.5) * 2);
        const parent = mean >= 0.5 ? blue : orange;
        if (rect.parentNode !== parent) parent.appendChild(rect);
        rect.setAttribute("fill-opacity", (0.08 + 0.5 * strength).toFixed(3));
        // Where the output crosses 0.5 on this cell's sides, in order around the cell.
        const hits = [];
        const cross = (a, b, xa, ya, xb, yb) => {
          if ((a >= 0.5) === (b >= 0.5)) return;
          const t = (0.5 - a) / (b - a);
          hits.push(`${(xa + (xb - xa) * t).toFixed(1)},${(ya + (yb - ya) * t).toFixed(1)}`);
        };
        cross(tl, tr, x, y, x + cell, y);
        cross(tr, br, x + cell, y, x + cell, y + cell);
        cross(br, bl, x + cell, y + cell, x, y + cell);
        cross(bl, tl, x, y + cell, x, y);
        for (let k = 0; k + 1 < hits.length; k += 2) path += `M${hits[k]}L${hits[k + 1]}`;
      }
      boundary.setAttribute("d", path);
      // Each hidden unit's fold: the line where its weighted sum crosses zero.
      folds.replaceChildren();
      for (let j = 0; j < H; j++) {
        const [a, b] = net.W1[j], c = net.b1[j];
        let p, q;
        if (Math.abs(b) > Math.abs(a)) {
          p = [lo, -(a * lo + c) / b]; q = [hi, -(a * hi + c) / b];
        } else {
          if (Math.abs(a) < 1e-9) continue;
          p = [-(b * lo + c) / a, lo]; q = [-(b * hi + c) / a, hi];
        }
        svg("line", { x1: MX(p[0]), y1: MY(p[1]), x2: MX(q[0]), y2: MY(q[1]), class: "dashed thin" }, folds);
      }
      const stride = Math.max(1, Math.floor(history.length / 400));
      const pts = [];
      for (let s = 0; s < history.length; s += stride) pts.push(`${PX(s).toFixed(1)},${PY(history[s]).toFixed(1)}`);
      const L = history[history.length - 1];
      pts.push(`${PX(history.length - 1).toFixed(1)},${PY(L).toFixed(1)}`);
      curve.setAttribute("points", pts.join(" "));
      curveEnd.setAttribute("cx", PX(history.length - 1));
      curveEnd.setAttribute("cy", PY(L));

      let right = 0;
      X.forEach(([a, b], i) => {
        const y = predict(a, b);
        outputText[i].textContent = `ŷ ${num(y)}`;
        if ((y > 0.5) === (Y[i] === 1)) right++;
      });
      out.innerHTML =
        `step ${step}   <span class="purple">loss ${L < floor ? "below 0.0001" : fmt(L, 4)}</span>\n` +
        `dots on their own color: <b>${right} of 4</b>\n` +
        `dead units (z ≤ 0 at every dot): ${deadUnits()} of ${H}`;
    }

    // With reduced motion there is no live run, so show where training ends up instead.
    init();
    if (still) finish();
    let carry = 0, player = null, toggle = null;
    player = loop(figure, (dt) => {
      if (dt && step < maxSteps) {
        carry += dt * stepsPerSecond;
        while (carry >= 1 && step < maxSteps) { train(); carry--; }
      }
      draw();
      if (step >= maxSteps && player && player.playing) { player.pause(); toggle.textContent = "Play"; }
    });
    // A new run starts training straight away, or jumps to its end under reduced motion.
    function restart() {
      init();
      if (still) finish(); else player.play();
      toggle.textContent = player.playing ? "Pause" : "Play";
      draw();
    }
    toggle = button(btns, player.playing ? "Pause" : "Play", () => {
      if (step >= maxSteps) init();
      if (player.playing) player.pause(); else player.play();
      toggle.textContent = player.playing ? "Pause" : "Play";
      draw();
    });
    button(btns, "New start", () => { seed++; restart(); });
    button(btns, "Skip to end", () => { finish(); draw(); });
    slider(ctl, { label: "hidden units", min: 1, max: 8, step: 1, value: H, format: (v) => String(v) }, (v) => {
      if (v === H) return;
      H = v; restart();
    });
  })();
})();

// Step-through: one neuron. Weighted sum, then ReLU, for three inputs.
(function () {
  const W = [0.5, -0.5];
  const O = { x: 500, y: 214 }, U = 90; // the ReLU graph: origin and pixels per unit
  Learn.demo(document.getElementById("demo-neuron"), {
    height: 320,
    label: "One neuron: two inputs with weights, a weighted sum z, and a ReLU graph showing the output h",
    steps: [
      { s: { x1: 1, x2: 0, sum: 0, relu: 0, was1: 0, was2: 0 }, cap: "A neuron with two inputs. Each input has its own weight: 0.5 for x₁ and −0.5 for x₂. The bias b is 0." },
      { s: { sum: 1 }, cap: "Feed in x = (1, 0). The weighted sum is 0.5 × 1 + (−0.5) × 0 + 0 = 0.5. That number is z." },
      { s: { relu: 1 }, cap: "ReLU keeps a positive number as it is. z = 0.5, so the output h is 0.5." },
      { s: { x1: 0, x2: 1, was1: 1 }, cap: "Now feed in x = (0, 1). The sum is 0.5 × 0 + (−0.5) × 1 + 0 = −0.5. ReLU turns a negative number into zero, so h = 0." },
      { s: { x1: 2, x2: 0, was2: 1 }, cap: "Now feed in x = (2, 0). The sum is 0.5 × 2 + (−0.5) × 0 + 0 = 1, so h = 1. Once z is past zero, the output grows in a straight line." },
    ],
    draw(ctx, s, c, d) {
      const z = W[0] * s.x1 + W[1] * s.x2, h = Math.max(0, z);
      // Inputs are blue, here and in the sum written under the neuron.
      const box = (x, y, name, v) => {
        d.rect(x - 34, y - 24, 68, 48, c.bg, c.blue, 2);
        d.text(name, x, y - 37, { c: c.blue, s: 13, a: "center", w: 700 });
        d.text(d.fmt(v, 2), x, y, { c: c.blue, s: 18, a: "center", w: 700 });
      };
      d.arrow(96, 76, 204, 126, c.muted, 2);
      d.arrow(96, 196, 204, 146, c.muted, 2);
      d.text("× 0.5", 152, 86, { c: c.ink, s: 13, w: 700 });
      d.text("× (−0.5)", 152, 188, { c: c.ink, s: 13, w: 700 });
      box(60, 76, "x₁", s.x1);
      box(60, 196, "x₂", s.x2);
      d.rect(206, 108, 110, 56, c.bg, c.ink, 2);
      d.text("weighted sum", 261, 93, { c: c.muted, s: 13, a: "center", w: 700 });
      d.arrow(261, 200, 261, 168, c.muted, 2);
      d.text("bias b = 0", 261, 213, { c: c.muted, s: 13, a: "center", w: 700 });
      ctx.globalAlpha = 1 - s.sum;
      d.text("z = ?", 261, 136, { c: c.muted, s: 16, a: "center", w: 700 });
      ctx.globalAlpha = s.sum;
      d.parts([["z = ", c.muted], [d.fmt(z, 2), c.ink]], 261, 136, { s: 16, w: 700, a: "center" });
      d.parts([
        ["0.5×", c.ink], [d.fmt(s.x1, 1), c.blue], [" + (−0.5)×", c.ink], [d.fmt(s.x2, 1), c.blue],
        [" + 0 = ", c.ink], [d.fmt(z, 2), c.ink],
      ], 186, 268, { s: 14, w: 700, a: "center" });
      ctx.globalAlpha = 1;
      d.arrow(318, 136, 384, 136, c.muted, 2);

      // ReLU graph. z comes in along the bottom and the output h is read off as a height.
      d.text("h = ReLU(z)", O.x, 54, { c: c.muted, s: 13, a: "center", w: 700 });
      d.line(O.x - 1.2 * U, O.y, O.x + 1.4 * U, O.y, c.muted, 1.5);
      d.line(O.x, O.y + 16, O.x, O.y - 1.4 * U, c.muted, 1.5);
      for (const v of [-1, 1]) {
        d.line(O.x + v * U, O.y - 4, O.x + v * U, O.y + 4, c.muted, 1.5);
        d.text(d.fmt(v, 0), O.x + v * U, O.y + 18, { c: c.muted, s: 12, a: "center" });
      }
      d.line(O.x - 4, O.y - U, O.x + 4, O.y - U, c.muted, 1.5);
      d.text("1", O.x - 12, O.y - U, { c: c.muted, s: 12, a: "center" });
      d.text("z", O.x + 1.4 * U - 6, O.y + 18, { c: c.muted, s: 12, a: "center" });
      d.text("h", O.x - 12, O.y - 1.4 * U + 6, { c: c.muted, s: 12, a: "center" });
      d.line(O.x - 1.2 * U, O.y, O.x, O.y, c.ink, 3.5);
      d.line(O.x, O.y, O.x + 1.3 * U, O.y - 1.3 * U, c.ink, 3.5);
      // Rings stay behind where the earlier inputs landed.
      const ring = (zv, alpha) => {
        if (alpha < 0.01) return;
        ctx.globalAlpha = alpha;
        d.dot(O.x + zv * U, O.y - Math.max(0, zv) * U, 7, c.orange);
        d.dot(O.x + zv * U, O.y - Math.max(0, zv) * U, 4, c.bg);
        ctx.globalAlpha = 1;
      };
      ring(0.5, s.was1);
      ring(-0.5, s.was2);
      if (s.relu > 0.01) {
        ctx.globalAlpha = s.relu;
        const px = O.x + z * U, py = O.y - h * U;
        d.line(px, O.y, px, py, c.orange, 2, [4, 4]);
        if (h > 0.02) d.line(px, py, O.x, py, c.orange, 2, [4, 4]);
        d.dot(px, py, 8, c.orange);
        d.rect(404, 254, 192, 40, c.bg, c.orange, 2);
        d.parts([["z = ", c.ink], [d.fmt(z, 2), c.ink], ["  →  h = ", c.ink], [d.fmt(h, 2), c.orange]], 500, 274, { s: 14, a: "center", w: 700 });
        ctx.globalAlpha = 1;
      }
    },
  });
})();

// Step-through: the hand-built XOR network drawn along the one axis both hidden units read.
// Colors follow the table above it in the text: h2 orange and the output blue.
(function () {
  const X = (v) => 120 + v * 190, Y = (v) => 250 - v * 100;
  const targets = [0, 1, 0], names = ["(0, 0)", "(0, 1) (1, 0)", "(1, 1)"];
  Learn.demo(document.getElementById("demo-xor"), {
    height: 340,
    label: "XOR targets plotted against x1 plus x2, with the two ReLU hidden units and the output that bends to fit them",
    steps: [
      { s: { lin: 0, h1: 0, h2: 0, out: 0 }, cap: "Place the four XOR inputs by their sum x₁ + x₂. The targets (squares) are 0 at sum 0, 1 at sum 1, and 0 at sum 2. They go up, then back down." },
      { s: { lin: 1 }, cap: "A linear function can't rise and then fall. The best it can do is a flat 0.5 everywhere, which is off by 0.5 at every input." },
      { s: { lin: 0, h1: 1 }, cap: "Hidden unit h₁ = ReLU(x₁ + x₂). It rises with the sum: 0, 1, 2." },
      { s: { h2: 1 }, cap: "Hidden unit h₂ = ReLU(x₁ + x₂ − 1). It stays at 0 until the sum passes 1, then rises: 0, 0, 1." },
      { s: { out: 1 }, cap: "The output is ŷ = h₁ − 2 × h₂. Up to sum 1 it follows h₁. After that h₂ pulls it down twice as fast: 0, 1, 0. The bend at 1 lets it hit every target." },
    ],
    draw(ctx, s, c, d) {
      for (const v of [0, 1, 2]) {
        d.line(X(0), Y(v), X(2), Y(v), v ? c.line : c.muted, v ? 1 : 1.5);
        d.text(String(v), X(0) - 16, Y(v), { c: c.muted, s: 12, a: "center" });
        d.line(X(v), Y(0) - 4, X(v), Y(0) + 4, c.muted, 1.5);
        d.text(String(v), X(v), Y(0) + 20, { c: c.muted, s: 12, a: "center" });
        d.text(names[v], X(v), Y(0) + 42, { c: c.ink, s: 12, a: "center" });
      }
      d.line(X(0), Y(0) + 6, X(0), Y(2) - 12, c.muted, 1.5);
      d.text("value", X(0), Y(2) - 24, { c: c.muted, s: 12, a: "center" });
      d.text("sum x₁ + x₂", X(1), Y(0) + 68, { c: c.muted, s: 12, a: "center" });
      d.text("inputs", 14, Y(0) + 42, { c: c.muted, s: 12 });
      const fade = (alpha, paint) => { if (alpha > 0.01) { ctx.globalAlpha = alpha; paint(); ctx.globalAlpha = 1; } };
      const path = (pts, color, alpha, width, dash) => fade(alpha, () => {
        for (let i = 0; i + 1 < pts.length; i++) d.line(X(pts[i][0]), Y(pts[i][1]), X(pts[i + 1][0]), Y(pts[i + 1][1]), color, width, dash);
      });
      const tag = (str, x, y, color, alpha) => fade(alpha, () => d.text(str, x, y, { c: color, s: 13, w: 700 }));
      path([[0, 0.5], [2, 0.5]], c.red, s.lin, 3, [8, 6]);
      path([[0, 0], [2, 2]], c.green, s.h1 * (1 - 0.6 * s.out), 3);
      path([[0, 0], [1, 0], [2, 1]], c.orange, s.h2 * (1 - 0.6 * s.out), 3);
      path([[0, 0], [1, 1], [2, 0]], c.blue, s.out, 5);
      tag("linear: 0.5", X(2) + 12, Y(0.5), c.red, s.lin);
      tag("h₁", X(2) + 12, Y(2), c.green, s.h1);
      tag("h₂", X(2) + 12, Y(1), c.orange, s.h2);
      // At sum 2, h1 says 2 and twice h2 takes 2 away again.
      fade(s.out, () => {
        d.arrow(X(2), Y(2) + 6, X(2), Y(0) - 14, c.orange, 2);
        d.text("− 2 × h₂", X(2) + 12, Y(0.5), { c: c.orange, s: 13, w: 700 });
      });
      tag("ŷ = h₁ − 2h₂", X(2) + 16, Y(0) - 20, c.blue, s.out);
      for (const v of [0, 1, 2]) d.rect(X(v) - 9, Y(targets[v]) - 9, 18, 18, c.bg, c.ink, 3);
      d.text("target", X(1) - 18, Y(1) - 16, { c: c.ink, s: 13, w: 700, a: "right" });
      // How far the straight line misses each target, and the output landing inside each one.
      for (const v of [0, 1, 2]) {
        const up = targets[v] > 0.5 ? -1 : 1;
        fade(s.lin, () => {
          d.line(X(v), Y(0.5), X(v), Y(targets[v]) - up * 9, c.red, 3);
          d.dot(X(v), Y(0.5), 5, c.red);
          d.text("off by 0.5", X(v) + 10, Y(0.5) + up * 26, { c: c.red, s: 12, w: 700 });
        });
        fade(s.out, () => d.dot(X(v), Y(targets[v]), 5, c.blue));
      }
    },
  });
})();

// Step-through: a finite-difference check of one backprop gradient, then one training step.
(function () {
  // The backprop network with only W1[0][0] = w free: z1 = w, h1 = ReLU(w), h2 = 0, so y-hat = h1.
  const L = (w) => (Math.max(0, w) - 1) ** 2;
  // The plot is zoomed in on weights from 0.2 to 1.1, so the two nudges sit well apart.
  const X = (w) => 62 + (w - 0.2) * 620, Y = (v) => 286 - v * 400;
  const w0 = 0.5, eps = 0.1, eta = 0.1, grad = 2 * (w0 - 1);
  const slope = (L(w0 + eps) - L(w0 - eps)) / (2 * eps);
  const w1 = w0 - eta * grad;
  Learn.demo(document.getElementById("demo-gradcheck"), {
    height: 340,
    label: "The loss as one weight changes, with two nudged points and the line through them whose slope is the gradient",
    steps: [
      { s: { up: 0, dn: 0, sec: 0, step: 0 }, cap: "The loss of the backprop network as its first weight changes and everything else stays fixed. The weight is 0.5 and the loss is 0.25. Backprop says the gradient here is −1." },
      { s: { up: 1 }, cap: "Nudge the weight up by ε = 0.1, to 0.6, and run a forward pass. The loss is 0.16." },
      { s: { dn: 1 }, cap: "Nudge it down by 0.1, to 0.4, and run another forward pass. The loss is 0.36." },
      { s: { sec: 1 }, cap: "Divide the change in loss by the distance between the nudges: (0.16 − 0.36) ÷ 0.2 = −1. That matches backprop. Real checks use a far smaller ε, like 0.000001." },
      { s: { up: 0, dn: 0, sec: 0, step: 1 }, cap: "Training uses that gradient. With η = 0.1 the update is 0.5 − 0.1 × (−1) = 0.6. The weight moves right and the loss drops from 0.25 to 0.16." },
    ],
    draw(ctx, s, c, d) {
      const fade = (alpha, paint) => { if (alpha > 0.01) { ctx.globalAlpha = alpha; paint(); ctx.globalAlpha = 1; } };
      d.line(X(0.2), Y(0), X(1.1), Y(0), c.muted, 1.5);
      d.line(X(0.2), Y(0), X(0.2), Y(L(0.2)), c.muted, 1.5);
      for (let i = 3; i <= 11; i++) d.line(X(i / 10), Y(0) - 3, X(i / 10), Y(0) + 3, c.muted, 1.5);
      d.text("1", X(1), Y(0) + 18, { c: c.muted, s: 12, a: "center" });
      for (const v of [0.25, 0.5]) {
        d.line(X(0.2) - 4, Y(v), X(0.2) + 4, Y(v), c.muted, 1.5);
        d.text(String(v), X(0.2) - 10, Y(v), { c: c.muted, s: 12, a: "right" });
      }
      d.text("first weight of W₁", X(1.1), Y(0) + 40, { c: c.muted, s: 12, a: "right" });
      d.text("loss", X(0.2), Y(L(0.2)) - 14, { c: c.blue, s: 12, a: "center", w: 700 });
      ctx.strokeStyle = c.blue; ctx.lineWidth = 3.5; ctx.setLineDash([]);
      ctx.beginPath();
      for (let i = 20; i <= 110; i++) { const w = i * 0.01; if (i > 20) ctx.lineTo(X(w), Y(L(w))); else ctx.moveTo(X(w), Y(L(w))); }
      ctx.stroke();

      // A weight on the axis, its loss on the curve, and the dotted line that joins them.
      const mark = (w, color, r, alpha) => fade(alpha, () => {
        d.line(X(w), Y(0), X(w), Y(L(w)), color, 1.5, [3, 4]);
        d.dot(X(w), Y(L(w)), r, color);
        d.text(d.fmt(w, 2), X(w), Y(0) + 18, { c: color, s: 12, a: "center", w: 700 });
      });
      const up = w0 + eps, dn = w0 - eps;
      mark(up, c.orange, 6, s.up);
      mark(dn, c.orange, 6, s.dn);
      fade(s.up, () => d.text(d.fmt(L(up), 2), X(up) - 9, Y(L(up)) + 15, { c: c.orange, s: 13, a: "right", w: 700 }));
      fade(s.dn, () => d.text(d.fmt(L(dn), 2), X(dn) - 10, Y(L(dn)) + 13, { c: c.orange, s: 13, a: "right", w: 700 }));
      // The slope between the nudges: how far the loss fell, over how far apart they are.
      fade(s.sec, () => {
        const a = w0 - 0.27, b = w0 + 0.24, mid = (L(up) + L(dn)) / 2;
        d.line(X(a), Y(mid + slope * (a - w0)), X(b), Y(mid + slope * (b - w0)), c.orange, 2, [7, 5]);
        d.line(X(dn), Y(L(dn)), X(up), Y(L(dn)), c.orange, 2);
        d.line(X(up), Y(L(dn)), X(up), Y(L(up)), c.orange, 2);
        d.text(`distance ${d.fmt(2 * eps, 2)}`, X(w0), Y(L(dn)) - 13, { c: c.orange, s: 12, a: "center", w: 700 });
        d.text(`change in loss ${d.fmt(L(up) - L(dn), 2)}`, X(up) + 9, (Y(L(dn)) + Y(L(up))) / 2, { c: c.orange, s: 12, w: 700 });
      });

      // The weight itself. At the last step it moves, and a ring stays where it was.
      const w = w0 + (w1 - w0) * s.step;
      fade(s.step, () => {
        d.line(X(w0), Y(0), X(w0), Y(L(w0)), c.muted, 1.5, [3, 4]);
        d.dot(X(w0), Y(L(w0)), 8, c.muted);
        d.dot(X(w0), Y(L(w0)), 5, c.bg);
        d.text(d.fmt(w0, 2), X(w0), Y(0) + 18, { c: c.muted, s: 12, a: "center", w: 700 });
        d.text(d.fmt(L(w0), 2), X(w0) + 12, Y(L(w0)) - 12, { c: c.muted, s: 13, w: 700 });
        d.arrow(X(w0) + 5, Y(0) - 12, X(w1) - 5, Y(0) - 12, c.ink, 2);
        d.text(`+${d.fmt(w1 - w0, 2)}`, (X(w0) + X(w1)) / 2, Y(0) - 26, { c: c.ink, s: 12, a: "center", w: 700 });
      });
      mark(w, c.ink, 8, 1);
      fade(1 - s.sec, () => d.text(d.fmt(L(w), 2), X(w) + 12, Y(L(w)) - 12, { c: c.ink, s: 13, w: 700 }));

      // Both gradients end at the same place on the right, so a match is easy to see.
      d.panel(c, 340, 14, 288, 34 + 26 * Math.max(s.sec, s.step, 0));
      const row = (label, parts, y) => {
        d.text(label, 354, y, { c: c.ink, s: 13 });
        d.parts(parts, 614, y, { s: 13, w: 700, a: "right" });
      };
      row("backprop gradient", [[d.fmt(grad, 2), c.orange]], 31);
      fade(s.sec, () => row("finite difference", [[d.fmt(slope, 2), c.orange]], 57));
      fade(s.step, () => row("update", [[`${d.fmt(w0, 2)} − ${d.fmt(eta, 2)} × (`, c.ink], [d.fmt(grad, 2), c.orange], [`) = ${d.fmt(w1, 2)}`, c.ink]], 57));
    },
  });
})();
