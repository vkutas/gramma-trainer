(function () {
  "use strict";

  window.GrammaTrainer = window.GrammaTrainer || {};

  var FileLoader = {};

  var loadedModules = [];
  var validationErrors = [];
  var onModulesLoaded = null;
  var onErrorsUpdated = null;

  function collator() {
    if (typeof Intl !== "undefined" && Intl.Collator) {
      return new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
    }
    return null;
  }

  function naturalCompare(a, b) {
    var c = collator();
    if (c) return c.compare(a, b);
    return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
  }

  function relativePath(file) {
    if (file.webkitRelativePath) {
      return file.webkitRelativePath;
    }
    return file.name;
  }

  function isYamlFile(file) {
    return /\.ya?ml$/i.test(file.name);
  }

  function sortModules(modules) {
    return modules.slice().sort(function (a, b) {
      if (a.order !== null && b.order !== null) {
        if (a.order !== b.order) return a.order - b.order;
      } else if (a.order !== null) {
        return -1;
      } else if (b.order !== null) {
        return 1;
      }
      return naturalCompare(a.filename, b.filename);
    });
  }

  function readFileAsText(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        resolve(reader.result);
      };
      reader.onerror = function () {
        reject(new Error("Failed to read file: " + file.name));
      };
      reader.readAsText(file, "UTF-8");
    });
  }

  function processFiles(files) {
    var yamlFiles = [];
    for (var i = 0; i < files.length; i++) {
      if (isYamlFile(files[i])) {
        yamlFiles.push(files[i]);
      }
    }

    if (yamlFiles.length === 0) {
      if (onModulesLoaded) {
        onModulesLoaded([], ["No .yaml or .yml files found in the selection."]);
      }
      return;
    }

    var promises = yamlFiles.map(function (file) {
      return readFileAsText(file).then(function (text) {
        var path = relativePath(file);
        var result = GrammaTrainer.Validator.validate(text, path);

        if (result.module) {
          if (!result.module.id) {
            result.module.id = path.replace(/\.(yaml|yml)$/i, "").replace(/[/\\]/g, "-");
          }
          return { module: result.module, errors: result.errors || [] };
        }

        return { module: null, errors: result.errors || [] };
      }).catch(function (err) {
        return { module: null, errors: [relativePath(file) + ": " + err.message] };
      });
    });

    Promise.all(promises).then(function (results) {
      var modules = [];
      var errors = [];

      results.forEach(function (r) {
        if (r.module) {
          modules.push(r.module);
        }
        if (r.errors && r.errors.length > 0) {
          errors = errors.concat(r.errors);
        }
      });

      var sorted = sortModules(modules);

      loadedModules = sorted;
      validationErrors = errors;

      window.GrammaTrainer.State.setModules(sorted);

      if (onModulesLoaded) {
        onModulesLoaded(sorted, errors);
      }
      if (onErrorsUpdated) {
        onErrorsUpdated(errors);
      }
    });
  }

  function createFileInput() {
    var input = document.createElement("input");
    input.type = "file";
    input.multiple = true;

    if (input.webkitdirectory !== undefined) {
      input.webkitdirectory = true;
      input.mozdirectory = true;
    }

    input.accept = ".yaml,.yml";

    return input;
  }

  FileLoader.pickFolder = function () {
    var input = createFileInput();

    input.addEventListener("change", function () {
      if (input.files.length > 0) {
        processFiles(input.files);
      }
    });

    input.click();
  };

  FileLoader.handleDrop = function (event) {
    event.preventDefault();
    event.stopPropagation();

    var items = event.dataTransfer.items;
    if (!items) return;

    var files = [];
    var pending = items.length;

    function addEntry(entry) {
      if (entry.isFile) {
        entry.file(function (file) {
          Object.defineProperty(file, "webkitRelativePath", {
            value: entry.fullPath.replace(/^\//, ""),
            configurable: true
          });
          files.push(file);
          pending--;
          checkDone();
        });
      } else if (entry.isDirectory) {
        var reader = entry.createReader();
        reader.readEntries(function (entries) {
          pending += entries.length - 1;
          for (var i = 0; i < entries.length; i++) {
            addEntry(entries[i]);
          }
        });
      }
    }

    function checkDone() {
      if (pending <= 0) {
        processFiles(files);
      }
    }

    for (var i = 0; i < items.length; i++) {
      var entry = items[i].webkitGetAsEntry ? items[i].webkitGetAsEntry() : null;
      if (entry) {
        addEntry(entry);
      } else {
        var file = items[i].getAsFile();
        if (file && isYamlFile(file)) {
          files.push(file);
        }
        pending--;
      }
    }

    checkDone();
  };

  FileLoader.handleDragOver = function (event) {
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = "copy";
  };

  FileLoader.getModules = function () {
    return loadedModules.slice();
  };

  FileLoader.getErrors = function () {
    return validationErrors.slice();
  };

  FileLoader.getModuleById = function (id) {
    for (var i = 0; i < loadedModules.length; i++) {
      if (loadedModules[i].id === id) {
        return loadedModules[i];
      }
    }
    return null;
  };

  FileLoader.getModuleIndexById = function (id) {
    for (var i = 0; i < loadedModules.length; i++) {
      if (loadedModules[i].id === id) {
        return i;
      }
    }
    return -1;
  };

  FileLoader.onModulesLoaded = function (cb) {
    onModulesLoaded = cb;
  };

  FileLoader.onErrorsUpdated = function (cb) {
    onErrorsUpdated = cb;
  };

  FileLoader.restore = function () {
    var stored = window.GrammaTrainer.State.getModules();
    if (stored && stored.length > 0) {
      loadedModules = stored;
      validationErrors = [];
      if (onModulesLoaded) {
        onModulesLoaded(loadedModules, validationErrors);
      }
      if (onErrorsUpdated) {
        onErrorsUpdated(validationErrors);
      }
    }
  };

  FileLoader.hasModules = function () {
    return loadedModules.length > 0;
  };

  FileLoader.clear = function () {
    loadedModules = [];
    validationErrors = [];
    window.GrammaTrainer.State.setModules([]);
    if (onModulesLoaded) {
      onModulesLoaded([], []);
    }
    if (onErrorsUpdated) {
      onErrorsUpdated([]);
    }
  };

  window.GrammaTrainer.Loader = FileLoader;
})();
