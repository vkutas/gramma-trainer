(function () {
  "use strict";

  window.GrammaTrainer = window.GrammaTrainer || {};
  var Tasks = window.GrammaTrainer.Tasks = window.GrammaTrainer.Tasks || {};

  function WordFormation() {}

  WordFormation.render = function (container, task, options) {
    options = options || {};
    container.innerHTML = "";

    var wrapper = document.createElement("div");
    wrapper.className = "gap-fill-text";

    var html = escapeTaskHtml(task.text);

    html = html.replace(/\{(\d+)\}/g, function (_, id) {
      var gap = task.gaps && task.gaps[id] ? task.gaps[id] : null;
      if (!gap) return "{" + id + "}";

      var tag = '<input type="text" class="gap-fill-input" data-gap-id="' + id + '" autocomplete="off"' + (options.readOnly ? ' readonly' : '') + '>';
      tag += '<span class="base-word">' + escapeHtml(gap.base) + "</span>";
      return tag;
    });

    wrapper.innerHTML = html;
    container.appendChild(wrapper);

    if (options.instantCheck && !options.readOnly) {
      wrapper.querySelectorAll(".gap-fill-input").forEach(function (input) {
        input.addEventListener("input", function () {
          if (options.onChange) options.onChange();
        });
      });
    }

    container._wfWrapper = wrapper;
    container._wfTask = task;
  };

  WordFormation.getAnswer = function (container) {
    var wrapper = container._wfWrapper;
    if (!wrapper) return {};

    var answer = {};
    wrapper.querySelectorAll("[data-gap-id]").forEach(function (el) {
      var id = el.getAttribute("data-gap-id");
      answer[id] = el.value || "";
    });
    return answer;
  };

  WordFormation.setAnswer = function (container, answer) {
    var wrapper = container._wfWrapper;
    if (!wrapper || !answer) return;
    Object.keys(answer).forEach(function (id) {
      var el = wrapper.querySelector('[data-gap-id="' + id + '"]');
      if (el) el.value = answer[id] || "";
    });
  };

  WordFormation.showResult = function (container, gradingResult) {
    var wrapper = container._wfWrapper;
    if (!wrapper || !gradingResult || !gradingResult.results) return;

    gradingResult.results.forEach(function (r) {
      var el = wrapper.querySelector('[data-gap-id="' + r.gapId + '"]');
      if (!el) return;

      el.classList.remove("gap-fill-input--correct", "gap-fill-input--incorrect");

      if (r.correct) {
        el.classList.add("gap-fill-input--correct");
      } else {
        el.classList.add("gap-fill-input--incorrect");
        if (!el.value) el.value = r.acceptedAnswers[0] || "";
      }

      el.readOnly = true;
      el.classList.add("gap-fill-input--locked");
    });
  };

  WordFormation.lock = function (container) {
    var wrapper = container._wfWrapper;
    if (!wrapper) return;
    wrapper.querySelectorAll("[data-gap-id]").forEach(function (el) {
      el.readOnly = true;
    });
  };

  WordFormation.unlock = function (container) {
    var wrapper = container._wfWrapper;
    if (!wrapper) return;
    wrapper.querySelectorAll("[data-gap-id]").forEach(function (el) {
      el.readOnly = false;
    });
  };

  WordFormation.focus = function (container) {
    var wrapper = container._wfWrapper;
    if (!wrapper) return;
    var first = wrapper.querySelector('[data-gap-id="1"]');
    if (first) first.focus();
  };

  WordFormation.resetHighlighting = function (container) {
    var wrapper = container._wfWrapper;
    if (!wrapper) return;
    wrapper.querySelectorAll("[data-gap-id]").forEach(function (el) {
      el.classList.remove("gap-fill-input--correct", "gap-fill-input--incorrect", "gap-fill-input--locked");
    });
  };

  WordFormation.destroy = function (container) {
    container._wfWrapper = null;
    container._wfTask = null;
  };

  function escapeHtml(str) {
    return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function escapeTaskHtml(text) {
    return escapeHtml(text).replace(/\{(\d+)\}/g, "{$1}");
  }

  Tasks.WordFormation = WordFormation;
})();
