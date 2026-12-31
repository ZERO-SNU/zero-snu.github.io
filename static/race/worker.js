// 부원의 drive.py 를 브라우저 안에서 돌린다. 화면과 따로 돌아서 코드가 멈춰도 페이지는 살아 있다.
import { loadPyodide } from 'https://cdn.jsdelivr.net/pyodide/v0.29.5/full/pyodide.mjs';
import { makeMap, race } from './engine.js';
const say = (type, data) => postMessage({ type, ...data }), maps = {};
const ready = (async () => {
  const py = await loadPyodide(); await py.loadPackage('numpy');
  py.runPython(`
import inspect, json, os, shutil, sys, traceback, types
import numpy as np
from pyodide.ffi import to_js
_d = {}
def _why():
    t, e, tb = sys.exc_info(); rows = [f.lineno for f in traceback.extract_tb(tb) if f.filename == 'drive.py']
    row = e.lineno if isinstance(e, SyntaxError) else rows[-1] if rows else None
    return (f'{row}번째 줄: ' if row else '')+f'{t.__name__}: {e.msg if isinstance(e, SyntaxError) else e}'
def _load(k, files, track):
    global _mine
    home = f'/team{k}'; os.chdir('/'); shutil.rmtree(home, True); os.makedirs(home)
    for name, text in json.loads(files).items():
        with open(f'{home}/{name}', 'w', encoding='utf8') as f: f.write(text)
    sys.path[:] = [home]+[p for p in sys.path if not p.startswith('/team')]; os.chdir(home)
    for n in [n for n, m in sys.modules.items() if str(getattr(m, '__file__', '') or '').startswith('/team')]: del sys.modules[n]
    import importlib; importlib.invalidate_caches()
    try:
        ns = {'__name__': 'drive', '__file__': home+'/drive.py'}
        exec(compile(open('drive.py', encoding='utf8').read(), 'drive.py', 'exec'), ns); f = ns.get('drive')
        if not callable(f): return 'drive(scan, speed) 함수가 없다'
        if callable(ns.get('setup')):
            t = json.loads(track); ns['setup'](dict(line=np.array(t['line'], float), walls=[np.array(w, float) for w in t['walls']], boxes=np.array(t.get('boxes', []), float).reshape(-1, 3)))
        _d[k] = f if len(inspect.signature(f).parameters) >= 3 else lambda scan, speed, pose: f(scan, speed); return ''
    except Exception: return _why()
def _call(k, scan, speed, x, y, yaw):
    try: v, s = _d[k](np.array(scan.to_py()), speed, (x, y, yaw)); return to_js([float(v), float(s)])
    except Exception: return _why()
`);
  return { load: py.globals.get('_load'), call: py.globals.get('_call') };
})();
onmessage = async ({ data: { jobs, codes, raws } }) => {
  try {
    const py = await ready; say('ready');
    for (const [i, { map, cond }] of jobs.entries()) {
      maps[map] ??= makeMap(raws[map]); const teams = [];
      for (const [k, c] of codes.entries()) {
        const bad = py.load(k, JSON.stringify(c.files), JSON.stringify(raws[map])); if (bad) return say('error', { text: `${c.team}: ${bad}` });
        teams.push({ team: c.team, drive: (scan, v, pose) => { const r = py.call(k, scan, v, ...pose); if (typeof r === 'string') throw Error(r); return r; } });
      }
      const r = race(maps[map], teams, { cond, onTick: t => t % 40 || say('tick', { i, t: t * .025 }) }); say('result', { i, map, r });
    }
    say('done');
  } catch (e) { say('error', { text: String(e.message || e) }); }
};
