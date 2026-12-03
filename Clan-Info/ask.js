// "Ask about a command": sends the question (and the last few turns) to the
// Clan Info help Worker and shows the answer. The box stays hidden until the
// page names an endpoint, except on a local preview.
(function () {
  var box = document.getElementById("ask");
  if (!box) return;
  var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var endpoint = local ? "http://127.0.0.1:8787" : box.getAttribute("data-endpoint");
  if (!endpoint) return;
  box.hidden = false;

  var log = document.getElementById("ask-log");
  var form = document.getElementById("ask-form");
  var input = document.getElementById("ask-input");
  var button = form.querySelector("button");
  var history = [];
  // Random per page load, so follow-up questions can be read together later.
  var conversation = window.crypto && crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now();

  function escape(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  // A small, safe subset of Markdown: paragraphs, "- " lists, **bold**, `code`, links.
  function render(text) {
    function inline(s) {
      return escape(s)
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/(https:\/\/[^\s)<]+[^\s)<.,])/g, '<a href="$1" rel="noopener" target="_blank">$1</a>');
    }
    return text.trim().split(/\n{2,}/).map(function (block) {
      var lines = block.split("\n");
      var html = "", list = false;
      lines.forEach(function (line) {
        var item = line.match(/^\s*(?:[-*]|\d+\.)\s+(.*)$/);
        if (item) {
          if (!list) { html += "<ul>"; list = true; }
          html += "<li>" + inline(item[1]) + "</li>";
        } else {
          if (list) { html += "</ul>"; list = false; }
          if (line.trim()) html += "<p>" + inline(line.replace(/^#+\s*/, "")) + "</p>";
        }
      });
      return html + (list ? "</ul>" : "");
    }).join("");
  }

  function add(kind, html) {
    var el = document.createElement("div");
    el.className = "ask-msg ask-" + kind;
    el.innerHTML = html;
    log.appendChild(el);
    el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    return el;
  }

  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); }
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var q = input.value.trim();
    if (!q || button.disabled) return;
    input.value = "";
    button.disabled = true;
    add("q", "<p>" + escape(q) + "</p>");
    var wait = add("a pending", "<p>Looking through the guide and code…</p>");
    history.push({ role: "user", content: q });

    fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: history.slice(-8), conversation: conversation })
    })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (data) {
        wait.classList.remove("pending");
        if (data.answer) {
          history.push({ role: "assistant", content: data.answer });
          wait.innerHTML = render(data.answer);
        } else {
          history.pop();
          wait.classList.add("ask-error");
          wait.innerHTML = "<p>" + escape(data.error || "Something went wrong. Try again later.") + "</p>";
        }
      })
      .catch(function () {
        history.pop();
        wait.classList.remove("pending");
        wait.classList.add("ask-error");
        wait.innerHTML = "<p>Couldn't reach the helper. Check your connection and try again.</p>";
      })
      .finally(function () { button.disabled = false; input.focus(); });
  });
})();
