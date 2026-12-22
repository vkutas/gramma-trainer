# `gramma-trainer-modules` Skill

A standalone, self-contained [Agent Skill](https://agentskills.io) for creating, editing, converting, and validating YAML grammar modules for **Gramma Trainer**.

Because all schema rules, grading semantics, examples, and a Python validator (`scripts/validate_module.py`) are bundled inside this folder, the skill works in any AI agent environment — even when the `gramma-trainer` source code is not present.

## What's Included

```
gramma-trainer-modules/
├── SKILL.md                           # Core authoring workflow, schemas & gotchas
├── README.md                          # This file (installation & usage)
├── references/
│   ├── schema-and-grading.md          # Complete schema, grader normalization & UI quirks
│   └── examples.md                    # Annotated templates for all 5 task types
└── scripts/
    └── validate_module.py             # Standalone YAML validator & linter
```

---

## Installation

### Option 1: Install with `npx skills` (Recommended)

Works with Claude Code, Codex, OpenCode, Cursor, Windsurf, and other Agent Skills–compatible tools:

```bash
# From a GitHub repository
npx skills add <owner>/gramma-trainer --skill gramma-trainer-modules

# From a local clone of this repository
npx skills add /path/to/gramma-trainer --skill gramma-trainer-modules
```

To install globally for your user account instead of the current project, add `-g`:

```bash
npx skills add /path/to/gramma-trainer --skill gramma-trainer-modules -g
```

---

### Option 2: Offline Install Script (`scripts/install-skill.sh`)

No Node.js or internet connection required. From the root of the `gramma-trainer` repository, run:

```bash
# Install to one or more agents
./scripts/install-skill.sh claude
./scripts/install-skill.sh codex
./scripts/install-skill.sh opencode
./scripts/install-skill.sh cherry

# Install to multiple agents at once
./scripts/install-skill.sh claude codex opencode cherry

# Or install to all four targets
./scripts/install-skill.sh all
```

#### Default Target Directories

| Target | Default User-Global Path | Project-Local Path (`--project`) |
|---|---|---|
| `claude` | `~/.claude/skills/gramma-trainer-modules` | `./.claude/skills/gramma-trainer-modules` |
| `codex` | `${CODEX_HOME:-~/.codex}/skills/gramma-trainer-modules` | `./.codex/skills/gramma-trainer-modules` |
| `opencode` | `${XDG_CONFIG_HOME:-~/.config}/opencode/skills/gramma-trainer-modules` | `./.opencode/skills/gramma-trainer-modules` |
| `cherry` | `$CHERRY_STUDIO_SKILLS_DIR` or OS default (`~/.config/CherryStudio/Data/Skills` on Linux, `~/Library/Application Support/CherryStudio/Data/Skills` on macOS) | *(user-global only)* |

#### Script Options

- `--dir <path>` — Install into any custom skills directory.
- `--link` — Create a symlink instead of copying (handy when developing the skill; default is a standalone copy so the installed skill stays independent of the repo).
- `--project` — Install into the current working directory's project-local skills folder (`claude`, `codex`, `opencode`).
- `--uninstall` — Remove the installed skill from the specified target(s).

Examples:

```bash
# Symlink into Cherry Studio while editing the skill
./scripts/install-skill.sh --link cherry

# Install into a custom directory
./scripts/install-skill.sh --dir ~/.agents/skills

# Uninstall from Claude Code and Cherry Studio
./scripts/install-skill.sh --uninstall claude cherry
```

---

### Option 3: Manual Copy

Copy the entire `skills/gramma-trainer-modules/` directory into your agent's skills folder:

```bash
cp -r skills/gramma-trainer-modules ~/.claude/skills/
```

Cherry Studio automatically detects new folders added to its Skills directory on the next sync.

---

## Standalone Validator Usage

You (or your AI agent) can validate any module file or directory directly:

```bash
python3 scripts/validate_module.py path/to/module.yaml
python3 scripts/validate_module.py --strict path/to/modules/
python3 scripts/validate_module.py --json path/to/module.yaml
```

If `PyYAML` is not installed in your system Python, `uv` will fetch it automatically via the script's PEP 723 metadata:

```bash
uv run scripts/validate_module.py path/to/module.yaml
```

## Uninstall skill

```bash
# Uninstall to one or more agents
./scripts/install-skill.sh --uninstall claude
./scripts/install-skill.sh --uninstall codex
./scripts/install-skill.sh --uninstall opencode
./scripts/install-skill.sh --uninstall cherry

# Install to multiple agents at once
./scripts/install-skill.sh --uninstall claude codex opencode cherry

# Or install to all four targets
./scripts/install-skill.sh --uninstall all
```
