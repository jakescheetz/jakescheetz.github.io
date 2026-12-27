# personal-site

Personal site and research blog, styled with [The Monospace Web](https://github.com/owickstrom/the-monospace-web).
Markdown is rendered by [pandoc](https://pandoc.org/) through `build.py` (Python standard library only) and deployed to GitHub Pages by `.github/workflows/deploy.yml` on every push to `main`.

## Requirements

- Python 3.9+
- pandoc 3.x (`brew install pandoc`); CI pins 3.13

## Writing a post

```sh
./build.py new "On the geometry of attention"   # creates content/posts/on-the-geometry-of-attention/index.md as a draft
./build.py serve                                # http://127.0.0.1:8000, drafts included, rebuilds on save
```

Put figures and a `references.bib` next to the post's `index.md` and reference them relatively.
Give each post `tags: [...]`: one or more topic tags, then one post type.
Topic tags and their accent colors are the `tag-colors` map in `site.yaml`, and post types (experiment, build log, explainer, guide) are the `tag-neutral` list, shown in muted ink.
The build fails on a tag that is in neither, so add a new one to `site.yaml` first.
Tags show under the subtitle on the home page and in the post's header.
An SVG figure can carry its own dark palette (a `prefers-color-scheme` media query inside the file); `filters/lazy-svg.lua` gives every Markdown image ending in `.svg` `loading="lazy"`, on every page, because Safari draws an SVG that loads before the stylesheets in its light palette even on a dark page.
An image that sets `loading` itself keeps it, and images written as raw HTML are not touched.
Citations (`@key`, `[@key, sec. 2]`) link straight to the paper's `url` (or `doi`) from the `.bib` entry.
To color an ASCII chart, write it as a raw `<pre>` and wrap series markers in `<span class="chart-proxy">` / `<span class="chart-true">` (see the reward-model post).
An ASCII diagram inside a `<figure>` shrinks to fit a narrow screen (`assets/site.js`), down to an 8px font; keep diagrams to about 65 columns so they stay readable on a phone.
Display equations wider than a phone (about 300px) scroll sideways, so split long ones over lines with `\begin{aligned} … \end{aligned}`.
`content/posts/writing-guide/` is a draft that demonstrates every supported element (math, citations, footnotes, code, diagrams) and documents the front matter fields.

To publish: delete the `draft: true` line, commit, push to `main`.
Drafts, including the files in their directories, are left out of production builds.
Every build also writes an RSS 2.0 feed to `/feed.xml` with the full text of each published post (never drafts, even under `serve`), using `site-url` from `site.yaml` for absolute links.
In the feed copy, scripts are dropped, relative links point at the live site, the reference list is shown whole, and each interactive figure becomes a line linking to it on the site.

## ML basics

`content/ml-basics/` is the "ML basics" course at `/ml-basics/`.
`content/ml-basics/index.md` is its intro page and declares the `sections` (name and color); the build appends the grouped unit list and a review quiz.
Each unit is `content/ml-basics/NN-slug/index.md` with `unit: N` (order, unique), `section:` (one of the declared names; a section's units must be consecutive), `minutes: M` (shown on the unit's page), `tags: [...]` (one or two concepts, shown in the course list in the section's color), optionally `scripts: [widgets.js]` for its interactive figures, and a `quiz:` bank.
Units get previous/next links.

A quiz bank is a list of questions, each with `kind` (`term` or `apply`), `q`, `answer`, a list of `wrong` options and a `why`; use single-quoted YAML strings and `$…$` for math.
Each unit page shows five random questions from its bank (mixing both kinds, options shuffled), one at a time with the answer and its `why` after each, then a score; the review quiz on the course page draws ten from all the units.
The build fails with a message if a question is missing a field.

Put the term-by-term reading of a display equation in a `::: formula` fenced div right after it; it renders as a smaller, muted aside, so the main text has to make sense without it.
Units are written at an eighth-grade to high-school reading level and share one shape:

- a `::: why` box ("Why this matters") in place of an intro;
- the concept sections, each ending in a `::: eli5` note ("ELI5"): two to four short sentences that say what the idea is and what it does, using the section's own example where possible, rather than an analogy;
- `## Worked example`, followed by a `::: real-world` box ("Where you'll see it");
- `## Recap`: the short version in a few sentences, then a `::: terms` div holding a definition list of the key terms;
- `## Keep going`, with `### Where this shows up later` and `### Go deeper`. `filters/unit-tail.lua` moves this section below the quiz, so it has to come last.

Other units link to section anchors, so don't rename a `##` heading without updating those links.

A step-through animation is an empty `<figure class="widget demo" id="demo-name"></figure>` filled by `Learn.demo(figure, { height, label, steps, draw })` in the unit's `widgets.js`.
Each step has a caption and the state values that change; the player eases numbers between steps and adds Back, Next and Play buttons.
`draw(ctx, s, c, d)` paints one frame on a 640-wide canvas with the theme colors `c` and the helpers `d` (see `assets/learn.js`).

Widgets are plain JavaScript on top of the `window.Learn` helpers in `assets/learn.js` (SVG stage, sliders, buttons, readout, animation loop that respects reduced motion); styles and color classes are in `assets/learn.css`.
`content/ml-basics/01-vectors/` is the reference unit.

What the figures have in common:

- The picture shows what the words say. If a caption says something moves, splits or adds up, the reader can see it happen.
- Each step changes one thing, and marks it with an accent color or an outline. A `c.soft` fill doesn't show on the dark theme.
- A unit uses one color per thing across its demos, widgets, readouts and text. `d.parts(...)` draws an equation in those colors.
- Labels sit on the thing they name. SVG text that crosses lines takes `class="halo"`.
- Numbers come from the unit's worked example, and a widget opens in the state the text describes.
- Readouts stay near four lines of 40 characters, with `<b>` on the number that matters.
- Check a new figure at 375px wide and in both themes.

`./build.py build --out DIR` and `./build.py serve --port N --out DIR` build somewhere other than `_site/`, so several previews can run at once.

## Layout

| Path                  | Purpose                                                        |
| --------------------- | -------------------------------------------------------------- |
| `content/index.md`    | Home page: bio and header facts; post index and course summary are appended |
| `content/posts/*/`    | One directory per post                                         |
| `content/ml-basics/`  | ML basics course: intro page plus one directory per unit       |
| `site.yaml`           | Site-wide metadata (author, site title, language), site URL and feed description, post tag colors |
| `templates/page.html` | Pandoc HTML template for every page; holds the pixel-cloud avatar |
| `filters/`            | `cite-links.lua` points citations at the paper; `math.lua` keeps punctuation with inline math and lets wide equations scroll; `lazy-svg.lua` lazy-loads SVG images |
| `assets/`             | Upstream theme (`reset.css`, `index.css`, `index.js`), `site.*` and `learn.*` additions, favicons |

`./build.py` writes the production site to `_site/`.

## License

The theme files `assets/reset.css`, `assets/index.css`, and `assets/index.js` are © Oskar Wickström, MIT licensed; see `assets/LICENSE-monospace-web.md`.
