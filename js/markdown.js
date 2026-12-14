(function () {
  "use strict";

  window.GrammaTrainer = window.GrammaTrainer || {};

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderInline(text) {
    text = escapeHtml(text);

    text = text.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    text = text.replace(/__([^_]+)__/g, "<strong>$1</strong>");

    text = text.replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
    text = text.replace(/_([^_\n]+)_/g, "<em>$1</em>");

    text = text.replace(/`([^`]+)`/g, "<code>$1</code>");

    text = text.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, function (_, alt, url) {
      return '<img src="' + escapeHtml(url) + '" alt="' + escapeHtml(alt) + '">';
    });

    text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, function (_, label, url) {
      return '<a href="' + escapeHtml(url) + '" target="_blank" rel="noopener">' + label + "</a>";
    });

    return text;
  }

  function renderLine(line) {
    var trimmed = line.trim();

    if (trimmed === "") {
      return "";
    }

    if (/^#{1,6} /.test(trimmed)) {
      var m = trimmed.match(/^(#{1,6}) (.+)$/);
      var level = m[1].length;
      var text = m[2];
      return "<h" + level + ">" + renderInline(text) + "</h" + level + ">";
    }

    if (/^> /.test(trimmed)) {
      var content = trimmed.replace(/^> /, "");
      return "<blockquote>" + renderInline(content) + "</blockquote>";
    }

    if (/^---/.test(trimmed)) {
      return "<hr>";
    }

    if (/^[-*+] /.test(trimmed)) {
      return "<li>" + renderInline(trimmed.replace(/^[-*+] /, "")) + "</li>";
    }

    if (/^\d+\. /.test(trimmed)) {
      return "<li>" + renderInline(trimmed.replace(/^\d+\. /, "")) + "</li>";
    }

    return "<p>" + renderInline(trimmed) + "</p>";
  }

  function wrapLists(html) {
    var lines = html.split("\n");
    var result = [];
    var i = 0;

    while (i < lines.length) {
      var line = lines[i];

      if (/^<li>/.test(line)) {
        var isOrdered = i > 0 && /^<li>$/.test(lines[i - 1]) === false
          ? /^\d+\./.test(lines[i - 1])
          : false;

        var tag = isOrdered ? "ol" : "ul";
        var items = [];

        while (i < lines.length && /^<li>/.test(lines[i])) {
          items.push(lines[i]);
          i++;
        }

        result.push("<" + tag + ">");
        result = result.concat(items);
        result.push("</" + tag + ">");
      } else {
        result.push(line);
        i++;
      }
    }

    return result.join("\n");
  }

  function Markdown() {}

  Markdown.render = function (text) {
    if (!text) {
      return "";
    }

    var lines = String(text).split("\n");

    var htmlLines = lines.map(function (line) {
      return renderLine(line);
    });

    var wrapped = wrapLists(htmlLines.join("\n"));

    var clean = wrapped
      .replace(/\n+/g, "\n")
      .replace(/\n/g, "");

    return '<div class="markdown-body">' + clean + "</div>";
  };

  window.GrammaTrainer.Markdown = Markdown;
})();
