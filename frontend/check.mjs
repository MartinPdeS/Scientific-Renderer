import assert from "node:assert/strict";
import { build } from "esbuild";
// Exercise the public renderer entry in isolation. Keep scientific arrays and
// Three.js objects in the same realm, without a DOM, React or solver imports.
const renderer = await build({
  entryPoints: ["src/index.ts"], bundle: true, format: "esm", write: false, metafile: true,
});
for (const path of Object.keys(renderer.metafile.inputs))
  assert(/^(src\/|(?:.*\/)?node_modules\/three\/)/.test(path.replaceAll("\\", "/")), "Unexpected renderer dependency " + path);
const { previewSteps, buildLayer, streamTube, tubeValue, traceStreamline, fraction, GridRenderer } = await import("data:text/javascript;base64," + Buffer.from(renderer.outputFiles[0].contents).toString("base64"));
const xyz = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
const indices = new Uint32Array([0, 1, 2]);
const surface = buildLayer({ type: "indexed", positions: xyz, indices, color: "#ffffff" }, [1,1,1], false);
assert.equal(surface.geometry.attributes.position.array, xyz);
assert.equal(surface.geometry.index.array, indices);
const endpoints = xyz.subarray(0, 6);
const wire = buildLayer({ type: "segments", positions: endpoints, color: "#ffffff" }, [1,1,1], false);
assert.equal(wire.geometry.attributes.position.array, endpoints);
assert.throws(() => buildLayer({ type: "segments", positions: xyz }, [1,1,1], false), /Incomplete/);

assert.throws(() => buildLayer({type:"indexed",positions:xyz,indices:new Uint32Array([0,1]),color:"#fff"},[1,1,1],false), /Incomplete triangle/);

for (const opacity of [0.2, 1]) {
  const shell = buildLayer({
    type: "surface", points: [[0,0,0],[1,0,0],[0,1,0]], triangles: [[0,1,2]],
    intensity: [1,2,3], opacity, relief: true,
    scale: {stops:[[0,"#000"],[1,"#fff"]], min:1, max:3, unit:"K", log:false},
  }, [1,1,1], false);
  assert.equal(shell.material.uniforms.surfaceAlpha.value, opacity);
  assert.equal(shell.material.transparent, opacity < 1);
  assert.equal(shell.material.depthWrite, opacity === 1);
  shell.material.dispose();
  shell.geometry.dispose();
}

assert.equal(streamTube([[0,0,0],[1,0,0]],0.02).geometry.attributes.position.count,14);
const fog={type:"volume",dimensions:[2,2,2],samples:new Float32Array(8).fill(1),threshold:0,extinction:2,
  scale:{min:0,max:1,stops:[[0,"#000000"],[1,"#ffffff"]],unit:"",log:false}};
assert.equal(buildLayer(fog,[1,1,1],true).material.uniforms.extinction.value,2);
assert.throws(()=>buildLayer({...fog,extinction:-1},[1,1,1],true));

const sampled = streamTube([[0,0,0],[0.1,0,0],[1,0,0]],0.02,"samples");
assert.ok(Math.abs(sampled.geometry.attributes.position.getX(7)-0.1)<1e-6);
assert.equal(tubeValue([0,2,10],0.75),6);
assert.equal(tubeValue([0,2,10],1),10);

assert.deepEqual(buildLayer({...fog,transfer:[1,.3,0]},[1,1,1],true).material.uniforms.transfer.value.toArray(),[1,.3,0]);
assert.throws(()=>buildLayer({...fog,transfer:[0,1,2]},[1,1,1],true),/opacity/);

const vectorAt=([x])=>Math.abs(x)<=1?{dir:[1,0,0],magnitude:3,norm:2}:undefined;
const path=traceStreamline([0,0,0],.5,vectorAt);
assert.deepEqual(path.points.map(p=>p[0]),[-1,-.5,0,.5,1]);
assert.deepEqual(traceStreamline([0,0,0],.5,vectorAt,(d,v)=>d/v).seconds,[0,.25,.5]);
assert.equal(fraction(0,-10,10,false,.1),.5);
const plot={view:"Slice",size:[4,4,2],planes:[.5,.5,.75],axis:2,
  camera:{center:[50,50],scale:20,right:[1,0,0],down:[0,1,0],ray:[0,0,1],perspective:0}};
assert.deepEqual(GridRenderer.prototype.pick.call({plot},50,50),[.5,.5,.75]);
assert.equal(GridRenderer.prototype.pick.call({plot},100,50),undefined);
plot.oblique=true;
plot.cut=[1,0,1,0];
assert.deepEqual(GridRenderer.prototype.pick.call({plot},60,50),[.625,.5,.25]);
plot.view="Clip";
assert.deepEqual(GridRenderer.prototype.pick.call({plot},60,50),[.625,.5,.25]);
plot.view="Isosurface";
plot.field={shape:[2,2,2],values:[0,1,0,1,0,1,0,1]};
plot.levels=[.8,.3];
assert.ok(Math.abs(GridRenderer.prototype.pick.call({plot},50,50)[2]-.3)<1e-10);
plot.camera.ray=[0,0,-1];
assert.ok(Math.abs(GridRenderer.prototype.pick.call({plot},50,50)[2]-.8)<1e-10);
plot.levels=[2];
assert.equal(GridRenderer.prototype.pick.call({plot},50,50),undefined);
plot.bounds=[.25,.25,.25,.75,.75,.75];
plot.levels=[.8,.4];
plot.steps=224;
assert.ok(Math.abs(GridRenderer.prototype.pick.call({plot},50,50)[2]-.4)<1e-10);
assert.equal(GridRenderer.prototype.pick.call({plot},71,50),undefined);
plot.view="Surface";
assert.equal(GridRenderer.prototype.pick.call({plot},50,50)[2],.75);
assert.throws(()=>buildLayer({...fog,quadrature:new Float32Array(2)},[1,1,1],true),/complex grids/);
const phasor=buildLayer({...fog,quadrature:new Float32Array(8).fill(-1)},[1,1,1],true);
assert.equal(phasor.material.uniforms.quadrature.value.image.data[0],-1);
assert.equal(phasor.material.uniforms.raySteps.value,128);
phasor.material.dispose();

assert.equal(previewSteps(64,40,112),48);
assert.equal(previewSteps(24,90,112),24);
assert.equal(previewSteps(80,10,80),80);
