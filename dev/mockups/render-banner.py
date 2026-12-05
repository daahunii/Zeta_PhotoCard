# Renders docs/images/banner.jpg from dev/mockups/readme-banner.html (needs Playwright and Pillow).
# Run from the project root: python3 dev/mockups/render-banner.py
from pathlib import Path
from io import BytesIO

from PIL import Image
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={'width': 1600, 'height': 520}, device_scale_factor=2)
    page.goto((root / 'dev/mockups/readme-banner.html').as_uri())
    page.wait_for_timeout(600)
    shot = page.screenshot()
    browser.close()

Image.open(BytesIO(shot)).convert('RGB').save(
    root / 'docs/images/banner.jpg', quality=90, optimize=True, progressive=True
)
