from playwright.sync_api import sync_playwright
import sys

URL = 'http://localhost:8081'
OUT = sys.argv[1] if len(sys.argv) > 1 else 'C:/Users/Captain/AppData/Local/Temp/opencode'

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    errors = []
    page.on("pageerror", lambda e: errors.append(f"PAGEERROR: {e}"))
    page.on("console", lambda m: errors.append(f"CONSOLE[{m.type}]: {m.text}") if m.type in ("error", "warning") else None)
    page.goto(URL, timeout=120000)
    page.wait_for_load_state('networkidle', timeout=120000)
    page.wait_for_timeout(6000)

    page.screenshot(path=f"{OUT}/recon_login.png", full_page=True)

    texts = page.eval_on_selector_all("div", "els => els.map(e => e.innerText).filter(t => t && t.trim().length > 0)")
    seen = set()
    print("=== VISIBLE TEXTS ===")
    for t in texts:
        key = t.strip()[:60]
        if key not in seen:
            seen.add(key)
            print(repr(t.strip()[:120]))

    print("=== BUTTONS / CLICKABLES ===")
    for el in page.locator("div[role=button], button").all():
        txt = (el.inner_text() or '').strip()[:60]
        box = el.bounding_box()
        print(f"  role=button text={txt!r} box={box}")

    if errors:
        print("=== ERRORS ===")
        for e in errors[:20]:
            print(e)

    browser.close()