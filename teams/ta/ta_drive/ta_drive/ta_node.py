"""TA: 미리 계산한 가장 빠른 길을 따라가고, 본 상자는 기억해서 길을 다시 만든다."""
import time
from ackermann_msgs.msg import AckermannDriveStamped
from ament_index_python.packages import get_package_share_directory
from geometry_msgs.msg import PoseStamped
from nav_msgs.msg import Odometry, Path
import numpy as np
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import LaserScan
from ta_drive.core import aim, grip, move
from ta_drive.planner import HALF, Planner


def fit_box(pts, view):
    """상자 겉면의 점들과 본 방향에서 30 cm 상자의 가운데와 방향을 찾는다"""
    th = np.radians(np.arange(0, 90, 7.5)); c, s = np.cos(th), np.sin(th)
    u, w = pts[:, :1]*c+pts[:, 1:]*s, -pts[:, :1]*s+pts[:, 1:]*c                    # (점, 각)
    best = (1e9, None, 0.)
    for a in (0, 1):
        for b in (0, 1):
            cu = np.quantile(u, .04, 0)+HALF if a else np.quantile(u, .96, 0)-HALF
            cw = np.quantile(w, .04, 0)+HALF if b else np.quantile(w, .96, 0)-HALF
            du, dw = np.abs(u-cu)-HALF, np.abs(w-cw)-HALF
            out = np.hypot(np.maximum(du, 0), np.maximum(dw, 0))+np.maximum(np.minimum(du, 0), np.minimum(dw, 0))*-1
            x, y = cu*c-cw*s, cu*s+cw*c
            front = ((x-pts[:, :1])*view[:, :1]+(y-pts[:, 1:])*view[:, 1:]).mean(0)    # 상자 가운데는 겉면보다 뒤에 있어야 한다
            cost = out.mean(0)+np.maximum(0, .1-front)
            k = int(np.argmin(cost))
            if cost[k] < best[0]: best = (cost[k], np.array([x[k], y[k]]), th[k])
    return best


class TA(Node):
    def __init__(self):
        super().__init__('ta_node')
        g = lambda n, v: self.declare_parameter(n, v).value
        self.use, self.tries, self.gap, self.w, self.late, self.trust, self.cap, self.gain, self.fix, self.skin = g('use', .78), g('tries', 2), g('gap', .11), g('w', 5.), g('late', .1), g('trust', .002), g('cap', .96), g('gain', 14.), g('fix', .3), g('skin', .015)
        d = np.loadtxt(get_package_share_directory('ta_drive')+'/config/line.csv', delimiter=',')
        self.P, self.boxes, self.cand, self.cmds, self.pose, self.est = Planner(d, self.use, self.gap), [], [], [(0., 0.)]*8, None, None
        f = open(get_package_share_directory('ta_drive')+'/config/field.csv'); self.org, self.res = np.array(f.readline().split(','), float), .05; self.near = np.loadtxt(f, delimiter=',')
        self.P.boxes, self.count, self.last, self.turn = self.boxes, 0, 0, 0.
        self.pub, self.pub_path = self.create_publisher(AckermannDriveStamped, '/drive', 1), self.create_publisher(Path, '/ta/path', 1)
        self.create_subscription(Odometry, '/car_state/odom', self.on_odom, 1); self.create_subscription(LaserScan, '/scan', self.on_scan, 1)

    def show(self):
        out = Path(); out.header.frame_id = 'map'
        for x, y in np.vstack([self.P.line, self.P.line[:1]])[::2]:
            p = PoseStamped(); p.pose.position.x, p.pose.position.y = float(x), float(y); out.poses.append(p)
        self.pub_path.publish(out)

    def match(self, scan):
        """스캔을 지도의 벽에 맞대어 위치(est)를 고친다. 상자에 맞은 점은 벽에서 멀어서 저절로 빠진다"""
        r = np.array(scan.ranges)[::4]; a = scan.angle_min+scan.angle_increment*4*np.arange(len(r)); ok = r < 9.; r, a = r[ok], a[ok]
        bx, by = .165+r*np.cos(a), r*np.sin(a); H, W = self.near.shape
        for lim in (.15, .08):
            x, y, t = self.est; c, s = np.cos(t), np.sin(t); dx, dy = c*bx-s*by, s*bx+c*by
            u, v = (x+dx-self.org[0])/self.res, (y+dy-self.org[1])/self.res; i, j = u.astype(int), v.astype(int); ok = (i > 0) & (i < W-2) & (j > 0) & (j < H-2)
            i, j, u, v, dx, dy = i[ok], j[ok], u[ok], v[ok], dx[ok], dy[ok]; u, v, F = u-i, v-j, self.near
            p, q, m, n = F[j, i], F[j, i+1], F[j+1, i], F[j+1, i+1]
            d = (p*(1-u)+q*u)*(1-v)+(m*(1-u)+n*u)*v-self.skin; gx, gy = ((q-p)*(1-v)+(n-m)*v)/self.res, ((m-p)*(1-u)+(n-q)*u)/self.res
            ok = np.abs(d) < lim
            if ok.sum() < 60: return
            J = np.column_stack((gx, gy, gy*dx-gx*dy))[ok]; self.est = self.est-np.linalg.solve(J.T@J+np.diag((1., 1., 1.)), J.T@d[ok])*self.fix
        self.pose = (*self.est, *self.old); self.i = int(np.argmin(((self.P.line-self.est[:2])**2).sum(1)))

    # ---- 상자 찾기 ----------------------------------------------------------------------------
    def look(self, scan, x, y, yaw):
        r = np.array(scan.ranges); a = yaw+scan.angle_min+scan.angle_increment*np.arange(len(r)); ok = r < 7.
        r, a = r[ok], a[ok]; way = np.column_stack((np.cos(a), np.sin(a))); p = np.array([x+.165*np.cos(yaw), y+.165*np.sin(yaw)])+r[:, None]*way
        g = np.rint((p-self.org)/self.res).astype(int); h, w = self.near.shape; ok = (g[:, 0] >= 0) & (g[:, 0] < w) & (g[:, 1] >= 0) & (g[:, 1] < h); p, way, g, r = p[ok], way[ok], g[ok], r[ok]
        ok = self.near[g[:, 1], g[:, 0]] > .09+.008*r; p, way, r = p[ok], way[ok], r[ok]
        if len(p) < 3: return
        cut = np.flatnonzero(np.hypot(*np.diff(p, axis=0).T) > .25)+1
        for q, d, m in zip(np.split(p, cut), np.split(way, cut), np.split(r, cut)):
            if len(q) < 3: continue
            c = q.mean(0)+.1*d.mean(0); b = min(self.boxes+self.cand, key=lambda b: np.hypot(*(b['c']-c)), default=None)
            if b is None or np.hypot(*(b['c']-c)) > .5:
                b = dict(c=c, p=np.zeros((0, 2)), d=np.zeros((0, 2)), seen=0, used=None, far=9.); self.cand.append(b)
            b['seen'] += 1; near = m.mean()
            if b['seen'] > 3 and near > b['far']-.25 and (near > 3.5 or d.mean(0)@b['dir'] > .6): continue      # 더 가까이서 보거나 다른 쪽에서 볼 때만 다시 잰다
            j = np.linspace(0, len(q)-1, min(24, len(q))).astype(int)
            b['p'], b['d'] = np.vstack([b['p'][-96:], q[j]]), np.vstack([b['d'][-96:], d[j]])
            if b['seen'] < 3: continue
            b['far'], b['dir'] = near, d.mean(0); _, b['c'], b['th'] = fit_box(b['p'], b['d'])
            if b['used'] is None: self.cand = [o for o in self.cand if o is not b]; self.boxes.append(b); self.P.boxes = self.boxes
            if b['used'] is None or (np.hypot(*(b['c']-b['used'])) > .035 and self.count-self.last >= 10):
                b['used'], self.last = b['c'].copy(), self.count; self.P.replan(b); self.show()
                self.get_logger().info(f'box at {b["c"].round(2)}, pass {"left" if b["side"] > 0 else "right"}, lap {self.P.now:.2f}'); return               # 한 번에 상자 하나만

    # ---- 따라가기 -----------------------------------------------------------------------------
    def on_odom(self, o):
        p, q, t = o.pose.pose.position, o.pose.pose.orientation, o.twist.twist
        m, V = np.array([p.x, p.y, 2*np.arctan2(q.z, q.w)]), np.array([t.linear.x, t.linear.y, t.angular.z])
        # 받은 위치는 2~3 cm 씩 흔들린다. 속도와 회전으로 위치를 이어 가고, 받은 위치로는 조금씩만 고친다
        if self.est is None: self.est, self.old, self.seen = m, V, 0; self.P.start(m[:2])
        else:
            self.seen += 1; u = (V+self.old)/2*.025; self.old = V; a = self.est[2]+u[2]/2; c, s = np.cos(a), np.sin(a)
            self.est = self.est+(c*u[0]-s*u[1], s*u[0]+c*u[1], u[2]); g = m-self.est; g[2] = (g[2]+np.pi) % (2*np.pi)-np.pi
            self.est = self.est+self.trust*g
        self.pose = (*self.est, *V)
        d = ((self.P.line-self.est[:2])**2).sum(1); self.i = int(np.argmin(d))

    def on_scan(self, scan):
        if self.pose is None: return
        self.match(scan)
        x, y, yaw, vx, vy, r = self.pose; self.count += 1; P = self.P
        P.i, P.v0 = self.i, vx
        if self.count % 12 == 0: P.rethink()
        elif self.count % 40 == 1: self.show()
        elif self.boxes: P.improve(self.tries)
        self.look(scan, x, y, yaw)
        # 명령이 늦게 들으므로 그때의 위치를 미리 계산한다
        X = [x, y, self.turn, vx, yaw, r, np.arctan2(vy, max(vx, .3))]; m = int(round(self.late/.025))
        for s, d in self.cmds[-m:]:
            for _ in range(5): X = move(X, d, s, .005)
            if s is self.cmds[-m][0]: self.turn = X[2]
        x, y, _, v, yaw, w, b = X; c = yaw+b
        d = ((P.line-(x, y))**2).sum(1); i = int(np.argmin(d)); dx, dy = x-P.line[i, 0], y-P.line[i, 1]
        al = dx*np.cos(P.th[i])+dy*np.sin(P.th[i])
        if al < 0: i = (i-1) % P.n; dx, dy = x-P.line[i, 0], y-P.line[i, 1]; al = dx*np.cos(P.th[i])+dy*np.sin(P.th[i])
        f, j = min(1., al/P.ds[i]), (i+1) % P.n; mix = lambda a: a[i]*(1-f)+a[j]*f
        err = -dx*np.sin(P.th[i])+dy*np.cos(P.th[i]); k = mix(P.k)
        tan = P.th[i]+(f-.5)*.5*((P.k[i]+P.k[j])*P.ds[i])
        psi = (c-tan+np.pi) % (2*np.pi)-np.pi; vv = max(v, 1.2)
        kk = k-(self.w/vv)**2*err-1.7*self.w/vv*psi
        acc = min(max(P.acc[i], -2.25), 4.); cap = min(1.1, self.cap*grip(acc)/max(v*v, 1.)); steer = float(np.clip(aim(min(max(kk, -cap), cap), v, w, b, acc, self.gain), -.33, .33))
        # 속도: 지금 위치의 계획 속도와 가속도에 맞춘다(속도 명령은 바로 듣는다)
        i0, j0 = self.i, (self.i+1) % P.n; vr, ar = (P.v[i0]+P.v[j0])/2, P.acc[i0]
        slow = max(0., abs(err)-.04)*5.; a = np.clip(ar+4*(vr-vx), -2.2, 6.); speed = float(np.clip(vx+a*(.19 if a < 0 else .11)-slow, .3, 6.))
        if vx < .5: speed = max(speed, 1.5)
        self.cmds = self.cmds[-9:]+[(speed, steer)]
        out = AckermannDriveStamped(); out.header.stamp = scan.header.stamp; out.drive.speed, out.drive.steering_angle = speed, steer; self.pub.publish(out)
        self.get_logger().debug(f'{self.i} err {err:+.3f} v {vx:.2f}/{vr:.2f} steer {steer:+.2f} kk {kk:+.2f} k {k:+.2f} cap {cap:.2f} b {b:+.2f} w {w:+.2f} at {self.pose[0]:.3f} {self.pose[1]:.3f} n {P.now:.1f}')


def main(args=None):
    rclpy.init(args=args); node = TA(); rclpy.spin(node)


if __name__ == '__main__':
    main()
