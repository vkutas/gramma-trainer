#!/usr/bin/env bash
set -euo pipefail

SKILL_NAME="gramma-trainer-modules"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
SKILL_SRC="$REPO_ROOT/skills/$SKILL_NAME"

MODE="copy"
SCOPE="user"
ACTION="install"
CUSTOM_DIR=""
TARGETS=()

usage() {
  cat <<EOF
Install or uninstall the '$SKILL_NAME' Agent Skill.

Usage:
  $(basename "$0") [options] <target>...
  $(basename "$0") [options] --dir <skills-dir>

Targets:
  claude      Claude Code (~/.claude/skills or ./.claude/skills with --project)
  codex       OpenAI Codex (\${CODEX_HOME:-~/.codex}/skills or ./.codex/skills with --project)
  opencode    OpenCode (\${XDG_CONFIG_HOME:-~/.config}/opencode/skills or ./.opencode/skills with --project)
  cherry      Cherry Studio (\$CHERRY_STUDIO_SKILLS_DIR or OS default Data/Skills)
  all         All of the above targets

Options:
  --dir <path>   Install into a custom skills directory
  --link         Symlink instead of copying (default: standalone copy)
  --project      Use project-local skills folder in current directory (claude, codex, opencode)
  --uninstall    Remove the skill from the specified target(s)
  -h, --help     Show this help message

Examples:
  $(basename "$0") claude cherry
  $(basename "$0") --link cherry
  $(basename "$0") --project claude
  $(basename "$0") --dir ~/.agents/skills
  $(basename "$0") --uninstall all
EOF
}

resolve_cherry_dir() {
  if [[ -n "${CHERRY_STUDIO_SKILLS_DIR:-}" ]]; then
    echo "$CHERRY_STUDIO_SKILLS_DIR"
    return
  fi

  case "$(uname -s)" in
    Darwin)
      echo "$HOME/Library/Application Support/CherryStudio/Data/Skills"
      ;;
    MINGW*|MSYS*|CYGWIN*)
      if [[ -n "${APPDATA:-}" ]]; then
        echo "$APPDATA/CherryStudio/Data/Skills"
      else
        echo "$HOME/AppData/Roaming/CherryStudio/Data/Skills"
      fi
      ;;
    *)
      echo "${XDG_CONFIG_HOME:-$HOME/.config}/CherryStudio/Data/Skills"
      ;;
  esac
}

resolve_target_dir() {
  local target="$1"
  case "$target" in
    claude)
      if [[ "$SCOPE" == "project" ]]; then
        echo "$PWD/.claude/skills"
      else
        echo "$HOME/.claude/skills"
      fi
      ;;
    codex)
      if [[ "$SCOPE" == "project" ]]; then
        echo "$PWD/.codex/skills"
      else
        echo "${CODEX_HOME:-$HOME/.codex}/skills"
      fi
      ;;
    opencode)
      if [[ "$SCOPE" == "project" ]]; then
        echo "$PWD/.opencode/skills"
      else
        echo "${XDG_CONFIG_HOME:-$HOME/.config}/opencode/skills"
      fi
      ;;
    cherry)
      if [[ "$SCOPE" == "project" ]]; then
        echo "Warning: Cherry Studio uses a global skills directory; ignoring --project for 'cherry'." >&2
      fi
      resolve_cherry_dir
      ;;
    *)
      echo "Error: unknown target '$target'. Valid targets: claude, codex, opencode, cherry, all." >&2
      exit 1
      ;;
  esac
}

install_to() {
  local base_dir="$1"
  local dest="$base_dir/$SKILL_NAME"

  if [[ "$ACTION" == "uninstall" ]]; then
    if [[ -L "$dest" || -e "$dest" ]]; then
      rm -rf "$dest"
      echo "Removed: $dest"
    else
      echo "Not installed (skipping): $dest"
    fi
    return
  fi

  if [[ ! -d "$SKILL_SRC" ]]; then
    echo "Error: skill source directory not found: $SKILL_SRC" >&2
    exit 1
  fi

  mkdir -p "$base_dir"

  if [[ -L "$dest" || -e "$dest" ]]; then
    rm -rf "$dest"
  fi

  if [[ "$MODE" == "link" ]]; then
    ln -s "$SKILL_SRC" "$dest"
    echo "Linked:    $dest -> $SKILL_SRC"
  else
    cp -R "$SKILL_SRC" "$dest"
    chmod +x "$dest/scripts/validate_module.py" 2>/dev/null || true
    echo "Installed: $dest"
  fi
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dir)
      [[ $# -ge 2 ]] || { echo "Error: --dir requires a path." >&2; exit 1; }
      CUSTOM_DIR="$2"
      shift 2
      ;;
    --link)
      MODE="link"
      shift
      ;;
    --project)
      SCOPE="project"
      shift
      ;;
    --uninstall)
      ACTION="uninstall"
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    -*)
      echo "Error: unknown option '$1'." >&2
      usage >&2
      exit 1
      ;;
    *)
      TARGETS+=("$1")
      shift
      ;;
  esac
done

if [[ -z "$CUSTOM_DIR" && ${#TARGETS[@]} -eq 0 ]]; then
  usage >&2
  exit 1
fi

if [[ -n "$CUSTOM_DIR" ]]; then
  install_to "$CUSTOM_DIR"
fi

for t in "${TARGETS[@]}"; do
  if [[ "$t" == "all" ]]; then
    for each in claude codex opencode cherry; do
      install_to "$(resolve_target_dir "$each")"
    done
  else
    install_to "$(resolve_target_dir "$t")"
  fi
done
