# Developing Scientific Renderer

Use Python 3.12–3.14 and Node 22. Run `make editable` then edit `frontend/src`. Run `make frontend`, `make check`, `make docs` and `make build`. Include the generated browser module in the wheel. The Python version is authoritative. Use martinpdes-maintenance to update release metadata.

OptiFEM Studio bundles the typed source so tree shaking and a single Three.js instance are preserved. MomentRT Studio uses a standalone build. Refresh each consumer using its frontend sync script, then run its browser tests. Keep solver conventions and application state in the consuming app.
