(function () {
  "use strict";

  window.GrammaTrainer = window.GrammaTrainer || {};

  var Dashboard = {};

  Dashboard.init = function () {
    var dropZone = document.getElementById("drop-zone");
    if (dropZone) {
      dropZone.addEventListener("dragover", function (e) {
        e.preventDefault();
        dropZone.classList.add("drop-zone--active");
      });
      dropZone.addEventListener("dragleave", function () {
        dropZone.classList.remove("drop-zone--active");
      });
      dropZone.addEventListener("drop", function (e) {
        dropZone.classList.remove("drop-zone--active");
        window.GrammaTrainer.Loader.handleDrop(e);
      });
    }

    var pickBtn = document.getElementById("btn-pick-folder");
    if (pickBtn) {
      pickBtn.addEventListener("click", function () {
        window.GrammaTrainer.Loader.pickFolder();
      });
    }

    window.GrammaTrainer.Loader.onModulesLoaded(function (modules, errors) {
      Dashboard.renderModules(modules);
      Dashboard.renderErrors(errors);
    });

    if (window.GrammaTrainer.Loader.hasModules()) {
      Dashboard.renderModules(window.GrammaTrainer.Loader.getModules());
      Dashboard.renderErrors(window.GrammaTrainer.Loader.getErrors());
    }
  };

  Dashboard.renderModules = function (modules) {
    var list = document.getElementById("module-list");
    if (!list) return;

    if (!modules || modules.length === 0) {
      list.innerHTML = '<div class="empty-state"><div class="empty-state__icon">📚</div><h3 class="empty-state__title">No modules loaded</h3><p class="empty-state__text">Choose a folder with <code>.yaml</code> or <code>.yml</code> grammar module files to get started.</p></div>';
      return;
    }

    list.innerHTML = "";
    list.className = "dashboard-grid";

    modules.forEach(function (mod, idx) {
      var lastHistory = window.GrammaTrainer.State.getLastModuleHistory(mod.id);
      var hasDraft = window.GrammaTrainer.State.hasDraft(mod.id);

      var card = document.createElement("div");
      card.className = "card card--interactive module-card";

      var header = document.createElement("div");
      header.className = "card__header";

      var title = document.createElement("h3");
      title.className = "card__title";
      title.style.fontSize = "var(--font-size-md)";
      title.textContent = mod.title || mod.id;
      header.appendChild(title);

      var meta = document.createElement("div");
      meta.className = "module-card__meta";

      if (mod.level) {
        var levelBadge = document.createElement("span");
        levelBadge.className = "module-card__badge module-card__badge--level";
        levelBadge.textContent = mod.level;
        meta.appendChild(levelBadge);
      }

      var taskCount = document.createElement("span");
      taskCount.className = "module-card__task-count";
      taskCount.textContent = mod.tasks.length + " tasks";
      meta.appendChild(taskCount);

      header.appendChild(meta);
      card.appendChild(header);

      if (mod.description) {
        var body = document.createElement("div");
        body.className = "card__body";
        body.textContent = mod.description;
        card.appendChild(body);
      }

      var footer = document.createElement("div");
      footer.className = "card__footer";

      var badges = document.createElement("div");
      badges.style.display = "flex";
      badges.style.gap = "var(--space-2)";

      if (lastHistory) {
        var doneBadge = document.createElement("span");
        doneBadge.className = "module-card__badge module-card__badge--done";
        doneBadge.textContent = lastHistory.percentage + "%";
        badges.appendChild(doneBadge);
      }

      if (hasDraft) {
        var draftBadge = document.createElement("span");
        draftBadge.className = "module-card__badge module-card__badge--pending";
        draftBadge.textContent = "In Progress";
        badges.appendChild(draftBadge);
      }

      footer.appendChild(badges);

      var progress = document.createElement("div");
      progress.style.flex = "1";
      progress.style.padding = "0 var(--space-2)";
      if (lastHistory) {
        var bar = document.createElement("div");
        bar.className = "progress-bar";
        var fill = document.createElement("div");
        fill.className = "progress-bar__fill progress-bar__fill--success";
        fill.style.width = lastHistory.percentage + "%";
        bar.appendChild(fill);
        progress.appendChild(bar);
      }
      footer.appendChild(progress);

      card.appendChild(footer);

      card.addEventListener("click", (function (moduleIndex) {
        return function () {
          window.GrammaTrainer.App.startModule(moduleIndex);
        };
      })(idx));

      list.appendChild(card);
    });
  };

  Dashboard.renderErrors = function (errors) {
    var banner = document.getElementById("banner-validation");
    var list = document.getElementById("banner-validation-list");

    if (!banner || !list) return;

    if (!errors || errors.length === 0) {
      banner.classList.add("hidden");
      return;
    }

    banner.classList.remove("hidden");
    list.innerHTML = "";
    errors.forEach(function (err) {
      var li = document.createElement("li");
      li.textContent = err;
      list.appendChild(li);
    });
  };

  Dashboard.show = function () {
    document.querySelectorAll(".view").forEach(function (v) {
      v.classList.remove("view--active");
    });
    var view = document.getElementById("view-dashboard");
    if (view) view.classList.add("view--active");

    var badge = document.getElementById("module-badge");
    if (badge) badge.classList.add("hidden");

    window.GrammaTrainer.Runner.stop();
  };

  window.GrammaTrainer.Dashboard = Dashboard;
})();
