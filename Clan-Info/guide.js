// The command guide's search box, its contents list, and the short form of each
// command on phones. All of it is worked out from the commands on the page, so
// a new command only has to be added to the page itself.
(function () {
  var input = document.getElementById("filter");
  var ask = document.getElementById("ask");
  var status = document.getElementById("found");
  var guide = document.querySelector(".guide");
  var cards = Array.prototype.slice.call(document.querySelectorAll(".cmd[data-search]"));
  var sections = Array.prototype.slice.call(guide.querySelectorAll("section"));

  function node(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  // "/war" from a heading that reads "/war [clan] [wars_ago]" with badges after it
  function nameOf(card) {
    var sig = card.querySelector(".sig").cloneNode(true);
    sig.querySelectorAll(".arg, .badges").forEach(function (x) { x.remove(); });
    return sig.textContent.trim();
  }

  // ---------- contents: each section's commands under its name ----------
  var links = {};
  document.querySelectorAll(".toc > ol > li > a").forEach(function (a) {
    var section = document.getElementById(a.getAttribute("href").slice(1));
    if (!section) return;
    links[section.id] = a;
    var list = node("ol", "toc-cmds");
    section.querySelectorAll(".cmd[data-search]").forEach(function (card) {
      var link = node("a", null, nameOf(card));
      link.href = "#" + card.id;
      links[card.id] = link;
      var li = node("li");
      li.append(link);
      list.append(li);
    });
    if (list.children.length) a.parentNode.append(list);
  });

  // Marks where you are: the last heading that has gone past the top bar.
  var stops = sections.concat(cards).filter(function (s) { return links[s.id]; });
  var here = null, queued = false;
  function mark() {
    queued = false;
    var best = null, bestTop = -Infinity;
    stops.forEach(function (s) {
      if (!s.offsetParent) return;
      var top = s.getBoundingClientRect().top;
      if (top < 140 && top >= bestTop) { best = s; bestTop = top; }
    });
    var link = best && links[best.id];
    if (link === here) return;
    if (here) here.removeAttribute("aria-current");
    here = link;
    if (!link) return;
    link.setAttribute("aria-current", "true");
    var toc = document.querySelector(".toc");
    if (toc.scrollHeight > toc.clientHeight) {
      var t = toc.getBoundingClientRect(), l = link.getBoundingClientRect();
      if (l.top < t.top + 60 || l.bottom > t.bottom - 20) toc.scrollTop += l.top - t.top - t.height / 2;
    }
  }
  window.addEventListener("scroll", function () {
    if (!queued) { queued = true; requestAnimationFrame(mark); }
  }, { passive: true });

  // ---------- phones: a command's name and summary, the rest on a tap ----------
  function open(card, yes) {
    var button = card.querySelector(".cmd-toggle");
    if (!button) return;
    card.classList.toggle("open", yes);
    button.setAttribute("aria-expanded", String(yes));
    button.textContent = yes ? "Hide details" : "Show details";
    button.setAttribute("aria-label", button.textContent + " for " + nameOf(card));
  }
  cards.forEach(function (card) {
    var summary = card.querySelector(".sig + p");
    if (!summary || !summary.nextElementSibling) return;
    var rest = node("div", "cmd-more");
    rest.id = card.id + "-more";
    while (summary.nextSibling) rest.append(summary.nextSibling);
    var button = node("button", "cmd-toggle");
    button.type = "button";
    button.setAttribute("aria-controls", rest.id);
    button.addEventListener("click", function () { open(card, !card.classList.contains("open")); });
    card.append(button, rest);
    open(card, false);
  });

  // A link to a command, or to something inside one, opens it.
  function follow() {
    var target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (!target) return;
    var card = target.closest(".cmd");
    if (card) open(card, true);
    target.scrollIntoView();
  }
  window.addEventListener("hashchange", follow);

  // ---------- search ----------
  input.addEventListener("input", function () {
    var q = input.value.trim().toLowerCase();
    var searching = q.length > 0;
    var found = 0;

    cards.forEach(function (c) {
      var hit = !searching || c.getAttribute("data-search").indexOf(q) !== -1
        || c.textContent.toLowerCase().indexOf(q) !== -1;
      c.classList.toggle("named", searching && nameOf(c).toLowerCase().indexOf(q) !== -1);
      c.style.display = hit ? "" : "none";
      if (links[c.id]) links[c.id].parentNode.style.display = hit ? "" : "none";
      if (hit) found++;
    });

    sections.forEach(function (s) {
      var show = !searching || s.querySelector(".cmd[data-search]:not([style*='none'])");
      if (links[s.id]) links[s.id].parentNode.style.display = show ? "" : "none";
    });

    guide.classList.toggle("searching", searching);
    status.textContent = !searching ? "" : !found ? "No commands match that search." : found + (found === 1 ? " command" : " commands");
    // the results start at the top, wherever the page was when typing began
    if (searching && guide.getBoundingClientRect().top < 0) guide.scrollIntoView();
  });

  follow();
  mark();
})();
