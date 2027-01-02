"""Check rendered attenuation with optional Playwright and Chromium."""

from math import exp
from playwright.sync_api import sync_playwright
from scientific_renderer import browser_module

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(args=["--enable-unsafe-swiftshader"])
    page = browser.new_page()
    page.set_content('<div id="view" style="width:201px;height:201px"></div>')
    opacity = page.evaluate(
        """async source => {
            const api = await import(URL.createObjectURL(new Blob([source], {type:"text/javascript"})));
            const view = api.mountViewport(document.getElementById("view"), {size:2});
            const camera = view.camera;
            // Keep the central pixel on the optical axis at every device pixel ratio.
            view.gl.setPixelRatio(1);
            camera.position.set(0,0,6);
            camera.up.set(0,1,0);
            camera.lookAt(0,0,0);
            const pixels = [];
            for (const thickness of [.25,.5,1,2]) {
                view.clear();
                const slab = view.add({
                    type:"volume", dimensions:[2,2,2], threshold:0,
                    samples:new Float32Array(8).fill(1), extinction:1,
                    scale:{min:0,max:1,stops:[[0,"#000000"],[1,"#ffffff"]],log:false,unit:""}
                }, [1,1,thickness]);
                const gl = view.gl.getContext();
                for (const tilt of [0,1]) {
                    slab.material.uniforms.cutPlane.value.set(tilt,0,tilt,1-tilt);
                    view.draw();
                    const sample = new Uint8Array(4);
                    gl.readPixels(100,100,1,1,gl.RGBA,gl.UNSIGNED_BYTE,sample);
                    pixels.push(sample[3]/255);
                }
            }
            view.dispose();
            return pixels;
        }""",
        browser_module().decode(),
    )
    browser.close()

# Unit extinction and concentration. The diagonal passes through the center
# and halves the central ray. Allow one 8-bit alpha step for quantization.
for index, thickness in enumerate((0.25, 0.5, 1, 2)):
    for cut in (0, 1):
        expected = 1 - exp(-thickness / (1 + cut))
        assert abs(opacity[2 * index + cut] - expected) < 1 / 255
