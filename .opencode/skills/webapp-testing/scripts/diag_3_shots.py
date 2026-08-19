from playwright.sync_api import sync_playwright
import sys, os

sys.stdout.reconfigure(encoding='utf-8', errors='replace')
OUT = 'C:/Users/Captain/Desktop/GigApp/.opencode/skills/webapp-testing/scripts'
URL = 'http://localhost:8081'
SAMPLE = os.path.join('C:/Users/Captain/AppData/Local/Temp/opencode', 'sample.txt')

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    page.goto(URL, timeout=120000)
    page.wait_for_load_state('networkidle', timeout=120000)
    page.wait_for_timeout(4000)

    page.get_by_text("Continue with Google", exact=True).first.click(timeout=10000)
    page.wait_for_timeout(6000)
    page.get_by_text("Analyze Document", exact=True).first.click(timeout=10000)
    page.wait_for_timeout(4000)
    page.screenshot(path=f"{OUT}/after_pick.png", full_page=True)
    print("after_pick.png saved")

    with page.expect_file_chooser(timeout=15000) as fc:
        page.get_by_text("UPLOAD FILE", exact=True).first.click(timeout=15000)
    fc.value.set_files(SAMPLE)
    for _ in range(30):
        page.wait_for_timeout(5000)
        if 'embeddings ready' in page.inner_text('body'):
            break
    page.wait_for_timeout(3000)
    page.screenshot(path=f"{OUT}/after_work_top.png", full_page=False)
    page.screenshot(path=f"{OUT}/after_work_full.png", full_page=True)
    print("after_work_*.png saved")

    page.get_by_text("Show extracted text", exact=True).first.click(timeout=5000)
    page.wait_for_timeout(1500)
    page.screenshot(path=f"{OUT}/after_work_text.png", full_page=True)
    print("after_work_text.png saved")
    browser.close()