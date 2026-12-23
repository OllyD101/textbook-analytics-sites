"""Text people can read and buttons they can hit, on a phone: nothing under 12px, no control under 24px."""
import re
from pathlib import Path
import pytest
from conftest import open_site

DOCS = Path(__file__).resolve().parents[2] / 'docs'
CHECK = """() => {
  const a = document.querySelector('.page.active'), seen = x => { const b = x.getBoundingClientRect(); return b.width && b.height && getComputedStyle(x).visibility !== 'hidden'; };
  const small = new Set(), tiny = new Set(), w = document.createTreeWalker(a, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) { const p = n.parentElement; if (n.textContent.trim() && seen(p) && parseFloat(getComputedStyle(p).fontSize) < 11.9) small.add(p.tagName + '.' + (p.className.baseVal ?? p.className) + ': ' + n.textContent.trim().slice(0, 30)); }
  // A link inside a sentence is allowed to be the height of its line; everything else needs 24px, counting its label or its enlarged ::after area.
  a.querySelectorAll('button, a[href], select, input, summary, [role=button]').forEach(x => {
    if (!seen(x) || (x.tagName === 'A' && getComputedStyle(x).display === 'inline')) return;
    const b = (x.closest('label') || x).getBoundingClientRect(), c = getComputedStyle(x, '::after');
    const grow = c.content !== 'none' && c.position === 'absolute' ? -Math.min(0, parseFloat(c.top) || 0) - Math.min(0, parseFloat(c.bottom) || 0) : 0;
    if (b.height + grow < 23.9 || b.width < 23.9) tiny.add(x.tagName + '.' + x.className + ' ' + Math.round(b.width) + 'x' + Math.round(b.height));
  });
  return { small: [...small].slice(0, 6), tiny: [...tiny].slice(0, 6), over: document.documentElement.scrollWidth - innerWidth };
}"""


@pytest.mark.parametrize('width', [320, 390])
def test_every_page_is_readable_and_tappable(browser, site_url, width):
    page, errors = open_site(browser, site_url, width=width, height=844, touch=True)
    bad = {}
    for name in page.evaluate("() => [...document.querySelectorAll('.page')].map(p => p.id.slice(5))"):
        if name == 'match':
            page.evaluate("() => { const m = CRICKET_DATA.matches[CRICKET_DATA.matches.length - 1]; openMatchCentre(m.Date, m.Team, m.Opponent); }")
        else:
            page.evaluate("n => showPage(n)", name)
        page.wait_for_timeout(700)
        r = page.evaluate(CHECK)
        if r['small'] or r['tiny'] or r['over'] > 0:
            bad[name] = r
    assert not bad, bad
    assert not errors


def test_the_bottom_bar_keeps_its_labels_when_it_shrinks(browser, site_url):
    page, _ = open_site(browser, site_url, width=320, height=700, touch=True)
    page.evaluate("() => document.getElementById('tabbar').classList.add('tb-small')")
    page.wait_for_timeout(700)
    labels = page.evaluate("""() => [...document.querySelectorAll('#tabbar small')].map(s => { const c = getComputedStyle(s), b = s.getBoundingClientRect(), k = s.closest('button').getBoundingClientRect(), bar = document.getElementById('tabbar').getBoundingClientRect();
      return { t: s.textContent, seen: c.opacity === '1' && b.height > 9, fits: s.scrollWidth <= Math.ceil(k.width) && b.bottom <= bar.bottom }; })""")
    assert len(labels) == 5 and all(x['seen'] and x['fits'] for x in labels), labels


def test_fantasy_and_cards_have_no_tiny_text():
    """Text printed on a trading card is part of the picture (cards are drawn at 250x350 and scaled), so those styles are left out."""
    art = re.compile(r'^\s*(\.card |\.bk-|\.t-[A-Z]|\.spk \.mini|\.pack \.face)')
    for name in ('fantasy', 'fantasy-demo', 'cards'):
        bad = []
        for n, line in enumerate((DOCS / f'{name}.html').read_text(encoding='utf-8').splitlines(), 1):
            if art.match(line) or 'class="sub"' in line:
                continue
            for m in re.finditer(r'font(?:-size)?:[^;}"\']*?(\d*\.?\d+)(px|rem)', line):
                if float(m[1]) < (12 if m[2] == 'px' else .75):
                    bad.append((n, m[0]))
        assert not bad, (name, bad)
