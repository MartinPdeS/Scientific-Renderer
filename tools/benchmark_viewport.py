"""Measure browser submission, readback and GPU timings on reproducible scenes."""

import argparse
import json
from pathlib import Path
import platform

from playwright.sync_api import sync_playwright
from scientific_renderer import browser_module

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--stress", action="store_true", help="Include 524288 particles and a 512 MiB scalar grid")
parser.add_argument("--large", action="store_true", help="Include a 5-million-triangle surface and 256³ voxels")
parser.add_argument("--metal", action="store_true", help="Request ANGLE Metal on macOS and report the renderer actually selected")
parser.add_argument("--frames", type=int, default=30)
parser.add_argument("--output", type=Path, default=Path("build/viewport.json"))
args = parser.parse_args()
if args.frames < 5:
    parser.error("Use at least five measured frames")
with sync_playwright() as runtime:
    browser = runtime.chromium.launch(args=["--use-angle=metal"] if args.metal else ["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 800, "height": 600})
    page.set_content('<div id="view" style="width:640px;height:480px"></div>')
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    report = page.evaluate(
        """async ([source,large,frames,stress])=>{
      const R=await import(URL.createObjectURL(new Blob([source],{type:"text/javascript"})));
      R.appearance.diagnostics=true;
      const view=R.mountViewport(document.getElementById("view"),{size:2});
      const gl=view.gl.getContext();
      const debug=gl.getExtension("WEBGL_debug_renderer_info");
      const gpu=gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL??gl.RENDERER);
      const pixel=new Uint8Array(4),rows=[];
      const summarize=values=>{
       values.sort((a,b)=>a-b);
       return values.length?{samples:values.length,p50:values[Math.floor(values.length*.5)],p95:values[Math.floor(values.length*.95)]}:null;
      };
      const cases=stress?[0,1582,-512]:large?[224,708,1582,-128,-256]:[224,708,-128];
      for(const size of cases){
       const n=Math.abs(size);
       let layer,cloud;
       if(size===0){
        const tint=R.buildLayer({type:"segments",positions:new Float32Array(6),color:"#5ce5ff"},[2,2,2],true);
        const lines=Array.from({length:128},(_,j)=>({
          points:Array.from({length:128},(_,i)=>{
            const x=i/127*2-1;
            return [x,.72*Math.sin(x*4+j*.17)*j/128,.65*Math.cos(x*3+j*.31)*j/128];
          }),colors:[tint.material.color]
        }));
        cloud=new R.Transport(lines,"Particles",2,4096);
        tint.geometry.dispose();tint.material.dispose();
       }else if(size>0){
        const positions=new Float32Array(3*(n+1)**2),indices=new Uint32Array(6*n*n);
        for(let y=0,i=0,t=0;y<=n;y++)for(let x=0;x<=n;x++,i++){
         positions[3*i]=2*x/n-1;positions[3*i+1]=2*y/n-1;
         positions[3*i+2]=.1*Math.sin(x*12/n)*Math.cos(y*11/n);
         if(x*y){indices.set([i-n-2,i-n-1,i,i-n-2,i,i-1],t);t+=6}
        }
        layer={type:"indexed",positions,indices,color:"#f3af52"};
       }else{
        const samples=new Float32Array(n**3);
        for(let z=0,i=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++,i++)
         samples[i]=Math.exp(-32*((x/n-.5)**2+(y/n-.5)**2+(z/n-.5)**2));
        layer={type:"volume",dimensions:[n,n,n],threshold:.12,samples,
               scale:{min:0,max:1,log:false,unit:"",stops:[[0,"#102244"],[1,"#eaffff"]]}};
       }
       await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
       view.gl.setPixelRatio(1);
       const start=performance.now();
       if(cloud)view.scene.add(cloud);else view.add(layer,[2,2,2]);
       view.draw();
       gl.readPixels(320,240,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
       if(!pixel[3]||gl.getError())throw Error("Invalid initial frame");
       const first=performance.now()-start;
       const cpu=[],gpuTime=[],wall=[];
       for(let i=0;i<frames+5;i++){
        await new Promise(resolve=>requestAnimationFrame(resolve));
        const start=performance.now();
        view.camera.position.set(6*Math.cos(.02*i),6*Math.sin(.02*i),6);
        view.camera.lookAt(0,0,0);
        cloud?.advance(i/60);
        view.draw();
        gl.readPixels(320,240,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
        const error=gl.getError();
        if(!pixel[3]||error||gl.drawingBufferWidth!==640||gl.drawingBufferHeight!==480)
          throw Error("Invalid rotated frame "+[size,i,pixel[3],error,gl.drawingBufferWidth,gl.drawingBufferHeight]);
        if(i>=5){
         wall.push(performance.now()-start);
         cpu.push(view.metrics.cpuMs);
         if(view.metrics.gpuMs!==null)gpuTime.push(view.metrics.gpuMs);
        }
       }
       const {geometryBytes,textureBytes,calls}=view.metrics;
       rows.push({scene:cloud?"524288 particles":size>0?2*n*n+" triangles":n+"³ voxels",firstMs:first,geometryBytes,textureBytes,calls,
        cpuMs:summarize(cpu),gpuMs:summarize(gpuTime),synchronizedMs:summarize(wall)});
       cloud?.dispose();view.clear();view.draw();
       if(view.gl.info.memory.geometries||view.gl.info.memory.textures)throw Error("Resource retained after clear");
      }
      view.dispose();
      return {gpu,rows};
    }""",
        [browser_module().decode(), args.large, args.frames, args.stress],
    )
    assert not errors, errors
    report.update(platform=platform.platform(), chromium=browser.version, resolution=[640, 480])
    browser.close()
args.output.parent.mkdir(exist_ok=True, parents=True)
text = json.dumps(report, indent=2, ensure_ascii=False)
args.output.write_text(text + "\n", encoding="utf-8")
print(text)
