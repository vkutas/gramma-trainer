---
name: gramma-trainer-modules
description: Create, edit, convert, and validate YAML grammar training modules for the Gramma Trainer app (an offline browser-based English grammar trainer). Use this skill whenever the user wants to author new Gramma Trainer modules, add or refine grammar exercises (gap-fill, transformation, error-correction, word-order, word-formation), convert textbooks/notes/quizzes into Gramma Trainer YAML, or validate/debug existing `.yaml`/`.yml` module files—even when the Gramma Trainer source code is not present in the workspace.
---

# Gramma Trainer Module Authoring & Validation

This skill is completely self-contained. It covers the full `.yaml`/`.yml` module format, grading behavior, renderer constraints, authoring best practices, and includes a standalone validator script (`scripts/validate_module.py`) that replicates Gramma Trainer's validation rules plus extra lint checks for subtle runtime pitfalls.

## Workflow

1. **Scope the module**: Determine the grammar topic, CEFR level (`A1`–`C2` or range like `B1-B2`), target domain/context (general English, technical interviews, business, academic, etc.), task count, and whether to include all 5 task types or a subset.
2. **Write the YAML module** (one `.yaml` file = one module):
   - Start with the module header (`id`, `title`, `description`, `level`, `order`, `notes`).
   - Author clear, scannable `notes` using only supported Markdown syntax (no tables or fenced code blocks — see below).
   - Build a balanced `tasks` list that progresses from controlled practice to production, including realistic alternative answers (contractions, full forms, US spellings) and teaching-focused `explanation`s.
   - Consult `references/schema-and-grading.md` for exact field semantics and edge cases, or `references/examples.md` for annotated templates across all 5 task types.
3. **Validate before delivering**: Always run the bundled standalone validator against every created or edited `.yaml` file:
   ```bash
   python3 <skill-dir>/scripts/validate_module.py path/to/module.yaml
   ```
   (If `PyYAML` is not installed in the system Python, run `uv run <skill-dir>/scripts/validate_module.py path/to/module.yaml` — the script declares PEP 723 metadata for `pyyaml`.)
   Fix all **errors** (which block loading in Gramma Trainer) and review all **warnings** (which catch unsolvable tasks, broken UI restoration, or unsupported Markdown).

---

## Module Structure Quick Reference

```yaml
id: present-perfect-vs-past   # Optional string (kebab-case); defaults to filename without extension
title: "Present Perfect vs. Past Simple"   # Required string
description: "Short summary shown on the module card."  # Optional string
level: B1                     # Optional string (e.g. A1, B1, B1-B2, C1)
order: 1                      # Optional number; modules with order sort first ascending, then by filename
notes: |                      # Optional Markdown grammar reference (shown in Grammar Notes drawer)
  ## Topic Heading
  Use **Past Simple** for finished time periods (*yesterday, in 2020*).
tasks:                        # Required non-empty list of task objects
  - type: gap-fill
    ...
```

### Common Optional Task Fields

Every task supports:
- `instruction` (string): Overrides the default prompt for that task type.
- `explanation` (string, Markdown): Shown after checking in **both** Instant Check and the final Results Review screen. Always put the primary explanation at task level (per-gap `explanation` only appears in Instant Check, not in Results Review).
- `case_sensitive` (boolean): Default `false` for all types **except `error-correction`**, where it defaults to `true`.
- `strict_punctuation` (boolean): Default `false`. **Important**: when `false`, the grader only strips trailing periods (`.`+) at the end of an answer. Commas, `?`, `!`, and apostrophes are still checked! Curly quotes (`‘’`, `“”`) are normalized to straight quotes, and extra whitespace is collapsed.

---

## The 5 Task Types

### 1. `gap-fill`
Fill-in-the-blank text inputs or `<select>` dropdowns.
- `text` (required): Plain text with `{1}`, `{2}`, ... placeholders. (A single `___` is auto-converted to `{1}`, but only the first one — always use `{1}`, `{2}`, ...).
- **Full form** (`gaps` mapping): Keys `1`, `2`, ... matching every `{n}` in `text`. Each gap has:
  - `answer` (required, **array of strings** — never a bare string).
  - `hint` (optional string): Displayed inline after the input as `(hint)`.
  - `choices` (optional array of strings): Renders a `<select>` dropdown instead of a text box. Every valid answer must be selectable from `choices`.
  - `explanation` (optional string): Instant Check only.
- **Shorthand form** (single-gap only, no `gaps` key): `answer: [...]` + optional `hint: "..."`. Does not support `choices` or per-gap `explanation`.

### 2. `transformation`
Sentence rewrite using an optional keyword, prefix, and suffix.
- `prompt` (required string): Original sentence.
- `answer` (required **array of strings**): ONLY the middle text the user types between `prefix` and `suffix` (do NOT repeat `prefix` or `suffix` inside `answer`).
- `keyword` (optional string): Displayed as a badge (conventionally UPPERCASE, e.g. `SINCE`).
- `prefix` / `suffix` (optional strings): Rendered with automatic spacing (`prefix + " "` before input, `" " + suffix` after input). Do not add trailing space to `prefix` or leading space to `suffix`, and avoid punctuation-only suffixes like `"."`.

### 3. `error-correction`
Edit a sentence containing one or more grammatical mistakes (textarea pre-filled with `text`).
- `text` (required string): Sentence with mistake(s).
- `answer` (required **array of strings**): Full corrected sentence(s). `answer[0]` is used as the target for the word-level LCS diff shown on incorrect answers.
- Defaults to `case_sensitive: true` — ensure capitalization in `answer` is accurate.

### 4. `word-order`
Click or drag tiles from a shuffled bank to assemble a sentence.
- `answer` (required **array of strings**): Full target sentence(s), including trailing `punctuation` if set.
- `chunks` (optional array of strings): Tiles to assemble. If omitted, `answer[0]` is split on whitespace.
- `distractors` (optional array of strings): Extra decoy tiles mixed into the bank.
- `punctuation` (optional string): Fixed trailing punctuation tile (e.g. `"."`, `"?"`, `"!"`) appended directly to the placed tiles with no space (`words.join(" ") + punctuation`).
- **Prefer single-word chunks**: Gramma Trainer's `setAnswer` (used for draft restore and showing the correct answer on failure) splits `answer[0]` on whitespace and matches single words against tiles, so multi-word chunks break draft restoration and answer reveal.

### 5. `word-formation`
Derive a word from a base root word.
- `text` (required string): Must contain `{1}`, `{2}`, ... placeholders (does NOT support `___`).
- `gaps` (required mapping — no shorthand form): Each gap has:
  - `base` (required string): Root word displayed in a badge next to the input (conventionally UPPERCASE, e.g. `DECIDE`).
  - `answer` (required **array of strings**): Accepted derived word(s).
  - `explanation` (optional string): Instant Check only.

---

## Critical Gotchas (Why Tasks Fail Silently)

1. **`answer` must ALWAYS be a YAML list**: `answer: [went]` or `answer: ["went"]`, never `answer: went`. The validator rejects bare strings.
2. **Quote contractions in YAML**: Strings starting with an apostrophe (`'ve`, `'s`, `'d`, `'ll`, `'re`) must be double-quoted (`"'ve"`, `"'s"`) or YAML parsing fails. Quote strings containing `: ` or starting with `{` / `[`.
3. **Plain text vs. Markdown**: Only `notes`, `explanation`, and `gaps.<id>.explanation` are rendered as Markdown. `text`, `prompt`, `instruction`, `prefix`, `suffix`, `hint`, `base`, and `chunks` are plain text (HTML-escaped) — do NOT put `**bold**` or `` `code` `` in `text` or `prompt`.
4. **Built-in Markdown limits**: Gramma Trainer uses a minimal offline Markdown parser. It supports `#`–`######` headings, `> ` blockquotes, `---` horizontal rules, `-`/`*`/`+` and `1.` flat lists, `**bold**`, `*italic*`, `` `inline code` ``, and links. It does **NOT** render Markdown tables (`| a | b |`), fenced code blocks (```` ``` ````), or nested lists — avoid them in `notes` and `explanation`.
5. **Accept natural variants**: Include both contractions and full forms (`"haven't seen"`, `"have not seen"`), common spelling variants (`"analyzing"`, `"analysing"`), and legitimate synonyms when the prompt allows them. Otherwise learners lose points on correct English.

---

## Bundled Resources

- **`references/schema-and-grading.md`**: Complete field specifications, exact normalization/grading algorithms, UI rendering quirks, and Markdown parser rules. Read when handling edge cases or debugging a tricky module.
- **`references/examples.md`**: Annotated examples covering all 5 task types, multi-gap dropdowns, contractions, and domain-specific modules. Read when starting a new module from scratch.
- **`scripts/validate_module.py`**: Standalone CLI validator (`python3 scripts/validate_module.py <file-or-dir> [...]`, supports `--strict` to treat warnings as errors and `--json` for machine-readable output).
