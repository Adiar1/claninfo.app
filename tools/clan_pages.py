"""Builds a static page for every clan in the bot's feed, plus sitemap.xml and robots.txt.

Usage: py tools/clan_pages.py [feed URL or file] [output root]
Pages are made from clan/index.html. Clans no longer in the feed lose their folder."""
import html
import json
import re
import shutil
import sys
import urllib.request
from pathlib import Path

FEED = "https://45-56-114-189.sslip.io/pages.json"
SITE = "https://claninfo.app"
TAG = re.compile(r"[0289PYLQGRJCUV]{3,14}")
SUPPORT = "https://discord.gg/2QXyQxgRCU"
STATIC_PAGES = ["/", "/Clan-Info/", "/clans/", "/clan/"]
e = html.escape


def load(source):
    if re.match(r"https?://", source):
        with urllib.request.urlopen(source, timeout=30) as r:
            data = json.loads(r.read().decode("utf-8"))
    else:
        data = json.loads(Path(source).read_text(encoding="utf-8"))
    if not isinstance(data, dict) or not isinstance(data.get("clans"), list):
        raise ValueError('feed is not {"clans": [...]}')
    return data["clans"]


def num(v):
    return f"{v:,}" if isinstance(v, int) and not isinstance(v, bool) and v > 0 else ""


def ordinal(n):
    suffix = "th" if n % 100 in (11, 12, 13) else {1: "st", 2: "nd", 3: "rd"}.get(n % 10, "th")
    return f"{n}{suffix}"


def text(clan, key):
    v = clan.get(key)
    return v.strip() if isinstance(v, str) else ""


def facts(clan):
    """(label, value) pairs for what the feed has."""
    pairs = [("members", f"{num(clan.get('members'))} of 50"), ("war trophies", num(clan.get("warTrophies"))),
             ("league", text(clan, "league")), ("location", text(clan, "location")),
             ("trophies to join", num(clan.get("requiredTrophies"))), ("donations a week", num(clan.get("donations")))]
    if not num(clan.get("members")):
        pairs[0] = ("members", "")
    return [(label, v) for label, v in pairs if v]


def summary(clan):
    n = text(clan, "name") or "#" + clan["tag"]
    parts = [f"{n} (#{clan['tag']})"] + [f"{v} {label}" if label in ("members", "war trophies") else v
                                         for label, v in facts(clan) if label in ("members", "war trophies", "league", "location")]
    return ", ".join(parts) + "."


def wars_html(clan):
    wars = [w for w in clan.get("recentWars") or [] if isinstance(w, dict) and isinstance(w.get("rank"), int) and w["rank"] > 0]
    if not wars:
        return ""
    head = "Last war" if len(wars) == 1 else f"Last {len(wars)} wars, newest first"
    items = "".join(f'<li class="small"><b>{ordinal(w["rank"])}</b>{num(w.get("fame"))} fame</li>' if num(w.get("fame"))
                    else f'<li class="small"><b>{ordinal(w["rank"])}</b></li>' for w in wars)
    return f'<h2 class="ruled">{head}</h2><ul class="results">{items}</ul>'


def page(template, clan):
    tag = clan["tag"]
    name = text(clan, "name")
    title = e(f"{name} (#{tag})" if name else f"#{tag}") + " Clash Royale clan · Clan Info"
    name = name or "#" + tag
    desc = e(summary(clan))
    url = f"{SITE}/clan/{tag}/"
    stats = "".join(f'<li class="small"><b>{e(v)}</b>{e(label)}</li>' for label, v in facts(clan))
    about = text(clan, "description")
    result = f'<div id="result" aria-live="polite"><ul class="results">{stats}</ul>{wars_html(clan)}</div>'
    more = (f'<p class="desc" dir="auto">{e(about)}</p>' if about else "") + (
        '<section class="more"><p><a class="btn" href="../../add/?from=clan-page">Add to Discord</a></p>'
        f'<p class="small">A clan can ask in the <a href="{SUPPORT}">support server</a> to have its page taken down.</p></section>')
    out = template
    out = re.sub(r"<title>.*?</title>", lambda m: f"<title>{title}</title>", out)
    out = re.sub(r'<meta name="description" content=".*?">',
                 lambda m: f'<meta name="description" content="{desc}">\n<link rel="canonical" href="{url}">', out)
    out = re.sub(r'<meta property="og:title" content=".*?">', lambda m: f'<meta property="og:title" content="{title}">', out)
    out = re.sub(r'<meta property="og:description" content=".*?">', lambda m: f'<meta property="og:description" content="{desc}">', out)
    out = re.sub(r'(href|src)="\.\./', r'\1="../../', out).replace('action="./"', 'action="../"')
    out = out.replace("from=site-clan", "from=clan-page")
    out = re.sub(r'<h1 id="title">.*?</h1>', lambda m: f'<h1 id="title" dir="auto">{e(name)}</h1>', out)
    out = re.sub(r'<p id="about">.*?</p>', lambda m: f'<p id="about">{e("#" + tag)}</p>', out)
    out = out.replace('<main class="clan-page">', f'<main class="clan-page" data-tag="{tag}">')
    out = re.sub(r'<div id="result".*?</div>', lambda m: result + more, out, flags=re.S)
    return out


def sitemap(tags):
    urls = [SITE + p for p in STATIC_PAGES] + [f"{SITE}/clan/{t}/" for t in tags]
    body = "".join(f"  <url><loc>{e(u)}</loc></url>\n" for u in urls)
    return f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{body}</urlset>\n'


def write(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists() or path.read_text(encoding="utf-8") != content:
        path.write_text(content, encoding="utf-8", newline="\n")


def build(clans, root):
    template = (root / "clan" / "index.html").read_text(encoding="utf-8")
    pages = {}
    for clan in clans:
        raw = clan.get("tag") if isinstance(clan, dict) else None
        tag = raw.lstrip("#").upper() if isinstance(raw, str) else ""
        if TAG.fullmatch(tag):
            pages[tag] = page(template, {**clan, "tag": tag})
    for folder in (root / "clan").iterdir():
        if folder.is_dir() and TAG.fullmatch(folder.name) and folder.name not in pages:
            shutil.rmtree(folder)
    for tag, content in pages.items():
        write(root / "clan" / tag / "index.html", content)
    write(root / "sitemap.xml", sitemap(sorted(pages)))
    write(root / "robots.txt", f"User-agent: *\nAllow: /\n\nSitemap: {SITE}/sitemap.xml\n")
    return len(pages)


def main(argv):
    root = Path(argv[2]) if len(argv) > 2 else Path(__file__).resolve().parent.parent
    try:
        clans = load(argv[1] if len(argv) > 1 else FEED)
    except (OSError, ValueError) as err:  # json errors are ValueErrors
        print(f"Feed not read, nothing written: {err}", file=sys.stderr)
        return 1
    if not clans:  # the bot sends an empty list on a database error: keep every page
        print("Feed has no clans, nothing written", file=sys.stderr)
        return 1
    print(f"{build(clans, root)} clan pages")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
