(function () {
  "use strict";

  window.GrammaTrainer = window.GrammaTrainer || {};
  var Tasks = window.GrammaTrainer.Tasks = window.GrammaTrainer.Tasks || {};

  function escapeHtml(str) {
    return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function Transformation() {}

  Transformation.render = function (container, task, options) {
    options = options || {};
    container.innerHTML = "";

    if (task.keyword) {
      var kw = document.createElement("div");
      kw.className = "transformation-keyword";
      kw.textContent = task.keyword;
      container.appendChild(kw);
    }

    var prompt = document.createElement("div");
    prompt.className = "transformation-prompt";
    prompt.textContent = task.prompt;
    container.appendChild(prompt);

    var line = document.createElement("div");
    line.className = "transformation-answer-line";

    if (task.prefix) {
      var prefix = document.createElement("span");
      prefix.className = "transformation-prefix";
      prefix.textContent = task.prefix + " ";
      line.appendChild(prefix);
    }

    var input = document.createElement("input");
    input.type = "text";
    input.className = "transformation-input";
    input.autocomplete = "off";
    if (options.readOnly) input.readOnly = true;
    line.appendChild(input);

    if (task.suffix) {
      var suffix = document.createElement("span");
      suffix.className = "transformation-suffix";
      suffix.textContent = " " + task.suffix;
      line.appendChild(suffix);
    }

    container.appendChild(line);
    container._tfInput = input;

    if (options.instantCheck && !options.readOnly) {
      input.addEventListener("input", function () {
        if (options.onChange) options.onChange();
      });
    }
  };

  Transformation.getAnswer = function (container) {
    var input = container._tfInput;
    return input ? input.value : "";
  };

  Transformation.setAnswer = function (container, answer) {
    var input = container._tfInput;
    if (input) input.value = answer || "";
  };

  Transformation.showResult = function (container, gradingResult) {
    var input = container._tfInput;
    if (!input || !gradingResult || !gradingResult.results || !gradingResult.results[0]) return;

    var r = gradingResult.results[0];
    input.classList.remove("transformation-input--correct", "transformation-input--incorrect");

    if (r.correct) {
      input.classList.add("transformation-input--correct");
    } else {
      input.classList.add("transformation-input--incorrect");
      if (!input.value) input.value = r.acceptedAnswers[0] || "";
    }

    input.readOnly = true;
  };

  Transformation.lock = function (container) {
    if (container._tfInput) container._tfInput.readOnly = true;
  };

  Transformation.unlock = function (container) {
    if (container._tfInput) container._tfInput.readOnly = false;
  };

  Transformation.focus = function (container) {
    if (container._tfInput) container._tfInput.focus();
  };

  Transformation.resetHighlighting = function (container) {
    var input = container._tfInput;
    if (input) {
      input.classList.remove("transformation-input--correct", "transformation-input--incorrect");
    }
  };

  Transformation.destroy = function (container) {
    container._tfInput = null;
  };

  Tasks.Transformation = Transformation;
})();
