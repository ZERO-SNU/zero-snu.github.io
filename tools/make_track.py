"""실제 맵(pgm) -> 홈 시연용 벽 다각형 + 부드러운 주행선 (track.json)"""
import sys,json,numpy as np,cv2
from scipy.ndimage import distance_transform_edt,map_coordinates,gaussian_filter1d
src,out,png=sys.argv[1:4]
R=.025;ox,oy=-17.9339,-8.42608
im=cv2.imdecode(np.fromfile(src+'/map.pgm',np.uint8),0);H,W=im.shape
rl=np.loadtxt(src+'/raceline.csv',delimiter=',',comments='#')
free=(im>250).astype(np.uint8)
free=cv2.morphologyEx(free,cv2.MORPH_OPEN,np.ones((13,13),np.uint8))   # 틈·잡음 제거
n,lab=cv2.connectedComponents(free)
px=lambda p:np.c_[(p[:,0]-ox)/R,H-1-(p[:,1]-oy)/R]
q=px(rl).round().astype(int);k=np.bincount(lab[q[:,1],q[:,0]]).argmax();free=(lab==k).astype(np.uint8)
cs,hi=cv2.findContours(free,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE)
def smooth(c,s=5,eps=.5):
    c=c[:,0,:].astype(float);c=gaussian_filter1d(c,s,axis=0,mode='wrap')
    return cv2.approxPolyDP(c.astype(np.float32)[:,None],eps,True)[:,0,:]
big=[(smooth(c),hi[0][i][3]) for i,c in enumerate(cs) if cv2.contourArea(c)>1500]
mask=np.zeros_like(free)
for c,p in sorted(big,key=lambda t:t[1]>=0): cv2.fillPoly(mask,[c.round().astype(np.int32)],0 if p>=0 else 1)
edt=distance_transform_edt(mask)*R
gy,gx=np.gradient(cv2.GaussianBlur(edt,(0,0),3))
def resample(p,ds):
    c=np.r_[p,p[:1]];s=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))];n=int(round(s[-1]/ds))
    t=np.linspace(0,s[-1],n,endpoint=False);return np.c_[np.interp(t,s,c[:,0]),np.interp(t,s,c[:,1])]
p=resample(px(rl),4.)                                                # 0.1 m
M=.62
for it in range(6000):
    d=map_coordinates(edt,[p[:,1],p[:,0]],order=1)
    g=np.c_[map_coordinates(gx,[p[:,1],p[:,0]],order=1),map_coordinates(gy,[p[:,1],p[:,0]],order=1)];g/=np.linalg.norm(g,axis=1,keepdims=True)+1e-9
    r=lambda k:np.roll(p,k,0)
    bend=-(r(2)-4*r(1)+6*p-4*r(-1)+r(-2))
    p=p+.06*bend+.02*(r(1)+r(-1)-2*p)+.12*np.clip(M-d,0,None)[:,None]/R*g*.5
    if it%50==49:p=resample(p,4.)
d=map_coordinates(edt,[p[:,1],p[:,0]],order=1)
cen=np.array([(mask.sum(0)>0).nonzero()[0][[0,-1]].mean(),(mask.sum(1)>0).nonzero()[0][[0,-1]].mean()])
w=lambda a:[[round(float((x-cen[0])*R),3),round(float((cen[1]-y)*R),3)] for x,y in a]
t=np.roll(p,-1,0)-np.roll(p,1,0);th=np.unwrap(np.arctan2(-t[:,1],t[:,0]));kap=np.gradient(th)/.1
L=len(p)*.1
print('walls',[(len(c),h) for c,h in big],'line',len(p),'L',round(L,1),'clear min/med',d.min().round(3),np.median(d).round(3),'kappa max',abs(kap[2:-2]).max().round(2))
xs=(np.r_[[c for c in np.vstack([c for c,_ in big])]]-cen)*R;print('extent',xs.min(0),xs.max(0))
json.dump({'outer':w(next(c for c,h in big if h<0)),'inner':[w(c) for c,h in big if h>=0],'line':w(p)},open(out,'w'),separators=(',',':'))
v=np.dstack([mask*255]*3).astype(np.uint8)
cv2.polylines(v,[p.round().astype(np.int32)],True,(0,100,255),2);ys,xx=mask.nonzero()
cv2.imencode('.png',v[ys.min()-9:ys.max()+9,xx.min()-9:xx.max()+9])[1].tofile(png)
