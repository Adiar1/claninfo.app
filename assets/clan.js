// One clan's page, for the tag in the address (?tag=8GVVLULY) or the page's data-tag: reads its live
// river race from the bot's server. Names come from the game, so everything is
// put on the page as plain text, never as HTML.
(function () {
  var params = new URLSearchParams(location.search);
  // Local previews can point at a test feed with ?feed=...
  var local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var feed = (local && params.get("feed")) || "https://45-56-114-189.sslip.io/clan.json";
  var FINISH_LINE = 10000, LAST_DAY = 4;

  var $ = function (id) { return document.getElementById(id); };
  var result = $("result");
  var main = document.querySelector("main[data-tag]"); // set on the static page at /clan/TAG/
  var saved = !!main && !params.get("tag"); // a generated page: its saved stats are never replaced
  var out = result;
  var asked = (params.get("tag") || (main && main.dataset.tag) || "").replace(/[#\s]/g, "").toUpperCase().replace(/O/g, "0"); // tags have no letter O

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function num(n) { return Number(n || 0).toLocaleString("en-US"); }
  function about(n) { return "~" + num(Math.round(n / 100) * 100); } // a projection: to the nearest 100

  // How sure a projection is: 100 only once nothing left to play can change it.
  function sure(n) { return n == null ? "" : n === 100 ? " (certain)" : " (" + n + "% likely)"; }

  function ordinal(n) {
    var s = (n % 100 >= 11 && n % 100 <= 13) ? "th" : ({ 1: "st", 2: "nd", 3: "rd" })[n % 10] || "th";
    return n + s;
  }

  // The clan's in-game badge, from the game's own art (assets/badges/<badgeId>.webp).
  function badge(id) {
    if (!(Number.isInteger(id) && id >= 16000000 && id < 16000180)) return null;
    var img = el("img", "crest");
    img.src = (saved ? "../../" : "../") + "assets/badges/" + id + ".webp";
    img.alt = "";
    img.width = 44;
    img.height = 52;
    img.addEventListener("error", function () { img.remove(); });
    return img;
  }

  function stat(label, value, note) {
    var box = el("div");
    box.append(el("dt", null, label), el("dd", null, value));
    if (note) box.append(el("dd", "note", note));
    return box;
  }

  // Where one clan is heading, in a few words.
  function heading(race, c) {
    if (race.colosseum) return about(c.progress) + " fame projected";
    if (c.finished) return "Finished on day " + c.finishDay;
    if (c.finishDay) return "Boat at " + num(c.boat) + ", finishes on day " + c.finishDay + sure(c.finishSure);
    return "Boat at " + num(c.boat) + ", " + about(c.progress) + " of " + num(FINISH_LINE) + " after day " + LAST_DAY;
  }

  function verdict(race, c) {
    var place = ordinal(c.rank) + " of " + race.clans.length;
    if (c.finished) return "Finished on day " + c.finishDay + ", " + place;
    place += sure(c.sure);
    if (race.colosseum) return "Projected " + place + " with " + about(c.progress) + " fame";
    if (c.finishDay) return "Projected " + place + ", crossing the finish line on day " + c.finishDay + sure(c.finishSure);
    return "Projected " + place + ", at " + about(c.progress) + " of " + num(FINISH_LINE) + " after day " + LAST_DAY;
  }

  function row(race, c, tag) {
    var li = el("li", c.tag === tag ? "ours" : null);
    if (c.rank) li.append(el("span", "place", ordinal(c.rank)));
    var img = badge(c.badgeId);
    if (img) li.append(img);

    var who = el("div", "who");
    var link = el("a", null, c.name || "#" + c.tag);
    link.href = (saved ? "../" : "./") + "?tag=" + encodeURIComponent(c.tag);
    if (c.tag === tag) link.setAttribute("aria-current", "page");
    who.append(link, el("p", null, c.rank ? heading(race, c)
      + (c.finished || c.sure == null ? "" : ". " + ordinal(c.rank) + " place" + sure(c.sure)) : c.league ? c.league + ", " + num(c.warTrophies) + " war trophies" : "#" + c.tag));
    li.append(who);

    if (c.rank && !c.finished) {
      var stats = el("dl");
      stats.append(stat(race.colosseum ? "Fame" : "Fame today", num(c.medals)),
                   stat("Projected today", about(c.projectedToday), c.decksLeft && c.bestToday ? "up to " + about(c.bestToday) : null),
                   stat("Decks left today", num(c.decksLeft)),
                   stat("Fame a deck", c.average == null ? "None yet" : num(c.average)));
      // The week's fame and today's projection don't compare, and Colosseum rows already say the week's.
      if (race.colosseum) stats.children[1].remove();
      li.append(stats);
    }
    return li;
  }

  function showRace(race, tag) {
    out.append(el("h2", "ruled", (race.colosseum ? "Colosseum" : "River race, week " + race.week)
      + (race.day ? ", day " + race.day + " of " + LAST_DAY : ", training days")));
    var ours = race.clans.find(function (c) { return c.tag === tag; });
    if (!race.day) out.append(el("p", null, "Projections start on battle day 1. These are the clans in this week's race."));
    else {
      if (ours) out.append(el("p", "verdict", verdict(race, ours)));
      out.append(el("p", "small", "Clans are in projected finishing order. The % is how likely that is, going by how past projections turned out. Certain means nothing left to play can change it."
        + (race.colosseum ? "" : " Up to is every deck left played at the clan's average.")));
    }
    var list = el(race.day ? "ol" : "ul", race.day ? "race" : "race training");
    list.append.apply(list, race.clans.map(function (c) { return row(race, c, tag); }));
    out.append(list);
  }

  function showWars(wars) {
    wars = (wars || []).filter(function (w) { return w && w.rank; });
    if (!wars.length) return;
    out.append(el("h2", "ruled", "Last " + (wars.length === 1 ? "war" : wars.length + " wars, newest first")));
    var list = el("ol", "results");
    wars.forEach(function (w) {
      var li = el("li", "small", w.fame > 0 ? num(w.fame) + " fame" : "");
      li.prepend(el("b", null, ordinal(w.rank)));
      list.append(li);
    });
    out.append(list);
  }

  function show(c) {
    if (saved) { // the page already holds the saved facts: add only the live race after them
      out.replaceChildren();
      if (c.race) showRace(c.race, c.tag);
      else out.append(el("p", null, "This clan isn't in a river race right now."));
      return;
    }
    document.title = c.name + " (#" + c.tag + ") river race · Clan Info";
    // Each clan's page is its own page to a search engine, however the tag was typed.
    if (!document.querySelector("link[rel=canonical]")) {
      var canonical = el("link");
      canonical.rel = "canonical";
      canonical.href = "https://claninfo.app/clan/?tag=" + c.tag;
      document.head.append(canonical);
    }

    $("title").textContent = c.name;
    $("tag").value = "#" + c.tag;
    $("about").textContent = ["#" + c.tag, c.location, c.members + " of 50 members",
      c.league + ", " + num(c.warTrophies) + " war trophies"].filter(Boolean).join(" · ");
    result.replaceChildren();
    if (c.race) showRace(c.race, c.tag);
    else result.append(el("p", null, "This clan isn't in a river race right now."));
    showWars(c.recentWars);
    var game = el("a", "btn btn-sm btn-line", "Open in Clash Royale");
    game.href = "https://link.clashroyale.com/?clanInfo?id=" + encodeURIComponent(c.tag);
    game.rel = "nofollow noopener";
    var last = el("p");
    last.append(game);
    result.append(last, el("p", "small", "Updated " + new Date(c.updated).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) + ". Reload the page for the latest."));
  }

  var PROBLEMS = {
    400: "That doesn't look like a clan tag. You'll find it under the clan's name in the game.",
    404: "No clan has that tag. Check it in the game and try again.",
    429: "Too many lookups right now. Try again in a minute."
  };

  function problem(status) {
    if (saved) return out.replaceChildren(el("p", null, "Couldn't load the live race. Try again in a minute.")); // the saved facts stay
    result.replaceChildren(el("p", "verdict", PROBLEMS[status] || "Couldn't load the clan. Try again in a minute."));
  }

  if (!asked) return;
  $("tag").value = "#" + asked;
  if (saved) result.append(out = el("div"));
  out.replaceChildren(el("p", null, "Loading the live race…"));
  function load() {
    fetch(feed + "?tag=" + encodeURIComponent(asked))
      .then(function (r) {
        if (!r.ok) return problem(r.status);
        return r.json().then(show);
      })
      .catch(function () { problem(0); });
  }

  // An old ?tag= link goes to the clan's own page when one exists (a HEAD request to the site, no feed call);
  // otherwise, or if the check fails, the lookup runs as before. A page never redirects to itself.
  var own = main && main.dataset.tag === asked;
  if (params.get("tag") && !own && /^[0289PYLQGRJCUV]{3,14}$/.test(asked)) {
    fetch("/clan/" + asked + "/", { method: "HEAD" })
      .then(function (r) { if (r.ok) location.replace("/clan/" + asked + "/"); else load(); })
      .catch(load);
  } else {
    load();
  }
})();
