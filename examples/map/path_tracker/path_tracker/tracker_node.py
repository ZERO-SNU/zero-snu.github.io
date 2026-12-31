"""제어: /planner/waypoints 의 조금 앞의 점을 향해 꺾는다(Pure Pursuit). 상자가 길을 막으면 부드럽게 비켜 가는 길을 만든다(Frenet)."""
from ackermann_msgs.msg import AckermannDriveStamped
from f110_msgs.msg import WpntArray
from geometry_msgs.msg import PoseStamped
from nav_msgs.msg import Odometry, Path
import numpy as np
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import LaserScan


def along(line, p):
    """점들을 이은 길에서 p 와 가장 가까운 곳. 돌려주는 것: 처음부터 그곳까지의 거리, 그 점, 그곳의 방향."""
    v = np.diff(line, axis=0)
    size = np.hypot(*v.T)
    q = np.clip(((p - line[:-1]) * v).sum(1) / size ** 2, 0, 1)
    near = line[:-1] + q[:, None] * v
    k = int(np.argmin(((near - p) ** 2).sum(1)))
    return size[:k].sum() + q[k] * size[k], near[k], v[k] / size[k]


class Tracker(Node):

    def __init__(self):
        super().__init__('path_tracker')
        self.ahead = self.declare_parameter('ahead', 0.9).value                 # 목표점까지의 기본 거리 (m)
        self.ahead_speed = self.declare_parameter('ahead_speed', 0.18).value    # 빠를수록 더 멀리 보는 정도 (초)
        self.room = self.declare_parameter('room', 0.4).value                   # 길에서 물체까지 남길 거리 (m). 차 절반 폭은 0.155
        self.slow = self.declare_parameter('slow', 2.5).value                   # 비켜 갈 때의 속도 (m/s)
        self.stick = self.declare_parameter('stick', 0.6).value                 # 길의 시작을 차 쪽으로 당기는 정도 (0 ~ 1)
        self.path = self.hits = self.last = None                                # last: 바로 전에 만든 길
        self.side = 0.0                                                         # 레이스라인에서 비켜 갈 거리 (m, 왼쪽이 +)
        self.pub = self.create_publisher(AckermannDriveStamped, '/drive', 1)
        self.pub_path = self.create_publisher(Path, '/tracker/path', 1)              # 실제로 따라가는 길. Drive 지도에 보인다
        self.create_subscription(LaserScan, '/scan', self.on_scan, 1)
        self.create_subscription(WpntArray, '/planner/waypoints', self.on_path, 1)
        self.create_subscription(Odometry, '/car_state/odom', self.on_odom, 1)

    def on_scan(self, scan):
        angle, dist = scan.angle_min + scan.angle_increment * np.arange(len(scan.ranges)), np.array(scan.ranges)
        near = (dist < 3.5) & (np.arange(len(dist)) % 6 == 0)
        self.hits = np.column_stack((0.165 + dist[near] * np.cos(angle[near]), dist[near] * np.sin(angle[near])))    # 차에서 본 x, y

    def avoid(self, x, y, yaw):
        """레이스라인에서 옆으로 떨어진 거리 d 를 앞으로 간 거리 s 의 곡선으로 그린다. 바로 전의 길에서 이어지는 후보를 여럿 만들고 가장 좋은 것을 고른다.
        돌려주는 것: 길의 점들, 점마다의 속도, 비켜 가는 중인지."""
        line, car = self.path[:, :2], np.array([x, y])
        dist = np.append(0.0, np.cumsum(np.hypot(*np.diff(line, axis=0).T)))
        start = along(line, car)[0]
        s = np.arange(0.0, 2.75, 0.1)                                                      # 앞으로 2.7 m
        base = np.column_stack([np.interp(start + s, dist, line[:, i]) for i in (0, 1)])
        speed = np.interp(start + s, dist, self.path[:, 2])
        t = np.gradient(base, axis=0)
        t /= np.hypot(*t.T)[:, None]
        left = np.column_stack((-t[:, 1], t[:, 0]))
        # 시작: 바로 전의 길과 지금 차의 사이. 차에서만 시작하면 위치의 떨림이 길에 그대로 나오고, 전의 길에서만 시작하면 차와 멀어진다
        point, way = car, np.array([np.cos(yaw), np.sin(yaw)])
        if self.last is not None:
            _, near, tangent = along(self.last, car)
            if np.hypot(*(near - car)) < 0.25:
                point, way = near + self.stick * (car - near), tangent + self.stick * (way - tangent)
        d0, slope = (point - base[0]) @ left[0], np.clip((way @ left[0]) / max(way @ t[0], 0.3), -0.8, 0.8)
        # 후보: 1.0 m 나 1.8 m 를 가는 동안 옆으로 end 만큼 부드럽게 옮긴다(5차 곡선)
        end, length = [q.ravel() for q in np.meshgrid(np.arange(-8, 9) * 0.1, (1.0, 1.8))]
        u = np.minimum(s[:, None] / length, 1.0)
        a, b = end - d0 - slope * length, -slope * length
        d = d0 + slope * length * u + (10 * a - 4 * b) * u ** 3 + (7 * b - 15 * a) * u ** 4 + (6 * a - 3 * b) * u ** 5
        way_xy = base[:, None] + d[:, :, None] * left[:, None]                             # (길의 점, 후보, xy)
        c, n = np.cos(yaw), np.sin(yaw)
        hits = self.hits @ np.array([[c, n], [-n, c]]) + car
        q = way_xy[::2]                                                                    # 0.2 m 마다 가장 가까운 물체까지의 거리를 잰다
        gap = np.sqrt(((q[:, :, None, 0] - hits[:, 0]) ** 2 + (q[:, :, None, 1] - hits[:, 1]) ** 2).min(2))
        close = np.clip(self.room - gap, 0, None) / self.room
        bend = np.abs(np.diff(d, 2, axis=0)).max(0) / 0.01
        cost = 60 * (close ** 2).mean(0) + 30 * np.clip(0.24 - gap.min(0), 0, None) / 0.24 + 0.5 * np.abs(end) + 1.2 * np.abs(end - self.side) + 0.08 * bend
        k = int(np.argmin(cost))
        self.side = float(end[k])
        self.last = way_xy[:, k]
        blocked = abs(self.side) > 0.05
        if blocked:
            self.get_logger().info(f'길이 막혀 {self.side:+.1f} m 비켜 간다', throttle_duration_sec=1.0)
        return self.last, speed, blocked

    def show(self, path, stamp):
        out = Path()
        out.header.stamp, out.header.frame_id = stamp, 'map'
        for x, y in path:
            p = PoseStamped()
            p.pose.position.x, p.pose.position.y = float(x), float(y)
            out.poses.append(p)
        self.pub_path.publish(out)

    def on_path(self, msg):
        self.path = np.array([(w.x_m, w.y_m, w.vx_mps) for w in msg.wpnts])

    def on_odom(self, odom):
        if self.path is None or self.hits is None:
            return
        p, q, v = odom.pose.pose.position, odom.pose.pose.orientation, odom.twist.twist.linear.x
        yaw, far = 2 * np.arctan2(q.z, q.w), self.ahead + self.ahead_speed * v
        path, fast, blocked = self.avoid(p.x, p.y, yaw)
        self.show(path, odom.header.stamp)
        d = np.hypot(path[:, 0] - p.x, path[:, 1] - p.y)
        k = int(np.argmax(d >= far)) if (d >= far).any() else len(d) - 1
        turn = np.arctan2(path[k, 1] - p.y, path[k, 0] - p.x) - yaw
        speed = fast[min(len(d) - 1, int(v * 2))]                               # 속도가 늦게 따라오니 0.2초 앞의 속도를 명령한다
        if blocked:
            speed = min(speed, self.slow)
        msg = AckermannDriveStamped()
        msg.header.stamp = self.get_clock().now().to_msg()
        msg.drive.speed, msg.drive.steering_angle = float(speed), float(np.arctan(0.324 * 2 * np.sin(turn) / far))
        self.pub.publish(msg)
        self.get_logger().debug(f'목표 {far:.2f} m 앞, 속도 {speed:.1f}, 조향 {msg.drive.steering_angle:+.2f}')


def main(args=None):
    rclpy.init(args=args)
    node = Tracker()
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    node.destroy_node()
    rclpy.shutdown()


if __name__ == '__main__':
    main()
