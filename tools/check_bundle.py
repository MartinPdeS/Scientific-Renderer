"""Check the installed wheel outside the source checkout."""

from scientific_renderer import browser_module

module = browser_module().decode("utf-8")
assert "mountViewport" in module
assert "MIT License" in module
