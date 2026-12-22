(function () {
  "use strict";

  window.GrammaTrainer = window.GrammaTrainer || {};

  var taskRenderers = {
    "gap-fill": "GapFill",
    "word-formation": "WordFormation",
    "transformation": "Transformation",
    "error-correction": "ErrorCorrection",
    "word-order": "WordOrder"
  };

  function getRenderer(taskType) {
    var name = taskRenderers[taskType];
    if (name && window.GrammaTrainer.Tasks[name]) {
      return window.GrammaTrainer.Tasks[name];
    }
    return null;
  }

  var Runner = {};
  var currentModule = null;
  var taskIndex = 0;
  var userAnswers = {};
  var taskResults = {};
  var instantCheck = false;
  var instantCheckLocked = false;
  var locked = false;
  var timerInterval = null;
  var startTime = 0;
  var elapsedSeconds = 0;

  function getAnswerKey(taskIdx) {
    return "task_" + taskIdx;
  }

  function saveAnswer(taskIdx) {
    if (!currentModule) return;
    var task = currentModule.tasks[taskIdx];
    if (!task) return;
    var renderer = getRenderer(task.type);
    var container = document.getElementById("task-container");
    var body = container && container._bodyEl;
    if (!body) {
      body = container && container.querySelector(".task-body");
    }
    if (renderer && body) {
      userAnswers[getAnswerKey(taskIdx)] = renderer.getAnswer(body);
    }
  }

  function restoreAnswer(taskIdx) {
    if (!currentModule) return;
    var saved = userAnswers[getAnswerKey(taskIdx)];
    var task = currentModule.tasks[taskIdx];
    if (!task || !saved) return;
    var renderer = getRenderer(task.type);
    var container = document.getElementById("task-container");
    var body = container && container._bodyEl;
    if (!body) {
      body = container && container.querySelector(".task-body");
    }
    if (renderer && body) {
      renderer.setAnswer(body, saved);
    }
  }

  Runner.start = function (module, startTaskIndex) {
    currentModule = module;
    taskIndex = typeof startTaskIndex === "number" ? startTaskIndex : 0;
    userAnswers = {};
    taskResults = {};
    locked = false;
    instantCheck = false;
    elapsedSeconds = 0;
    startTime = Date.now();

    var draft = window.GrammaTrainer.State.getDraft(module.id);
    if (draft && draft.answers) {
      userAnswers = draft.answers;
      taskIndex = draft.taskIndex || 0;
      if (draft.instantCheck) {
        instantCheck = true;
      }
    }

    instantCheckLocked = taskIndex > 0;

    drawProgressStrip();
    renderTask();
    startTimer();
    updateNavButtons();

    var instCheckEl = document.getElementById("toggle-instant-check-input");
    if (instCheckEl) instCheckEl.checked = instantCheck;
    updateInstantCheckLock();
  };

  function updateInstantCheckLock() {
    var input = document.getElementById("toggle-instant-check-input");
    var label = document.getElementById("toggle-instant-check");
    if (input) input.disabled = instantCheckLocked;
    if (label) {
      label.style.opacity = instantCheckLocked ? "0.5" : "";
      label.style.cursor = instantCheckLocked ? "not-allowed" : "pointer";
      label.title = instantCheckLocked ? "Instant Check can only be changed when starting a module" : "";
    }
  }

  function navigateTo(idx) {
    if (!currentModule || idx < 0 || idx >= currentModule.tasks.length) return;
    saveAnswer(taskIndex);
    taskIndex = idx;
    instantCheckLocked = true;
    updateInstantCheckLock();
    persistDraft();
    renderTask();
    updateNavButtons();
  }

  function renderTask() {
    if (!currentModule) return;
    var task = currentModule.tasks[taskIndex];
    if (!task) return;

    var container = document.getElementById("task-container");
    if (!container) return;

    var renderer = getRenderer(task.type);
    if (renderer) renderer.destroy(container);

    container.innerHTML = "";
    container._bodyEl = null;

    var header = document.createElement("div");
    header.className = "task-header";

    var info = document.createElement("div");
    info.className = "task-header__info";

    var typeBadge = document.createElement("div");
    typeBadge.className = "task-header__type";
    typeBadge.textContent = task.type;
    info.appendChild(typeBadge);

    var instruction = document.createElement("div");
    instruction.className = "task-header__instruction";
    instruction.textContent = task.instruction || "";
    info.appendChild(instruction);

    header.appendChild(info);
    container.appendChild(header);

    var body = document.createElement("div");
    body.className = "task-body";
    container.appendChild(body);

    if (renderer) {
      renderer.render(body, task, {
        readOnly: false,
        instantCheck: false,
        onChange: function () {
          saveDraft();
        }
      });
      restoreAnswer(taskIndex);
      if (renderer.focus) {
        renderer.focus(body);
      }
    } else {
      body.textContent = "Unsupported task type: " + task.type;
    }

    container._bodyEl = body;

    var result = taskResults[getAnswerKey(taskIndex)];
    if (result) {
      if (renderer) renderer.showResult(body, result);
    }

    drawProgressStrip();
    updateNavButtons();
  }

  function doInstantCheck() {
    if (!currentModule) return;
    var task = currentModule.tasks[taskIndex];
    if (!task) return;

    var renderer = getRenderer(task.type);
    var container = document.getElementById("task-container");
    var body = container && container._bodyEl;
    if (!body) body = container && container.querySelector(".task-body");
    if (!renderer || !body) return;

    saveAnswer(taskIndex);
    renderer.resetHighlighting(body);

    var answer = userAnswers[getAnswerKey(taskIndex)];
    var options = {
      case_sensitive: task.case_sensitive || false,
      strict_punctuation: task.strict_punctuation || false
    };
    var result = window.GrammaTrainer.Grader.gradeTask(task, answer, options);
    taskResults[getAnswerKey(taskIndex)] = result;

    if (renderer.showResult) {
      renderer.showResult(body, result);
    }

    showExplanation(task, body);

    if (result) {
      drawProgressStrip();
    }
  }

  function showExplanation(task, body) {
    if (!body) return;

    var existing = body.querySelector(".task-explanation");
    if (existing) existing.remove();

    var parts = [];
    if (task.explanation) {
      parts.push(task.explanation);
    }
    if ((task.type === "gap-fill" || task.type === "word-formation") && task.gaps) {
      (task.gapOrder || Object.keys(task.gaps)).forEach(function (id) {
        var gap = task.gaps[id];
        if (gap && gap.explanation) {
          parts.push("**Gap {" + id + "}**: " + gap.explanation);
        }
      });
    }

    if (parts.length === 0) return;

    var div = document.createElement("div");
    div.className = "task-explanation review-item__explanation";
    div.style.marginTop = "var(--space-4)";
    div.innerHTML = window.GrammaTrainer.Markdown.render(parts.join("\n\n"));
    body.appendChild(div);
  }

  function startTimer() {
    stopTimer();
    startTime = Date.now() - elapsedSeconds * 1000;
    timerInterval = setInterval(function () {
      elapsedSeconds = Math.floor((Date.now() - startTime) / 1000);
      updateTimerDisplay();
    }, 1000);
  }

  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  function updateTimerDisplay() {
    var el = document.getElementById("timer");
    if (!el) return;
    var m = Math.floor(elapsedSeconds / 60);
    var s = elapsedSeconds % 60;
    el.textContent = (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
  }

  function saveDraft() {
    if (!currentModule) return;
    saveAnswer(taskIndex);
    persistDraft();
  }

  function persistDraft() {
    if (!currentModule) return;
    window.GrammaTrainer.State.saveDraft(currentModule.id, {
      answers: userAnswers,
      taskIndex: taskIndex,
      elapsedSeconds: elapsedSeconds,
      instantCheck: instantCheck
    });
  }

  function drawProgressStrip() {
    var strip = document.getElementById("progress-strip");
    if (!strip || !currentModule) return;

    strip.innerHTML = "";

    currentModule.tasks.forEach(function (_, idx) {
      var pill = document.createElement("button");
      pill.className = "progress-strip__pill";
      pill.textContent = idx + 1;

      var key = getAnswerKey(idx);
      var result = taskResults[key];

      if (result && idx !== taskIndex) {
        if (result.results && result.results.every(function (r) { return r.correct; })) {
          pill.classList.add("progress-strip__pill--correct");
        } else if (result.results && result.results.some(function (r) { return r.correct === false; })) {
          pill.classList.add("progress-strip__pill--incorrect");
        } else {
          pill.classList.add("progress-strip__pill--answered");
        }
      } else if (userAnswers[key] && !isAnswerEmpty(userAnswers[key])) {
        pill.classList.add("progress-strip__pill--answered");
      }

      if (idx === taskIndex) {
        pill.classList.add("progress-strip__pill--current");
      }

      pill.addEventListener("click", (function (targetIdx) {
        return function () {
          navigateTo(targetIdx);
        };
      })(idx));

      strip.appendChild(pill);
    });
  }

  function isAnswerEmpty(answer) {
    if (typeof answer === "string") return answer.trim() === "";
    if (typeof answer === "object" && answer !== null) {
      return Object.values(answer).every(function (v) { return !v || String(v).trim() === ""; });
    }
    return true;
  }

  function updateNavButtons() {
    var btnPrev = document.getElementById("btn-prev");
    var btnNext = document.getElementById("btn-next");
    var btnFinish = document.getElementById("btn-finish");

    if (!currentModule) return;

    if (btnPrev) btnPrev.disabled = (taskIndex === 0);
    if (btnNext) btnNext.textContent = taskIndex < currentModule.tasks.length - 1 ? "Next →" : "Finish →";
    if (btnFinish) btnFinish.style.display = taskIndex === currentModule.tasks.length - 1 ? "" : "none";
  }

  Runner.next = function () {
    if (!currentModule) return;

    if (taskIndex < currentModule.tasks.length - 1) {
      navigateTo(taskIndex + 1);
      return;
    }

    var checkUnanswered = function (cb) {
      for (var i = 0; i < currentModule.tasks.length; i++) {
        var key = getAnswerKey(i);
        if (!userAnswers[key] || isAnswerEmpty(userAnswers[key])) {
          return true;
        }
      }
      return false;
    };

    if (checkUnanswered()) {
      var modalEl = document.getElementById("modal-confirm");
      var titleEl = document.getElementById("modal-confirm-title");
      var bodyEl = document.getElementById("modal-confirm-body");
      var footerEl = document.getElementById("modal-confirm-footer");

      if (modalEl && titleEl && bodyEl && footerEl) {
        titleEl.textContent = "Unanswered Tasks";
        bodyEl.textContent = "Some tasks have no answers. Are you sure you want to finish and grade the module?";
        footerEl.innerHTML = "";

        var cancelBtn = document.createElement("button");
        cancelBtn.className = "btn btn--ghost btn--sm";
        cancelBtn.textContent = "Keep Working";
        cancelBtn.addEventListener("click", function () {
          modalEl.classList.remove("modal--open");
        });
        footerEl.appendChild(cancelBtn);

        var confirmBtn = document.createElement("button");
        confirmBtn.className = "btn btn--primary btn--sm";
        confirmBtn.textContent = "Finish & Grade";
        confirmBtn.addEventListener("click", function () {
          modalEl.classList.remove("modal--open");
          finishModule();
        });
        footerEl.appendChild(confirmBtn);

        modalEl.classList.add("modal--open");
        return;
      }
    }

    finishModule();
  };

  function finishModule() {
    if (!currentModule) return;
    saveAnswer(taskIndex);
    stopTimer();
    window.GrammaTrainer.State.clearDraft(currentModule.id);
    window.GrammaTrainer.App.showResults(currentModule, userAnswers, taskResults, elapsedSeconds);
  }

  Runner.handleEnter = function () {
    if (!currentModule) return;

    if (instantCheck) {
      var key = getAnswerKey(taskIndex);
      if (!taskResults[key]) {
        doInstantCheck();
      } else {
        Runner.next();
      }
    } else {
      Runner.next();
    }
  };

  Runner.previous = function () {
    if (!currentModule || taskIndex === 0) return;
    navigateTo(taskIndex - 1);
  };

  Runner.goToTask = function (idx) {
    navigateTo(idx);
  };

  Runner.setInstantCheck = function (value) {
    instantCheck = !!value;
  };

  Runner.showNotes = function () {
    if (!currentModule || !currentModule.notes) return;

    var drawer = document.getElementById("drawer-notes");
    var body = document.getElementById("drawer-notes-body");
    if (!drawer || !body) return;

    var html = window.GrammaTrainer.Markdown.render(currentModule.notes);
    body.innerHTML = html;
    drawer.classList.add("drawer--open");
  };

  Runner.hideNotes = function () {
    var drawer = document.getElementById("drawer-notes");
    if (drawer) drawer.classList.remove("drawer--open");
  };

  Runner.getElapsed = function () {
    return elapsedSeconds;
  };

  Runner.stop = function () {
    stopTimer();
    if (currentModule) {
      saveDraft();
    }
    var taskContainer = document.getElementById("task-container");
    if (taskContainer && currentModule) {
      currentModule.tasks.forEach(function (task) {
        var renderer = getRenderer(task.type);
        if (renderer) renderer.destroy(taskContainer);
      });
      taskContainer.innerHTML = "";
      taskContainer._bodyEl = null;
    }
    currentModule = null;
    taskIndex = 0;
    userAnswers = {};
    taskResults = {};
    elapsedSeconds = 0;
    locked = false;
    instantCheck = false;
    instantCheckLocked = false;
    updateInstantCheckLock();
    drawProgressStrip();
  };

  Runner.getModule = function () {
    return currentModule;
  };

  window.GrammaTrainer.Runner = Runner;
})();
