#!/usr/bin/env python3
# /// script
# requires-python = ">=3.9"
# dependencies = ["pyyaml"]
# ///
"""
Standalone validator and linter for Gramma Trainer YAML modules.

Replicates Gramma Trainer's js/validator.js rules and adds extra lint warnings
for runtime, grading, and Markdown rendering pitfalls.

Usage:
  python3 validate_module.py path/to/module.yaml [more.yaml or dir ...]
  python3 validate_module.py --strict path/to/modules/
  python3 validate_module.py --json path/to/module.yaml
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter
from pathlib import Path
from typing import Any

try:
    import yaml
except ImportError:
    print(
        "Error: PyYAML is required. Install with `pip install pyyaml` or run via `uv run validate_module.py ...`.",
        file=sys.stderr,
    )
    sys.exit(2)

VALID_TYPES = (
    "gap-fill",
    "transformation",
    "error-correction",
    "word-order",
    "word-formation",
)


def normalize_text(text: str, case_sensitive: bool = False, strict_punctuation: bool = False) -> str:
    result = text.strip()
    result = re.sub(r"\s+", " ", result)
    result = re.sub(r"['‘’]", "'", result)
    result = re.sub(r'["“”]', '"', result)
    if not case_sensitive:
        result = result.lower()
    if not strict_punctuation:
        result = re.sub(r"[.]+$", "", result).strip()
    return result


def is_number(val: Any) -> bool:
    # In Python, bool is a subclass of int; exclude booleans.
    return isinstance(val, (int, float)) and not isinstance(val, bool)


def check_markdown_limits(text: str, location: str, warnings: list[str]) -> None:
    if re.search(r"^\s*```", text, re.MULTILINE):
        warnings.append(
            f"{location}: contains fenced code block (```), which Gramma Trainer's Markdown renderer does not support"
        )
    if re.search(r"^\s*\|.+\|\s*$", text, re.MULTILINE) and re.search(
        r"^\s*\|[\s:|-]+\|\s*$", text, re.MULTILINE
    ):
        warnings.append(
            f"{location}: contains a Markdown table, which Gramma Trainer's Markdown renderer does not support"
        )


def check_plain_text_markdown(text: str, location: str, warnings: list[str]) -> None:
    if re.search(r"`[^`]+`", text) or re.search(r"\*\*[^*]+\*\*", text):
        warnings.append(
            f"{location}: contains Markdown syntax (`code` or **bold**), but this field renders as plain text"
        )


def find_gap_ids(text: str) -> list[str]:
    seen: list[str] = []
    for m in re.finditer(r"\{(\d+)\}", text):
        gid = m.group(1)
        if gid not in seen:
            seen.append(gid)
    return seen


def lookup_gap(gaps: dict[Any, Any], gid: str) -> Any:
    if gid in gaps:
        return gaps[gid]
    if gid.isdigit() and int(gid) in gaps:
        return gaps[int(gid)]
    return None


def validate_gap_fill(
    task: dict[str, Any], idx: int, name: str, errors: list[str], warnings: list[str]
) -> None:
    loc = f"{name}: task #{idx + 1} (gap-fill)"
    text = task.get("text")
    if not text or not isinstance(text, str):
        errors.append(f"{loc}: missing or invalid 'text' field")
        return

    check_plain_text_markdown(text, f"{loc} text", warnings)

    gap_ids = find_gap_ids(text)
    has_underscores = bool(re.search(r"\b___\b", text))

    if not gap_ids and not has_underscores:
        errors.append(f"{loc}: 'text' must contain at least one {{1}}, {{2}}, ... or ___ placeholder")
        return

    if not gap_ids and has_underscores:
        if len(re.findall(r"\b___\b", text)) > 1:
            warnings.append(
                f"{loc}: multiple '___' placeholders found — validator.js only converts the first one to {{1}}; use {{1}}, {{2}}, ... instead"
            )
        gap_ids = ["1"]

    gaps = task.get("gaps")
    case_sensitive = bool(task.get("case_sensitive", False))
    strict_punct = bool(task.get("strict_punctuation", False))

    if not isinstance(gaps, dict):
        answer = task.get("answer")
        if isinstance(answer, list) and len(answer) > 0:
            if len(gap_ids) > 1:
                warnings.append(
                    f"{loc}: shorthand 'answer' applied to multiple gaps ({', '.join(gap_ids)}); consider explicit 'gaps' mapping"
                )
            if "choices" in task:
                warnings.append(
                    f"{loc}: top-level 'choices' is ignored in shorthand form; move 'choices' under gaps.<id>"
                )
            return
        errors.append(f"{loc}: missing 'gaps' object or shorthand 'answer' array")
        return

    for gid in gap_ids:
        gap = lookup_gap(gaps, gid)
        if not isinstance(gap, dict):
            errors.append(f"{loc}: gap {{{gid}}} not defined in 'gaps'")
            continue
        ans = gap.get("answer")
        if not isinstance(ans, list) or len(ans) == 0:
            errors.append(f"{loc}: gap {{{gid}}}: missing or empty 'answer' array")
            continue
        if any(str(a).strip() == "" for a in ans):
            errors.append(f"{loc}: gap {{{gid}}}: 'answer' contains an empty string")

        choices = gap.get("choices")
        if choices is not None:
            if not isinstance(choices, list) or len(choices) == 0:
                warnings.append(f"{loc}: gap {{{gid}}}: 'choices' should be a non-empty list")
            else:
                norm_choices = {normalize_text(str(c), case_sensitive, strict_punct) for c in choices}
                norm_answers = [normalize_text(str(a), case_sensitive, strict_punct) for a in ans]
                if not any(na in norm_choices for na in norm_answers):
                    errors.append(
                        f"{loc}: gap {{{gid}}}: none of the accepted answers appear in 'choices' (task is unsolvable)"
                    )

        if isinstance(gap.get("explanation"), str):
            check_markdown_limits(gap["explanation"], f"{loc} gap {{{gid}}} explanation", warnings)
            if not task.get("explanation"):
                warnings.append(
                    f"{loc}: per-gap explanation set without task-level 'explanation' (per-gap explanations are not shown on the Results Review screen)"
                )

    defined_keys = {str(k) for k in gaps.keys()}
    unused = defined_keys - set(gap_ids)
    if unused:
        warnings.append(f"{loc}: unused gap key(s) in 'gaps': {', '.join(sorted(unused))}")


def validate_transformation(
    task: dict[str, Any], idx: int, name: str, errors: list[str], warnings: list[str]
) -> None:
    loc = f"{name}: task #{idx + 1} (transformation)"
    prompt = task.get("prompt")
    if not prompt or not isinstance(prompt, str):
        errors.append(f"{loc}: missing or invalid 'prompt' field")
        return

    check_plain_text_markdown(prompt, f"{loc} prompt", warnings)

    ans = task.get("answer")
    if not isinstance(ans, list) or len(ans) == 0:
        errors.append(f"{loc}: missing or empty 'answer' array")
        return

    if "keyword" in task and task["keyword"] is not None and not isinstance(task["keyword"], str):
        errors.append(f"{loc}: 'keyword' must be a string")

    prefix = task.get("prefix")
    suffix = task.get("suffix")
    if isinstance(prefix, str) and prefix.endswith(" "):
        warnings.append(f"{loc}: 'prefix' has trailing space (renderer adds a space automatically)")
    if isinstance(suffix, str):
        if suffix.startswith(" "):
            warnings.append(f"{loc}: 'suffix' has leading space (renderer adds a space automatically)")
        if suffix.strip() in {".", "?", "!", ",", ";"}:
            warnings.append(
                f"{loc}: punctuation-only 'suffix' ({suffix!r}) renders with a leading space; omit 'suffix' and include punctuation in 'answer' if needed"
            )


def validate_error_correction(
    task: dict[str, Any], idx: int, name: str, errors: list[str], warnings: list[str]
) -> None:
    loc = f"{name}: task #{idx + 1} (error-correction)"
    text = task.get("text")
    if not text or not isinstance(text, str):
        errors.append(f"{loc}: missing or invalid 'text' field")
        return

    check_plain_text_markdown(text, f"{loc} text", warnings)

    ans = task.get("answer")
    if not isinstance(ans, list) or len(ans) == 0:
        errors.append(f"{loc}: missing or empty 'answer' array")
        return

    case_sensitive = bool(task.get("case_sensitive", True))
    strict_punct = bool(task.get("strict_punctuation", False))
    norm_text = normalize_text(text, case_sensitive, strict_punct)
    if any(normalize_text(str(a), case_sensitive, strict_punct) == norm_text for a in ans):
        warnings.append(f"{loc}: an accepted answer is identical to the erroneous 'text'")


def validate_word_order(
    task: dict[str, Any], idx: int, name: str, errors: list[str], warnings: list[str]
) -> None:
    loc = f"{name}: task #{idx + 1} (word-order)"
    ans = task.get("answer")
    if not isinstance(ans, list) or len(ans) == 0:
        errors.append(f"{loc}: missing or empty 'answer' array")
        return

    answers = [str(a) for a in ans]
    punct = task.get("punctuation")
    if punct is not None and not isinstance(punct, str):
        warnings.append(f"{loc}: 'punctuation' must be a string")
        punct = None

    chunks = task.get("chunks")
    if isinstance(chunks, list) and len(chunks) > 0:
        chunk_strs = [str(c) for c in chunks]
        multi_word = [c for c in chunk_strs if re.search(r"\s", c.strip())]
        if multi_word:
            warnings.append(
                f"{loc}: multi-word chunk(s) {multi_word!r} break draft restoration and answer reveal in WordOrder.setAnswer; prefer single-word chunks"
            )

        # Verify chunks can assemble answer[0]
        case_sensitive = bool(task.get("case_sensitive", False))
        strict_punct = bool(task.get("strict_punctuation", False))
        first = answers[0]
        if punct and punct in {"?", "!"} and not first.rstrip().endswith(punct):
            errors.append(
                f"{loc}: 'punctuation' is {punct!r} but answer[0] ({first!r}) does not end with {punct!r} (grader does not strip ? or !)"
            )
        target_body = first
        if punct and target_body.endswith(punct):
            target_body = target_body[: -len(punct)].strip()

        norm_target_words = normalize_text(target_body, case_sensitive, strict_punct).split()
        norm_chunk_words = normalize_text(" ".join(chunk_strs), case_sensitive, strict_punct).split()
        if Counter(norm_target_words) != Counter(norm_chunk_words):
            warnings.append(
                f"{loc}: 'chunks' words do not match words in answer[0] ({first!r}); verify the task is solvable"
            )


def validate_word_formation(
    task: dict[str, Any], idx: int, name: str, errors: list[str], warnings: list[str]
) -> None:
    loc = f"{name}: task #{idx + 1} (word-formation)"
    text = task.get("text")
    if not text or not isinstance(text, str):
        errors.append(f"{loc}: missing or invalid 'text' field")
        return

    check_plain_text_markdown(text, f"{loc} text", warnings)

    gap_ids = find_gap_ids(text)
    if not gap_ids:
        errors.append(f"{loc}: 'text' must contain {{1}}, {{2}}, ... placeholders")
        return

    gaps = task.get("gaps")
    if not isinstance(gaps, dict):
        errors.append(f"{loc}: missing 'gaps' object")
        return

    for gid in gap_ids:
        gap = lookup_gap(gaps, gid)
        if not isinstance(gap, dict):
            errors.append(f"{loc}: gap {{{gid}}} not defined in 'gaps'")
            continue
        base = gap.get("base")
        if not base or not isinstance(base, str):
            errors.append(f"{loc}: gap {{{gid}}}: missing or invalid 'base' word")
        ans = gap.get("answer")
        if not isinstance(ans, list) or len(ans) == 0:
            errors.append(f"{loc}: gap {{{gid}}}: missing or empty 'answer' array")
        if isinstance(gap.get("explanation"), str):
            check_markdown_limits(gap["explanation"], f"{loc} gap {{{gid}}} explanation", warnings)

    defined_keys = {str(k) for k in gaps.keys()}
    unused = defined_keys - set(gap_ids)
    if unused:
        warnings.append(f"{loc}: unused gap key(s) in 'gaps': {', '.join(sorted(unused))}")


def validate_file(path: Path) -> dict[str, Any]:
    name = path.name
    errors: list[str] = []
    warnings: list[str] = []

    try:
        raw = path.read_text(encoding="utf-8")
    except OSError as exc:
        return {"file": str(path), "valid": False, "errors": [f"{name}: {exc}"], "warnings": []}

    try:
        doc = yaml.safe_load(raw)
    except yaml.YAMLError as exc:
        return {
            "file": str(path),
            "valid": False,
            "errors": [f"{name}: YAML parse error — {exc}"],
            "warnings": [],
        }

    if doc is None:
        return {
            "file": str(path),
            "valid": False,
            "errors": [f"{name}: file is empty or contains only comments"],
            "warnings": [],
        }

    if not isinstance(doc, dict):
        kind = "array" if isinstance(doc, list) else type(doc).__name__
        return {
            "file": str(path),
            "valid": False,
            "errors": [f"{name}: YAML root must be a mapping (object), got {kind}"],
            "warnings": [],
        }

    # Header validation (mirrors js/validator.js validateHeader)
    if not doc.get("title") or not isinstance(doc.get("title"), str):
        errors.append(f"{name}: missing or invalid 'title' field")
    if "id" in doc and doc["id"] is not None and not isinstance(doc["id"], str):
        errors.append(f"{name}: 'id' must be a string")
    if "description" in doc and doc["description"] is not None and not isinstance(doc["description"], str):
        errors.append(f"{name}: 'description' must be a string")
    if "level" in doc and doc["level"] is not None and not isinstance(doc["level"], str):
        errors.append(f"{name}: 'level' must be a string (e.g. A1, B2)")
    if "order" in doc and doc["order"] is not None and not is_number(doc["order"]):
        errors.append(f"{name}: 'order' must be a number")
    if "notes" in doc and doc["notes"] is not None:
        if not isinstance(doc["notes"], str):
            errors.append(f"{name}: 'notes' must be a string")
        else:
            check_markdown_limits(doc["notes"], f"{name}: notes", warnings)

    tasks = doc.get("tasks")
    if not isinstance(tasks, list):
        errors.append(f"{name}: missing 'tasks' field — must be a list of task definitions")
        tasks = []
    elif len(tasks) == 0:
        errors.append(f"{name}: 'tasks' list is empty")

    for idx, task in enumerate(tasks):
        if not isinstance(task, dict):
            errors.append(f"{name}: task #{idx + 1}: invalid task definition")
            continue
        ttype = task.get("type")
        if not ttype or not isinstance(ttype, str):
            errors.append(f"{name}: task #{idx + 1}: missing 'type' field")
            continue
        if ttype not in VALID_TYPES:
            errors.append(
                f"{name}: task #{idx + 1}: unknown task type '{ttype}'. Valid types: {', '.join(VALID_TYPES)}"
            )
            continue

        if isinstance(task.get("explanation"), str):
            check_markdown_limits(task["explanation"], f"{name}: task #{idx + 1} explanation", warnings)

        if ttype == "gap-fill":
            validate_gap_fill(task, idx, name, errors, warnings)
        elif ttype == "transformation":
            validate_transformation(task, idx, name, errors, warnings)
        elif ttype == "error-correction":
            validate_error_correction(task, idx, name, errors, warnings)
        elif ttype == "word-order":
            validate_word_order(task, idx, name, errors, warnings)
        elif ttype == "word-formation":
            validate_word_formation(task, idx, name, errors, warnings)

    return {
        "file": str(path),
        "valid": len(errors) == 0,
        "task_count": len(tasks),
        "errors": errors,
        "warnings": warnings,
    }


def collect_paths(inputs: list[str]) -> list[Path]:
    paths: list[Path] = []
    for raw in inputs:
        p = Path(raw)
        if p.is_dir():
            paths.extend(sorted(f for f in p.rglob("*") if f.suffix.lower() in {".yaml", ".yml"}))
        else:
            paths.append(p)
    return paths


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate Gramma Trainer YAML modules.")
    parser.add_argument("paths", nargs="+", help="YAML file(s) or directory(ies) to validate")
    parser.add_argument("--strict", action="store_true", help="Treat warnings as errors")
    parser.add_argument("--json", action="store_true", dest="as_json", help="Output JSON report")
    args = parser.parse_args()

    files = collect_paths(args.paths)
    if not files:
        print("No .yaml or .yml files found.", file=sys.stderr)
        return 1

    results = [validate_file(f) for f in files]
    failed = any(not r["valid"] or (args.strict and len(r["warnings"]) > 0) for r in results)

    if args.as_json:
        print(json.dumps(results, indent=2))
    else:
        for r in results:
            status = "OK" if r["valid"] else "FAIL"
            warn_note = f" ({len(r['warnings'])} warning(s))" if r["warnings"] else ""
            print(f"[{status}] {r['file']} — {r.get('task_count', 0)} task(s){warn_note}")
            for err in r["errors"]:
                print(f"  ERROR: {err}")
            for warn in r["warnings"]:
                print(f"  WARN:  {warn}")

    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
