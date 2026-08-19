from playwright.sync_api import sync_playwright
import sys
import time

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.goto('http://localhost:8081', timeout=120000)
    page.wait_for_load_state('networkidle', timeout=120000)
    time.sleep(5)
    page.screenshot(path='/tmp/gigapp.png', full_page=True)
    console_logs = []
    page.on("console", lambda msg: console_logs.append(msg.text))
    content = page.content()
    print("=== PAGE LOADED ===", flush=True)
    print(f"Screenshot saved", flush=True)
    page.wait_for_timeout(3000)
    browser.close()
