import { build } from "esbuild";
import assert from "node:assert/strict";
import { Raycaster, Vector3 } from "three";
const bundle = await build({ entryPoints: ["src/index.ts"], bundle: true, format: "esm", write: false });
const { accelerate, buildLayer } = await import(
  "data:text/javascript;base64," + Buffer.from(bundle.outputFiles[0].contents).toString("base64")
);
const n = Number(process.argv[2] ?? 224),
  points = [],
  triangles = [],
  intensity = [];
for (let y = 0; y <= n; y++)
  for (let x = 0; x <= n; x++) {
    const i = points.length;
    const v = Math.sin(x / 12) * Math.cos(y / 11);
    points.push([x, y, v]);
    intensity.push(v);
    if (x * y) triangles.push([i - n - 2, i - n - 1, i], [i - n - 2, i, i - 1]);
  }
const meshes = [false, true].map((indexed) =>
  buildLayer(
    {
      type: "surface",
      indexed,
      points,
      triangles,
      intensity,
      scale: {
        min: -1,
        max: 1,
        log: false,
        unit: "",
        stops: [
          [0, "#000"],
          [1, "#fff"],
        ],
      },
    },
    [n, n, 2],
    true,
  ),
);
const t = performance.now();
accelerate(meshes[1], false);
console.log("Triangles", triangles.length, "Index construction ms", performance.now() - t);
const times = [[], []];
for (let i = 0; i < 60; i++) {
  const ray = new Raycaster(new Vector3((i * 71 + 0.27) % n, (i * 31 + 0.61) % n, 5), new Vector3(0, 0, -1));
  const hits = [];
  for (const j of [i % 2, 1 - (i % 2)]) {
    const start = performance.now();
    hits[j] = ray.intersectObject(meshes[j])[0];
    if (i >= 10) times[j].push(performance.now() - start);
  }
  assert.equal(hits[0].faceIndex, hits[1].faceIndex);
  assert.ok(hits[0].barycoord.distanceTo(hits[1].barycoord) < 1e-10);
}
for (const [i, m] of meshes.entries()) {
  const g = m.geometry;
  const bytes = [g.index, ...Object.values(g.attributes)].reduce((sum, a) => sum + (a?.array.byteLength ?? 0), 0);
  const ms = times[i].sort((a, b) => a - b);
  console.log(i ? "Indexed + BVH" : "Expanded", bytes, "geometry bytes, ms p10/median/p90", ms[5], ms[25], ms[45]);
}
