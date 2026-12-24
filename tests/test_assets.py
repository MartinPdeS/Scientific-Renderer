"""Verify public asset access and version metadata."""

from importlib.metadata import version
import scientific_renderer


def test_browser_module():
    """The wheel serves an ES module and carries its license."""
    module = scientific_renderer.browser_module()
    assert b"export" in module and b"MIT License" in module
    assert b"mountViewport" in module


def test_version():
    """Compare the public version with installed distribution metadata."""
    assert version("Scientific-Renderer") == scientific_renderer.__version__
