// Unit 10: byte-pair encoding one merge at a time, and nearest neighbors in GPT-2's embedding table.
// Colors across the unit: orange is the pair a merge glues, blue is the token it makes.
// From the lookup on, "low" (ID 13) is blue and "est" (ID 11) is green.
(function () {
  const { svg, stage, buttons, button, readout, loop } = Learn;
  const R = Learn.ROW;

  // Label metrics follow the stage's font size, which Learn.stage scales up on narrow screens.
  const fontSize = (root) => parseFloat(getComputedStyle(root).fontSize) || 13;
  const clear = (node) => { while (node.firstChild) node.removeChild(node.firstChild); };

  // BPE --------------------------------------------------------------------------------------

  (function () {
    const figure = document.getElementById("bpe-merges");
    if (!figure) return;

    // The toy corpus from the worked example (and from Sennrich et al.'s paper).
    const corpus = [["low", 5], ["lower", 2], ["newest", 6], ["widest", 3]];

    // Same rules as the Python: pairs are counted word by word, left to right, weighted by how
    // often the word appears, and a tie goes to the pair that was counted first.
    function countPairs(splits) {
      const pairs = new Map();
      corpus.forEach(([word, count], w) => {
        const t = splits[w];
        for (let i = 0; i + 1 < t.length; i++) {
          const key = `${t[i]} ${t[i + 1]}`;
          if (!pairs.has(key)) pairs.set(key, { pair: [t[i], t[i + 1]], count: 0, parts: new Map() });
          const entry = pairs.get(key);
          entry.count += count;
          entry.parts.set(word, (entry.parts.get(word) || 0) + count);
        }
      });
      return [...pairs.values()];
    }

    function merge(tokens, [a, b]) {
      const out = [], fresh = [];
      for (let i = 0; i < tokens.length; i++) {
        if (i + 1 < tokens.length && tokens[i] === a && tokens[i + 1] === b) {
          out.push(a + b); fresh.push(true); i++;
        } else {
          out.push(tokens[i]); fresh.push(false);
        }
      }
      return { out, fresh };
    }

    // Run BPE to the end once and keep every intermediate state.
    const states = [];
    let splits = corpus.map(([word]) => [...word]);
    let fresh = splits.map((t) => t.map(() => false));
    let made = null;
    for (;;) {
      const pairs = countPairs(splits);
      let next = null;
      for (const p of pairs) if (!next || p.count > next.count) next = p;
      const ties = next ? pairs.filter((p) => p !== next && p.count === next.count) : [];
      const length = splits.reduce((sum, t, w) => sum + t.length * corpus[w][1], 0);
      states.push({ splits, fresh, last: made, next, ties, length });
      if (!next) break;
      const merged = splits.map((t) => merge(t, next.pair));
      splits = merged.map((m) => m.out);
      fresh = merged.map((m) => m.fresh);
      made = next.pair;
    }
    const baseVocab = new Set(corpus.flatMap(([word]) => [...word])).size;
    const last = states.length - 1;
    const maxVocab = baseVocab + last;
    const maxLength = states[0].length;

    const width = 720, rows = 11;
    const root = stage(figure, { rows, width });
    root.setAttribute("aria-label", "The four words of the corpus split into tokens with the most frequent neighboring pair outlined, beside one bar for the vocabulary size and one for the corpus length");
    const words = svg("g", {}, root);
    const bars = svg("g", {}, root);
    const out = readout(figure);
    const btns = buttons(figure);

    let k = 0;

    // The words are the subject, so their tokens are drawn larger than the labels where there
    // is room. On a phone the labels are already at their largest and the two sizes are equal.
    const wordSize = (fs) => Math.max(fs, Math.min(1.25 * fs, 26));

    function drawWords(fs) {
      clear(words);
      words.style.fontSize = `${fs}px`;
      const charW = 0.6 * fs, pad = 0.35 * fs, gap = 0.3 * fs, bh = 1.5 * fs;
      const state = states[k];
      const pair = state.next && state.next.pair;
      corpus.forEach(([, count], w) => {
        const cy = R * (1.75 + 2.5 * w);
        const tokens = state.splits[w];
        // Mark the occurrences the next merge will join, left to right without overlaps.
        const inPair = tokens.map(() => false);
        for (let i = 0; pair && i + 1 < tokens.length; i++) {
          if (tokens[i] === pair[0] && tokens[i + 1] === pair[1]) { inPair[i] = inPair[i + 1] = true; i++; }
        }
        // A word's count turns orange when the word holds the pair. Those counts add up to the pair's.
        svg("text", { x: 0, y: cy + 0.35 * fs, class: inPair.includes(true) ? "orange" : "muted", text: `${count}×` }, words);
        let x = 3 * charW + 0.8 * fs;
        const lefts = [];
        tokens.forEach((token, i) => {
          const bw = token.length * charW + 2 * pad;
          lefts.push([x, x + bw]);
          svg("rect", {
            x, y: cy - bh / 2, width: bw, height: bh,
            class: inPair[i] ? "orange" : "muted",
            fill: "none", stroke: "currentColor", "stroke-width": inPair[i] ? 2.5 : 1,
          }, words);
          svg("text", {
            x: x + bw / 2, y: cy + 0.35 * fs, "text-anchor": "middle",
            class: state.fresh[w][i] ? "blue" : "ink", text: token,
          }, words);
          x += bw + gap;
        });
        for (let i = 0; i + 1 < tokens.length; i++) {
          if (inPair[i] && inPair[i + 1]) {
            const y = cy + bh / 2 + 4;
            svg("line", { x1: lefts[i][0], y1: y, x2: lefts[i + 1][1], y2: y, class: "orange" }, words);
            i++;
          }
        }
      });
    }

    function drawBars(fs) {
      clear(bars);
      // The widest row (six single letters) ends at 11.9 word font sizes.
      const x0 = 14 * wordSize(fs), full = 700 - x0, bh = 0.8 * R;
      const vocab = baseVocab + k;
      const length = states[k].length;
      const label = (y, text) => svg("text", { x: x0, y, class: "ink", text }, bars);

      // Vocabulary: one cell per token. The starting letters, a gap, then one cell per merge.
      // The cell the last merge filled is blue, like the token it made.
      const split = 0.5 * fs, pitch = (full - split) / maxVocab;
      label(R * 3, `vocabulary: ${vocab} tokens`);
      for (let i = 0; i < maxVocab; i++) {
        const filled = i < vocab;
        svg("rect", {
          x: x0 + i * pitch + (i < baseVocab ? 0 : split), y: R * 3 + 0.35 * fs, width: pitch - 3, height: bh,
          class: !filled ? "muted" : k > 0 && i === vocab - 1 ? "blue" : "ink",
          fill: filled ? "currentColor" : "none", stroke: "currentColor", "stroke-width": 1,
        }, bars);
      }

      label(R * 7, `corpus: ${length} tokens`);
      const y = R * 7 + 0.35 * fs;
      svg("rect", { x: x0, y, width: full, height: bh, class: "muted", fill: "none", stroke: "currentColor", "stroke-width": 1 }, bars);
      svg("rect", { x: x0, y, width: full * length / maxLength, height: bh, class: "ink", fill: "currentColor" }, bars);
    }

    function draw() {
      const fs = fontSize(root);
      drawWords(wordSize(fs));
      drawBars(fs);
      const state = states[k];
      const lines = [state.last
        ? `merge <b>${k}</b> of ${last}: ${state.last[0]} + ${state.last[1]} → <span class="blue">${state.last.join("")}</span>`
        : `start: ${baseVocab} letters, no merges yet`];
      if (state.next) {
        // "6 + 3 = 9 times": the counts of the words that hold the pair.
        const counts = [...state.next.parts.values()];
        const sum = counts.length > 1 ? `${counts.join(" + ")} = ` : "";
        lines.push(`next: <span class="orange">${state.next.pair.join(" + ")}</span>, ${sum}${state.next.count} times`);
        if (state.ties.length) lines.push(`tied with ${state.ties.map((p) => p.pair.join(" + ")).join(", ")} (first wins)`);
      } else {
        lines.push("done: every word is one token");
      }
      // Always three lines, so the buttons below don't jump when a tie line comes and goes.
      while (lines.length < 3) lines.push("\u00a0");
      out.innerHTML = lines.join("\n");
    }

    // Play runs one merge every 1.6 s and stops on the finished state. The widget opens paused
    // on the corpus split into letters, since the text says "one merge per click".
    let wait = 0;
    const player = loop(figure, (dt) => {
      if (!dt) return;
      wait += dt;
      if (wait > 1.6) {
        wait = 0;
        k = Math.min(last, k + 1);
        if (k === last) player.pause();
        show();
      }
    });
    player.pause();
    const back = button(btns, "Back", () => { player.pause(); k = Math.max(0, k - 1); show(); });
    const next = button(btns, "Next merge", () => { player.pause(); k = Math.min(last, k + 1); show(); });
    const toggle = button(btns, "Play", () => {
      if (player.playing) player.pause();
      else {
        if (k === last) k = 0;
        wait = 0;
        player.play();
      }
      show();
    });
    button(btns, "Reset", () => { player.pause(); k = 0; show(); });
    function show() {
      draw();
      // Dim a button that has nowhere to go, the way the step-through demos do.
      [[back, k === 0], [next, k === last]].forEach(([b, off]) => { b.disabled = off; b.style.opacity = off ? 0.4 : ""; });
      toggle.textContent = player.playing ? "Pause" : k === last ? "Replay" : "Play";
    }
    window.addEventListener("resize", draw);
    show();
  })();

  // Embedding neighbors ----------------------------------------------------------------------

  (function () {
    const figure = document.getElementById("embedding-neighbors");
    if (!figure) return;

    // Cosine similarities between rows of GPT-2 small's token embedding table (wte), for these
    // twelve tokens, each with its leading space. Computed once from the released weights.
    const tokens = ["Monday", "Tuesday", "seven", "eight", "red", "blue", "cat", "dog", "lowest", "highest", "the", "however"];
    const ids = [3321, 3431, 3598, 3624, 2266, 4171, 3797, 3290, 9016, 4511, 262, 2158];
    const sim = [
      [1.00, 0.89, 0.35, 0.31, 0.16, 0.22, 0.22, 0.26, 0.25, 0.23, 0.22, 0.23],
      [0.89, 1.00, 0.35, 0.33, 0.21, 0.25, 0.19, 0.27, 0.26, 0.21, 0.21, 0.24],
      [0.35, 0.35, 1.00, 0.86, 0.31, 0.31, 0.28, 0.26, 0.29, 0.30, 0.30, 0.25],
      [0.31, 0.33, 0.86, 1.00, 0.28, 0.31, 0.22, 0.26, 0.31, 0.31, 0.30, 0.24],
      [0.16, 0.21, 0.31, 0.28, 1.00, 0.64, 0.27, 0.24, 0.23, 0.25, 0.30, 0.21],
      [0.22, 0.25, 0.31, 0.31, 0.64, 1.00, 0.25, 0.28, 0.28, 0.26, 0.25, 0.21],
      [0.22, 0.19, 0.28, 0.22, 0.27, 0.25, 1.00, 0.55, 0.20, 0.19, 0.21, 0.19],
      [0.26, 0.27, 0.26, 0.26, 0.24, 0.28, 0.55, 1.00, 0.21, 0.19, 0.19, 0.19],
      [0.25, 0.26, 0.29, 0.31, 0.23, 0.28, 0.20, 0.21, 1.00, 0.80, 0.12, 0.23],
      [0.23, 0.21, 0.30, 0.31, 0.25, 0.26, 0.19, 0.19, 0.80, 1.00, 0.18, 0.22],
      [0.22, 0.21, 0.30, 0.30, 0.30, 0.25, 0.21, 0.19, 0.12, 0.18, 1.00, 0.30],
      [0.23, 0.24, 0.25, 0.24, 0.21, 0.21, 0.19, 0.19, 0.23, 0.22, 0.30, 1.00],
    ];
    // Where the pairs that aren't related land (the text quotes this range). A bar that reaches
    // past the band is a close row; one inside it is background.
    const BAND = [0.12, 0.35];

    const width = 720, rows = 21, others = tokens.length - 1;
    const root = stage(figure, { rows, width });
    root.setAttribute("aria-label", "Cosine similarity between the chosen token's embedding and eleven others, sorted, with a band marking where unrelated pairs land");
    const x0 = 170, full = 480, height = rows * R;
    const at = (v) => x0 + full * v;

    const band = svg("rect", { x: at(BAND[0]), width: at(BAND[1]) - at(BAND[0]), class: "muted", fill: "currentColor", opacity: 0.22 }, root);
    const zero = svg("line", { x1: x0, x2: x0, class: "muted thin" }, root);
    const one = svg("line", { x1: at(1), x2: at(1), class: "muted thin dashed" }, root);
    [band, zero, one].forEach((node) => node.setAttribute("aria-hidden", "true"));
    // Heading: what the bars measure and which token they are measured against.
    const heading = svg("text", { x: 0, class: "ink" }, root);
    svg("tspan", { text: "cosine similarity to " }, heading);
    const headingToken = svg("tspan", { class: "blue" }, heading);
    const scale = [
      svg("text", { x: x0, "text-anchor": "middle", class: "muted", text: "0" }, root),
      svg("text", { x: at(BAND[0]), class: "muted", text: "unrelated pairs" }, root),
      svg("text", { x: at(1), "text-anchor": "middle", class: "muted", text: "1" }, root),
    ];

    // One group per token, moved into place with a CSS transform so reordering slides.
    const rowsById = tokens.map((token) => {
      const g = svg("g", { style: "transition: transform 0.45s ease" }, root);
      const label = svg("text", { x: x0 - 10, "text-anchor": "end", text: token }, g);
      const bar = svg("rect", { x: x0, fill: "currentColor", height: 0.7 * R }, g);
      const value = svg("text", {}, g);
      return { g, label, bar, value };
    });

    const out = readout(figure);
    const btns = buttons(figure);
    const chooser = tokens.map((token, i) => button(btns, token, () => choose(i)));

    let current = 0;
    function choose(i) {
      current = i;
      const fs = fontSize(root);
      // Two lines of labels above the bars, then eleven bars sharing what is left.
      const top = 2.9 * fs, bottom = height - 0.4 * R, pitch = (bottom - top) / others;
      heading.setAttribute("y", 0.9 * fs);
      headingToken.textContent = `" ${tokens[i]}"`;
      scale.forEach((node) => node.setAttribute("y", 2.25 * fs));
      [zero, one].forEach((node) => { node.setAttribute("y1", top - 0.25 * fs); node.setAttribute("y2", bottom); });
      band.setAttribute("y", top - 0.25 * fs);
      band.setAttribute("height", bottom - top + 0.25 * fs);

      const order = tokens.map((_, j) => j).filter((j) => j !== i).sort((a, b) => sim[i][b] - sim[i][a]);
      const close = order.filter((j) => sim[i][j] > BAND[1]);
      rowsById.forEach((row, j) => {
        if (j === i) { row.g.style.display = "none"; return; }
        row.g.style.display = "";
        const rank = order.indexOf(j);
        const cy = top + pitch * (rank + 0.5);
        row.g.style.transform = `translate(0px, ${cy}px)`;
        const w = full * sim[i][j];
        row.label.setAttribute("y", 0.35 * fs);
        row.bar.setAttribute("y", -0.35 * R);
        row.bar.setAttribute("width", w);
        row.value.setAttribute("x", x0 + w + 8);
        row.value.setAttribute("y", 0.35 * fs);
        row.value.textContent = sim[i][j].toFixed(2);
        // On a phone the longest bars push their number onto the dashed line at 1.
        row.value.setAttribute("class", x0 + w + 8 + 4 * 0.6 * fs > at(1) - 4 ? "halo" : "");
        // Orange for a row that stands out past the band, grey for the background.
        const near = close.includes(j);
        row.g.setAttribute("class", near ? "orange" : "muted");
        row.label.setAttribute("class", near ? "orange" : "ink");
      });
      chooser.forEach((b, j) => {
        b.setAttribute("aria-pressed", j === i ? "true" : "false");
        // The chosen token's button takes the same blue as its name in the heading and readout.
        b.style.color = j === i ? "var(--accent-blue)" : "";
        b.style.borderColor = j === i ? "var(--accent-blue)" : "";
      });
      const rest = order.filter((j) => !close.includes(j)).map((j) => sim[i][j]);
      const range = `${Math.min(...rest).toFixed(2)} to ${Math.max(...rest).toFixed(2)}`;
      out.innerHTML =
        `<span class="blue">" ${tokens[i]}"</span> is token ${ids[i]}, row ${ids[i]} of E\n` +
        (close.length
          ? `closest here: <span class="orange">" ${tokens[close[0]]}"</span> at <b>${sim[i][close[0]].toFixed(2)}</b>\n` +
            `the other ten: ${range}`
          : `closest here: none stands out\n` +
            `all eleven: ${range}`);
    }
    window.addEventListener("resize", () => choose(current));
    choose(0);
  })();
})();

// Step-through: the first four BPE merges on the toy corpus, with the pair counts behind them.
(function () {
  const corpus = [["low", 5], ["lower", 2], ["newest", 6], ["widest", 3]];
  const letters = [...new Set(corpus.flatMap(([word]) => [...word]))].sort();
  const glue = (t, [a, b]) => {
    const out = [];
    for (let i = 0; i < t.length; i++) {
      if (t[i] === a && t[i + 1] === b) { out.push(a + b); i++; } else out.push(t[i]);
    }
    return out;
  };
  // states[m] is the corpus after m merges: its tokens, its pairs ranked by count (ties keep
  // the order they were counted in, like the Python), its length and the token just made.
  // A pair's `parts` are the counts of the words it sits in, so 6 + 3 for a pair counted 9 times.
  const states = [];
  let splits = corpus.map(([word]) => [...word]), made = "";
  for (let m = 0; m <= 4; m++) {
    const pairs = new Map();
    corpus.forEach(([, count], w) => {
      const t = splits[w];
      for (let i = 0; i + 1 < t.length; i++) {
        const key = `${t[i]} + ${t[i + 1]}`;
        if (!pairs.has(key)) pairs.set(key, { key, pair: [t[i], t[i + 1]], count: 0, parts: [] });
        pairs.get(key).count += count;
        pairs.get(key).parts.push(count);
      }
    });
    const ranked = [...pairs.values()].sort((p, q) => q.count - p.count);
    const length = splits.reduce((sum, t, w) => sum + t.length * corpus[w][1], 0);
    states.push({ splits, ranked, length, made });
    made = ranked[0].pair.join("");
    splits = splits.map((t) => glue(t, ranked[0].pair));
  }
  const S = states;
  const most = S[0].ranked[0].count;
  // Step state: `m` merges are done, the panel shows the count taken after `cm` merges (`cnt`
  // fades it in), `hl` outlines that count's top pair in the corpus, and `dl` shows how much
  // the two sizes changed since `pm` merges.
  Learn.demo(document.getElementById("demo-bpe"), {
    height: 290,
    label: "Four words split into tokens, the vocabulary as a list of tokens, and a bar chart of the four most frequent neighboring pairs",
    steps: [
      { s: { m: 0, pm: 0, cm: 0, cnt: 0, hl: 0, dl: 0 }, cap: `The corpus is four words with their counts. Split every word into letters. That gives a vocabulary of ${letters.length} letters and a corpus of ${S[0].length} tokens.` },
      { s: { cnt: 1, hl: 1 }, cap: `Count every pair of neighbors. e + s sits in newest (6 times) and widest (3 times), so it scores ${S[0].ranked[0].count}. s + t ties at ${S[0].ranked[1].count}, but e + s was counted first.` },
      { s: { m: 1, hl: 0, dl: 1 }, cap: `Merge 1 glues e + s into the new token es everywhere. The vocabulary grows to 11. The corpus shrinks by ${S[0].ranked[0].count}, from ${S[0].length} to ${S[1].length} tokens.` },
      { s: { cm: 1, pm: 1, hl: 1, dl: 0 }, cap: `Count again. Now ${S[1].ranked[0].key} is the top pair, also ${S[1].ranked[0].count} times.` },
      { s: { m: 2, hl: 0, dl: 1 }, cap: `Merge 2 glues es + t into est. Vocabulary 12, corpus ${S[2].length} tokens. The ending est now takes one token in both newest and widest.` },
      { s: { m: 4, pm: 2, cm: 3 }, cap: `Two more merges glue ${S[2].ranked[0].key} and then ${S[3].ranked[0].key}, ${S[3].ranked[0].count} times each. Now low is a single token. Vocabulary 14, corpus ${S[4].length} tokens.` },
    ],
    draw(ctx, s, c, d) {
      const m = d.clamp(Math.round(s.m), 0, 4), state = states[m];
      const pm = d.clamp(Math.round(s.pm), 0, m);
      const counted = states[d.clamp(Math.round(s.cm), 0, 3)], top = counted.ranked[0];
      // One 14px character. Labels are drawn a little larger on a phone, so columns follow it.
      d.text("", 0, 0);
      const cw = ctx.measureText("0").width;
      // A bold heading, with the change the last merge made after it in that change's color.
      const head = (label, x, delta, color) => {
        const w = d.parts([[label, c.ink]], x, 28, { s: 15, w: 700 });
        if (s.dl < 0.01 || m === pm) return;
        ctx.globalAlpha = s.dl;
        d.text(delta, x + w, 28, { c: color, s: 15, w: 700 });
        ctx.globalAlpha = 1;
      };

      // Left: the corpus, one row per word.
      head(`corpus: ${state.length} tokens`, 24, `  −${states[pm].length - state.length}`, c.orange);
      corpus.forEach(([, count], w) => {
        const y = 76 + 56 * w, tokens = state.splits[w];
        const inPair = tokens.map(() => false);
        for (let i = 0; i + 1 < tokens.length; i++) {
          if (tokens[i] === top.pair[0] && tokens[i + 1] === top.pair[1]) { inPair[i] = inPair[i + 1] = true; i++; }
        }
        // The count of a word that holds the pair turns orange with the outlines.
        const lit = inPair.includes(true) ? s.hl : 0;
        ctx.globalAlpha = 1 - lit;
        d.text(`${count}×`, 24, y, { c: c.muted, s: 15 });
        ctx.globalAlpha = lit;
        d.text(`${count}×`, 24, y, { c: c.orange, s: 15, w: 700 });
        ctx.globalAlpha = 1;
        let x = 64;
        tokens.forEach((token, i) => {
          const bw = token.length * 9.6 + 18;
          d.rect(x, y - 17, bw, 34, c.bg, c.muted, 2);
          if (inPair[i] && s.hl > 0.01) {
            ctx.globalAlpha = s.hl;
            d.rect(x, y - 17, bw, 34, null, c.orange, 3);
            ctx.globalAlpha = 1;
          }
          const fresh = token === state.made;
          d.text(token, x + bw / 2, y, { c: fresh ? c.blue : c.ink, s: 16, a: "center", w: fresh ? 700 : 500 });
          x += bw + 6;
        });
      });

      // Right: the vocabulary as the list it is. Letters on one line, merged tokens on the next.
      const X = 330;
      head(`vocabulary: ${letters.length + m} tokens`, X, `  +${m - pm}`, c.blue);
      d.text(letters.join(" "), X, 56, { c: c.ink, s: 15 });
      let x = X;
      states.slice(1, m + 1).forEach((st, i) => {
        const newest = i === m - 1;
        x += d.parts([[`${st.made} `, newest ? c.blue : c.ink]], x, 80, { s: 15, w: newest ? 700 : 500 });
      });

      // Below it: the four most frequent pairs as bars, so the winner is the longest one.
      if (s.cnt > 0.01) {
        ctx.globalAlpha = s.cnt;
        d.panel(c, X - 2, 104, 296, 134);
        d.text("pair counts (top 4)", X + 14, 124, { c: c.muted, s: 13 });
        const barX = X + 14 + 7.6 * cw, unit = (X + 274 - 9 * cw - barX) / most;
        counted.ranked.slice(0, 4).forEach((p, i) => {
          const y = 150 + 24 * i, first = i === 0, color = first ? c.orange : c.ink, weight = first ? 700 : 500;
          d.text(p.key, X + 14, y, { c: color, w: weight });
          d.rect(barX, y - 6, p.count * unit, 12, first ? c.orange : c.muted);
          // The winner's count is spelled out as the word counts it adds up from.
          const sum = first && p.parts.length > 1 ? `${p.parts.join(" + ")} = ` : "";
          d.text(sum + p.count, barX + p.count * unit + 8, y, { c: color, w: weight });
        });
        ctx.globalAlpha = 1;
      }
    },
  });
})();

// Step-through: tokenizing the unseen word "lowest" by replaying the merge list in order.
(function () {
  const merges = [["e", "s"], ["es", "t"], ["l", "o"], ["lo", "w"], ["n", "e"], ["ne", "w"], ["new", "est"], ["w", "i"], ["wi", "d"], ["wid", "est"]];
  const vocab = [..."deilnorstw", ...merges.map((p) => p.join(""))];
  const glue = (t, [a, b]) => {
    const out = [];
    for (let i = 0; i < t.length; i++) {
      if (t[i] === a && t[i + 1] === b) { out.push(a + b); i++; } else out.push(t[i]);
    }
    return out;
  };
  // seq[p] is the word after the first p merges have been tried.
  const seq = [[..."lowest"]];
  merges.forEach((pair) => seq.push(glue(seq[seq.length - 1], pair)));
  const hit = merges.map((_, i) => seq[i + 1].length < seq[i].length);
  const final = seq[10], finalIds = final.map((t) => vocab.indexOf(t));
  // The picture stacks one row per merge that applied. Each row keeps `by` (the merge's place
  // in the list) and `at` (where in the row above the glued pair starts).
  const ladder = [{ tokens: seq[0], by: -1, at: -1 }];
  merges.forEach(([a, b], i) => {
    if (hit[i]) ladder.push({ tokens: seq[i + 1], by: i, at: seq[i].findIndex((t, j) => t === a && seq[i][j + 1] === b) });
  });
  const listY = (i) => 52 + 26 * i;
  const X0 = 318, COL = 36, PITCH = 38, Y0 = 68;
  Learn.demo(document.getElementById("demo-tokenize"), {
    height: 336,
    label: "The ten learned merges in order, and the word lowest redrawn after each merge that applies, from six letters down to two tokens",
    steps: [
      { s: { p: 0, ids: 0 }, cap: `The word lowest never appeared in the corpus. Start the same way training did and split it into letters. That makes ${seq[0].length} tokens.` },
      { s: { p: 1 }, cap: `Apply merge 1, e + s. The word has an e next to an s, so they become es. ${seq[1].length} tokens are left.` },
      { s: { p: 2 }, cap: `Merge 2, es + t, gives est. ${seq[2].length} tokens.` },
      { s: { p: 3 }, cap: `Merge 3, l + o, gives lo. ${seq[3].length} tokens.` },
      { s: { p: 4 }, cap: `Merge 4, lo + w, gives low. ${seq[4].length} tokens.` },
      { s: { p: 10 }, cap: `Merges 5 to 10 find no matching pair in this word, so nothing changes. The result is ${final.join(" + ")}.` },
      { s: { ids: 1 }, cap: `Replace each token with its number in the vocabulary. low is ID ${finalIds[0]} and est is ID ${finalIds[1]}. The model receives ${finalIds.join(", ")} and never sees the letters.` },
    ],
    draw(ctx, s, c, d) {
      const p = d.clamp(Math.round(s.p), 0, 10);

      // Left: the merge list. The outline marks the merge being tried, or a whole run of misses.
      d.text("merge list, in the order learned", 20, 24, { c: c.muted, s: 13 });
      let first = p - 1;
      while (first > 0 && !hit[first] && !hit[first - 1]) first--;
      if (p > 0 && s.ids < 0.99) {
        ctx.globalAlpha = 1 - s.ids;
        d.rect(16, listY(first) - 13, 250, 26 * (p - first), null, c.orange, 2);
        ctx.globalAlpha = 1;
      }
      merges.forEach((pair, i) => {
        const y = listY(i), tried = i < p, now = tried && i >= first;
        d.text(String(i + 1).padStart(2, " "), 28, y, { c: c.muted });
        d.text(pair.join(" + "), 62, y, { c: tried ? c.ink : c.muted, w: now ? 700 : 500 });
        if (tried) d.text(hit[i] ? "applied" : "no match", 176, y, { c: hit[i] ? c.ink : c.muted, s: 13, w: hit[i] ? 700 : 500 });
      });

      // Right: the word, one row per merge that applied. A token's box spans the letters it
      // holds, so each new token sits right under the pair it was glued from.
      d.text("\"lowest\"", X0 + 3 * COL - 3, 26, { c: c.ink, s: 18, w: 700, a: "center" });
      const shown = ladder.filter((row) => row.by < p);
      const newest = shown[shown.length - 1];
      const justMade = newest.by === p - 1 && p > 0; // this step's merge applied
      shown.forEach((row, r) => {
        const y = Y0 + PITCH * r, isNewest = row === newest;
        const glued = justMade && r === shown.length - 2 ? newest.at : -9; // the pair in the row above
        let col = 0;
        row.tokens.forEach((token, i) => {
          const x = X0 + col * COL, w = token.length * COL - 6;
          const inPair = i === glued || i === glued + 1;
          const fresh = isNewest && justMade && token === merges[newest.by].join("");
          d.rect(x, y - 15, w, 30, c.bg, inPair ? c.orange : isNewest ? c.ink : c.muted, inPair ? 3 : isNewest ? 2 : 1);
          d.text(token, x + w / 2, y, { c: fresh ? c.blue : isNewest || inPair ? c.ink : c.muted, s: 17, a: "center", w: isNewest ? 700 : 500 });
          col += token.length;
        });
        if (isNewest) d.text(`${row.tokens.length} tokens`, X0 + 6 * COL + 4, y, { c: c.muted, s: 13 });
      });

      // Last step: each final token becomes its ID.
      if (s.ids > 0.01 && p === 10) {
        const y = Y0 + PITCH * (ladder.length - 1);
        const colors = [c.blue, c.green];
        ctx.globalAlpha = s.ids;
        let col = 0;
        final.forEach((token, i) => {
          const cx = X0 + col * COL + (token.length * COL - 6) / 2;
          d.arrow(cx, y + 19, cx, y + 42, c.muted, 2);
          d.text(`ID ${finalIds[i]}`, cx, y + 58, { c: colors[i], s: 16, a: "center", w: 700 });
          col += token.length;
        });
        d.parts([["the model receives [", c.ink], [String(finalIds[0]), colors[0]], [", ", c.ink], [String(finalIds[1]), colors[1]], ["]", c.ink]],
          X0 + 3 * COL - 3, y + 92, { a: "center", w: 700 });
        ctx.globalAlpha = 1;
      }
    },
  });
})();

// Step-through: token IDs 13 and 11 each pull one row out of the 20 × 4 embedding table.
(function () {
  // Rows of the table from the worked example (E = default_rng(1).normal(size=(20, 4)).round(2)).
  const rows = [
    [0, "d", [0.35, 0.82, 0.33, -1.30]], [1, "e", [0.91, 0.45, -0.54, 0.58]], null,
    [11, "est", [-0.10, 0.10, 0.04, -0.51]], [12, "lo", [0.59, 0.89, 0.32, -0.82]],
    [13, "low", [0.73, -0.50, 0.88, -1.07]], [14, "ne", [0.91, -0.02, -1.25, -0.31]], null,
    [19, "widest", [-0.35, -1.48, -0.11, -0.45]],
  ];
  const num = (v) => (v < 0 ? "−" : " ") + Math.abs(v).toFixed(2);
  const vec = (v) => `(${v.map(num).join(" ")})`;
  const plain = (v) => `(${v.map((x) => num(x).trim()).join(", ")})`;
  const LOW = 5, EST = 3; // where rows 13 and 11 sit in the list above
  const rowY = (k) => 62 + 26 * k;
  // Step state: `tab` shows the rows of E, `a1` and `a2` are the two lookups, `oh` is the
  // one-hot view of the first lookup, and `tr` marks the rows training reaches.
  Learn.demo(document.getElementById("demo-lookup"), {
    height: 350,
    label: "Two token IDs on the left, each with an arrow to its row of the embedding table, and the two rows the lookup returns below the table",
    steps: [
      { s: { tab: 0, a1: 0, a2: 0, oh: 0, tr: 0 }, cap: "The tokenizer turned lowest into two IDs, 13 and 11. An ID is only a token's place in the vocabulary, like a locker number. Arithmetic on it would mean nothing." },
      { s: { tab: 1 }, cap: "The model keeps an embedding table E with one row per token. This toy table has 20 rows of 4 numbers each. The dots stand for rows left out of the picture." },
      { s: { a1: 1 }, cap: `To look up ID 13, take row 13 of E. That row, ${plain(rows[LOW][2])}, is now the vector for low.` },
      { s: { a2: 1 }, cap: `Look up ID 11 the same way. Row 11, ${plain(rows[EST][2])}, is now the vector for est.` },
      { s: { oh: 1 }, cap: "The same lookup as math. Write ID 13 as a one-hot vector u. It has 20 entries, all 0 except a 1 at position 13. Multiply each row by its entry of u and add them up. Only row 13 survives." },
      { s: { oh: 0, tr: 1 }, cap: "2 IDs went in and 2 vectors of 4 numbers came out. In training, only the rows that were looked up (13 and 11) get a gradient through the lookup." },
    ],
    draw(ctx, s, c, d) {
      // One 14px character. Labels are drawn a little larger on a phone, so the table's columns
      // follow it and the rows end at the same right edge.
      d.text("", 0, 0);
      const cw = ctx.measureText("0").width;
      const right = 620, vecX = right - 10 - 25 * cw, left = vecX - 152;
      const idX = vecX - 122, tokenX = vecX - 106, uX = vecX - 36;
      // The two lookups: [token, id, its row in the list, its color, how far the lookup has come].
      const lookups = [["low", 13, LOW, c.blue, s.a1], ["est", 11, EST, c.green, s.a2 * (1 - s.oh)]];

      // Left: the word, its two tokens and their IDs.
      d.text("\"lowest\"", 24, 34, { c: c.ink, s: 16, w: 700 });
      lookups.forEach(([token, id, , color], i) => {
        const x = 24 + 76 * i;
        d.rect(x, 58, 58, 34, c.bg, c.muted, 2);
        d.text(token, x + 29, 75, { c: c.ink, s: 16, a: "center" });
        d.arrow(x + 29, 96, x + 29, 124, c.muted, 2);
        d.text(`ID ${id}`, x + 29, 140, { c: color, s: 16, a: "center", w: 700 });
      });
      // An arrow from each ID to its row. ID 11 is level with row 11; ID 13 goes down and across.
      if (s.a1 > 0.01) {
        ctx.globalAlpha = s.a1;
        d.line(53, 153, 53, rowY(LOW) + 1, c.blue, 2);
        d.arrow(52, rowY(LOW), left - 5, rowY(LOW), c.blue, 2);
      }
      if (lookups[1][4] > 0.01) {
        ctx.globalAlpha = lookups[1][4];
        d.arrow(164, rowY(EST), left - 5, rowY(EST), c.green, 2);
      }
      ctx.globalAlpha = 1;

      // Right: the vocabulary list, which becomes the table once the rows of E fade in.
      d.text("id", idX, 34, { c: c.muted, s: 13, a: "right" });
      d.text("token", tokenX, 34, { c: c.muted, s: 13 });
      ctx.globalAlpha = s.tab;
      d.text("row of E", vecX, 34, { c: c.muted, s: 13 });
      d.line(left, 288, right, 288, c.muted, 2);
      if (s.oh > 0.01) {
        ctx.globalAlpha = s.oh;
        d.text("u", uX, 34, { c: c.orange, s: 13, a: "center", w: 700 });
      }
      // Outline the looked-up rows in their token's color, or in orange for the training step.
      lookups.forEach(([, , k, color, a]) => {
        if (a < 0.01) return;
        ctx.globalAlpha = a * (1 - s.tr);
        d.rect(left, rowY(k) - 13, right - left, 26, null, color, 2);
        ctx.globalAlpha = a * s.tr;
        d.rect(left, rowY(k) - 13, right - left, 26, null, c.orange, 3);
      });
      rows.forEach((row, k) => {
        const y = rowY(k);
        ctx.globalAlpha = 1;
        if (!row) { d.text("⋮", idX - cw, y, { c: c.muted, a: "center" }); return; }
        const mine = lookups.find((l) => l[2] === k);
        const on = mine && mine[4] > 0.5;
        // Rows multiplied by 0, and rows training doesn't reach, go grey.
        const grey = (s.oh > 0.5 && k !== LOW) || (s.tr > 0.5 && !on);
        const tokenColor = grey ? c.muted : mine ? (s.tr > 0.5 ? c.orange : mine[3]) : c.ink;
        const rowColor = grey ? c.muted : on ? tokenColor : c.ink;
        d.text(String(row[0]), idX, y, { c: mine || grey ? tokenColor : c.muted, a: "right", w: mine && !grey ? 700 : 500 });
        d.text(row[1], tokenX, y, { c: tokenColor, w: mine && !grey ? 700 : 500 });
        ctx.globalAlpha = s.tab;
        d.text(vec(row[2]), vecX, y, { c: rowColor, w: on ? 700 : 500 });
        if (s.oh > 0.01) {
          ctx.globalAlpha = s.oh;
          d.text(k === LOW ? "1" : "0", uX, y, { c: k === LOW ? c.orange : c.muted, a: "center", w: k === LOW ? 700 : 500 });
          d.text("×", uX + 20, y, { c: c.muted, a: "center" });
        }
      });
      // Below the line: what the lookups return.
      lookups.forEach(([token, , k, color, a], i) => {
        if (a < 0.01) return;
        ctx.globalAlpha = a;
        d.text(i === 0 && s.oh > 0.5 ? "uE =" : `vector for ${token}`, vecX - 12, 308 + 24 * i, { c: c.muted, a: "right" });
        d.text(vec(rows[k][2]), vecX, 308 + 24 * i, { c: color, w: 700 });
      });
      if (s.tr > 0.01) {
        ctx.globalAlpha = s.tr;
        ["only these 2 rows", "get a gradient", "through the lookup"].forEach((line, i) => d.text(line, 24, 240 + 20 * i, { c: c.orange, s: 13, w: 700 }));
      }
      ctx.globalAlpha = 1;
    },
  });
})();
