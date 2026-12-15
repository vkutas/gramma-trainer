(function () {
  "use strict";

  window.GrammaTrainer = window.GrammaTrainer || {};
  var Tasks = window.GrammaTrainer.Tasks = window.GrammaTrainer.Tasks || {};

  function GapFill() {}

  GapFill.render = function (container, task, options) {
    options = options || {};
    container.innerHTML = "";

    var wrapper = document.createElement("div");
    wrapper.className = "gap-fill-text";

    var html = escapeTaskHtml(task.text);
    var inputMap = {};

    html = html.replace(/\{(\d+)\}/g, function (_, id) {
      var gap = task.gaps && task.gaps[id] ? task.gaps[id] : null;
      if (!gap) return "{" + id + "}";

      var tag;
      if (gap.choices) {
        tag = '<select class="gap-fill-select" data-gap-id="' + id + '"' + (options.readOnly ? ' disabled' : '') + '>';
        tag += '<option value="">---</option>';
        gap.choices.forEach(function (choice) {
          tag += '<option value="' + escapeAttr(choice) + '">' + escapeHtml(choice) + '</option>';
        });
        tag += '</select>';
      } else {
        tag = '<input type="text" class="gap-fill-input" data-gap-id="' + id + '" autocomplete="off"' + (options.readOnly ? ' readonly' : '') + '>';
      }

      if (gap.hint) {
        tag += '<span class="hint-label">(' + escapeHtml(gap.hint) + ")</span>";
      }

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
      wrapper.querySelectorAll(".gap-fill-select").forEach(function (select) {
        select.addEventListener("change", function () {
          if (options.onChange) options.onChange();
        });
      });
    }

    container._gapFillWrapper = wrapper;
    container._gapFillTask = task;
  };

  GapFill.getAnswer = function (container) {
    var wrapper = container._gapFillWrapper;
    if (!wrapper) return {};

    var answer = {};
    wrapper.querySelectorAll("[data-gap-id]").forEach(function (el) {
      var id = el.getAttribute("data-gap-id");
      answer[id] = el.value || "";
    });
    return answer;
  };

  GapFill.setAnswer = function (container, answer) {
    var wrapper = container._gapFillWrapper;
    if (!wrapper || !answer) return;
    Object.keys(answer).forEach(function (id) {
      var el = wrapper.querySelector('[data-gap-id="' + id + '"]');
      if (el) el.value = answer[id] || "";
    });
  };

  GapFill.showResult = function (container, gradingResult) {
    var wrapper = container._gapFillWrapper;
    if (!wrapper || !gradingResult || !gradingResult.results) return;

    gradingResult.results.forEach(function (r) {
      var el = wrapper.querySelector('[data-gap-id="' + r.gapId + '"]');
      if (!el) return;

      el.classList.remove("gap-fill-input--correct", "gap-fill-input--incorrect",
        "gap-fill-select--correct", "gap-fill-select--incorrect");

      if (r.correct) {
        el.classList.add(el.tagName === "SELECT" ? "gap-fill-select--correct" : "gap-fill-input--correct");
      } else {
        el.classList.add(el.tagName === "SELECT" ? "gap-fill-select--incorrect" : "gap-fill-input--incorrect");
        if (!el.value) el.value = r.acceptedAnswers[0] || "";
      }

      if (el.tagName === "INPUT") {
        el.readOnly = true;
      } else {
        el.disabled = true;
      }
      el.classList.add("gap-fill-input--locked");
    });
  };

  GapFill.lock = function (container) {
    var wrapper = container._gapFillWrapper;
    if (!wrapper) return;
    wrapper.querySelectorAll("[data-gap-id]").forEach(function (el) {
      if (el.tagName === "INPUT") el.readOnly = true;
      else el.disabled = true;
    });
  };

  GapFill.unlock = function (container) {
    var wrapper = container._gapFillWrapper;
    if (!wrapper) return;
    wrapper.querySelectorAll("[data-gap-id]").forEach(function (el) {
      if (el.tagName === "INPUT") el.readOnly = false;
      else el.disabled = false;
    });
  };

  GapFill.focus = function (container) {
    var wrapper = container._gapFillWrapper;
    if (!wrapper) return;
    var first = wrapper.querySelector('[data-gap-id="1"]');
    if (first) first.focus();
  };

  GapFill.resetHighlighting = function (container) {
    var wrapper = container._gapFillWrapper;
    if (!wrapper) return;
    wrapper.querySelectorAll("[data-gap-id]").forEach(function (el) {
      el.classList.remove("gap-fill-input--correct", "gap-fill-input--incorrect",
        "gap-fill-select--correct", "gap-fill-select--incorrect", "gap-fill-input--locked");
    });
  };

  GapFill.destroy = function (container) {
    container._gapFillWrapper = null;
    container._gapFillTask = null;
  };

  function escapeHtml(str) {
    return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function escapeAttr(str) {
    return String(str).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function escapeTaskHtml(text) {
    return escapeHtml(text).replace(/\{(\d+)\}/g, "{$1}");
  }

  Tasks.GapFill = GapFill;
})();
