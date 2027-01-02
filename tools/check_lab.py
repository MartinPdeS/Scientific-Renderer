"""Exercise the local optical example and standalone WebGL renderer in Chromium."""

from pathlib import Path
from playwright.sync_api import sync_playwright
from scientific_renderer import browser_module

root = Path(__file__).resolve().parents[1]
output = root / "build"
output.mkdir(exist_ok=True)
with sync_playwright() as runtime:
    browser = runtime.chromium.launch(args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 960, "height": 700})
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.route("**/lab.html", lambda route: route.fulfill(path=root / "frontend/lab.html", content_type="text/html"))
    page.route("**/scientific-renderer.js", lambda route: route.fulfill(body=browser_module(), content_type="text/javascript"))
    page.goto("http://localhost/frontend/lab.html")
    assert page.title().startswith("Field lab")
    assert page.locator("#view canvas").is_visible(), errors
    page.screenshot(path=output / "vortex.png")
    page.locator("#play").click()
    page.get_by_role("button", name="Pause").click()
    page.select_option("#quantity", label="Intensity")
    page.locator("#cut").fill("0.3")
    assert page.locator("#cutValue").inner_text() == "0.30"
    page.set_viewport_size({"width": 390, "height": 844})
    page.screenshot(path=output / "vortex-mobile.png", full_page=True)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    result = page.evaluate("""async () => {
      const r=await import('/scientific_renderer/assets/scientific-renderer.js');
      const host=document.createElement("div");
      host.style.cssText="height:101px;width:101px";document.body.append(host);
      const v=r.mountViewport(host,{size:2});
      const scale={min:0,max:1,stops:[[0,'#000'],[1,'#fff']],log:false,unit:''};
      v.gl.setPixelRatio(1);
      const gl=v.gl.getContext();
      v.camera.position.set(0,0,6);v.camera.up.set(0,1,0);v.camera.lookAt(0,0,0);
      const pixel=()=>{
       v.draw(); const px=new Uint8Array(4);gl.readPixels(50,50,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return [...px];
      };
      const d=new Float32Array(32**3);d.fill(1,16*1024,23*1024);
      const opacity=[];
      for(const skipEmpty of [false,true]){
       v.clear();const vol=v.add({type:"volume",dimensions:[32,32,32],samples:d,scale,threshold:.5,skipEmpty},[1,1,1]);
       opacity.push(pixel()[3]);
       r.streamVolume(vol.material,new Float32Array(d.length));
       if(pixel()[3])throw Error('Stale voxel data');
      }
      v.clear();
      const p=[[-1,-1,0],[1,-1,0],[0,1,0]];
      const m=v.add({type:"surface",points:p,triangles:[[0,1,2]],intensity:[0,1,1],indexed:true,scale},[2,2,2]);
      const before=pixel();
      const motion=r.displacement(m,new Float32Array([3,0,0,3,0,0,3,0,0]));
      motion.gain.value=1;const moved=pixel();motion.dispose();
      const restored=pixel();
      v.sections(r.clipBox([.2,-2,-2],[2,2,2]));const clipped=pixel();v.sections([]);
      const tile=r.tiledImage(v,202,101);
      if(!r.figureSVG([{image:tile,labels:[{x:0,y:0,text:"A & B"}]}]).includes("A &amp; B"))throw Error("Invalid label");
      const large=await createImageBitmap(await r.publicationPNG(v,513));
      if(large.width!==513||large.height!==513)throw Error("Invalid strip capture");
      large.close();
      const section=r.metricSection([...p,[0,0,1]],[0,1,2,3],[0],["#fff"],{values:[0,0,0,1],scale});
      section.material.uniforms.iso.value=true;section.material.uniforms.level.value=.25;
      v.clear();v.scene.add(section);const iso=pixel();section.geometry.dispose();section.material.dispose();
      v.clear();
      const solid=v.add({type:"indexed",positions:new Float32Array(p.flat()),indices:new Uint16Array([0,1,2]),color:"#66ccff"},[2,2,2]);
      const restore=r.studioLighting(v,[solid],2);
      const stop=r.hardwareEffects(v,2,.75);pixel();stop();restore();
      v.clear();
      const transparent=[0,.1].map(z=>v.add({type:"surface",points:p.map(([x,y])=>[x,y,z]),triangles:[[0,1,2]],
        intensity:[.5,.5,.5],opacity:.5,scale},[2,2,2]));
      const stopPeeling=r.peelFields(v,transparent);
      const peeled=pixel();stopPeeling();
      if(Math.abs(peeled[3]-192)>3)throw Error('Incorrect layer composition '+peeled);
      const lic=await r.computeConvolution(3,1,new Float32Array([1,0,0,0,1,0]));
      if(lic&&(lic[3]!==255||lic[7]!==0))throw Error("Invalid WebGPU mask");
      v.clear();
      const mesh=v.add({type:"indexed",positions:new Float32Array(p.flat()),indices:new Uint16Array(Array.from({length:30000},(_,i)=>i%3)),color:"#fff"},[2,2,2]);
      const native=mesh.raycast;
      for(let j=0;j<100&&mesh.raycast===native;j++)await new Promise(resolve=>setTimeout(resolve,20));
      const worker=mesh.raycast!==native;
      const error=gl.getError();v.dispose();
      const engine=await r.frameInterpolator("webgpu");
      const blend=await engine.interpolate(new Float32Array([1,4]),new Float32Array([3,0]),.25);engine.dispose();
      return {gpuTexture:!!lic,peeled,opacity,before,moved,restored,clipped,iso,worker,backend:blend.backend,values:[...blend.values],error};
    }""")
    print(result)
    assert not errors, errors
    assert result["opacity"][0] > 0 and result["opacity"][0] == result["opacity"][1]
    assert result["before"] == result["restored"] and result["before"][3] == 255
    assert result["moved"][3] == result["clipped"][3] == 0
    assert result["iso"][3] == 255 and result["worker"] and not result["error"]
    assert result["values"] == [1.5, 3]
    browser.close()
