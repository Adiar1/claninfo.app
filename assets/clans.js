// The clan directory: reads the listed clans from the bot's server and shows
// them as cards, with search, filters and sorting. On the landing page it
// shows the top few clans instead. Everything a clan's leaders or the game
// wrote is put on the page as plain text, never as HTML.
(function () {
  var FEED = "https://45-56-114-189.sslip.io/directory.json";
  var MAX_MEMBERS = 50;
  var TYPES = { open: "Open", inviteOnly: "Invite only", closed: "Closed · apply on Discord" };

  // Local previews can point at a test feed with ?feed=...
  var local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var override = local && new URLSearchParams(location.search).get("feed");

  var ASSETS = new URL(".", document.currentScript.src);
  var FEATURED = 3;

  var $ = function (id) { return document.getElementById(id); };
  var featured = $("featured-clans");
  var list = featured || $("clans"), count = featured ? $("featured-count") : $("count");
  var inputs = { q: $("q"), where: $("where"), trophies: $("trophies"), sort: $("sort"), open: $("open"), discord: $("discord") };
  var clans = [];

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function num(n) { return Number(n || 0).toLocaleString("en-US"); }
  function openSpots(c) { return Math.max(MAX_MEMBERS - (c.members || 0), 0); }

  function stat(label, value) {
    var box = el("div");
    box.append(el("dt", null, label), el("dd", null, value));
    return box;
  }

  function copyButton(tag) {
    var button = el("button", "tagbtn", "#" + tag);
    button.type = "button";
    button.title = "Copy the clan tag";
    button.addEventListener("click", function () {
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText("#" + tag).then(function () {
        button.textContent = "Copied";
        button.classList.add("done");
        setTimeout(function () { button.textContent = "#" + tag; button.classList.remove("done"); }, 1400);
      });
    });
    return button;
  }

  // The clan's in-game badge, from the game's own art (assets/badges/<badgeId>.webp).
  function badgeImage(id) {
    if (!(Number.isInteger(id) && id >= 16000000 && id < 16000180)) return null;
    var img = el("img", "crest");
    img.src = new URL("badges/" + id + ".webp", ASSETS).href;
    img.alt = "";
    img.width = 44;
    img.height = 52;
    img.loading = "lazy";
    img.addEventListener("error", function () { img.remove(); });
    return img;
  }

  function ordinal(n) {
    var s = (n % 100 >= 11 && n % 100 <= 13) ? "th" : ({ 1: "st", 2: "nd", 3: "rd" })[n % 10] || "th";
    return n + s;
  }

  function recentWars(c) {
    return (c.recentWars || []).filter(function (w) { return w && w.rank; });
  }

  // Average place over the clan's recent races; clans with no record sort last.
  function averagePlace(c) {
    var wars = recentWars(c);
    if (!wars.length) return Infinity;
    return wars.reduce(function (sum, w) { return sum + w.rank; }, 0) / wars.length;
  }

  // The clan's last few river races, newest first: place in each, and average fame.
  function warRecord(list) {
    var wars = (list || []).filter(function (w) { return w && w.rank; });
    if (!wars.length) return null;
    var box = el("div", "wars");
    box.append(el("span", "wars-label", "Last " + wars.length + (wars.length === 1 ? " war" : " wars") + ", newest first"));
    var ranks = el("span", "ranks");
    wars.forEach(function (w) {
      var chip = el("span", "rank" + (w.rank === 1 ? " first" : ""), ordinal(w.rank));
      chip.title = num(w.fame) + " fame";
      ranks.append(chip);
    });
    var avg = wars.reduce(function (sum, w) { return sum + (w.fame || 0); }, 0) / wars.length;
    box.append(ranks, el("span", "wars-fame", num(Math.round(avg)) + " fame a war on average"));
    return box;
  }

  function card(c, i) {
    var box = el("article", "clan");
    box.style.setProperty("--i", Math.min(i, 12));

    var head = el("div", "clan-head");
    var title = el("div", "clan-title");
    title.append(el("h3", null, c.name || "#" + c.tag));
    if (c.location) title.append(el("p", "where", c.location));
    var badge = badgeImage(c.badgeId);
    if (badge) head.append(badge);
    head.append(title, copyButton(c.tag));
    box.append(head);

    var flags = el("div", "flags");
    if (c.needed > 0) flags.append(el("span", "flag need", "Looking for " + c.needed + (c.needed === 1 ? " player" : " players")));
    else if (openSpots(c) > 0) flags.append(el("span", "flag", openSpots(c) + " open " + (openSpots(c) === 1 ? "spot" : "spots")));
    else flags.append(el("span", "flag", "Full right now"));
    if (TYPES[c.type]) flags.append(el("span", "flag", TYPES[c.type]));
    box.append(flags);

    var stats = el("dl", "stats");
    stats.append(stat("Members", (c.members || 0) + "/" + MAX_MEMBERS), stat("War trophies", num(c.warTrophies)),
                 stat("Trophies needed", num(c.requiredTrophies)), stat("Donations a week", num(c.donations)));
    box.append(stats);

    var record = warRecord(c.recentWars);
    if (record) box.append(record);

    if (c.pitch) box.append(el("p", "pitch", c.pitch));
    if (c.description) box.append(el("p", "desc", c.description));

    var go = el("div", "go");
    if (c.invite && /^https:\/\/discord\.gg\/[\w-]+$/.test(c.invite)) {
      var join = el("a", "btn btn-sm", "Join our Discord");
      join.href = c.invite;
      join.rel = "nofollow noopener";
      go.append(join);
    }
    var game = el("a", "btn btn-sm btn-plain", "Open in Clash Royale");
    game.href = "https://link.clashroyale.com/?clanInfo?id=" + encodeURIComponent(c.tag);
    game.rel = "nofollow noopener";
    go.append(game);
    box.append(go);
    return box;
  }

  function matches(c, query) {
    if (!query) return true;
    return [c.name, "#" + c.tag, c.location, c.pitch, c.description].join(" ").toLowerCase().indexOf(query) !== -1;
  }

  var SORTS = {
    war: function (a, b) { return b.warTrophies - a.warTrophies; },
    form: function (a, b) { return averagePlace(a) - averagePlace(b) || b.warTrophies - a.warTrophies; },
    open: function (a, b) { return openSpots(b) - openSpots(a) || b.warTrophies - a.warTrophies; },
    score: function (a, b) { return b.score - a.score; },
    name: function (a, b) { return a.name.localeCompare(b.name); }
  };

  function nothing(title, text) {
    var box = el("div", "nothing");
    box.append(el("strong", null, title), el("span", null, text));
    return box;
  }

  function render() {
    var query = inputs.q.value.trim().toLowerCase();
    var trophies = parseInt(inputs.trophies.value, 10);
    var shown = clans.filter(function (c) {
      return matches(c, query)
        && (!inputs.where.value || c.location === inputs.where.value)
        && (isNaN(trophies) || (c.requiredTrophies || 0) <= trophies)
        && (!inputs.open.checked || openSpots(c) > 0)
        && (!inputs.discord.checked || c.invite);
    }).sort(SORTS[inputs.sort.value] || SORTS.war);

    list.replaceChildren.apply(list, shown.map(card));
    if (!clans.length) {
      count.textContent = "";
      list.append(nothing("No clans listed yet", "Leaders: run /directory in your Discord server to list yours."));
    } else if (!shown.length) {
      count.textContent = "No clans match. " + clans.length + (clans.length === 1 ? " clan" : " clans") + " listed in all.";
    } else {
      count.textContent = shown.length === clans.length
        ? clans.length + (clans.length === 1 ? " clan" : " clans")
        : shown.length + " of " + clans.length + " clans";
    }
  }

  function fillPlaces() {
    var places = Array.from(new Set(clans.map(function (c) { return c.location; }).filter(Boolean))).sort();
    places.forEach(function (place) { inputs.where.append(new Option(place, place)); });
  }

  // The landing page: the clans with the most war trophies, and how many there are in all.
  function renderFeatured() {
    var top = clans.slice().sort(SORTS.war).slice(0, FEATURED);
    list.replaceChildren.apply(list, top.map(card));
    if (!clans.length) list.append(nothing("No clans listed yet", "Leaders: run /directory in your Discord server to list yours."));
    if (count) count.textContent = clans.length > top.length ? "See all " + clans.length + " clans" : "Open Find a clan";
  }

  if (!featured) {
    // A search sent from the landing page arrives as ?q=...&trophies=...
    var asked = new URLSearchParams(location.search);
    if (asked.get("q")) inputs.q.value = asked.get("q").slice(0, 80);
    if (/^\d{1,5}$/.test(asked.get("trophies") || "")) inputs.trophies.value = asked.get("trophies");
    Object.keys(inputs).forEach(function (key) {
      inputs[key].addEventListener(key === "q" || key === "trophies" ? "input" : "change", render);
    });
  }

  fetch(override || FEED, { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      clans = (data.clans || []).filter(function (c) { return c && c.tag; });
      if (featured) return renderFeatured();
      fillPlaces();
      render();
    })
    .catch(function () {
      if (!featured) count.textContent = "";
      list.replaceChildren(nothing("Couldn't load the clans", "Try again in a minute."));
    });
})();
