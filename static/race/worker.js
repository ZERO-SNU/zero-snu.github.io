// 부원의 노드를 화면과 따로 돌린다. 코드가 멈춰도 페이지는 살아 있다.
import { loadPyodide } from 'https://cdn.jsdelivr.net/pyodide/v0.29.5/full/pyodide.mjs';
import { load, open } from './sim.js';
let env, lines = [];
const ready = () => env ??= (async () => load(loadPyodide, await (await fetch(new URL('ros.py', import.meta.url))).text()))();
const flush = () => { if (lines.length) postMessage({ type: 'log', lines }); lines = []; };
onmessage = async ({ data: d }) => {
  if (d.type === 'warm') return ready().catch(() => env = null);
  try {
    const env = await ready(), g = await open(env, d.raw, d.teams, (k, text, kind) => lines.push([k, text, kind]), { cond: d.cond }); flush(); postMessage({ type: 'start' });
    const t0 = performance.now(); let shown = 0;
    for (let i = 0; ; i++) {
      const q = g.next(); if (q.done) { flush(); postMessage({ type: 'end', result: q.value }); return; }
      if (i % 2 === 0) postMessage({ type: 'state', t: q.value.t, routes: JSON.parse(env.ros.routes(0)), cars: q.value.cars.map((c, k) => ({ team: c.team, pose: c.pose, v: c.v, laps: c.laps, wp: c.wp, ms: c.now, scan: k ? null : c.scan.filter((_, j) => j % 6 === 0) })) });
      const wait = q.value.t * 1000 / d.rate - (performance.now() - t0);
      if (wait > 4 || performance.now() - shown > 30) { flush(); await new Promise(r => setTimeout(r, Math.max(0, wait))); shown = performance.now(); }
    }
  } catch (e) { if (!(await env?.catch?.(() => 0))) env = null; flush(); postMessage({ type: 'fail', text: String(e.message || e) }); }
};
