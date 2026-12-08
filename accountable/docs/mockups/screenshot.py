"""Screenshot each mockup HTML in this folder to a PNG beside it.

Run from the repo root:  uv run --with playwright python docs/mockups/screenshot.py [name.html ...]
Uses the installed Google Chrome, so no browser download is needed.
"""

import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

here = Path(__file__).parent
names = sys.argv[1:] or sorted(p.name for p in here.glob("*.html"))

with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome")
    for name in names:
        html = here / name
        errors = []
        page = browser.new_page(viewport={"width": 1520, "height": 1000})
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(html.resolve().as_uri(), wait_until="networkidle")
        page.evaluate("document.fonts.ready")
        page.wait_for_timeout(300)
        out = html.with_suffix(".png")
        page.screenshot(path=str(out), full_page=True)
        print(f"{out.name}" + (f"  errors: {errors}" if errors else ""))
        page.close()
    browser.close()
