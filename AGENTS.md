# AGENTS.md

Guidance for AI coding agents working in the `gramma-trainer` repository.

## Project Overview

**Gramma Trainer** is a 100% offline, zero-build browser application for practicing English grammar using `.yaml`/`.yml` exercise modules.

Core constraints — preserve these in all changes:

- **Zero build step & 100% offline**: Must run directly by opening `index.html` via `file://` or any static HTTP server. No bundlers, no transpilers, no CDN links, and no external network requests.
- **No ES modules (`import`/`export`)**: Scripts are loaded via `<script defer>` in `index.html` so the app works over `file://` without CORS restrictions.
- **Vanilla HTML/CSS/JS**: Only bundled third-party library is `vendor/js-yaml.min.js`.

---

## Architecture & Load Order

All JS files use strict IIFEs attaching to the `window.GrammaTrainer` namespace. Script order in `index.html` defines dependencies:

1. `vendor/js-yaml.min.js` — Offline YAML parser (`jsyaml`).
2. `js/state.js` — `GrammaTrainer.State`: `localStorage` persistence under key `"grammatrainer"` (theme, loaded modules, drafts, completion history).
3. `js/markdown.js` — `GrammaTrainer.Markdown`: Minimal offline Markdown-to-HTML renderer used for `notes` and `explanation` fields.
4. `js/validator.js` — `GrammaTrainer.Validator`: Parses YAML and normalizes/validates module headers and all 5 task types (`VALID_TYPES`).
5. `js/loader.js` — `GrammaTrainer.Loader`: Folder picker (`webkitdirectory`) and drag-and-drop (`webkitGetAsEntry`), natural sorting by `order` then filename.
6. `js/grader.js` — `GrammaTrainer.Grader`: Text normalization (`normalize`), answer checking (`checkGap`), LCS word diff (`wordDiff`), and task/module scoring.
7. `js/tasks/*.js` — `GrammaTrainer.Tasks.*`: Interactive components for the 5 task types (`gap-fill.js`, `word-formation.js`, `transformation.js`, `error-correction.js`, `word-order.js`).
8. `js/views/*.js` — `GrammaTrainer.Dashboard`, `GrammaTrainer.Runner`, `GrammaTrainer.Results`.
9. `js/app.js` — `GrammaTrainer.App`: Bootstraps views, header/modal wiring, view switching, and keyboard shortcuts on `DOMContentLoaded`.

Styling is split across:

- `css/variables.css` — Theme tokens (`[data-theme="light"]` / `[data-theme="dark"]`), spacing, and typography.
- `css/layout.css` — App shell, dashboard cards, toolbars, notes drawer, modals.
- `css/tasks.css` — Task inputs, tiles, word diffs, and results review styles.

---

## Coding Conventions

- **JavaScript style**: Match the existing ES5-style IIFE pattern (`(function () { "use strict"; ... })();`, `var` declarations, no arrow functions/optional chaining required). Always escape untrusted/module text before injecting into `innerHTML` (or prefer `textContent`).
- **CSS style**: Use BEM naming (`block__element--modifier`) and design tokens from `css/variables.css` so both light and dark themes stay consistent.
- **Task renderer contract**: Every component in `js/tasks/*.js` must implement:
  - `render(container, task, options)`
  - `getAnswer(container)` / `setAnswer(container, answer)`
  - `showResult(container, gradingResult)`
  - `lock(container)` / `unlock(container)`
  - `focus(container)` / `resetHighlighting(container)` / `destroy(container)`
  - Register new task types in `js/validator.js` (`VALID_TYPES`, defaults, normalizer), `js/grader.js`, `js/views/runner.js` (`taskRenderers`), `js/views/results.js`, and `index.html`.
- **Runner state & answers**: `Runner` saves/restores answers via the task body element (`container._bodyEl` with `.task-body` fallback) under keys `"task_" + idx`. Instant Check toggle is locked once the user advances past the first task.

---

## Keeping the Bundled Agent Skill in Sync

This repo ships a standalone Agent Skill under `skills/gramma-trainer-modules/` (installed via `npx skills add` or `scripts/install-skill.sh`).

Whenever you change any of the following in the app:

- Module header fields or task schemas (`js/validator.js`)
- Text normalization or scoring rules (`js/grader.js`)
- Supported Markdown syntax (`js/markdown.js`)
- Task rendering quirks (`js/tasks/*.js`, `js/views/runner.js`, `js/views/results.js`)

Update the corresponding files in `skills/gramma-trainer-modules/`:

- `SKILL.md`
- `references/schema-and-grading.md`
- `references/examples.md`
- `scripts/validate_module.py`

---

## Verification

- **Validate YAML modules** (examples and custom modules):
  ```bash
  python3 skills/gramma-trainer-modules/scripts/validate_module.py examples/ modules/
  ```
- **Verify installer script**:
  ```bash
  bash -n scripts/install-skill.sh
  ```
- **Manual app testing**: Open `index.html` directly in a browser (or serve via `python3 -m http.server`) and load `examples/` to test dashboard loading, Instant Check, draft auto-save/resume, results review, and light/dark themes.
