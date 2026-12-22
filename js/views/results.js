(function () {
  "use strict";

  window.GrammaTrainer = window.GrammaTrainer || {};

  var Results = {};

  window.GrammaTrainer.Results = Results;

  var currentModule = null;
  var gradingResult = null;
  var currentFilter = "all";
  var elapsed = 0;

  Results.show = function (module, userAnswers, taskResults, elapsedSeconds) {
    currentModule = module;
    elapsed = elapsedSeconds || 0;
    currentFilter = "all";

    document.querySelectorAll(".view").forEach(function (v) {
      v.classList.remove("view--active");
    });
    document.getElementById("view-results").classList.add("view--active");

    var badge = document.getElementById("module-badge");
    if (badge) {
      badge.textContent = module.title || module.id;
      badge.classList.remove("hidden");
    }

    var answersList = {};
    for (var i = 0; i < module.tasks.length; i++) {
      var key = "task_" + i;
      answersList[i] = userAnswers && userAnswers[key] !== undefined ? userAnswers[key] : null;
    }

    var tasksWithAnswers = module.tasks.map(function (task, idx) {
      var key = "task_" + idx;
      var options = {
        case_sensitive: task.case_sensitive || false,
        strict_punctuation: task.strict_punctuation || false
      };
      var answer = userAnswers && userAnswers[key] !== undefined ? userAnswers[key] : null;

      if (task.type === "gap-fill" || task.type === "word-formation") {
        var gaps = [];
        (task.gapOrder || []).forEach(function (id) {
          gaps.push({ id: id, answer: task.gaps[id].answer });
        });
        var ga = answer || {};
        var gr = window.GrammaTrainer.Grader.gradeGapFill(gaps, ga, options);
        gr._taskIdx = idx;
        gr.taskType = task.type;
        return gr;
      }

      var result = window.GrammaTrainer.Grader.gradeTask(task, answer, options);
      result._taskIdx = idx;
      return result;
    });

    var totalScore = 0;
    var totalPoints = 0;
    var tasksPerfect = 0;
    var typeAccuracy = {};

    tasksWithAnswers.forEach(function (r) {
      totalScore += r.score;
      totalPoints += r.total;
      if (r.score === r.total) tasksPerfect++;

      if (!typeAccuracy[r.taskType]) {
        typeAccuracy[r.taskType] = { score: 0, total: 0 };
      }
      typeAccuracy[r.taskType].score += r.score;
      typeAccuracy[r.taskType].total += r.total;
    });

    gradingResult = {
      module: module,
      tasks: tasksWithAnswers,
      totalScore: totalScore,
      totalPoints: totalPoints,
      percentage: totalPoints > 0 ? Math.round((totalScore / totalPoints) * 100) : 0,
      tasksPerfect: tasksPerfect,
      totalTasks: module.tasks.length,
      typeAccuracy: typeAccuracy,
      elapsed: elapsed
    };

    window.GrammaTrainer.State.addHistory({
      moduleId: module.id,
      moduleTitle: module.title,
      score: totalScore,
      total: totalPoints,
      percentage: totalPoints > 0 ? Math.round((totalScore / totalPoints) * 100) : 0,
      tasksPerfect: tasksPerfect,
      totalTasks: module.tasks.length
    });

    renderSummary();
    renderFilters();
    renderReview();
    renderActions();
  };

  function formatTime(seconds) {
    var m = Math.floor(seconds / 60);
    var s = seconds % 60;
    return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
  }

  function renderSummary() {
    var el = document.getElementById("results-summary");
    if (!el || !gradingResult) return;

    var r = gradingResult;

    el.innerHTML = "";

    var cards = [
      { value: r.percentage + "%", label: "Total Score" },
      { value: r.totalScore + " / " + r.totalPoints, label: "Points" },
      { value: r.tasksPerfect + " / " + r.totalTasks, label: "Tasks Perfect" },
      { value: formatTime(r.elapsed), label: "Elapsed Time" }
    ];

    cards.forEach(function (c) {
      var card = document.createElement("div");
      card.className = "results-card";
      card.innerHTML = '<div class="results-card__value">' + c.value + '</div><div class="results-card__label">' + c.label + "</div>";
      el.appendChild(card);
    });

    var typeKeys = Object.keys(r.typeAccuracy);
    if (typeKeys.length > 0) {
      typeKeys.forEach(function (type) {
        var ta = r.typeAccuracy[type];
        var pct = ta.total > 0 ? Math.round((ta.score / ta.total) * 100) : 0;
        var card = document.createElement("div");
        card.className = "results-card";
        var typeName = type.replace(/-/g, " ").replace(/\b\w/g, function (c) { return c.toUpperCase(); });
        card.innerHTML = '<div class="results-card__value" style="font-size: var(--font-size-2xl);">' + pct + '%</div><div class="results-card__label">' + typeName + '</div>';
        el.appendChild(card);
      });
    }
  }

  function renderFilters() {
    var filterBar = document.getElementById("review-filters");
    if (!filterBar) return;

    filterBar.querySelectorAll(".filter-bar__btn").forEach(function (btn) {
      btn.classList.toggle("filter-bar__btn--active", btn.getAttribute("data-filter") === currentFilter);
      btn.addEventListener("click", function () {
        currentFilter = btn.getAttribute("data-filter");
        renderFilters();
        renderReview();
      });
    });
  }

  function renderReview() {
    var list = document.getElementById("review-list");
    if (!list || !gradingResult) return;

    list.innerHTML = "";

    var filtered = gradingResult.tasks.filter(function (t) {
      if (currentFilter === "mistakes") return t.score < t.total;
      if (currentFilter === "correct") return t.score === t.total;
      return true;
    });

    if (filtered.length === 0) {
      list.innerHTML = '<div class="empty-state"><div class="empty-state__icon">✓</div><h3 class="empty-state__title">All tasks match this filter</h3></div>';
      return;
    }

    filtered.forEach(function (t) {
      var taskIdx = t._taskIdx;
      var task = gradingResult.module.tasks[taskIdx];
      var item = document.createElement("div");
      item.className = "review-item";

      var header = document.createElement("div");
      header.className = "review-item__header";

      var index = document.createElement("span");
      index.className = "review-item__index";
      index.textContent = "Task " + (taskIdx + 1);
      header.appendChild(index);

      var status = document.createElement("div");
      status.className = "review-item__status";

      var scoreBadge = document.createElement("span");
      scoreBadge.className = "badge " + (t.score === t.total ? "badge--success" : "badge--danger");
      scoreBadge.textContent = t.score + "/" + t.total;
      status.appendChild(scoreBadge);

      var typeBadge = document.createElement("span");
      typeBadge.className = "badge badge--neutral";
      typeBadge.textContent = t.taskType;
      status.appendChild(typeBadge);

      header.appendChild(status);

      header.addEventListener("click", function () {
        item.classList.toggle("review-item--expanded");
      });

      item.appendChild(header);

      var body = document.createElement("div");
      body.className = "review-item__body";

      if (task) {
        var questionEl = document.createElement("div");
        questionEl.className = "review-item__question";

        if (task.type === "transformation") {
          var promptText = task.prompt || "";
          if (task.prefix) promptText += " [" + task.prefix + "...";
          if (task.suffix) promptText += " ..." + task.suffix;
          if (task.prefix || task.suffix) promptText += "]";
          questionEl.textContent = promptText;
          if (task.keyword) {
            var kw = document.createElement("span");
            kw.className = "review-item__keyword";
            kw.textContent = task.keyword;
            questionEl.appendChild(document.createTextNode(" ("));
            questionEl.appendChild(kw);
            questionEl.appendChild(document.createTextNode(")"));
          }
        } else if (task.type === "gap-fill" || task.type === "word-formation") {
          var displayText = (task.text || "").replace(/\{(\d+)\}/g, function (_, id) {
            if (task.type === "word-formation" && task.gaps && task.gaps[id] && task.gaps[id].base) {
              return "___ (" + task.gaps[id].base + ")";
            }
            return "___";
          });
          questionEl.textContent = displayText;
        } else if (task.type === "error-correction") {
          questionEl.textContent = task.text || "";
        } else if (task.type === "word-order") {
          questionEl.textContent = task.answer && task.answer.length > 0 ? task.answer[0] : "";
        } else {
          questionEl.textContent = task.text || task.prompt || "";
        }

        body.appendChild(questionEl);
      }

      if (t.results && t.results.length > 0) {
        t.results.forEach(function (r) {
          var prefix = r.gapId !== undefined ? "Gap {" + r.gapId + "}: " : "";

          if (r.userAnswer !== undefined && r.userAnswer !== null && r.userAnswer !== "") {
            var userEl = document.createElement("div");
            userEl.className = "review-item__user-answer";
            userEl.textContent = "Your answer: " + prefix + r.userAnswer;
            body.appendChild(userEl);
          }

          var correctEl = document.createElement("div");
          correctEl.className = "review-item__correct-answers";
          var answers = r.acceptedAnswers ? r.acceptedAnswers.join(", ") : "";
          correctEl.textContent = "Correct: " + prefix + answers;
          body.appendChild(correctEl);
        });
      }

      if (task && task.type === "error-correction" && t.results && t.results[0] && !t.results[0].correct) {
        var diff = window.GrammaTrainer.Grader.wordDiff(
          task.text,
          t.results[0].acceptedAnswers[0] || "",
          { case_sensitive: task.case_sensitive !== false }
        );

        if (diff && diff.length > 0) {
          var diffDiv = document.createElement("div");
          diffDiv.className = "word-diff";
          diff.forEach(function (token) {
            var span = document.createElement("span");
            if (token.type === "del") {
              span.className = "word-diff__del";
            } else if (token.type === "ins") {
              span.className = "word-diff__ins";
            } else {
              span.className = "word-diff__unchanged";
            }
            span.textContent = token.word + " ";
            diffDiv.appendChild(span);
          });
          body.appendChild(diffDiv);
        }
      }

      var explanation = task.explanation || null;
      if (explanation) {
        var expDiv = document.createElement("div");
        expDiv.className = "review-item__explanation";
        expDiv.innerHTML = window.GrammaTrainer.Markdown.render(explanation);
        body.appendChild(expDiv);
      }

      item.appendChild(body);
      list.appendChild(item);
    });
  }

  function renderActions() {
    var retryBtn = document.getElementById("btn-retry-mistakes");
    var restartBtn = document.getElementById("btn-restart-module");
    var nextBtn = document.getElementById("btn-next-module");
    var backBtn = document.getElementById("btn-back-modules");

    if (restartBtn) {
      restartBtn.addEventListener("click", function () {
        if (currentModule) window.GrammaTrainer.App.startModule(
          window.GrammaTrainer.Loader.getModuleIndexById(currentModule.id)
        );
      }, { once: true });
    }

    if (backBtn) {
      backBtn.addEventListener("click", function () {
        window.GrammaTrainer.App.showDashboard();
      }, { once: true });
    }

    if (retryBtn && gradingResult) {
      var hasMistakes = gradingResult.tasks.some(function (t) { return t.score < t.total; });
      retryBtn.style.display = hasMistakes ? "" : "none";
      retryBtn.addEventListener("click", function () {
        if (currentModule) window.GrammaTrainer.App.startModule(
          window.GrammaTrainer.Loader.getModuleIndexById(currentModule.id)
        );
      }, { once: true });
    }

    if (nextBtn) {
      if (currentModule) {
        var idx = window.GrammaTrainer.Loader.getModuleIndexById(currentModule.id);
        var modules = window.GrammaTrainer.Loader.getModules();
        if (idx >= 0 && idx < modules.length - 1) {
          nextBtn.style.display = "";
          nextBtn.addEventListener("click", function () {
            window.GrammaTrainer.App.startModule(idx + 1);
          }, { once: true });
        } else {
          nextBtn.style.display = "none";
        }
      }
    }
  }

  Results.getResult = function () {
    return gradingResult;
  };

  window.GrammaTrainer.Results = Results;
})();
