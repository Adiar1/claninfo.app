import json
import shutil
import tempfile
import unittest
from pathlib import Path

import clan_pages

HERE = Path(__file__).resolve().parent
SAMPLE = HERE / "sample_pages.json"


class ClanPages(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        (self.root / "clan").mkdir()
        shutil.copy(HERE.parent / "clan" / "index.html", self.root / "clan" / "index.html")
        self.addCleanup(self.tmp.cleanup)

    def run_gen(self, source=SAMPLE):
        return clan_pages.main(["x", str(source), str(self.root)])

    def read(self, tag):
        return (self.root / "clan" / tag / "index.html").read_text(encoding="utf-8")

    def snapshot(self):
        return {str(p.relative_to(self.root)): p.read_bytes() for p in self.root.rglob("*") if p.is_file()}

    def test_page_has_facts_and_escapes(self):
        self.assertEqual(self.run_gen(), 0)
        page = self.read("PPLQ")
        self.assertNotIn("<script>alert", page)
        self.assertIn("&lt;script&gt;alert(1)&lt;/script&gt;", page)
        self.assertIn("فريق العينة", page)
        self.assertIn('rel="canonical" href="https://claninfo.app/clan/PPLQ/"', page)
        self.assertIn("/add/?from=clan-page", page)
        quoted = self.read("0289PYLQ")
        self.assertIn("Say &quot;hi&quot; &lt;b&gt;", quoted)
        self.assertNotIn("<b> (", quoted)
        one = self.read("GRJ0")
        for want in ("3,100", "Legendary 1", "Germany", "Last 3 wars", "<b>1st</b>52,000 fame", "<b>3rd</b>"):
            self.assertIn(want, one)

    def test_war_without_fame_shows_place_only(self):
        html = clan_pages.wars_html({"recentWars": [{"rank": 2, "trophyChange": 5}, {"rank": 1, "fame": None}]})
        self.assertIn("<b>2nd</b>", html)
        self.assertIn("<b>1st</b>", html)
        for bad in ("undefined", "None", "null", " 0 ", "fame"):
            self.assertNotIn(bad, html)

    def test_bad_tags_skipped(self):
        feed = self.root / "feed.json"
        feed.write_text(json.dumps({"clans": [{"tag": "../x", "name": "a"}, {"tag": "ABC", "name": "b"},
                                              {"tag": "#ccc", "name": "c"}, {"name": "d"}, "x"]}))
        self.run_gen(feed)
        self.assertEqual(sorted(p.name for p in (self.root / "clan").iterdir() if p.is_dir()), ["CCC"])

    def test_dropped_folder_removed_others_kept(self):
        (self.root / "clan" / "CCCC").mkdir()
        (self.root / "clan" / "CCCC" / "index.html").write_text("old")
        (self.root / "clan" / "notes").mkdir()
        self.run_gen()
        self.assertFalse((self.root / "clan" / "CCCC").exists())
        self.assertTrue((self.root / "clan" / "notes").exists())
        self.assertTrue((self.root / "clan" / "index.html").exists())

    def test_idempotent(self):
        self.run_gen()
        first = self.snapshot()
        self.run_gen()
        self.assertEqual(first, self.snapshot())

    def test_bad_feed_writes_nothing(self):
        before = self.snapshot()
        for body in ("not json", '{"clans": 3}', "[]"):
            feed = self.root / "bad.json"
            feed.write_text(body)
            before_bad = self.snapshot()
            self.assertEqual(self.run_gen(feed), 1)
            self.assertEqual(before_bad, self.snapshot())
        self.assertEqual(self.run_gen(self.root / "missing.json"), 1)
        self.assertFalse((self.root / "sitemap.xml").exists())
        self.assertTrue(before)

    def test_sitemap_lists_every_page(self):
        self.run_gen()
        sitemap = (self.root / "sitemap.xml").read_text(encoding="utf-8")
        for tag in ("GRJ0", "PPLQ", "0289PYLQ"):
            self.assertIn(f"https://claninfo.app/clan/{tag}/", sitemap)
        self.assertIn("Sitemap: https://claninfo.app/sitemap.xml", (self.root / "robots.txt").read_text())


    def test_nameless_clan_uses_tag_once(self):
        feed = self.root / "feed.json"
        feed.write_text(json.dumps({"clans": [{"tag": "#CCC", "name": "  "}]}))
        self.run_gen(feed)
        page = self.read("CCC")
        self.assertIn("<title>#CCC Clash Royale clan", page)
        self.assertNotIn("##CCC", page)
        self.assertIn('<h1 id="title" dir="auto">#CCC</h1>', page)

    def test_empty_clans_list_writes_nothing(self):
        feed = self.root / "empty.json"
        feed.write_text('{"clans": []}')
        before = self.snapshot()
        self.assertEqual(self.run_gen(feed), 1)
        self.assertEqual(before, self.snapshot())

    def test_tag_with_trailing_newline_skipped(self):
        feed = self.root / "feed.json"
        feed.write_text(json.dumps({"clans": [{"tag": "GRJ0\n", "name": "n"}, {"tag": "CCC", "name": "ok"}]}))
        self.run_gen(feed)
        self.assertEqual(sorted(p.name for p in (self.root / "clan").iterdir() if p.is_dir()), ["CCC"])


if __name__ == "__main__":
    unittest.main()
