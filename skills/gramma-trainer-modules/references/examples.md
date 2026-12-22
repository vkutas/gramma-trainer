# Gramma Trainer Module Examples

Annotated examples showing idiomatic YAML structure, clean Markdown `notes`, alternative answers, and all 5 task types.

## Example 1: Complete General-English Module (All 5 Task Types)

```yaml
id: present-perfect-vs-past
title: "Present Perfect vs. Past Simple"
description: "Practice choosing between completed past events and present-connected experiences."
level: B1
order: 1
notes: |
  ## Present Perfect vs. Past Simple

  Use **Past Simple** for finished time periods (*yesterday, last year, in 2020*).
  Use **Present Perfect** (`have/has + V3`) for unfinished time, life experience, or past actions with a present result (*ever, never, since, for, yet*).

  ---

  ### Key Markers
  - **Past Simple**: *yesterday, ago, last week, in 2019, when I was a child*
  - **Present Perfect**: *ever, never, already, just, yet, so far, since + point, for + duration*

tasks:
  # 1. Gap-fill (shorthand form — single gap, text input)
  - type: gap-fill
    instruction: "Complete the sentence with the Past Simple or Present Perfect form of the verb."
    text: "She {1} to Paris three times last year."
    answer: ["went"]
    hint: "go"
    explanation: |
      *Last year* is a finished time period, so use **Past Simple** (*went*).

  # 2. Gap-fill (full form — multiple gaps, contractions double-quoted)
  - type: gap-fill
    text: "I {1} never {2} to Japan, but I would love to visit one day."
    gaps:
      1:
        answer: ["have", "'ve"]
        hint: "auxiliary"
      2:
        answer: ["been"]
        hint: "be"
    explanation: |
      **Have never been** uses Present Perfect for life experience with no specific past time.

  # 3. Gap-fill (dropdown choices)
  - type: gap-fill
    instruction: "Choose the correct option."
    text: "They {1} in this house {2} ten years now."
    gaps:
      1:
        answer: ["have lived"]
        choices: ["have lived", "lived", "are living", "were living"]
      2:
        answer: ["for"]
        choices: ["for", "since", "from", "ago"]
    explanation: |
      Use **Present Perfect** (*have lived*) with **for** + duration (*ten years*) for an action continuing up to now.

  # 4. Transformation (answer is ONLY the middle part between prefix and suffix)
  - type: transformation
    prompt: "I last saw Tom in May."
    keyword: SINCE
    prefix: "I"
    suffix: "May."
    answer:
      - "haven't seen Tom since"
      - "have not seen Tom since"
    explanation: |
      With **since + point in time**, use negative **Present Perfect** (*haven't seen*).

  # 5. Error Correction (case_sensitive defaults to true; answer[0] drives the word diff)
  - type: error-correction
    text: "I have seen that film yesterday."
    answer:
      - "I saw that film yesterday."
    explanation: |
      Remove **have** when a finished past time (*yesterday*) is stated — use Past Simple (*saw*).

  # 6. Word Order (single-word chunks + optional distractor + fixed punctuation)
  - type: word-order
    chunks: ["have", "you", "ever", "tried", "Indian", "food"]
    distractors: ["did"]
    punctuation: "?"
    answer:
      - "Have you ever tried Indian food?"
    explanation: |
      Present Perfect questions follow **Have/Has + subject + ever + V3**.

  # 7. Word Formation (requires {1} placeholders and gaps.<id>.base)
  - type: word-formation
    text: "She made an {1} presentation that impressed the whole team."
    gaps:
      1:
        base: IMPRESS
        answer: ["impressive"]
    explanation: |
      Before the noun *presentation*, use the adjective: `IMPRESS` → **impressive**.
```

---

## Example 2: Domain-Specific Patterns (Technical / Professional English)

When creating domain-specific modules (e.g., technical interviews, business writing, medical English):

- Anchor `notes` in realistic scenarios and contrast pairs from that domain.
- Include US/UK spelling variants and both contracted/uncontracted forms in `answer`.
- Keep `text` free of Markdown syntax (write `tcpdump`, not `` `tcpdump` ``, inside `text`!).

```yaml
  - type: gap-fill
    instruction: "Complete the troubleshooting status update."
    text: "I {1} tcpdump captures on the ingress interface for forty minutes, and I {2} just {3} an asymmetric routing loop."
    gaps:
      1:
        answer: ["have been analyzing", "'ve been analyzing", "have been analysing", "'ve been analysing"]
        hint: "analyze (ongoing)"
      2:
        answer: ["have", "'ve"]
        hint: "auxiliary"
      3:
        answer: ["found", "identified", "spotted"]
        hint: "find"
    explanation: >
      Use **Present Perfect Continuous** (*have been analyzing*) for ongoing duration (*for forty minutes*), and **Present Perfect Simple** (*have just found*) for a recent discovery.

  - type: word-formation
    text: "The team improved cluster {1} by introducing automated {2} checks."
    gaps:
      1:
        base: RELY
        answer: ["reliability"]
      2:
        base: RECOVER
        answer: ["recovery"]
    explanation: >
      Both gaps require nouns: `RELY` → **reliability**, `RECOVER` → **recovery**.
```
