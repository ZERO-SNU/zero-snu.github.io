// ZERO 레이싱카 3D 모델. car3d_1_10/fiesta.html 의 모델 부분을 그대로 옮겼다.
// 차 좌표는 mm: x 앞(뒤 축이 0), y 왼쪽, z 위(바닥이 0).
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';
// Car coordinates in mm: x forward (rear axle 0), y left, z up (ground 0).
const V=(x,y,z)=>new T.Vector3(x,y,z), PI=Math.PI;
const tick=()=>new Promise(r=>setTimeout(r));           // 한 부품씩 만들어 화면이 굳지 않게 한다
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
// ---------- textures ----------
const cv=(w,h,f,rep)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.anisotropy=8;if(rep){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(...rep)}return t};
const col=t=>(t.colorSpace=T.SRGBColorSpace,t);
const grain=(a,rep)=>cv(256,256,(g,w,h)=>{const d=g.createImageData(w,h);for(let i=0;i<d.data.length;i+=4){const v=128+(rnd()-.5)*a;d.data.set([v,v,v,255],i)}g.putImageData(d,0,0)},rep);
const fine=grain(150,[.05,.05]), soft=grain(90,[4,4]);
const M=(c,r=.6,m=0,o={})=>new T.MeshPhysicalMaterial({color:c,roughness:r,metalness:m,...o});
const mat={
 nylon:M('#1d1e20',.62,0,{bumpMap:fine,bumpScale:.5}), nylon2:M('#26282b',.55,0,{bumpMap:fine,bumpScale:.4}), rubber:M('#17171a',.88,0,{bumpMap:soft,bumpScale:.5}),
 rim:M('#4b4e53',.36,.65), steel:M('#b9bcc1',.28,1), dark:M('#2b2d31',.35,.85), brass:M('#c49a4a',.3,1), gold:M('#d8b25a',.25,1),
 blue:M('#1239a8',.32,.75,{clearcoat:.6}), alu:M('#d3d6da',.3,.95), spring:M('#e6e7e8',.35,.25), deck:M('#141517',.34,0,{clearcoat:.35,clearcoatRoughness:.4}),
 black:M('#101113',.45), matte:M('#151617',.8), pcb:M('#0f1512',.5,0,{clearcoat:.4}), chip:M('#1a1b1d',.42), white:M('#ecebe6',.5), cream:M('#e9e2cd',.55), green:M('#2f9a55',.5),
 orange:M('#e2560a',.45), xt:M('#ee9410',.45), red:M('#c4141b',.42), usb:M('#1560c9',.5), foam:M('#1b1b1c',.96), glass:M('#160c0a',.08,0,{clearcoat:1}), led:new T.MeshBasicMaterial({color:'#3f7dff'}), ledg:new T.MeshBasicMaterial({color:'#4dff88'}), copper:M('#b66a38',.35,1)};
const skin=(c,r=.5)=>M(c,r,0,{sheen:.25,sheenRoughness:.6});       // silicone and PVC jackets
const W={red:skin('#c3121a'),black:skin('#141416'),white:skin('#e8e6e0'),blue:skin('#2158c4'),yellow:skin('#e9b80e'),orange:skin('#e87a12'),brown:skin('#5a3019'),grey:skin('#2a2b2e',.62)};

// ---------- building ----------
const car=new T.Group();car.rotation.x=-PI/2;
const parts={};let cur=null;
const part=(name,info,out=[0,0,0],f)=>{const g=new T.Group();g.name=name;g.userData={name,info,out:V(...out)};parts[name]=g;car.add(g);cur=g;f&&f();return g};
const add=(geo,m,p,rot)=>{const o=new T.Mesh(geo,m);if(p)o.position.set(...p);if(rot)o.rotation.set(...rot);o.castShadow=o.receiveShadow=true;cur.add(o);return o};
const box=(x0,x1,y0,y1,z0,z1,m,r=1)=>add(new RoundedBoxGeometry(x1-x0,y1-y0,z1-z0,3,Math.min(r,(x1-x0)/2.05,(y1-y0)/2.05,(z1-z0)/2.05)),m,[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2]);
const UP=V(0,1,0), rod=(p,q,r,m,r2=r,n=24)=>{const a=V(...p),b=V(...q),o=add(new T.CylinderGeometry(r2,r,a.distanceTo(b),n),m);o.position.copy(a).add(b).multiplyScalar(.5);o.quaternion.setFromUnitVectors(UP,b.sub(a).normalize());return o};
const ball=(p,r,m)=>add(new T.SphereGeometry(r,20,14),m,p);
const UPR=new T.Matrix4().makeBasis(V(0,1,0),V(0,0,1),V(1,0,0));                       // flat drawing -> standing across the car
const poly=(pts,h,z,m,holes=[],bev=.6)=>{const s=new T.Shape(pts.map(p=>new T.Vector2(...p)));for(const [x,y,r,w=0,l=0] of holes){const q=new T.Path();if(w){q.moveTo(x-w/2+r,y-l/2);q.lineTo(x+w/2-r,y-l/2);q.absarc(x+w/2-r,y-l/2+r,r,-PI/2,0);q.absarc(x+w/2-r,y+l/2-r,r,0,PI/2);q.absarc(x-w/2+r,y+l/2-r,r,PI/2,PI);q.absarc(x-w/2+r,y-l/2+r,r,PI,PI*1.5)}else q.absarc(x,y,r,0,PI*2);s.holes.push(q)}return add(new T.ExtrudeGeometry(s,{depth:h-2*bev,bevelEnabled:bev>0,bevelSize:bev,bevelThickness:bev,bevelSegments:2,curveSegments:16}),m,[0,0,z+bev])};
const bolt=(x,y,z,r=2.6,m=mat.dark)=>{rod([x,y,z],[x,y,z+r*.8],r,m,r*.92,20);rod([x,y,z+r*.8-.6],[x,y,z+r*.8+.05],r*.48,mat.black,r*.48,6)};
const face=(x,y,z,w,h,tex,o={})=>{const m=add(new T.PlaneGeometry(w,h),M('#fff',.5,0,{map:col(tex),transparent:!!o.clear,polygonOffset:true,polygonOffsetFactor:-2,...(o.mat||{})}),[x,y,z],o.rot);m.castShadow=false;return m};
const curve=p=>new T.CatmullRomCurve3(p.map(q=>V(...q)),false,'centripetal');
const tube=(c,r,m,n=90)=>add(new T.TubeGeometry(c,n,r,12),m);
const sleeve=(c,a,b,r,m)=>{const p=[];for(let i=0;i<=8;i++)p.push(c.getPointAt(a+(b-a)*i/8));return add(new T.TubeGeometry(new T.CatmullRomCurve3(p),16,r,16),m)};
const alongside=(p,d,side)=>p.map(q=>[q[0]+d*side[0],q[1]+d*side[1],q[2]+d*side[2]]);
const tie=(c,t,r)=>{const p=c.getPointAt(t),d=c.getTangentAt(t),o=add(new T.TorusGeometry(r,1.1,8,24),mat.matte);o.position.copy(p);o.quaternion.setFromUnitVectors(V(0,0,1),d);const h=add(new T.BoxGeometry(4,3.4,4),mat.matte);h.position.copy(p).add(V(0,0,r+1))};
const WB=324, AX=50, TR=50, TW=46, YW=125, FZ=36, RIM=58, DZ=86, TOP=90, LX=268;

// ---------- chassis ----------
await tick();part('섀시','Traxxas Fiesta ST Rally VXL의 낮은 무게중심 섀시. 배터리와 모터를 바닥에 눕혀 담는다.',[0,0,-40],()=>{
 const half=[[-4,21],[34,62],[52,73],[225,71],[240,61],[272,28],[322,16],[328,11]],full=half.concat(half.map(([x,y])=>[x,-y]).reverse());
 poly(full,3.4,FZ,mat.nylon,[[90,-60,2],[200,-60,2]]);
 const wall=(a,b,h=RIM-FZ,t=3.2)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]),o=add(new RoundedBoxGeometry(l+t*.8,t,h,2,.9),mat.nylon,[(a[0]+b[0])/2,(a[1]+b[1])/2,FZ+h/2]);o.rotation.z=Math.atan2(b[1]-a[1],b[0]-a[0])};
 for(const s of [1,-1]){const p=half.map(([x,y])=>[x,s*(y-1.6)]);for(let i=0;i<p.length-1;i++)wall(p[i],p[i+1]);
  for(const x of [79,109,173,203]){rod([x,s*66.5,FZ],[x,s*66.5,RIM],5.4,mat.nylon)}
  for(let x=62;x<222;x+=13.3)box(x-1,x+1,...(s>0?[72,75.4]:[-75.4,-72]),FZ+1,RIM-1,mat.nylon,.5);
  box(56,222,...(s>0?[71,77]:[-77,-71]),RIM-2.4,RIM,mat.nylon,1)}
 wall([54,5],[222,5],15,2.4);wall([54,58],[222,58],11,2.4);wall([54,6],[54,57],13,2.4);wall([222,6],[222,57],13,2.4);
 for(let i=0;i<7;i++)box(118+i*14,119.6+i*14,-60,-12,FZ+3,FZ+5.2,mat.nylon,.4);
 for(const x of [86,130,176])box(x-7,x+7,3,61,64,67,mat.nylon2,1);                       // battery strap
});
await tick();part('구동축','모터 힘을 앞바퀴까지 보내는 가운데 축. 네 바퀴를 모두 굴린다.',[0,-20,-25],()=>{
 rod([30,-2,50],[300,-2,50],3.6,mat.dark);for(const x of [36,150,294]){rod([x-6,-2,50],[x+6,-2,50],6,mat.steel)}
 box(2,32,-48,20,FZ+3,FZ+42,mat.nylon2,5);rod([12,-48.4,60],[12,-50,60],15,mat.nylon2);for(const [y,z] of [[-42,44],[-42,72],[14,44],[14,72]])rod([32,y,z],[33.6,y,z],2.2,mat.dark);
 const g=rod([23,-2,58],[27,-2,58],16,mat.nylon2);g.scale.set(1,1,1)});

// ---------- wheels ----------
let tread;const wheel=(x,s,steer)=>{const g=new T.Group();g.position.set(x,s*YW,AX);g.rotation.z=steer;cur.add(g);const keep=cur;cur=g;
 const H=TW/2,pr=[[30,-H+3],[36,-H+1],[43,-H],[47.2,-H+3.5],[48.4,-H+8],[48.6,0],[48.4,H-8],[47.2,H-3.5],[43,H],[36,H-1],[30,H-3]];
 add(new T.LatheGeometry(pr.map(p=>new T.Vector2(...p)),96),mat.rubber);
 if(!tread){const L=[];for(let k=0;k<34;k++)for(let j=0;j<5;j++){const w=[9,7.4,7,7.4,9][j],b=new RoundedBoxGeometry(6.6,w,2.6,1,.4);const a=(k+(j%2)*.5)/34*PI*2;b.applyMatrix4(new T.Matrix4().makeRotationZ((j-2)*.22));b.translate(0,(j-2)*9.1,48.5-(j%4?0:.9));b.applyMatrix4(new T.Matrix4().makeRotationY(a));L.push(b)}tread=mergeGeometries(L)}
 add(tread,mat.rubber);
 for(const q of [-1,1])for(let i=0;i<2;i++)add(new T.TorusGeometry(35+i*5,.55,6,90),mat.rubber,[0,q*(H-.2-i*.3),0],[PI/2,0,0]);
 add(new T.LatheGeometry([[33.6,-H+3.4],[35.6,-H+3],[35.2,-H+6],[31,-H+9],[30,0],[31,H-9],[35.2,H-6],[35.6,H-3],[33.6,H-3.4],[29.4,H-9],[28.4,0],[29.4,-H+9],[33.6,-H+3.4]].map(p=>new T.Vector2(...p)),72),mat.rim);
 const o=s,S=[];for(let k=0;k<10;k++){const b=new RoundedBoxGeometry(4.2,4.4,24,2,1);b.applyMatrix4(new T.Matrix4().makeRotationX(o*.2));b.translate(0,o*(H-9.5),20);b.applyMatrix4(new T.Matrix4().makeRotationY(k*PI/5));S.push(b)}
 add(mergeGeometries(S),mat.rim);rod([0,-6,0],[0,o*(H-7),0],9.5,mat.rim);rod([0,o*(H-8),0],[0,o*(H-3),0],4.4,mat.steel,4.4,6);rod([0,o*(H-6),0],[0,o*(H-.6),0],2,mat.dark);
 const disk=add(new T.CylinderGeometry(24,24,1.4,48),mat.dark,[0,-o*5,0]);disk.scale.y=1;cur=keep};
await tick();part('바퀴','랠리용 고무 타이어. 지름 약 100 mm, 폭 약 46 mm로 어림했다.',[0,0,0],()=>{wheel(0,1,0);wheel(0,-1,0);wheel(WB,1,.2);wheel(WB,-1,.17)});

// ---------- suspension ----------
const helix=(p,q,r,w,n)=>{const a=V(...p),b=V(...q),l=a.distanceTo(b),c=[];for(let i=0;i<=n*18;i++){const t=i/(n*18),k=t*n*2*PI;c.push(V(r*Math.cos(k),t*l-l/2,r*Math.sin(k)))}const o=add(new T.TubeGeometry(new T.CatmullRomCurve3(c),n*22,w,8),mat.spring);o.position.copy(a).add(b).multiplyScalar(.5);o.quaternion.setFromUnitVectors(UP,b.sub(a).normalize())};
await tick();part('서스펜션','바퀴마다 기름 쇼크와 스프링이 하나씩 있다.',[0,0,-12],()=>{
 for(const [x,d] of [[0,-1],[WB,1]]){                                                     // d: outward along the car
  const front=d>0,tm=front?mat.blue:mat.nylon2;box(x-25,x+25,-19,19,FZ+1,FZ+40,mat.nylon2,6);box(x-19,x+19,-15,15,FZ+38,FZ+46,front?mat.blue:mat.nylon2,3);
  for(const a of [-1,1])for(const s of [-1,1])bolt(x+a*20,s*13,FZ+40,2.4);
  const tx=x+d*27,tw=poly([[-17,60],[17,60],[24,78],[50,106],[52,116],[45,121],[26,112],[-26,112],[-45,121],[-52,116],[-50,106],[-24,78]],5,0,tm,[[0,74,5],[0,96,9,26,12],[46,114,1.8],[-46,114,1.8]]);
  tw.quaternion.setFromRotationMatrix(UPR);tw.position.set(tx-2.5,0,0);
  for(const s of [1,-1]){
   const arm=poly([[-22,18],[22,18],[20,34],[9,90],[9,100],[-9,100],[-9,90],[-20,34]],7,0,mat.nylon,[[0,42,3,22,15],[0,64,3,13,15]],1);arm.position.set(x,0,FZ+5);arm.scale.y=s;if(s<0){arm.material=mat.nylonB||(mat.nylonB=Object.assign(mat.nylon.clone(),{side:T.DoubleSide}))}
   rod([x-24,s*20,FZ+8],[x+24,s*20,FZ+8],2,mat.steel);rod([x-13,s*96,FZ+8],[x+13,s*96,FZ+8],2,mat.steel);
   box(x-9,x+9,...(s>0?[92,104]:[-104,-92]),FZ+4,AX+16,mat.nylon2,3);rod([x,s*99,AX],[x,s*120,AX],7,mat.dark);
   rod([x,s*20,AX],[x,s*98,AX],3.4,mat.steel);for(const y of [24,92]){ball([x,s*y,AX],6.4,mat.dark)}
   rod([x+d*8,s*22,FZ+38],[x+d*4,s*94,AX+14],1.9,mat.steel);for(const [a,b,c] of [[x+d*8,s*22,FZ+38],[x+d*4,s*94,AX+14]])ball([a,b,c],4.6,mat.nylon2);
   const a=[tx+d*7,s*46,114],b=[x+d*15,s*76,FZ+13],mix=t=>a.map((v,i)=>v+(b[i]-v)*t);
   rod(mix(.03),mix(.55),5.6,front?mat.blue:mat.dark);rod(mix(0),mix(.09),6.8,front?mat.blue:mat.dark);rod(mix(.5),mix(.94),1.7,mat.steel);rod(mix(.86),mix(.92),8.4,mat.nylon2);rod(mix(.12),mix(.17),8.6,mat.nylon2);ball(mix(.98),5,mat.nylon2);ball(mix(0),4.6,mat.nylon2);helix(mix(.17),mix(.86),7.6,.95,7);
   rod([tx-3,s*46,114],[tx+d*12,s*46,114],1.7,mat.steel)}
 }});
await tick();part('앞뒤 범퍼','벽에 먼저 닿는 부분. 앞은 넓은 판, 뒤는 짧은 받침이다.',[40,0,0],()=>{
 const s=new T.Shape([[-118,30],[118,30],[122,42],[112,84],[88,92],[-88,92],[-112,84],[-122,42]].map(p=>new T.Vector2(...p)));for(const [x,z,w,h] of [[-62,62,44,15],[62,62,44,15],[0,62,36,15]]){const q=new T.Path();q.moveTo(x-w/2,z-h/2);q.lineTo(x+w/2,z-h/2);q.lineTo(x+w/2-4,z+h/2);q.lineTo(x-w/2+4,z+h/2);s.holes.push(q)}
 const g=new T.ExtrudeGeometry(s,{depth:5,bevelSize:1.2,bevelThickness:1.2,bevelSegments:2,steps:1,curveSegments:8});g.applyMatrix4(UPR);const tess=new TessellateModifier(9,7).modify(g),p=tess.attributes.position;for(let i=0;i<p.count;i++)p.setX(i,p.getX(i)+418-(p.getY(i)/120)**2*26+(p.getZ(i)-60)*.16);add(toCreasedNormals(tess,.5),Object.assign(mat.nylon.clone(),{side:T.DoubleSide}));
 box(345,416,-15,15,42,49,mat.nylon2,2);for(const y of [-13,13])rod([350,y,66],[414,y*2.2,66],3,mat.nylon2);
 box(-92,-24,-14,14,42,49,mat.nylon2,2);box(-98,-86,-48,48,34,62,mat.nylon,5)});

// ---------- power and drive ----------
await tick();part('모터','Velineon 3500. 굵은 전선 3가닥으로 VESC에서 전기를 받는다.',[0,-70,0],()=>{
 const y=-29,z=FZ+23;rod([40,y,z],[104,y,z],18,mat.black);for(let i=0;i<22;i++){const a=i/22*2*PI;const b=box(48,96,y-.7,y+.7,z-.7,z+.7,mat.dark,.3);b.position.set(72,y+18.2*Math.cos(a),z+18.2*Math.sin(a));b.rotation.x=a}
 rod([36,y,z],[42,y,z],18.6,mat.blue);rod([102,y,z],[110,y,z],18.6,mat.blue);rod([32,y,z],[37,y,z],8,mat.steel);rod([22,y,z],[36,y,z],2.5,mat.steel);
 box(108,116,y-13,y+13,z-6,z+6,mat.nylon2,2)});
await tick();part('배터리','LiPo 팩. 섀시 왼쪽 칸에 눕혀 넣고 띠로 누른다.',[0,85,0],()=>{box(58,216,8.5,55,FZ+4,FZ+28,mat.black,4);
 face(137,31.8,FZ+28.1,146,38,cv(1024,266,(g,w,h)=>{g.fillStyle='#15161a';g.fillRect(0,0,w,h);g.fillStyle='#b8151b';g.beginPath();g.moveTo(0,0);g.lineTo(360,0);g.lineTo(260,h);g.lineTo(0,h);g.fill();g.fillStyle='#fff';g.font='italic 900 110px Arial';g.fillText('LiPo',36,170);g.font='700 62px Arial';g.fillText('11.1 V   5000 mAh',400,120);g.font='500 38px Arial';g.fillStyle='#c9c9c9';g.fillText('3S  25C  LITHIUM POLYMER',404,190)}))});
await tick();part('조향 서보','앞바퀴를 꺾는 모터. VESC에서 신호와 5 V를 받는다.',[25,-60,0],()=>{
 box(212,232,-50,-10,FZ+4,FZ+41,mat.black,1.5);box(211.6,232.4,-50.4,-9.6,FZ+28,FZ+34,mat.blue,1);box(212,232,-58,-2,FZ+29,FZ+31.5,mat.black,.8);for(const y of [-54,-6])for(const x of [217,227])bolt(x,y,FZ+31.5,1.8);
 rod([222,-20,FZ+41],[222,-20,FZ+46],5.5,mat.black);box(218,226,-24,8,FZ+45,FZ+49,mat.nylon2,1.8);rod([222,4,FZ+50],[302,14,60],2,mat.steel);for(const s of [1,-1]){rod([306,s*14,60],[WB-14,s*92,AX+3],2,mat.steel);ball([306,s*14,60],4.4,mat.nylon2);ball([WB-14,s*92,AX+3],4.4,mat.nylon2)}box(299,311,-18,18,57,63,mat.nylon2,2);
 face(222,-50.6,FZ+16,17,20,cv(170,200,(g,w,h)=>{g.fillStyle='#1746c9';g.fillRect(0,0,w,h);g.fillStyle='#fff';g.font='800 34px Arial';g.fillText('DIGITAL',14,70);g.font='600 26px Arial';g.fillText('servo',44,120)}),{rot:[PI/2,0,0]})});

// ---------- upper deck ----------
const DX=164.5,deckHoles=[79,108.6,173.3,202.9].flatMap(x=>[[x,66.5,1.7],[x,-66.5,1.7]]).concat([[LX-25+4,20,1.7],[LX+21,20,1.7],[LX-21,-20,1.7],[LX+21,-20,1.7],[98,56,4,70,11],[195,56,4,74,11],[98,-56,4,70,11],[195,-56,4,74,11],[128,0,4,11,44]]);
await tick();part('상판','컴퓨터와 센서를 얹는 판. 외곽은 F1TENTH 도면과 같다.',[0,0,45],()=>{const h=[[-155,14.7],[-153.3,19.7],[-134,43.9],[-130.8,53.2],[-130.8,64.5],[-128.5,70.2],[-122.8,72.5],[53.2,72.5],[65.1,68.6],[100.4,42.7],[110.5,36.6],[121.4,32],[149.5,22.8],[153.5,20],[155,15.2]].map(([x,y])=>[x+DX,y]);
 poly(h.concat(h.map(([x,y])=>[x,-y]).reverse()),TOP-DZ,DZ,mat.deck,deckHoles,.5);
 for(const x of [79,202.9])for(const s of [1,-1]){rod([x,s*66.5,RIM],[x,s*66.5,DZ],3.4,mat.brass,3.4,6);bolt(x,s*66.5,TOP,2.8,mat.steel)}});

// ---------- lidar ----------
await tick();part('라이다','Hokuyo UST-10LX. 레이저를 돌려 1초에 40번 주위까지 거리를 잰다.',[22,0,95],()=>{
 box(LX-25,LX+25,-25,25,TOP,TOP+32,mat.black,4);for(const s of [1,-1])for(const z of [6,12,18,24])box(LX-20,LX+20,...(s>0?[24.6,25.6]:[-25.6,-24.6]),TOP+z,TOP+z+2.4,mat.dark,.5);
 rod([LX,0,TOP+31],[LX,0,TOP+36],23,mat.black,20);rod([LX,0,TOP+35],[LX,0,TOP+54],20,mat.glass,20,48);
 const cap=new T.Shape(),r=11,a=24.5;cap.moveTo(-a+r,-a);cap.lineTo(a-r,-a);cap.quadraticCurveTo(a,-a,a,-a+r);cap.lineTo(a,a-r);cap.quadraticCurveTo(a,a,a-r,a);cap.lineTo(-a+r,a);cap.quadraticCurveTo(-a,a,-a,a-r);cap.lineTo(-a,-a+r);cap.quadraticCurveTo(-a,-a,-a+r,-a);
 const ex=(h,z,m,b)=>add(new T.ExtrudeGeometry(cap,{depth:h,bevelSize:b,bevelThickness:b,bevelSegments:4,curveSegments:14}),m,[LX,0,z]);ex(3.2,TOP+53.6,mat.orange,.5);ex(8,TOP+58,mat.orange,1.4);
 rod([LX,0,TOP+66],[LX,0,TOP+68.4],15,mat.orange,14);
 face(LX,0,TOP+68.6,24,24,cv(256,256,(g,w,h)=>{g.fillStyle='#e2560a';g.fillRect(0,0,w,h);g.fillStyle='#161616';g.font='800 44px Arial';g.textAlign='center';g.fillText('HOKUYO',128,120);g.font='600 30px Arial';g.fillText('UST-10LX',128,166)}),{mat:{alphaMap:cv(256,256,(g)=>{g.fillStyle='#000';g.fillRect(0,0,256,256);g.fillStyle='#fff';g.beginPath();g.arc(128,128,124,0,7);g.fill()}),transparent:true}});
 face(LX+25.3,0,TOP+16,34,18,cv(340,180,(g,w,h)=>{g.fillStyle='#d9dadb';g.fillRect(0,0,w,h);g.fillStyle='#111';g.font='700 30px Arial';g.fillText('UST-10LX',16,44);g.font='500 20px Arial';g.fillText('12 / 24 V DC   LASER CLASS 1',16,80);for(let i=0;i<44;i++)g.fillRect(16+i*7,104,rnd()*4+1,54)}),{rot:[PI/2,PI/2,0,]});
 rod([LX-4,-25,TOP+9],[LX-4,-32,TOP+9],4.6,mat.black);rod([LX+10,-25,TOP+9],[LX+10,-31,TOP+9],3.6,mat.black)});

// ---------- computer ----------
const JX=140,JY=-41,JZ=TOP+7,pins=(x,y,z,nx,ny,p=2.54)=>{box(x-1.3,x+(nx-1)*p+1.3,y-1.3,y+(ny-1)*p+1.3,z,z+2.5,mat.black,.2);const g=[];for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){const b=new T.BoxGeometry(.64,.64,8.4);b.translate(x+i*p,y+j*p,z+4.2);g.push(b)}add(mergeGeometries(g),mat.gold)};
const board=(x,y,z,w,l,t,c,draw)=>{box(x,x+w,y,y+l,z,z+t,mat.pcb,.4);face(x+w/2,y+l/2,z+t+.06,w-.6,l-.6,cv(1024,Math.round(1024*l/w),(g,W0,H0)=>{g.fillStyle=c;g.fillRect(0,0,W0,H0);g.strokeStyle='rgba(255,255,255,.05)';g.lineWidth=2;for(let i=0;i<170;i++){let a=rnd()*W0,b=rnd()*H0;g.beginPath();g.moveTo(a,b);for(let k=0;k<4;k++){rnd()>.5?a+=(rnd()-.5)*160:b+=(rnd()-.5)*160;g.lineTo(a,b)}g.stroke()}g.fillStyle='rgba(214,190,120,.6)';for(let i=0;i<260;i++)g.fillRect(rnd()*W0,rnd()*H0,3,3);draw&&draw(g,W0,H0)}))};
const smd=(x,y,w,l,z,n)=>{const a=[],b=[];for(let i=0;i<n;i++){const s=rnd(),q=new T.BoxGeometry(1+s*2.4,.8+s*1.6,.6+s*.8);if(rnd()>.5)q.rotateZ(PI/2);q.translate(x+rnd()*w,y+rnd()*l,z+.5);(rnd()>.45?a:b).push(q)}add(mergeGeometries(a),mat.chip);add(mergeGeometries(b),mat.cream)};
await tick();part('컴퓨터','Jetson Orin Nano. 라이다를 읽어 위치와 경로를 계산하고 VESC에 명령을 보낸다.',[0,0,100],()=>{
 board(JX,JY,JZ,100,79,1.6,'#0c1310',(g)=>{g.fillStyle='#cfd6d2';g.font='700 34px Arial';g.fillText('JETSON ORIN NANO DEV KIT',300,790)});for(const x of [4,96])for(const y of [4,75]){rod([JX+x,JY+y,TOP],[JX+x,JY+y,JZ],2.8,mat.brass,2.8,6);bolt(JX+x,JY+y,JZ+1.6,2.4,mat.steel)}
 const z=JZ+1.6,p=JY-2;
 box(JX+3,JX+12,p,p+13,z,z+11,mat.black,.8);rod([JX+7.5,p-.1,z+6],[JX+7.5,p+1,z+6],3.1,mat.matte);                          // DC jack
 box(JX+15,JX+33,p+1,p+18,z,z+6.6,mat.steel,.6);box(JX+16.5,JX+31.5,p+.8,p+3,z+1.4,z+5.2,mat.black,.3);
 for(const q of [35.5,52])for(const [x,h] of [[q,0]]){box(JX+x,JX+x+15,p,p+18,z+h,z+15.6,mat.steel,.6);for(const k of [1.6,8.6]){box(JX+x+1.1,JX+x+13.9,p-.2,p+2,z+k,z+k+5.2,mat.matte,.2);box(JX+x+1.6,JX+x+13.4,p-.3,p+1.4,z+k+3,z+k+4.6,mat.usb,.2)}}
 box(JX+69,JX+85,p,p+21,z,z+13.6,mat.steel,.6);box(JX+70.6,JX+83.4,p-.2,p+2,z+1.6,z+11.6,mat.matte,.3);box(JX+71.6,JX+73.6,p-.4,p+1,z+11.8,z+13,mat.ledg,.1);
 box(JX+88,JX+97,p+.6,p+8,z,z+3.4,mat.steel,1.4);pins(JX+24,JY+72.6,z,20,2);
 box(JX+15,JX+85,JY+22,JY+67,z,z+3.6,mat.chip,.4);
 box(JX+15,JX+85,JY+22,JY+67,z+4,z+7,mat.dark,.6);for(let i=0;i<24;i++)box(JX+16+i*2.95,JX+17+i*2.95,JY+23,JY+66,z+7,z+21,mat.dark,.2);
 const cx=JX+50,cy=JY+44.5,fz=z+21;poly([[cx-24,cy-22.5],[cx+24,cy-22.5],[cx+24,cy+22.5],[cx-24,cy+22.5]],10,fz,mat.black,[[cx,cy,20.6]],.5);rod([cx,cy,fz+1],[cx,cy,fz+8.6],9,mat.black);face(cx,cy,fz+8.8,16,16,cv(128,128,(g)=>{g.fillStyle='#19191b';g.fillRect(0,0,128,128);g.fillStyle='#d8d8d8';g.font='700 22px Arial';g.textAlign='center';g.fillText('DC 5V',64,60);g.fillText('FAN',64,86)}),{mat:{alphaMap:cv(128,128,g=>{g.fillStyle='#000';g.fillRect(0,0,128,128);g.fillStyle='#fff';g.beginPath();g.arc(64,64,62,0,7);g.fill()}),transparent:true}});
 for(let i=0;i<9;i++){const b=add(new RoundedBoxGeometry(12.4,7.4,1,2,.4),mat.nylon2);const a=i/9*2*PI;b.position.set(cx+14.4*Math.cos(a),cy+14.4*Math.sin(a),fz+5);b.rotation.set(.62*Math.cos(a+PI/2)*0+.0,0,a);b.rotateX(.62)}
 for(const x of [-21,21])for(const y of [-19.6,19.6])bolt(cx+x,cy+y,fz+10,1.7,mat.steel);smd(JX+4,JY+22,9,44,z,26);smd(JX+87,JY+14,10,54,z,36)});

// ---------- VESC, power board ----------
const VX=44,VY=-37,VZ=TOP+3;
await tick();part('VESC','모터 속도를 맡는 장치. 컴퓨터가 USB로 보낸 명령대로 모터와 서보를 움직인다.',[-25,0,70],()=>{
 box(VX,VX+70.5,VY,VY+74.6,VZ,VZ+17,mat.black,1.6);for(let i=0;i<9;i++)box(VX+4+i*7.4,VX+6+i*7.4,VY+6,VY+69,VZ-2.4,VZ+.4,mat.dark,.4);
 face(VX+35.25,VY+37.3,VZ+17.06,69,73,cv(1024,1084,(g,w,h)=>{g.fillStyle='#0d1226';g.fillRect(0,0,w,h);g.save();g.translate(60,620);g.fillStyle='#e9d94a';g.font='italic 900 170px Arial';g.fillText('VESC',0,0);g.font='800 84px Arial';g.fillText('6',470,-50);g.fillStyle='#fff';g.font='500 34px Arial';g.fillText('Designed by Benjamin Vedder',4,-160);g.fillText('vesc-project.com',230,50);g.restore();g.fillStyle='#fff';g.font='700 34px Arial';for(const [t,x] of [['A',250],['B',455],['C',655]])g.fillText(t,x,1040);g.fillText('SENSE',690,970);g.fillText('+  IN  -',410,56);g.font='600 28px Arial';for(const [t,y] of [['USB',210],['PPM',360],['CAN',470],['COMM',680],['SWD',860]])g.fillText(t,846,y)}));
 for(const x of [4,66.5])for(const y of [4.6,70])bolt(VX+x,VY+y,VZ+17,3,mat.alu);
 const e=VX+70.5;box(e-5,e+1,VY+56,VY+64,VZ+12,VZ+17.6,mat.steel,.6);box(e-6,e+1.4,VY+43,VY+51,VZ+12.4,VZ+19,mat.white,.4);box(e-6,e+.8,VY+32,VY+41,VZ+12.4,VZ+18.4,mat.white,.4);box(e-6,e+.8,VY+12,VY+30,VZ+12.4,VZ+18.4,mat.white,.4);box(e-8,e-6,VY+52.4,VY+54,VZ+17,VZ+18,mat.led,.1);
 box(VX+10,VX+54,VY-2.4,VY+3,VZ+2,VZ+15.6,mat.nylon2,1);box(VX+18,VX+48,VY+72,VY+77.4,VZ+2,VZ+15.6,mat.nylon2,1)});
const PZ=VZ+31;
await tick();part('전원 보드','배터리 전기를 라이다와 컴퓨터에 맞는 전압으로 바꿔 나눠 준다.',[-35,0,120],()=>{
 board(VX+2,VY+10,PZ,64,58,1.6,'#101418',(g,w,h)=>{g.fillStyle='#e6e6e6';g.font='800 50px Arial';g.fillText('POWER BOARD',60,860);g.font='700 74px Arial';g.fillText('F1',70,120)});
 for(const x of [6,62])for(const y of [14,64])rod([VX+x,VY+y,VZ+17],[VX+x,VY+y,PZ],2.7,mat.brass,2.7,6),bolt(VX+x,VY+y,PZ+1.6,2.4,mat.steel);
 const z=PZ+1.6,x=VX+2,y=VY+10;box(x+20,x+45,y+30,y+55,z,z+10.5,mat.chip,1);face(x+32.5,y+42.5,z+10.6,23,23,cv(256,256,(g)=>{g.fillStyle='#1d1e20';g.fillRect(0,0,256,256);g.fillStyle='#d9d3bd';g.font='800 40px Arial';g.fillText('DC-DC',50,90);g.font='600 30px Arial';g.fillText('12V  2.5A',50,140);g.fillText('IN 9-36V',50,186)}));
 for(const q of [12,22])rod([x+q-4,y+22,z],[x+q-4,y+22,z+13],4,mat.usb),rod([x+q-4,y+22,z+13],[x+q-4,y+22,z+13.2],3.6,mat.alu);
 const L=add(new T.TorusGeometry(5,2.8,12,30),mat.copper,[x+34,y+18,z+3]);
 for(let i=0;i<4;i++){const u=y+8+i*11.4;box(x+54.6,x+63,u,u+10.4,z,z+9.6,mat.green,.6);for(const k of [2.8,7.6]){rod([x+58,u+k,z+9.4],[x+58,u+k,z+9.9],1.7,mat.steel);box(x+62.4,x+63.3,u+k-1.5,u+k+1.5,z+1.2,z+5,mat.matte,.2)}}
 for(const u of [42,52]){box(x+4,x+13,y+u-3.6,y+u+3.6,z,z+8,mat.red,.6);rod([x+8.5,y+u,z+8],[x+8.5,y+u,z+12],2.7,mat.steel);const a=rod([x+8.5,y+u,z+11],[x+11.5,y+u,z+21],1.1,mat.steel,1.7)}
 box(x+12,x+30,y-1.4,y+7,z,z+7,mat.white,.4);smd(x+15,y+8,36,8,z,34);box(x+47,x+50,y+48,y+50,z,z+1,mat.ledg,.1)});

// ---------- antennas and the box ----------
await tick();part('안테나','노트북과 무선으로 이어 주는 와이파이 안테나.',[-30,0,60],()=>{box(-24,8,-40,40,80,86,mat.nylon2,2);for(const s of [1,-1]){const b=[-8,s*30,86];rod([b[0],b[1],84],[b[0],b[1],94],4,mat.gold);rod([b[0],b[1],93],[b[0]-2,b[1],104],4.6,mat.black);const q=rod([b[0]-2,b[1],103],[b[0]-46,b[1]+s*17,232],4.8,mat.black,3.4)}});
await tick();part('감지 상자','상대 차의 라이다에 잘 보이도록 세우는 검은 상자. 대회 규정에 따라 단다.',[-60,0,190],()=>{const m=Object.assign(M('#131415',.72,0,{bumpMap:soft,bumpScale:.3}),{side:T.DoubleSide});const w=(a,b,c,d)=>box(a,b,c,d,TOP+10,300,m,.8);w(-38,-35,-62,62);w(85,88,-62,62);w(-38,88,-62,-59);w(-38,88,59,62)}).visible=false;

// ---------- wiring ----------
const wires=[];
const wire=(name,from,to,why,cols,out,f)=>{const g=part(name,from+' → '+to+'. '+why,out,f);g.userData.wire=true;wires.push({name,from,to,why,cols})};
const R12=2.35;                                                                          // 12 AWG silicone
const phase=[['blue',VX+15,-6],['white',VX+32,0],['yellow',VX+49,6]];
await tick();wire('모터 선 3가닥','VESC A·B·C','모터','굵은 구리선이다. 세 가닥에 차례로 전기를 흘려 모터를 돌린다.',['#2158c4','#e8e6e0','#e9b80e'],[0,-45,25],()=>phase.forEach(([c,x,k],i)=>{
 const cu=curve([[x,VY-1,VZ+9],[x,VY-14,VZ+9.5],[x+4,-70,VZ+7-i],[x+16+i*2,-90-i*3,VZ-9-i*2],[x+36+i*6,-95-i*2,70-i*2],[140+i*7,-82+i*2,57+i*2],[136+i*2,-56+i*4,55+i*3],[122,-29+k*.9,FZ+23+k*.2],[114,-29+k,FZ+23]]);tube(cu,R12,W.black,120);
 sleeve(cu,.36,.44,R12+1.1,W[c]);sleeve(cu,.44,.52,R12+.8,W.black);sleeve(cu,.434,.446,R12+1.2,mat.gold)}));
await tick();wire('배터리 전원','배터리','VESC','차에서 가장 큰 전류가 지나는 선. 주황색 XT90 커넥터를 뽑으면 전원이 끊긴다.',['#c3121a','#141416'],[0,45,25],()=>{
 for(const [c,k] of [['red',-1],['black',1]]){                                              // battery to the plug
  const a=curve([[60,30+k*4,FZ+17],[48,34+k*4,FZ+22],[30,48+k*3,FZ+28],[16,58+k*2.8,72],[14,61+k*2.8,90],[28,60+k*2.8,100],[52,60+k*2.8,100]]);tube(a,R12,W[c]);
  const b=curve([[106,60+k*2.8,100],[121,60+k*2.8,101],[131-k*2,54+k*2.4,104],[124-k*3,45+k*1.6,107],[104,46+k*1.6,107],[VX+37+k*7,47,VZ+12],[VX+33+k*7,VY+74,VZ+9]]);tube(b,R12,W[c])}
 const q=(x0,x1,h,m,w=17)=>{const o=box(x0+24,x1+24,60-w/2,60+w/2,100-h/2,100+h/2,m,1.4);return o};q(24,46,10,mat.black,18);for(let i=0;i<4;i++)box(51+i*4,52.6+i*4,50.6,69.4,94.4,105.6,mat.black,.4);q(45,62,11.6,W.black,18.4);q(61,76,14,mat.xt,21);q(75,85,12.4,mat.xt,19);box(74,78,49,71,TOP,107.6,mat.matte,1)});
await tick();wire('보드 전원','배터리 커넥터','전원 보드','같은 배터리에서 갈라져 나온 가는 선이다.',['#c3121a','#141416'],[-20,30,60],()=>{for(const [c,k] of [['red',-1],['black',1]])tube(curve([[54,60+k*1.8,104],[42,58+k*1.8,112],[36,50+k*1.8,128],[50+k*2,40,138],[VX+20+k*3,VY+66,PZ+6]]),1.5,W[c])});
await tick();wire('서보 선','VESC PPM','조향 서보','신호, 5 V, 접지 세 가닥이 나란히 간다.',['#e87a12','#c4141b','#5a3019'],[20,-45,20],()=>{const p=[[VX+72,VY+47,VZ+15],[VX+82,VY+42,VZ+15.5],[VX+88,-12,VZ+10],[VX+88,-46,TOP+4],[150,-66,TOP+1],[178,-80,TOP-9]];
 ['orange','red','brown'].forEach((c,i)=>tube(curve(alongside(p,(i-1)*1.7,[.2,0,1])),.85,W[c]));['white','red','black'].forEach((c,i)=>tube(curve(alongside([[197,-81,TOP-13],[210,-81,TOP-18],[226,-76,TOP-26],[231,-62,58],[226,-51,50]],(i-1)*1.7,[.2,0,1])),.85,W[c]));box(177,188,-84,-77,TOP-15,TOP-5.6,mat.black,.8);box(187.4,198,-84,-77,TOP-17,TOP-8,mat.black,.8)});
await tick();wire('VESC USB','컴퓨터 USB','VESC','속도와 조향 명령이 가고, 바퀴 속도와 IMU 값이 돌아온다.',['#2a2b2e'],[10,-60,55],()=>{const c=curve([[VX+74,VY+60,VZ+15],[VX+84,VY+60,VZ+16],[VX+91,8,VZ+30],[VX+92,-30,VZ+34],[150,-66,VZ+24],[176,-79,VZ+12],[190,-76,VZ+11],[JX+59.5,-62,JZ+12.8]]);tube(c,1.9,W.grey,120);box(VX+71,VX+80,VY+56.4,VY+63.6,VZ+11.6,VZ+18,mat.black,1.2);box(JX+52.6,JX+66.4,-66,-46,JZ+9,JZ+17,mat.black,1.4);box(JX+53.6,JX+65.4,-46,-42,JZ+10.6,JZ+15,mat.steel,.3);sleeve(c,.93,.985,2.7,mat.black)});
await tick();wire('라이다 랜선','라이다','컴퓨터 랜 포트','잰 거리가 이 선으로 들어온다. 남는 길이는 말아서 묶는다.',['#141416'],[20,-70,45],()=>{const pts=[[LX-4,-31,TOP+9],[LX-6,-44,TOP+9],[LX-12,-66,TOP+2]];for(let i=0;i<3;i++){const e=i*3.4;pts.push([LX-34,-86-e,74-i*2],[LX-80,-92-e,66-i*3],[LX-126,-88-e,70-i*2],[LX-136,-82-e,84+i*2],[LX-112,-84-e,95+i*2],[LX-62,-86-e,95+i*2],[LX-30,-84-e,87+i])}pts.push([LX-26,-80,TOP+6],[LX-30,-70,TOP+13],[JX+77,-66,JZ+8.4]);const c=curve(pts);tube(c,2.5,W.black,420);
 box(JX+71,JX+83,-66,-44,JZ+3,JZ+13.6,W.black,1.4);box(JX+72,JX+82,-46,-42.6,JZ+4,JZ+12,mat.cream,.4);
 for(const x of [LX-60,LX-104]){const o=add(new T.TorusGeometry(1,.1,8,40),mat.matte,[x,-89,81]);o.geometry=new T.TorusGeometry(17,1.2,8,48);o.rotation.y=PI/2;o.scale.set(1.12,.62,1);box(x-2.4,x+2.4,-100.6,-96.4,79,84,mat.matte,.6)}});
await tick();wire('라이다 전원','전원 보드 12 V','라이다','갈색이 12 V, 파란색이 접지다.',['#5a3019','#2158c4'],[10,-50,80],()=>{const c=curve([[LX+10,-30,TOP+9],[LX+8,-44,TOP+11],[LX-14,-60,TOP+16],[LX-44,-73,TOP+13],[190,-80,TOP+20],[150,-68,TOP+34],[VX+88,-40,PZ+8],[VX+78,-22,PZ+7]]);tube(c,2,W.black,140);const e=[[VX+79,-23,PZ+7],[VX+74,-20,PZ+7],[VX+65,-17,PZ+5]];for(const [k,s] of [['brown',-1],['blue',1]])tube(curve([e[0],[e[1][0],e[1][1]+s*2,e[1][2]+s*.6],[e[2][0],e[2][1]+s*2.4,e[2][2]]]),.85,W[k],24)});
await tick();wire('컴퓨터 전원','전원 보드','컴퓨터 전원 잭','빨간색과 검은색 두 가닥, 끝은 둥근 잭이다.',['#c3121a','#141416'],[-5,-45,85],()=>{for(const [c,k] of [['red',1],['black',-1]])tube(curve([[VX+65,-5+k*2.4,PZ+5],[VX+76,-6+k*1.6,PZ+7],[VX+87,-24+k*1.2,PZ+3+k],[VX+92,-48+k*1.2,PZ-8+k],[JX+2,-64+k*1.2,JZ+12],[JX+7,-63+k,JZ+8]]),1.25,W[c]);rod([JX+7.5,-64,JZ+7.6],[JX+7.5,-44,JZ+7.6],4.2,mat.black);rod([JX+7.5,-46,JZ+7.6],[JX+7.5,-41,JZ+7.6],2.7,mat.steel)});
await tick();wire('안테나 선','컴퓨터 무선 카드','안테나','머리카락처럼 가는 고주파 선이다.',['#141416'],[-20,20,70],()=>{for(const s of [1,-1])tube(curve([[-8,s*30,84],[4,s*30,79],[24,s*22+30,82],[40,71+s*1.2,TOP+2],[90,72+s*1.2,TOP+1.4],[134,66+s,TOP+2],[JX+12,46+s*2,JZ],[JX+20,36,JZ+3]]),.75,W.black)});

export { car, parts };
