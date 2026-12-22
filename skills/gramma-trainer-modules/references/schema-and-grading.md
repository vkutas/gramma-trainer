# Gramma Trainer Schema, Validator, Grader & Renderer Reference

This document captures the exact runtime behavior of Gramma Trainer so modules can be authored and debugged accurately without access to the application source code.

## Table of Contents

1. [Module Loading & Sorting](#1-module-loading--sorting)
2. [Module Header Schema](#2-module-header-schema)
3. [Task Schemas & Normalization](#3-task-schemas--normalization)
4. [Grading & Text Normalization](#4-grading--text-normalization)
5. [UI Rendering Quirks](#5-ui-rendering-quirks)
6. [Built-in Markdown Renderer Limits](#6-built-in-markdown-renderer-limits)

---

## 1. Module Loading & Sorting

- Only files matching `.yaml` or `.yml` (case-insensitive) are loaded.
- One file = one module. Multiple files in a folder (and subfolders) can be loaded together.
- Root YAML document must be a mapping (object). Empty files, comment-only files, arrays, or scalars fail with a parse error.
- **Sorting order** on the dashboard:
  1. Modules with a numeric `order` come first, sorted ascending (`a.order - b.order`).
  2. Ties (or modules without `order`) are sorted by filename using natural numeric collation (`01-...` before `02-...` before `10-...`).
- `id` is used as the `localStorage` key for auto-saved drafts and completion history. Make `id` unique across modules in the same folder.

---

## 2. Module Header Schema

| Field | Type | Required | Notes |
|---|---|---|---|
| `title` | `string` | **Yes** | Non-empty string. Displayed on the dashboard card and runner header badge. |
| `tasks` | `array` | **Yes** | Non-empty list of task objects. |
| `id` | `string` | No | Defaults to filename without `.yaml`/`.yml`. Use lowercase kebab-case. |
| `description` | `string` | No | Short summary shown on the dashboard card. |
| `level` | `string` | No | CEFR tag (e.g. `"A2"`, `"B1"`, `"B1-B2"`, `"C1"`). Must be a string. |
| `order` | `number` | No | Numeric sort priority (integer or float). Must be a number, not a quoted string. |
| `notes` | `string` | No | Markdown reference displayed in the Grammar Notes drawer. |

---

## 3. Task Schemas & Normalization

### Common Fields (All Task Types)

| Field | Type | Default | Notes |
|---|---|---|---|
| `type` | `string` | *(required)* | One of: `gap-fill`, `transformation`, `error-correction`, `word-order`, `word-formation`. |
| `instruction` | `string` | Type-specific default | Plain text (HTML-escaped). |
| `explanation` | `string` | `null` | Markdown. Shown in both Instant Check and Results Review. |
| `case_sensitive` | `boolean` | `false` (`true` for `error-correction`) | Passed to the grader's `normalizeText`. |
| `strict_punctuation` | `boolean` | `false` | Passed to the grader's `normalizeText`. |

Default instructions by type:
- `gap-fill`: `"Fill in the blanks."`
- `transformation`: `"Complete the second sentence so that it means the same as the first, using the word given."`
- `error-correction`: `"Find and fix the grammatical mistake(s)."`
- `word-order`: `"Arrange the words to make a correct sentence."`
- `word-formation`: `"Use the word given in capitals to form a word that fits the gap."`

### `gap-fill`

- `text` (`string`, required): Must contain at least one `{1}`, `{2}`, ... placeholder, or `___`.
  - If no `{n}` placeholders exist and `___` is present (with word boundaries), **only the first** `___` is replaced with `{1}`. Always use explicit `{1}`, `{2}`, ... placeholders.
  - Gap order is determined by first appearance of each `{n}` in `text` (deduplicated).
- **Full form** (`gaps` object):
  - Must define an entry for every `{n}` placeholder found in `text`.
  - `gaps.<id>.answer` (`array` of strings, required, non-empty).
  - `gaps.<id>.hint` (`string`, optional): Displayed inline after the control as `(hint)`.
  - `gaps.<id>.choices` (`array` of strings, optional): Renders a `<select>` dropdown with a leading `---` blank option. Every accepted answer should correspond to a choice (under grading normalization), and at least one choice must match an accepted answer.
  - `gaps.<id>.explanation` (`string`, optional): Markdown, displayed **only** in Instant Check as `**Gap {<id>}**: <explanation>`. Not displayed on the final Results Review screen.
- **Shorthand form** (when `gaps` is omitted):
  - `answer` (`array` of strings, required, non-empty).
  - `hint` (`string`, optional).
  - Automatically expanded into `gaps` for every placeholder in `text`. Cannot specify `choices` or per-gap `explanation`.

### `transformation`

- `prompt` (`string`, required): The original sentence shown above the answer line.
- `answer` (`array` of strings, required, non-empty): Accepted values for the single text input between `prefix` and `suffix`.
- `keyword` (`string`, optional): Displayed as a badge above the prompt.
- `prefix` (`string`, optional): Displayed before the input as `prefix + " "`.
- `suffix` (`string`, optional): Displayed after the input as `" " + suffix`.

### `error-correction`

- `text` (`string`, required): Original sentence with error(s). Shown above the textarea AND pre-filled as the initial textarea value (with a Reset button to restore it).
- `answer` (`array` of strings, required, non-empty): Complete corrected sentence(s).
- `case_sensitive` defaults to `true`.
- When graded incorrect, an LCS word-level diff is computed between `task.text` and `task.answer[0]` and rendered below the textarea. Put the cleanest canonical correction first in `answer`.

### `word-order`

- `answer` (`array` of strings, required, non-empty): Complete target sentence(s), including `punctuation` if specified.
- `chunks` (`array` of strings, optional): Word tiles placed in the bank (shuffled at render time). If omitted or empty, auto-generated by `answer[0].split(/\s+/)` — note that auto-splitting leaves trailing punctuation attached to the last word unless you specify `chunks` and `punctuation` separately.
- `distractors` (`array` of strings, optional): Extra decoy tiles mixed into the bank.
- `punctuation` (`string`, optional): Fixed non-draggable tile placed at the end of the answer area.

### `word-formation`

- `text` (`string`, required): Must contain `{1}`, `{2}`, ... placeholders (`___` is NOT supported).
- `gaps` (`object`, required — shorthand `answer` is NOT supported): Must define an entry for every `{n}` in `text`:
  - `gaps.<id>.base` (`string`, required): Root word rendered in a badge next to the input.
  - `gaps.<id>.answer` (`array` of strings, required, non-empty): Accepted derived word(s).
  - `gaps.<id>.explanation` (`string`, optional): Instant Check only.

---

## 4. Grading & Text Normalization

Every answer comparison runs `normalizeText(text, options)` on both the user's input and each entry in `answer`:

1. `trim()` leading and trailing whitespace.
2. Collapse internal whitespace runs (`\s+`) to a single space `" "`.
3. Normalize curly single quotes (`‘`, `’`) to ASCII `'`.
4. Normalize curly double quotes (`“`, `”`) to ASCII `"`.
5. If `!options.case_sensitive`: convert to lowercase.
6. If `!options.strict_punctuation`: strip trailing periods (`/[.]+$/g`) and `trim()`.

**Implications for module authors:**
- Empty or whitespace-only user answers always grade as `false`.
- Trailing `?` and `!` are **not** stripped when `strict_punctuation: false`! For questions or exclamations (especially in `word-order` with `punctuation: "?"` or `error-correction`), ensure `answer` includes the `?` or `!`.
- Internal punctuation (commas, hyphens, apostrophes) is **never** stripped. If a comma is optional in natural English, include both versions in `answer`.
- Scoring: Each gap in `gap-fill` and `word-formation` is worth 1 point; each `transformation`, `error-correction`, and `word-order` task is worth 1 point.

---

## 5. UI Rendering Quirks

- **Plain text fields**: `text`, `prompt`, `instruction`, `prefix`, `suffix`, `keyword`, `hint`, `base`, `chunks`, and `distractors` are HTML-escaped and NOT passed through Markdown. Never write `**bold**`, `*italic*`, or `` `code` `` in those fields.
- **`transformation` spacing**: `prefix` renders as `prefix + " "` and `suffix` renders as `" " + suffix`. Do not pad them with spaces, and do not set `suffix: "."` (it would visually render a space before the period).
- **`word-order` sentence assembly**: `buildSentence` computes `placedTiles.join(" ") + punctuation`. There is no space between the last tile and `punctuation`.
- **`word-order` draft restore & answer reveal (`setAnswer`)**: Splits the saved answer (or `answer[0]` on failure) by `/\s+/` into single words and matches each word case-insensitively against individual tiles (`tile.textContent.toLowerCase() === word.toLowerCase()`). Multi-word chunks (e.g. `"New York"` or `"to Japan"`) will NOT match single-word tokens during draft restoration or incorrect-answer reveal. **Always prefer single-word chunks** when possible.
- **`gap-fill` & `word-formation` focus**: Focuses `[data-gap-id="1"]` on render. Always number gaps sequentially starting from `{1}`.
- **Per-gap vs. task explanation**: `runner.js` renders both `task.explanation` and `gaps.<id>.explanation` during Instant Check, whereas `results.js` only renders `task.explanation`. Always put the main teaching explanation in `task.explanation`.

---

## 6. Built-in Markdown Renderer Limits

Used ONLY for `module.notes`, `task.explanation`, and `gaps.<id>.explanation`.

**Supported:**
- Headings: `# H1` through `###### H6` (requires a space after `#`).
- Blockquotes: `> quoted text` (single line per `> `).
- Horizontal rule: `---` on its own line.
- Unordered lists: `- item`, `* item`, `+ item` (flat only).
- Ordered lists: `1. item`, `2. item` (note: rendered as `<ul>`/`<ol>` flat lists).
- Inline formatting: `**bold**`, `__bold__`, `*italic*`, `_italic_`, `` `inline code` ``, `[label](url)`, `![alt](url)`.

**Unsupported (avoid):**
- Markdown tables (`| col | col |`) — rendered as raw `<p>` lines with pipe characters.
- Fenced code blocks (```` ``` ````) — backticks render literally or trigger broken inline code spans.
- Nested lists — indentation is trimmed per line, flattening sub-bullets into the parent list.
- Task list checkboxes (`- [ ]`).
