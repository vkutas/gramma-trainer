(function () {
  "use strict";

  window.GrammaTrainer = window.GrammaTrainer || {};
  var Tasks = window.GrammaTrainer.Tasks = window.GrammaTrainer.Tasks || {};

  function escapeHtml(str) {
    return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function renderDiff(diff) {
    if (!diff || diff.length === 0) return "";
    var html = '<div class="word-diff">';
    diff.forEach(function (token) {
      if (token.type === "del") {
        html += '<span class="word-diff__del">' + escapeHtml(token.word) + "</span> ";
      } else if (token.type === "ins") {
        html += '<span class="word-diff__ins">' + escapeHtml(token.word) + "</span> ";
      } else {
        html += '<span class="word-diff__unchanged">' + escapeHtml(token.word) + "</span> ";
      }
    });
    html += "</div>";
    return html;
  }

  function ErrorCorrection() {}

  ErrorCorrection.render = function (container, task, options) {
    options = options || {};
    container.innerHTML = "";

    var original = document.createElement("div");
    original.className = "error-correction-text";
    original.textContent = task.text;
    container.appendChild(original);

    var input = document.createElement("textarea");
    input.className = "error-correction-input";
    input.value = task.text;
    input.rows = Math.max(2, Math.ceil(task.text.length / 60));
    input.autocomplete = "off";
    if (options.readOnly) input.readOnly = true;
    container.appendChild(input);

    var actions = document.createElement("div");
    actions.className = "error-correction-actions";

    var resetBtn = document.createElement("button");
    resetBtn.className = "btn btn--ghost btn--sm";
    resetBtn.textContent = "Reset";
    resetBtn.addEventListener("click", function () {
      input.value = task.text;
      var diffEl = container.querySelector(".word-diff");
      if (diffEl) diffEl.remove();
      container._hasDiff = false;
      if (options.onChange) options.onChange();
    });
    actions.appendChild(resetBtn);

    container.appendChild(actions);
    container._ecInput = input;
    container._ecOriginal = task.text;
    container._ecTask = task;
    container._hasDiff = false;

    if (!options.readOnly) {
      input.addEventListener("input", function () {
        if (options.onChange) options.onChange();
      });
    }
  };

  ErrorCorrection.getAnswer = function (container) {
    var input = container._ecInput;
    return input ? input.value : "";
  };

  ErrorCorrection.setAnswer = function (container, answer) {
    var input = container._ecInput;
    if (input) input.value = answer || "";
  };

  ErrorCorrection.showResult = function (container, gradingResult) {
    var input = container._ecInput;
    if (!input || !gradingResult || !gradingResult.results || !gradingResult.results[0]) return;

    var r = gradingResult.results[0];
    input.classList.remove("error-correction-input--correct", "error-correction-input--incorrect");

    var originalEl = container.querySelector(".error-correction-text");
    var diffEl = container.querySelector(".word-diff");

    if (!r.correct) {
      input.classList.add("error-correction-input--incorrect");
      if (originalEl) originalEl.classList.remove("error-correction-text--correct");

      if (!container._hasDiff) {
        var original = container._ecOriginal;
        var corrected = r.acceptedAnswers[0] || "";
        var diff = window.GrammaTrainer.Grader.wordDiff(original, corrected, {
          case_sensitive: container._ecTask && container._ecTask.case_sensitive
        });

        if (diffEl) diffEl.remove();
        var diffHTML = renderDiff(diff);
        if (diffHTML) {
          var temp = document.createElement("div");
          temp.innerHTML = diffHTML;
          container.appendChild(temp.firstChild);
          container._hasDiff = true;
        }
      }
    } else {
      input.classList.add("error-correction-input--correct");
      if (originalEl) originalEl.classList.add("error-correction-text--correct");
      if (diffEl) diffEl.remove();
      container._hasDiff = false;
    }

    input.readOnly = true;
  };

  ErrorCorrection.lock = function (container) {
    if (container._ecInput) container._ecInput.readOnly = true;
    var resetBtn = container.querySelector(".btn");
    if (resetBtn) resetBtn.style.display = "none";
  };

  ErrorCorrection.unlock = function (container) {
    if (container._ecInput) container._ecInput.readOnly = false;
    var resetBtn = container.querySelector(".btn");
    if (resetBtn) resetBtn.style.display = "";
  };

  ErrorCorrection.focus = function (container) {
    if (container._ecInput) container._ecInput.focus();
  };

  ErrorCorrection.resetHighlighting = function (container) {
    var input = container._ecInput;
    if (input) {
      input.classList.remove("error-correction-input--correct", "error-correction-input--incorrect");
    }
    var originalEl = container.querySelector(".error-correction-text");
    if (originalEl) originalEl.classList.remove("error-correction-text--correct");
    var diffEl = container.querySelector(".word-diff");
    if (diffEl) diffEl.remove();
    container._hasDiff = false;
  };

  ErrorCorrection.destroy = function (container) {
    container._ecInput = null;
    container._ecOriginal = null;
    container._ecTask = null;
    container._hasDiff = false;
  };

  Tasks.ErrorCorrection = ErrorCorrection;
})();
