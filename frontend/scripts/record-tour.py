"""Réenregistre la capsule vidéo de l'accueil à partir de l'application en cours.

Prérequis : backend sur http://localhost:8000 (compte demo@smartdeck.ai, base de démo seedée),
frontend sur http://localhost:3000, Google Chrome installé dans /usr/bin/google-chrome.
Puis convertir le .webm en .mp4 (ffmpeg) et le placer dans public/demo/ (voir DESIGN.md).
"""
import asyncio, json, time
from playwright.async_api import async_playwright

marks = {}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 1280, "height": 720},
                                  record_video_dir="/tmp/rec", record_video_size={"width": 1280, "height": 720})
        page = await ctx.new_page()
        t0 = time.monotonic()
        mark = lambda name: marks.__setitem__(name, round(time.monotonic() - t0, 1))
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))

        mark("Landing")
        await page.goto("http://localhost:3000/")
        await page.wait_for_timeout(3000)
        await page.evaluate("document.getElementById('features').scrollIntoView({behavior:'smooth'})")
        await page.wait_for_timeout(2200)
        await page.evaluate("window.scrollTo({top:0,behavior:'instant'})")
        await page.wait_for_timeout(600)

        # Session : jeton posé dans le stockage du navigateur (identifiants non affichés à l'écran)
        await page.evaluate("""async () => {
          const r = await fetch('http://localhost:8000/api/auth/login', {method:'POST', headers:{'content-type':'application/json'},
            body: JSON.stringify({email:'demo@smartdeck.ai', password:'password123', remember:true})});
          const d = await r.json(); localStorage.setItem('smartdeck-token', d.token);
        }""")

        mark("Dashboard")
        await page.goto("http://localhost:3000/dashboard")
        await page.wait_for_timeout(3000)

        mark("Create")
        await page.locator("a[href='/create']").first.click()
        await page.wait_for_url("**/create", timeout=15000)
        await page.wait_for_timeout(1500)
        await page.get_by_role("button", name="Skip, start from a topic").click()
        await page.wait_for_timeout(1000)
        await page.get_by_placeholder("Q3 Growth Strategy").click()
        await page.get_by_placeholder("Q3 Growth Strategy").type("Automation roadmap 2027", delay=55)
        await page.wait_for_timeout(700)
        await page.get_by_role("button", name="Next").click()
        await page.wait_for_timeout(1200)

        mark("Generate")
        await page.get_by_role("button", name="Generate presentation").click()
        await page.wait_for_url("**/editor/**", timeout=30000)

        mark("Editor")
        await page.wait_for_timeout(2500)
        await page.locator("button[aria-label='Slide 3']").first.click()
        await page.wait_for_timeout(2000)
        await page.locator("button[aria-label='Slide 1']").first.click()
        await page.wait_for_timeout(1200)

        mark("Present")
        await page.get_by_role("button", name="Present").first.click()
        await page.wait_for_timeout(1400)
        for _ in range(3):
            await page.keyboard.press("ArrowRight")
            await page.wait_for_timeout(1300)
        await page.keyboard.press("Escape")
        await page.wait_for_timeout(1500)
        await page.screenshot(path="/tmp/rec/poster.jpg", type="jpeg", quality=88)

        video = page.video
        await page.close()
        await ctx.close()
        await video.save_as("/tmp/rec/smartdeck-tour.webm")
        await b.close()
        print("errors:", errors if errors else "none")
        print("marks:", json.dumps(marks))

asyncio.run(main())
