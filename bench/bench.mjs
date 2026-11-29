// CPU-time benchmark of solve.js against the makefun-diff 1.0.0 baseline on the
// kit's practice set. Needs the kit (default: the path used while building).
// Usage: node bench/bench.mjs [kit-dir]
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const kit = process.argv[2] ?? '/home/hatch/workspace/makefun/diff-speed-01-run-20261126-kit';
const cases = JSON.parse(readFileSync(`${kit}/practice/input/cases.json`, 'utf8'));
const expected = JSON.parse(readFileSync(`${kit}/practice/reference/expected.json`, 'utf8'));
const ref = await import(pathToFileURL(`${kit}/baselines/makefun-diff/solve.js`).href);
const mine = await import('../solve.js');

const refTotal = { user: 0, system: 0 };
const myTotal = { user: 0, system: 0 };
for (let i = 0; i < cases.length; i++) {
  const input = cases[i].input;
  const t0 = process.cpuUsage();
  const r = ref.run(input);
  const t1 = process.cpuUsage(t0);
  const t2 = process.cpuUsage();
  const m = mine.run(input);
  const t3 = process.cpuUsage(t2);
  const ok = r === expected.cases[i].output && m === expected.cases[i].output && r === m;
  console.log(`case ${i}: match=${ok} ref=${((t1.user + t1.system) / 1000).toFixed(1)}ms mine=${((t3.user + t3.system) / 1000).toFixed(1)}ms`);
  refTotal.user += t1.user; refTotal.system += t1.system;
  myTotal.user += t3.user; myTotal.system += t3.system;
}
const refMs = (refTotal.user + refTotal.system) / 1000;
const myMs = (myTotal.user + myTotal.system) / 1000;
console.log(`TOTAL ref=${refMs.toFixed(1)}ms mine=${myMs.toFixed(1)}ms speedup=${(refMs / myMs).toFixed(2)}x`);
