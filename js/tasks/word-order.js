(function () {
  "use strict";

  window.GrammaTrainer = window.GrammaTrainer || {};
  var Tasks = window.GrammaTrainer.Tasks = window.GrammaTrainer.Tasks || {};

  function escapeHtml(str) {
    return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  function buildSentence(tilesArea) {
    var words = [];
    tilesArea.querySelectorAll(".tile--placed").forEach(function (tile) {
      words.push(tile.textContent);
    });
    var punct = tilesArea.getAttribute("data-punctuation") || "";
    return words.join(" ") + punct;
  }

  function WordOrder() {}

  WordOrder.render = function (container, task, options) {
    options = options || {};
    container.innerHTML = "";

    var allChunks = task.chunks.concat(task.distractors || []);
    var shuffled = shuffle(allChunks);

    var bankLabel = document.createElement("div");
    bankLabel.className = "tile-bank__label";
    bankLabel.textContent = "Click or drag tiles to build your sentence:";
    container.appendChild(bankLabel);

    var bank = document.createElement("div");
    bank.className = "tile-bank";
    shuffled.forEach(function (chunk) {
      var tile = createTile(chunk, task.distractors && task.distractors.indexOf(chunk) !== -1);
      tile.addEventListener("click", function () {
        if (options.readOnly) return;
        moveToArea(tile, bank, container._woArea);
        if (options.onChange) options.onChange();
      });
      bank.appendChild(tile);
    });
    container.appendChild(bank);

    var area = document.createElement("div");
    area.className = "word-order-tiles";
    area.setAttribute("data-punctuation", task.punctuation || "");
    container.appendChild(area);

    if (task.punctuation) {
      var punctEl = document.createElement("span");
      punctEl.className = "tile tile--fixed";
      punctEl.textContent = task.punctuation;
      area.appendChild(punctEl);
    }

    container._woBank = bank;
    container._woArea = area;

    setupDragAndDrop(container, bank, area, options);
  };

  function createTile(text, isDistractor) {
    var tile = document.createElement("span");
    tile.className = isDistractor ? "tile tile--distractor" : "tile";
    tile.textContent = text;
    tile.draggable = true;
    tile.setAttribute("data-text", text);
    return tile;
  }

  function moveToArea(tile, bank, area) {
    if (tile.classList.contains("tile--placed")) {
      tile.classList.remove("tile--placed");
      bank.appendChild(tile);
    } else {
      tile.classList.add("tile--placed");
      var punct = area.querySelector(".tile--fixed");
      if (punct) {
        area.insertBefore(tile, punct);
      } else {
        area.appendChild(tile);
      }
    }
  }

  function setupDragAndDrop(container, bank, area, options) {
    var dragSrc = null;

    container.addEventListener("dragstart", function (e) {
      if (options.readOnly) return;
      var tile = e.target.closest(".tile:not(.tile--fixed)");
      if (!tile) return;
      dragSrc = { tile: tile, source: tile.parentElement };
      tile.classList.add("tile--dragging");
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", tile.textContent);
    });

    container.addEventListener("dragend", function (e) {
      if (dragSrc && dragSrc.tile) {
        dragSrc.tile.classList.remove("tile--dragging");
      }
      dragSrc = null;
    });

    area.addEventListener("dragover", function (e) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      area.classList.add("word-order-tiles--drag-over");
    });

    area.addEventListener("dragleave", function (e) {
      area.classList.remove("word-order-tiles--drag-over");
    });

    area.addEventListener("drop", function (e) {
      e.preventDefault();
      area.classList.remove("word-order-tiles--drag-over");
      if (options.readOnly) return;

      if (dragSrc && dragSrc.tile) {
        moveToArea(dragSrc.tile, bank, area);
        if (options.onChange) options.onChange();
      }
    });

    bank.addEventListener("dragover", function (e) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
    });

    bank.addEventListener("drop", function (e) {
      e.preventDefault();
      if (options.readOnly) return;

      if (dragSrc && dragSrc.tile && dragSrc.tile.classList.contains("tile--placed")) {
        dragSrc.tile.classList.remove("tile--placed");
        bank.appendChild(dragSrc.tile);
        if (options.onChange) options.onChange();
      }
    });
  }

  WordOrder.getAnswer = function (container) {
    var area = container._woArea;
    if (!area) return "";
    return buildSentence(area);
  };

  WordOrder.setAnswer = function (container, answer) {
    if (!answer) return;
    var area = container._woArea;
    var bank = container._woBank;
    if (!area || !bank) return;

    var answerPunct = area.getAttribute("data-punctuation") || "";
    var cleanAnswer = answer;
    if (answerPunct && answer.endsWith(answerPunct)) {
      cleanAnswer = answer.slice(0, -answerPunct.length).trim();
    }

    var answerWords = cleanAnswer.split(/\s+/).filter(function (w) { return w.length > 0; });
    var allTiles = bank.querySelectorAll(".tile:not(.tile--fixed)");
    var areaTiles = area.querySelectorAll(".tile--placed");

    areaTiles.forEach(function (t) {
      t.classList.remove("tile--placed");
      bank.appendChild(t);
    });

    answerWords.forEach(function (word) {
      for (var i = 0; i < allTiles.length; i++) {
        var tile = allTiles[i];
        if (tile.parentElement === bank && tile.textContent.toLowerCase() === word.toLowerCase()) {
          moveToArea(tile, bank, area);
          break;
        }
      }
    });
  };

  WordOrder.showResult = function (container, gradingResult) {
    var area = container._woArea;
    var bank = container._woBank;
    if (!area || !gradingResult || !gradingResult.results || !gradingResult.results[0]) return;

    var r = gradingResult.results[0];
    area.classList.remove("word-order-tiles--correct", "word-order-tiles--incorrect");

    if (r.correct) {
      area.classList.add("word-order-tiles--correct");
    } else {
      area.classList.add("word-order-tiles--incorrect");
      WordOrder.setAnswer(container, r.acceptedAnswers[0] || "");
    }

    bank.querySelectorAll(".tile:not(.tile--fixed)").forEach(function (t) {
      t.draggable = false;
      t.style.pointerEvents = "none";
      t.style.opacity = "0.6";
    });
    area.querySelectorAll(".tile--placed").forEach(function (t) {
      t.draggable = false;
      t.style.pointerEvents = "none";
    });
  };

  WordOrder.lock = function (container) {
    var bank = container._woBank;
    var area = container._woArea;
    if (bank) {
      bank.querySelectorAll(".tile:not(.tile--fixed)").forEach(function (t) {
        t.draggable = false;
        t.style.pointerEvents = "none";
      });
    }
  };

  WordOrder.unlock = function (container) {
    var bank = container._woBank;
    var area = container._woArea;
    if (bank) {
      bank.querySelectorAll(".tile:not(.tile--fixed)").forEach(function (t) {
        t.draggable = true;
        t.style.pointerEvents = "";
        t.style.opacity = "";
      });
    }
  };

  WordOrder.focus = function () {};

  WordOrder.resetHighlighting = function (container) {
    var area = container._woArea;
    if (area) area.classList.remove("word-order-tiles--correct", "word-order-tiles--incorrect");
  };

  WordOrder.destroy = function (container) {
    container._woBank = null;
    container._woArea = null;
  };

  Tasks.WordOrder = WordOrder;
})();
