Scientific-Renderer
===================

|mps-pypi| |mps-downloads| |mps-pypi-release|

|mps-conda| |mps-conda-downloads| |mps-conda-release|

Render indexed meshes and physical fields in a local Three.js viewport.
Grid probes on isosurfaces follow the first threshold crossing along the viewing ray. Integrated volume probes report the top face. Set GridPlot.bounds to normalized lower XYZ followed by upper XYZ. Choose 64, 112 or 224 ray steps for preview, standard or high quality.

|mps-docs| |mps-python|


Documentation
-------------

Use the `Scientific-Renderer documentation <https://martinpdes.github.io/Scientific-Renderer/docs/latest/>`__ to work through
examples and look up the inputs and return values of individual functions.

Animate transport and compose scenes
------------------------------------

Use ``Transport`` with precomputed trajectories for GPU particle playback,
illustrative smoke, ribbons and direction arrows. Supply elapsed seconds
for nonuniform sampling. Reuse ``Backdrop`` for engineering environments
and ``sampleScene`` for camera, opacity and section keyframes.

Explore the optical field lab
-----------------------------

Run ``make lab`` in a checkout and open ``build/field-lab.html`` offline.
Rotate a complex vortex, animate phase, clip its intensity and edit
opacity over the histogram. Save the view as JSON or export a figure.

For large meshes, use indexed nodal fields, worker-built spatial
indices and persistent field buffers. Use ``make benchmark`` to compare
probe latency and geometry storage on the same triangles. Run
``make browser`` to check rendered values in Chromium.

Optical fields
--------------

Volume layers accept a second Float32Array named quadrature on the same grid. The opticalMode uniform selects scalar (1), phase (2) or instantaneous signed field (3). Use radians for angle and a positive amplitude reference for gain.

Interactive quality
-------------------

Use refineVolume to adjust sampling during navigation and return to the selected quality after movement. Call its cleanup callback on unmount. transparentShells blends intersecting isosurfaces in a half-float target with approximate depth weights. Supply a fallback when floating point render targets are unavailable. Phase layers support amplitude brightness and periodic phase-front bands.

Installation
------------

.. code-block:: console

   python -m pip install Scientific-Renderer

Export the browser module locally.

.. code-block:: python

   from pathlib import Path
   from scientific_renderer import browser_module

   Path("scientific-renderer.js").write_bytes(browser_module())

Serve the file as JavaScript alongside your page. The browser needs no network access to a package registry.

For scalar volumes, samples run fastest along x. Set extinction in inverse world units per scalar unit to integrate Beer–Lambert attenuation through the actual ray length. Use threshold zero for nonnegative concentrations. Omit extinction for normalized display opacity. A plane [nx, ny, nz, d] retains points where n · x + d ≥ 0. For native mesh layers call viewport.clip(normal, offset), and viewport.clip() to reset.

Browser example
---------------

Give the viewport a nonzero width and height. Coordinates use one consistent physical unit about the origin. For nested scalar surfaces, set opacity below one on the outer shells and keep the core opaque. Keep borrowed buffers immutable until clear or dispose. Call viewport.dispose() on unmount.

.. code-block:: javascript

   import { mountViewport } from "./scientific-renderer.js";

   const domain = [6, 6, 4]; // full extents in mm
   const viewport = mountViewport(document.querySelector("#view"), { size: Math.max(...domain) });
   viewport.add({
     type: "indexed",
     positions: new Float32Array([-2, -2, 0, 2, -2, 0, 0, 2, 0]),
     indices: new Uint16Array([0, 1, 2]),
     color: "#47bfa8",
   }, domain);
   viewport.draw();
   viewport.rig.focus("z");

For trajectories with nonuniform steps, use streamTube with sampling set to "samples" and interpolate values with tubeValue at the hit UV coordinate.

Contributing
------------

|mps-ci| |mps-coverage|

For development setup, tests, and pull requests, see the `contributing guide <https://github.com/MartinPdeS/Scientific-Renderer/blob/HEAD/CONTRIBUTING.md>`__.

Contact
-------

For questions, contact Martin Poinsinet de Sivry-Houle.

License
-------

Scientific-Renderer is licensed under `MIT <https://github.com/MartinPdeS/Scientific-Renderer/blob/HEAD/LICENSE>`__.

.. |mps-python| image:: https://img.shields.io/pypi/pyversions/scientific-renderer.svg?style=flat&labelColor=282D35&logoColor=white&label=Python&logo=python&color=505E70
   :height: 22px
   :alt: Supported Python versions
   :target: https://pypi.org/project/scientific-renderer/

.. |mps-pypi| image:: https://img.shields.io/pypi/v/scientific-renderer.svg?style=flat&labelColor=282D35&logoColor=white&label=PyPI&logo=pypi&color=23679C
   :width: 110px
   :height: 22px
   :alt: PyPI version
   :target: https://pypi.org/project/scientific-renderer/

.. |mps-downloads| image:: https://img.shields.io/badge/dynamic/xml?url=https%3A%2F%2Fpepy.tech%2Fbadge%2Fscientific-renderer&query=%28%2F%2F%2A%5Blocal-name%28%29%3D%27text%27%5D%29%5Blast%28%29%5D%2Ftext%28%29&style=flat&labelColor=282D35&logoColor=white&label=Total+downloads&logo=simpleanalytics&color=23679C
   :width: 165px
   :height: 22px
   :alt: Total PyPI downloads
   :target: https://pepy.tech/projects/scientific-renderer

.. |mps-pypi-release| image:: https://img.shields.io/badge/dynamic/xml?url=https%3A%2F%2Fpypi.org%2Frss%2Fproject%2Fscientific-renderer%2Freleases.xml&query=substring%28%2Frss%2Fchannel%2Fitem%5B1%5D%2FpubDate%2C+6%2C+11%29&style=flat&labelColor=282D35&logoColor=white&label=Released&logo=pypi&color=23679C
   :width: 167px
   :height: 22px
   :alt: Latest PyPI release date
   :target: https://pypi.org/project/scientific-renderer/#history

.. |mps-docs| image:: https://img.shields.io/github/actions/workflow/status/MartinPdeS/Scientific-Renderer/deploy_documentation.yml?style=flat&labelColor=282D35&logoColor=white&label=Docs&logo=readthedocs
   :height: 22px
   :alt: Documentation
   :target: https://martinpdes.github.io/Scientific-Renderer/docs/latest/

.. |mps-ci| image:: https://img.shields.io/github/actions/workflow/status/MartinPdeS/Scientific-Renderer/tests.yml?style=flat&labelColor=282D35&logoColor=white&label=Tests&logo=githubactions
   :height: 22px
   :alt: Tests
   :target: https://github.com/MartinPdeS/Scientific-Renderer/actions/workflows/tests.yml

.. |mps-coverage| image:: https://img.shields.io/badge/dynamic/xml?url=https%3A%2F%2Fraw.githubusercontent.com%2FMartinPdeS%2FScientific-Renderer%2Fpython-coverage-comment-action-data%2Fbadge.svg&query=%28%2F%2F%2A%5Blocal-name%28%29%3D%27text%27%5D%29%5Blast%28%29%5D%2Ftext%28%29&style=flat&labelColor=282D35&logoColor=white&label=Coverage&logo=codecov&color=505E70
   :height: 22px
   :alt: Test coverage
   :target: https://htmlpreview.github.io/?https://github.com/MartinPdeS/Scientific-Renderer/blob/python-coverage-comment-action-data/htmlcov/index.html

.. |mps-conda| image:: https://img.shields.io/conda/vn/martinpdes/scientific-renderer?style=flat&labelColor=282D35&logoColor=white&label=Conda&logo=anaconda&color=286A50
   :width: 110px
   :height: 22px
   :alt: Conda version
   :target: https://anaconda.org/martinpdes/scientific-renderer

.. |mps-conda-downloads| image:: https://img.shields.io/conda/dn/martinpdes/scientific-renderer?style=flat&labelColor=282D35&logoColor=white&label=Total+downloads&logo=simpleanalytics&color=286A50
   :width: 165px
   :height: 22px
   :alt: Total Conda downloads
   :target: https://anaconda.org/martinpdes/scientific-renderer

.. |mps-conda-release| image:: https://img.shields.io/badge/dynamic/xml?url=https%3A%2F%2Fanaconda.org%2Fmartinpdes%2Fscientific-renderer%2Fbadges%2Flatest_release_date.svg&query=%28%2F%2F%2A%5Blocal-name%28%29%3D%27text%27%5D%29%5Blast%28%29%5D%2Ftext%28%29&style=flat&labelColor=282D35&logoColor=white&label=Released&logo=anaconda&color=286A50
   :width: 167px
   :height: 22px
   :alt: Latest Conda release date
   :target: https://anaconda.org/martinpdes/scientific-renderer
