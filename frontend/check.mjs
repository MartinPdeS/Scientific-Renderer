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

const api=await import("data:text/javascript;base64,"+Buffer.from(renderer.outputFiles[0].contents).toString("base64"));
const scalarLayer={type:"surface",points:[[0,0,0],[1,0,0],[0,1,0],[1,1,0]],triangles:[[0,1,2,78],[1,3,2,90]],intensity:[1,2,3,4],indexed:true,scale:fog.scale};
const shared=buildLayer(scalarLayer,[1,1,1],true);
assert.deepEqual([...shared.geometry.index.array],[0,1,2,1,3,2]);
const attr=shared.geometry.attributes.scalar;
api.streamField(shared.geometry,[7,9],1);
assert.deepEqual([...attr.array],[1,7,9,4]);
assert.throws(()=>api.streamField(shared.geometry,[1,2],3));
assert.throws(()=>buildLayer({...scalarLayer,triangles:[[0,1,4]]},[1,1,1],false));
const discontinuous=buildLayer({...scalarLayer,perCell:true,intensity:[1,5]},[1,1,1],false);
assert.equal(discontinuous.geometry.index,null);
assert.deepEqual([...discontinuous.geometry.attributes.scalar.array],[1,1,1,5,5,5]);
const tetra=[[0,0,0],[1,0,0],[0,1,0],[0,0,1]];
assert.deepEqual(api.tetraWeights([.25,.25,.25],tetra),[.25,.25,.25,.25]);
assert.deepEqual(api.tetraWeights([.5,0,0],tetra,true).map(Math.abs),[0,0,0,0,1,0,0,0,0,0]);
assert.equal(api.tetraWeights([1,1,1],tetra),undefined);
assert.equal(api.tetraWeights([0,0,0],tetra.map(()=>[0,0,0])),undefined);
assert.deepEqual(api.lineProfile([0,0,0],[3,4,0],2,p=>p[1]).map(p=>p.distance),[0,2.5,5]);
assert.deepEqual([...api.difference([2,4,3],[1,0,-1],true)],[1,NaN,4]);
assert.deepEqual(api.poynting([[2,0,0],[0,0,0]],[[0,3,0],[0,0,0]]),[0,0,3]);
assert.deepEqual(api.vortices([-1,1,-1,1],[-1,-1,1,1],2),[{x:.5,y:.5,charge:1}]);
const mode={real:[1,0],imag:[0,1],gain:1,phase:0};
const cancelled=api.superpose([mode,{...mode,phase:Math.PI}]);
assert.ok([...cancelled.real,...cancelled.imag].every(v=>Math.abs(v)<1e-6));
assert.deepEqual([...api.densityHistogram([0,0,.4,.5,1,10,NaN],0,1,2)],[3,2]);
const voxels=new Float32Array(17);voxels[8]=42;
assert.deepEqual([...api.brickMaxima(voxels,[17,1,1]).maxima],[42,42,0]);
const imaginary=new Float32Array(17);
voxels[8]=-3; imaginary[8]=4; imaginary[16]=-7;
assert.deepEqual([...api.brickMaxima(voxels,[17,1,1],imaginary).maxima],[5,7,7]);
assert.throws(()=>api.brickMaxima(voxels,[17,1,1],new Float32Array(2)),RangeError);
for(const backend of ["wasm","cpu"]){
 const compute=await api.frameInterpolator(backend);
 const a=new Float32Array(20000).fill(1),b=new Float32Array(20000).fill(5);
 const blend=await compute.interpolate(a,b,.25);
 assert.equal(blend.backend,backend);
 assert.ok(blend.values.every(v=>v===2));
 assert.equal(a[0],1);
 compute.dispose();
 await assert.rejects(compute.interpolate(a,b,.25));
}
const film=buildLayer(fog,[1,1,1],true);
const playback=api.volumePlayback(film.material,2*fog.samples.byteLength);
const frameA=new Float32Array(8).fill(2),frameB=new Float32Array(8).fill(3);
playback.show(frameA);
const textureA=film.material.uniforms.field.value;
playback.show(frameB);
playback.show(frameA);
assert.equal(textureA,film.material.uniforms.field.value);
playback.show(new Float32Array(8));
assert.equal(playback.residentBytes,64);
film.material.dispose();
assert.equal(playback.residentBytes,0);

const curved=api.quadraticBoundary([[0,0,0],[1,0,0],[0,1,0],[.5,0,.2],[.5,.5,0],[0,.5,0]],[[0,1,2,3,4,5]],[0,1,0,.25,.25,0],4);
assert.equal(curved.triangles.length,16);
assert.deepEqual(curved.points[2],[.5,0,.2]);
assert.deepEqual(curved.intensity,curved.points.map(([x])=>x*x));
assert.ok(curved.triangles.flat().every(i=>i<curved.points.length));
const radiation=api.radiationPattern(new Float32Array(20).fill(2),5,4);
assert.equal(radiation.triangles.length,24);
assert.ok(radiation.points.every(p=>Math.abs(Math.hypot(...p)-1)<1e-10));
assert.throws(()=>api.radiationPattern(new Float32Array(12),3,4));

// Solid rotation, extensional flow and a masked LIC trace.
assert.deepEqual(api.velocityInvariants([0,-3,0,3,0,0,0,0,0]),{curl:[0,0,6],vorticity:6,q:9});
assert.equal(api.velocityInvariants([3,0,0,0,-3,0,0,0,0]).q,-9);
const lic=api.lineConvolution(3,1,new Float32Array([1,0,0,0,1,0]));
assert.equal(lic[3],255);assert.equal(lic[7],0);
const transportLine={points:[[0,0,0],[1,0,0],[3,0,0]],seconds:[0,1,3],colors:[{toArray:(a,i)=>a.set([1,0,0],i)}]};
assert.equal(api.transportSamples(transportLine,3).samples[6],1.5);
assert.throws(()=>api.transportSamples({...transportLine,seconds:[0,0,1]},12));
for(const style of ["Particles","Smoke","Ribbons","Arrows"]){
  const cloud=new api.Transport([transportLine],style,3,64);
  assert.equal(cloud.children.length,1);cloud.advance(.4);cloud.dispose();
}
for(const theme of api.environments)new api.Backdrop(theme,[1,1,1],.6).dispose();
const keyA={time:0,pose:{eye:{x:2.4,y:0,z:0},center:{x:0,y:0,z:0},up:{x:0,y:0,z:1},projection:{type:"orthographic"}},opacity:1,section:0};
const keyB={time:2,pose:{...keyA.pose,eye:{x:-2.4,y:0,z:0}},opacity:0,section:1};
assert.equal(api.sampleScene([keyA,keyB],1).opacity,.5);
assert.ok(Math.abs(api.sampleScene([keyA,keyB],1).pose.eye.length()-2.4)<1e-6);
assert.throws(()=>api.sampleScene([keyB,keyA],0));

// Shared immutable mesh, independent field values, opacity buffers and GPU lifetimes.
{
  const layer={type:"surface",indexed:true,staticMesh:true,
    points:[[0,0,0],[1,0,0],[0,1,0]],triangles:[[0,1,2]],
    intensity:[1,2,3],opacityValues:new Float32Array([0,.5,1]),scale:fog.scale};
  const a=buildLayer(layer,[1,1,1],false);
  const b=buildLayer({...layer,intensity:[3,2,1]},[1,1,1],false);
  assert.equal(a.geometry.index.array,b.geometry.index.array);
  assert.equal(a.geometry.attributes.position.array,b.geometry.attributes.position.array);
  assert.notEqual(a.geometry.attributes.scalar.array,b.geometry.attributes.scalar.array);
  assert.equal(b.geometry.attributes.weight.getX(1),.5);
  assert.equal(b.material.depthWrite,false);
  assert.throws(()=>buildLayer({...layer,opacityValues:new Float32Array(2)},[1,1,1],false),/opacity/);
  const glass=buildLayer({...layer,finish:"Glass",scale:undefined,opacityValues:undefined},[1,1,1],false);
  assert.ok(glass.material.transmission>0);
  for(const item of [a,b,glass]){item.geometry.dispose();item.material.dispose();}
}
