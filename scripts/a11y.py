"""Accessibility audit with axe-core (WCAG 2.1 A/AA) on the main screens, light and dark.
Usage: start the app (npm run start -- -p 3100), then: python3 scripts/a11y.py [base_url]
"""
import json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3100"
AXE = (Path(__file__).resolve().parent.parent / "node_modules/axe-core/axe.min.js").read_text()

def audit(pg, name, out):
    pg.add_script_tag(content=AXE)
    res = pg.evaluate("""async () => {
      const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa'] }, resultTypes: ['violations'] });
      return r.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length, sample: v.nodes.slice(0,3).map(n => n.target.join(' ') + ' :: ' + (n.failureSummary||'').split('\\n').slice(0,2).join(' ')) }));
    }""")
    out[name] = res
    print(f"{name}: {len(res)} violation types, {sum(v['nodes'] for v in res)} nodes")
    for v in res:
        print(f"   - [{v['impact']}] {v['id']} ({v['nodes']}): {v['help']}")
        for s in v['sample']: print(f"       {s[:220]}")

with sync_playwright() as p:
    b = p.chromium.launch()
    out = {}
    for theme in ["light", "dark"]:
        ctx = b.new_context(viewport={"width": 1300, "height": 900}, reduced_motion="reduce")
        pg = ctx.new_page()
        pg.goto(BASE + "/")
        pg.evaluate(f"localStorage.setItem('briefready:prefs', JSON.stringify({{theme:'{theme}'}})); localStorage.setItem('briefready:toured','1'); localStorage.removeItem('briefready:v1')")
        pg.reload(); pg.wait_for_timeout(1200)
        audit(pg, f"home-{theme}", out)
        pg.get_by_role("button", name="Bakery website").first.click()
        pg.wait_for_selector("[data-tour=slots]"); pg.wait_for_timeout(2200)
        pg.get_by_role("button", name="Why?").first.click(); pg.wait_for_timeout(400)
        audit(pg, f"review-{theme}", out)
        pg.get_by_role("button", name="Add requirement").click(); pg.wait_for_timeout(500)
        audit(pg, f"add-dialog-{theme}", out)
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
        pg.locator("[data-tour=next]").click(); pg.wait_for_timeout(1200)
        audit(pg, f"brief-{theme}", out)
        # Round 3: the reply panel, an app review with out-of-scope work, and a Hindi request.
        pg.get_by_role("button", name="Use the sample reply").click()
        pg.get_by_role("button", name="Update review with reply").click()
        pg.wait_for_selector("#reply-panel"); pg.wait_for_timeout(2200)
        audit(pg, f"reply-panel-{theme}", out)
        pg.get_by_role("button", name="New request").first.click(); pg.wait_for_timeout(800)
        pg.get_by_role("button", name="Online store").first.click()
        pg.wait_for_selector("[data-tour=slots]"); pg.wait_for_timeout(2200)
        audit(pg, f"store-review-{theme}", out)
        pg.locator("[data-tour=next]").click(); pg.wait_for_timeout(1200)
        audit(pg, f"store-brief-{theme}", out)
        pg.get_by_role("button", name="New request").first.click(); pg.wait_for_timeout(800)
        pg.get_by_role("button", name="Hindi request").first.click()
        pg.wait_for_selector("[data-tour=slots]"); pg.wait_for_timeout(2200)
        audit(pg, f"hindi-review-{theme}", out)
        pg.goto(BASE + "/evaluation"); pg.wait_for_timeout(800)
        audit(pg, f"evaluation-{theme}", out)
        pg.goto(BASE + "/status"); pg.wait_for_timeout(800)
        audit(pg, f"status-{theme}", out)
        ctx.close()
    b.close()
    total = sum(len(v) for v in out.values())
    Path("/tmp/a11y.json").write_text(json.dumps(out, indent=1))
    print("TOTAL violation types:", total)
