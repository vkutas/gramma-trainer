(function () {
  "use strict";

  window.GrammaTrainer = window.GrammaTrainer || {};

  var VALID_TYPES = [
    "gap-fill",
    "transformation",
    "error-correction",
    "word-order",
    "word-formation"
  ];

  var defaults = {
    gapFill: {
      instruction: "Fill in the blanks.",
      case_sensitive: false,
      strict_punctuation: false
    },
    transformation: {
      instruction: "Complete the second sentence so that it means the same as the first, using the word given.",
      case_sensitive: false,
      strict_punctuation: false
    },
    errorCorrection: {
      instruction: "Find and fix the grammatical mistake(s).",
      case_sensitive: true,
      strict_punctuation: false
    },
    wordOrder: {
      instruction: "Arrange the words to make a correct sentence.",
      case_sensitive: false,
      strict_punctuation: false
    },
    wordFormation: {
      instruction: "Use the word given in capitals to form a word that fits the gap.",
      case_sensitive: false,
      strict_punctuation: false
    }
  };

  function parseYaml(text, filename) {
    try {
      var doc = jsyaml.load(text);
      if (doc === null || doc === undefined) {
        return { data: null, error: filename + ": file is empty or contains only comments" };
      }
      if (typeof doc !== "object" || Array.isArray(doc)) {
        return { data: null, error: filename + ": YAML root must be a mapping (object), got " + (Array.isArray(doc) ? "array" : typeof doc) };
      }
      return { data: doc, error: null };
    } catch (e) {
      var msg = filename + ": YAML parse error";
      if (e.message) {
        var lineMatch = e.message.match(/line\s+(\d+)/i);
        if (lineMatch) {
          msg += " at line " + lineMatch[1];
        }
        msg += " — " + e.message;
      }
      return { data: null, error: msg };
    }
  }

  function validateHeader(doc, filename) {
    var errors = [];

    if (!doc.title || typeof doc.title !== "string") {
      errors.push(filename + ": missing or invalid 'title' field");
    }

    if (doc.id !== undefined && typeof doc.id !== "string") {
      errors.push(filename + ": 'id' must be a string");
      doc.id = undefined;
    }

    if (doc.description !== undefined && typeof doc.description !== "string") {
      errors.push(filename + ": 'description' must be a string");
    }

    if (doc.level !== undefined && typeof doc.level !== "string") {
      errors.push(filename + ": 'level' must be a string (e.g. A1, B2)");
    }

    if (doc.order !== undefined && typeof doc.order !== "number") {
      errors.push(filename + ": 'order' must be a number");
      doc.order = undefined;
    }

    if (doc.notes !== undefined && typeof doc.notes !== "string") {
      errors.push(filename + ": 'notes' must be a string");
      doc.notes = undefined;
    }

    if (!doc.tasks || !Array.isArray(doc.tasks)) {
      errors.push(filename + ": missing 'tasks' field — must be a list of task definitions");
      doc.tasks = [];
    } else if (doc.tasks.length === 0) {
      errors.push(filename + ": 'tasks' list is empty");
    }

    return errors;
  }

  function toAnswerArray(val) {
    if (Array.isArray(val)) {
      return val.map(String);
    }
    if (typeof val === "string") {
      return [val];
    }
    if (typeof val === "number") {
      return [String(val)];
    }
    return [];
  }

  function normalizeGapFill(task, idx, filename) {
    var errors = [];
    var merged = Object.assign({}, defaults.gapFill, task);

    if (!merged.text || typeof merged.text !== "string") {
      errors.push(filename + ": task #" + (idx + 1) + " (gap-fill): missing 'text' field");
      return { task: null, errors: errors };
    }

    var gapIds = [];
    var match;
    var re = /\{(\d+)\}/g;
    while ((match = re.exec(merged.text)) !== null) {
      if (gapIds.indexOf(match[1]) === -1) {
        gapIds.push(match[1]);
      }
    }

    var hasUnderscores = /\b___\b/.test(merged.text);

    if (gapIds.length === 0 && !hasUnderscores) {
      errors.push(filename + ": task #" + (idx + 1) + " (gap-fill): 'text' must contain at least one {1}, {2}, ... or ___ placeholder");
      return { task: null, errors: errors };
    }

    if (gapIds.length === 0 && hasUnderscores) {
      merged.text = merged.text.replace(/\b___\b/, "{1}");
      gapIds = ["1"];
    }

    if (!merged.gaps || typeof merged.gaps !== "object" || Array.isArray(merged.gaps)) {
      if (merged.answer && Array.isArray(merged.answer) && merged.answer.length > 0) {
        var gaps = {};
        gapIds.forEach(function (id) {
          gaps[id] = { answer: toAnswerArray(merged.answer) };
          if (merged.hint) {
            gaps[id].hint = merged.hint;
          }
        });
        merged.gaps = gaps;
        delete merged.answer;
        delete merged.hint;
      } else {
        errors.push(filename + ": task #" + (idx + 1) + " (gap-fill): missing 'gaps' object or shorthand 'answer' field");
        return { task: null, errors: errors };
      }
    }

    if (gapIds.length === 0) {
      errors.push(filename + ": task #" + (idx + 1) + " (gap-fill): no gap placeholders found in text");
      return { task: null, errors: errors };
    }

    var normalizedGaps = {};
    gapIds.forEach(function (id) {
      var gap = merged.gaps[id];
      if (!gap) {
        errors.push(filename + ": task #" + (idx + 1) + " (gap-fill): gap {" + id + "} not defined in 'gaps'");
        return;
      }
      if (!gap.answer || !Array.isArray(gap.answer) || gap.answer.length === 0) {
        errors.push(filename + ": task #" + (idx + 1) + " (gap-fill): gap {" + id + "}: missing or empty 'answer' array");
        return;
      }
      normalizedGaps[id] = {
        answer: toAnswerArray(gap.answer),
        hint: typeof gap.hint === "string" ? gap.hint : null,
        explanation: typeof gap.explanation === "string" ? gap.explanation : null,
        choices: Array.isArray(gap.choices) ? gap.choices.map(String) : null
      };
    });

    merged.gaps = normalizedGaps;
    merged.gapOrder = gapIds;

    return { task: merged, errors: errors };
  }

  function normalizeTransformation(task, idx, filename) {
    var errors = [];
    var merged = Object.assign({}, defaults.transformation, task);

    if (!merged.prompt || typeof merged.prompt !== "string") {
      errors.push(filename + ": task #" + (idx + 1) + " (transformation): missing 'prompt' field");
      return { task: null, errors: errors };
    }

    if (!merged.answer || !Array.isArray(merged.answer) || merged.answer.length === 0) {
      errors.push(filename + ": task #" + (idx + 1) + " (transformation): missing or empty 'answer' array");
      return { task: null, errors: errors };
    }

    merged.answer = toAnswerArray(merged.answer);

    if (merged.keyword !== undefined && merged.keyword !== null && typeof merged.keyword !== "string") {
      errors.push(filename + ": task #" + (idx + 1) + " (transformation): 'keyword' must be a string");
    }

    if (merged.prefix !== undefined && typeof merged.prefix !== "string") {
      merged.prefix = null;
    }
    if (merged.suffix !== undefined && typeof merged.suffix !== "string") {
      merged.suffix = null;
    }
    if (merged.prefix === undefined) merged.prefix = null;
    if (merged.suffix === undefined) merged.suffix = null;

    return { task: merged, errors: errors };
  }

  function normalizeErrorCorrection(task, idx, filename) {
    var errors = [];
    var merged = Object.assign({}, defaults.errorCorrection, task);

    if (!merged.text || typeof merged.text !== "string") {
      errors.push(filename + ": task #" + (idx + 1) + " (error-correction): missing 'text' field");
      return { task: null, errors: errors };
    }

    if (!merged.answer || !Array.isArray(merged.answer) || merged.answer.length === 0) {
      errors.push(filename + ": task #" + (idx + 1) + " (error-correction): missing or empty 'answer' array");
      return { task: null, errors: errors };
    }

    merged.answer = toAnswerArray(merged.answer);

    return { task: merged, errors: errors };
  }

  function normalizeWordOrder(task, idx, filename) {
    var errors = [];
    var merged = Object.assign({}, defaults.wordOrder, task);

    if (!merged.answer || !Array.isArray(merged.answer) || merged.answer.length === 0) {
      errors.push(filename + ": task #" + (idx + 1) + " (word-order): missing or empty 'answer' array");
      return { task: null, errors: errors };
    }

    merged.answer = toAnswerArray(merged.answer);

    if (!merged.chunks || !Array.isArray(merged.chunks) || merged.chunks.length === 0) {
      var firstAnswer = merged.answer[0];
      merged.chunks = firstAnswer.split(/\s+/).filter(function (w) {
        return w.length > 0;
      });
    } else {
      merged.chunks = merged.chunks.map(String);
    }

    if (merged.distractors && Array.isArray(merged.distractors)) {
      merged.distractors = merged.distractors.map(String);
    } else {
      merged.distractors = [];
    }

    if (merged.punctuation !== undefined && typeof merged.punctuation !== "string") {
      merged.punctuation = null;
    }
    if (merged.punctuation === undefined) merged.punctuation = null;

    return { task: merged, errors: errors };
  }

  function normalizeWordFormation(task, idx, filename) {
    var errors = [];
    var merged = Object.assign({}, defaults.wordFormation, task);

    if (!merged.text || typeof merged.text !== "string") {
      errors.push(filename + ": task #" + (idx + 1) + " (word-formation): missing 'text' field");
      return { task: null, errors: errors };
    }

    var gapIds = [];
    var match;
    var re = /\{(\d+)\}/g;
    while ((match = re.exec(merged.text)) !== null) {
      if (gapIds.indexOf(match[1]) === -1) {
        gapIds.push(match[1]);
      }
    }

    if (gapIds.length === 0) {
      errors.push(filename + ": task #" + (idx + 1) + " (word-formation): 'text' must contain {1}, {2}, ... placeholders");
      return { task: null, errors: errors };
    }

    if (!merged.gaps || typeof merged.gaps !== "object" || Array.isArray(merged.gaps)) {
      errors.push(filename + ": task #" + (idx + 1) + " (word-formation): missing 'gaps' object");
      return { task: null, errors: errors };
    }

    var normalizedGaps = {};
    gapIds.forEach(function (id) {
      var gap = merged.gaps[id];
      if (!gap) {
        errors.push(filename + ": task #" + (idx + 1) + " (word-formation): gap {" + id + "} not defined in 'gaps'");
        return;
      }
      if (!gap.base || typeof gap.base !== "string") {
        errors.push(filename + ": task #" + (idx + 1) + " (word-formation): gap {" + id + "}: missing or invalid 'base' word");
        return;
      }
      if (!gap.answer || !Array.isArray(gap.answer) || gap.answer.length === 0) {
        errors.push(filename + ": task #" + (idx + 1) + " (word-formation): gap {" + id + "}: missing or empty 'answer' array");
        return;
      }
      normalizedGaps[id] = {
        base: gap.base,
        answer: toAnswerArray(gap.answer),
        explanation: typeof gap.explanation === "string" ? gap.explanation : null
      };
    });

    merged.gaps = normalizedGaps;
    merged.gapOrder = gapIds;

    return { task: merged, errors: errors };
  }

  function normalizeTask(task, idx, filename) {
    if (!task || typeof task !== "object") {
      return { task: null, errors: [filename + ": task #" + (idx + 1) + ": invalid task definition"] };
    }

    if (!task.type || typeof task.type !== "string") {
      return { task: null, errors: [filename + ": task #" + (idx + 1) + ": missing 'type' field"] };
    }

    if (VALID_TYPES.indexOf(task.type) === -1) {
      return { task: null, errors: [filename + ": task #" + (idx + 1) + ": unknown task type '" + task.type + "'. Valid types: " + VALID_TYPES.join(", ")] };
    }

    switch (task.type) {
      case "gap-fill":
        return normalizeGapFill(task, idx, filename);
      case "transformation":
        return normalizeTransformation(task, idx, filename);
      case "error-correction":
        return normalizeErrorCorrection(task, idx, filename);
      case "word-order":
        return normalizeWordOrder(task, idx, filename);
      case "word-formation":
        return normalizeWordFormation(task, idx, filename);
      default:
        return { task: null, errors: [filename + ": task #" + (idx + 1) + ": unhandled type '" + task.type + "'"] };
    }
  }

  function stripExt(name) {
    return name.replace(/\.(yaml|yml)$/i, "");
  }

  function Validator() {}

  Validator.validate = function (yamlText, filename) {
    var displayName = filename ? (filename.split("/").pop() || filename) : "unnamed";

    var parsed = parseYaml(yamlText, displayName);
    if (parsed.error) {
      return { module: null, errors: [parsed.error] };
    }

    return Validator.normalizeModule(parsed.data, displayName);
  };

  Validator.normalizeModule = function (doc, filename) {
    var errors = [];

    var headerErrors = validateHeader(doc, filename);
    errors = errors.concat(headerErrors);

    var module = {
      id: doc.id || stripExt(filename),
      title: doc.title || stripExt(filename),
      description: typeof doc.description === "string" ? doc.description : null,
      level: typeof doc.level === "string" ? doc.level : null,
      order: typeof doc.order === "number" ? doc.order : null,
      notes: typeof doc.notes === "string" ? doc.notes : null,
      filename: filename,
      tasks: []
    };

    if (doc.tasks && Array.isArray(doc.tasks)) {
      doc.tasks.forEach(function (task, idx) {
        var result = normalizeTask(task, idx, filename);
        if (result.task) {
          module.tasks.push(result.task);
        }
        errors = errors.concat(result.errors);
      });
    }

    return { module: module, errors: errors };
  };

  Validator.VALID_TYPES = VALID_TYPES;

  window.GrammaTrainer.Validator = Validator;
})();
