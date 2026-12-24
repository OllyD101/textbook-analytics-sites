"""Draws the iPhone start-up pictures (docs/icons/splash): the loading screen before its words appear, so one turns into the other.
Run again if the loading screen's colours or crest change:  python3 frontend/start_screens.py   (needs Playwright, Pillow)
"""
import io
import re
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
HEAD, BODY = ((ROOT / "frontend/src" / f).read_text(encoding="utf-8") for f in ("000-head.html", "020-body.html"))
SCREENS = re.findall(r'device-width: (\d+)px\) and \(device-height: (\d+)px\) and \(-webkit-device-pixel-ratio: (\d)\).*?(splash-\d+x\d+\.png)', HEAD)
CSS = re.search(r"(?:^|>)(\.ld\{[^}]*\})", BODY, re.M).group(1)
STATUS = {667: 20, 780: 50, 812: 47, 844: 47, 852: 59, 874: 62, 896: 47, 926: 47, 932: 59, 956: 62}    # height of the phone's status bar

with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h, ratio, name in SCREENS:
        pg = b.new_page(viewport={"width": int(w), "height": int(h)}, device_scale_factor=int(ratio))
        pg.goto((ROOT / "docs/privacy.html").as_uri())
        pg.set_content(f'<base href="{(ROOT / "docs").as_uri()}/"><style>body{{margin:0}}{CSS}.ld{{padding-top:{44 + STATUS[int(h)]}px!important}}</style>'
                       '<div class="ld"><img src="logo.png" style="width:64px;height:64px;object-fit:contain"></div>', wait_until="load")
        pg.wait_for_function("() => document.images[0].naturalWidth > 0")
        Image.open(io.BytesIO(pg.screenshot())).convert("RGB").quantize(128, dither=Image.Dither.NONE).save(ROOT / "docs/icons/splash" / name, optimize=True)
        pg.close()
        print(name)
