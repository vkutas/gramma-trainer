# Gramma Trainer

A **100% offline, zero-build vanilla HTML/CSS/JS** application for training English grammar. Open `index.html` in any browser — no server, no build step, no internet required.

## Quick Start

1. Open `index.html` in your browser
2. Click **"Pick Modules Folder"** and select the `examples/` directory (or drag-and-drop it onto the page)
3. Click any module card to start training
4. Answer tasks, get instant feedback, review your results

## Features

- **5 interactive task types**: Gap Fill (text inputs & dropdowns), Transformation (guided rewrite), Error Correction (with word diff), Word Order (clickable/draggable tiles), Word Formation (base word → derived form)
- **Light & Dark themes** with system preference auto-detection
- **Instant Check** mode for real-time feedback per task
- **Grammar Notes** drawer with formatted Markdown reference for each module
- **Auto-save drafts** — close or refresh, and resume exactly where you left off
- **Results & Review** with score breakdown, filterable task list, and LCS word diffs
- **Keyboard shortcuts**: `←`/`→` navigate tasks, `Esc` closes panels
- **100% offline** — no CDN, no build tools, zero external requests

## Creating Your Own Modules

Modules are `.yaml` or `.yml` files. One file = one module. Place them in a folder and load the folder into Gramma Trainer.

### Module Header

```yaml
id: my-module          # Optional — defaults to filename
title: My Module       # Required
description: ...       # Optional
level: B1              # Optional (A1–C2, etc.)
order: 1               # Optional sort priority
notes: |               # Optional — Markdown grammar reference
  Use **Past Simple** for finished time periods.
```

### Task Types

All task types support these optional fields: `instruction`, `explanation`, `case_sensitive` (default `false`, `true` for error-correction), `strict_punctuation` (default `false`).

#### Gap Fill

```yaml
tasks:
  - type: gap-fill
    text: "She {1} lived in London since 2019."
    answer: [has, "'s"]
    hint: auxiliary verb
    explanation: "Use **has** + past participle with *since*."
```

Multi-gap form with dropdowns:

```yaml
  - type: gap-fill
    text: "Yesterday I {1} to the station, {2} the train {3} already left."
    gaps:
      1:
        answer: [went]
        hint: go
      2:
        answer: [but, although, though]
        choices: [but, because, so, unless]
      3:
        answer: [had]
```

#### Transformation

```yaml
  - type: transformation
    prompt: "I last saw Tom in May."
    keyword: SINCE
    prefix: "I"
    suffix: "May."
    answer:
      - "haven't seen Tom since"
      - "have not seen Tom since"
```

#### Error Correction

```yaml
  - type: error-correction
    text: "Did you went to the cinema last night?"
    answer:
      - "Did you go to the cinema last night?"
```

#### Word Order

```yaml
  - type: word-order
    chunks: ["have", "you", "ever", "been", "to Japan"]
    distractors: ["did"]
    punctuation: "?"
    answer:
      - "Have you ever been to Japan?"
```

#### Word Formation

```yaml
  - type: word-formation
    text: "Making the right {1} was impressive."
    gaps:
      1:
        base: DECIDE
        answer: [decision]
```

## AI Agent Skill

This repository includes a self-contained Agent Skill (`skills/gramma-trainer-modules/`) that teaches AI coding agents how to author and validate Gramma Trainer YAML modules even when this repository is not present.

Install with `npx skills`:

```bash
npx skills add /path/to/gramma-trainer --skill gramma-trainer-modules
```

Or install offline with the bundled script (supports `claude`, `codex`, `opencode`, `cherry`, `all`, or `--dir <path>`):

```bash
./scripts/install-skill.sh claude codex opencode cherry
```

See [`skills/gramma-trainer-modules/README.md`](skills/gramma-trainer-modules/README.md) for full installation options and standalone validator usage.

## File Layout

```
gramma-trainer/
├── index.html
├── css/
│   ├── variables.css       # Theme tokens & typography
│   ├── layout.css          # App shell, cards, drawers, modals
│   └── tasks.css           # Task renderers & review styles
├── vendor/
│   └── js-yaml.min.js      # Bundled offline YAML parser
├── js/
│   ├── state.js            # localStorage persistence
│   ├── markdown.js         # Offline Markdown renderer
│   ├── validator.js        # YAML parsing & schema validation
│   ├── loader.js           # Folder picker & drag-and-drop
│   ├── grader.js           # Scoring & word-level LCS diff
│   ├── tasks/              # 5 interactive task components
│   │   ├── gap-fill.js
│   │   ├── word-formation.js
│   │   ├── transformation.js
│   │   ├── error-correction.js
│   │   └── word-order.js
│   ├── views/              # Dashboard, runner, results views
│   │   ├── dashboard.js
│   │   ├── runner.js
│   │   └── results.js
│   └── app.js              # Main controller & routing
├── skills/
│   └── gramma-trainer-modules/  # Standalone AI Agent Skill + YAML validator
├── scripts/
│   └── install-skill.sh    # Offline installer for Claude Code, Codex, OpenCode & Cherry Studio
└── examples/               # Sample grammar modules
```

## Browser Support

Works on all modern browsers (Chrome, Firefox, Safari, Edge) via `file://` or any static HTTP server. Requires `webkitGetAsEntry` for drag-and-drop folder support and `webkitdirectory` for the folder picker.
