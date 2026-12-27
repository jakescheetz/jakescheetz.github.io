// The three animations in "I trained a tiny AI to see how the big ones are made". They replay outputs recorded
// from the real runs (demo-guess.json, demo-train.json, demo-chunks.json, written by
// research/tiny-lm-at-home/code/post/export_demos.py); no model runs in the page.
//
// Each <figure class="widget demo" id="..."> holds a plain-text still (.demo-still) that readers without
// JavaScript keep. When the data loads, the still is swapped for the widget. Everything is ordinary HTML text and
// buttons, so it works from the keyboard and with a screen reader, and it follows the page's light or dark mode.
// Needs `learn: true` in the post's front matter for the widget panel and button styles (assets/learn.css).
// v3: all three demos drop the panel and use the figures' v3 system (no box, same title, same colors), and say
// "surprise" (lower is better) where the old version said "loss".
// All v3 styling is scoped to figures with the class tl3, which this script adds; learn.css is not changed.
(function () {
  "use strict";
  const BASE = new URL(".", document.currentScript.src);

  // Colors: the same validated steps as the post's SVG charts (blue = my model, red = trouble).
  const STYLE = `
.tl { --tl-blue: #2a78d6; --tl-red: #de3a46; --tl-grey: #9a9a9a; --tl-faint: #e9e9e9; }
@media (prefers-color-scheme: dark) {
  .tl { --tl-blue: #4a9df8; --tl-red: #f0525d; --tl-grey: #5e5e5e; --tl-faint: #262626; }
}
figure.widget.tl3 { border: none; padding: 0; margin: calc(var(--line-height) * 2) 3ch; }
@media screen and (max-width: 480px) { figure.widget.tl3 { margin-inline: 0; } }
.tl3 .tl-title { font-weight: var(--font-weight-bold); text-transform: uppercase; font-size: 1.3em;
  line-height: var(--line-height); }
.tl3 .tl-title + .tl-head { margin-top: 0; }
.tl3 .tl-story .tl-now { background: var(--tl-blue); color: var(--background-color); }
.tl > * { margin: 0; }
.tl > * + * { margin-top: var(--line-height); }
.tl .tl-story { white-space: pre-wrap; }
.tl .tl-story .tl-now { background: var(--tl-blue); color: var(--background-color); }
.tl .tl-guesses { display: grid; grid-template-columns: 18ch 1fr 7ch; column-gap: 1ch; }
.tl .tl-guesses > * { margin: 0; height: var(--line-height); overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
@media screen and (max-width: 480px) { .tl .tl-guesses { grid-template-columns: 14ch 1fr 6ch; } }
.tl .tl-guesses .tl-track { align-self: center; height: calc(var(--line-height) * 0.6); background: var(--tl-faint); }
.tl .tl-guesses .tl-fill { height: 100%; background: var(--tl-grey); min-width: 2px; }
.tl .tl-guesses .tl-picked { font-weight: var(--font-weight-bold); }
.tl .tl-guesses .tl-picked .tl-fill, .tl .tl-guesses .tl-fill.tl-picked { background: var(--tl-blue); }
.tl .tl-guesses .tl-pct { text-align: right; font-variant-numeric: tabular-nums; }
.tl .tl-head { color: var(--text-color-alt); }
.tl .tl-big { font-weight: var(--font-weight-bold); }
.tl .tl-meter { height: calc(var(--line-height) * 0.6); background: var(--tl-faint); }
.tl .tl-meter > div { height: 100%; background: var(--tl-blue); }
.tl .tl-cut { font-weight: var(--font-weight-bold); color: var(--text-color); }
.tl .tl-key { display: inline-block; width: 4ch; height: calc(var(--line-height) * 0.6); vertical-align: middle;
  background: linear-gradient(to right, transparent, var(--tl-red)); border: 1px solid var(--text-color-alt); }
.tl .tl-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.tl button[aria-pressed="true"] { background: var(--text-color); color: var(--background-color); }
`;
  const style = document.createElement("style");
  style.textContent = STYLE;
  document.head.appendChild(style);

  function el(tag, attrs, parent, text) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) node.setAttribute(k, v);
    if (text !== undefined) node.textContent = text;
    if (parent) parent.appendChild(node);
    return node;
  }

  // A chance as a short percentage: 53%, 5.3%, 0.93%, 0.047%.
  function pct(p) {
    const v = p * 100;
    if (v >= 9.95) return `${Math.round(v)}%`;
    if (v < 0.001) return "<0.001%";
    return `${Number(v.toPrecision(2))}%`;
  }

  // Swap the still for the widget once its data has loaded; keep the still if anything goes wrong.
  function mount(id, file, build) {
    const figure = document.getElementById(id);
    if (!figure) return;
    fetch(new URL(file, BASE))
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then((data) => {
        const box = el("div", { class: "tl" });
        build(box, data, figure);
        const still = figure.querySelector(".demo-still");
        if (still) still.replaceWith(box);
        else figure.insertBefore(box, figure.querySelector("figcaption"));
      })
      .catch(() => {});
  }

  // A row of buttons; returns {row, add(label, fn)}.
  function buttonRow(parent) {
    const row = el("div", { class: "buttons" }, parent);
    return {
      row,
      add(label, fn) {
        const b = el("button", { type: "button" }, row, label);
        b.addEventListener("click", fn);
        return b;
      },
    };
  }

  // The first n words of text, line breaks kept, with an ellipsis if anything was cut.
  function firstWords(text, n) {
    const re = /\S+/g;
    let m, k = 0;
    while ((m = re.exec(text))) if (++k === n) break;
    return m && re.lastIndex < text.trimEnd().length ? text.slice(0, re.lastIndex) + " \u2026" : text;
  }

  // ---------------------------------------------------------------- A1: guessing the next word
  mount("demo-guess", "demo-guess.json", (box, data, figure) => {
    figure.classList.add("tl3");
    el("p", { class: "tl-title" }, box, "Watch it guess the next word");
    el("p", { class: "tl-head" }, box, "my trained model writing one story, one word at a time");
    const steps = data.steps;
    // Guesses and buttons on top, the story below: the story grows as it plays and the buttons stay put.
    const head = el("p", { class: "tl-head" }, box, "");
    const list = el("div", { class: "tl-guesses", "aria-hidden": "true" }, box);
    const ctl = buttonRow(box);
    const story = el("p", { class: "tl-story" }, box);
    const live = el("p", { class: "tl-sr", "aria-live": "polite" }, box);
    const back = ctl.add("Back", () => { stop(); show(i - 1, true); });
    const next = ctl.add("Next", () => { stop(); show(i + 1, true); });
    const play = ctl.add("Play", () => (timer ? stop() : start()));
    ctl.add("Start over", () => { stop(); show(0, true); });
    let i = 0, timer = 0;

    function start() {
      if (i >= steps.length - 1) show(0, false);
      play.textContent = "Pause";
      timer = setInterval(() => { if (i >= steps.length - 1) stop(); else show(i + 1, false); }, 700);
    }
    function stop() {
      if (!timer) return;
      clearInterval(timer); timer = 0;
      play.textContent = i >= steps.length - 1 ? "Replay" : "Play";
      announce();
    }
    function announce() {
      const s = steps[i];
      const guesses = s.top.map(([w, p]) => `${w} ${pct(p)}`).join(", ");
      live.textContent = `Word ${i + 1}. Top guesses: ${guesses}. Picked: ${s.label}, ${pct(s.p)}.`;
    }
    function row(label, p, picked) {
      el("span", picked ? { class: "tl-picked" } : {}, list, label);
      const track = el("span", { class: "tl-track" }, list);
      el("div", { class: picked ? "tl-fill tl-picked" : "tl-fill", style: `width:${(p * 100).toFixed(2)}%` }, track);
      el("span", { class: picked ? "tl-pct tl-picked" : "tl-pct" }, list, pct(p));
    }
    function show(n, speak) {
      i = Math.max(0, Math.min(steps.length - 1, n));
      const s = steps[i];
      story.replaceChildren(document.createTextNode(steps.slice(0, i).map((x) => x.w).join("")));
      const lead = s.w.match(/^\s*/)[0];
      if (s.w.includes("\n") && !s.w.trim()) {             // a line break: mark it, then break the line
        el("mark", { class: "tl-now" }, story, "\u21b5");
        story.append(s.w);
      } else {
        story.append(lead);
        el("mark", { class: "tl-now" }, story, s.w.slice(lead.length) || s.label);
      }
      head.textContent = `word ${i + 1} of ${steps.length}: its top 5 guesses, and the one the dice picked`;
      list.replaceChildren();
      const at = s.top.findIndex(([w, p]) => w === s.label && Math.abs(p - s.p) < 1e-9);
      s.top.forEach(([w, p], k) => row(w, p, k === at));
      if (at < 0) row(`picked: ${s.label}`, s.p, true);   // the dice can land outside the top 5
      else for (let k = 0; k < 3; k++) el("span", {}, list, "");   // keep six rows so the buttons don't move
      back.disabled = i === 0;
      next.disabled = i === steps.length - 1;
      if (!timer) play.textContent = i === steps.length - 1 ? "Replay" : "Play";
      if (speak) announce();
    }
    box.addEventListener("keydown", (e) => {
      if (e.target.tagName === "BUTTON" && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
        e.preventDefault(); stop(); show(i + (e.key === "ArrowRight" ? 1 : -1), true);
      }
    });
    show(0, false);
  });

  // ---------------------------------------------------------------- A2: learning to write
  mount("demo-train", "demo-train.json", (box, data, figure) => {
    figure.classList.add("tl3");
    el("p", { class: "tl-title" }, box, "Watch it learn to write");
    el("p", { class: "tl-head" }, box, "the same story start at ten points in training");
    const WORDS = 60;                    // the first 60 words of each snapshot's story keep the panel short
    const snaps = data.snapshots.map((s) => ({ ...s, text: firstWords(s.text, WORDS) }));
    const top = el("p", {}, box);
    const big = el("span", { class: "tl-big" }, top);
    const sub = el("span", { class: "tl-head" }, top);
    const meter = el("div", { class: "tl-meter", "aria-hidden": "true" }, box);
    const fill = el("div", {}, meter);
    const story = el("p", { class: "tl-story", "aria-live": "polite" }, box);
    const ctl = el("div", { class: "control" }, box);
    const id = "demo-train-step";
    el("label", { for: id }, ctl, "training step");
    const input = el("input", { type: "range", id, min: 0, max: snaps.length - 1, step: 1, value: 0 }, ctl);
    const out = el("output", { for: id }, ctl);
    const row = buttonRow(box);
    const play = row.add("Play", () => (timer ? stop() : start()));
    const lossMax = Math.max(...snaps.map((s) => s.loss));
    let timer = 0;

    // The tallest story sets the height, so the slider does not jump as the text changes.
    function reserve() {
      story.style.minHeight = "";
      let tallest = 0;
      for (const s of snaps) { story.textContent = s.text; tallest = Math.max(tallest, story.offsetHeight); }
      story.style.minHeight = `${tallest}px`;
    }
    function show(k) {
      const s = snaps[k];
      input.value = k;
      out.textContent = s.step.toLocaleString("en-US");
      big.textContent = `surprise ${s.loss.toFixed(2)}`;
      sub.textContent = `  on new stories, after ${s.step.toLocaleString("en-US")} of 8,000 steps; lower is better`;
      fill.style.width = `${(100 * s.loss / lossMax).toFixed(1)}%`;
      story.textContent = s.text;
    }
    function start() {
      if (Number(input.value) >= snaps.length - 1) show(0);
      play.textContent = "Pause";
      timer = setInterval(() => {
        const k = Number(input.value);
        if (k >= snaps.length - 1) stop(); else show(k + 1);
      }, 2200);
    }
    function stop() { clearInterval(timer); timer = 0; play.textContent = "Play"; }
    input.addEventListener("input", () => { stop(); show(Number(input.value)); });
    reserve();
    show(0);
    window.addEventListener("resize", () => { const k = Number(input.value); reserve(); show(k); });
  });

  // ---------------------------------------------------------------- A3: memorized chunks
  mount("demo-chunks", "demo-chunks.json", (box, data, figure) => {
    figure.classList.add("tl3");
    el("p", { class: "tl-title" }, box, "What memorising looks like");
    el("p", { class: "tl-head" }, box, "a story the 1,000-story model trained on, shaded by surprise");
    const toks = data.tokens;
    const CAP = 8.3;                     // random guessing: anything at or above it gets the darkest shade
    const head = el("p", {}, box);
    const big = el("span", { class: "tl-big" }, head);
    const sub = el("span", { class: "tl-head" }, head);
    const key = el("p", { class: "tl-head", "aria-hidden": "true" }, box);
    key.append("surprise: none ");
    el("span", { class: "tl-key" }, key);
    key.append(" as much as random guessing   ");
    el("span", { class: "tl-cut" }, key, "\u2503");
    key.append(" = where a chunk starts");
    const story = el("p", { class: "tl-story" }, box);
    const live = el("p", { class: "tl-sr", "aria-live": "polite" }, box);
    const ctl = buttonRow(box);
    const bTrained = ctl.add("Cut where it trained", () => show("trained", true));
    const bLater = ctl.add("Cut one word later", () => show("one_later", true));

    function show(state, speak) {
      const later = state === "one_later";
      const cuts = new Set(data.cuts[state]);
      story.replaceChildren();
      let worst = 0;
      toks.forEach((t, k) => {
        const loss = later ? t.b : t.a;
        if (loss > (later ? toks[worst].b : toks[worst].a)) worst = k;
        if (cuts.has(k)) {
          el("span", { class: "tl-cut", "aria-hidden": "true" }, story, "\u2503");
          el("span", { class: "tl-sr" }, story, " (a new chunk starts here) ");
        }
        const m = t.w.match(/^(\s*)([\s\S]*?)(\s*)$/);
        if (m[1]) story.append(m[1]);
        if (m[2]) {
          const share = Math.min(1, loss / CAP) * 85;
          el("span", { title: `${m[2]}: surprise ${loss.toFixed(2)}`,
                       style: `background: color-mix(in srgb, var(--tl-red) ${share.toFixed(0)}%, transparent)` },
             story, m[2]);
        }
        if (m[3]) story.append(m[3]);
      });
      const mean = data.story_mean[state];
      big.textContent = `average surprise ${mean < 0.1 ? mean.toFixed(3) : mean.toFixed(2)}`;
      sub.textContent = later ? "  every chunk cut one word later than in training"
                              : "  chunks cut exactly where training cut them";
      bTrained.setAttribute("aria-pressed", String(!later));
      bLater.setAttribute("aria-pressed", String(later));
      if (speak) {
        const w = toks[worst];
        live.textContent = `${later ? "Cut one word later" : "Cut where it trained"}: average surprise ${big.textContent.split(" ").pop()} ` +
          `on this story. Most surprising word: ${w.w.trim()}, surprise ${(later ? w.b : w.a).toFixed(1)}.`;
      }
    }
    show("trained", false);
  });
})();
