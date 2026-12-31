"""Card packs: what each one costs, what's promised inside, and that points can't be made for nothing.
Packs are random, so each kind is opened many times."""
import pytest
from conftest import open_site

ORDER = ["common", "rare", "epic", "legendary", "one"]


@pytest.fixture(scope="module")
def page(browser, site_url):
    page, errors = open_site(browser, site_url, 390, 844, init="window.CARDS_OFFLINE = true;")
    page.goto(f"{site_url}/cards.html")
    page.wait_for_function("() => typeof CARDS !== 'undefined' && CARDS.length && typeof ST !== 'undefined' && ST && document.getElementById('pack')", timeout=30000)
    page.evaluate("async () => { await openPack('weekly', null, true); closeReveal('pack'); }")          # the starter
    yield page
    assert not errors
    page.context.close()


def packs(page, kind, opt=None, n=300):
    """[[rarity, type, team, year, id] for each card] for each of n packs"""
    return page.evaluate("([k, o, n]) => Array.from({ length: n }, () => makePack(k, o).map(c => [c.r, c.t, c.team || '', c.year || '', c.id]))", [kind, opt, n])


def rarities(pack):
    return sorted((ORDER.index(c[0]) for c in pack), reverse=True)


@pytest.mark.parametrize("kind", ["weekly", "standard"])
def test_five_cards_with_one_rare_or_better(page, kind):
    for p in packs(page, kind):
        assert len(p) == 5 and rarities(p)[0] >= 1 and sum(r == 0 for r in rarities(p)) >= 3, p
        assert len({c[4] for c in p}) == 5                                                               # no card twice in a pack


def test_the_starter_pack(page):
    page.evaluate("ST.me = 'Jordan Callis'")
    for p in packs(page, "starter", n=60):
        assert len(p) == 10 and p[0][4] == "P:Jordan Callis" and rarities(p)[:3] >= [2, 1, 1]


def test_what_the_shop_promises(page):
    assert all(len(p) == 3 and rarities(p)[-1] >= 2 for p in packs(page, "gold"))
    assert all(len(p) == 1 and rarities(p)[0] >= 3 for p in packs(page, "legend"))
    assert all(len(p) == 5 and all(c[1] in "PS" and c[2] == "2nd" for c in p) for p in packs(page, "xi", "2nd", 80))
    assert all(len(p) == 5 and all(c[1] in "HFMC" for c in p) for p in packs(page, "moments", n=80))
    assert all(len(p) == 5 and all(c[3] == "2019" for c in p if c[1] == "S") for p in packs(page, "season", "2019", 80))
    special = packs(page, "special", n=80)
    assert all(len(p) == 3 and sum(c[1] == "X" for c in p) == 1 and rarities(p)[1] >= 1 for p in special), special[0]


def test_one_of_ones_are_rare(page):
    """About 1 in 100 free packs: 0.5% for each of the two open slots."""
    n = sum(c[0] == "one" for p in packs(page, "weekly", n=6000) for c in p)
    assert 20 <= n <= 120, n


def open_pack(page, kind, opt=None):
    return page.evaluate("""async ([k, o]) => { const a = ST.pts, b = Object.values(ST.have).reduce((x, y) => x + y, 0); await openPack(k, o, true);
        const res = RV && RV.res ? RV.res.map(r => [r.isNew, r.pts, DUPE_PTS[r.c.r]]) : null; if (RV) closeReveal('pack');
        return { before: a, after: ST.pts, got: Object.values(ST.have).reduce((x, y) => x + y, 0) - b, res }; }""", [kind, opt])


COST = {"standard": 100, "xi": 150, "season": 150, "moments": 300, "special": 400, "gold": 900, "legend": 1500}


@pytest.mark.parametrize("kind", COST)
def test_a_shop_pack_is_paid_for(page, kind):
    opt = {"xi": "1st", "season": "2026"}.get(kind)
    page.evaluate(f"ST.pts = {COST[kind] - 1}")
    r = open_pack(page, kind, opt)
    assert r["got"] == 0 and r["after"] == COST[kind] - 1                                                 # a point short: nothing happens
    page.evaluate(f"ST.pts = {COST[kind]}")
    r = open_pack(page, kind, opt)
    assert r["got"] > 0 and r["after"] == sum(x[1] for x in r["res"])                                    # paid, then points for the new cards


def test_only_new_cards_earn_points(page):
    r = open_pack(page, "weekly")
    assert all(pts == (worth if new else 0) for new, pts, worth in r["res"]) and r["after"] - r["before"] == sum(x[1] for x in r["res"])
    page.evaluate("CARDS.forEach(c => { ST.have[c.id] = ST.have[c.id] || 1; })")
    r = open_pack(page, "weekly")
    assert r["after"] == r["before"] and r["got"] == 5                                                   # has everything: no points to farm


def test_buying_one_card(page):
    buy = "([id, pts]) => { ST.pts = pts; const b = document.createElement('button'); document.body.append(b); buy(id, b); b.remove(); return [ST.pts, ST.have[id] || 0]; }"
    for rar, cost in {"common": 50, "rare": 200, "epic": 600, "legendary": 2000}.items():
        cid = page.evaluate("r => { const c = CARDS.find(c => c.r === r && c.t !== 'X'); delete ST.have[c.id]; return c.id; }", rar)
        assert page.evaluate(buy, [cid, cost - 1]) == [cost - 1, 0]
        assert page.evaluate(buy, [cid, cost + 5]) == [5, 1]
        assert page.evaluate(buy, [cid, cost + 5]) == [cost + 5, 1]                                      # already has it
    one = page.evaluate("(() => { const c = CARDS.find(c => c.r === 'one'); delete ST.have[c.id]; return c.id; })()")
    assert page.evaluate(buy, [one, 99999]) == [99999, 0]                                                # a 1 of 1 can't be bought


def test_a_one_of_one_somebody_beat_you_to(page):
    """The database says no: the card becomes a Legendary, and the next pull leaves it alone."""
    got = page.evaluate("""async () => { const c = CARDS.find(c => c.r === 'one'), keep = [NET.ok, NET.user, NET.sb, NET.ones, loadOnes]; let asked = 0;
        NET.ok = true; NET.user = { id: 'me' }; NET.ones = {}; loadOnes = async () => { NET.ones[c.id] = { user_id: 'them' }; };
        NET.sb = { from: () => ({ insert: async () => { asked++; return { error: { message: 'duplicate key' } }; } }) };
        const out = await claimOnes([c]), later = Array.from({ length: 200 }, () => pickCard('one', {}).id);
        [NET.ok, NET.user, NET.sb, NET.ones, loadOnes] = keep; return [out.map(x => x.r), asked, later.includes(c.id)]; }""")
    assert got == [["legendary"], 1, False]
