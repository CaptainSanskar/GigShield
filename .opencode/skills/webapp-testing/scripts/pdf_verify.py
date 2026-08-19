"""
Verify PDF download + Save Draft removal
Tests: formal letter iframe, no top-level window.print, no Save Draft button
"""
from playwright.sync_api import sync_playwright
import sys

sys.stdout.reconfigure(encoding='utf-8', errors='replace')
OUT = 'C:/Users/Captain/Desktop/GigApp/.opencode/skills/webapp-testing/scripts'
URL = 'http://localhost:8081'

def run():
    results = []
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1280, "height": 800})

        # Stub AI responses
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

        # Select type + fill form
        page.get_by_text("Account Suspension Appeal", exact=True).first.click(timeout=5000)
        page.wait_for_timeout(1500)
        page.get_by_label("Platform / Account Name").first.fill("Zomato")
        page.get_by_label("Account ID / Registered Email").first.fill("partner_9876")
        page.get_by_label("Date of Suspension").first.fill("January 15, 2026")
        page.get_by_label("Reason Given for Suspension").first.fill("No clear reason given.")
        page.get_by_label("Case facts and details").first.fill("My Zomato delivery account was suspended on January 15, 2026 without proper explanation. I have a 4.6 rating across 2300+ deliveries.")
        page.wait_for_timeout(500)

        # Generate (accept confirm dialog)
        page.once('dialog', lambda d: d.accept())
        page.get_by_role("button", name="Generate letter").first.click(timeout=5000)
        page.wait_for_timeout(3000)

        # Select Option A
        page.get_by_text("Use this letter", exact=True).first.click(timeout=5000)
        page.wait_for_timeout(1500)

        # --- Test: Save Draft button is GONE ---
        result_text = page.inner_text('body')
        has_save_draft = 'Save Draft' in result_text
        print(f"{'PASS' if not has_save_draft else 'FAIL'}: Save Draft button removed")
        results.append(('save_draft_removed', not has_save_draft))

        # --- Test: Copy + Download still present ---
        has_copy = 'Copy to Clipboard' in result_text
        has_download = 'Download PDF' in result_text
        print(f"{'PASS' if has_copy else 'FAIL'}: Copy to Clipboard still present")
        results.append(('copy_present', has_copy))
        print(f"{'PASS' if has_download else 'FAIL'}: Download PDF still present")
        results.append(('download_present', has_download))

        # --- Intercept iframe creation and window.print ---
        page.evaluate("""() => {
            window.__topPrintCalled = false;
            window.__iframesCreated = [];

            // Track iframes
            const origCreate = document.createElement.bind(document);
            document.createElement = function(tag) {
                const el = origCreate(tag);
                if (tag.toLowerCase() === 'iframe') {
                    const origSetAttr = el.setAttribute.bind(el);
                    el.setAttribute = function(name, val) {
                        if (name === 'title' && val === 'Print letter') {
                            window.__printIframe = el;
                        }
                        return origSetAttr(name, val);
                    };
                    window.__iframesCreated.push(el);
                }
                return el;
            };

            // Track top-level print
            const origPrint = window.print.bind(window);
            window.print = () => { window.__topPrintCalled = true; origPrint(); };
        }""")

        # Click Download PDF
        page.get_by_text("Download PDF", exact=True).first.click(timeout=5000)
        page.wait_for_timeout(1000)

        # --- Test: Top-level window.print was NOT called ---
        top_print = page.evaluate("window.__topPrintCalled")
        print(f"{'PASS' if not top_print else 'FAIL'}: Top-level window.print NOT called (not printing app page)")
        results.append(('no_top_print', not top_print))

        # --- Test: Our hidden print iframe was created ---
        iframe_count = page.evaluate("window.__iframesCreated.length")
        has_iframe = iframe_count > 0
        print(f"{'PASS' if has_iframe else 'FAIL'}: Print iframe was created ({iframe_count} iframes)")
        results.append(('print_frame', has_iframe))

        if has_iframe:
            # Get the iframe element and read its srcdoc/content
            html_content = page.evaluate("""() => {
                const iframe = window.__iframesCreated[0];
                try {
                    const doc = iframe.contentDocument || iframe.contentWindow.document;
                    return doc.documentElement.outerHTML || '';
                } catch(e) {
                    return 'CROSS_ORIGIN_ERROR: ' + e.message;
                }
            }""")

            has_brand = 'Gig Shield' in html_content
            has_recipient = 'recipient' in html_content and 'To:' in html_content
            has_subject = 'Account Suspension Appeal' in html_content or 'Subject' in html_content
            has_body = 'partner_9876' in html_content or 'suspended' in html_content.lower()
            has_disclaimer = 'AI-generated' in html_content
            has_serif = 'Georgia' in html_content or 'Times New Roman' in html_content
            has_page = '@page' in html_content or 'A4' in html_content
            has_media_print = '@media print' in html_content

            print(f"{'PASS' if has_brand else 'FAIL'}: Letter has Gig Shield letterhead")
            results.append(('letter_brand', has_brand))
            print(f"{'PASS' if has_recipient else 'FAIL'}: Letter has recipient (Zomato)")
            results.append(('letter_recipient', has_recipient))
            print(f"{'PASS' if has_subject else 'FAIL'}: Letter has subject line")
            results.append(('letter_subject', has_subject))
            print(f"{'PASS' if has_body else 'FAIL'}: Letter has body content")
            results.append(('letter_body', has_body))
            print(f"{'PASS' if has_disclaimer else 'FAIL'}: Letter has footer disclaimer")
            results.append(('letter_disclaimer', has_disclaimer))
            print(f"{'PASS' if has_serif else 'FAIL'}: Letter uses professional serif typography")
            results.append(('letter_typography', has_serif))
            print(f"{'PASS' if has_page else 'FAIL'}: Letter has @page print layout")
            results.append(('letter_page', has_page))
            print(f"{'PASS' if has_media_print else 'FAIL'}: Letter has @media print styles")
            results.append(('letter_media_print', has_media_print))

            # Save the HTML for user inspection
            with open(f"{OUT}/pdf_letter_output.html", 'w', encoding='utf-8') as f:
                f.write(html_content)
            print(f"  Letter HTML saved: pdf_letter_output.html")

        browser.close()

    print("\n=== SUMMARY ===")
    all_pass = all(r[1] for r in results)
    for name, passed in results:
        print(f"  {'PASS' if passed else 'FAIL'}: {name}")
    print(f"\n{'ALL CHECKS PASSED' if all_pass else 'SOME CHECKS FAILED'}")

run()
