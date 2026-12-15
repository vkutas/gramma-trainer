(function () {
  "use strict";

  window.GrammaTrainer = window.GrammaTrainer || {};

  var App = {};

  App.init = function () {
    window.GrammaTrainer.State.init();

    window.GrammaTrainer.Dashboard.init();

    var btnTheme = document.getElementById("btn-theme");
    var btnThemeIcon = document.getElementById("btn-theme-icon");
    if (btnTheme && btnThemeIcon) {
      updateThemeIcon();
      btnTheme.addEventListener("click", function () {
        var current = window.GrammaTrainer.State.getTheme();
        var next;
        if (current === "auto") next = "light";
        else if (current === "light") next = "dark";
        else next = "auto";
        window.GrammaTrainer.State.setTheme(next);
        updateThemeIcon();
      });
    }

    var btnNotes = document.getElementById("btn-notes");
    if (btnNotes) {
      btnNotes.addEventListener("click", function () {
        window.GrammaTrainer.Runner.showNotes();
      });
    }

    var drawerBackdrop = document.getElementById("drawer-notes-backdrop");
    var btnCloseNotes = document.getElementById("btn-close-notes");
    if (drawerBackdrop) drawerBackdrop.addEventListener("click", function () { window.GrammaTrainer.Runner.hideNotes(); });
    if (btnCloseNotes) btnCloseNotes.addEventListener("click", function () { window.GrammaTrainer.Runner.hideNotes(); });

    var btnCloseModal = document.getElementById("btn-close-modal");
    var modalConfirm = document.getElementById("modal-confirm");
    if (btnCloseModal && modalConfirm) {
      btnCloseModal.addEventListener("click", function () { modalConfirm.classList.remove("modal--open"); });
    }
    if (modalConfirm) {
      modalConfirm.querySelector(".modal__backdrop").addEventListener("click", function () {
        modalConfirm.classList.remove("modal--open");
      });
    }

    var btnNext = document.getElementById("btn-next");
    var btnPrev = document.getElementById("btn-prev");
    var btnFinish = document.getElementById("btn-finish");

    if (btnNext) btnNext.addEventListener("click", function () { window.GrammaTrainer.Runner.next(); });
    if (btnPrev) btnPrev.addEventListener("click", function () { window.GrammaTrainer.Runner.previous(); });
    if (btnFinish) btnFinish.addEventListener("click", function () { window.GrammaTrainer.Runner.next(); });

    var instCheckInput = document.getElementById("toggle-instant-check-input");
    if (instCheckInput) {
      instCheckInput.addEventListener("change", function () {
        window.GrammaTrainer.Runner.setInstantCheck(instCheckInput.checked);
      });
    }

    var btnBackDashboard = document.getElementById("btn-back-dashboard");
    if (btnBackDashboard) {
      btnBackDashboard.addEventListener("click", function () {
        window.GrammaTrainer.Runner.stop();
        window.GrammaTrainer.App.showDashboard();
      });
    }

    setupKeyboardShortcuts();
  };

  function updateThemeIcon() {
    var icon = document.getElementById("btn-theme-icon");
    if (!icon) return;
    var theme = window.GrammaTrainer.State.getResolvedTheme();
    icon.textContent = theme === "dark" ? "☾" : "☀";
  }

  function setupKeyboardShortcuts() {
    document.addEventListener("keydown", function (e) {
      var runnerView = document.getElementById("view-runner");
      var runnerActive = runnerView && runnerView.classList.contains("view--active");

      if (e.key === "Enter" && runnerActive) {
        e.preventDefault();
        window.GrammaTrainer.Runner.handleEnter();
        return;
      }

      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.target.tagName === "SELECT") {
        return;
      }

      if (e.key === "Escape") {
        window.GrammaTrainer.Runner.hideNotes();
        var modal = document.getElementById("modal-confirm");
        if (modal) modal.classList.remove("modal--open");
        var resume = document.getElementById("modal-resume");
        if (resume) resume.classList.remove("modal--open");
        return;
      }

      if (!runnerActive) return;

      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        window.GrammaTrainer.Runner.next();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        window.GrammaTrainer.Runner.previous();
      }
    });
  }

  App.startModule = function (moduleIndex) {
    var modules = window.GrammaTrainer.Loader.getModules();
    if (moduleIndex < 0 || moduleIndex >= modules.length) return;

    var module = modules[moduleIndex];

    if (window.GrammaTrainer.State.hasDraft(module.id)) {
      showResumeModal(module, moduleIndex);
      return;
    }

    startModuleRunner(module, moduleIndex);
  };

  function showResumeModal(module, moduleIndex) {
    var modal = document.getElementById("modal-resume");
    var nameEl = document.getElementById("resume-module-name");
    var btnYes = document.getElementById("btn-resume-yes");
    var btnNo = document.getElementById("btn-resume-no");
    var btnClose = document.getElementById("btn-close-resume");

    if (!modal || !nameEl || !btnYes || !btnNo || !btnClose) {
      startModuleRunner(module, moduleIndex);
      return;
    }

    nameEl.textContent = module.title || module.id;

    var handler = function (resume) {
      modal.classList.remove("modal--open");
      btnYes.removeEventListener("click", yesH);
      btnNo.removeEventListener("click", noH);
      btnClose.removeEventListener("click", closeH);

      if (resume) {
        startModuleRunner(module, moduleIndex, true);
      } else {
        window.GrammaTrainer.State.clearDraft(module.id);
        startModuleRunner(module, moduleIndex);
      }
    };

    var yesH = function () { handler(true); };
    var noH = function () { handler(false); };
    var closeH = function () { handler(false); };

    btnYes.addEventListener("click", yesH);
    btnNo.addEventListener("click", noH);
    btnClose.addEventListener("click", closeH);

    modal.classList.add("modal--open");
  }

  function startModuleRunner(module, moduleIndex, resumeDraft) {
    document.querySelectorAll(".view").forEach(function (v) {
      v.classList.remove("view--active");
    });
    document.getElementById("view-runner").classList.add("view--active");

    var badge = document.getElementById("module-badge");
    if (badge) {
      badge.textContent = module.title || module.id;
      badge.classList.remove("hidden");
    }

    var notesBtn = document.getElementById("btn-notes");
    if (notesBtn) {
      if (module.notes) {
        notesBtn.classList.remove("hidden");
      } else {
        notesBtn.classList.add("hidden");
      }
    }

    var backBtn = document.getElementById("btn-back-dashboard");
    if (backBtn) backBtn.classList.remove("hidden");

    var draft = window.GrammaTrainer.State.getDraft(module.id);
    var startIdx = 0;
    if (resumeDraft && draft) {
      startIdx = draft.taskIndex || 0;
    }

    window.GrammaTrainer.Runner.start(module, startIdx);
  }

  App.showDashboard = function () {
    window.GrammaTrainer.Runner.stop();
    window.GrammaTrainer.Dashboard.show();

    var badge = document.getElementById("module-badge");
    if (badge) badge.classList.add("hidden");

    var notesBtn = document.getElementById("btn-notes");
    if (notesBtn) notesBtn.classList.add("hidden");

    var backBtn = document.getElementById("btn-back-dashboard");
    if (backBtn) backBtn.classList.add("hidden");

    var timerEl = document.getElementById("timer");
    if (timerEl) timerEl.textContent = "00:00";

    var progressStrip = document.getElementById("progress-strip");
    if (progressStrip) progressStrip.innerHTML = "";
  };

  App.showResults = function (module, userAnswers, taskResults, elapsedSeconds) {
    var resultsView = window.GrammaTrainer.Results;

    resultsView.show(module, userAnswers, taskResults, elapsedSeconds);

    document.querySelectorAll(".view").forEach(function (v) {
      v.classList.remove("view--active");
    });
    document.getElementById("view-results").classList.add("view--active");

    var notesBtn = document.getElementById("btn-notes");
    if (notesBtn) notesBtn.classList.add("hidden");

    var backBtn = document.getElementById("btn-back-dashboard");
    if (backBtn) backBtn.classList.remove("hidden");
  };

  App.getCurrentView = function () {
    var el = document.querySelector(".view--active");
    if (!el) return null;
    if (el.id === "view-dashboard") return "dashboard";
    if (el.id === "view-runner") return "runner";
    if (el.id === "view-results") return "results";
    return null;
  };

  window.GrammaTrainer.App = App;

  document.addEventListener("DOMContentLoaded", function () {
    window.GrammaTrainer.App.init();
  });
})();
