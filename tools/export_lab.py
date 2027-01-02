"""Bundle the example and the package's browser module as one offline page."""

from base64 import b64encode
from pathlib import Path

from scientific_renderer import browser_module

root = Path(__file__).resolve().parents[1]
html = (root / "frontend/lab.html").read_text(encoding="utf-8")
module = "data:text/javascript;base64," + b64encode(browser_module()).decode("ascii")
target = root / "build/field-lab.html"
target.parent.mkdir(parents=True, exist_ok=True)
target.write_text(html.replace("../scientific_renderer/assets/scientific-renderer.js", module), encoding="utf-8")
print(target)
