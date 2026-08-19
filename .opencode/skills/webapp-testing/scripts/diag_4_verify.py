from playwright.sync_api import sync_playwright
import sys, os

sys.stdout.reconfigure(encoding='utf-8', errors='replace')
OUT = 'C:/Users/Captain/Desktop/GigApp/.opencode/skills/webapp-testing/scripts'
URL = 'http://localhost:8081'
SAMPLE = os.path.join('C:/Users/Captain/AppData/Local/Temp/opencode', 'sample.txt')

MEASURE_JS = """() => {
  const out = [];
  for (const el of document.querySelectorAll('div')) {
    const t = (el.innerText || '').trim();
    if (!t || t.length > 60) continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    out.push({t, x: r.x, y: r.y, w: r.width, h: r.height});
  }
  const kept = out.filter((a, i) => !out.some((b, j) => j !== i &&
    b.x >= a.x - 1 && b.y >= a.y - 1 &&
    b.x + b.w <= a.x + a.w + 1 && b.y + b.h <= a.y + a.h + 1 &&
    (b.w < a.w || b.h < a.h)));
  const ov = [];
  for (let i = 0; i < kept.length; i++) for (let j = i + 1; j < kept.length; j++) {
    const a = kept[i], b = kept[j];
    const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
    const iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    const area = ix * iy;
    if (area <= 0) continue;
    const small = Math.min(a.w * a.h, b.w * b.h);
    if (small <= 0) continue;
    const ratio = area / small;
    if (ratio > 0.15) ov.push([a.t.slice(0, 36), b.t.slice(0, 36), Math.round(ratio * 100) / 100]);
  }
  return { kept, ov };
}"""

def safe(t):
    return t.encode('ascii', 'ignore').decode('ascii')

def dump(page, tag):
    data = page.evaluate(MEASURE_JS)
    print(f"=== {tag}: {len(data['kept'])} text blocks, {len(data['ov'])} overlaps ===")
    for t1, t2, r in data['ov']:
        print(f"  OVERLAP {r}: [{safe(t1)}]  <->  [{safe(t2)}]")
    for k in data['kept']:
        print(f"  {safe(k['t'][:44])!r} | x={k['x']:.0f} y={k['y']:.0f} w={k['w']:.0f} h={k['h']:.0f}")
    return data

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

    # 1. Welcome screen
    page.screenshot(path=f"{OUT}/verify_welcome.png", full_page=True)
    body = page.inner_text('body')
    assert 'Welcome to Document Scanner' in body, "FAIL: Welcome title missing"
    assert 'UPLOAD FILE' in body, "FAIL: Upload button missing"
    assert 'GET AI ANALYSIS' not in body, "FAIL: GET AI ANALYSIS still present"
    assert 'GENERATE LETTER' not in body, "FAIL: GENERATE LETTER still present"
    print("PASS: Welcome screen shows correctly, buttons removed")
    dump(page, "welcome")

    # 2. Upload
    with page.expect_file_chooser(timeout=15000) as fc:
        page.get_by_text("UPLOAD FILE", exact=True).first.click(timeout=15000)
    fc.value.set_files(SAMPLE)
    for _ in range(30):
        page.wait_for_timeout(5000)
        if 'embeddings ready' in page.inner_text('body'):
            break
    page.wait_for_timeout(3000)

    # 3. Scanner screen
    page.screenshot(path=f"{OUT}/verify_scanner.png", full_page=True)
    body = page.inner_text('body')
    assert 'Welcome to Document Scanner' not in body, "FAIL: Welcome still visible after upload"
    assert 'GET AI ANALYSIS' not in body, "FAIL: GET AI ANALYSIS still present after upload"
    assert 'GENERATE LETTER' not in body, "FAIL: GENERATE LETTER still present after upload"
    assert 'SAVE TO VAULT' in body, "FAIL: SAVE TO VAULT missing"
    assert 'DELETE / CLEAR' in body, "FAIL: DELETE / CLEAR missing"
    assert 'Ask about this document' in body, "FAIL: Chat box missing"
    print("PASS: Scanner screen shows correctly with chat + save + delete")
    dump(page, "scanner")

    browser.close()
    print("ALL CHECKS PASSED")