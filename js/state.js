(function () {
  "use strict";

  window.GrammaTrainer = window.GrammaTrainer || {};

  var STORAGE_KEY = "grammatrainer";

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function save(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (_) {
      /* localStorage full or unavailable */
    }
  }

  function mergeDefaults(data) {
    if (!data.theme) {
      data.theme = "auto";
    }
    if (!data.history) {
      data.history = [];
    }
    if (!data.drafts) {
      data.drafts = {};
    }
    if (!data.modules) {
      data.modules = [];
    }
    return data;
  }

  var store = mergeDefaults(load());

  function persist() {
    save(store);
  }

  function resolveTheme(pref) {
    if (pref === "light" || pref === "dark") {
      return pref;
    }
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      return "dark";
    }
    return "light";
  }

  function applyTheme(theme) {
    var resolved = resolveTheme(theme);
    document.documentElement.setAttribute("data-theme", resolved);
    return resolved;
  }

  var State = {
    getTheme: function () {
      return store.theme;
    },

    setTheme: function (theme) {
      store.theme = theme;
      persist();
      applyTheme(theme);
    },

    getResolvedTheme: function () {
      return resolveTheme(store.theme);
    },

    getHistory: function () {
      return store.history.slice();
    },

    addHistory: function (entry) {
      store.history.push(Object.assign({}, entry, {
        completedAt: Date.now()
      }));
      persist();
    },

    getModuleHistory: function (moduleId) {
      return store.history.filter(function (h) {
        return h.moduleId === moduleId;
      });
    },

    getLastModuleHistory: function (moduleId) {
      var entries = store.history.filter(function (h) {
        return h.moduleId === moduleId;
      });
      return entries.length > 0 ? entries[entries.length - 1] : null;
    },

    clearHistory: function () {
      store.history = [];
      persist();
    },

    getDraft: function (moduleId) {
      return store.drafts[moduleId] || null;
    },

    saveDraft: function (moduleId, draft) {
      store.drafts[moduleId] = Object.assign({}, draft, {
        savedAt: Date.now()
      });
      persist();
    },

    clearDraft: function (moduleId) {
      delete store.drafts[moduleId];
      persist();
    },

    hasDraft: function (moduleId) {
      return moduleId in store.drafts;
    },

    getModules: function () {
      return Array.isArray(store.modules) ? store.modules.slice() : [];
    },

    setModules: function (modules) {
      store.modules = Array.isArray(modules) ? modules : [];
      persist();
    },

    clearAllDrafts: function () {
      store.drafts = {};
      persist();
    },

    isFirstVisit: function () {
      if (!store.version) {
        store.version = 1;
        persist();
        return true;
      }
      return false;
    },

    init: function () {
      if (store.version) {
        store.version = 1;
        persist();
      }
      applyTheme(store.theme);

      if (window.matchMedia) {
        window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () {
          if (store.theme === "auto") {
            applyTheme("auto");
          }
        });
      }
    }
  };

  window.GrammaTrainer.State = State;
})();
