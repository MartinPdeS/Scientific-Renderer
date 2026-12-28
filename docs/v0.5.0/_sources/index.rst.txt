Scientific Renderer
===================

Render indexed meshes and physical fields in a local Three.js viewport. The Python distribution includes a standalone browser module.

Serve a local copy
------------------

.. code-block:: python

   from pathlib import Path
   from scientific_renderer import browser_module

   Path("scientific-renderer.js").write_bytes(browser_module())

Serve the file as JavaScript alongside your page. The browser needs no network access to a package registry.

Browser example
---------------

Give the viewport a nonzero width and height. Coordinates use one consistent physical unit about the origin. Keep borrowed buffers immutable until clear or dispose. Call viewport.dispose() on unmount.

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

Working with both Studios
-------------------------

OptiFEM Studio imports the TypeScript entry so CAD and field views share
one Three.js instance. MomentRT Studio loads the self-contained ES module
when a tetrahedral preview opens. Its mesh adapter converts positive-down
depths to centered coordinates before passing typed arrays to the renderer.

* Supply a Float32Array of XYZ vertices and unsigned 16-bit or 32-bit
  triangle indices for indexed layers. For segments, supply endpoint pairs.
* Use x-fastest texture order for volume samples. Batch additions and call
  ``draw()`` once. Orbit and resize events redraw on demand.
* For comparisons, share a ``StudioCamera`` with a second viewport using
  ``comparison: true``. Dispose both mounts before disposing the shared rig.
* ``captureScene(viewport.canvas, 2048)`` captures WebGL content. The host
  owns HTML annotations, picking policy and physical interpretation.


Volume integration and sections
-------------------------------

A volume stores a Float32Array with x varying fastest. Set threshold
zero and extinction in inverse world units per concentration unit for
nonnegative concentration fields. The shader accumulates 128 midpoint
samples along each viewing ray. By default rays are parallel. With
``perspective: true`` in ``mountViewport``, rays originate at the camera. For a uniform slab of thickness
L, concentration c and coefficient k, opacity approaches
1 − exp(−k c L). The palette colors the contribution of each sample.
This model omits multiple scattering. Without a coefficient the transfer
uses normalized scalar intensity for visualization.

Set a volume plane [nx, ny, nz, d] to retain the positive half-space
n · x + d ≥ 0. For native line and indexed triangle materials call
viewport.clip(normal, offset) with a world-space distance. Call
viewport.clip() to restore the full view. The streamTube function
accepts a path of XYZ samples and radius in the same units. Dispose
of the returned geometry when replacing a path.

Use streamTube(points, radius, "samples") for one ring at every input point. Use tubeValue(values, hit.uv.x) to display interpolated field values along the tube. Interpolation describes the rendered samples only.

For a volume layer, set ``transfer`` to three opacity weights in
the range zero to one. The renderer interpolates between the weights
at the bottom, midpoint and top of the normalized scale. The default
is ``[0, 0.5, 1]``. These weights control display opacity. Use
``extinction`` separately for physical attenuation.
