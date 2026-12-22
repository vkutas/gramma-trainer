(function () {
  "use strict";

  window.GrammaTrainer = window.GrammaTrainer || {};

  function normalizeText(text, options) {
    options = options || {};
    var result = text.trim();
    result = result.replace(/\s+/g, " ");
    result = result.replace(/['\u2018\u2019]/g, "'");
    result = result.replace(/["\u201C\u201D]/g, '"');

    if (!options.case_sensitive) {
      result = result.toLowerCase();
    }

    if (!options.strict_punctuation) {
      result = result.replace(/[.]+$/g, "");
      result = result.trim();
    }

    return result;
  }

  function checkGap(userAnswer, acceptedAnswers, options) {
    if (!userAnswer || userAnswer.trim() === "") {
      return false;
    }

    var normalizedUser = normalizeText(userAnswer, options);

    for (var i = 0; i < acceptedAnswers.length; i++) {
      var normalizedAccepted = normalizeText(acceptedAnswers[i], options);
      if (normalizedUser === normalizedAccepted) {
        return true;
      }

      if (!options.case_sensitive) {
        if (normalizedUser === normalizedAccepted.toLowerCase()) {
          return true;
        }
      }
    }

    return false;
  }

  function lcsWords(a, b) {
    var m = a.length;
    var n = b.length;
    var dp = [];
    for (var i = 0; i <= m; i++) {
      dp[i] = [];
      for (var j = 0; j <= n; j++) {
        if (i === 0 || j === 0) {
          dp[i][j] = { length: 0, prev: null };
        } else if (a[i - 1] === b[j - 1]) {
          dp[i][j] = { length: dp[i - 1][j - 1].length + 1, prev: "diag" };
        } else if (dp[i - 1][j].length >= dp[i][j - 1].length) {
          dp[i][j] = { length: dp[i - 1][j].length, prev: "up" };
        } else {
          dp[i][j] = { length: dp[i][j - 1].length, prev: "left" };
        }
      }
    }

    var lcsIndicesA = [];
    var lcsIndicesB = [];
    var i = m, j = n;
    while (i > 0 && j > 0) {
      if (dp[i][j].prev === "diag") {
        lcsIndicesA.unshift(i - 1);
        lcsIndicesB.unshift(j - 1);
        i--;
        j--;
      } else if (dp[i][j].prev === "up") {
        i--;
      } else {
        j--;
      }
    }

    return { a: lcsIndicesA, b: lcsIndicesB };
  }

  function tokenizeWords(text) {
    var trimmed = text.trim();
    if (trimmed === "") return [];
    return trimmed.split(/\s+/);
  }

  function wordDiff(original, corrected, options) {
    options = options || {};
    var origWords = tokenizeWords(original);
    var corrWords = tokenizeWords(corrected);

    var cmpOptions = { case_sensitive: !options.case_sensitive ? false : true, strict_punctuation: false };
    var origN = origWords.map(function (w) { return normalizeText(w, cmpOptions); });
    var corrN = corrWords.map(function (w) { return normalizeText(w, cmpOptions); });

    var indices = lcsWords(origN, corrN);

    var lcsOrig = {};
    var lcsCorr = {};
    for (var i = 0; i < indices.a.length; i++) {
      lcsOrig[indices.a[i]] = true;
      lcsCorr[indices.b[i]] = true;
    }

    var diff = [];
    var oi = 0;
    var ci = 0;

    while (oi < origWords.length || ci < corrWords.length) {
      if (oi < origWords.length && lcsOrig[oi] && ci < corrWords.length && lcsCorr[ci] && origN[oi] === corrN[ci]) {
        diff.push({ type: "unchanged", word: origWords[oi] });
        oi++;
        ci++;
      } else if (oi < origWords.length && lcsOrig[oi]) {
        while (ci < corrWords.length && !lcsCorr[ci]) {
          diff.push({ type: "ins", word: corrWords[ci] });
          ci++;
        }
        if (ci < corrWords.length && origN[oi] === corrN[ci]) {
          diff.push({ type: "unchanged", word: origWords[oi] });
          oi++;
          ci++;
        } else {
          diff.push({ type: "del", word: origWords[oi] });
          oi++;
        }
      } else if (oi < origWords.length && !lcsOrig[oi]) {
        diff.push({ type: "del", word: origWords[oi] });
        oi++;
      } else if (ci < corrWords.length && !lcsCorr[ci]) {
        diff.push({ type: "ins", word: corrWords[ci] });
        ci++;
      } else if (oi >= origWords.length) {
        diff.push({ type: "ins", word: corrWords[ci] });
        ci++;
      } else {
        diff.push({ type: "del", word: origWords[oi] });
        oi++;
      }
    }

    return diff;
  }

  function gradeGapFill(gaps, userAnswers, options) {
    options = options || {};
    var results = [];
    var totalCorrect = 0;
    var totalGaps = 0;

    for (var i = 0; i < gaps.length; i++) {
      var g = gaps[i];
      var userAnswer = (userAnswers && userAnswers[g.id] !== undefined) ? userAnswers[g.id] : "";
      totalGaps++;

      var isCorrect = checkGap(userAnswer, g.answer, options);
      if (isCorrect) totalCorrect++;

      results.push({
        gapId: g.id,
        userAnswer: userAnswer,
        acceptedAnswers: g.answer,
        correct: isCorrect
      });
    }

    return {
      results: results,
      score: totalCorrect,
      total: totalGaps,
      percentage: totalGaps > 0 ? Math.round((totalCorrect / totalGaps) * 100) : 0
    };
  }

  function gradeTask(task, userAnswer, options) {
    options = options || {};

    if (task.type === "gap-fill" || task.type === "word-formation") {
      var gaps = [];
      if (task.gapOrder) {
        task.gapOrder.forEach(function (id) {
          gaps.push({
            id: id,
            answer: task.gaps[id].answer
          });
        });
      }
      var result = gradeGapFill(gaps, userAnswer, options);
      result.taskType = task.type;
      return result;
    }

    var answer = userAnswer || "";
    if (typeof answer === "object" && !Array.isArray(answer)) {
      answer = "";
    }

    var isCorrect = checkGap(String(answer), task.answer, options);

    return {
      results: [{
        userAnswer: String(answer),
        acceptedAnswers: task.answer,
        correct: isCorrect
      }],
      score: isCorrect ? 1 : 0,
      total: 1,
      percentage: isCorrect ? 100 : 0,
      taskType: task.type
    };
  }

  function gradeModule(module, userAnswers, options) {
    options = options || {};
    var taskResults = [];
    var totalScore = 0;
    var totalPoints = 0;
    var tasksPerfect = 0;

    module.tasks.forEach(function (task, idx) {
      var taskOptions = {
        case_sensitive: task.case_sensitive || options.case_sensitive || false,
        strict_punctuation: task.strict_punctuation || options.strict_punctuation || false
      };

      var userAns = (userAnswers && userAnswers[idx] !== undefined) ? userAnswers[idx] : null;
      var result = gradeTask(task, userAns, taskOptions);

      totalScore += result.score;
      totalPoints += result.total;

      if (result.score === result.total) {
        tasksPerfect++;
      }

      taskResults.push({
        taskIndex: idx,
        taskType: task.type,
        instruction: task.instruction || "",
        explanation: task.explanation || null,
        text: task.text || task.prompt || null,
        answer: task.answer || null,
        gaps: task.gaps || null,
        results: result.results,
        score: result.score,
        total: result.total,
        correct: result.score === result.total
      });
    });

    return {
      taskResults: taskResults,
      totalScore: totalScore,
      totalPoints: totalPoints,
      percentage: totalPoints > 0 ? Math.round((totalScore / totalPoints) * 100) : 0,
      tasksPerfect: tasksPerfect,
      totalTasks: module.tasks.length
    };
  }

  function Grader() {}

  Grader.normalize = normalizeText;
  Grader.checkGap = checkGap;
  Grader.wordDiff = wordDiff;
  Grader.gradeGapFill = gradeGapFill;
  Grader.gradeTask = gradeTask;
  Grader.gradeModule = gradeModule;

  window.GrammaTrainer.Grader = Grader;
})();
