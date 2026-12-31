// 3D 차 모델. 홈과 Build 글이 함께 쓴다.
// root 의 .hm-parts 버튼: 부품 이름, data-show: 처음에 진하게 보일 부품, data-post: 부품 설명 글의 주소 앞부분
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { car, parts } from './car.js';
import { setup, loop } from './kit.js';

const { PI, min, max, hypot } = Math, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const vesc = ['vesc', 'VESC와 서보 설정'], post = { '모터': vesc, 'VESC': vesc, '조향 서보': vesc, '라이다': ['lidar', 'LiDAR 연결'], '컴퓨터': ['software', '소프트웨어 설치'], '바퀴': ['first-drive', '첫 주행'] };

export async function viewer(root) {
  const canvas = root.querySelector('canvas'), { re, sc, sun } = setup(canvas, 2048, 2); sc.environment = new T.PMREMGenerator(re).fromScene(new RoomEnvironment(), .03).texture;
  sc.environmentIntensity = .95; re.toneMappingExposure = 1.15; sun.position.set(330, 800, 420); sun.target.position.set(160, 0, 0);
  Object.assign(sun.shadow.camera, { left: -420, right: 420, top: 420, bottom: -420, near: 100, far: 1900 }); sun.shadow.radius = 5; sun.shadow.bias = -.0004; sun.shadow.normalBias = .6;
  const floor = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.ShadowMaterial({ opacity: .32 })); floor.rotation.x = -PI / 2; floor.receiveShadow = true; sc.add(car, floor);
  const cam = new T.PerspectiveCamera(30, 1, 10, 6000), oc = new OrbitControls(cam, canvas); oc.enableDamping = true; oc.enableZoom = oc.enablePan = false; oc.maxPolarAngle = 1.5; oc.autoRotate = !calm; oc.autoRotateSpeed = .7; canvas.style.touchAction = 'pan-y';
  const home = [[600, 390, 520], [150, 70, 0]], at = { '라이다': [268, 125], '컴퓨터': [190, 110], 'VESC': [80, 100], '전원 보드': [76, 125], '모터': [72, 60], '배터리': [137, 55], '조향 서보': [222, 60] };
  let ex = 0, goalEx = 0, sel = null, T1 = new T.Vector3(...home[1]), zoom = 1, zNow = 1, aspect = 1;
  const base = new T.Vector3(...home[0]).sub(T1).length();
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; re.setSize(w, h, false); cam.aspect = aspect = w / h; cam.updateProjectionMatrix(); }; new ResizeObserver(size).observe(canvas); size();
  cam.position.set(...home[0]); oc.target.copy(T1);
  const ghosts = new Map(), dim = m => { if (!ghosts.has(m)) { const c = m.clone(); c.transparent = true; c.opacity = .16; c.depthWrite = false; ghosts.set(m, c); } return ghosts.get(m); };
  const list = s => (s || '').split(',').filter(Boolean), all = list(root.dataset.show), box = root.querySelector('.hm-parts');
  const info = root.querySelector('.hm-info'), first = info.textContent;
  // 고른 부품만 진하게, 나머지는 반투명하게. 빈 목록이면 모두 진하다
  const show = root.show = on => { for (const g of Object.values(parts)) g.traverse(o => { if (!o.isMesh) return; o.userData.m ??= o.material; o.material = on.length && !on.includes(g.name) ? dim(o.userData.m) : o.userData.m; }); };
  const pick = n => {
    sel = n === sel ? null : n; oc.autoRotate = false; info.replaceChildren();
    if (sel) {
      const b = document.createElement('b'); b.textContent = sel; info.append(b, parts[sel].userData.info);
      if (root.dataset.post) { const a = document.createElement('a'), [k, t] = post[sel] || ['assembly', '부품 목록과 조립']; a.href = root.dataset.post + k + '/'; a.textContent = t + ' 글 보기'; info.append(a); }
    } else info.textContent = first;
    show(sel ? [sel] : all);
    for (const b of box.children) b.setAttribute('aria-pressed', b.textContent === sel);
    T1 = sel && at[sel] ? new T.Vector3(at[sel][0], at[sel][1], 0) : new T.Vector3(...home[1]); zoom = sel ? .72 : 1;
  };
  show(all);
  for (const b of box.children) b.onclick = () => pick(b.textContent);
  root.querySelector('input').oninput = e => { goalEx = +e.target.value; };
  let down = null; canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; oc.autoRotate = false; });
  canvas.addEventListener('pointerup', e => {
    if (!down || hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; const r = canvas.getBoundingClientRect(), rc = new T.Raycaster(); rc.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam);
    const h = rc.intersectObjects(Object.values(parts).filter(g => g.visible), true)[0]; if (!h) { if (sel) pick(sel); return; } let g = h.object; while (!parts[g.name]) g = g.parent; pick(g.name);
  });
  await re.compileAsync(sc, cam); root.classList.remove('hm-loading');
  loop(canvas, dt => {
    const k = calm ? 1 : min(1, dt * 6); ex += (goalEx - ex) * k; zNow += (zoom * (1 + ex * .28) - zNow) * k;
    for (const g of Object.values(parts)) g.position.copy(g.userData.out).multiplyScalar(ex);
    const off = cam.position.clone().sub(oc.target); oc.target.lerp(T1, k); off.setLength(base * 1.1 * zNow * max(1, 1.45 / aspect)); cam.position.copy(oc.target).add(off);
    oc.update(dt); re.render(sc, cam);
  });
}
