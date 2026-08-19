from playwright.sync_api import sync_playwright
import sys, os, json

sys.stdout.reconfigure(encoding='utf-8', errors='replace')

OUT = 'C:/Users/Captain/AppData/Local/Temp/opencode'
URL = 'http://localhost:8081'
SAMPLE = os.path.join(OUT, 'sample.txt')

if not os.path.exists(SAMPLE):
    with open(SAMPLE, 'w', encoding='utf-8') as f:
        f.write("Worker contract between GigApp and courier partner.\n"
                "Weekly payout is 4200 INR after commission.\n"
                "Notice period for termination is seven days.\n")

MEASURE_JS = """() => {
  const out = [];
  for (const el of document.querySelectorAll('div')) {
    const t = (el.innerText || '').trim();
    if (!t || t.length > 60) continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    const s = getComputedStyle(el);
    const p = el.parentElement;
    const ps = p ? getComputedStyle(p) : null;
    out.push({t, x: r.x, y: r.y, w: r.width, h: r.height,
      display: s.display, pos: s.position, fd: s.flexDirection, ow: s.overflowX + '/' + s.overflowY,
      pfd: ps ? ps.flexDirection : null, ppos: ps ? ps.position : null,
      pdisp: ps ? ps.display : null, pjust: ps ? ps.justifyContent : null});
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
    print(f"=== {tag}: {len(data['kept'])} leaf text blocks, {len(data['ov'])} overlaps ===")
    for t1, t2, r in data['ov']:
        print(f"  OVERLAP {r}: [{safe(t1)}]  <->  [{safe(t2)}]")
    for k in data['kept']:
        print(f"  {k['t'][:44]!r} | x={k['x']:.0f} y={k['y']:.0f} w={k['w']:.0f} h={k['h']:.0f} | d={k['display']} pos={k['pos']} fd={k['fd']} | pfd={k['pfd']} ppos={k['ppos']} pjust={k['pjust']}")
    return data

def run(viewport, tag, do_upload=True):
    print(f"\n########## VIEWPORT {viewport} ({tag}) ##########")
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport=viewport)
        errs = []
        page.on("pageerror", lambda e: errs.append(f"PAGEERROR: {e}"))
        page.goto(URL, timeout=120000)
        page.wait_for_load_state('networkidle', timeout=120000)
        page.wait_for_timeout(4000)

        page.get_by_text("Continue with Google", exact=True).first.click(timeout=10000)
        page.wait_for_timeout(6000)

        try:
            page.get_by_text("Analyze Document", exact=True).first.click(timeout=10000)
            page.wait_for_timeout(4000)
            print("quick action clicked")
        except Exception as e:
            print(f"quick action failed: {e}")
            page.screenshot(path=f"{OUT}/{tag}_navfail.png", full_page=True)

        page.screenshot(path=f"{OUT}/{tag}_pick.png", full_page=True)
        dump(page, tag + "-pick")

        if do_upload and page.get_by_text("UPLOAD FILE", exact=True).count() > 0:
            with page.expect_file_chooser(timeout=15000) as fc:
                page.get_by_text("UPLOAD FILE", exact=True).first.click(timeout=15000)
            fc.value.set_files(SAMPLE)
            print("file set, waiting for processing...")
            waited = 0
            while waited < 240:
                page.wait_for_timeout(5000)
                waited += 5
                body = page.inner_text('body')
                if 'embeddings ready' in body:
                    print(f"session ready after ~{waited}s")
                    break
                if 'Could not' in body or 'Failed to' in body:
                    print(f"error state after ~{waited}s")
                    break
            page.wait_for_timeout(4000)
            page.screenshot(path=f"{OUT}/{tag}_work.png", full_page=True)
            dump(page, tag + "-work")
        else:
            print("upload skipped")

        if errs:
            print("=== ERRORS ===")
            for e in errs[:15]:
                print(e)
        browser.close()

run({"width": 1280, "height": 800}, "wide1280")
run({"width": 600, "height": 760}, "narrow600")