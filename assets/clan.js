// One clan's page, for the tag in the address (?tag=8GVVLULY): reads its live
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
  var asked = (params.get("tag") || "").replace(/[#\s]/g, "").toUpperCase();

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function num(n) { return Number(n || 0).toLocaleString("en-US"); }
  function about(n) { return "~" + num(Math.round(n / 100) * 100); } // a projection: to the nearest 100

  function ordinal(n) {
    var s = (n % 100 >= 11 && n % 100 <= 13) ? "th" : ({ 1: "st", 2: "nd", 3: "rd" })[n % 10] || "th";
    return n + s;
  }

  // The clan's in-game badge, from the game's own art (assets/badges/<badgeId>.webp).
  function badge(id) {
    if (!(Number.isInteger(id) && id >= 16000000 && id < 16000180)) return null;
    var img = el("img", "crest");
    img.src = "../assets/badges/" + id + ".webp";
    img.alt = "";
    img.width = 44;
    img.height = 52;
    img.addEventListener("error", function () { img.remove(); });
    return img;
  }

  function stat(label, value) {
    var box = el("div");
    box.append(el("dt", null, label), el("dd", null, value));
    return box;
  }

  // Where one clan is heading, in a few words.
  function heading(race, c) {
    if (race.colosseum) return about(c.progress) + " medals projected";
    if (c.finished) return "Finished on day " + c.finishDay;
    if (c.finishDay) return "Boat at " + num(c.boat) + ", finishes on day " + c.finishDay;
    return "Boat at " + num(c.boat) + ", " + about(c.progress) + " of " + num(FINISH_LINE) + " after day " + LAST_DAY;
  }

  function verdict(race, c) {
    var place = ordinal(c.rank) + " of " + race.clans.length;
    if (c.finished) return "Finished on day " + c.finishDay + ", " + place;
    if (race.colosseum) return "Projected " + place + " with " + about(c.progress) + " medals";
    if (c.finishDay) return "Projected " + place + ", crossing the finish line on day " + c.finishDay;
    return "Projected " + place + ", at " + about(c.progress) + " of " + num(FINISH_LINE) + " after day " + LAST_DAY;
  }

  function row(race, c, tag) {
    var li = el("li", c.tag === tag ? "ours" : null);
    if (c.rank) li.append(el("span", "place", ordinal(c.rank)));
    var img = badge(c.badgeId);
    if (img) li.append(img);

    var who = el("div", "who");
    var link = el("a", null, c.name || "#" + c.tag);
    link.href = "./?tag=" + encodeURIComponent(c.tag);
    if (c.tag === tag) link.setAttribute("aria-current", "page");
    who.append(link, el("p", null, c.rank ? heading(race, c)
      : c.league ? c.league + ", " + num(c.warTrophies) + " war trophies" : "#" + c.tag));
    li.append(who);

    if (c.rank && !c.finished) {
      var stats = el("dl");
      stats.append(stat(race.colosseum ? "Medals" : "Medals today", num(c.medals)),
                   stat("Projected today", about(c.projectedToday)),
                   stat("Decks left today", num(c.decksLeft)),
                   stat("Medals a deck", c.average == null ? "None yet" : num(c.average)));
      // The week's medals and today's projection don't compare, and Colosseum rows already say the week's.
      if (race.colosseum) stats.children[1].remove();
      li.append(stats);
    }
    return li;
  }

  function showRace(race, tag) {
    result.append(el("h2", "ruled", (race.colosseum ? "Colosseum" : "River race, week00a0" + race.week)
      + (race.day ? ", day " + race.day + " of " + LAST_DAY : ", training days")));
    var ours = race.clans.find(function (c) { return c.tag === tag; });
    if (!race.day) result.append(el("p", null, "Projections start on battle day 1. These are the clans in this week's race."));
    else {
      if (ours) result.append(el("p", "verdict", verdict(race, ours)));
      result.append(el("p", "small", "Clans are in projected finishing order. Projections assume each clan keeps up its usual daily decks and medals a deck."));
    }
    var list = el(race.day ? "ol" : "ul", race.day ? "race" : "race training");
    list.append.apply(list, race.clans.map(function (c) { return row(race, c, tag); }));
    result.append(list);
  }

  function showWars(wars) {
    wars = (wars || []).filter(function (w) { return w && w.rank; });
    if (!wars.length) return;
    result.append(el("h2", "ruled", "Last " + (wars.length === 1 ? "war" : wars.length + " wars, newest first")));
    var list = el("ol", "results");
    wars.forEach(function (w) {
      var li = el("li", "small", num(w.fame) + " medals");
      li.prepend(el("b", null, ordinal(w.rank)));
      list.append(li);
    });
    result.append(list);
  }

  function show(c) {
    document.title = c.name + " (#" + c.tag + ") river race · Clan Info";
    // Each clan's page is its own page to a search engine, however the tag was typed.
    var canonical = el("link");
    canonical.rel = "canonical";
    canonical.href = "https://claninfo.app/clan/?tag=" + c.tag;
    document.head.append(canonical);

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
    result.replaceChildren(el("p", "verdict", PROBLEMS[status] || "Couldn't load the clan. Try again in a minute."));
  }

  if (!asked) return;
  $("tag").value = "#" + asked;
  $("title").textContent = "#" + asked;
  $("about").textContent = "";
  result.replaceChildren(el("p", null, "Loading the race…"));
  fetch(feed + "?tag=" + encodeURIComponent(asked))
    .then(function (r) {
      if (!r.ok) return problem(r.status);
      return r.json().then(show);
    })
    .catch(function () { problem(0); });
})();
