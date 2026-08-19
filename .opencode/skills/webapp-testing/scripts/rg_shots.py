"""
Final screenshots of the Report Generator flow
"""
from playwright.sync_api import sync_playwright
import sys

sys.stdout.reconfigure(encoding='utf-8', errors='replace')
OUT = 'C:/Users/Captain/Desktop/GigApp/.opencode/skills/webapp-testing/scripts'
URL = 'http://localhost:8081'

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={"width": 1280, "height": 800})

    # Stub both AI endpoints
    def handle_formal(route):
        route.fulfill(status=200, content_type='application/json',
            body='{"choices":[{"message":{"content":"Dear Zomato Support,\\n\\nI am writing to formally appeal the suspension of my delivery partner account (ID: partner_9876). The account was suspended on January 15, 2026 without clear justification provided.\\n\\nDuring my time as a delivery partner, I maintained a 4.6 customer rating and completed over 2,300 deliveries. I believe this suspension may be the result of a misunderstanding regarding a customer complaint on January 12, 2026.\\n\\nI respectfully request that you review my account history and reinstate my access. I am happy to provide any additional information needed. Please respond within 7 days.\\n\\nThank you for your attention to this matter.\\n\\nSincerely,\\nDelivery Partner"}}],"usage":{"prompt_tokens":100,"completion_tokens":150,"total_tokens":250}}')

    def handle_direct(route):
        route.fulfill(status=200, content_type='application/json',
            body='{"choices":[{"message":{"content":"To: delivery-partner@zomato.com\\n\\nMy account was suspended on January 15, 2026. I was never given a proper reason.\\n\\nIn 2,300+ deliveries I held a 4.6 rating. This suspension is unwarranted and based on a single disputed complaint from January 12.\\n\\nI need my account reinstated immediately. I expect a written explanation and full restoration within 7 days.\\n\\nThis matter requires urgent attention."}}],"usage":{"prompt_tokens":100,"completion_tokens":120,"total_tokens":220}}')

    page.route('**/chat/completions', handle_formal)
    page.route('**/v1/chat/completions', handle_direct)

    # Login
    page.goto(URL, timeout=120000)
    page.wait_for_load_state('networkidle', timeout=120000)
    page.wait_for_timeout(4000)
    page.get_by_text("Continue with Google", exact=True).first.click(timeout=10000)
    page.wait_for_timeout(6000)

    # Navigate to Report Generator
    page.locator('h2.card-title:has-text("Generate Letter")').first.click(timeout=8000)
    page.wait_for_timeout(3000)

    # Step 1 screenshot
    page.screenshot(path=f"{OUT}/final_rg_step1.png", full_page=True)

    # Select type
    page.get_by_text("Account Suspension Appeal", exact=True).first.click(timeout=5000)
    page.wait_for_timeout(1500)

    # Step 2 screenshot
    page.screenshot(path=f"{OUT}/final_rg_step2.png", full_page=True)

    # Fill form
    page.get_by_label("Platform / Account Name").first.fill("Zomato")
    page.get_by_label("Account ID / Registered Email").first.fill("partner_9876")
    page.get_by_label("Date of Suspension").first.fill("January 15, 2026")
    page.get_by_label("Reason Given for Suspension").first.fill("No clear reason given. Possibly related to a customer complaint.")
    page.get_by_label("Case facts and details").first.fill("My Zomato delivery account was suspended on January 15, 2026 without proper explanation. I have a 4.6 rating across 2300+ deliveries. A customer filed a complaint on January 12 but I believe it was resolved.")
    page.wait_for_timeout(500)

    # Step 2 filled screenshot
    page.screenshot(path=f"{OUT}/final_rg_step2_filled.png", full_page=True)

    # Generate
    page.once('dialog', lambda d: d.accept())
    page.get_by_role("button", name="Generate letter").first.click(timeout=5000)
    page.wait_for_timeout(3000)

    # Step 3 screenshot
    page.screenshot(path=f"{OUT}/final_rg_step3.png", full_page=True)

    # Select Option A
    page.get_by_text("Use this letter", exact=True).first.click(timeout=5000)
    page.wait_for_timeout(1500)

    # Step 4 screenshot
    page.screenshot(path=f"{OUT}/final_rg_step4.png", full_page=True)

    browser.close()
    print("Screenshots saved to", OUT)
