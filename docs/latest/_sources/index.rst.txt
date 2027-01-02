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

Field lab
---------

Run ``make lab`` from a checkout and open ``build/field-lab.html``.
The page works offline. Rotate a normalized analytic vortex, play its
phase, switch to intensity and drag a clipping plane. Double-click the
histogram to add a knot. Drag it to adjust opacity, or double-click it
again to remove it. Counts are logarithmic. The phase key wraps at ±π.
The image illustrates a prescribed complex field without running a solver.

The JSON scene saves the example identifier, camera, selected quantity,
phase angle, transfer function and section settings. Open it again with
**Open scene**. PNG and SVG capture the field canvas. SVG adds editable
text. Recording uses an available browser MP4 or WebM encoder.

Renderer architecture
---------------------

.. code-block:: text

   OptiFEM Studio (vendored TS)           MomentRT Studio (bundled JS)
                      |                    |
                      +-- mountViewport ---+
                                |
      Camera and controls  ---> Scene, layers and clipping
                                |                   |
                      WebGL 2 draw passes       Probe ray
                        |          |                |
                 Field buffers   Depth       Worker-built BVH
                 and textures    targets     + original face IDs
                        |
              Optional frame interpolation
              WebGPU compute / Wasm / JS

Use ``indexed: true`` on continuous scalar surfaces without barycentric
mesh-edge shaders. Each triangle starts with three zero-based vertex
indices. Additional FEM tags stay on the original face. Per-cell values
and face colors use separate vertices. Packed CAD surfaces above 200,000
triangles can use a clustered preview during navigation. Scientific style
keeps the original triangles. Probes always use the full mesh.

.. code-block:: javascript

   const surface = view.add({
     type: "surface", indexed: true, points, triangles, intensity, scale
   }, domain);
   streamField(surface.geometry, nextValues);
   recolor(surface.material, nextScale);
   view.draw();

Use immutable connectivity. Replace the layer if the topology changes.
For displaced plots, pass one XYZ offset per rendered vertex to
``displacement(mesh, offsets)``, then change ``gain.value`` and redraw.
Picking is disabled while displaced. Dispose the binding before switching
back to the undeformed view. The camera, original coordinates and solver
data stay independent. Call ``view.clear()`` between scenes and
``view.dispose()`` on unmount. If supplying a shared rig, dispose it after
all of its views close.

Inspection and presentation
---------------------------

* ``view.sections(clipBox(low, high))`` keeps the box interior. Supply
  up to six inward-facing Three.js planes, and optionally a second
  argument ``{center, radius}`` for a sphere on scalar and volume shaders.
  Scalar and volume cuts use layer-local coordinates. Native Three.js
  materials use world planes. Clear with ``view.sections([])``.
* ``metricSection(points, nodes, bins, colors, {values, scale})`` takes four
  vertex indices per tetrahedron, one bin per element and a linear nodal
  range. Set the cut uniform to the plane equation, or set ``iso.value``
  to true and ``level.value`` to the desired field value. These generated
  triangles are display-only. The CPU function ``tetraWeights`` also
  supports quadratic fields on straight tetrahedra with midside nodes
  ordered 01, 12, 20, 03, 13, 23. Outside or degenerate cells return
  ``undefined``.
* ``poynting`` uses peak phasors. ``superpose`` adds coherent modes at one
  frequency. ``vortices`` reports signed winding around sampled XY cells.
  Resolve phase changes below π per edge and exclude low-amplitude noise.
* ``lineProfile`` returns physical distance and sampled values.
  ``difference`` requires aligned samples in matching units. Relative error
  divides by the absolute reference and returns NaN at a zero reference.
* ``studioLighting(view, parts, size)`` adds environment reflections,
  a soft shadow receiver and feature edges to unlit CAD parts. Call
  its returned cleanup before clearing. Use Scientific style for color
  measurements. ``linkViews`` connects cameras with separate rigs.
* ``tiledImage(view, width, tileSize)`` renders up to 64 megapixels.
  ``figureSVG(panels, dpi, fontPt)`` embeds raster panels with normalized
  label positions. ``recordView`` takes a duration in seconds and a
  callback with normalized time in [0, 1].

Volume playback and performance
-------------------------------

Set ``skipEmpty`` to build an 8-cell maximum grid with an interpolation
halo. Large scalar volumes enable this automatically for positive
thresholds. Complex optical modes skip this optimization. Set
``gradient`` in [0, 1] to shade gradients. ``opacityCurve`` accepts
increasing normalized knots including 0 and 1. Physical extinction
overrides artistic opacity weights.

Choose ``streamVolume`` for one texture allocation or
``volumePlayback(material, bytes)`` to keep additional immutable scalar
frames resident. The latter evicts the least recently shown frame.
Do not mix both policies on one material. Call ``dispose()`` to release
cached frames. ``frameInterpolator("webgpu")`` interpolates equal-length
packed arrays with explicit GPU readback. Its result includes the
selected backend. Use ``wasm`` or ``cpu`` to avoid GPU transfer for small
workloads. The embedded module is the base64 encoding of the output of
``wat2wasm frontend/interpolate.wat`` from wabt 1.0.37.

Run ``make benchmark`` for alternating baseline and accelerated CPU picks
on two synthetic surfaces. Each run checks face IDs and barycentric
coordinates, discards ten warmups and reports 50 paired samples.
Geometry bytes exclude the CPU index and driver overhead. With diagnostics
enabled, ``view.metrics`` reports CPU submission, asynchronous GPU elapsed
time where supported, draw counts and visible buffer payloads.
Run ``make browser`` with Playwright Chromium installed for rendered
attenuation, clipping, deformation, worker and export checks.

Curved boundaries and angular data
----------------------------------

``quadraticBoundary(points, faces, values, subdivisions)`` evaluates
six-node triangular Lagrange shape functions for both XYZ and the
nodal scalar. Supply each face in A, B, C, AB, BC, CA order. Pass
the returned surface with a scale to the viewport. The sourceFaces
array maps displayed triangles back to the original boundary.
Repeat with twice the subdivisions to check display convergence.
This changes display sampling only.

Use ``radiationPattern(power, polarCount, azimuthCount)`` with supplied
far-field power samples in polar-major order. Include both poles and
omit the repeated azimuth endpoint. Use consistent values at each
pole. Radius is normalized by peak power. The field retains the input
power for color mapping. The renderer does not derive a far field from
near-field data.

Browser benchmark and figure output
-----------------------------------

Run ``python tools/benchmark_viewport.py --large`` to measure a 640 × 480
canvas. On macOS, add ``--metal`` to request ANGLE Metal. Check the
reported device before comparing runs. The benchmark warms five frames,
rotates each scene, reads a central pixel, and checks geometry and texture
counts after clearing. The synchronized timing includes readback. GPU
queries are asynchronous and optional. A missing measurement is reported
as null. Timings describe this scene and hardware, not an application's
interactive frame rate.

In the field lab, choose **Set first view**, rotate to a second angle,
then choose **Record 5 s**. The recording interpolates orientation and zoom.
Use **Print / PDF** for the browser print dialog and **SVG** for editable
labels. A scene JSON file captures the current pose, not the recording.

Transport and presentation
--------------------------

Pass an array of lines to ``new Transport(lines, style, span, density, alpha)``.
Each line provides XYZ points and one Three.js color or one color per sample.
Optional strictly increasing seconds define transit time. Without times,
``advance(t)`` moves one sample sequence per unit interval. The renderer
resamples each path at 192 times and caps the point count at 524288.
Smoke spreads sprites for illustration. Ribbons use a transported frame
and do not measure vorticity. Call ``dispose()`` when removing a layer.

``velocityInvariants`` takes nine row-major velocity derivatives in inverse
seconds. It returns curl, its magnitude and Q in inverse seconds squared.
``lineConvolution`` expects projected directions in pixel coordinates.
Missing and zero vectors mask the texture.

``sampleScene(keys, time)`` interpolates a sorted sequence of camera poses,
opacities and section offsets. Times use the caller's playback clock.
``Backdrop`` uses the full domain extents and puts the floor below Z minimum.
Keep this illustrative geometry separate from mesh picking and field export.

Use ``computeConvolution`` to request WebGPU acceleration of a projected
direction texture. On unavailable adapters or allocation failure, use
``lineConvolution`` with the same grid. ``peelFields`` resolves up to four
fragments per pixel on transparent scalar layers at up to 4194304 pixels
per render target. Larger viewports use ordinary blending.

Attach ``hardwareEffects(view, span, strength)`` after adding solid hardware.
It computes screen-space contact shading, reflections and local bloom on
opaque standard materials. The effect skips frames above 8388608 pixels.
Screen-space reflections can only show objects inside the rendered frame.
Dispose the returned callback before replacing the scene.

For still scenes, ``await publicationPNG(view, width, signal)`` assembles a PNG
in 256-row bands up to 16384 pixels per dimension. Pause animation before
export. Provide an AbortSignal to cancel between bands.
