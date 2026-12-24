"""Words stand out from what's behind them: 4.5 to 1, or 3 to 1 for large ones (WCAG AA). Text over a picture or a gradient isn't measured."""
from conftest import open_site

FAINT = r"""()=>{const L=c=>{c=c.map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*c[0]+.7152*c[1]+.0722*c[2]},P=s=>{const m=s.match(/[\d.]+/g);return m?m.map(Number):[0,0,0,0]};
const bg=e=>{let st=[];for(;e;e=e.parentElement){const cs=getComputedStyle(e);if(cs.backgroundImage!=='none'&&/gradient|url/.test(cs.backgroundImage))return null;const c=P(cs.backgroundColor);if(c.length<4||c[3]>0){st.push(c);if(c.length<4||c[3]===1)break}}let b=[13,17,23];for(const c of st.reverse()){const a=c.length<4?1:c[3];b=b.map((v,i)=>v*(1-a)+c[i]*a)}return b};
const out={};const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(!n.textContent.trim())continue;const e=n.parentElement;if(!e||!e.offsetParent||e.closest('button:disabled,[aria-hidden=true]')||/SCRIPT|STYLE/.test(e.tagName))continue;const cs=getComputedStyle(e);if(cs.opacity==='0'||cs.visibility==='hidden')continue;const b=bg(e);if(!b)continue;let c=P(cs.color);const a=c.length<4?1:c[3];c=c.slice(0,3).map((v,i)=>v*a+b[i]*(1-a));const l=[L(c),L(b)].sort((x,y)=>y-x),r=(l[0]+.05)/(l[1]+.05),big=parseFloat(cs.fontSize)>=24||(parseFloat(cs.fontSize)>=18.66&&+cs.fontWeight>=700);if(r<(big?3:4.5)){const k=(e.className||e.tagName)+' in '+((e.parentElement||{}).className||'')+'|'+cs.color+'|'+b.map(Math.round);out[k]=out[k]||[r.toFixed(2),e.textContent.trim().slice(0,24),0];out[k][2]++}}return out}"""
EMPTY = {"status": 200, "content_type": "application/json", "headers": {"access-control-allow-origin": "*", "access-control-allow-headers": "*"}, "body": "[]"}


def test_every_page_of_the_stats_site(browser, site_url):
    page, errors = open_site(browser, site_url, width=390)
    bad = {}
    for n in page.evaluate("() => [...document.querySelectorAll('.page')].map(p => p.id.replace('page-', ''))"):
        page.evaluate("n => showPage(n)", n); page.wait_for_timeout(500)
        for t in page.evaluate("n => [...document.querySelectorAll('#page-' + n + ' .tab[data-t]')].map(x => x.dataset.t)", n) or [None]:
            if t: page.evaluate("([n, t]) => showTab(n, t, null)", [n, t]); page.wait_for_timeout(200)
            for k, v in page.evaluate(FAINT).items(): bad.setdefault(k, [n, t, v])
    assert bad == {} and not errors


def test_fantasy_and_cards(browser, site_url):
    b = site_url.rsplit("/index.html", 1)[0].rstrip("/"); p = browser.new_context(viewport={"width": 390, "height": 844}).new_page()
    p.route("**/*supabase.co/**", lambda r: r.fulfill(**EMPTY)); bad, looked = {}, 0
    def look(name):
        nonlocal looked
        p.wait_for_timeout(400); looked += 1
        for k, v in p.evaluate(FAINT).items(): bad.setdefault(k, [name, v])
    p.goto(b + "/fantasy-demo.html"); p.wait_for_selector(".start"); look("fantasy home"); p.evaluate("() => fillTeam()")
    for v in ("team", "transfers", "points", "league", "rules", "awards"): p.evaluate("v => go(v)", v); look("fantasy " + v)
    p.goto(b + "/fantasy.html"); p.wait_for_selector(".login"); look("fantasy sign-in")
    p.goto(b + "/cards.html"); p.wait_for_selector(".intro"); look("cards signed out")
    p.evaluate("() => { NET.sb = null; NET.ok = false; NET.user = null; ST = freshState(); ST.starter = true; CARDS.slice(0, 40).forEach(c => ST.have[c.id] = 1); }")
    for v in ("pack", "col", "sets", "shop", "club", "how"): p.evaluate("v => setView(v)", v); look("cards " + v)
    assert looked == 15 and bad == {}
