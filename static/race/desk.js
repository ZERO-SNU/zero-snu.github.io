// Terminal 페이지: 우분투 바탕 화면(창, 독), bash 와 colcon 과 ros2 명령, RViz, 텍스트 편집기, 파일. 노드는 worker.js 안에서 돈다.
import { HERE, RAW, REPO, LOCAL, el, get, code, me } from './site.js';
import { map } from './view.js';
const svg = (box, inner) => { const e = el('span'); e.innerHTML = `<svg viewBox="0 0 ${box} ${box}" aria-hidden="true">${inner}</svg>`; return e.firstChild; };
const ICON = {
  term: '<rect x="3" y="5" width="42" height="38" rx="6" fill="#3a3a3a"/><rect x="6" y="8" width="36" height="32" rx="3" fill="#1b1b1b"/><path d="M12 17l7 6-7 6M22 31h10" stroke="#fff" stroke-width="3" fill="none"/>',
  rviz: '<rect x="3" y="3" width="42" height="42" rx="8" fill="#22314e"/><path d="M10 33c0-16 6-20 12-14s6 16 16 10V15" stroke="#7db7ff" stroke-width="3" fill="none"/><circle cx="38" cy="14" r="4" fill="#f26a1b"/><path d="M10 38h28" stroke="#e01b24" stroke-width="2" stroke-dasharray="2 3"/>',
  edit: '<rect x="8" y="4" width="32" height="40" rx="4" fill="#f4f4f4"/><path d="M14 14h20M14 21h20M14 28h12" stroke="#777" stroke-width="2.5"/><path d="M26 38l3-9L41 17l5 5-12 12z" fill="#e95420"/>',
  file: '<path d="M4 12a4 4 0 014-4h11l5 5h16a4 4 0 014 4v20a4 4 0 01-4 4H8a4 4 0 01-4-4z" fill="#e95420"/><path d="M4 20h40v17a4 4 0 01-4 4H8a4 4 0 01-4-4z" fill="#ff8a5c"/>',
  doc: '<path d="M11 4h18l9 9v31H11z" fill="#f4f4f4"/><path d="M29 4v9h9" fill="#cfcfcf"/><path d="M17 22h15M17 28h15M17 34h9" stroke="#888" stroke-width="2"/>',
};
const base = p => p.split('/').pop(), dir = p => p.split('/').slice(0, -1).join('/');

export default function (app) {
  // ---- 창 ----
  const os = el('div', '', 'os'), dock = el('div', '', 'dock'), clockEl = el('span'), wins = {}; let top = 10;
  os.append(el('div', '', 'bar', el('b', `${me}@race`), clockEl), dock); app.append(os);
  const tick = () => clockEl.textContent = new Date().toLocaleString('ko', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }); tick(); setInterval(tick, 5000);
  const mark = () => { const f = Object.values(wins).filter(w => w.open && !w.node.hidden).sort((a, b) => b.node.style.zIndex - a.node.style.zIndex)[0]; for (const w of Object.values(wins)) { w.node.classList.toggle('front', w === f); w.icon.classList.toggle('front', w === f); w.icon.classList.toggle('open', w.open); } return f; };
  function win(id, title, icon, [x, y, w, h], body, { extra = [], onopen, onclose } = {}) {
    const node = el('section', '', 'win'), h2 = el('h2', title), head = el('header', '', '', ...extra, h2), ctl = el('div', '', 'ctl'), b = el('button'); node.setAttribute('aria-label', title); b.append(svg(48, ICON[icon])); b.setAttribute('aria-label', title); b.title = title; dock.append(b);
    const q = wins[id] = {
      node, icon: b, h2, open: false, focus() { node.style.zIndex = ++top; mark(); },
      show() { const first = !q.open; q.open = true; node.hidden = false; q.focus(); if (first) onopen?.(); }, hide() { node.hidden = true; mark(); }, close() { if (onclose?.() === false) return; q.open = false; node.hidden = true; mark(); },
    };
    for (const [c, name, d, f] of [['', '최소화', 'M2 9h8', () => q.hide()], ['', '최대화', 'M2 2h8v8H2z', () => { node.classList.toggle('max'); q.focus(); }], ['x', '닫기', 'M2 2l8 8M10 2l-8 8', () => q.close()]]) { const k = el('button', '', c); k.append(svg(12, `<path d="${d}"/>`)); k.setAttribute('aria-label', name); k.title = name; k.onclick = f; ctl.append(k); }
    head.append(ctl); node.append(head, ...body); node.hidden = true; const W = os.clientWidth - 66, H = os.clientHeight - 30; Object.assign(node.style, { left: 66 + x * W + 'px', top: 30 + y * H + 'px', width: w * W + 'px', height: h * H + 'px' }); os.append(node);
    node.addEventListener('pointerdown', () => q.focus()); head.ondblclick = e => { if (!e.target.closest('button')) { node.classList.toggle('max'); } };
    head.onpointerdown = e => { if (e.target.closest('button') || node.classList.contains('max')) return; const dx = e.clientX - node.offsetLeft, dy = e.clientY - node.offsetTop; head.setPointerCapture(e.pointerId); head.onpointermove = m => { node.style.left = Math.min(os.clientWidth - 90, Math.max(66 - node.offsetWidth + 160, m.clientX - dx)) + 'px'; node.style.top = Math.min(os.clientHeight - 42, Math.max(30, m.clientY - dy)) + 'px'; }; head.onpointerup = head.onpointercancel = () => head.onpointermove = null; };
    b.onclick = () => { if (!q.open || node.hidden) q.show(); else if (mark() === q) q.hide(); else q.focus(); }; return q;
  }

  // ---- 파일. 열쇠는 ~/race_ws 아래의 경로 ----
  const KEY = 'zero-race-ws-' + me; let fs = {}, inst = null, pushed = {};      // inst: colcon build 가 만든 것 { link, files }
  const save = () => { if (inst && !fs['install/setup.bash']) inst = null; try { localStorage[KEY] = JSON.stringify({ fs, inst }); } catch { } list(); };
  const src = () => Object.fromEntries(Object.entries(fs).filter(([p]) => p.startsWith('src/')).map(([p, s]) => [p.slice(4), s]));
  const pkgs = (S = src()) => Object.keys(S).filter(p => base(p) === 'package.xml').map(p => ({ name: S[p].match(/<name>\s*([\w-]+)/)?.[1] || dir(p), dir: dir(p) }));
  const put = files => { for (const p in fs) if (p.startsWith('src/')) delete fs[p]; for (const p in files) fs['src/' + p] = files[p]; save(); };
  const launch = () => { const S = src(), f = Object.keys(S).find(p => p.endsWith('.launch.py')), p = f && pkgs(S).find(q => f.startsWith(q.dir + '/')); return p ? `ros2 launch ${p.name} ${base(f)}` : 'ros2 launch <패키지> race.launch.py'; };

  // ---- 터미널 ----
  const scroll = el('div'), line = el('form'), ps = el('span'), input = el('input'), tabbar = el('div'), plus = el('button', '+', 'hb'), tabs = []; let cur, busy = null;
  scroll.id = 'scroll'; line.id = 'line'; input.id = 'in'; tabbar.id = 'tabs'; tabbar.setAttribute('role', 'tablist'); line.autocomplete = 'off'; input.setAttribute('aria-label', '명령'); input.autocapitalize = 'off'; input.spellcheck = false; input.setAttribute('autocorrect', 'off'); line.append(ps, input); scroll.append(line); plus.title = '새 탭'; plus.setAttribute('aria-label', '새 탭');
  const T = win('term', '터미널', 'term', [.015, .03, .5, .92], [tabbar, scroll], { extra: [plus], onopen() { if (!tabs.length) pick(add()); input.focus({ preventScroll: true }); }, onclose() { if (tabs.some(t => t.run) && !confirm('아직 실행 중인 프로그램이 있다. 터미널을 닫으면 함께 꺼진다. 닫을까요?')) return false; for (const t of [...tabs]) drop(t); } });
  const nano = el('div', '', 'nano'), nname = el('b'), nmsg = el('span'), ntext = el('textarea'); nano.hidden = true; ntext.spellcheck = false; ntext.setAttribute('aria-label', '파일 내용'); { const p = el('p'), f = el('footer'); p.append(el('span', 'GNU nano 6.2'), nname, nmsg); for (const [k, n, fn] of [['^O', '저장', () => nkeep()], ['^X', '나가기', () => nleave()]]) { const b = el('button', '', '', el('b', k), ' ' + n); b.onclick = fn; f.append(b); } nano.append(p, ntext, f); T.node.append(nano); }
  const where = t => '~/race_ws' + (t.cwd && '/' + t.cwd), PS = t => el('span', '', 'ps', el('b', `${me}@race`), ':', el('i', where(t)), '$ '), down = () => { if (!scroll.dataset.up) scroll.scrollTop = 1e9; };
  function add() {
    const t = { out: el('div', '', 'out'), cwd: '', hist: [], at: 0, run: null, ready: false, tab: el('span') }, a = el('button'), x = el('button', '×'); a.onclick = () => { pick(t); input.focus(); }; x.onclick = () => drop(t); x.setAttribute('aria-label', '탭 닫기'); a.setAttribute('role', 'tab'); t.tab.append(a, x); t.name = a;
    t.put = (s, c = '') => { t.out.append(el('div', s, c)); while (t.out.childNodes.length > 1000) t.out.firstChild.remove(); if (t === cur) down(); }; tabs.push(t); tabbar.append(t.tab); return t;
  }
  function drop(t) { if (t.run) intr(t); t.tab.remove(); tabs.splice(tabs.indexOf(t), 1); if (!tabs.length) { cur = null; t.out.remove(); if (T.open) T.close(); } else if (t === cur) pick(tabs.at(-1)); else prompt(); }
  function pick(t) { cur = t; for (const q of tabs) { q.tab.setAttribute('aria-selected', q === t); q.out.remove(); } scroll.prepend(t.out); scroll.dataset.up = ''; prompt(); down(); }
  function prompt() { if (!cur) return; ps.replaceChildren(...(cur.run ? [] : [PS(cur)])); tabbar.hidden = tabs.length < 2; for (const t of tabs) t.name.textContent = t.run || `${me}@race: ${where(t)}`; T.h2.textContent = cur.name.textContent; }
  const finish = t => { t.run = null; t.stop = null; prompt(); down(); };
  plus.onclick = () => { pick(add()); input.focus(); }; scroll.onscroll = () => scroll.dataset.up = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight > 60 ? '1' : ''; scroll.onclick = () => { if (!getSelection().toString()) input.focus({ preventScroll: true }); };
  line.onsubmit = e => { e.preventDefault(); const s = input.value; input.value = ''; enter(cur, s); };
  async function enter(t, s) {
    scroll.dataset.up = ''; if (t.run) return t.put(s); const r = el('div', '', '', PS(t), s); t.out.append(r); s = s.trim(); if (s) { t.hist.push(s); t.at = t.hist.length; }
    try { for (const c of s.split(/\s*(?:&&|;)\s*/)) if (c) await command(t, c); } catch (e) { t.put(String(e.message || e), 'bad'); if (t.run) finish(t); } prompt(); down();
  }
  function intr(t) { t.put('^C'); if (t.run) { t.stop?.(); finish(t); } down(); }
  input.onkeydown = e => {
    const t = cur; scroll.dataset.up = '';
    if (e.ctrlKey && e.key === 'c' && !getSelection().toString()) { e.preventDefault(); input.value = ''; intr(t); } else if (e.ctrlKey && e.key === 'l') { e.preventDefault(); t.out.replaceChildren(); } else if (e.ctrlKey && e.key === 'd' && !input.value) { e.preventDefault(); drop(t); }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); t.at = Math.max(0, Math.min(t.hist.length, t.at + (e.key === 'ArrowUp' ? -1 : 1))); input.value = t.hist[t.at] || ''; } else if (e.key === 'Tab' && !e.shiftKey && input.value) { e.preventDefault(); complete(t); }
  };
  function complete(t) {
    const w = input.value.split(' '), last = w.at(-1), pre = w.slice(0, -1).join(' ').replace(/.*(&&|;) */, ''), P = pkgs().map(p => p.name);
    const pool = !pre ? Object.keys(CMD) : pre === 'ros2' ? ['launch', 'run', 'topic', 'node', 'param', 'pkg'] : pre === 'colcon' ? ['build'] : /^colcon build/.test(pre) ? ['--symlink-install', '--packages-select', ...P] : /^ros2 (launch|run)$/.test(pre) ? P : /^ros2 launch \S+$/.test(pre) ? Object.keys(fs).filter(p => p.endsWith('.launch.py')).map(base) : /^ros2 launch/.test(pre) ? ['log_level:=debug', 'cond:=', 'rate:='] : pre === 'ros2 topic' ? ['list', 'echo', 'hz', 'info'] : /^ros2 topic/.test(pre) ? ['/scan', '/car_state/odom', '/odom', '/map', '/drive', '/pf/pose'] : pre === 'git' ? ['pull', 'status', 'push'] : pre === 'example' ? Object.keys(EX)
      : [...new Set(Object.keys(fs).map(p => t.cwd ? p.startsWith(t.cwd + '/') && p.slice(t.cwd.length + 1) : p).filter(Boolean).map(p => { const j = p.indexOf('/', last.length); return j < 0 ? p : p.slice(0, j + 1); }))];
    const hit = pool.filter(p => p.startsWith(last)); if (!hit.length) return; let c = hit[0]; for (const h of hit) while (!h.startsWith(c)) c = c.slice(0, -1);
    if (hit.length > 1 && c === last) { t.out.append(el('div', '', '', PS(t), input.value)); t.put(hit.join('  ')); } w[w.length - 1] = c; input.value = w.join(' ') + (hit.length === 1 && !/[/=]$/.test(c) ? ' ' : '');
  }
  const full = (t, p = '') => { const o = []; for (const q of (/^~\/race_ws/.test(p) ? p.slice(9) : p[0] === '~' ? p.slice(1).replace(/^\/?race_ws/, '') : (t.cwd ? t.cwd + '/' : '') + p).split('/')) if (q === '..') o.pop(); else if (q && q !== '.') o.push(q); return o.join('/'); };
  const isDir = p => !p || Object.keys(fs).some(f => f.startsWith(p + '/')), none = (c, p) => Error(`${c}: ${p}: No such file or directory`);
  const file = (t, c, p) => { const f = full(t, p); if (!(f in fs)) throw isDir(f) ? Error(`${c}: ${p}: Is a directory`) : none(c, p); return f; };
  const args = a => Object.fromEntries(a.filter(q => q.includes(':=')).map(q => q.split(/:=(.*)/s))), need = () => { if (!busy) throw Error('돌고 있는 노드가 없다. 다른 탭에서 ros2 launch 를 먼저 한다.'); };
  const EX = { easy: 'teams/easy/', fast: 'examples/fast/', map: 'examples/map/', skeleton: 'examples/skeleton/' };
  const tree = async at => (await get(HERE + 'examples.json')).filter(f => f.startsWith(at));
  const need_build = (t, p) => { if (!inst) throw Error(`Package '${p}' not found: "package '${p}' not found, searching: ['/opt/ros/humble']"\n(먼저 colcon build --symlink-install)`); if (!t.ready) throw Error(`Package '${p}' not found: "package '${p}' not found, searching: ['/opt/ros/humble']"\n(이 터미널에서 source install/setup.bash 를 한다)`); };
  // --symlink-install 로 빌드했으면 고친 파일이 바로 쓰인다. 아니면 빌드했을 때의 파일로 돈다.
  const built = () => { if (!inst.link) return inst.files; const S = src(), D = pkgs(inst.files).map(p => p.dir + '/'); return Object.fromEntries(Object.entries(S).filter(([p]) => D.some(d => p.startsWith(d)))); };
  const CMD = {
    help(t) { for (const [a, b] of [['colcon build --symlink-install', '빌드한다'], ['source install/setup.bash', '빌드한 패키지를 이 터미널에 알린다'], [launch(), '달린다. 뒤에 log_level:=debug, cond:=1, rate:=5 를 붙일 수 있다'], ['ros2 topic list, echo, hz, info', '토픽을 본다 (+ 로 새 탭을 열어서)'], ['ros2 node list, ros2 param list, rviz2', ''], ['nano, gedit, nautilus', '파일을 고친다, 폴더를 연다'], ['ls, cd, cat, mkdir, cp, mv, rm, grep, clear, history', ''], ['git pull, git status', '올려 둔 코드를 가져온다, 달라진 파일을 본다'], ['example easy | fast | map | skeleton', '예제 코드로 바꾼다'], ['download', '내 코드를 zip 으로 받는다']]) t.put(a.padEnd(44) + b); },
    ls(t, a) { const p = full(t, a.find(q => q[0] !== '-')); if (p in fs) return t.put(p); if (!isDir(p)) throw none('ls', a.at(-1)); const n = p ? p.length + 1 : 0, m = new Map(); for (const f of Object.keys(fs)) if (!p || f.startsWith(p + '/')) { const r = f.slice(n), i = r.indexOf('/'); m.set(i < 0 ? r : r.slice(0, i), i >= 0); } m.delete('.keep'); const r = el('div'); for (const [k, d] of [...m].sort()) r.append(el('span', k, d ? 'dir' : ''), a.some(q => /^-\w*l/.test(q)) ? '\n' : '  '); t.out.append(r); },
    cd(t, [p]) { const f = !p ? '' : full(t, p); if (!isDir(f)) throw none('bash: cd', p); t.cwd = f; }, pwd(t) { t.put(`/home/${me}/race_ws` + (t.cwd && '/' + t.cwd)); }, whoami(t) { t.put(me); }, echo(t, a) { t.put(a.join(' ')); }, export() { },
    cat(t, a) { for (const p of a) t.put(fs[file(t, 'cat', p)].replace(/\n$/, '')); }, grep(t, a) { const [q, p] = a.filter(k => k[0] !== '-'); if (!q) throw Error('grep <찾을 말> <파일 또는 폴더>'); const f = full(t, p); for (const k in fs) if (k === f || !f || k.startsWith(f + '/')) fs[k].split('\n').forEach((s, i) => { if (s.includes(q)) t.put(`${k}:${i + 1}: ${s.trim()}`); }); },
    mkdir(t, a) { for (const p of a.filter(q => q[0] !== '-')) fs[full(t, p) + '/.keep'] = ''; save(); }, touch(t, a) { for (const p of a) fs[full(t, p)] ??= ''; save(); },
    rm(t, a) { for (const p of a.filter(q => q[0] !== '-')) { const f = full(t, p), all = Object.keys(fs).filter(q => q === f || f && q.startsWith(f + '/')); if (!all.length) { if (a.some(q => /^-\w*f/.test(q))) continue; throw Error(`rm: cannot remove '${p}': No such file or directory`); } if (!(f in fs) && !a.some(q => /^-\w*r/.test(q))) throw Error(`rm: cannot remove '${p}': Is a directory`); all.forEach(q => delete fs[q]); } save(); },
    cp(t, a, move) { const A = a.filter(q => q[0] !== '-'); if (A.length < 2) throw Error(`${move ? 'mv' : 'cp'}: missing file operand`); const f = full(t, A[0]), g = isDir(full(t, A[1])) ? [full(t, A[1]), base(f)].filter(Boolean).join('/') : full(t, A[1]), all = Object.keys(fs).filter(q => q === f || q.startsWith(f + '/')); if (!all.length) throw Error(`${move ? 'mv' : 'cp'}: cannot stat '${A[0]}': No such file or directory`); if (!(f in fs) && !move && !a.some(q => /^-\w*[ra]/.test(q))) throw Error(`cp: -r not specified; omitting directory '${A[0]}'`); for (const q of all) { const s = fs[q]; if (move) delete fs[q]; fs[g + q.slice(f.length)] = s; } save(); },
    mv(t, a) { CMD.cp(t, a, true); }, clear(t) { t.out.replaceChildren(); }, history(t) { t.hist.forEach((h, i) => t.put(`${String(i + 1).padStart(5)}  ${h}`)); }, exit(t) { drop(t); },
    nano(t, [p]) { if (!p) throw Error('nano <파일>'); const f = full(t, p); if (isDir(f)) throw Error(`nano: ${p}: Is a directory`); nano.hidden = false; nname.textContent = f; ntext.value = fs[f] ?? ''; ntext.focus(); ntext.setSelectionRange(0, 0); ntext.scrollTop = 0; nmsg.textContent = ''; },
    gedit(t, [p]) { if (p && isDir(full(t, p))) throw Error(`gedit: ${p}: Is a directory`); edit(p ? full(t, p) : Object.keys(fs).find(k => k.endsWith('_node.py'))); }, nautilus(t, [p]) { at = p ? full(t, p) : t.cwd; list(); F.show(); }, rviz2() { R.show(); },
    source(t, [p]) { if (p === '/opt/ros/humble/setup.bash' || /bashrc$/.test(p || '')) return; if (full(t, p) !== 'install/setup.bash' || !inst) throw none('bash', p || ''); t.ready = true; },
    colcon(t, a) {
      if (a[0] !== 'build') throw Error('colcon build [--symlink-install] [--packages-select <패키지>]'); if (t.cwd) throw Error('작업 폴더에서 빌드한다: cd ~/race_ws'); const S = src(), i = a.indexOf('--packages-select'), P = pkgs(S), want = i < 0 ? P : a.slice(i + 1).filter(q => q[0] !== '-').map(n => { const p = P.find(q => q.name === n); if (!p) throw Error(`WARNING:colcon.colcon_core.package_selection:ignoring unknown package '${n}' in --packages-select`); return p; }), link = a.includes('--symlink-install'), t0 = performance.now(), files = { ...(i < 0 ? {} : inst?.files) }; let ok = 0, bad = 0;
      const two = P.find((p, j) => P.findIndex(q => q.name === p.name) < j); if (two) throw Error(`ERROR:colcon:colcon build: Duplicate package names not supported:\n- ${two.name}:\n${P.filter(q => q.name === two.name).map(q => '  - src/' + q.dir).join('\n')}`);
      for (const p of want) { t.put(`Starting >>> ${p.name}`); const why = !S[p.dir + '/setup.py'] ? "can't open file 'setup.py': No such file or directory" : S[p.dir + '/setup.py'].match(/resource\/([\w-]+)/) && !Object.keys(S).some(k => k.startsWith(p.dir + '/resource/')) ? `error: can't copy 'resource/${p.name}': doesn't exist or not a regular file` : ''; if (why) { bad++; t.put(`--- stderr: ${p.name}\n${why}\n---`, 'bad'); t.put(`Failed   <<< ${p.name}`, 'bad'); continue; } for (const k in S) if (k.startsWith(p.dir + '/')) files[k] = S[k]; ok++; t.put(`Finished <<< ${p.name} [${((performance.now() - t0) / 1000).toFixed(2)}s]`, 'ok'); }
      t.put(`\nSummary: ${ok} package${ok === 1 ? '' : 's'} finished [${((performance.now() - t0) / 1000).toFixed(2)}s]`); if (bad) t.put(`  ${bad} package failed`, 'bad'); if (!ok) return; inst = { link, files }; for (const d of ['build', 'install', 'log']) fs[d + '/COLCON_IGNORE'] = ''; fs['install/setup.bash'] = '# colcon build 가 만든 파일. source 로 읽는다.\n'; save();
    },
    async git(t, [w]) {
      if (w === 'pull') { const c = await code(me); if (diff(c).some(d => d[0] !== '새 파일') && !confirm('이 터미널에서 고친 내용이 올려 둔 코드로 바뀐다. 계속할까요?')) return; pushed = c; put(c); return t.put(`teams/${me} 를 가져왔다. 파일 ${Object.keys(c).length}개`); }
      if (w === 'status') { pushed = await code(me); const d = diff(pushed); t.put(d.length ? 'GitHub 에 올려 둔 코드와 다른 파일:\n' + d.map(([k, p]) => `        ${k}: src/${p}`).join('\n') : 'nothing to commit, working tree clean', d.length ? 'warn' : ''); return; }
      if (w === 'push' || w === 'add' || w === 'commit') return t.put(`이 화면에는 GitHub 계정이 없어서 올릴 수 없다. 두 가지 방법이 있다.\n  1. 내 컴퓨터의 우분투에서 git push\n  2. download 로 받아 압축을 풀고, 안의 폴더를 https://github.com/${REPO}/upload/main/teams/${me} 에 끌어다 놓는다`, 'warn'); throw Error('git pull | status');
    },
    async example(t, [n]) { if (!Object.hasOwn(EX, n || '')) throw Error('example easy | fast | map | skeleton'); if (!confirm('src 의 코드를 지우고 예제로 바꿀까요?')) return; const k = EX[n], f = await tree(k); put(Object.fromEntries(await Promise.all(f.map(async p => [p.slice(k.length), await get(`${LOCAL ? RAW : RAW + 'main/'}${p}`, 'text')])))); t.put(`예제 ${n}: ${pkgs().map(p => p.name).join(', ')}. 새로 빌드해야 실행된다.`); },
    download() { const a = el('a'); a.href = URL.createObjectURL(zip(src())); a.download = me + '.zip'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); },
    async python3(t, a) { if (!a[0]) throw Error('python3 <파일>'); const f = file(t, 'python3', a[0]); if (!f.startsWith('src/')) throw Error('src 안의 파일만 실행한다.'); await play(t, src(), { kind: 'python', file: f.slice(4) }, args(a), 'python3 ' + base(f)); },
    async ros2(t, a) {
      const [w, x, y] = a;
      if (w === 'launch') { if (!y) throw Error('usage: ros2 launch <패키지> <launch 파일>'); need_build(t, x); return play(t, built(), { kind: 'launch', pkg: x, file: y, args: args(a) }, args(a), 'ros2 ' + a.join(' ')); }
      if (w === 'run') { if (!y) throw Error('usage: ros2 run <패키지> <노드>'); need_build(t, x); const i = a.indexOf('--log-level'), p = {}, m = {}; a.forEach((q, j) => { if (/^(-p|--param)$/.test(q)) Object.assign(p, args([a[j + 1] || ''])); if (/^(-r|--remap)$/.test(q)) Object.assign(m, args([a[j + 1] || ''])); }); return play(t, built(), { kind: 'run', pkg: x, exe: y, params: p, remap: m, level: i > 0 ? a[i + 1] : 'info' }, {}, 'ros2 ' + a.join(' ')); }
      if (w === 'pkg' && x === 'list') return t.put((t.ready && inst ? pkgs(inst.files).map(p => p.name) : []).join('\n') || '빌드하고 source 한 패키지가 없다.');
      if (w === 'topic' && x === 'list') { need(); return t.put(Object.keys((await ask()).topics).join('\n')); }
      if (w === 'topic' && x === 'info') { need(); const q = await ask(); if (!q.topics[y]) throw Error(`Unknown topic '${y}'`); return t.put(`Type: ${q.topics[y][0]}\nPublisher: ${q.pubs[y].join(', ') || '시뮬레이터'}\nSubscription: ${q.subs[y].join(', ') || '-'}`); }
      if (w === 'topic' && x === 'echo') { need(); if (!y) throw Error('ros2 topic echo <토픽>'); t.run = 'ros2 topic echo ' + y; t.topic = y; worker.postMessage({ type: 'watch', topic: y, on: true }); t.stop = () => { t.topic = null; worker?.postMessage({ type: 'watch', topic: y, on: false }); }; return; }
      if (w === 'topic' && x === 'hz') { need(); if (!y) throw Error('ros2 topic hz <토픽>'); let last = null; t.run = 'ros2 topic hz ' + y; const id = setInterval(async () => { if (!busy) { clearInterval(id); return finish(t); } const n = (await ask())?.topics[y]?.[1]; if (n === undefined) return t.put(`WARNING: topic [${y}] does not appear to be published yet`, 'warn'); if (last && now > last[1]) t.put(`average rate: ${((n - last[0]) / (now - last[1])).toFixed(3)}`); last = [n, now]; }, 1000); t.stop = () => clearInterval(id); return; }
      if (w === 'node') { need(); return t.put((await ask()).nodes.map(n => '/' + n).join('\n')); }
      if (w === 'param') { need(); for (const [n, p] of Object.entries((await ask()).params)) t.put(`/${n}:\n` + Object.entries(p).map(([k, v]) => `  ${k}: ${v}`).join('\n')); return; }
      throw Error('usage: ros2 launch | run | topic | node | param | pkg');
    },
  };
  Object.assign(CMD, { vim: CMD.nano, vi: CMD.nano, code: CMD.gedit, python: CMD.python3, '.': CMD.source, rviz: CMD.rviz2 });
  const diff = c => { const S = src(), o = []; for (const p in S) if (base(p) !== '.keep') { if (!(p in c)) o.push(['새 파일', p]); else if (S[p] !== c[p]) o.push(['바뀜', p]); } for (const p in c) if (!(p in S)) o.push(['지워짐', p]); return o; };
  async function command(t, s) { const [c, ...a] = s.split(/\s+/).map(q => q.replace(/^(['"])(.*)\1$/, '$2')); if (!Object.hasOwn(CMD, c)) throw Error(`${c}: command not found`); await CMD[c](t, a); }

  // ---- 달리기 ----
  const wait = {}; let worker, asked = 0, guard, now = 0, moving = false;
  const ask = () => new Promise(r => { wait[++asked] = r; worker.postMessage({ type: 'info', id: asked }); }), boot = () => worker ??= new Worker(HERE + 'worker.js', { type: 'module' });
  const idle = () => { clearTimeout(guard); busy = null; for (const q of tabs) if (q.topic) { q.topic = null; finish(q); } }, kill = () => { worker?.terminate(); worker = null; for (const id in wait) { wait[id](null); delete wait[id]; } idle(); };
  // Ctrl+C: 노드만 끈다. 1초 안에 답이 없으면 통째로 끈다.
  const soft = () => { if (!moving) return kill(); const w = worker; clearTimeout(guard); w.postMessage({ type: 'stop' }); w.onmessage = ({ data: d }) => { if (d.type === 'stopped') idle(); }; guard = setTimeout(kill, 1000); };
  async function play(t, files, cmd, o, name) {
    for (let i = 0; busy && !busy.run && i < 15; i++) await new Promise(r => setTimeout(r, 100)); if (busy) throw Error('다른 탭에서 이미 달리고 있다. 그 탭에서 Ctrl+C 로 먼저 멈춘다.');
    busy = t; t.run = name; t.stop = soft; moving = false; prompt(); R.show(); T.focus(); view?.clear(); hud('노드를 켜는 중'); const w = boot(), live = s => { clearTimeout(guard); guard = setTimeout(() => { kill(); t.put(s > 30 ? '인터넷 연결을 확인한다. Python 을 불러오지 못했다.' : '코드가 10초 넘게 답하지 않아 멈췄다. 끝나지 않는 반복문이 있는지 확인한다.', 'bad'); finish(t); }, s * 1000); }; live(90);
    w.onerror = e => { kill(); t.put('실행하지 못했다. ' + (e.message || ''), 'bad'); finish(t); };
    w.onmessage = ({ data: d }) => {
      if (d.type === 'info') { wait[d.id]?.(d.info); delete wait[d.id]; return; }
      if (d.type === 'log') for (const [, s, k] of d.lines) { if (k.startsWith('echo ')) { for (const q of tabs) if (q.topic === k.slice(5)) q.put(s); } else t.put(s, k); }
      if (d.type === 'start' || d.type === 'state') live(10);
      if (d.type === 'state') { moving = true; now = d.t; const c = d.cars[0]; view?.show(c); hud(`${Math.min(3, c.laps.length + 1)} / 3 바퀴   ${c.v.toFixed(1)} m/s`, now.toFixed(1) + '초'); }
      if (d.type === 'fail') { idle(); t.put(d.text, 'bad'); hud('시작하지 못했다'); finish(t); }
      if (d.type === 'end') { idle(); const c = d.result.cars[0]; t.put(`[INFO] [simulator]: ${c.state}, ${c.laps} / 3 바퀴` + (c.time ? `, ${c.time.toFixed(2)}초, 가장 빠른 바퀴 ${c.best.toFixed(2)}초` : ''), c.time ? 'ok' : 'warn'); hud(c.state, c.time ? c.time.toFixed(2) + '초' : ''); finish(t); }
    };
    w.postMessage({ type: 'run', raw, teams: [{ team: me, files, cmd }], rate: Math.min(20, Math.max(.1, +o.rate || 1)), cond: Math.min(2, Math.max(0, (o.cond ?? 1) - 1 | 0)) });
  }

  // ---- RViz, 편집기, 파일 ----
  const canvas = el('canvas'), hl = el('span', '기다리는 중'), hr = el('b'), hud = (a, b = '') => { hl.textContent = a; hr.textContent = b; }; let raw, view; canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', '대회장 지도와 달리는 차');
  const R = win('rviz', 'RViz', 'rviz', [.53, .03, .455, .56], [el('div', '', 'rv', canvas, el('div', '', 'hud', hl, hr))]);
  const etext = el('textarea'), esave = el('button', '저장', 'hb sv'); let ename = ''; etext.spellcheck = false; etext.setAttribute('aria-label', '파일 내용');
  const dirty = () => ename && etext.value !== (fs[ename] ?? ''), title = () => E.h2.textContent = (dirty() ? '● ' : '') + (ename ? base(ename) + '  (~/race_ws/' + dir(ename) + ')' : '텍스트 편집기'), keep = () => { if (!ename) return; fs[ename] = etext.value; save(); title(); };
  const E = win('edit', '텍스트 편집기', 'edit', [.2, .08, .6, .82], [el('div', '', 'ed', etext)], { extra: [esave], onopen() { if (!ename) { const f = Object.keys(fs).find(k => k.endsWith('_node.py')); if (f) edit(f); } }, onclose() { if (dirty() && confirm('바꾼 내용을 저장할까요?')) keep(); ename = ''; etext.value = ''; title(); } });
  function edit(f) { if (!f) return E.show(); if (dirty() && confirm(`${base(ename)} 의 바꾼 내용을 저장할까요?`)) keep(); ename = f; etext.value = fs[f] ?? ''; E.show(); title(); etext.focus(); etext.setSelectionRange(0, 0); etext.scrollTop = 0; }
  const keys = (x, k) => x.onkeydown = e => { if (e.ctrlKey && k[e.key]) { e.preventDefault(); k[e.key](); } else if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); document.execCommand('insertText', false, '    '); } };
  esave.onclick = keep; etext.oninput = title; keys(etext, { s: keep });
  const nkeep = () => { fs[nname.textContent] = ntext.value; save(); nmsg.textContent = `[ ${ntext.value.split('\n').length} 줄 저장 ]`; }, nleave = () => { if (ntext.value !== (fs[nname.textContent] ?? '') && confirm('바꾼 내용을 저장할까요?')) nkeep(); nano.hidden = true; input.focus(); }; ntext.oninput = () => nmsg.textContent = 'Modified'; keys(ntext, { o: nkeep, s: nkeep, x: nleave });
  const files = el('div', '', 'files'), up = el('button', '←', 'hb'); let at = 'src'; up.title = '위 폴더'; up.setAttribute('aria-label', '위 폴더'); up.onclick = () => { at = dir(at); list(); };
  const F = win('file', '파일', 'file', [.12, .3, .45, .55], [files], { extra: [up], onopen: () => list() });
  function list() { if (!F) return; if (!isDir(at)) at = ''; F.h2.textContent = '~/race_ws' + (at && '/' + at); up.disabled = !at; const n = at ? at.length + 1 : 0, m = new Map(); for (const f of Object.keys(fs)) if (!at || f.startsWith(at + '/')) { const r = f.slice(n), i = r.indexOf('/'); m.set(i < 0 ? r : r.slice(0, i), i >= 0); } m.delete('.keep'); files.replaceChildren(...[...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k, d]) => { const b = el('button', '', '', svg(48, ICON[d ? 'file' : 'doc']), k), p = at ? at + '/' + k : k; b.ondblclick = () => d ? (at = p, list()) : edit(p); b.onkeydown = e => { if (e.key === 'Enter') b.ondblclick(); }; b.onclick = e => { if (matchMedia('(pointer:coarse)').matches) b.ondblclick(); }; return b; })); }
  addEventListener('beforeunload', e => { if (dirty()) e.preventDefault(); });

  // ---- 켜기 ----
  T.show(); (async () => {
    try { ({ fs, inst } = JSON.parse(localStorage[KEY])); } catch { cur.put(`teams/${me} 의 코드를 가져오는 중`, 'dim'); try { put(await code(me)); cur.out.replaceChildren(); } catch (e) { cur.put(e.message, 'bad'); } }
    raw = await get(HERE + 'maps/venue.json'); view = map(canvas, raw); R.show(); T.focus(); cur.put(`처음이면 아래 순서로 친다. 명령은 help 로 본다.\n\n  colcon build --symlink-install\n  source install/setup.bash\n  ${launch()}\n`); list(); boot().postMessage({ type: 'warm' }); if (innerWidth > 900) input.focus({ preventScroll: true });
  })();
}
function zip(files) {       // 압축 없는 zip
  const T = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0; }), parts = [], heads = []; let at = 0;
  const num = (...v) => { const b = new DataView(new ArrayBuffer(v.reduce((a, q) => a + q[1], 0))); let i = 0; for (const [n, s] of v) { s === 2 ? b.setUint16(i, n, true) : b.setUint32(i, n, true); i += s; } return new Uint8Array(b.buffer); };
  for (const [p, s] of Object.entries(files)) { const name = new TextEncoder().encode(p), d = new TextEncoder().encode(s); let c = ~0; for (const b of d) c = T[(c ^ b) & 255] ^ c >>> 8; const info = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x21, 2], [~c >>> 0, 4], [d.length, 4], [d.length, 4], [name.length, 2], [0, 2]]; parts.push(num([0x04034b50, 4], ...info), name, d); heads.push(num([0x02014b50, 4], [20, 2], ...info, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]), name); at += 30 + name.length + d.length; }
  const n = Object.keys(files).length, size = heads.reduce((a, h) => a + h.length, 0); return new Blob([...parts, ...heads, num([0x06054b50, 4], [0, 2], [0, 2], [n, 2], [n, 2], [size, 4], [at, 4], [0, 2])]);
}
