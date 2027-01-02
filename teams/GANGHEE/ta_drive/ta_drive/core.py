"""차의 움직임(공개된 대회 시뮬레이터와 같은 식)과 속도 계획"""
from math import atan, atan2, cos, sin, sqrt, tan
import numpy as np
LF, LR, WB, MU, CF, CR, SH, G, HC = .15577, .16823, .324, .556, 9.153, 15.731, 1.3, 9.81, .074
FF, FR, TR = G*LR/WB, G*LF/WB, HC/WB      # 앞뒤 바퀴에 실리는 무게(1 kg 당), 가속할 때 뒤로 옮겨 가는 비율


def steer_for(k, v, a):
    """속도 v, 가속도 a 로 곡률 k 를 도는 데 필요한 핸들. 앞바퀴가 뒷바퀴보다 더 미끄러지는 만큼 더 꺾는다"""
    ay = v*v*abs(k); out = atan(WB*abs(k))
    for load, share, C, sign in ((FF-a*TR, LR/WB, CF, 1), (FR+a*TR, LF/WB, CR, -1)):
        top = sqrt(max((MU*load)**2-(a/2)**2, .2)); full = MU*load; f = min(ay*share/top, .96)
        out += sign*SH/C*tan(np.arcsin(f)/SH)
    return out if k > 0 else -out


def aim(k, v, w, b, a, gain):
    """곡률 k 로 가는 데 필요한 앞바퀴 힘을 구해서 핸들로 바꾼다. w, b: 지금 회전 속도와 미끄러짐각"""
    need = (LR*v*v*k+.0126*gain*(v*k-w))/WB; load = MU*(FF-a*TR); top = sqrt(max(load**2-(a/2)**2, .2))
    full = atan2(v*sin(b)+LF*w, v*cos(b))+SH/CF*tan(np.arcsin(min(max(need/top, -.97), .97))/SH)
    q = min(max((v-.6)/.8, 0.), 1.); return q*full+(1-q)*atan(WB*k)


def grip(a):
    """가속도가 a 일 때 버틸 수 있는 가장 큰 옆 가속도(앞뒤 바퀴 중 먼저 미끄러지는 쪽)"""
    return min(sqrt(max((MU*load)**2-(a/2)**2, .2))/share for load, share in ((FF-a*TR, LR/WB), (FR+a*TR, LF/WB)))


def move(X, d, want, h):
    """X = [x, y, 핸들, 속도, 방향, 회전 속도, 미끄러짐각] 을 h 초 뒤로 옮긴다. d: 핸들 명령, want: 속도 명령"""
    x, y, s, v, yaw, w, b = X; e = want-v; a = min(max(e/.105, -2.25), 8.1) if e > 0 else max(e/.186, -2.25); a = min(a, MU*G)
    s += min(max((d-s)/.03, -3.2), 3.2)*h; V = max(v, .3); q = min(max((v-.3)/.7, 0.), 1.); q = q*q*(3-2*q)
    F = []
    for al, load, C in ((s-atan2(V*sin(b)+LF*w, V*cos(b)), FF-a*TR, CF), (-atan2(V*sin(b)-LR*w, V*cos(b)), FR+a*TR, CR)):
        top = MU*load; fx = min(max(a/2, -top), top); F.append((fx, top*sin(SH*atan(C/SH*al))*sqrt(max(0., 1-(fx/top)**2))))
    (xf, yf), (xr, yr) = F; bk = atan(LR*tan(s)/WB); wk = v*cos(bk)*tan(s)/WB; t = s-b; c = yaw+(1-q)*bk+q*b
    dw = (1-q)*(wk-w)/.05+q*(LF*(yf*cos(s)+xf*sin(s))-LR*yr)*3.74/.04712
    db = (1-q)*(bk-b)/.05+q*((yf*cos(t)+xf*sin(t)+yr*cos(b)-xr*sin(b))/V-w)
    return [x+v*cos(c)*h, y+v*sin(c)*h, s, v+h*(xf*cos(t)+xr*cos(b)-yf*sin(t)+yr*sin(b) if q > 0 else a), yaw+w*h, w+dw*h, b+db*h]


AY = np.linspace(.3, 5.2, 99)
SLIP = np.array([steer_for(1e-9, sqrt(a/1e-9), 0.) for a in AY])         # 옆 가속도마다 더 꺾어야 하는 각


def geometry(p):
    f, b = np.roll(p, -1, 0), np.roll(p, 1, 0); d1, d2 = (f-b)/2, f-2*p+b
    return np.hypot(*(f-p).T), (d1[:, 0]*d2[:, 1]-d1[:, 1]*d2[:, 0])/np.hypot(*d1.T)**3


def profile(ds, k, use=.86, top=6., down=2.1, dmax=.285, ends=None):
    """점마다 낼 속도. 마찰의 use 배까지만 쓰고, 도는 데 쓰고 남은 힘으로 가속하고 멈춘다.
    ends: 한 바퀴가 아니라 일부 구간일 때, 양 끝의 속도"""
    k = np.maximum(np.abs(k), 1e-3); lim = 5.07*use
    ay = np.minimum(lim, AY[np.maximum(((np.arctan(WB*k)[:, None]+SLIP) <= dmax).sum(1)-1, 0)]); q = np.minimum(top*top, ay/k)
    n = len(q); s = int(np.argmin(q)); stop = s-n
    if ends: q[0], q[-1], s, stop = min(q[0], ends[0]**2), min(q[-1], ends[1]**2), n-1, 0
    q = q.tolist(); d = (2*ds).tolist(); k = k.tolist()
    m = MU*use; A0, A1 = m*FF, m*TR; aa = .25-A1*A1; ab = A0*A1; f2 = (LR/WB)**2
    B0 = m*FR; bb = B0*A1; r2 = (LF/WB)**2
    for i in range(s, stop, -1):                                           # 뒤에서부터: 멈추기(뒷바퀴가 먼저 미끄러진다)
        g = q[i]*k[i-1]; c = B0*B0-r2*g*g; a = (sqrt(bb*bb+aa*c)-bb)/aa if c > 0 else 0.; w = q[i]+d[i-1]*min(down, max(a, .15))
        if w < q[i-1]: q[i-1] = w
    for i in range(stop, s):                                                # 앞에서부터: 가속(앞바퀴가 먼저 미끄러진다)
        g = q[i]*k[i]; c = A0*A0-f2*g*g; a = (sqrt(ab*ab+aa*c)-ab)/aa if c > 0 else 0.; w = q[i]+d[i]*max(a, .1)
        if w < q[i+1]: q[i+1] = w
    return np.sqrt(q)


def lap_time(p, **kw):
    ds, k = geometry(p); v = profile(ds, k, **kw); return float((2*ds/(v+np.roll(v, -1))).sum())
